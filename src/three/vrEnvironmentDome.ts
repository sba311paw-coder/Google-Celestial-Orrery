import * as THREE from 'three';
import {
  getVrEnvironmentPreset,
  VrEnvironmentId,
  VrEnvironmentPreset,
} from '../data/vrEnvironments';

import {
  buildSpaceImageProxyUrl,
  ESO_MILKY_WAY_PUB_URL,
  ESO_MILKY_WAY_SCREEN_URL,
  getMaxPlanetTextureWidth,
} from './realSkySphere';

export const VR_ENVIRONMENT_DOME_RADIUS = 385;

export interface BuiltVrEnvironmentDome {
  root: THREE.Group;
  /**
   * Synchronize active Celestial Office environment, smooth crossfade opacity,
   * and viewer-anchored position each frame with zero GC allocations.
   */
  update: (
    dt: number,
    envId: VrEnvironmentId,
    shouldShow: boolean,
    anchorPos: THREE.Vector3,
    useRealSkyInOpenSpace?: boolean
  ) => void;
  /** Current smoothed visibility opacity (0..1) for harmonizing scene fog/starfield. */
  getCurrentOpacity: () => number;
  dispose: () => void;
}

/**
 * Generates a lightweight procedural equirectangular CanvasTexture fallback so
 * that the 3D Celestial Office dome always renders a calibrated horizon even
 * while the high-res image loads or in headless environments.
 */
function createProceduralFallbackPanorama(preset: VrEnvironmentPreset): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (preset.id === 'martian-surface') {
    grad.addColorStop(0.0, '#050812');
    grad.addColorStop(0.38, '#171321');
    grad.addColorStop(0.5, '#6b341d');
    grad.addColorStop(0.62, '#471f11');
    grad.addColorStop(1.0, '#1c0c08');
  } else if (preset.id === 'lunar-observatory') {
    grad.addColorStop(0.0, '#020409');
    grad.addColorStop(0.47, '#060a14');
    grad.addColorStop(0.52, '#47505e');
    grad.addColorStop(0.68, '#262b34');
    grad.addColorStop(1.0, '#0e1118');
  } else {
    // Space station deck
    grad.addColorStop(0.0, '#040812');
    grad.addColorStop(0.45, '#0b1526');
    grad.addColorStop(0.54, '#132033');
    grad.addColorStop(1.0, '#060910');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural ribs or horizon line
  ctx.strokeStyle = preset.horizonRingHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height * 0.5);
  ctx.lineTo(canvas.width, canvas.height * 0.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 3D Celestial Office VR environment dome and subtle spatial deck
 * reference ring. Anchored to the active camera/VR rig position so the 360°
 * environment surrounds the viewer seamlessly at infinite skybox distance.
 */
export function buildVrEnvironmentDome(maxAnisotropy = 4): BuiltVrEnvironmentDome {
  const root = new THREE.Group();
  root.name = 'vr-celestial-office-dome';
  root.visible = false;

  // Negative X scale flips sphere normals inward so equirectangular panoramas
  // render with natural left-to-right orientation from inside the sphere.
  const domeGeo = new THREE.SphereGeometry(VR_ENVIRONMENT_DOME_RADIUS, 64, 32);
  domeGeo.scale(-1, 1, 1);

  const domeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: true,
  });

  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.name = 'vr-environment-sky-sphere';
  domeMesh.renderOrder = -10;
  domeMesh.frustumCulled = false;
  root.add(domeMesh);

  // Subtle holographic floor deck reference ring below the viewer to ground
  // spatial depth in 6DoF VR without occluding orbital mechanics.
  const deckRingGeo = new THREE.RingGeometry(42, 42.35, 96);
  deckRingGeo.rotateX(-Math.PI / 2);
  const deckRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#22d3ee'),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const deckRingMesh = new THREE.Mesh(deckRingGeo, deckRingMat);
  deckRingMesh.position.y = -24;
  deckRingMesh.renderOrder = -9;
  deckRingMesh.frustumCulled = false;
  root.add(deckRingMesh);

  const textureLoader = new THREE.TextureLoader();
  const textureCache = new Map<VrEnvironmentId, THREE.Texture>();
  const fallbackCache = new Map<VrEnvironmentId, THREE.Texture>();
  const loadingIds = new Set<VrEnvironmentId>();

  let activeEnvId: VrEnvironmentId = 'deep-space';
  let activeOpenSpaceRealSky = false;
  let smoothedOpacity = 0;
  let disposed = false;

  const targetTint = new THREE.Color('#ffffff');
  const targetRingColor = new THREE.Color('#22d3ee');

  const applyOpenSpaceRealSkyTexture = () => {
    const cached = textureCache.get('deep-space');
    if (cached) {
      if (domeMat.map !== cached) {
        domeMat.map = cached;
        domeMat.needsUpdate = true;
      }
      return;
    }

    if (loadingIds.has('deep-space') || typeof document === 'undefined') return;
    loadingIds.add('deep-space');

    const preferredUrl =
      getMaxPlanetTextureWidth() <= 2048
        ? ESO_MILKY_WAY_SCREEN_URL
        : ESO_MILKY_WAY_PUB_URL;

    textureLoader.load(
      buildSpaceImageProxyUrl(preferredUrl),
      (loadedTex) => {
        loadingIds.delete('deep-space');
        if (disposed) {
          loadedTex.dispose();
          return;
        }
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.wrapS = THREE.RepeatWrapping;
        loadedTex.wrapT = THREE.ClampToEdgeWrapping;
        loadedTex.anisotropy = Math.max(1, maxAnisotropy);
        loadedTex.needsUpdate = true;
        textureCache.set('deep-space', loadedTex);

        if (activeEnvId === 'deep-space' && activeOpenSpaceRealSky) {
          domeMat.map = loadedTex;
          domeMat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        loadingIds.delete('deep-space');
      }
    );
  };

  const applyEnvironmentTexture = (preset: VrEnvironmentPreset) => {
    if (preset.id === 'deep-space' || !preset.textureUrl) return;

    const cached = textureCache.get(preset.id);
    if (cached) {
      if (domeMat.map !== cached) {
        domeMat.map = cached;
        domeMat.needsUpdate = true;
      }
      return;
    }

    // Immediately show procedural fallback while high-res panorama streams in
    let fallback = fallbackCache.get(preset.id);
    if (!fallback) {
      const created = createProceduralFallbackPanorama(preset);
      if (created) {
        fallbackCache.set(preset.id, created);
        fallback = created;
      }
    }
    if (fallback && domeMat.map !== fallback) {
      domeMat.map = fallback;
      domeMat.needsUpdate = true;
    }

    if (loadingIds.has(preset.id) || typeof document === 'undefined') return;
    loadingIds.add(preset.id);

    textureLoader.load(
      preset.textureUrl,
      (loadedTex) => {
        loadingIds.delete(preset.id);
        if (disposed) {
          loadedTex.dispose();
          return;
        }
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.wrapS = THREE.RepeatWrapping;
        loadedTex.wrapT = THREE.ClampToEdgeWrapping;
        loadedTex.anisotropy = Math.max(1, maxAnisotropy);
        loadedTex.needsUpdate = true;
        textureCache.set(preset.id, loadedTex);

        if (activeEnvId === preset.id) {
          domeMat.map = loadedTex;
          domeMat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        loadingIds.delete(preset.id);
        // Keep procedural fallback active cleanly on load error
      }
    );
  };

  const update = (
    dt: number,
    envId: VrEnvironmentId,
    shouldShow: boolean,
    anchorPos: THREE.Vector3,
    useRealSkyInOpenSpace = false
  ) => {
    const preset = getVrEnvironmentPreset(envId);
    const wantsOpenSpaceRealSky = envId === 'deep-space' && shouldShow && useRealSkyInOpenSpace;

    if (envId !== activeEnvId || wantsOpenSpaceRealSky !== activeOpenSpaceRealSky) {
      activeEnvId = envId;
      activeOpenSpaceRealSky = wantsOpenSpaceRealSky;
      if (preset.id !== 'deep-space') {
        applyEnvironmentTexture(preset);
        domeMesh.rotation.set(0, preset.yawOffsetRad, 0);
        targetTint.set(preset.domeTintHex);
        domeMat.color.copy(targetTint);
        targetRingColor.set(preset.horizonRingHex);
        deckRingMat.color.copy(targetRingColor);
      } else if (wantsOpenSpaceRealSky) {
        applyOpenSpaceRealSkyTexture();
        domeMesh.rotation.set(
          THREE.MathUtils.degToRad(60.19),
          Math.PI + THREE.MathUtils.degToRad(32.93),
          THREE.MathUtils.degToRad(-28.0)
        );
        targetTint.set('#d8e4ff');
        domeMat.color.copy(targetTint);
        targetRingColor.set('#38bdf8');
        deckRingMat.color.copy(targetRingColor);
      }
    } else if (shouldShow && preset.id !== 'deep-space' && !domeMat.map) {
      applyEnvironmentTexture(preset);
    } else if (wantsOpenSpaceRealSky && domeMat.map !== textureCache.get('deep-space')) {
      applyOpenSpaceRealSkyTexture();
    }

    const openSpaceLoaded = textureCache.has('deep-space');
    const targetOpacity = wantsOpenSpaceRealSky
      ? openSpaceLoaded
        ? 0.92
        : 0
      : shouldShow
        ? preset.domeOpacity
        : 0;
    const clampedDt = Math.min(0.1, Math.max(0.001, dt));
    smoothedOpacity = THREE.MathUtils.damp(smoothedOpacity, targetOpacity, 6.5, clampedDt);

    if (smoothedOpacity < 0.005 && targetOpacity === 0) {
      smoothedOpacity = 0;
      root.visible = false;
      return;
    }

    root.visible = true;
    root.position.copy(anchorPos);
    domeMat.opacity = smoothedOpacity;
    deckRingMat.opacity = wantsOpenSpaceRealSky ? 0 : smoothedOpacity * 0.22;
  };

  const dispose = () => {
    disposed = true;
    domeGeo.dispose();
    domeMat.dispose();
    deckRingGeo.dispose();
    deckRingMat.dispose();
    textureCache.forEach((tex) => tex.dispose());
    textureCache.clear();
    fallbackCache.forEach((tex) => tex.dispose());
    fallbackCache.clear();
    loadingIds.clear();
  };

  return {
    root,
    update,
    getCurrentOpacity: () => smoothedOpacity,
    dispose,
  };
}
