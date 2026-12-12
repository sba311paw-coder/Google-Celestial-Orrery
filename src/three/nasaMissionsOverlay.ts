/**
 * NASA Active & Historic Solar System Spacecraft Fleet Overlay
 *
 * Renders authentic NASA 3D Resources (.glb) spacecraft orbiting their real Solar System hosts:
 * - Parker Solar Probe (inner coronal flyby around Sol)
 * - Hubble Space Telescope (Low Earth Orbit)
 * - TESS (2:1 lunar-resonant High Earth Orbit)
 * - Kepler Space Telescope (Earth-trailing heliocentric orbit)
 * - Juno (polar orbit around Jupiter)
 * - Cassini–Huygens (ring-grazing inclined orbit around Saturn)
 *
 * Each spacecraft displays a lightweight procedural placeholder while its NASA .glb loads
 * asynchronously, accompanied by a delicate inclined orbital track and subtle beacon glow.
 */

import * as THREE from 'three';
import {
  buildNasaAssetProxyUrl,
  NASA_ORBITING_FLEET_IDS,
  NASA_SPACECRAFT_ASSETS,
  NasaSpacecraftAsset,
  NasaSpacecraftId,
} from '../data/nasa3dResources';
import { disposeClonedModelTree, loadNormalizedGlbModel } from './nasaAssetLoader';
import {
  getActiveHorizonsTable,
  HorizonsStateVector,
  mapSolarAuToSceneRadius,
  sampleHorizonsBodyState,
  simDaysToJd,
} from '../data/horizonsEphemeris';

export interface NasaFleetHostBodyState {
  position: THREE.Vector3;
  visualRadius: number;
  orbitRadiusScene: number;
}

export interface BuiltNasaMissionsOverlay {
  root: THREE.Group;
  getSpacecraftPosition: (id: NasaSpacecraftId, out: THREE.Vector3) => boolean;
  update: (params: {
    simDays: number;
    elapsedSec: number;
    camera: THREE.Camera;
    hosts: Readonly<Record<string, NasaFleetHostBodyState>>;
    visible: boolean;
    selectedId?: NasaSpacecraftId | null;
    reducedMotion?: boolean;
  }) => void;
  dispose: () => void;
}

interface FleetCraftNode {
  asset: NasaSpacecraftAsset;
  orbitGroup: THREE.Group;
  orbitLine: THREE.Line;
  orbitMat: THREE.ShaderMaterial;
  craftPivot: THREE.Group;
  placeholder: THREE.Group;
  nasaModel: THREE.Group | null;
  beaconSprite: THREE.Sprite;
  beaconMat: THREE.SpriteMaterial;
  worldPos: THREE.Vector3;
  phaseOffsetRad: number;
  baseRotX: number;
  baseRotZ: number;
}

const ORBIT_RING_SEGMENTS = 96;
const _origin = new THREE.Vector3(0, 0, 0);
const _tmpWorld = new THREE.Vector3();
const _hCraftScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const _hHostScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

function createFleetBeaconTexture(hexColor: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.3, `${hexColor}cc`);
    grad.addColorStop(0.65, `${hexColor}2a`);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlaceholderCraft(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2e8f0'),
    metalness: 0.7,
    roughness: 0.3,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.3,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d4ed8'),
    metalness: 0.55,
    roughness: 0.25,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.2,
  });

  const bus = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), bodyMat);
  g.add(bus);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.34), panelMat);
  g.add(wing);

  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 12, 1, true), bodyMat);
  dish.position.z = 0.26;
  dish.rotation.x = Math.PI / 2;
  g.add(dish);

  return g;
}

function createUnitOrbitLoop(
  colorHex: string,
  phaseSeed: number
): {
  line: THREE.Line;
  material: THREE.ShaderMaterial;
} {
  const pts = new Float32Array((ORBIT_RING_SEGMENTS + 1) * 3);
  const phases = new Float32Array(ORBIT_RING_SEGMENTS + 1);
  for (let i = 0; i <= ORBIT_RING_SEGMENTS; i++) {
    const t = i / ORBIT_RING_SEGMENTS;
    const a = t * Math.PI * 2;
    pts[i * 3] = Math.cos(a);
    pts[i * 3 + 1] = 0;
    pts[i * 3 + 2] = Math.sin(a);
    phases[i] = t;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.36 },
      uCraftPhase: { value: 0.0 },
      uTime: { value: 0.0 },
      uAnimStrength: { value: 1.0 },
      uPhaseSeed: { value: phaseSeed },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uCraftPhase;
      uniform float uTime;
      uniform float uAnimStrength;
      uniform float uPhaseSeed;
      varying float vPhase;
      void main() {
        const float TAU = 6.28318530718;
        float trailAge = fract(uCraftPhase - vPhase);
        float wake = exp(-trailAge * 4.2);
        float flowWave = pow(0.5 + 0.5 * cos(TAU * (vPhase * 2.0 - uTime * 0.28 + uPhaseSeed)), 5.0);
        float pulse = uAnimStrength * (0.55 * wake + 0.45 * flowWave);
        vec3 col = mix(uColor, vec3(1.0), pulse * 0.42);
        float alpha = clamp(uOpacity * (0.52 + 0.85 * wake + 0.55 * uAnimStrength * flowWave), 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const line = new THREE.Line(geo, mat);
  line.renderOrder = 3;
  return { line, material: mat };
}

export function buildNasaMissionsOverlay(): BuiltNasaMissionsOverlay {
  const root = new THREE.Group();
  root.name = 'nasa-missions-fleet-overlay';
  root.visible = false;

  let disposed = false;
  let modelsLoadedRequested = false;
  const beaconTextures: THREE.CanvasTexture[] = [];
  const nodes = new Map<NasaSpacecraftId, FleetCraftNode>();

  NASA_ORBITING_FLEET_IDS.forEach((id, idx) => {
    const asset = NASA_SPACECRAFT_ASSETS[id];
    const orbitGroup = new THREE.Group();
    orbitGroup.name = `nasa-mission-${id}`;
    const baseRotX = THREE.MathUtils.degToRad(asset.inclinationDeg ?? 0);
    const baseRotZ = THREE.MathUtils.degToRad((idx * 37) % 180) * 0.18;
    orbitGroup.rotation.x = baseRotX;
    orbitGroup.rotation.z = baseRotZ;

    const { line: orbitLine, material: orbitMat } = createUnitOrbitLoop(
      asset.colorHex,
      idx * 0.23
    );
    orbitGroup.add(orbitLine);

    const craftPivot = new THREE.Group();
    const placeholder = createPlaceholderCraft(asset.colorHex);
    craftPivot.add(placeholder);

    const bTex = createFleetBeaconTexture(asset.colorHex);
    beaconTextures.push(bTex);
    const beaconMat = new THREE.SpriteMaterial({
      map: bTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beaconSprite = new THREE.Sprite(beaconMat);
    beaconSprite.scale.set(2.2, 2.2, 1);
    craftPivot.add(beaconSprite);

    orbitGroup.add(craftPivot);
    root.add(orbitGroup);

    nodes.set(id, {
      asset,
      orbitGroup,
      orbitLine,
      orbitMat,
      craftPivot,
      placeholder,
      nasaModel: null,
      beaconSprite,
      beaconMat,
      worldPos: new THREE.Vector3(),
      phaseOffsetRad: idx * 1.17 + 0.45,
      baseRotX,
      baseRotZ,
    });
  });

  function ensureModelsRequested() {
    if (modelsLoadedRequested || disposed) return;
    modelsLoadedRequested = true;

    nodes.forEach((node) => {
      const url = buildNasaAssetProxyUrl(node.asset.repoPath);
      void loadNormalizedGlbModel(url, {
        targetRadius: 0.85,
        emissiveLift: 0.2,
        emissiveTintHex: node.asset.colorHex,
      }).then((model) => {
        if (!model || disposed) {
          if (model) disposeClonedModelTree(model, false);
          return;
        }
        node.nasaModel = model;
        node.craftPivot.add(model);
        node.placeholder.visible = false;
      });
    });
  }

  return {
    root,
    getSpacecraftPosition: (id, out) => {
      const node = nodes.get(id);
      if (!node || !root.visible) return false;
      out.copy(node.worldPos);
      return true;
    },
    update: ({ simDays, elapsedSec, camera, hosts, visible, selectedId = null, reducedMotion = false }) => {
      root.visible = visible;
      if (!visible) return;

      ensureModelsRequested();

      const hTable = getActiveHorizonsTable();
      const jd = simDaysToJd(simDays);

      nodes.forEach((node) => {
        const { asset } = node;
        const host = hosts[asset.hostId];
        if (!host) {
          node.orbitGroup.visible = false;
          return;
        }
        node.orbitGroup.visible = true;

        let craftPhase01 = 0;
        let usedHorizons = false;

        if (hTable && asset.id === 'parker-solar-probe') {
          const pState = sampleHorizonsBodyState(hTable, 'parker-solar-probe', jd, _hCraftScratch);
          if (pState) {
            const rAU = Math.max(1e-5, Math.hypot(pState.x, pState.y, pState.z));
            const sceneR = Math.max(host.visualRadius * 1.15, mapSolarAuToSceneRadius(rAU));
            const ux = pState.x / rAU;
            const uy = pState.z / rAU;
            const uz = pState.y / rAU;
            node.orbitGroup.position.set(0, 0, 0);
            node.orbitGroup.rotation.set(0, 0, 0);
            node.orbitLine.scale.setScalar(sceneR);
            node.craftPivot.position.set(ux * sceneR, uy * sceneR, uz * sceneR);
            const ang = Math.atan2(uz, ux);
            craftPhase01 = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
            usedHorizons = true;
          }
        } else if (hTable && asset.id === 'juno') {
          const jState = sampleHorizonsBodyState(hTable, 'juno', jd, _hCraftScratch);
          const jupState = sampleHorizonsBodyState(hTable, 'jupiter', jd, _hHostScratch);
          if (jState && jupState) {
            const dx = jState.x - jupState.x;
            const dy = jState.y - jupState.y;
            const dz = jState.z - jupState.z;
            const distAU = Math.hypot(dx, dy, dz);
            if (distAU > 1e-7) {
              const ux = dx / distAU;
              const uy = dz / distAU;
              const uz = dy / distAU;
              // Scale Jovicentric distance (~0.0005..0.025 AU) cleanly outside Jupiter's visual sphere
              const normDist = Math.min(1.6, distAU / 0.014);
              const rScene = host.visualRadius * (1.28 + normDist * 1.1);
              node.orbitGroup.position.copy(host.position);
              node.orbitGroup.rotation.set(0, 0, 0);
              node.orbitLine.scale.setScalar(rScene);
              node.craftPivot.position.set(ux * rScene, uy * rScene, uz * rScene);
              const ang = Math.atan2(uz, ux);
              craftPhase01 = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
              usedHorizons = true;
            }
          }
        }

        if (!usedHorizons) {
          node.orbitGroup.rotation.set(node.baseRotX, 0, node.baseRotZ);
          if (asset.hostType === 'heliocentric') {
            // Kepler trails Earth along ~1.01 AU heliocentric ring
            node.orbitGroup.position.set(0, 0, 0);
            const orbitR = host.orbitRadiusScene * 1.035;
            node.orbitLine.scale.setScalar(orbitR);
            const earthAngle = Math.atan2(host.position.z, host.position.x);
            const trailLagRad = 0.34 + 0.04 * Math.sin(elapsedSec * 0.25);
            const ang = earthAngle - trailLagRad;
            craftPhase01 = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
            node.craftPivot.position.set(Math.cos(ang) * orbitR, 0, Math.sin(ang) * orbitR);
          } else {
            node.orbitGroup.position.copy(host.position);
            const orbitR = host.visualRadius * (asset.orbitRadiusFactor ?? 1.6);
            node.orbitLine.scale.setScalar(orbitR);
            const period = Math.max(0.5, asset.orbitalPeriodDays ?? 10);
            // Smooth orbital progression combining simulation time and gentle real-time motion
            const ang =
              node.phaseOffsetRad +
              (simDays / period) * Math.PI * 2 +
              elapsedSec * (0.28 / Math.sqrt(period));
            craftPhase01 = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
            // Slight eccentricity for Parker Solar Probe & TESS
            const ecc =
              asset.id === 'parker-solar-probe' ? 0.32 : asset.id === 'tess' ? 0.26 : 0.0;
            const r = orbitR * (1 - ecc * Math.cos(ang));
            node.craftPivot.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
          }
        }

        // Compute world position for camera-adaptive scaling & HUD labels
        node.orbitGroup.updateMatrixWorld();
        node.craftPivot.getWorldPosition(_tmpWorld);
        node.worldPos.copy(_tmpWorld);

        // Orient Parker heat shield toward the Sun, others toward host/Sun
        if (asset.id === 'parker-solar-probe') {
          node.craftPivot.lookAt(_origin);
        } else {
          node.craftPivot.lookAt(host.position);
          node.craftPivot.rotateY(elapsedSec * 0.18);
        }

        const isSelected = selectedId === asset.id;
        const camDist = Math.max(1.2, camera.position.distanceTo(_tmpWorld));
        // Subtle when zoomed far out; rich crisp NASA 3D spacecraft detail when zoomed into host
        const distFactor = isSelected
          ? THREE.MathUtils.clamp(camDist * 0.045, 0.58, 1.45)
          : THREE.MathUtils.clamp(camDist * 0.015, 0.34, 1.35);
        const s = asset.sceneScale * distFactor;
        node.craftPivot.scale.setScalar(s);

        // Animate directional orbital pulse & highlight when focused
        const nearBoost = THREE.MathUtils.clamp(1.2 - camDist / 72, 0.22, 1.0);
        node.orbitMat.uniforms.uOpacity.value = isSelected ? 0.85 : 0.16 + nearBoost * 0.38;
        node.orbitMat.uniforms.uCraftPhase.value = craftPhase01;
        node.orbitMat.uniforms.uTime.value = elapsedSec;
        node.orbitMat.uniforms.uAnimStrength.value = reducedMotion ? 0.0 : 1.0;
        node.beaconMat.opacity = isSelected ? 0.92 : 0.32 + nearBoost * 0.56;
      });
    },
    dispose: () => {
      disposed = true;
      beaconTextures.forEach((t) => t.dispose());
      nodes.forEach((node) => {
        node.orbitLine.geometry.dispose();
        node.orbitMat.dispose();
        node.beaconMat.dispose();
        disposeClonedModelTree(node.placeholder, true);
        if (node.nasaModel) {
          disposeClonedModelTree(node.nasaModel, false);
        }
      });
      nodes.clear();
    },
  };
}
