import * as THREE from 'three';
import {
  getActiveHorizonsTable,
  HorizonsStateVector,
  sampleHorizonsBodyState,
  simDaysToJd,
} from '../data/horizonsEphemeris';
import {
  computeSunEarthLagrangePositions,
  SUN_EARTH_LAGRANGE_POINTS,
  SunEarthLagrangeId,
  SunEarthLagrangePointMeta,
} from '../data/sunEarthLagrange';
import { computeLagrangeMarkerPulse } from '../data/lagrangePath';
import { buildNasaAssetProxyUrl, NASA_SPACECRAFT_ASSETS } from '../data/nasa3dResources';
import { disposeClonedModelTree, loadNormalizedGlbModel } from './nasaAssetLoader';

export interface BuiltSunEarthLagrangeMarker {
  meta: SunEarthLagrangePointMeta;
  sprite: THREE.Sprite;
  position: THREE.Vector3;
  spacecraftPivot?: THREE.Group;
}

export interface BuiltSunEarthLagrangeOverlay {
  root: THREE.Group;
  markers: ReadonlyArray<BuiltSunEarthLagrangeMarker>;
  update: (
    earthPos: { x: number; y: number; z: number },
    earthAheadPos: { x: number; y: number; z: number },
    earthVisualRadius: number,
    lunaOrbitRadiusScene: number,
    cameraPos: THREE.Vector3,
    selectedId: SunEarthLagrangeId | null,
    elapsedSec: number,
    pulseHighlight?: boolean,
    reducedMotion?: boolean,
    hoveredId?: SunEarthLagrangeId | null,
    simDays?: number
  ) => boolean;
  dispose?: () => void;
}

const ARC_SEGMENTS = 48;

// Module-scope scratch math vectors (zero GC per frame)
const _uVec = new THREE.Vector3();
const _nVec = new THREE.Vector3();
const _tVec = new THREE.Vector3();
const _aheadVec = new THREE.Vector3();
const _originVec = new THREE.Vector3(0, 0, 0);

/**
 * Generates a subtle, crisp 128x128 celestial-cartography marker icon texture:
 * - Saddle points (L1-L3): hollow diamond crosshair reticle with hairline ticks
 * - Stable Trojan wells (L4-L5): concentric equilibrium ring with 3-point gravity-well triad ticks
 */
function createSubtleLagrangeMarkerTexture(
  stability: 'saddle' | 'stable',
  cssHex: string
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Soft low-contrast radial glow halo
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
  grad.addColorStop(0, `${cssHex}55`);
  grad.addColorStop(0.45, `${cssHex}18`);
  grad.addColorStop(1, `${cssHex}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = cssHex;
  ctx.fillStyle = cssHex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stability === 'saddle') {
    // Subtle diamond reticle
    const r = 24;
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.stroke();

    // Cardinal hairline equilibrium ticks outside the diamond
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.72;
    const innerTick = r + 6;
    const outerTick = r + 15;
    ctx.beginPath();
    ctx.moveTo(cx, cy - innerTick);
    ctx.lineTo(cx, cy - outerTick);
    ctx.moveTo(cx, cy + innerTick);
    ctx.lineTo(cx, cy + outerTick);
    ctx.moveTo(cx - innerTick, cy);
    ctx.lineTo(cx - outerTick, cy);
    ctx.moveTo(cx + innerTick, cy);
    ctx.lineTo(cx + outerTick, cy);
    ctx.stroke();

    // Precision center pivot dot
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Subtle concentric gravity-well ring for stable L4/L5 Trojan basins
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.stroke();

    // Equilateral 3-point triad notches at 120° intervals
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx + cosA * 29, cy + sinA * 29);
      ctx.lineTo(cx + cosA * 42, cy + sinA * 42);
      ctx.stroke();
    }

    // Center equilibrium nucleus
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the subtle Sun–Earth L1–L5 Lagrange point marker overlay for the Solar System,
 * enhanced with authentic NASA 3D GLB models of DSCOVR at L1 and JWST at L2.
 */
export function buildSunEarthLagrangeOverlay(): BuiltSunEarthLagrangeOverlay {
  const root = new THREE.Group();
  root.name = 'sun-earth-lagrange-overlay';
  root.visible = false;
  let disposed = false;
  let lagrangeModelsRequested = false;
  const loadedSpacecraftModels: THREE.Group[] = [];

  const markers: BuiltSunEarthLagrangeMarker[] = SUN_EARTH_LAGRANGE_POINTS.map((meta) => {
    const tex = createSubtleLagrangeMarkerTexture(meta.stability, meta.cssHex);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 10;
    sprite.scale.set(1.8, 1.8, 1);
    root.add(sprite);

    let spacecraftPivot: THREE.Group | undefined;
    if (meta.id === 'L1' || meta.id === 'L2') {
      spacecraftPivot = new THREE.Group();
      spacecraftPivot.name = `lagrange-spacecraft-${meta.id}`;
      root.add(spacecraftPivot);
    }

    return {
      meta,
      sprite,
      position: new THREE.Vector3(),
      spacecraftPivot,
    };
  });

  function ensureLagrangeNasaModelsLoaded() {
    if (lagrangeModelsRequested || disposed) return;
    lagrangeModelsRequested = true;

    const l1Marker = markers.find((m) => m.meta.id === 'L1');
    const l2Marker = markers.find((m) => m.meta.id === 'L2');

    if (l1Marker?.spacecraftPivot) {
      const dscovrAsset = NASA_SPACECRAFT_ASSETS.dscovr;
      void loadNormalizedGlbModel(buildNasaAssetProxyUrl(dscovrAsset.repoPath), {
        targetRadius: 0.72,
        emissiveLift: 0.22,
        emissiveTintHex: dscovrAsset.colorHex,
      }).then((model) => {
        if (!model || disposed || !l1Marker.spacecraftPivot) {
          if (model) disposeClonedModelTree(model, false);
          return;
        }
        l1Marker.spacecraftPivot.add(model);
        loadedSpacecraftModels.push(model);
      });
    }

    if (l2Marker?.spacecraftPivot) {
      const jwstAsset = NASA_SPACECRAFT_ASSETS.jwst;
      void loadNormalizedGlbModel(buildNasaAssetProxyUrl(jwstAsset.repoPath), {
        targetRadius: 0.92,
        emissiveLift: 0.24,
        emissiveTintHex: jwstAsset.colorHex,
      }).then((model) => {
        if (!model || disposed || !l2Marker.spacecraftPivot) {
          if (model) disposeClonedModelTree(model, false);
          return;
        }
        // Orient JWST sunshield toward the Sun (+Z faces origin after lookAt)
        model.rotation.y = Math.PI * 0.5;
        l2Marker.spacecraftPivot.add(model);
        loadedSpacecraftModels.push(model);
      });
    }
  }

  // 1. Whisper-thin collinear Sun–Earth syzygy axis: L3 -> Sun -> L1 -> Earth -> L2
  const collinearGeo = new THREE.BufferGeometry();
  const collinearAttr = new THREE.BufferAttribute(new Float32Array(5 * 3), 3);
  collinearAttr.setUsage(THREE.DynamicDrawUsage);
  collinearGeo.setAttribute('position', collinearAttr);
  const collinearLine = new THREE.Line(
    collinearGeo,
    new THREE.LineBasicMaterial({
      color: 0xfcd34d,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  collinearLine.frustumCulled = false;
  collinearLine.renderOrder = 4;
  root.add(collinearLine);

  // 2. Whisper-thin equilateral triangle guides: Sun-L4-Earth and Sun-L5-Earth
  const triGeo = new THREE.BufferGeometry();
  const triAttr = new THREE.BufferAttribute(new Float32Array(8 * 3), 3);
  triAttr.setUsage(THREE.DynamicDrawUsage);
  triGeo.setAttribute('position', triAttr);
  const triangleGuides = new THREE.LineSegments(
    triGeo,
    new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  triangleGuides.frustumCulled = false;
  triangleGuides.renderOrder = 4;
  root.add(triangleGuides);

  // 3. Delicate ±60° Trojan orbital corridor arc connecting L5 -> Earth -> L4
  const arcGeo = new THREE.BufferGeometry();
  const arcAttr = new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3);
  arcAttr.setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcAttr);
  const trojanArc = new THREE.Line(
    arcGeo,
    new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  trojanArc.frustumCulled = false;
  trojanArc.renderOrder = 4;
  root.add(trojanArc);

  const posArray = markers.map((m) => m.position);

  const _hJwstScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const _hEarthScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

  const update = (
    earthPos: { x: number; y: number; z: number },
    earthAheadPos: { x: number; y: number; z: number },
    earthVisualRadius: number,
    lunaOrbitRadiusScene: number,
    cameraPos: THREE.Vector3,
    selectedId: SunEarthLagrangeId | null,
    elapsedSec: number,
    pulseHighlight = false,
    reducedMotion = false,
    hoveredId: SunEarthLagrangeId | null = null,
    simDays?: number
  ): boolean => {
    const ok = computeSunEarthLagrangePositions(
      earthPos,
      earthAheadPos,
      earthVisualRadius,
      lunaOrbitRadiusScene,
      posArray
    );
    if (!ok) {
      root.visible = false;
      return false;
    }

    ensureLagrangeNasaModelsLoaded();

    const rScene = Math.hypot(earthPos.x, earthPos.y, earthPos.z);
    const hTable = typeof simDays === 'number' ? getActiveHorizonsTable() : null;
    const hJd = typeof simDays === 'number' ? simDaysToJd(simDays) : NaN;
    const hJwst = hTable ? sampleHorizonsBodyState(hTable, 'jwst', hJd, _hJwstScratch) : null;
    const hEarth = hTable && hJwst ? sampleHorizonsBodyState(hTable, 'earth', hJd, _hEarthScratch) : null;

    // Update subtle marker icon sprites with gentle camera-distance scaling
    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      m.sprite.position.copy(m.position);
      const dCam = Math.max(2, cameraPos.distanceTo(m.position));
      const isSelected = selectedId === m.meta.id;
      const isHovered = hoveredId === m.meta.id;
      const baseScale = THREE.MathUtils.clamp(dCam * 0.036, 0.85, 3.2);
      const pulse = pulseHighlight
        ? computeLagrangeMarkerPulse(elapsedSec, i, m.meta.stability, reducedMotion)
        : null;
      const gentleBreath = isHovered
        ? 1.32
        : isSelected
          ? 1.24 + 0.05 * Math.sin(elapsedSec * 3.0)
          : pulse
            ? pulse.reticleScale
            : 1.0;
      const s = baseScale * gentleBreath;
      m.sprite.scale.set(s, s, 1);

      if (m.spacecraftPivot) {
        if (m.meta.id === 'L2' && hJwst && hEarth) {
          // Real Horizons geocentric L2 halo offset (dx, dz, dy) scaled to the L2 visual clearance
          const dx = hJwst.x - hEarth.x;
          const dy = hJwst.y - hEarth.y;
          const dz = hJwst.z - hEarth.z;
          const l2DistScene = Math.hypot(
            m.position.x - earthPos.x,
            m.position.y - earthPos.y,
            m.position.z - earthPos.z
          );
          const scale = l2DistScene / 0.01; // ~0.010 AU Sun-Earth L2 equilibrium distance
          m.spacecraftPivot.position.set(
            earthPos.x + dx * scale,
            earthPos.y + dz * scale,
            earthPos.z + dy * scale
          );
        } else {
          // Gentle halo/Lissajous vertical float around L1/L2 equilibrium point
          const bob = reducedMotion ? 0 : Math.sin(elapsedSec * 1.4 + i * 1.7) * 0.14;
          m.spacecraftPivot.position.set(m.position.x, m.position.y + bob, m.position.z);
        }
        m.spacecraftPivot.lookAt(_originVec);
        const craftScale =
          THREE.MathUtils.clamp(dCam * 0.022, 0.42, 1.45) * (isSelected || isHovered ? 1.22 : 1.0);
        m.spacecraftPivot.scale.setScalar(craftScale);
      }

      const mat = m.sprite.material as THREE.SpriteMaterial;
      mat.opacity = isHovered
        ? 1.0
        : isSelected
          ? 0.98
          : selectedId
            ? 0.56
            : pulse
              ? pulse.reticleOpacity
              : 0.84;
    }

    // Collinear line: L3 -> Sun -> L1 -> Earth -> L2
    const pL1 = markers[0].position;
    const pL2 = markers[1].position;
    const pL3 = markers[2].position;
    const pL4 = markers[3].position;
    const pL5 = markers[4].position;

    collinearAttr.setXYZ(0, pL3.x, pL3.y, pL3.z);
    collinearAttr.setXYZ(1, 0, 0, 0);
    collinearAttr.setXYZ(2, pL1.x, pL1.y, pL1.z);
    collinearAttr.setXYZ(3, earthPos.x, earthPos.y, earthPos.z);
    collinearAttr.setXYZ(4, pL2.x, pL2.y, pL2.z);
    collinearAttr.needsUpdate = true;

    // Equilateral Trojan triangle guides
    triAttr.setXYZ(0, 0, 0, 0);
    triAttr.setXYZ(1, pL4.x, pL4.y, pL4.z);
    triAttr.setXYZ(2, pL4.x, pL4.y, pL4.z);
    triAttr.setXYZ(3, earthPos.x, earthPos.y, earthPos.z);
    triAttr.setXYZ(4, 0, 0, 0);
    triAttr.setXYZ(5, pL5.x, pL5.y, pL5.z);
    triAttr.setXYZ(6, pL5.x, pL5.y, pL5.z);
    triAttr.setXYZ(7, earthPos.x, earthPos.y, earthPos.z);
    triAttr.needsUpdate = true;

    // ±60° Trojan orbital corridor arc along Earth's orbit
    _uVec.set(earthPos.x, earthPos.y, earthPos.z).normalize();
    _aheadVec.set(earthAheadPos.x, earthAheadPos.y, earthAheadPos.z);
    _nVec.copy(_uVec).cross(_aheadVec);
    if (_nVec.lengthSq() < 1e-8) {
      _nVec.set(0, 1, 0);
    } else {
      _nVec.normalize();
    }
    _tVec.copy(_nVec).cross(_uVec).normalize();

    const startRad = -Math.PI / 3;
    const spanRad = (Math.PI * 2) / 3;
    for (let s = 0; s <= ARC_SEGMENTS; s++) {
      const ang = startRad + (s / ARC_SEGMENTS) * spanRad;
      const cosA = Math.cos(ang) * rScene;
      const sinA = Math.sin(ang) * rScene;
      arcAttr.setXYZ(
        s,
        _uVec.x * cosA + _tVec.x * sinA,
        _uVec.y * cosA + _tVec.y * sinA,
        _uVec.z * cosA + _tVec.z * sinA
      );
    }
    arcAttr.needsUpdate = true;

    return true;
  };

  const dispose = () => {
    disposed = true;
    loadedSpacecraftModels.forEach((model) => {
      disposeClonedModelTree(model, false);
    });
    loadedSpacecraftModels.length = 0;
  };

  return {
    root,
    markers,
    update,
    dispose,
  };
}
