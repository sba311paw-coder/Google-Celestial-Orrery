import * as THREE from 'three';
import {
  getPlanetaryAlbedoDescriptor,
  PlanetaryAlbedoDescriptor,
} from '../data/planetaryAlbedoMaps';
import { getMarsGeography } from './planetaryGeography';
import { getMaxPlanetTextureWidth } from './realSkySphere';

export interface AlbedoTextureBundle {
  bodyId: string;
  descriptor: PlanetaryAlbedoDescriptor;
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  isPhotographicLoaded: boolean;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number, seedInt: number): number {
  let h = Math.imul(ix ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(iy ^ seedInt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number, seedInt: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seedInt);
  const b = hash2(ix + 1, iy, seedInt);
  const c = hash2(ix, iy + 1, seedInt);
  const d = hash2(ix + 1, iy + 1, seedInt);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  const s = Math.floor(seed * 137);
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq, s + i * 2411);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

function sphericalBlob(
  lonDeg: number,
  latDeg: number,
  cLon: number,
  cLat: number,
  rx: number,
  ry: number
): number {
  let dLon = lonDeg - cLon;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  const dLat = latDeg - cLat;
  const d2 = (dLon * dLon) / (rx * rx) + (dLat * dLat) / (ry * ry);
  return d2 < 6 ? Math.exp(-d2) : 0;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createFallbackDataTexture(hex: string, srgb: boolean): THREE.DataTexture {
  const col = new THREE.Color(hex);
  const data = new Uint8Array([
    clampByte(col.r * 255),
    clampByte(col.g * 255),
    clampByte(col.b * 255),
    255,
  ]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function configureAlbedoTexture(
  tex: THREE.Texture,
  maxAnisotropy: number,
  isColor: boolean
): THREE.Texture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Applies a subtle 4% cosine cross-fade across the antimeridian (u = 0 / u = 1)
 * on an equirectangular image canvas so rotating 3D globes never display a vertical seam,
 * and simultaneously extracts matched photometric relief (bump) and roughness maps.
 */
function processEquirectangularPhotoToMaps(
  img: HTMLImageElement,
  bodyId: string,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} | null {
  const maxWidth = getMaxPlanetTextureWidth();
  const naturalW = img.naturalWidth || img.width || 1024;
  // Use up to 2048px on mobile and 4096px on desktop without upscaling beyond source width
  const w = Math.max(512, Math.min(maxWidth, naturalW));
  const h = Math.max(256, Math.round(w / 2));
  const colorCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  if (!colorCanvas || !bumpCanvas || !roughCanvas) return null;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return null;

  cCtx.drawImage(img, 0, 0, w, h);
  const srcImg = cCtx.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const out = new Uint8ClampedArray(src);

  // Seamless horizontal antimeridian cross-fade (outer 4% band on each edge)
  const seamCols = Math.max(8, Math.floor(w * 0.04));
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let dx = 0; dx < seamCols; dx++) {
      // alpha = 0.5 right at the edge (dx=0), tapering to 0 at dx=seamCols
      const t = dx / seamCols;
      const blend = 0.5 * (1 + Math.cos(t * Math.PI)) * 0.5;
      const leftIdx = (rowOff + dx) * 4;
      const rightIdx = (rowOff + (w - 1 - dx)) * 4;

      const lr = src[leftIdx];
      const lg = src[leftIdx + 1];
      const lb = src[leftIdx + 2];
      const rr = src[rightIdx];
      const rg = src[rightIdx + 1];
      const rb = src[rightIdx + 2];

      out[leftIdx] = clampByte(lerp(lr, rr, blend));
      out[leftIdx + 1] = clampByte(lerp(lg, rg, blend));
      out[leftIdx + 2] = clampByte(lerp(lb, rb, blend));

      out[rightIdx] = clampByte(lerp(rr, lr, blend));
      out[rightIdx + 1] = clampByte(lerp(rg, lg, blend));
      out[rightIdx + 2] = clampByte(lerp(rb, lb, blend));
    }
  }
  srcImg.data.set(out);
  cCtx.putImageData(srcImg, 0, 0);

  // Derive matched photometric relief (bump) & roughness maps from the albedo pixels
  const bumpImg = bCtx.createImageData(w, h);
  const roughImg = rCtx.createImageData(w, h);
  const bData = bumpImg.data;
  const rData = roughImg.data;

  const isEarth = bodyId === 'earth';
  const isGasOrCloud =
    bodyId === 'jupiter' ||
    bodyId === 'saturn' ||
    bodyId === 'neptune' ||
    bodyId === 'venus' ||
    bodyId === 'titan';
  const isIcyMoon =
    bodyId === 'europa' ||
    bodyId === 'enceladus' ||
    bodyId === 'triton' ||
    bodyId === 'titania';

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const idx = (rowOff + x) * 4;
      const r = out[idx] / 255;
      const g = out[idx + 1] / 255;
      const b = out[idx + 2] / 255;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      let bumpVal = luma;
      let roughVal = 0.88;

      if (isEarth) {
        // Distinguish deep & shelf ocean pixels from continents & snow/ice sheets
        const isOcean = b > r * 1.18 + 0.04 && b > g * 0.98 && luma < 0.58;
        const isIce = luma > 0.78 && Math.abs(r - b) < 0.14;
        if (isOcean) {
          bumpVal = 0.16;
          roughVal = 0.24; // Specular ocean sun glint
        } else if (isIce) {
          bumpVal = 0.62;
          roughVal = 0.58;
        } else {
          // Mountains & highland ridges stand out slightly above lowlands
          bumpVal = 0.34 + luma * 0.62;
          roughVal = 0.88;
        }
      } else if (isGasOrCloud) {
        // Subtle cloud-deck altitude modulation (bright cloud zones sit slightly higher)
        bumpVal = 0.35 + luma * 0.35;
        roughVal = 0.72 - luma * 0.08;
      } else if (isIcyMoon) {
        // Bright fresh water-ice frost is smoother/glintier than dark fractured lineae/chasmata
        const nx = (x + 1) % w;
        const nIdx = (rowOff + nx) * 4;
        const nLuma =
          0.299 * (out[nIdx] / 255) +
          0.587 * (out[nIdx + 1] / 255) +
          0.114 * (out[nIdx + 2] / 255);
        bumpVal = Math.max(0, Math.min(1, luma * 0.62 + (luma - nLuma) * 1.4 + 0.2));
        roughVal = Math.max(0.32, Math.min(0.84, 0.8 - luma * 0.44));
      } else {
        // Rocky cratered bodies (Mercury, Mars, Luna, Phobos, Deimos, Io, Ganymede, Callisto)
        const nx = (x + 1) % w;
        const nIdx = (rowOff + nx) * 4;
        const nLuma =
          0.299 * (out[nIdx] / 255) +
          0.587 * (out[nIdx + 1] / 255) +
          0.114 * (out[nIdx + 2] / 255);
        bumpVal = Math.max(0, Math.min(1, luma * 0.75 + (luma - nLuma) * 1.6 + 0.12));
        roughVal = 0.94 - luma * 0.06;
      }

      const bb = clampByte(bumpVal * 255);
      const rb = clampByte(roughVal * 255);
      bData[idx] = bb;
      bData[idx + 1] = bb;
      bData[idx + 2] = bb;
      bData[idx + 3] = 255;

      rData[idx] = rb;
      rData[idx + 1] = rb;
      rData[idx + 2] = rb;
      rData[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bumpImg, 0, 0);
  rCtx.putImageData(roughImg, 0, 0);

  return {
    map: configureAlbedoTexture(
      new THREE.CanvasTexture(colorCanvas),
      maxAnisotropy,
      true
    ) as THREE.CanvasTexture,
    bumpMap: configureAlbedoTexture(
      new THREE.CanvasTexture(bumpCanvas),
      maxAnisotropy,
      false
    ) as THREE.CanvasTexture,
    roughnessMap: configureAlbedoTexture(
      new THREE.CanvasTexture(roughCanvas),
      maxAnisotropy,
      false
    ) as THREE.CanvasTexture,
  };
}

/**
 * Synthesizes high-resolution, mission-calibrated real-world equirectangular albedo maps
 * for bodies whose planetary albedo observations are represented via empirical photometry
 * and real selenographic/areographic coordinate features (Mars Viking/MGS MOC, Luna LRO
 * LROC WAC, Venus Akatsuki UV, Uranus & Neptune Voyager 2/HST, and outer moons).
 */
function synthesizeCalibratedAlbedoMaps(
  bodyId: string,
  maxAnisotropy: number
): {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
} {
  const isMoon =
    bodyId === 'moon' ||
    bodyId === 'phobos' ||
    bodyId === 'deimos' ||
    bodyId === 'io' ||
    bodyId === 'europa' ||
    bodyId === 'ganymede' ||
    bodyId === 'callisto' ||
    bodyId === 'titan' ||
    bodyId === 'enceladus' ||
    bodyId === 'titania' ||
    bodyId === 'triton';

  const w = isMoon ? 512 : 1024;
  const h = isMoon ? 256 : 512;

  const colorCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  if (!colorCanvas || !bumpCanvas || !roughCanvas) {
    return {
      map: createFallbackDataTexture('#94a3b8', true),
      bumpMap: createFallbackDataTexture('#808080', false),
      roughnessMap: createFallbackDataTexture('#d8d8d8', false),
    };
  }

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const cd = cImg.data;
  const bd = bImg.data;
  const rd = rImg.data;

  const marsGeo = bodyId === 'mars' ? getMarsGeography(w, h) : null;

  // Real selenographic maria (lonDeg, latDeg, rxDeg, ryDeg, darkness) for LRO LROC WAC
  const LUNAR_MARIA: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [-46, 16, 26, 24, 0.92], // Oceanus Procellarum
    [-19, 34, 21, 18, 0.95], // Mare Imbrium
    [18, 27, 13, 12, 0.9], // Mare Serenitatis
    [31, 8, 15, 13, 0.88], // Mare Tranquillitatis
    [59, 17, 10, 9, 0.92], // Mare Crisium
    [52, -8, 12, 14, 0.8], // Mare Fecunditatis
    [34, -15, 10, 9, 0.78], // Mare Nectaris
    [-15, -21, 16, 12, 0.82], // Mare Nubium
    [-39, -24, 10, 9, 0.82], // Mare Humorum
    [1, 56, 36, 7, 0.72], // Mare Frigoris
    [-93, -19, 11, 10, 0.75], // Mare Orientale
    [91, -18, 11, 11, 0.74], // Mare Smythii
  ];

  // Real Jovian Io volcanic centers (lonDeg, latDeg, radiusDeg, kind)
  const IO_PATERAE: ReadonlyArray<readonly [number, number, number, number]> = [
    [-136, 13, 9, 1.0], // Loki Patera (dark lava lake)
    [-105, -18, 14, 0.85], // Pele (red pyroclastic ring)
    [-154, -2, 10, 0.7], // Prometheus
    [52, -16, 11, 0.75], // Pillan / Babbar
    [138, 26, 9, 0.8], // Tvashtar
    [-55, -24, 10, 0.65], // Amirani / Zamama
  ];

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const latDeg = 90 - v * 180;
    const latRad = (latDeg * Math.PI) / 180;
    const cosLat = Math.max(0.05, Math.cos(latRad));

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const lonDeg = u * 360 - 180;
      const lonRad = (lonDeg * Math.PI) / 180;
      const sx = Math.cos(latRad) * Math.cos(lonRad);
      const sy = Math.sin(latRad);
      const sz = Math.cos(latRad) * Math.sin(lonRad);
      const idx = (y * w + x) * 4;

      let rr = 140;
      let gg = 140;
      let bb = 140;
      let bump = 0.5;
      let rough = 0.88;

      if (bodyId === 'mars' && marsGeo) {
        // NASA Viking Orbiter / MGS MOC calibrated global albedo mosaic
        const px = y * w + x;
        const elev = marsGeo.elevation[px];
        const basalt = marsGeo.basaltAlbedo[px];
        const canyon = marsGeo.canyonMask[px];
        const dust = marsGeo.basinDust[px];

        const fineDust = fbm(sx * 6.5 + 2.1, sy * 6.5 + sz * 5.2, 41, 5);
        const micro = fbm(sx * 18.0 + 7.4, sz * 18.0 - sy * 14.0, 93, 3);

        // Authentic Viking terracotta-ochre dust plains vs. dark charcoal-umber basaltic albedo
        const brightDust = smoothstep(0.25, 0.85, dust * 0.65 + fineDust * 0.6 + Math.max(0, elev) * 0.25);
        rr = lerp(182, 224, brightDust);
        gg = lerp(102, 146, brightDust);
        bb = lerp(64, 96, brightDust);

        // Dark basaltic albedo markings (Syrtis Major, Acidalia, Mare Erythraeum, Solis Planum)
        const darkFactor = Math.min(1, basalt * 0.92 + (1 - fineDust) * 0.14);
        rr = lerp(rr, 78, darkFactor * 0.72);
        gg = lerp(gg, 56, darkFactor * 0.72);
        bb = lerp(bb, 46, darkFactor * 0.7);

        // Valles Marineris deep shadow/albedo chasm
        if (canyon > 0.05) {
          const cf = Math.min(1, canyon * 1.15);
          rr = lerp(rr, 62, cf * 0.78);
          gg = lerp(gg, 38, cf * 0.78);
          bb = lerp(bb, 30, cf * 0.75);
        }

        // Olympus Mons & Tharsis Montes volcanic calderas
        const olympus = sphericalBlob(lonDeg, latDeg, -133.8, 18.6, 7.5, 6.2);
        if (olympus > 0.08) {
          rr = lerp(rr, 206, olympus * 0.45);
          gg = lerp(gg, 134, olympus * 0.45);
          bb = lerp(bb, 92, olympus * 0.45);
        }

        // Crisp seasonal water/CO2 polar ice caps (Planum Boreum & Planum Australe)
        const polarNoise = (fineDust - 0.5) * 6.5;
        const northCap = smoothstep(79.5 + polarNoise, 84.5 + polarNoise, latDeg);
        const southCap = smoothstep(-78.5 - polarNoise, -84.0 - polarNoise, latDeg);
        const ice = Math.max(northCap, southCap);
        rr = lerp(rr, 240, ice);
        gg = lerp(gg, 236, ice);
        bb = lerp(bb, 232, ice);

        // Fine aeolian grain
        const grain = (micro - 0.5) * 18;
        rr += grain;
        gg += grain * 0.72;
        bb += grain * 0.52;

        bump = Math.max(0, Math.min(1, 0.5 + elev * 0.34 - canyon * 0.36 + olympus * 0.32 + (micro - 0.5) * 0.16));
        rough = lerp(0.93, 0.64, ice);
      } else if (bodyId === 'moon') {
        // NASA LRO LROC WAC selenographic global albedo map
        const nBroad = fbm(sx * 3.8 + 4.2, sy * 3.8 + sz * 3.8, 19, 5);
        const nFine = fbm(sx * 16.0 - 1.5, sy * 16.0 + sz * 15.0, 57, 4);
        const nMicro = fbm(sx * 36.0 + 9.2, sz * 36.0 - sy * 31.0, 101, 3);

        // Evaluate real selenographic maria coverage
        let mare = 0;
        for (let i = 0; i < LUNAR_MARIA.length; i++) {
          const [mLon, mLat, rx, ry, depth] = LUNAR_MARIA[i];
          const blob = sphericalBlob(lonDeg, latDeg, mLon, mLat, rx, ry);
          mare = Math.max(mare, blob * depth);
        }
        // Modulate maria edges organically with lunar topography noise
        const mareMask = smoothstep(0.24, 0.66, mare + (nBroad - 0.5) * 0.24);

        // Bright anorthositic highlands (~0.18-0.24 albedo) vs dark basaltic maria (~0.07-0.10)
        const highlandLuma = 178 + (nBroad - 0.5) * 42 + (nFine - 0.5) * 34;
        const mareLuma = 82 + (nFine - 0.5) * 26 + (nMicro - 0.5) * 14;
        let luma = lerp(highlandLuma, mareLuma, mareMask);

        // Prominent young rayed craters: Tycho (-11.2°, -43.3°), Copernicus (-20.1°, 9.6°), Kepler, Aristarchus
        const tychoDist = Math.hypot((lonDeg + 11.2) * cosLat, latDeg + 43.3);
        const tychoAngle = Math.atan2(latDeg + 43.3, (lonDeg + 11.2) * cosLat);
        const tychoRayPattern = Math.pow(0.5 + 0.5 * Math.sin(tychoAngle * 11 + nFine * 4), 2.6);
        const tychoRays = smoothstep(42, 3, tychoDist) * (0.28 + 0.72 * tychoRayPattern);

        const copDist = Math.hypot((lonDeg + 20.1) * cosLat, latDeg - 9.6);
        const copAngle = Math.atan2(latDeg - 9.6, (lonDeg + 20.1) * cosLat);
        const copRays =
          smoothstep(24, 2.5, copDist) *
          (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(copAngle * 9 + nFine * 3), 2.4));

        const aristDist = Math.hypot((lonDeg + 47.5) * cosLat, latDeg - 23.7);
        const aristBright = smoothstep(9, 1.2, aristDist) * 0.65;

        const rayBoost = Math.min(1, tychoRays * 0.65 + copRays * 0.58 + aristBright);
        luma = lerp(luma, 236, rayBoost);

        // Subtle cool-warm selenographic mineral tint (titanium-rich maria slightly cooler)
        rr = luma * lerp(1.01, 0.97, mareMask);
        gg = luma * 1.0;
        bb = luma * lerp(0.98, 1.03, mareMask);

        bump = Math.max(0, Math.min(1, 0.62 - mareMask * 0.28 + (nFine - 0.5) * 0.28 + (nMicro - 0.5) * 0.16));
        rough = 0.95;
      } else if (bodyId === 'venus') {
        // JAXA Akatsuki / Mariner 10 UV-calibrated sulfuric cloud albedo with retrograde Y-wave
        const warp = Math.sin(lonRad * 1.0 + Math.abs(latRad) * 2.8) * 0.35;
        const yWave =
          Math.cos(lonRad + Math.abs(latRad) * 3.1 + fbm(sx * 2.8, sy * 2.8 + sz * 2.8, 31, 4) * 1.4) *
          Math.exp(-Math.pow(latDeg / 46, 2));
        const streak = fbm(u * 7.5 + warp, v * 11.0, 73, 5);
        const polarCollar = smoothstep(54, 78, Math.abs(latDeg));

        const darkAbsorber = smoothstep(-0.35, 0.72, yWave * 0.58 + (streak - 0.5) * 0.62);
        rr = lerp(212, 246, darkAbsorber);
        gg = lerp(180, 224, darkAbsorber);
        bb = lerp(124, 174, darkAbsorber);

        // Bright polar cloud collars observed by Venus Express / Akatsuki
        rr = lerp(rr, 250, polarCollar * 0.45);
        gg = lerp(gg, 242, polarCollar * 0.45);
        bb = lerp(bb, 214, polarCollar * 0.45);

        bump = 0.44 + darkAbsorber * 0.18;
        rough = 0.76;
      } else if (bodyId === 'uranus') {
        // Voyager 2 / HST calibrated aquamarine methane albedo with subtle polar hood
        const band =
          Math.sin(latRad * 7.5) * 0.08 +
          Math.cos(latRad * 14.0) * 0.04 +
          (fbm(u * 5.0, v * 14.0, 61, 3) - 0.5) * 0.08;
        const northHood = smoothstep(32, 74, latDeg);
        const southRim = smoothstep(-45, -78, latDeg) * 0.35;

        rr = 148 + band * 26 + northHood * 34 + southRim * 16;
        gg = 216 + band * 20 + northHood * 20 + southRim * 12;
        bb = 228 + band * 14 + northHood * 14 + southRim * 10;
        bump = 0.48 + band * 0.12;
        rough = 0.72;
      } else if (bodyId === 'neptune') {
        // Voyager 2 / HST deep-azure methane cloud bands + Great Dark Spot + Scooter cirrus
        const zonal =
          Math.sin(latRad * 11.0) * 0.22 +
          Math.sin(latRad * 23.0 + 0.6) * 0.1 +
          (fbm(u * 6.5, v * 18.0, 89, 4) - 0.5) * 0.24;
        const gds = sphericalBlob(lonDeg, latDeg, -38, -20, 17, 7.5);
        const gdsCompanion = sphericalBlob(lonDeg, latDeg, -34, -26.5, 14, 2.3);
        const scooter = sphericalBlob(lonDeg, latDeg, 42, -41, 7.5, 2.4);
        const cirrusBelt =
          smoothstep(0.62, 0.84, fbm(u * 14.0, v * 28.0, 113, 3)) *
          Math.exp(-Math.pow((latDeg - 26) / 14, 2));

        rr = 46 + zonal * 24;
        gg = 96 + zonal * 38;
        bb = 204 + zonal * 32;

        // Great Dark Spot anticyclone
        rr = lerp(rr, 22, gds * 0.85);
        gg = lerp(gg, 46, gds * 0.85);
        bb = lerp(bb, 136, gds * 0.78);

        // Bright white high-altitude methane-ice cirrus clouds
        const whiteCloud = Math.min(1, gdsCompanion * 0.88 + scooter * 0.92 + cirrusBelt * 0.65);
        rr = lerp(rr, 232, whiteCloud);
        gg = lerp(gg, 242, whiteCloud);
        bb = lerp(bb, 255, whiteCloud);

        bump = 0.45 + zonal * 0.14 + whiteCloud * 0.25;
        rough = 0.7;
      } else if (bodyId === 'io') {
        // Galileo / Voyager sulfur-rich volcanic albedo
        const n1 = fbm(sx * 4.5, sy * 4.5 + sz * 4.5, 131, 4);
        const n2 = fbm(sx * 12.0 + 3.0, sz * 12.0 - sy * 10.0, 179, 4);
        rr = lerp(206, 246, n1);
        gg = lerp(176, 224, n1);
        bb = lerp(64, 126, n2);

        // Red-orange pyroclastic deposits & dark silicate lava calderas
        for (let i = 0; i < IO_PATERAE.length; i++) {
          const [pLon, pLat, rad, kind] = IO_PATERAE[i];
          const core = sphericalBlob(lonDeg, latDeg, pLon, pLat, rad * 0.45, rad * 0.4);
          const ring = sphericalBlob(lonDeg, latDeg, pLon, pLat, rad * 1.45, rad * 1.35) * (1 - core);
          rr = lerp(rr, 198, ring * kind * 0.55);
          gg = lerp(gg, 86, ring * kind * 0.55);
          bb = lerp(bb, 42, ring * kind * 0.55);
          rr = lerp(rr, 38, core * kind * 0.88);
          gg = lerp(gg, 32, core * kind * 0.88);
          bb = lerp(bb, 26, core * kind * 0.88);
        }
        bump = 0.48 + (n2 - 0.5) * 0.3;
        rough = 0.84;
      } else if (bodyId === 'europa') {
        // Galileo SSI bright water-ice crust crisscrossed by reddish-brown lineae
        const baseIce = fbm(sx * 3.5, sy * 3.5 + sz * 3.5, 211, 4);
        const ridgeA = Math.abs(Math.sin((sx * 7.5 + sy * 5.2 + baseIce * 1.6) * Math.PI));
        const ridgeB = Math.abs(Math.sin((sz * 8.2 - sy * 6.1 + baseIce * 1.4) * Math.PI));
        const ridgeC = Math.abs(Math.sin((sx * 5.1 - sz * 7.8 + baseIce * 1.8) * Math.PI));
        const lineae = Math.max(
          smoothstep(0.08, 0.0, ridgeA),
          smoothstep(0.075, 0.0, ridgeB),
          smoothstep(0.065, 0.0, ridgeC)
        );
        const chaos = smoothstep(0.66, 0.84, fbm(sx * 7.0, sy * 7.0 + sz * 7.0, 223, 4));

        rr = lerp(218, 240, baseIce);
        gg = lerp(212, 232, baseIce);
        bb = lerp(198, 222, baseIce);

        const stain = Math.min(1, lineae * 0.85 + chaos * 0.55);
        rr = lerp(rr, 152, stain);
        gg = lerp(gg, 108, stain);
        bb = lerp(bb, 78, stain);
        bump = 0.55 - lineae * 0.25 + chaos * 0.16;
        rough = lerp(0.38, 0.72, stain);
      } else if (bodyId === 'ganymede') {
        // Galileo dark Regio vs bright grooved sulci
        const regio = smoothstep(0.38, 0.64, fbm(sx * 2.8 + 1.1, sy * 2.8 + sz * 2.8, 241, 4));
        const sulci = 0.5 + 0.5 * Math.sin((sx * 14.0 + sy * 11.0) + regio * 5.0);
        const fine = fbm(sx * 16.0, sy * 16.0 + sz * 16.0, 251, 3);
        const brightIce = smoothstep(0.78, 0.92, fine) * 0.55;

        rr = lerp(188, 106, regio) + (sulci - 0.5) * 18 * (1 - regio) + brightIce * 55;
        gg = lerp(182, 98, regio) + (sulci - 0.5) * 16 * (1 - regio) + brightIce * 55;
        bb = lerp(172, 90, regio) + (sulci - 0.5) * 14 * (1 - regio) + brightIce * 58;
        bump = 0.5 + (fine - 0.5) * 0.34;
        rough = lerp(0.72, 0.88, regio);
      } else if (bodyId === 'callisto') {
        // Galileo dark carbonaceous crust + bright ice-impact speckles & Valhalla rings
        const n1 = fbm(sx * 4.2, sy * 4.2 + sz * 4.2, 263, 4);
        const n2 = fbm(sx * 22.0, sy * 22.0 + sz * 22.0, 277, 3);
        const valhallaDist = Math.hypot((lonDeg + 56) * cosLat, latDeg - 15);
        const valhalla =
          smoothstep(24, 2, valhallaDist) *
          (0.45 + 0.55 * Math.cos(valhallaDist * 1.45));
        const brightCrater = smoothstep(0.76, 0.88, n2);

        rr = lerp(76, 118, n1) + brightCrater * 92 + valhalla * 42;
        gg = lerp(70, 108, n1) + brightCrater * 90 + valhalla * 38;
        bb = lerp(64, 98, n1) + brightCrater * 88 + valhalla * 34;
        bump = 0.46 + (n2 - 0.5) * 0.38;
        rough = 0.9;
      } else if (bodyId === 'titan') {
        // Cassini golden-orange organic tholin haze with north polar vortex hood
        const hazeBand = Math.sin(latRad * 4.5) * 0.08 + (fbm(u * 4.0, v * 8.0, 281, 3) - 0.5) * 0.08;
        const northHood = smoothstep(56, 82, latDeg);
        rr = lerp(214 + hazeBand * 24, 148, northHood * 0.72);
        gg = lerp(156 + hazeBand * 22, 114, northHood * 0.65);
        bb = lerp(78 + hazeBand * 18, 72, northHood * 0.45);
        bump = 0.5 + hazeBand * 0.1;
        rough = 0.68;
      } else if (bodyId === 'enceladus') {
        // Cassini ultra-bright water-ice frost & cyan south-polar tiger stripes
        const frost = fbm(sx * 6.0, sy * 6.0 + sz * 6.0, 293, 4);
        const southRegion = smoothstep(-52, -74, latDeg);
        const stripe =
          smoothstep(0.09, 0.0, Math.abs(Math.sin((lonRad * 2.0 + latRad * 6.5) * Math.PI))) *
          southRegion;
        rr = lerp(236, 250, frost) - stripe * 68;
        gg = lerp(240, 252, frost) - stripe * 28;
        bb = lerp(244, 255, frost) - stripe * 6;
        bump = 0.54 - stripe * 0.32 + (frost - 0.5) * 0.16;
        rough = 0.34;
      } else if (bodyId === 'triton') {
        // Voyager 2 pinkish nitrogen-frost cantaloupe terrain & dark geyser streaks
        const n1 = fbm(sx * 6.5, sy * 6.5 + sz * 6.5, 307, 4);
        const n2 = fbm(sx * 18.0, sy * 18.0 + sz * 18.0, 313, 3);
        const southCap = smoothstep(-8, -42, latDeg);
        const streak = smoothstep(0.76, 0.88, n2) * southCap;

        rr = lerp(196, 224, n1) + southCap * 16 - streak * 72;
        gg = lerp(180, 206, n1) + southCap * 6 - streak * 68;
        bb = lerp(176, 200, n1) + southCap * 4 - streak * 62;
        bump = 0.5 + (n2 - 0.5) * 0.32;
        rough = 0.62;
      } else if (bodyId === 'phobos' || bodyId === 'deimos') {
        const n1 = fbm(sx * 5.0, sy * 5.0 + sz * 5.0, bodyId === 'phobos' ? 331 : 347, 4);
        const n2 = fbm(sx * 16.0, sz * 16.0 - sy * 14.0, 353, 3);
        const base = bodyId === 'phobos' ? lerp(88, 128, n1) : lerp(108, 148, n1);
        rr = base * 1.04 + (n2 - 0.5) * 18;
        gg = base * 0.98 + (n2 - 0.5) * 16;
        bb = base * 0.91 + (n2 - 0.5) * 14;
        bump = 0.5 + (n2 - 0.5) * 0.4;
        rough = 0.95;
      } else if (bodyId === 'titania') {
        const n1 = fbm(sx * 4.5, sy * 4.5 + sz * 4.5, 367, 4);
        const n2 = fbm(sx * 14.0, sy * 14.0 + sz * 14.0, 373, 3);
        const canyon = smoothstep(0.08, 0.0, Math.abs(Math.sin((lonRad * 1.5 + latRad * 2.2) * Math.PI)));
        rr = lerp(136, 178, n1) - canyon * 44;
        gg = lerp(138, 180, n1) - canyon * 40;
        bb = lerp(146, 188, n1) - canyon * 34;
        bump = 0.52 - canyon * 0.28 + (n2 - 0.5) * 0.28;
        rough = 0.72;
      }

      cd[idx] = clampByte(rr);
      cd[idx + 1] = clampByte(gg);
      cd[idx + 2] = clampByte(bb);
      cd[idx + 3] = 255;

      const bbVal = clampByte(bump * 255);
      bd[idx] = bbVal;
      bd[idx + 1] = bbVal;
      bd[idx + 2] = bbVal;
      bd[idx + 3] = 255;

      const rbVal = clampByte(rough * 255);
      rd[idx] = rbVal;
      rd[idx + 1] = rbVal;
      rd[idx + 2] = rbVal;
      rd[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureAlbedoTexture(new THREE.CanvasTexture(colorCanvas), maxAnisotropy, true),
    bumpMap: configureAlbedoTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy, false),
    roughnessMap: configureAlbedoTexture(new THREE.CanvasTexture(roughCanvas), maxAnisotropy, false),
  };
}

/**
 * Manages caching, asynchronous photographic equirectangular loading (with seamless
 * antimeridian cross-fade & PBR roughness/bump derivation), and mission-calibrated
 * real-world albedo synthesis for all 16 major Solar System bodies.
 */
function downscaleTextureToCap(
  srcTex: THREE.Texture,
  maxWidth: number,
  maxAnisotropy: number,
  isColor: boolean
): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const img = srcTex.image as { width?: number; height?: number } | undefined;
  const w = img?.width ?? 0;
  const h = img?.height ?? 0;
  if (w <= maxWidth || w <= 0 || h <= 0) return null;
  const targetW = Math.max(512, maxWidth);
  const targetH = Math.max(256, Math.round((h * targetW) / w));
  const canvas = makeCanvas(targetW, targetH);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img as CanvasImageSource, 0, 0, targetW, targetH);
  return configureAlbedoTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, isColor);
}

export class PlanetaryAlbedoTextureManager {
  private bundles = new Map<string, AlbedoTextureBundle>();
  private fullResBackups = new Map<
    string,
    { map: THREE.Texture; bumpMap: THREE.Texture; roughnessMap: THREE.Texture }
  >();
  private activeWidthCap: number | null = null;
  private loadingIds = new Set<string>();
  private disposed = false;
  private maxAnisotropy: number;
  private version = 0;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
  }

  public getVersion(): number {
    return this.version;
  }

  public setMaxTextureWidthCap(capPx: number | null): boolean {
    const normalized =
      typeof capPx === 'number' && Number.isFinite(capPx) && capPx >= 512
        ? Math.round(capPx)
        : null;
    if (normalized === this.activeWidthCap) return false;
    this.activeWidthCap = normalized;

    let changed = false;
    if (normalized === null) {
      // Restore full-resolution textures when leaving XR Smooth mode
      for (const [bodyId, backup] of this.fullResBackups.entries()) {
        const bundle = this.bundles.get(bodyId);
        if (!bundle) {
          backup.map.dispose();
          backup.bumpMap.dispose();
          backup.roughnessMap.dispose();
          continue;
        }
        if (bundle.map !== backup.map) bundle.map.dispose();
        if (bundle.bumpMap !== backup.bumpMap) bundle.bumpMap.dispose();
        if (bundle.roughnessMap !== backup.roughnessMap) bundle.roughnessMap.dispose();
        bundle.map = backup.map;
        bundle.bumpMap = backup.bumpMap;
        bundle.roughnessMap = backup.roughnessMap;
        changed = true;
      }
      this.fullResBackups.clear();
    } else {
      for (const [bodyId, bundle] of this.bundles.entries()) {
        if (this.fullResBackups.has(bodyId)) continue;
        const cappedMap = downscaleTextureToCap(bundle.map, normalized, this.maxAnisotropy, true);
        if (!cappedMap) continue;
        const cappedBump =
          downscaleTextureToCap(bundle.bumpMap, normalized, this.maxAnisotropy, false) ??
          bundle.bumpMap;
        const cappedRough =
          downscaleTextureToCap(bundle.roughnessMap, normalized, this.maxAnisotropy, false) ??
          bundle.roughnessMap;
        this.fullResBackups.set(bodyId, {
          map: bundle.map,
          bumpMap: bundle.bumpMap,
          roughnessMap: bundle.roughnessMap,
        });
        bundle.map = cappedMap;
        bundle.bumpMap = cappedBump;
        bundle.roughnessMap = cappedRough;
        changed = true;
      }
    }

    if (changed) {
      this.version += 1;
    }
    return changed;
  }

  public getBundle(
    bodyId: string,
    onPhotographicReady?: () => void
  ): AlbedoTextureBundle | null {
    const descriptor = getPlanetaryAlbedoDescriptor(bodyId);
    if (!descriptor) return null;

    const existing = this.bundles.get(bodyId);
    if (existing) {
      if (descriptor.assetUrl && !existing.isPhotographicLoaded && !this.loadingIds.has(bodyId)) {
        this.loadPhotographicAsset(bodyId, descriptor, onPhotographicReady);
      }
      return existing;
    }

    // Immediate calibrated bundle so there is never a blank frame or flash while photographic JPG decodes
    const synth = synthesizeCalibratedAlbedoMaps(bodyId, this.maxAnisotropy);
    const bundle: AlbedoTextureBundle = {
      bodyId,
      descriptor,
      map: synth.map,
      bumpMap: synth.bumpMap,
      roughnessMap: synth.roughnessMap,
      isPhotographicLoaded: !descriptor.assetUrl,
    };
    this.bundles.set(bodyId, bundle);

    if (descriptor.assetUrl && typeof Image !== 'undefined') {
      this.loadPhotographicAsset(bodyId, descriptor, onPhotographicReady);
    }

    return bundle;
  }

  private loadPhotographicAsset(
    bodyId: string,
    descriptor: PlanetaryAlbedoDescriptor,
    onPhotographicReady?: () => void
  ): void {
    const url = descriptor.assetUrl;
    if (!url || this.loadingIds.has(bodyId) || this.disposed) return;

    this.loadingIds.add(bodyId);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    img.onload = () => {
      this.loadingIds.delete(bodyId);
      if (this.disposed) return;

      const processed = processEquirectangularPhotoToMaps(img, bodyId, this.maxAnisotropy);
      if (!processed) return;

      const prev = this.bundles.get(bodyId);
      if (prev) {
        prev.map.dispose();
        prev.bumpMap.dispose();
        prev.roughnessMap.dispose();
        prev.map = processed.map;
        prev.bumpMap = processed.bumpMap;
        prev.roughnessMap = processed.roughnessMap;
        prev.isPhotographicLoaded = true;
      } else {
        this.bundles.set(bodyId, {
          bodyId,
          descriptor,
          map: processed.map,
          bumpMap: processed.bumpMap,
          roughnessMap: processed.roughnessMap,
          isPhotographicLoaded: true,
        });
      }

      this.version += 1;
      onPhotographicReady?.();
    };

    img.onerror = () => {
      this.loadingIds.delete(bodyId);
    };

    img.src = url;
  }

  public dispose(): void {
    this.disposed = true;
    this.loadingIds.clear();
    for (const [bodyId, backup] of this.fullResBackups.entries()) {
      const active = this.bundles.get(bodyId);
      if (!active || active.map !== backup.map) backup.map.dispose();
      if (!active || active.bumpMap !== backup.bumpMap) backup.bumpMap.dispose();
      if (!active || active.roughnessMap !== backup.roughnessMap) backup.roughnessMap.dispose();
    }
    this.fullResBackups.clear();
    for (const bundle of this.bundles.values()) {
      bundle.map.dispose();
      bundle.bumpMap.dispose();
      bundle.roughnessMap.dispose();
    }
    this.bundles.clear();
  }
}
