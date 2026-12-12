import * as THREE from 'three';
import { apiUrl } from '../utils/apiUrl';

/**
 * ESO Milky Way Panorama (eso0932a) — Serge Brunier / ESO, CC BY 4.0.
 * Publication JPEG (6000x3000 equirectangular, galactic coordinates).
 */
export const ESO_MILKY_WAY_PUB_URL =
  'https://cdn.eso.org/images/publicationjpg/eso0932a.jpg';
export const ESO_MILKY_WAY_SCREEN_URL =
  'https://cdn.eso.org/images/screen/eso0932a.jpg';
export const ESO_MILKY_WAY_CREDIT = 'ESO/S. Brunier (CC BY 4.0)';
export const ESO_MILKY_WAY_SOURCE_PAGE =
  'https://www.eso.org/public/images/eso0932a/';

export const REAL_SKY_SPHERE_RADIUS = 450;

/**
 * Builds the safe same-origin proxy URL for an allowlisted external space image.
 */
export function buildSpaceImageProxyUrl(rawUrl: string): string {
  return apiUrl(`/api/space-image?src=${encodeURIComponent(rawUrl)}`);
}

/**
 * Detects mobile or low-memory devices so we cap texture widths at 2048 px
 * and keep frame times smooth on phones.
 */
export function isLowMemoryOrMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return true;
  }
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 820;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return smallViewport || coarsePointer;
}

let xrMaxTextureWidthOverride: number | null = null;

/**
 * Sets or clears an active WebXR texture width cap (e.g. 2048 px in Smooth headset mode).
 */
export function setXrMaxTextureWidthCap(maxWidthPx: number | null): void {
  xrMaxTextureWidthOverride =
    typeof maxWidthPx === 'number' && Number.isFinite(maxWidthPx) && maxWidthPx >= 512
      ? Math.round(maxWidthPx)
      : null;
}

export function getXrMaxTextureWidthCap(): number | null {
  return xrMaxTextureWidthOverride;
}

/**
 * Maximum equirectangular texture width for planetary maps & sky panoramas:
 * 2048 px on phones/low-memory devices or XR Smooth mode, 4096 px on desktop.
 */
export function getMaxPlanetTextureWidth(maxWebGlTextureSize = 4096): number {
  const baseCap = isLowMemoryOrMobileDevice() ? 2048 : 4096;
  const effectiveCap =
    xrMaxTextureWidthOverride !== null
      ? Math.min(baseCap, xrMaxTextureWidthOverride)
      : baseCap;
  return Math.min(effectiveCap, Math.max(512, maxWebGlTextureSize));
}

/**
 * Computes the galactic-plane orientation quaternion for the sky sphere.
 * In `eso0932a`, the Milky Way equator sits at v = 0.5, North Galactic Pole at +Y,
 * and Galactic Center (l = 0°, b = 0°) at u = 0.5.
 * In `galacticCatalog.ts`, Galactic Center is along +X, North Galactic Pole is +Y,
 * and l = 90° is +Z.
 * In Solar System view (ecliptic = XZ), the Galactic plane is tilted by 60.19°
 * relative to the ecliptic (J2000 North Galactic Pole at λ ≈ 180.02°, β ≈ +29.81°).
 */
const GALACTIC_VIEW_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0, Math.PI, 0, 'YXZ')
);
const ECLIPTIC_VIEW_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(
    THREE.MathUtils.degToRad(60.19),
    Math.PI + THREE.MathUtils.degToRad(32.93),
    THREE.MathUtils.degToRad(-28.0),
    'YXZ'
  )
);

export interface BuiltRealSkySphere {
  root: THREE.Group;
  update: (
    dt: number,
    enabled: boolean,
    galaxyBlend: number,
    anchorPos: THREE.Vector3,
    brightness: number,
    isArPassthrough: boolean
  ) => void;
  setTextureWidthCap: (capPx: number | null) => void;
  getCurrentOpacity: () => number;
  isLoaded: () => boolean;
  dispose: () => void;
}

/**
 * Lazily resizes a loaded sky image to stay within the device's texture budget
 * (max 2048 px wide on phones, 4096 px on desktop) so mobile GPUs never stall.
 */
function createBoundedSkyTexture(
  img: HTMLImageElement,
  maxAnisotropy: number,
  maxWebGlTextureSize: number,
  explicitMaxWidth?: number
): THREE.Texture {
  const maxWidth =
    typeof explicitMaxWidth === 'number'
      ? Math.min(explicitMaxWidth, getMaxPlanetTextureWidth(maxWebGlTextureSize))
      : getMaxPlanetTextureWidth(maxWebGlTextureSize);
  const naturalW = img.naturalWidth || img.width || 2048;
  const naturalH = img.naturalHeight || img.height || 1024;

  let texture: THREE.Texture;
  if (naturalW > maxWidth && typeof document !== 'undefined') {
    const scale = maxWidth / naturalW;
    const targetW = Math.max(512, Math.round(naturalW * scale));
    const targetH = Math.max(256, Math.round(naturalH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);
      texture = new THREE.CanvasTexture(canvas);
    } else {
      texture = new THREE.Texture(img);
    }
  } else {
    texture = new THREE.Texture(img);
  }

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the real ESO Milky Way equirectangular sky sphere (`eso0932a`).
 * Loads lazily after initial paint through `/api/space-image` while the procedural
 * `buildStarfield` provides instant stars at frame 0 and offline fallback.
 */
export function buildRealSkySphere(
  maxAnisotropy = 4,
  maxWebGlTextureSize = 4096
): BuiltRealSkySphere {
  const root = new THREE.Group();
  root.name = 'eso-milky-way-real-sky';
  root.visible = false;

  const geo = new THREE.SphereGeometry(REAL_SKY_SPHERE_RADIUS, 64, 32);
  geo.scale(-1, 1, 1);

  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'eso-milky-way-sky-mesh';
  mesh.renderOrder = -15;
  mesh.frustumCulled = false;
  root.add(mesh);

  let loadedTexture: THREE.Texture | null = null;
  let cappedTexture: THREE.Texture | null = null;
  let loadedSourceImage: HTMLImageElement | null = null;
  let activeWidthCap: number | null = null;
  let loadRequested = false;
  let loadFailed = false;
  let disposed = false;
  let smoothedOpacity = 0;
  let idleHandle: number | null = null;

  const _interpQuat = new THREE.Quaternion();

  const applyActiveSkyTexture = () => {
    if (!loadedTexture) return;
    if (activeWidthCap !== null && loadedSourceImage) {
      const fullW =
        (loadedTexture.image as { width?: number } | undefined)?.width ??
        loadedSourceImage.naturalWidth ??
        0;
      if (fullW > activeWidthCap) {
        if (!cappedTexture) {
          cappedTexture = createBoundedSkyTexture(
            loadedSourceImage,
            maxAnisotropy,
            maxWebGlTextureSize,
            activeWidthCap
          );
        }
        if (mat.map !== cappedTexture) {
          mat.map = cappedTexture;
          mat.needsUpdate = true;
        }
        return;
      }
    }
    if (mat.map !== loadedTexture) {
      mat.map = loadedTexture;
      mat.needsUpdate = true;
    }
  };

  const setTextureWidthCap = (capPx: number | null) => {
    const normalized =
      typeof capPx === 'number' && Number.isFinite(capPx) && capPx >= 512
        ? Math.round(capPx)
        : null;
    if (normalized === activeWidthCap) return;
    if (cappedTexture) {
      cappedTexture.dispose();
      cappedTexture = null;
    }
    activeWidthCap = normalized;
    applyActiveSkyTexture();
  };

  const beginLoad = () => {
    if (loadRequested || loadFailed || disposed || typeof Image === 'undefined') return;
    loadRequested = true;

    const loadImageUrl = (rawUrl: string, onFail?: () => void) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        loadedSourceImage = img;
        const tex = createBoundedSkyTexture(img, maxAnisotropy, maxWebGlTextureSize);
        if (loadedTexture) loadedTexture.dispose();
        if (cappedTexture) {
          cappedTexture.dispose();
          cappedTexture = null;
        }
        loadedTexture = tex;
        applyActiveSkyTexture();
      };
      img.onerror = () => {
        if (disposed) return;
        if (onFail) {
          onFail();
        } else {
          loadFailed = true;
        }
      };
      img.src = buildSpaceImageProxyUrl(rawUrl);
    };

    // Always use the publication JPEG (6000x3000) and downscale to 2048px on mobile
    // before GPU upload; fall back to screen JPEG if publication JPEG fails.
    loadImageUrl(ESO_MILKY_WAY_PUB_URL, () => {
      loadImageUrl(ESO_MILKY_WAY_SCREEN_URL);
    });
  };

  const scheduleLazyLoad = () => {
    if (loadRequested || loadFailed || disposed || idleHandle !== null) return;
    if (typeof window === 'undefined') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleHandle = win.requestIdleCallback(
        () => {
          idleHandle = null;
          beginLoad();
        },
        { timeout: 600 }
      );
    } else {
      idleHandle = window.setTimeout(() => {
        idleHandle = null;
        beginLoad();
      }, 220);
    }
  };

  const update = (
    dt: number,
    enabled: boolean,
    galaxyBlend: number,
    anchorPos: THREE.Vector3,
    brightness: number,
    isArPassthrough: boolean
  ) => {
    if (enabled && !loadRequested && !loadFailed && !isArPassthrough) {
      scheduleLazyLoad();
    }

    const ready = enabled && !isArPassthrough && loadedTexture !== null;
    const targetOpacity = ready ? 0.94 : 0;
    const clampedDt = Math.min(0.1, Math.max(0.001, dt));
    smoothedOpacity = THREE.MathUtils.damp(smoothedOpacity, targetOpacity, 3.8, clampedDt);

    if (smoothedOpacity < 0.004 && targetOpacity === 0) {
      smoothedOpacity = 0;
      root.visible = false;
      return;
    }

    root.visible = true;
    root.position.copy(anchorPos);

    // Smoothly align between true ecliptic inclination (60.19°) and flat Galactic view
    const clampedGalBlend = THREE.MathUtils.clamp(galaxyBlend, 0, 1);
    _interpQuat.copy(ECLIPTIC_VIEW_QUAT).slerp(GALACTIC_VIEW_QUAT, clampedGalBlend);
    mesh.quaternion.copy(_interpQuat);

    // Slightly dim the photo backdrop when viewing full 3D Milky Way / Cosmic Web so foreground structures pop
    const modeDim = THREE.MathUtils.lerp(0.84, 0.52, clampedGalBlend);
    const tintScalar = THREE.MathUtils.clamp(brightness * modeDim, 0.35, 1.15);
    mat.color.setScalar(tintScalar);
    mat.opacity = smoothedOpacity;
  };

  const dispose = () => {
    disposed = true;
    if (idleHandle !== null && typeof window !== 'undefined') {
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleHandle);
      } else {
        window.clearTimeout(idleHandle);
      }
      idleHandle = null;
    }
    geo.dispose();
    mat.dispose();
    if (loadedTexture) {
      loadedTexture.dispose();
      loadedTexture = null;
    }
    if (cappedTexture) {
      cappedTexture.dispose();
      cappedTexture = null;
    }
    loadedSourceImage = null;
  };

  return {
    root,
    update,
    setTextureWidthCap,
    getCurrentOpacity: () => smoothedOpacity,
    isLoaded: () => loadedTexture !== null,
    dispose,
  };
}
