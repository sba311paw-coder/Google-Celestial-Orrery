import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  canXrInputSourceSelect,
  classifyXrPinchGesture,
  computePinchDragRigDelta,
  computeTwoHandPinchScale,
  computeVrPinchZoomFactor,
  computeXrControllerRayVisibility,
  formatXrHandTrackingDeniedNotice,
  formatXrSessionErrorMessage,
  getArUnavailableReason,
  selectXrTargetFrameRate,
  shouldShowXrControllerRay,
  wasHandTrackingGranted,
  XR_AR_MAX_DIAMETER_METERS,
  XR_AR_MIN_DIAMETER_METERS,
  XR_CONTROLLER_SLOT_COUNT,
  XR_SMOOTH_MODE_HIDDEN_OVERLAYS,
  XR_TAP_MAX_DISTANCE_METERS,
  XR_TAP_MAX_DURATION_MS,
  XrInputSourceLike,
} from '../../three/webXrController';
import { buildXrSpatialMenu, XrMenuActionId } from '../../three/xrSpatialMenu';
import {
  getMaxPlanetTextureWidth,
  setXrMaxTextureWidthCap,
} from '../../three/realSkySphere';
import {
  HEADSET_QUALITY_STORAGE_KEY,
  loadHeadsetQualityPreference,
  saveHeadsetQualityPreference,
} from '../../utils/uiPreferences';

describe('WebXR Cross-Headset Hands, Gestures, Frame Rate & In-Headset Menu', () => {
  it('classifies quick, short pinches (< 3 cm and < 400 ms) as tap and longer or wider moves as drag', () => {
    const start = { x: 0.1, y: 1.2, z: -0.4 };

    // Quick pinch with 1.2 cm travel and 180 ms duration -> tap
    expect(
      classifyXrPinchGesture(start, { x: 0.11, y: 1.205, z: -0.402 }, 180)
    ).toBe('tap');

    // Just at/over 3 cm distance -> drag even if fast
    expect(
      classifyXrPinchGesture(
        start,
        { x: start.x + XR_TAP_MAX_DISTANCE_METERS, y: start.y, z: start.z },
        120
      )
    ).toBe('drag');

    // Held >= 400 ms even with zero movement -> drag
    expect(
      classifyXrPinchGesture(start, start, XR_TAP_MAX_DURATION_MS)
    ).toBe('drag');

    // Moved > 3 cm mid-pinch and returned near start -> still drag via maxObservedMoveMeters
    expect(
      classifyXrPinchGesture(start, start, 150, 0.045)
    ).toBe('drag');
  });

  it('picks 90 Hz first, else 72 Hz, else null from session.supportedFrameRates', () => {
    expect(selectXrTargetFrameRate(new Float32Array([60, 72, 90, 120]))).toBe(90);
    expect(selectXrTargetFrameRate([60, 72, 80])).toBe(72);
    expect(selectXrTargetFrameRate([60, 120])).toBeNull();
    expect(selectXrTargetFrameRate([])).toBeNull();
    expect(selectXrTargetFrameRate(undefined)).toBeNull();
  });

  it('computes clamped two-hand pinch scale for AR and smooth radial zoom for VR', () => {
    // Doubling hand separation doubles diameter (0.85 m -> 1.70 m)
    expect(computeTwoHandPinchScale(0.85, 0.25, 0.5)).toBeCloseTo(1.7, 5);
    // Clamps to max (8.0 m) and min (0.25 m)
    expect(computeTwoHandPinchScale(3.5, 0.1, 0.9)).toBe(XR_AR_MAX_DIAMETER_METERS);
    expect(computeTwoHandPinchScale(0.85, 0.6, 0.05)).toBe(XR_AR_MIN_DIAMETER_METERS);
    // Guards tiny/zero separation safely
    expect(computeTwoHandPinchScale(0.85, 0, 0.3)).toBe(0.85);

    // VR zoom: spreading hands apart zooms closer (< 1); pinching together pulls back (> 1)
    expect(computeVrPinchZoomFactor(0.25, 0.3)).toBeLessThan(1);
    expect(computeVrPinchZoomFactor(0.3, 0.25)).toBeGreaterThan(1);
    expect(computeVrPinchZoomFactor(0, 0.2)).toBe(1);
  });

  it('computes single-hand pinch drag delta opposite to hand motion so the scene feels grabbed', () => {
    const identity = new THREE.Quaternion();
    // Moving hand right (+X by 0.1 m) shifts xrRig left (-X) so the scene moves right with the hand
    const delta = computePinchDragRigDelta(
      { x: 0, y: 0, z: 0 },
      { x: 0.1, y: -0.05, z: 0 },
      identity,
      10
    );
    expect(delta.x).toBeCloseTo(-1.0, 5);
    expect(delta.y).toBeCloseTo(0.5, 5);
    expect(delta.z).toBeCloseTo(0, 5);
  });

  it('simulates Apple Vision Pro input order [left hand, right hand, transient-pointer] and selects cleanly from slot 2', () => {
    // On Vision Pro Safari with hand tracking allowed, slots 0 and 1 are the tracked hands
    // and gaze-pinch creates a transient-pointer in slot 2 (and slot 3 for a second pinch).
    const visionProInputSources: XrInputSourceLike[] = [
      { targetRayMode: 'tracked-pointer', handedness: 'left', hand: {} },
      { targetRayMode: 'tracked-pointer', handedness: 'right', hand: {} },
      { targetRayMode: 'transient-pointer', handedness: 'right' },
      { targetRayMode: 'transient-pointer', handedness: 'left' },
    ];

    expect(XR_CONTROLLER_SLOT_COUNT).toBeGreaterThanOrEqual(4);
    expect(canXrInputSourceSelect(visionProInputSources[2])).toBe(true);
    expect(canXrInputSourceSelect(visionProInputSources[3])).toBe(true);
    expect(shouldShowXrControllerRay(visionProInputSources[2])).toBe(false);
    expect(shouldShowXrControllerRay(visionProInputSources[3])).toBe(false);

    // Ray visibility checks EVERY slot (0..3), showing tracked-pointer slots and hiding transient-pointer
    const vis = computeXrControllerRayVisibility(visionProInputSources, 4);
    expect(vis).toEqual([true, true, false, false]);

    // Simulate a quick Vision Pro pinch event arriving on inputSources[2] aimed directly at Mars
    const marsMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 12),
      new THREE.MeshBasicMaterial()
    );
    marsMesh.position.set(0, 0, -10);
    marsMesh.userData.bodyId = 'mars';
    marsMesh.updateMatrixWorld(true);

    const pinchSource = visionProInputSources[2];
    expect(canXrInputSourceSelect(pinchSource)).toBe(true);
    const gesture = classifyXrPinchGesture(
      { x: 0.12, y: 1.15, z: -0.35 },
      { x: 0.125, y: 1.152, z: -0.351 },
      140
    );
    expect(gesture).toBe('tap');

    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1)
    );
    const hits = raycaster.intersectObjects([marsMesh], false);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].object.userData.bodyId).toBe('mars');

    marsMesh.geometry.dispose();
    (marsMesh.material as THREE.Material).dispose();
  });

  it('builds the 3D in-headset floating menu, toggles open, exposes all 8 actions, and intercepts hits before background planets', () => {
    const menu = buildXrSpatialMenu();
    menu.root.visible = true;

    // Closed initially: only the floating round Menu button is interactive
    expect(menu.isOpen()).toBe(false);
    expect(menu.getInteractiveMeshes().length).toBe(1);
    expect(menu.resolveActionFromHit(menu.getInteractiveMeshes()[0])).toBe('toggle-menu');

    // Opening reveals all 8 action buttons + panel backdrop + toggle button
    menu.toggleOpen();
    expect(menu.isOpen()).toBe(true);
    const interactive = menu.getInteractiveMeshes();
    const actions = new Set<XrMenuActionId>();
    for (const obj of interactive) {
      const act = menu.resolveActionFromHit(obj);
      if (act) actions.add(act);
    }

    expect(actions.has('toggle-menu')).toBe(true);
    expect(actions.has('prev-system')).toBe(true);
    expect(actions.has('next-system')).toBe(true);
    expect(actions.has('slower')).toBe(true);
    expect(actions.has('toggle-play')).toBe(true);
    expect(actions.has('faster')).toBe(true);
    expect(actions.has('toggle-labels')).toBe(true);
    expect(actions.has('reset-view')).toBe(true);
    expect(actions.has('exit')).toBe(true);

    // Place menu in front of origin and a planet directly behind it; tapping menu must intercept hit
    menu.root.position.set(0, 0, -0.7);
    menu.root.updateMatrixWorld(true);

    const planetBehind = new THREE.Mesh(
      new THREE.SphereGeometry(2, 12, 12),
      new THREE.MeshBasicMaterial()
    );
    planetBehind.position.set(0, 0, -12);
    planetBehind.userData.bodyId = 'earth';
    planetBehind.updateMatrixWorld(true);

    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(0, 0.03, 0),
      new THREE.Vector3(0, 0, -1)
    );
    const menuHits = raycaster.intersectObjects(menu.getInteractiveMeshes(), false);
    expect(menuHits.length).toBeGreaterThan(0);

    // Menu intercept returns before planet picking runs
    let planetSelected = false;
    if (menuHits.length === 0) {
      const planetHits = raycaster.intersectObjects([planetBehind], false);
      if (planetHits.length > 0) planetSelected = true;
    }
    expect(planetSelected).toBe(false);

    planetBehind.geometry.dispose();
    (planetBehind.material as THREE.Material).dispose();
    expect(() => menu.dispose()).not.toThrow();
  });

  it('defaults Headset quality to smooth, persists choices, caps textures to 2048 px in Smooth XR, and formats friendly notices', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    expect(loadHeadsetQualityPreference(fakeStorage)).toBe('smooth');
    saveHeadsetQualityPreference('full', fakeStorage);
    expect(store.get(HEADSET_QUALITY_STORAGE_KEY)).toBe('full');
    expect(loadHeadsetQualityPreference(fakeStorage)).toBe('full');

    // XR Smooth texture cap clamps getMaxPlanetTextureWidth to 2048 and restores when cleared
    setXrMaxTextureWidthCap(2048);
    expect(getMaxPlanetTextureWidth(4096)).toBe(2048);
    setXrMaxTextureWidthCap(null);
    expect(getMaxPlanetTextureWidth(4096)).toBe(4096);

    expect(XR_SMOOTH_MODE_HIDDEN_OVERLAYS.length).toBeGreaterThanOrEqual(6);

    // Hand tracking detection and friendly error/notice messages
    expect(wasHandTrackingGranted({ enabledFeatures: ['local-floor', 'hand-tracking'] })).toBe(true);
    expect(wasHandTrackingGranted({ enabledFeatures: ['local-floor'] })).toBe(false);
    expect(wasHandTrackingGranted({})).toBeNull();
    expect(formatXrHandTrackingDeniedNotice()).toContain('Hand tracking was not allowed');

    const deniedErr = new Error('User denied permission');
    deniedErr.name = 'NotAllowedError';
    expect(formatXrSessionErrorMessage('ar', deniedErr, 'google-xr')).toContain('permission');
    expect(formatXrSessionErrorMessage('vr', deniedErr, 'apple-vision-os')).toContain('permission');

    // Vision Pro AR message no longer mentions Safari Feature Flags and points to Quick Look (.usdz)
    const visionArMsg = getArUnavailableReason('unsupported', 'apple-vision-os');
    expect(visionArMsg).not.toMatch(/Feature Flags/i);
    expect(visionArMsg).toContain('.usdz');
  });
});
