/**
 * HYG v4.4 real star catalogue loader, binary codec, colour/size helpers,
 * and fast angular spatial grid for desktop/phone/headset star picking.
 *
 * Binary format (`HYG1` v1, little-endian) matches `scripts/build-hyg-stars.mjs`:
 *   Header (16 bytes):
 *     0..3   ASCII "HYG1"
 *     4..5   uint16 version (1)
 *     6..7   uint16 recordBytes (24)
 *     8..11  uint32 starCount
 *     12..15 uint32 flags (bit 0 = bright subset mag <= 6.5)
 *   Per-star record (24 bytes):
 *     0..11  3 x Float32 unit scene direction (dx, dy, dz) in Y-up Ecliptic frame
 *     12..15 Float32 distPc (distance in parsecs; <= 0 means unknown)
 *     16..17 Int16   mag100 (apparent magnitude * 100)
 *     18..19 Int16   ci1000 (B-V colour index * 1000; 32767 = unknown)
 *     20..23 Uint32  packedMeta:
 *                      bits 0..16  = Hipparcos ID (0 = none)
 *                      bits 17..23 = IAU constellation index (1..88, 0 = unknown)
 *                      bits 24..27 = coarse spectral class (0..15)
 *                      bits 28..31 = coarse spectral subclass digit (0..9, 15 = unknown)
 */

export const HYG_BINARY_MAGIC = 'HYG1';
export const HYG_BINARY_VERSION = 1;
export const HYG_HEADER_BYTES = 16;
export const HYG_RECORD_BYTES = 24;
export const HYG_BRIGHT_MAG_LIMIT = 6.5;
export const HYG_UNKNOWN_CI_SENTINEL = 32767;
export const PARSECS_TO_LIGHT_YEARS = 3.261563777;

export const IAU_CONSTELLATION_CODES = [
  'And', 'Ant', 'Aps', 'Aql', 'Aqr', 'Ara', 'Ari', 'Aur', 'Boo', 'Cae',
  'Cam', 'Cap', 'Car', 'Cas', 'Cen', 'Cep', 'Cet', 'Cha', 'Cir', 'CMa',
  'CMi', 'Cnc', 'Col', 'Com', 'CrA', 'CrB', 'Crt', 'Cru', 'Crv', 'CVn',
  'Cyg', 'Del', 'Dor', 'Dra', 'Equ', 'Eri', 'For', 'Gem', 'Gru', 'Her',
  'Hor', 'Hya', 'Hyi', 'Ind', 'Lac', 'Leo', 'Lep', 'Lib', 'LMi', 'Lup',
  'Lyn', 'Lyr', 'Men', 'Mic', 'Mon', 'Mus', 'Nor', 'Oct', 'Oph', 'Ori',
  'Pav', 'Peg', 'Per', 'Phe', 'Pic', 'PsA', 'Psc', 'Pup', 'Pyx', 'Ret',
  'Scl', 'Sco', 'Sct', 'Ser', 'Sex', 'Sge', 'Sgr', 'Tau', 'Tel', 'TrA',
  'Tri', 'Tuc', 'UMa', 'UMi', 'Vel', 'Vir', 'Vol', 'Vul',
] as const;

export const IAU_CONSTELLATION_NAMES: Record<string, string> = {
  And: 'Andromeda',
  Ant: 'Antlia',
  Aps: 'Apus',
  Aql: 'Aquila',
  Aqr: 'Aquarius',
  Ara: 'Ara',
  Ari: 'Aries',
  Aur: 'Auriga',
  Boo: 'Boötes',
  Cae: 'Caelum',
  Cam: 'Camelopardalis',
  Cap: 'Capricornus',
  Car: 'Carina',
  Cas: 'Cassiopeia',
  Cen: 'Centaurus',
  Cep: 'Cepheus',
  Cet: 'Cetus',
  Cha: 'Chamaeleon',
  Cir: 'Circinus',
  CMa: 'Canis Major',
  CMi: 'Canis Minor',
  Cnc: 'Cancer',
  Col: 'Columba',
  Com: 'Coma Berenices',
  CrA: 'Corona Australis',
  CrB: 'Corona Borealis',
  Crt: 'Crater',
  Cru: 'Crux',
  Crv: 'Corvus',
  CVn: 'Canes Venatici',
  Cyg: 'Cygnus',
  Del: 'Delphinus',
  Dor: 'Dorado',
  Dra: 'Draco',
  Equ: 'Equuleus',
  Eri: 'Eridanus',
  For: 'Fornax',
  Gem: 'Gemini',
  Gru: 'Grus',
  Her: 'Hercules',
  Hor: 'Horologium',
  Hya: 'Hydra',
  Hyi: 'Hydrus',
  Ind: 'Indus',
  Lac: 'Lacerta',
  Leo: 'Leo',
  Lep: 'Lepus',
  Lib: 'Libra',
  LMi: 'Leo Minor',
  Lup: 'Lupus',
  Lyn: 'Lynx',
  Lyr: 'Lyra',
  Men: 'Mensa',
  Mic: 'Microscopium',
  Mon: 'Monoceros',
  Mus: 'Musca',
  Nor: 'Norma',
  Oct: 'Octans',
  Oph: 'Ophiuchus',
  Ori: 'Orion',
  Pav: 'Pavo',
  Peg: 'Pegasus',
  Per: 'Perseus',
  Phe: 'Phoenix',
  Pic: 'Pictor',
  PsA: 'Piscis Austrinus',
  Psc: 'Pisces',
  Pup: 'Puppis',
  Pyx: 'Pyxis',
  Ret: 'Reticulum',
  Scl: 'Sculptor',
  Sco: 'Scorpius',
  Sct: 'Scutum',
  Ser: 'Serpens',
  Sex: 'Sextans',
  Sge: 'Sagitta',
  Sgr: 'Sagittarius',
  Tau: 'Taurus',
  Tel: 'Telescopium',
  TrA: 'Triangulum Australe',
  Tri: 'Triangulum',
  Tuc: 'Tucana',
  UMa: 'Ursa Major',
  UMi: 'Ursa Minor',
  Vel: 'Vela',
  Vir: 'Virgo',
  Vol: 'Volans',
  Vul: 'Vulpecula',
};

const CONSTELLATION_INDEX_BY_LOWER = new Map<string, number>(
  IAU_CONSTELLATION_CODES.map((code, idx) => [code.toLowerCase(), idx + 1])
);

const SPECTRAL_CLASS_LETTERS = [
  '', 'O', 'B', 'A', 'F', 'G', 'K', 'M', 'C', 'S', 'D', 'W', 'L', 'R', 'N', '',
] as const;

const SPECTRAL_CLASS_BY_LETTER: Record<string, number> = {
  O: 1,
  B: 2,
  A: 3,
  F: 4,
  G: 5,
  K: 6,
  M: 7,
  C: 8,
  S: 9,
  D: 10,
  W: 11,
  L: 12,
  R: 13,
  N: 14,
};

export interface HygStarRecord {
  dx: number;
  dy: number;
  dz: number;
  /** Distance in parsecs; <= 0 means unknown distance. */
  distPc: number;
  /** Apparent visual magnitude. */
  mag: number;
  /** B-V colour index, or null when missing. */
  ci: number | null;
  /** Optional Hipparcos number (0 when absent). */
  hip?: number;
  /** Optional IAU 3-letter constellation code. */
  conCode?: string;
  /** Optional spectral type string (coarse class+subclass packed into binary). */
  spect?: string;
}

export interface HygStarCatalog {
  count: number;
  isBrightSubset: boolean;
  /** Packed XYZ unit scene directions (length = count * 3). */
  directions: Float32Array;
  /** Distance in parsecs (length = count; <= 0 means unknown). */
  distPc: Float32Array;
  /** Apparent visual magnitude (length = count). */
  mag: Float32Array;
  /** B-V colour index (length = count; NaN means unknown). */
  ci: Float32Array;
  /** Packed Hipparcos ID + constellation index + coarse spectral class (length = count). */
  packedMeta: Uint32Array;
}

export interface HygStarNameEntry {
  /** Proper IAU name (e.g. "Sirius"). */
  n?: string;
  /** Formatted Bayer/Flamsteed designation (e.g. "α CMa"). */
  bf?: string;
  /** Hipparcos catalog ID. */
  h?: number;
  /** Henry Draper catalog ID. */
  hd?: number;
  /** Full spectral classification string (e.g. "A1V", "M2Ib"). */
  s?: string;
  /** 3-letter IAU constellation code. */
  c?: string;
}

export interface HygStarNamesFile {
  version: number;
  source: string;
  license: string;
  brightCount: number;
  totalCount: number;
  namedCount: number;
  stars: Record<string, HygStarNameEntry>;
}

export interface SelectedHygStar {
  index: number;
  displayName: string;
  properName: string | null;
  bayerFlamsteed: string | null;
  hip: number | null;
  hd: number | null;
  constellationCode: string | null;
  constellationName: string | null;
  distPc: number | null;
  distanceLy: number | null;
  distanceLabel: string;
  mag: number;
  ci: number | null;
  spectralType: string | null;
  direction: [number, number, number];
}

export interface StarAngularGrid {
  latBands: number;
  lonBins: number;
  cellOffsets: Int32Array;
  starIndices: Int32Array;
}

export interface StarPickResult {
  index: number;
  angleRad: number;
}

function encodeSpectralByte(spect?: string): number {
  if (!spect) return 0xf0;
  let candidate = spect.trim();
  if (!candidate) return 0xf0;
  if (candidate.startsWith('sd') || candidate.startsWith('esd')) {
    candidate = candidate.replace(/^e?sd/i, '');
  } else if (/^[a-z][OBAFGKMCSDWLRN]/.test(candidate)) {
    candidate = candidate.slice(1);
  }
  const letter = candidate[0]?.toUpperCase() ?? '';
  const classCode = SPECTRAL_CLASS_BY_LETTER[letter] ?? (letter ? 15 : 0);
  const subMatch = candidate.slice(1).match(/^([0-9])/);
  const subCode = subMatch ? Number(subMatch[1]) : 15;
  return (subCode << 4) | (classCode & 0x0f);
}

export function packHygStarMeta(hip = 0, conCode = '', spect = ''): number {
  const safeHip = Number.isInteger(hip) && hip > 0 && hip <= 131071 ? hip : 0;
  const conIdx = conCode ? (CONSTELLATION_INDEX_BY_LOWER.get(conCode.trim().toLowerCase()) ?? 0) : 0;
  const spectByte = encodeSpectralByte(spect);
  return ((spectByte << 24) | ((conIdx & 0x7f) << 17) | (safeHip & 0x1ffff)) >>> 0;
}

export function unpackHygStarMeta(packed: number): {
  hip: number | null;
  conCode: string | null;
  coarseSpectral: string | null;
} {
  const hipRaw = packed & 0x1ffff;
  const conIdx = (packed >>> 17) & 0x7f;
  const classCode = (packed >>> 24) & 0x0f;
  const subCode = (packed >>> 28) & 0x0f;

  const conCode =
    conIdx >= 1 && conIdx <= IAU_CONSTELLATION_CODES.length
      ? IAU_CONSTELLATION_CODES[conIdx - 1]
      : null;

  const classLetter = SPECTRAL_CLASS_LETTERS[classCode] || '';
  const coarseSpectral = classLetter
    ? subCode <= 9
      ? `${classLetter}${subCode}`
      : classLetter
    : null;

  return {
    hip: hipRaw > 0 ? hipRaw : null,
    conCode,
    coarseSpectral,
  };
}

/**
 * Encodes an array of star records into the compact HYG1 binary format.
 */
export function encodeHygStarBinary(
  records: readonly HygStarRecord[],
  isBrightSubset = false
): ArrayBuffer {
  const buffer = new ArrayBuffer(HYG_HEADER_BYTES + records.length * HYG_RECORD_BYTES);
  const view = new DataView(buffer);

  for (let i = 0; i < 4; i += 1) {
    view.setUint8(i, HYG_BINARY_MAGIC.charCodeAt(i));
  }
  view.setUint16(4, HYG_BINARY_VERSION, true);
  view.setUint16(6, HYG_RECORD_BYTES, true);
  view.setUint32(8, records.length, true);
  view.setUint32(12, isBrightSubset ? 1 : 0, true);

  let offset = HYG_HEADER_BYTES;
  for (let i = 0; i < records.length; i += 1) {
    const r = records[i];
    const len = Math.hypot(r.dx, r.dy, r.dz) || 1;
    view.setFloat32(offset, r.dx / len, true);
    view.setFloat32(offset + 4, r.dy / len, true);
    view.setFloat32(offset + 8, r.dz / len, true);
    view.setFloat32(offset + 12, Number.isFinite(r.distPc) && r.distPc > 0 ? r.distPc : 0, true);

    const mag100 = Math.max(-32767, Math.min(32767, Math.round(r.mag * 100)));
    view.setInt16(offset + 16, mag100, true);

    const ci1000 =
      r.ci === null || !Number.isFinite(r.ci)
        ? HYG_UNKNOWN_CI_SENTINEL
        : Math.max(-32766, Math.min(32766, Math.round(r.ci * 1000)));
    view.setInt16(offset + 18, ci1000, true);

    const packed = packHygStarMeta(r.hip ?? 0, r.conCode ?? '', r.spect ?? '');
    view.setUint32(offset + 20, packed, true);
    offset += HYG_RECORD_BYTES;
  }

  return buffer;
}

/**
 * Decodes an HYG1 binary buffer into struct-of-arrays typed buffers.
 */
export function decodeHygStarBinary(input: ArrayBuffer | Uint8Array): HygStarCatalog {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HYG_HEADER_BYTES) {
    throw new Error(`HYG star binary too small (${bytes.byteLength} bytes).`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  if (magic !== HYG_BINARY_MAGIC) {
    throw new Error(`Invalid HYG binary magic "${magic}" (expected "${HYG_BINARY_MAGIC}").`);
  }

  const version = view.getUint16(4, true);
  if (version !== HYG_BINARY_VERSION) {
    throw new Error(`Unsupported HYG binary version ${version}.`);
  }

  const recordBytes = view.getUint16(6, true);
  if (recordBytes < 20) {
    throw new Error(`Invalid HYG binary record stride ${recordBytes}.`);
  }

  const count = view.getUint32(8, true);
  const flags = view.getUint32(12, true);
  const expectedLength = HYG_HEADER_BYTES + count * recordBytes;
  if (bytes.byteLength < expectedLength) {
    throw new Error(
      `Truncated HYG star binary: expected ${expectedLength} bytes, got ${bytes.byteLength}.`
    );
  }

  const directions = new Float32Array(count * 3);
  const distPc = new Float32Array(count);
  const mag = new Float32Array(count);
  const ci = new Float32Array(count);
  const packedMeta = new Uint32Array(count);

  let offset = HYG_HEADER_BYTES;
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    directions[i3] = view.getFloat32(offset, true);
    directions[i3 + 1] = view.getFloat32(offset + 4, true);
    directions[i3 + 2] = view.getFloat32(offset + 8, true);
    distPc[i] = view.getFloat32(offset + 12, true);
    mag[i] = view.getInt16(offset + 16, true) / 100;

    const ciRaw = view.getInt16(offset + 18, true);
    ci[i] = ciRaw === HYG_UNKNOWN_CI_SENTINEL ? Number.NaN : ciRaw / 1000;
    packedMeta[i] = recordBytes >= 24 ? view.getUint32(offset + 20, true) : 0;
    offset += recordBytes;
  }

  return {
    count,
    isBrightSubset: (flags & 1) === 1,
    directions,
    distPc,
    mag,
    ci,
    packedMeta,
  };
}

/**
 * Filters a list of stars to naked-eye visible stars (apparent magnitude <= 6.5 by default).
 */
export function filterBrightHygStars<T extends { mag: number }>(
  stars: readonly T[],
  maxMag = HYG_BRIGHT_MAG_LIMIT
): T[] {
  return stars.filter((s) => Number.isFinite(s.mag) && s.mag <= maxMag);
}

/**
 * Converts a B-V colour index to perceptual astronomical star RGB in [0, 1].
 * Uses Ballesteros (2012) effective temperature estimate + blackbody chromaticity
 * tuned for realistic night-sky star tints (ice-blue O/B, white A/F, pale gold G,
 * warm orange K, amber-red M).
 */
export function bvColorIndexToRgb(ci: number | null | undefined): [number, number, number] {
  if (ci === null || ci === undefined || !Number.isFinite(ci)) {
    return [0.92, 0.94, 0.98];
  }
  const bv = Math.max(-0.4, Math.min(2.2, ci));

  // Ballesteros formula: T_eff (K) from B-V
  const temp = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  const t = temp / 100;

  let r: number;
  let g: number;
  let b: number;

  if (t <= 66) {
    r = 255;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
  }

  if (t <= 66) {
    g = 99.4708025861 * Math.log(Math.max(1, t)) - 161.1195681661;
  } else {
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  }

  if (t >= 66) {
    b = 255;
  } else if (t <= 19) {
    b = 0;
  } else {
    b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  }

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v / 255));
  let rr = clamp01(r);
  let gg = clamp01(g);
  let bb = clamp01(b);

  // Gently blend 22% toward neutral white so colours feel true-to-eye rather than neon
  const mixWhite = 0.22;
  rr = rr + (1 - rr) * mixWhite;
  gg = gg + (1 - gg) * mixWhite;
  bb = bb + (1 - bb) * mixWhite;

  return [rr, gg, bb];
}

/**
 * Maps apparent visual magnitude to base GPU point size (in CSS px before pixelRatio scaling).
 * Brightest stars (Sirius -1.46, Canopus -0.62) stand out crisply; faint mag 8–12 stars stay pinpoint.
 */
export function magnitudeToPointSize(mag: number): number {
  const m = Number.isFinite(mag) ? Math.max(-1.6, Math.min(14.0, mag)) : 6.5;
  if (m <= 6.5) {
    // Smooth perceptual curve from ~7.4 px at mag -1.5 down to ~1.65 px at mag 6.5
    const t = (6.5 - m) / 8.0; // 0..1
    return 1.65 + Math.pow(t, 1.45) * 5.75;
  }
  // Telescopic stars (mag > 6.5): delicate pinpoint range 1.05..1.65 px
  const faintT = Math.min(1, (m - 6.5) / 6.0);
  return 1.65 - faintT * 0.6;
}

/**
 * Maps apparent visual magnitude to perceptual star alpha/luminance in [0.16, 1.0].
 */
export function magnitudeToBrightness(mag: number): number {
  const m = Number.isFinite(mag) ? Math.max(-1.6, Math.min(14.0, mag)) : 6.5;
  if (m <= 1.5) return 1.0;
  if (m <= 6.5) {
    const t = (m - 1.5) / 5.0; // 0..1
    return 1.0 - t * 0.56; // 1.0 down to 0.44
  }
  const faintT = Math.min(1, (m - 6.5) / 6.0);
  return 0.44 - faintT * 0.28; // 0.44 down to 0.16
}

export function parsecsToLightYears(distPc: number): number | null {
  if (!Number.isFinite(distPc) || distPc <= 0) return null;
  return distPc * PARSECS_TO_LIGHT_YEARS;
}

export function formatStarDistanceLy(distPc: number): string {
  const ly = parsecsToLightYears(distPc);
  if (ly === null) return 'unknown';
  if (ly < 10) return `${ly.toFixed(2)} light-years`;
  if (ly < 100) return `${ly.toFixed(1)} light-years`;
  return `${Math.round(ly).toLocaleString('en-US')} light-years`;
}

export function expandConstellationCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const trimmed = code.trim();
  if (!trimmed) return null;
  if (IAU_CONSTELLATION_NAMES[trimmed]) return IAU_CONSTELLATION_NAMES[trimmed];
  const found = IAU_CONSTELLATION_CODES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return found ? IAU_CONSTELLATION_NAMES[found] : trimmed;
}

const DEFAULT_LAT_BANDS = 36;
const DEFAULT_LON_BINS = 72;

function dirToGridCell(
  dx: number,
  dy: number,
  dz: number,
  latBands: number,
  lonBins: number
): number {
  const clampedY = Math.max(-1, Math.min(1, dy));
  const lat = Math.asin(clampedY); // -PI/2 .. +PI/2
  const lon = Math.atan2(dz, dx); // -PI .. +PI
  let latIdx = Math.floor(((lat + Math.PI / 2) / Math.PI) * latBands);
  if (latIdx < 0) latIdx = 0;
  if (latIdx >= latBands) latIdx = latBands - 1;
  let lonIdx = Math.floor(((lon + Math.PI) / (2 * Math.PI)) * lonBins);
  if (lonIdx < 0) lonIdx = 0;
  if (lonIdx >= lonBins) lonIdx = lonBins - 1;
  return latIdx * lonBins + lonIdx;
}

/**
 * Builds a compact CSR equirectangular angular grid over the star catalogue
 * so nearest-star picking inspects only local sky cells instead of all 120,000 stars.
 */
export function buildStarAngularGrid(
  catalog: HygStarCatalog,
  latBands = DEFAULT_LAT_BANDS,
  lonBins = DEFAULT_LON_BINS
): StarAngularGrid {
  const cellCount = latBands * lonBins;
  const counts = new Int32Array(cellCount);
  const dirs = catalog.directions;

  for (let i = 0; i < catalog.count; i += 1) {
    const i3 = i * 3;
    const cell = dirToGridCell(dirs[i3], dirs[i3 + 1], dirs[i3 + 2], latBands, lonBins);
    counts[cell] += 1;
  }

  const cellOffsets = new Int32Array(cellCount + 1);
  for (let c = 0; c < cellCount; c += 1) {
    cellOffsets[c + 1] = cellOffsets[c] + counts[c];
  }

  const writeCursor = new Int32Array(cellOffsets);
  const starIndices = new Int32Array(catalog.count);
  for (let i = 0; i < catalog.count; i += 1) {
    const i3 = i * 3;
    const cell = dirToGridCell(dirs[i3], dirs[i3 + 1], dirs[i3 + 2], latBands, lonBins);
    starIndices[writeCursor[cell]] = i;
    writeCursor[cell] += 1;
  }

  return {
    latBands,
    lonBins,
    cellOffsets,
    starIndices,
  };
}

/**
 * Finds the nearest star to a query unit direction within `maxAngleRad` using the angular grid.
 * When a bright star and a faint star both fall right under the cursor, gently favours the
 * brighter star inside a tight angular aperture while still keeping angular distance primary.
 */
export function findNearestStarByDir(
  grid: StarAngularGrid,
  catalog: HygStarCatalog,
  dirX: number,
  dirY: number,
  dirZ: number,
  maxAngleRad: number
): StarPickResult | null {
  if (catalog.count === 0 || maxAngleRad <= 0) return null;
  const len = Math.hypot(dirX, dirY, dirZ);
  if (len < 1e-8) return null;
  const qx = dirX / len;
  const qy = dirY / len;
  const qz = dirZ / len;

  const { latBands, lonBins, cellOffsets, starIndices } = grid;
  const lat = Math.asin(Math.max(-1, Math.min(1, qy)));
  const lon = Math.atan2(qz, qx);
  const cosThreshold = Math.cos(maxAngleRad);

  const minLat = Math.max(-Math.PI / 2, lat - maxAngleRad);
  const maxLat = Math.min(Math.PI / 2, lat + maxAngleRad);

  let minBand = Math.floor(((minLat + Math.PI / 2) / Math.PI) * latBands);
  let maxBand = Math.floor(((maxLat + Math.PI / 2) / Math.PI) * latBands);
  minBand = Math.max(0, Math.min(latBands - 1, minBand));
  maxBand = Math.max(0, Math.min(latBands - 1, maxBand));

  const dirs = catalog.directions;
  const mags = catalog.mag;

  let bestIndex = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestAngle = Number.POSITIVE_INFINITY;

  for (let band = minBand; band <= maxBand; band += 1) {
    // Evaluate cosine at the pole-ward edge of the band so polar queries never miss neighbours.
    const bandLatLow = -Math.PI / 2 + (band / latBands) * Math.PI;
    const bandLatHigh = -Math.PI / 2 + ((band + 1) / latBands) * Math.PI;
    const maxAbsLat = Math.max(Math.abs(bandLatLow), Math.abs(bandLatHigh));
    const cosBand = Math.cos(maxAbsLat);

    let binStart: number;
    let binCount: number;
    if (cosBand < 0.08 || maxAngleRad / cosBand >= Math.PI) {
      binStart = 0;
      binCount = lonBins;
    } else {
      const lonHalfSpan = maxAngleRad / cosBand;
      const halfBins = Math.ceil((lonHalfSpan / (2 * Math.PI)) * lonBins) + 1;
      const centerBin = Math.floor(((lon + Math.PI) / (2 * Math.PI)) * lonBins);
      binStart = centerBin - halfBins;
      binCount = Math.min(lonBins, halfBins * 2 + 1);
    }

    for (let k = 0; k < binCount; k += 1) {
      const lonBin = ((binStart + k) % lonBins + lonBins) % lonBins;
      const cell = band * lonBins + lonBin;
      const start = cellOffsets[cell];
      const end = cellOffsets[cell + 1];
      for (let idxPos = start; idxPos < end; idxPos += 1) {
        const starIdx = starIndices[idxPos];
        const i3 = starIdx * 3;
        const dot = dirs[i3] * qx + dirs[i3 + 1] * qy + dirs[i3 + 2] * qz;
        if (dot < cosThreshold) continue;
        const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
        // Weight score mainly by angular separation, with a small tie-breaker for brighter stars
        const magPenalty = Math.max(0, mags[starIdx] + 1.5) * (maxAngleRad * 0.035);
        const score = angle + magPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIndex = starIdx;
          bestAngle = angle;
        }
      }
    }
  }

  if (bestIndex < 0) return null;
  return {
    index: bestIndex,
    angleRad: bestAngle,
  };
}

/**
 * Resolves rich display details for a picked star from the decoded binary catalog
 * and optional `hyg-names.json` metadata map.
 */
export function resolveHygStarDetails(
  catalog: HygStarCatalog,
  index: number,
  namesMap: Record<string, HygStarNameEntry> | null
): SelectedHygStar | null {
  if (index < 0 || index >= catalog.count) return null;

  const meta = unpackHygStarMeta(catalog.packedMeta[index]);
  const entry = namesMap ? namesMap[String(index)] : undefined;

  const properName = entry?.n ?? null;
  const bayerFlamsteed = entry?.bf ?? null;
  const hip = entry?.h ?? meta.hip;
  const hd = entry?.hd ?? null;
  const conCode = entry?.c ?? meta.conCode;
  const constellationName = expandConstellationCode(conCode);
  const spectralType = entry?.s ?? meta.coarseSpectral;

  const displayName =
    properName ||
    bayerFlamsteed ||
    (hip ? `HIP ${hip}` : hd ? `HD ${hd}` : `HYG Star #${index + 1}`);

  const rawDistPc = catalog.distPc[index];
  const distPc = Number.isFinite(rawDistPc) && rawDistPc > 0 ? rawDistPc : null;
  const distanceLy = distPc !== null ? parsecsToLightYears(distPc) : null;
  const distanceLabel = formatStarDistanceLy(rawDistPc);

  const rawCi = catalog.ci[index];
  const ci = Number.isFinite(rawCi) ? rawCi : null;

  const i3 = index * 3;
  return {
    index,
    displayName,
    properName,
    bayerFlamsteed,
    hip,
    hd,
    constellationCode: conCode,
    constellationName,
    distPc,
    distanceLy,
    distanceLabel,
    mag: catalog.mag[index],
    ci,
    spectralType,
    direction: [catalog.directions[i3], catalog.directions[i3 + 1], catalog.directions[i3 + 2]],
  };
}

function getStarAssetUrl(filename: string): string {
  const base =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}data/stars/${filename}`;
}

let brightCatalogPromise: Promise<HygStarCatalog> | null = null;
let namesFilePromise: Promise<HygStarNamesFile> | null = null;

/**
 * Lazily fetches and decodes the naked-eye star catalogue (`hyg-bright.bin`, ~210 KB).
 */
export function loadHygBrightCatalog(): Promise<HygStarCatalog> {
  if (!brightCatalogPromise) {
    brightCatalogPromise = fetch(getStarAssetUrl('hyg-bright.bin'))
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch hyg-bright.bin (HTTP ${res.status})`);
        }
        return res.arrayBuffer();
      })
      .then((buf) => decodeHygStarBinary(buf))
      .catch((err) => {
        brightCatalogPromise = null;
        throw err;
      });
  }
  return brightCatalogPromise;
}

/**
 * Lazily fetches and decodes the full HYG v4.4 star catalogue (`hyg-full.bin`, ~2.8 MB).
 * Intentionally NOT cached in a module-level singleton so returning from `'all'` to `'bright'`
 * allows the browser to reclaim the full star typed arrays cleanly.
 */
export async function loadHygFullCatalog(signal?: AbortSignal): Promise<HygStarCatalog> {
  const res = await fetch(getStarAssetUrl('hyg-full.bin'), { signal });
  if (!res.ok) {
    throw new Error(`Failed to fetch hyg-full.bin (HTTP ${res.status})`);
  }
  const buf = await res.arrayBuffer();
  return decodeHygStarBinary(buf);
}

/**
 * Lazily fetches the compact star names & metadata file (`hyg-names.json`).
 */
export function loadHygStarNames(): Promise<HygStarNamesFile> {
  if (!namesFilePromise) {
    namesFilePromise = fetch(getStarAssetUrl('hyg-names.json'))
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch hyg-names.json (HTTP ${res.status})`);
        }
        return res.json() as Promise<HygStarNamesFile>;
      })
      .catch((err) => {
        namesFilePromise = null;
        throw err;
      });
  }
  return namesFilePromise;
}
