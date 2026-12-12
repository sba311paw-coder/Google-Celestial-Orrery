/**
 * Precomputed NASA/JPL Horizons Ephemeris Loader, Binary Codec & Cubic Hermite Evaluator.
 *
 * Serves static state-vector tables (`public/data/ephemeris/horizons-2026-2028.bin`) built
 * offline by `scripts/build-horizons-tables.mjs` so user browsers never call JPL Horizons.
 *
 * Frame: Ecliptic of J2000.0 (ICRF/Ecliptic).
 * Units: Position in AU, Velocity in AU/day.
 * Scene mapping matching `src/data/systems.ts` and `src/data/celestialCoordinates.ts`:
 *   sceneX = +X_ecl, sceneY = +Z_ecl (North Ecliptic Pole), sceneZ = +Y_ecl.
 */

export const HORIZONS_BINARY_MAGIC = 'HZE1';
export const HORIZONS_BINARY_VERSION = 1;
export const HORIZONS_FILE_HEADER_BYTES = 32;
export const HORIZONS_BODY_ENTRY_BYTES = 48;
export const HORIZONS_BODY_ID_MAX_BYTES = 24;
export const HORIZONS_FLOATS_PER_SAMPLE = 6;

export const J2000_JD = 2451545.0;
export const UNIX_EPOCH_JD = 2440587.5;
export const HORIZONS_AU_TO_KM = 149_597_870.7;
export const HORIZONS_SECONDS_PER_DAY = 86_400;
export const MOON_MEAN_DISTANCE_AU = 0.002569555; // 384,400 km in AU

export const HORIZONS_PLANET_IDS: ReadonlySet<string> = new Set([
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
]);

export interface HorizonsStateVector {
  /** Ecliptic J2000 X position in AU */
  x: number;
  /** Ecliptic J2000 Y position in AU */
  y: number;
  /** Ecliptic J2000 Z position in AU */
  z: number;
  /** Ecliptic J2000 VX velocity in AU/day */
  vx: number;
  /** Ecliptic J2000 VY velocity in AU/day */
  vy: number;
  /** Ecliptic J2000 VZ velocity in AU/day */
  vz: number;
}

export interface HorizonsBodySeries {
  id: string;
  startJd: number;
  endJd: number;
  stepDays: number;
  sampleCount: number;
  /** 10 = heliocentric Sun (500@10), 399 = geocentric Earth (500@399) */
  centerCode: number;
  /** Packed Float32Array of [x, y, z, vx, vy, vz] * sampleCount */
  data: Float32Array;
}

export interface HorizonsEphemerisTable {
  version: number;
  rangeStartJd: number;
  rangeStopJd: number;
  rangeStartIso: string;
  rangeStopIso: string;
  rangeLabel: string;
  defaultStepDays: number;
  bodies: ReadonlyMap<string, HorizonsBodySeries>;
}

export interface HorizonsSeriesInput {
  id: string;
  startJd: number;
  stepDays: number;
  centerCode: number;
  samples: ReadonlyArray<HorizonsStateVector>;
}

export function simDaysToJd(simDays: number): number {
  return J2000_JD + simDays;
}

export function jdToSimDays(jd: number): number {
  return jd - J2000_JD;
}

export function dateToJd(date: Date): number {
  return date.getTime() / 86_400_000 + UNIX_EPOCH_JD;
}

export function jdToIsoDate(jd: number): string {
  const ms = (jd - UNIX_EPOCH_JD) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Encodes state-vector series into the compact `HZE1` binary format.
 */
export function encodeHorizonsEphemerisBinary(
  seriesList: readonly HorizonsSeriesInput[],
  rangeStartJd: number,
  rangeStopJd: number,
  defaultStepDays = 1
): ArrayBuffer {
  const bodyCount = seriesList.length;
  const headerTotalBytes = HORIZONS_FILE_HEADER_BYTES + bodyCount * HORIZONS_BODY_ENTRY_BYTES;

  let totalDataBytes = 0;
  for (let i = 0; i < bodyCount; i += 1) {
    totalDataBytes += seriesList[i].samples.length * HORIZONS_FLOATS_PER_SAMPLE * 4;
  }

  const buffer = new ArrayBuffer(headerTotalBytes + totalDataBytes);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  for (let i = 0; i < 4; i += 1) {
    view.setUint8(i, HORIZONS_BINARY_MAGIC.charCodeAt(i));
  }
  view.setUint16(4, HORIZONS_BINARY_VERSION, true);
  view.setUint16(6, bodyCount, true);
  view.setFloat64(8, rangeStartJd, true);
  view.setFloat64(16, rangeStopJd, true);
  view.setFloat32(24, defaultStepDays, true);
  view.setUint32(28, headerTotalBytes, true);

  let dataOffset = headerTotalBytes;
  for (let i = 0; i < bodyCount; i += 1) {
    const series = seriesList[i];
    const entryOffset = HORIZONS_FILE_HEADER_BYTES + i * HORIZONS_BODY_ENTRY_BYTES;

    const idLen = Math.min(series.id.length, HORIZONS_BODY_ID_MAX_BYTES);
    for (let c = 0; c < idLen; c += 1) {
      bytes[entryOffset + c] = series.id.charCodeAt(c) & 0x7f;
    }

    view.setFloat64(entryOffset + 24, series.startJd, true);
    view.setFloat32(entryOffset + 32, series.stepDays, true);
    view.setUint32(entryOffset + 36, series.samples.length, true);
    view.setUint32(entryOffset + 40, series.centerCode, true);
    view.setUint32(entryOffset + 44, dataOffset, true);

    for (let s = 0; s < series.samples.length; s += 1) {
      const sample = series.samples[s];
      view.setFloat32(dataOffset, sample.x, true);
      view.setFloat32(dataOffset + 4, sample.y, true);
      view.setFloat32(dataOffset + 8, sample.z, true);
      view.setFloat32(dataOffset + 12, sample.vx, true);
      view.setFloat32(dataOffset + 16, sample.vy, true);
      view.setFloat32(dataOffset + 20, sample.vz, true);
      dataOffset += HORIZONS_FLOATS_PER_SAMPLE * 4;
    }
  }

  return buffer;
}

/**
 * Decodes an `HZE1` binary buffer into an indexed HorizonsEphemerisTable.
 */
export function decodeHorizonsEphemerisBinary(
  input: ArrayBuffer | Uint8Array
): HorizonsEphemerisTable {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < HORIZONS_FILE_HEADER_BYTES) {
    throw new Error(`Horizons binary too small (${bytes.byteLength} bytes).`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  if (magic !== HORIZONS_BINARY_MAGIC) {
    throw new Error(
      `Invalid Horizons binary magic "${magic}" (expected "${HORIZONS_BINARY_MAGIC}").`
    );
  }

  const version = view.getUint16(4, true);
  if (version !== HORIZONS_BINARY_VERSION) {
    throw new Error(`Unsupported Horizons binary version ${version}.`);
  }

  const bodyCount = view.getUint16(6, true);
  const rangeStartJd = view.getFloat64(8, true);
  const rangeStopJd = view.getFloat64(16, true);
  const defaultStepDays = view.getFloat32(24, true);
  const headerTotalBytes = view.getUint32(28, true);

  const minHeaderBytes = HORIZONS_FILE_HEADER_BYTES + bodyCount * HORIZONS_BODY_ENTRY_BYTES;
  if (headerTotalBytes < minHeaderBytes || bytes.byteLength < headerTotalBytes) {
    throw new Error('Truncated Horizons binary header.');
  }

  const bodies = new Map<string, HorizonsBodySeries>();

  for (let i = 0; i < bodyCount; i += 1) {
    const entryOffset = HORIZONS_FILE_HEADER_BYTES + i * HORIZONS_BODY_ENTRY_BYTES;
    let id = '';
    for (let c = 0; c < HORIZONS_BODY_ID_MAX_BYTES; c += 1) {
      const code = bytes[entryOffset + c];
      if (code === 0) break;
      id += String.fromCharCode(code);
    }

    const startJd = view.getFloat64(entryOffset + 24, true);
    const stepDays = view.getFloat32(entryOffset + 32, true);
    const sampleCount = view.getUint32(entryOffset + 36, true);
    const centerCode = view.getUint32(entryOffset + 40, true);
    const dataOffset = view.getUint32(entryOffset + 44, true);

    const floatCount = sampleCount * HORIZONS_FLOATS_PER_SAMPLE;
    const byteCount = floatCount * 4;
    if (dataOffset + byteCount > bytes.byteLength) {
      throw new Error(`Truncated Horizons vector data for body "${id}".`);
    }

    const data = new Float32Array(floatCount);
    let ptr = dataOffset;
    for (let f = 0; f < floatCount; f += 1) {
      data[f] = view.getFloat32(ptr, true);
      ptr += 4;
    }

    const endJd = sampleCount > 0 ? startJd + (sampleCount - 1) * stepDays : startJd;
    bodies.set(id, {
      id,
      startJd,
      endJd,
      stepDays,
      sampleCount,
      centerCode,
      data,
    });
  }

  const rangeStartIso = jdToIsoDate(rangeStartJd);
  const rangeStopIso = jdToIsoDate(rangeStopJd);

  return {
    version,
    rangeStartJd,
    rangeStopJd,
    rangeStartIso,
    rangeStopIso,
    rangeLabel: `${rangeStartIso} – ${rangeStopIso}`,
    defaultStepDays,
    bodies,
  };
}

/**
 * Evaluates a 1D cubic Hermite spline segment at normalized parameter `u` in [0, 1]
 * over step length `h` (days), returning both interpolated position and analytical velocity.
 */
export function evaluateCubicHermite1D(
  p0: number,
  v0: number,
  p1: number,
  v1: number,
  h: number,
  u: number
): { p: number; v: number } {
  const u2 = u * u;
  const u3 = u2 * u;

  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  const p = h00 * p0 + h10 * (h * v0) + h01 * p1 + h11 * (h * v1);

  const dh00 = 6 * u2 - 6 * u;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = -6 * u2 + 6 * u;
  const dh11 = 3 * u2 - 2 * u;

  const v = h > 0 ? (dh00 * p0 + dh01 * p1) / h + dh10 * v0 + dh11 * v1 : v0;
  return { p, v };
}

/**
 * Checks whether Julian Date `jd` falls within the table (or a specific body's coverage).
 */
export function isJdInHorizonsRange(
  table: HorizonsEphemerisTable | null,
  jd: number,
  bodyId?: string
): boolean {
  if (!table || !Number.isFinite(jd)) return false;
  if (bodyId) {
    const series = table.bodies.get(bodyId);
    if (!series || series.sampleCount < 2) return false;
    return jd >= series.startJd - 1e-7 && jd <= series.endJd + 1e-7;
  }
  return jd >= table.rangeStartJd - 1e-7 && jd <= table.rangeStopJd + 1e-7;
}

export function isSimDaysInHorizonsRange(
  table: HorizonsEphemerisTable | null,
  simDays: number,
  bodyId?: string
): boolean {
  return isJdInHorizonsRange(table, simDaysToJd(simDays), bodyId);
}

/**
 * Samples a body's Ecliptic J2000 state vector (AU & AU/day) at Julian Date `jd`
 * via C¹ cubic Hermite interpolation using stored positions and velocities.
 * Returns `null` if the table is missing, the body is absent, or `jd` is outside coverage.
 */
export function sampleHorizonsBodyState(
  table: HorizonsEphemerisTable | null,
  bodyId: string,
  jd: number,
  out?: HorizonsStateVector
): HorizonsStateVector | null {
  if (!table || !Number.isFinite(jd)) return null;
  const series = table.bodies.get(bodyId);
  if (!series || series.sampleCount < 2 || series.stepDays <= 0) return null;

  const eps = 1e-7;
  if (jd < series.startJd - eps || jd > series.endJd + eps) {
    return null;
  }

  const clampedJd = Math.max(series.startJd, Math.min(series.endJd, jd));
  const rawIndex = (clampedJd - series.startJd) / series.stepDays;
  const maxSeg = series.sampleCount - 2;
  const i0 = Math.max(0, Math.min(maxSeg, Math.floor(rawIndex)));
  const u = Math.max(0, Math.min(1, rawIndex - i0));
  const h = series.stepDays;

  const d = series.data;
  const o0 = i0 * HORIZONS_FLOATS_PER_SAMPLE;
  const o1 = (i0 + 1) * HORIZONS_FLOATS_PER_SAMPLE;

  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = (u3 - 2 * u2 + u) * h;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = (u3 - u2) * h;

  const invH = 1 / h;
  const dh00 = (6 * u2 - 6 * u) * invH;
  const dh10 = 3 * u2 - 4 * u + 1;
  const dh01 = (-6 * u2 + 6 * u) * invH;
  const dh11 = 3 * u2 - 2 * u;

  const x0 = d[o0];
  const y0 = d[o0 + 1];
  const z0 = d[o0 + 2];
  const vx0 = d[o0 + 3];
  const vy0 = d[o0 + 4];
  const vz0 = d[o0 + 5];

  const x1 = d[o1];
  const y1 = d[o1 + 1];
  const z1 = d[o1 + 2];
  const vx1 = d[o1 + 3];
  const vy1 = d[o1 + 4];
  const vz1 = d[o1 + 5];

  const res = out ?? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  res.x = h00 * x0 + h10 * vx0 + h01 * x1 + h11 * vx1;
  res.y = h00 * y0 + h10 * vy0 + h01 * y1 + h11 * vy1;
  res.z = h00 * z0 + h10 * vz0 + h01 * z1 + h11 * vz1;

  res.vx = dh00 * x0 + dh01 * x1 + dh10 * vx0 + dh11 * vx1;
  res.vy = dh00 * y0 + dh01 * y1 + dh10 * vy0 + dh11 * vy1;
  res.vz = dh00 * z0 + dh01 * z1 + dh10 * vz0 + dh11 * vz1;

  return res;
}

/**
 * Piecewise-linear monotonic AU -> Solar System scene-radius mapping calibrated to
 * the Solar System's visual orbits (Sol visualRadius 4.8, Mercury 9.2, Venus 13.5,
 * Earth 18.8, Mars 24.0, Jupiter 36.5, Saturn 47.0, Uranus 56.0, Neptune 63.5).
 * Used for heliocentric spacecraft (Parker Solar Probe) and small bodies.
 */
const SOLAR_AU_SCENE_STOPS: ReadonlyArray<readonly [number, number]> = [
  [0.0, 5.1],
  [0.046, 5.8], // Parker Solar Probe perihelion (~9.86 R_sun) cleanly outside Sol's 4.8 sphere
  [0.3871, 9.2], // Mercury
  [0.7233, 13.5], // Venus
  [1.0, 18.8], // Earth
  [1.5237, 24.0], // Mars
  [2.767, 29.6], // Ceres / Main Asteroid Belt
  [5.2044, 36.5], // Jupiter
  [9.5826, 47.0], // Saturn
  [19.201, 56.0], // Uranus
  [30.11, 63.5], // Neptune
  [39.48, 68.0], // Pluto
];

export function mapSolarAuToSceneRadius(rAU: number): number {
  if (!Number.isFinite(rAU) || rAU <= 0) return SOLAR_AU_SCENE_STOPS[0][1];
  for (let i = 0; i < SOLAR_AU_SCENE_STOPS.length - 1; i += 1) {
    const [a0, s0] = SOLAR_AU_SCENE_STOPS[i];
    const [a1, s1] = SOLAR_AU_SCENE_STOPS[i + 1];
    if (rAU <= a1) {
      const t = (rAU - a0) / Math.max(1e-9, a1 - a0);
      return s0 + (s1 - s0) * t;
    }
  }
  const [lastA, lastS] = SOLAR_AU_SCENE_STOPS[SOLAR_AU_SCENE_STOPS.length - 1];
  return lastS + (rAU - lastA) * 0.25;
}

// ---------------------------------------------------------------------------
// Module-level lazy loader & reactive subscription store
// ---------------------------------------------------------------------------

let activeHorizonsTable: HorizonsEphemerisTable | null = null;
let loadPromise: Promise<HorizonsEphemerisTable | null> | null = null;
const listeners = new Set<(table: HorizonsEphemerisTable | null) => void>();

export function getActiveHorizonsTable(): HorizonsEphemerisTable | null {
  return activeHorizonsTable;
}

export function setActiveHorizonsTable(table: HorizonsEphemerisTable | null): void {
  activeHorizonsTable = table;
  listeners.forEach((fn) => {
    try {
      fn(table);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeHorizonsTable(
  listener: (table: HorizonsEphemerisTable | null) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getHorizonsAssetUrl(): string {
  const base =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}data/ephemeris/horizons-2026-2028.bin`;
}

/**
 * Lazily fetches and decodes `/data/ephemeris/horizons-2026-2028.bin`.
 * Gracefully returns `null` (leaving the Keplerian fallback active with no error)
 * if the file is missing or the user is offline.
 */
export function loadHorizonsEphemerisTable(): Promise<HorizonsEphemerisTable | null> {
  if (activeHorizonsTable) {
    return Promise.resolve(activeHorizonsTable);
  }
  if (!loadPromise) {
    loadPromise = fetch(getHorizonsAssetUrl())
      .then((res) => {
        if (!res.ok) {
          return null;
        }
        return res.arrayBuffer();
      })
      .then((buf) => {
        if (!buf) return null;
        const decoded = decodeHorizonsEphemerisBinary(buf);
        setActiveHorizonsTable(decoded);
        return decoded;
      })
      .catch(() => {
        loadPromise = null;
        return null;
      });
  }
  return loadPromise;
}

/**
 * Schedules the Horizons ephemeris fetch after the first frame paints so startup
 * render time is never blocked.
 */
export function scheduleLazyHorizonsLoad(): () => void {
  if (activeHorizonsTable || loadPromise) {
    return () => {};
  }
  let cancelled = false;
  let timerId: number | null = null;
  let usedRic = false;

  const trigger = () => {
    timerId = null;
    if (cancelled) return;
    void loadHorizonsEphemerisTable();
  };

  const win =
    typeof window !== 'undefined'
      ? (window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (id: number) => void;
        })
      : null;

  if (win && typeof win.requestIdleCallback === 'function') {
    usedRic = true;
    timerId = win.requestIdleCallback(trigger, { timeout: 700 });
  } else if (typeof globalThis.setTimeout === 'function') {
    usedRic = false;
    timerId = globalThis.setTimeout(trigger, 160) as unknown as number;
  }

  return () => {
    cancelled = true;
    if (timerId !== null) {
      if (usedRic && win && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(timerId);
      } else {
        globalThis.clearTimeout(timerId);
      }
      timerId = null;
    }
  };
}
