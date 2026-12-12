import * as THREE from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import {
  CosmicScaleMode,
  evaluateSpiralArmPoint,
  GalaxySceneNode,
  mapMilkyWayKlyToScene,
  MILKY_WAY_SCENE_RADIUS,
  MILKY_WAY_SPIRAL_ARMS,
} from '../data/galacticCatalog';
import {
  evalPhysicalKeplerianPosAU,
  StarSystemData,
} from '../data/systems';

export type WebXrSupportState =
  | 'checking'
  | 'supported'
  | 'unsupported'
  | 'insecure-context';

export type XrSessionMode = 'none' | 'vr' | 'ar';

export type XrPlatformId =
  | 'google-xr'
  | 'meta-quest'
  | 'apple-vision-os'
  | 'webxr-generic'
  | 'desktop';

export type ArScalePresetId = 'tabletop' | 'studio' | 'room-scale';

export interface ArScalePresetSpec {
  id: ArScalePresetId;
  label: string;
  diameterMeters: number;
  distanceMeters: number;
  elevationOffsetMeters: number;
  description: string;
}

export const AR_SCALE_PRESETS: readonly ArScalePresetSpec[] = [
  {
    id: 'tabletop',
    label: 'Tabletop (0.85m)',
    diameterMeters: 0.85,
    distanceMeters: 1.05,
    elevationOffsetMeters: 0.28,
    description: 'Compact holographic solar system sized for a desk or conference table.',
  },
  {
    id: 'studio',
    label: 'Studio (1.5m)',
    diameterMeters: 1.5,
    distanceMeters: 1.45,
    elevationOffsetMeters: 0.22,
    description: 'Waist-height orbital showcase ideal for walking around planets in passthrough.',
  },
  {
    id: 'room-scale',
    label: 'Room-Scale (3.5m)',
    diameterMeters: 3.5,
    distanceMeters: 2.4,
    elevationOffsetMeters: 0.08,
    description: 'Full-room spatial planetarium surrounding you inside your physical space.',
  },
];

export function getArScalePreset(id: ArScalePresetId): ArScalePresetSpec {
  return AR_SCALE_PRESETS.find((p) => p.id === id) ?? AR_SCALE_PRESETS[0];
}

export type HeadsetQualityMode = 'smooth' | 'full';

export const XR_CONTROLLER_SLOT_COUNT = 4;
export const XR_TAP_MAX_DISTANCE_METERS = 0.03;
export const XR_TAP_MAX_DURATION_MS = 400;
export const XR_AR_MIN_DIAMETER_METERS = 0.25;
export const XR_AR_MAX_DIAMETER_METERS = 8.0;

/**
 * Heavy optional 3D analytical/particle overlays temporarily hidden while presenting
 * in Headset Quality = Smooth mode (restored automatically when the XR session ends).
 */
export const XR_SMOOTH_MODE_HIDDEN_OVERLAYS = [
  'Gravity Well spacetime mesh',
  'Lagrange potential contours',
  'Hill Sphere stability heatmap',
  'Zodiac constellations dome',
  'Celestial sphere RA/Dec grid',
  'Solar ejecta & CME plasma',
  'Camera trajectory particles',
  'Orbital resonance & collision overlays',
] as const;

export interface WebXrStatusSnapshot {
  support: WebXrSupportState;
  arSupport: WebXrSupportState;
  activeMode: XrSessionMode;
  platform: XrPlatformId;
  isPresenting: boolean;
  isTransitioning: boolean;
  arHitTestActive: boolean;
  arSurfacePlaced: boolean;
  errorMessage: string | null;
  noticeMessage?: string | null;
}

export const DEFAULT_WEBXR_STATUS: WebXrStatusSnapshot = {
  support: 'checking',
  arSupport: 'checking',
  activeMode: 'none',
  platform: 'desktop',
  isPresenting: false,
  isTransitioning: false,
  arHitTestActive: false,
  arSurfacePlaced: false,
  errorMessage: null,
  noticeMessage: null,
};

export interface WebXrSessionInitOptions {
  optionalFeatures?: string[];
  requiredFeatures?: string[];
  domOverlay?: { root: HTMLElement };
}

export interface WebXrNavigatorLike {
  xr?: {
    isSessionSupported?: (mode: string) => Promise<boolean>;
    requestSession?: (
      mode: string,
      options?: WebXrSessionInitOptions
    ) => Promise<XRSession>;
  };
}

export function getNavigatorXr(): WebXrNavigatorLike['xr'] | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as unknown as WebXrNavigatorLike).xr;
}

/**
 * Identifies the spatial computing / XR platform from browser user-agent and
 * device hints so WebXR feature negotiation and UX copy adapt cleanly for
 * Google Android XR (Google XR), Meta Quest, and Apple visionOS.
 */
export function detectXrPlatform(
  userAgent?: string,
  maxTouchPoints?: number
): XrPlatformId {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);

  if (/OculusBrowser|Quest\b|Meta\s?Quest/i.test(ua)) {
    return 'meta-quest';
  }
  if (/Android\s?XR|Google\s?XR|Project\s?Moohan|XR\s?Headset/i.test(ua)) {
    return 'google-xr';
  }
  // Apple Vision Pro Safari exposes VisionOS or Macintosh+AppleWebKit with multi-touch / WebXR
  if (/VisionOS|Apple\s?Vision/i.test(ua)) {
    return 'apple-vision-os';
  }
  if (/Macintosh.*AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua) && touchPoints > 0) {
    // visionOS Safari reports desktop Mac UA with touch/spatial input support
    const hasXr = typeof navigator !== 'undefined' && Boolean(getNavigatorXr());
    if (hasXr) {
      return 'apple-vision-os';
    }
  }
  if (/Android/i.test(ua) && /Chrome|Chromium/i.test(ua)) {
    return 'google-xr';
  }
  if (typeof navigator !== 'undefined' && Boolean(getNavigatorXr())) {
    return 'webxr-generic';
  }
  return 'desktop';
}

export function getXrPlatformLabel(platform: XrPlatformId): string {
  switch (platform) {
    case 'google-xr':
      return 'Google Android XR';
    case 'meta-quest':
      return 'Meta Quest Passthrough';
    case 'apple-vision-os':
      return 'Apple visionOS';
    case 'webxr-generic':
      return 'WebXR Spatial Device';
    default:
      return 'Desktop Browser';
  }
}

/**
 * Probes whether a given WebXR session mode ('immersive-vr' or 'immersive-ar')
 * is available in the current browser context.
 */
async function probeWebXrModeSupport(
  mode: 'immersive-vr' | 'immersive-ar'
): Promise<WebXrSupportState> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'unsupported';
  }
  if (!window.isSecureContext) {
    return 'insecure-context';
  }
  const xr = getNavigatorXr();
  if (!xr || typeof xr.isSessionSupported !== 'function') {
    return 'unsupported';
  }
  try {
    const supported = await xr.isSessionSupported(mode);
    return supported ? 'supported' : 'unsupported';
  } catch {
    return 'unsupported';
  }
}

/**
 * Probes whether immersive-vr WebXR sessions are available in the current browser context.
 */
export async function probeWebXrSupport(): Promise<WebXrSupportState> {
  return probeWebXrModeSupport('immersive-vr');
}

/**
 * Probes whether immersive-ar WebXR passthrough sessions are available in the current browser context.
 */
export async function probeWebXrArSupport(): Promise<WebXrSupportState> {
  return probeWebXrModeSupport('immersive-ar');
}

/**
 * Probes both VR and AR WebXR session capabilities along with platform detection.
 */
export async function probeAllWebXrCapabilities(): Promise<{
  vrSupport: WebXrSupportState;
  arSupport: WebXrSupportState;
  platform: XrPlatformId;
}> {
  const [vrSupport, arSupport] = await Promise.all([
    probeWebXrSupport(),
    probeWebXrArSupport(),
  ]);
  return {
    vrSupport,
    arSupport,
    platform: detectXrPlatform(),
  };
}

export function getVrUnavailableReason(support: WebXrSupportState): string {
  if (support === 'insecure-context') {
    return 'WebXR VR requires a secure HTTPS connection or localhost.';
  }
  return 'No WebXR VR headset detected. Open this app in Google Android XR, Meta Quest Browser, or Apple visionOS Safari to enter immersive VR.';
}

export function getArUnavailableReason(
  arSupport: WebXrSupportState,
  platform: XrPlatformId
): string {
  if (arSupport === 'insecure-context') {
    return 'WebXR Augmented Reality requires a secure HTTPS connection or localhost.';
  }
  if (platform === 'apple-vision-os') {
    return 'Safari on Apple Vision Pro does not offer WebXR AR passthrough. Use VR Mode for full immersion, or open the Spatial AR Quick Look (.usdz) button to place the model in your room.';
  }
  if (platform === 'meta-quest') {
    return 'Passthrough AR permission was unavailable. Ensure Meta Quest Passthrough is enabled in Horizon OS Browser settings.';
  }
  if (platform === 'google-xr') {
    return 'AR passthrough is unavailable on this browser. Open in Chrome on Google Android XR or an ARCore-supported device to place the orrery in your room.';
  }
  return 'No WebXR AR device detected. Open on Google Android XR, Meta Quest (Passthrough), or use Spatial AR Quick Look (.usdz) on Apple Vision Pro.';
}

/**
 * Requests a cross-platform WebXR `immersive-ar` session using a progressive
 * feature-negotiation ladder so Google Android XR (hit-test, anchors, dom-overlay),
 * Meta Quest (passthrough, hand-tracking, bounded-floor, plane-detection), and
 * Apple visionOS (transient-pointer gaze-pinch, local/local-floor) all connect reliably.
 */
export async function requestCrossPlatformArSession(
  xr: NonNullable<WebXrNavigatorLike['xr']>,
  domOverlayRoot?: HTMLElement | null
): Promise<XRSession> {
  if (typeof xr.requestSession !== 'function') {
    throw new Error('WebXR requestSession API is unavailable.');
  }

  const fullOptionalFeatures = [
    'local-floor',
    'bounded-floor',
    'hit-test',
    'anchors',
    'hand-tracking',
    'plane-detection',
    'light-estimation',
  ];
  if (domOverlayRoot) {
    fullOptionalFeatures.push('dom-overlay');
  }

  const attempts: Array<WebXrSessionInitOptions | undefined> = [
    {
      optionalFeatures: fullOptionalFeatures,
      ...(domOverlayRoot ? { domOverlay: { root: domOverlayRoot } } : {}),
    },
    {
      optionalFeatures: ['local-floor', 'hit-test', 'hand-tracking'],
    },
    {
      optionalFeatures: ['local'],
    },
    undefined,
  ];

  let lastError: unknown = null;
  for (const init of attempts) {
    try {
      return init
        ? await xr.requestSession('immersive-ar', init)
        : await xr.requestSession('immersive-ar');
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to start WebXR immersive-ar session.');
}

/**
 * Requests a cross-platform WebXR `immersive-vr` session using progressive
 * feature negotiation so Google Android XR, Meta Quest, and Apple visionOS Safari
 * (which exposes transient-pointer hand-pinch and local/local-floor spaces)
 * connect cleanly without failing on unsupported optional features.
 */
export async function requestCrossPlatformVrSession(
  xr: NonNullable<WebXrNavigatorLike['xr']>
): Promise<XRSession> {
  if (typeof xr.requestSession !== 'function') {
    throw new Error('WebXR requestSession API is unavailable.');
  }

  const attempts: Array<WebXrSessionInitOptions | undefined> = [
    {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    },
    {
      optionalFeatures: ['local-floor', 'hand-tracking'],
    },
    {
      optionalFeatures: ['local'],
    },
    undefined,
  ];

  let lastError: unknown = null;
  for (const init of attempts) {
    try {
      return init
        ? await xr.requestSession('immersive-vr', init)
        : await xr.requestSession('immersive-vr');
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to start WebXR immersive-vr session.');
}

/**
 * Identifies Apple visionOS eye-gaze + pinch (`transient-pointer`) or gaze-only
 * input sources so floating handheld VR laser sticks are suppressed in favor of
 * native spatial eye-tracking interaction.
 */
export function isGazeOrTransientInputSource(
  source: { targetRayMode?: string } | null | undefined
): boolean {
  const mode = source?.targetRayMode;
  return mode === 'transient-pointer' || mode === 'gaze';
}

export interface XrInputSourceLike {
  targetRayMode?: string;
  handedness?: string;
  hand?: unknown;
  targetRaySpace?: unknown;
}

/**
 * Returns true if a WebXR input source can initiate pinch/trigger selection
 * (covers tracked-pointer controllers/hands, Vision Pro transient-pointer pinches,
 * gaze inputs, and screen-space AR taps across ANY slot index).
 */
export function canXrInputSourceSelect(
  source: XrInputSourceLike | null | undefined
): boolean {
  if (!source) return false;
  const mode = source.targetRayMode;
  return (
    mode === 'tracked-pointer' ||
    mode === 'transient-pointer' ||
    mode === 'gaze' ||
    mode === 'screen'
  );
}

/**
 * Returns whether a visible handheld laser pointer ray should be rendered for the
 * given input source. Hides rays for Vision Pro `transient-pointer` and `gaze`
 * inputs, and checks any input slot (not just slots 0 and 1).
 */
export function shouldShowXrControllerRay(
  source: XrInputSourceLike | null | undefined
): boolean {
  if (!source) return false;
  return !isGazeOrTransientInputSource(source);
}

/**
 * Resolves the slot visibility array across controller slots `0..slotCount-1`
 * so laser rays reflect all active input sources (e.g. slots 2 and 3 on Vision Pro
 * when hands occupy slots 0 and 1) while still hiding `transient-pointer` and `gaze`.
 */
export function computeXrControllerRayVisibility(
  inputSources: ArrayLike<XrInputSourceLike | null | undefined> | null | undefined,
  slotCount = XR_CONTROLLER_SLOT_COUNT
): boolean[] {
  const visibility: boolean[] = [];
  const len = inputSources ? inputSources.length : 0;
  for (let i = 0; i < slotCount; i++) {
    const src = i < len ? inputSources![i] : null;
    visibility.push(shouldShowXrControllerRay(src));
  }
  return visibility;
}

export type XrPinchGestureKind = 'tap' | 'drag';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Classifies a completed pinch or trigger gesture as a quick `tap` (select)
 * or a `drag` (move/scale) based on 3D hand travel (< 3 cm) and duration (< 400 ms).
 */
export function classifyXrPinchGesture(
  startPos: Vec3Like,
  endPos: Vec3Like,
  durationMs: number,
  maxObservedMoveMeters = 0
): XrPinchGestureKind {
  const safeDuration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : Infinity;
  const endpointDist = Math.hypot(
    endPos.x - startPos.x,
    endPos.y - startPos.y,
    endPos.z - startPos.z
  );
  const effectiveMove = Math.max(
    endpointDist,
    Number.isFinite(maxObservedMoveMeters) ? maxObservedMoveMeters : 0
  );
  if (effectiveMove < XR_TAP_MAX_DISTANCE_METERS && safeDuration < XR_TAP_MAX_DURATION_MS) {
    return 'tap';
  }
  return 'drag';
}

/**
 * Picks the target headset refresh rate for Smooth/steady XR playback:
 * prefers 90 Hz if offered, otherwise 72 Hz if offered, else `null` (leave unchanged).
 */
export function selectXrTargetFrameRate(
  supportedFrameRates: ArrayLike<number> | null | undefined
): number | null {
  if (!supportedFrameRates || supportedFrameRates.length === 0) return null;
  let has90 = false;
  let has72 = false;
  for (let i = 0; i < supportedFrameRates.length; i++) {
    const rate = supportedFrameRates[i];
    if (!Number.isFinite(rate)) continue;
    if (Math.abs(rate - 90) < 0.5) has90 = true;
    if (Math.abs(rate - 72) < 0.5) has72 = true;
  }
  if (has90) return 90;
  if (has72) return 72;
  return null;
}

/**
 * Computes the new clamped AR tabletop model diameter (in physical meters)
 * from a two-hand pinch gesture's initial vs current hand separation.
 */
export function computeTwoHandPinchScale(
  initialDiameterMeters: number,
  initialDistanceMeters: number,
  currentDistanceMeters: number,
  minMeters = XR_AR_MIN_DIAMETER_METERS,
  maxMeters = XR_AR_MAX_DIAMETER_METERS
): number {
  const safeMin = Math.max(0.05, Number.isFinite(minMeters) ? minMeters : XR_AR_MIN_DIAMETER_METERS);
  const safeMax = Math.max(safeMin, Number.isFinite(maxMeters) ? maxMeters : XR_AR_MAX_DIAMETER_METERS);
  const safeInitDiam = Number.isFinite(initialDiameterMeters)
    ? THREE.MathUtils.clamp(initialDiameterMeters, safeMin, safeMax)
    : 0.85;
  if (
    !Number.isFinite(initialDistanceMeters) ||
    !Number.isFinite(currentDistanceMeters) ||
    initialDistanceMeters < 0.01 ||
    currentDistanceMeters < 0.01
  ) {
    return safeInitDiam;
  }
  const ratio = currentDistanceMeters / initialDistanceMeters;
  return THREE.MathUtils.clamp(safeInitDiam * ratio, safeMin, safeMax);
}

/**
 * Computes the multiplicative radial distance factor for two-hand pinch zoom in VR.
 * Spreading hands apart (`current > prev`) returns `< 1` (moves closer to the focused body);
 * bringing hands together returns `> 1` (pulls back).
 */
export function computeVrPinchZoomFactor(
  prevDistanceMeters: number,
  currentDistanceMeters: number
): number {
  if (
    !Number.isFinite(prevDistanceMeters) ||
    !Number.isFinite(currentDistanceMeters) ||
    prevDistanceMeters < 0.01 ||
    currentDistanceMeters < 0.01
  ) {
    return 1;
  }
  return THREE.MathUtils.clamp(prevDistanceMeters / currentDistanceMeters, 0.85, 1.18);
}

const _dragDeltaScratch = new THREE.Vector3();

/**
 * Converts a single-hand pinch drag delta in XR reference space (meters) into a
 * world-space `xrRig` translation opposite to hand motion so dragging feels like
 * grabbing and pulling the 3D scene itself.
 */
export function computePinchDragRigDelta(
  prevLocalPos: Vec3Like,
  currLocalPos: Vec3Like,
  rigQuaternion: THREE.Quaternion,
  worldScalePerMeter: number,
  out: THREE.Vector3 = new THREE.Vector3()
): THREE.Vector3 {
  const safeScale = Number.isFinite(worldScalePerMeter) ? worldScalePerMeter : 1;
  _dragDeltaScratch
    .set(
      currLocalPos.x - prevLocalPos.x,
      currLocalPos.y - prevLocalPos.y,
      currLocalPos.z - prevLocalPos.z
    )
    .multiplyScalar(-safeScale)
    .applyQuaternion(rigQuaternion);
  return out.copy(_dragDeltaScratch);
}

/**
 * Checks whether `hand-tracking` was granted on the active WebXR session when the
 * runtime exposes `session.enabledFeatures`. Returns `null` if the browser does not
 * expose `enabledFeatures` (so we don't emit false warnings).
 */
export function wasHandTrackingGranted(
  session: { enabledFeatures?: Iterable<string> | ArrayLike<string> } | null | undefined
): boolean | null {
  const features = session?.enabledFeatures;
  if (!features) return null;
  if (typeof (features as Set<string>).has === 'function') {
    return (features as Set<string>).has('hand-tracking');
  }
  if (Symbol.iterator in Object(features)) {
    for (const f of features as Iterable<string>) {
      if (f === 'hand-tracking') return true;
    }
    return false;
  }
  if (typeof (features as ArrayLike<string>).length === 'number') {
    const arr = features as ArrayLike<string>;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === 'hand-tracking') return true;
    }
    return false;
  }
  return null;
}

export function formatXrHandTrackingDeniedNotice(): string {
  return 'Hand tracking was not allowed, so use pinch to tap and the in-headset Menu button to move.';
}

export function formatXrSessionErrorMessage(
  mode: 'vr' | 'ar',
  err: unknown,
  platform: XrPlatformId
): string {
  const modeLabel = mode === 'ar' ? 'AR passthrough' : 'VR mode';
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  const lower = `${name} ${msg}`.toLowerCase();

  if (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    lower.includes('permission') ||
    lower.includes('denied') ||
    lower.includes('not allowed')
  ) {
    if (mode === 'ar') {
      return 'Camera or passthrough permission was declined. Allow spatial camera access in your headset browser to enter AR, or continue exploring in 2D/VR.';
    }
    return 'VR permission was declined. Allow WebXR access in your headset browser and try VR Mode again.';
  }

  if (lower.includes('notsupported') || lower.includes('unsupported')) {
    return mode === 'ar'
      ? getArUnavailableReason('unsupported', platform)
      : getVrUnavailableReason('unsupported');
  }

  return msg
    ? `Could not start ${modeLabel}: ${msg}`
    : `Could not start ${modeLabel}. Check that your headset is awake and try again.`;
}

/**
 * Computes the active 3D scene outer radius for AR tabletop/studio/room scaling
 * across Solar/Exoplanet systems, the Milky Way (105.7 kly), 36 Galaxies (140 Mly),
 * and the Laniakea & Cosmic Web horizon (~520 Mly + JWST z~14 shell).
 */
export function getActiveSpatialOuterRadius(
  systemOuterRadius: number,
  galaxyView: boolean,
  galaxyScaleMode: CosmicScaleMode
): number {
  if (galaxyView) {
    if (galaxyScaleMode === 'cosmic-web') return 304;
    if (galaxyScaleMode === 'local-group') return 265;
    return Math.max(92, MILKY_WAY_SCENE_RADIUS);
  }
  return Math.max(8, Number.isFinite(systemOuterRadius) ? systemOuterRadius : 36);
}

/**
 * Computes the VR thumbstick flight envelope radius matching the active scene scale.
 */
export function getXrVrMaxFlightRadius(
  galaxyView: boolean,
  galaxyScaleMode: CosmicScaleMode
): number {
  if (galaxyView) {
    if (galaxyScaleMode === 'cosmic-web') return 1080;
    if (galaxyScaleMode === 'local-group') return 960;
    return 480;
  }
  return 310;
}

/**
 * Appends Apple visionOS / iOS AR Quick Look hash parameters so exported `.usdz`
 * holographic models allow intuitive two-handed pinch scaling in spatial space.
 */
export function formatVisionOsQuickLookUrl(
  blobUrl: string,
  allowsContentScaling = true
): string {
  return `${blobUrl}#allowsContentScaling=${allowsContentScaling ? '1' : '0'}`;
}

/**
 * Computes the WebXR rig inverse scale factor so that a star system spanning
 * `2 * orreryOuterRadius` scene units appears at `targetDiameterMeters` in
 * physical real-world meters inside AR passthrough without altering orbital physics.
 */
export function computeArRigInverseScale(
  orreryOuterRadius: number,
  targetDiameterMeters: number
): number {
  const safeOuter = Math.max(8, Number.isFinite(orreryOuterRadius) ? orreryOuterRadius : 36);
  const safeDiameter = Math.max(0.25, Math.min(8, targetDiameterMeters));
  return (safeOuter * 2) / safeDiameter;
}

/**
 * Computes the initial tabletop AR XR rig transform (uniform inverse scale and
 * position in scene units) so the star system hovers comfortably in front of
 * the viewer at table/chest height upon entering AR passthrough.
 *
 * In 'local-floor' (Google Android XR, Meta Quest), y=0 is the physical floor,
 * so placing the host star ~1.05m above the floor requires negative rig Y.
 * In 'local' (Apple visionOS fallback), y=0 is eye level, so placing the star
 * slightly below eye level requires positive rig Y.
 */
export function computeArTabletopRigPose(
  orreryOuterRadius: number,
  presetId: ArScalePresetId,
  refSpaceType: 'local-floor' | 'local' = 'local-floor'
): { invScale: number; rigPos: [number, number, number] } {
  const preset = getArScalePreset(presetId);
  const invScale = computeArRigInverseScale(orreryOuterRadius, preset.diameterMeters);
  const yMeters =
    refSpaceType === 'local-floor'
      ? -(1.32 - preset.elevationOffsetMeters)
      : preset.elevationOffsetMeters;
  return {
    invScale,
    rigPos: [0, yMeters * invScale, preset.distanceMeters * invScale],
  };
}

/**
 * Computes a strictly level horizontal yaw angle (radians around +Y) so that
 * an XR camera rig's default forward direction (-Z) looks directly toward targetPos
 * without introducing horizon roll or pitch.
 */
export function computeVrRigYawRadians(
  rigPos: { x: number; z: number },
  targetPos: { x: number; z: number }
): number {
  const dx = targetPos.x - rigPos.x;
  const dz = targetPos.z - rigPos.z;
  if (Math.hypot(dx, dz) < 1e-5) {
    return 0;
  }
  return Math.atan2(-dx, -dz);
}

/**
 * Scales XR thumbstick flight velocity smoothly based on radial distance from
 * the host star so inspecting close moons and traversing outer gas-giant orbits
 * both feel responsive and comfortable.
 */
export function computeVrFlightSpeed(distanceFromOrigin: number, maxSpeed = 48.0): number {
  const safeDist = Math.max(0, Number.isFinite(distanceFromOrigin) ? distanceFromOrigin : 0);
  const safeMax = Math.max(12.0, Number.isFinite(maxSpeed) ? maxSpeed : 48.0);
  return THREE.MathUtils.clamp(4.5 + safeDist * 0.24, 4.5, safeMax);
}

export interface BuiltVrControllerRay {
  root: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a minimal cyan laser pointer ray and emitter halo attached to a WebXR controller.
 */
export function buildVrControllerPointerRay(length = 16): BuiltVrControllerRay {
  const root = new THREE.Group();
  root.name = 'vr-controller-ray';
  root.visible = false;

  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -length),
  ]);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const rayLine = new THREE.Line(lineGeo, lineMat);
  root.add(rayLine);

  const ringGeo = new THREE.RingGeometry(0.014, 0.022, 20);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const emitterRing = new THREE.Mesh(ringGeo, ringMat);
  emitterRing.position.set(0, 0, -0.02);
  root.add(emitterRing);

  return {
    root,
    dispose: () => {
      lineGeo.dispose();
      lineMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
    },
  };
}

export interface BuiltArPlacementReticle {
  root: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a spatial AR hit-test surface placement reticle rendered on detected
 * tabletops and floors on Google Android XR and Meta Quest passthrough.
 */
export function buildArPlacementReticle(): BuiltArPlacementReticle {
  const root = new THREE.Group();
  root.name = 'ar-hit-test-reticle';
  root.matrixAutoUpdate = false;
  root.visible = false;

  const outerRingGeo = new THREE.RingGeometry(0.11, 0.135, 48);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  root.add(new THREE.Mesh(outerRingGeo, outerRingMat));

  const innerRingGeo = new THREE.RingGeometry(0.022, 0.032, 32);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  root.add(new THREE.Mesh(innerRingGeo, innerRingMat));

  const tickPts = [
    new THREE.Vector3(-0.17, 0.002, 0),
    new THREE.Vector3(-0.135, 0.002, 0),
    new THREE.Vector3(0.135, 0.002, 0),
    new THREE.Vector3(0.17, 0.002, 0),
    new THREE.Vector3(0, 0.002, -0.17),
    new THREE.Vector3(0, 0.002, -0.135),
    new THREE.Vector3(0, 0.002, 0.135),
    new THREE.Vector3(0, 0.002, 0.17),
  ];
  const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
  const tickMat = new THREE.LineBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  root.add(new THREE.LineSegments(tickGeo, tickMat));

  return {
    root,
    dispose: () => {
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      tickGeo.dispose();
      tickMat.dispose();
    },
  };
}

/**
 * Exports the active star system at the current simulation epoch as a scaled
 * Apple visionOS / iOS AR Quick Look `.usdz` spatial package using Three.js USDZExporter.
 */
export async function exportSystemToUsdzBlob(
  system: StarSystemData,
  simDays: number,
  targetDiameterMeters = 0.85
): Promise<Blob> {
  const exportRoot = new THREE.Group();
  exportRoot.name = `${system.id}_spatial_orrery`;
  const scaleToMeters = targetDiameterMeters / Math.max(16, system.orreryOuterRadius * 2);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Host star sphere
  const starGeo = new THREE.SphereGeometry(
    Math.max(0.03, system.star.visualRadius * scaleToMeters),
    28,
    20
  );
  const starMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(system.star.swatchColor),
    emissive: new THREE.Color(system.star.swatchColor),
    emissiveIntensity: 0.85,
    roughness: 0.35,
    metalness: 0.0,
  });
  disposableGeos.push(starGeo);
  disposableMats.push(starMat);
  exportRoot.add(new THREE.Mesh(starGeo, starMat));

  const posAU = { x: 0, y: 0, z: 0 };
  for (const planet of system.planets) {
    // Orbital ring torus
    const orbitR = planet.orbitRadiusScene * scaleToMeters;
    const orbitGeo = new THREE.TorusGeometry(orbitR, Math.max(0.0012, orbitR * 0.004), 8, 72);
    orbitGeo.rotateX(Math.PI / 2);
    const orbitMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(planet.swatchColor),
      roughness: 0.6,
      metalness: 0.2,
    });
    const orbitMesh = new THREE.Mesh(orbitGeo, orbitMat);
    orbitMesh.rotation.z = THREE.MathUtils.degToRad(planet.inclinationDeg);
    disposableGeos.push(orbitGeo);
    disposableMats.push(orbitMat);
    exportRoot.add(orbitMesh);

    // Planet sphere placed at current Keplerian phase angle scaled to orrery visual radius
    evalPhysicalKeplerianPosAU(planet, simDays, posAU);
    const auLen = Math.hypot(posAU.x, posAU.y, posAU.z) || 1;
    const px = (posAU.x / auLen) * orbitR;
    const py = (posAU.y / auLen) * orbitR;
    const pz = (posAU.z / auLen) * orbitR;

    const pRadius = Math.max(0.012, planet.visualRadius * scaleToMeters * 1.15);
    const pGeo = new THREE.SphereGeometry(pRadius, 24, 18);
    const pMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(planet.swatchColor),
      roughness: 0.55,
      metalness: 0.08,
    });
    const pMesh = new THREE.Mesh(pGeo, pMat);
    pMesh.position.set(px, py, pz);
    disposableGeos.push(pGeo);
    disposableMats.push(pMat);
    exportRoot.add(pMesh);

    if (planet.rings) {
      const rInner = pRadius * planet.rings.innerScale;
      const rOuter = pRadius * planet.rings.outerScale;
      const ringTopGeo = new THREE.RingGeometry(rInner, rOuter, 48);
      ringTopGeo.rotateX(-Math.PI / 2);
      const ringBotGeo = new THREE.RingGeometry(rInner, rOuter, 48);
      ringBotGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d6c6a8'),
        roughness: 0.7,
        metalness: 0.05,
        side: THREE.FrontSide,
      });
      const ringTilt = THREE.MathUtils.degToRad(planet.axialTiltDeg || 20);
      const ringTopMesh = new THREE.Mesh(ringTopGeo, ringMat);
      ringTopMesh.position.set(px, py, pz);
      ringTopMesh.rotation.z = ringTilt;
      const ringBotMesh = new THREE.Mesh(ringBotGeo, ringMat);
      ringBotMesh.position.set(px, py, pz);
      ringBotMesh.rotation.z = ringTilt;
      disposableGeos.push(ringTopGeo, ringBotGeo);
      disposableMats.push(ringMat);
      exportRoot.add(ringTopMesh, ringBotMesh);
    }
  }

  exportRoot.updateMatrixWorld(true);
  try {
    const exporter = new USDZExporter();
    const arraybuffer = await exporter.parseAsync(exportRoot);
    return new Blob([arraybuffer], { type: 'model/vnd.usdz+zip' });
  } finally {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  }
}

/**
 * Exports either the 3D Milky Way Spiral Galaxy or the 24-Galaxy Local Group
 * Cosmic Map as an Apple visionOS / iOS Spatial AR Quick Look (`.usdz`) package.
 */
export async function exportGalaxyMapToUsdzBlob(
  scaleMode: CosmicScaleMode,
  galaxyNodes: GalaxySceneNode[],
  targetDiameterMeters = 0.85
): Promise<Blob> {
  const exportRoot = new THREE.Group();
  exportRoot.name =
    scaleMode === 'milky-way'
      ? 'milky_way_spatial_map'
      : 'local_group_24_galaxies_spatial_map';

  const outerRadius = getActiveSpatialOuterRadius(36, true, scaleMode);
  const scaleToMeters = targetDiameterMeters / Math.max(16, outerRadius * 2);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  if (scaleMode === 'milky-way') {
    // Galactic Core & Bar
    const coreGeo = new THREE.SphereGeometry(Math.max(0.035, 9.5 * scaleToMeters), 28, 20);
    coreGeo.scale(1.45, 0.55, 0.85);
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fde68a'),
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.9,
      roughness: 0.35,
    });
    disposableGeos.push(coreGeo);
    disposableMats.push(coreMat);
    exportRoot.add(new THREE.Mesh(coreGeo, coreMat));

    // Logarithmic spiral arms as sleek spatial tubes
    for (const arm of MILKY_WAY_SPIRAL_ARMS) {
      const pts: THREE.Vector3[] = [];
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const pt = evaluateSpiralArmPoint(arm, i / steps);
        pts.push(new THREE.Vector3(pt.x * scaleToMeters, 0, pt.z * scaleToMeters));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(
        curve,
        36,
        Math.max(0.004, (arm.isMajor ? 2.4 : 1.5) * scaleToMeters),
        8,
        false
      );
      const armMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(arm.colorHex),
        emissive: new THREE.Color(arm.colorHex),
        emissiveIntensity: 0.45,
        roughness: 0.45,
      });
      disposableGeos.push(tubeGeo);
      disposableMats.push(armMat);
      exportRoot.add(new THREE.Mesh(tubeGeo, armMat));
    }

    // Distance reference rings (25 kly & 50 kly)
    for (const kly of [26.6, 50]) {
      const r = mapMilkyWayKlyToScene(kly) * scaleToMeters;
      const ringGeo = new THREE.TorusGeometry(r, Math.max(0.0014, r * 0.005), 8, 72);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(kly < 30 ? '#22d3ee' : '#64748b'),
        roughness: 0.65,
      });
      disposableGeos.push(ringGeo);
      disposableMats.push(ringMat);
      exportRoot.add(new THREE.Mesh(ringGeo, ringMat));
    }

    // Solar System cyan marker at 26.6 kly on Orion Spur
    const solR = mapMilkyWayKlyToScene(26.6) * scaleToMeters;
    const solGeo = new THREE.SphereGeometry(Math.max(0.012, 2.8 * scaleToMeters), 18, 14);
    const solMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22d3ee'),
      emissive: new THREE.Color('#06b6d4'),
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const solMesh = new THREE.Mesh(solGeo, solMat);
    solMesh.position.set(0, 0.004, solR);
    disposableGeos.push(solGeo);
    disposableMats.push(solMat);
    exportRoot.add(solMesh);
  } else {
    // 24-Galaxy 3D Cosmic Web
    for (const rScene of [75, 145, 225]) {
      const r = rScene * scaleToMeters;
      const ringGeo = new THREE.TorusGeometry(r, Math.max(0.0012, r * 0.004), 8, 72);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#334155'),
        roughness: 0.7,
      });
      disposableGeos.push(ringGeo);
      disposableMats.push(ringMat);
      exportRoot.add(new THREE.Mesh(ringGeo, ringMat));
    }

    const stemMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#475569'),
      roughness: 0.8,
    });
    disposableMats.push(stemMat);

    for (const node of galaxyNodes) {
      const gx = node.sceneX * scaleToMeters;
      const gy = node.sceneY * scaleToMeters;
      const gz = node.sceneZ * scaleToMeters;
      const radius = Math.max(0.01, node.visualRadius * scaleToMeters * 0.75);

      const isDisk =
        node.isMilkyWay ||
        node.galaxy.morphologyCategory === 'spiral' ||
        node.galaxy.morphologyCategory === 'barred-spiral' ||
        node.galaxy.morphologyCategory === 'lenticular';

      const gGeo = new THREE.SphereGeometry(radius, 18, 14);
      if (isDisk) {
        gGeo.scale(1.4, 0.28, 1.4);
      }
      const gMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(node.galaxy.colorHex),
        emissive: new THREE.Color(node.galaxy.coreColorHex || node.galaxy.colorHex),
        emissiveIntensity: node.isMilkyWay ? 0.9 : 0.55,
        roughness: 0.4,
      });
      const gMesh = new THREE.Mesh(gGeo, gMat);
      gMesh.position.set(gx, gy, gz);
      if (isDisk) {
        gMesh.rotation.x = THREE.MathUtils.degToRad(node.galaxy.inclinationDeg * 0.6);
        gMesh.rotation.y = THREE.MathUtils.degToRad(node.galaxy.positionAngleDeg);
      }
      disposableGeos.push(gGeo);
      disposableMats.push(gMat);
      exportRoot.add(gMesh);

      // Vertical coordinate drop-stem to Galactic midplane
      if (!node.isMilkyWay && Math.abs(gy) > 0.008) {
        const stemGeo = new THREE.CylinderGeometry(0.0012, 0.0012, Math.abs(gy), 6);
        const stemMesh = new THREE.Mesh(stemGeo, stemMat);
        stemMesh.position.set(gx, gy * 0.5, gz);
        disposableGeos.push(stemGeo);
        exportRoot.add(stemMesh);
      }
    }
  }

  exportRoot.updateMatrixWorld(true);
  try {
    const exporter = new USDZExporter();
    const arraybuffer = await exporter.parseAsync(exportRoot);
    return new Blob([arraybuffer], { type: 'model/vnd.usdz+zip' });
  } finally {
    disposableGeos.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  }
}

const _vrForward = new THREE.Vector3();
const _vrRight = new THREE.Vector3();
const _vrWorldUp = new THREE.Vector3(0, 1, 0);
const _vrMoveDelta = new THREE.Vector3();

/**
 * Reads active WebXR tracked-pointer gamepad thumbsticks to fly smoothly through
 * the 3D star system or cosmic galaxy web in VR, or adjust spatial offset in AR
 * (left stick: forward/strafe along head gaze; right stick: vertical elevation + smooth yaw turning).
 * Returns true if the user applied locomotion input this frame.
 */
export function applyXrThumbstickLocomotion(
  session: XRSession | null,
  xrRig: THREE.Group,
  xrCamera: THREE.Camera,
  dt: number,
  maxRadius = 310
): boolean {
  if (!session || dt <= 0) return false;
  const sources = session.inputSources;
  if (!sources) return false;

  const deadzone = 0.14;
  let strafe = 0;
  let forward = 0;
  let yawInput = 0;
  let liftInput = 0;

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    const gp = src.gamepad;
    if (!gp || gp.axes.length < 2) continue;

    // WebXR standard xr-standard gamepad maps thumbstick to axes [2, 3], fallback [0, 1]
    const axX = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0];
    const axY = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1];
    const xVal = Math.abs(axX) > deadzone ? axX : 0;
    const yVal = Math.abs(axY) > deadzone ? axY : 0;

    if (src.handedness === 'right') {
      yawInput += xVal;
      liftInput -= yVal;
    } else {
      strafe += xVal;
      forward -= yVal;
    }
  }

  const hasInput =
    strafe !== 0 || forward !== 0 || yawInput !== 0 || liftInput !== 0;
  if (!hasInput) return false;

  if (yawInput !== 0) {
    xrRig.rotation.y -= yawInput * 1.35 * dt;
  }

  const maxSpeed = maxRadius > 400 ? 160.0 : 48.0;
  const speed = computeVrFlightSpeed(xrRig.position.length(), maxSpeed);
  xrCamera.getWorldDirection(_vrForward);
  if (_vrForward.lengthSq() < 1e-6) {
    _vrForward.set(0, 0, -1);
  } else {
    _vrForward.normalize();
  }
  _vrRight.crossVectors(_vrForward, _vrWorldUp);
  if (_vrRight.lengthSq() < 1e-6) {
    _vrRight.set(1, 0, 0);
  } else {
    _vrRight.normalize();
  }

  _vrMoveDelta.set(0, 0, 0);
  if (forward !== 0) {
    _vrMoveDelta.addScaledVector(_vrForward, forward * speed * dt);
  }
  if (strafe !== 0) {
    _vrMoveDelta.addScaledVector(_vrRight, strafe * speed * dt);
  }
  if (liftInput !== 0) {
    _vrMoveDelta.y += liftInput * speed * 0.72 * dt;
  }

  xrRig.position.add(_vrMoveDelta);

  // Keep user within the active cosmic scale envelope (solar system, Milky Way, or 24-galaxy web)
  const safeMaxRadius = Math.max(120, Number.isFinite(maxRadius) ? maxRadius : 310);
  const curLenSq = xrRig.position.lengthSq();
  if (curLenSq > safeMaxRadius * safeMaxRadius) {
    xrRig.position.multiplyScalar(safeMaxRadius / Math.sqrt(curLenSq));
  }
  return true;
}
