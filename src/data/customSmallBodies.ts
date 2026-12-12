/**
 * Custom Keplerian Asteroid & Comet Orbital Mechanics Engine
 *
 * Supports full 6-element classical Keplerian orbits (a, e, i, Ω, ω, M₀)
 * for both bound elliptical trajectories (0 <= e <= 0.99) and unbound
 * hyperbolic interstellar flybys (1.02 <= e <= 7.5) in any active star system.
 *
 * Uses the exact same Y-up ecliptic coordinate convention as `systems.ts`
 * and `orbitalPhasing.ts`, paired with piecewise-logarithmic AU-to-scene
 * radial mapping anchored directly to the active star system's planetary orbits.
 */

import { StarSystemData } from './systems';
import {
  getActiveHorizonsTable,
  HORIZONS_AU_TO_KM,
  HORIZONS_SECONDS_PER_DAY,
  sampleHorizonsBodyState,
  simDaysToJd,
} from './horizonsEphemeris';

function matchHorizonsSmallBodyId(name: string): 'ceres' | 'vesta' | 'pluto' | null {
  const norm = name.trim().toLowerCase();
  if (norm === 'ceres' || norm === '1 ceres' || norm.startsWith('1 ceres ')) return 'ceres';
  if (norm === 'vesta' || norm === '4 vesta' || norm.startsWith('4 vesta ')) return 'vesta';
  if (norm === 'pluto' || norm === '134340 pluto' || norm.startsWith('pluto ')) return 'pluto';
  return null;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const TWO_PI = Math.PI * 2;
const EARTH_SIDEREAL_YEAR_DAYS = 365.256363;
/** Gaussian orbital speed constant: sqrt(GM_sun / 1 AU) in km/s */
const SOLAR_CIRCULAR_SPEED_KMS = 29.7847;

export type CustomSmallBodyType = 'asteroid' | 'comet';

export interface CustomSmallBody {
  id: string;
  systemId: string;
  name: string;
  bodyType: CustomSmallBodyType;
  /** Semi-major axis magnitude in AU (> 0). For hyperbolic orbits (e > 1), represents |a| so q = |a|(e - 1). */
  semiMajorAxisAU: number;
  /** Orbital eccentricity: [0, 0.99] elliptical or [1.02, 7.5] hyperbolic */
  eccentricity: number;
  /** Orbital inclination in degrees [0, 180] (> 90° is retrograde) */
  inclinationDeg: number;
  /** Longitude of ascending node Ω in degrees [0, 360) */
  longitudeAscendingNodeDeg: number;
  /** Argument of periapsis ω in degrees [0, 360) */
  argPeriapsisDeg: number;
  /** Mean anomaly M₀ at `epochSimDays` in degrees */
  meanAnomalyEpochDeg: number;
  /** Simulation epoch (days from J2000) at which M₀ is defined */
  epochSimDays: number;
  /** Visual orbit path & accent hex color */
  colorHex: string;
  /** Physical body diameter in km (telemetry & nucleus scale) */
  diameterKm: number;
  /** Visibility toggle */
  visible: boolean;
  /** Optional short astronomical description */
  notes?: string;
}

export interface CustomSmallBodyDraft {
  name: string;
  bodyType: CustomSmallBodyType;
  semiMajorAxisAU: number;
  eccentricity: number;
  inclinationDeg: number;
  longitudeAscendingNodeDeg: number;
  argPeriapsisDeg: number;
  meanAnomalyEpochDeg: number;
  epochSimDays: number;
  colorHex: string;
  diameterKm: number;
  notes?: string;
}

export interface CustomSmallBodyPreset {
  id: string;
  label: string;
  subtitle: string;
  draft: Omit<CustomSmallBodyDraft, 'epochSimDays'>;
}

export interface CustomBodyDerivedMetrics {
  regime: 'elliptical' | 'hyperbolic';
  periapsisAU: number;
  apoapsisAU: number | null;
  orbitalPeriodDays: number | null;
  periapsisSpeedKmS: number;
  apoapsisSpeedKmS: number | null;
  specificEnergyAu2Day2: number;
  isRetrograde: boolean;
  orbitClassLabel: string;
}

export interface CustomBodyLiveState {
  id: string;
  /** 3D scene coordinates */
  x: number;
  y: number;
  z: number;
  /** Unit velocity direction in 3D scene space */
  vxDir: number;
  vyDir: number;
  vzDir: number;
  /** 3D physical coordinates in AU */
  physX: number;
  physY: number;
  physZ: number;
  /** Instantaneous radial distance from host star in AU */
  distanceAU: number;
  /** Instantaneous scene distance from host star */
  distanceScene: number;
  /** Instantaneous vis-viva orbital speed in km/s */
  velocityKmS: number;
  /** True anomaly in degrees */
  trueAnomalyDeg: number;
  /** Mean anomaly in degrees */
  meanAnomalyDeg: number;
  /** Outgassing activity [0..1] for comets based on stellar insolation (0 for asteroids) */
  cometActivity: number;
  /** Derived static metrics for the body in the active star system */
  regime: 'elliptical' | 'hyperbolic';
}

export interface CustomBodyValidationResult {
  valid: boolean;
  errors: string[];
}

export const CUSTOM_BODY_COLOR_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#38bdf8', label: 'Ion Cyan' },
  { hex: '#67e8f9', label: 'Comet Ice' },
  { hex: '#f59e0b', label: 'Amber Dust' },
  { hex: '#fb923c', label: 'Regolith Ochre' },
  { hex: '#34d399', label: 'Emerald Trace' },
  { hex: '#a78bfa', label: 'Violet Halo' },
  { hex: '#fb7185', label: 'Crimson Tail' },
  { hex: '#cbd5e1', label: 'Silicate Silver' },
];

export const CUSTOM_SMALL_BODIES_STORAGE_KEY = 'celestial-orrery:custom-small-bodies:v1';

export function isHyperbolicEccentricity(e: number): boolean {
  return Number.isFinite(e) && e > 1.0;
}

/**
 * Sanitizes eccentricity to stay numerically well-conditioned away from the
 * exact parabolic singularity e = 1.0.
 */
export function sanitizeEccentricity(e: number): number {
  if (!Number.isFinite(e) || e < 0) return 0;
  if (e > 0.99 && e <= 1.0) return 0.99;
  if (e > 1.0 && e < 1.02) return 1.02;
  return Math.min(7.5, e);
}

/**
 * Normalizes an angle in degrees to [0, 360).
 */
export function wrapDegrees360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const w = ((deg % 360) + 360) % 360;
  return w >= 360 ? 0 : w;
}

/**
 * Solves elliptical Kepler's equation M = E - e * sin(E) for E in radians.
 * Uses a robust initial guess that handles extreme eccentricities (e up to 0.99).
 */
export function solveEllipticalKepler(meanAnomalyRad: number, e: number): number {
  const M = ((meanAnomalyRad % TWO_PI) + TWO_PI) % TWO_PI;
  const ecc = Math.max(0, Math.min(0.995, e));
  if (ecc < 1e-8) return M;

  // For high eccentricity (e > 0.8), starting at π avoids Newton overshoot near periapsis
  let E = ecc > 0.8 ? Math.PI : M + ecc * Math.sin(M);
  for (let i = 0; i < 14; i++) {
    const sinE = Math.sin(E);
    const cosE = Math.cos(E);
    const f = E - ecc * sinE - M;
    const fp = 1 - ecc * cosE;
    const fpp = ecc * sinE;
    // Halley's method converges cubically even at e = 0.99 near M -> 0
    const denom = fp - (f * fpp) / (2 * Math.max(1e-9, fp));
    const delta = f / Math.max(1e-9, denom);
    E -= delta;
    if (Math.abs(delta) < 1e-11) break;
  }
  return E;
}

/**
 * Solves hyperbolic Kepler's equation M_h = e * sinh(H) - H for H in radians.
 */
export function solveHyperbolicKepler(meanAnomalyRad: number, e: number): number {
  const ecc = Math.max(1.02, e);
  const Mh = Number.isFinite(meanAnomalyRad) ? meanAnomalyRad : 0;
  if (Math.abs(Mh) < 1e-10) return 0;

  const sign = Mh >= 0 ? 1 : -1;
  const absM = Math.abs(Mh);
  let H =
    absM < 1.0
      ? sign * Math.asinh(absM / Math.max(0.05, ecc - 1))
      : sign * Math.log((2 * absM) / ecc + 1.8);

  for (let i = 0; i < 16; i++) {
    const sinhH = Math.sinh(H);
    const coshH = Math.cosh(H);
    const f = ecc * sinhH - H - Mh;
    const fp = ecc * coshH - 1;
    const delta = f / Math.max(1e-9, fp);
    H -= delta;
    if (Math.abs(delta) < 1e-11) break;
  }
  return H;
}

/**
 * Computes derived astrophysical metrics for a custom Keplerian orbit in the
 * given star system.
 */
export function computeCustomBodyDerivedMetrics(
  body: Pick<
    CustomSmallBody,
    'semiMajorAxisAU' | 'eccentricity' | 'inclinationDeg' | 'bodyType'
  >,
  starMassSolar: number
): CustomBodyDerivedMetrics {
  const a = Math.max(1e-5, body.semiMajorAxisAU);
  const e = sanitizeEccentricity(body.eccentricity);
  const mStar = Math.max(0.01, starMassSolar);
  const hyperbolic = isHyperbolicEccentricity(e);
  const isRetrograde = body.inclinationDeg > 90;

  if (hyperbolic) {
    const periapsisAU = Math.max(1e-5, a * (e - 1));
    const periapsisSpeedKmS =
      SOLAR_CIRCULAR_SPEED_KMS * Math.sqrt(mStar * (2 / periapsisAU + 1 / a));
    // Gaussian k^2 = (2pi / 365.256363)^2 AU^3/day^2
    const muAu3Day2 = Math.pow(TWO_PI / EARTH_SIDEREAL_YEAR_DAYS, 2) * mStar;
    const specificEnergyAu2Day2 = muAu3Day2 / (2 * a);

    return {
      regime: 'hyperbolic',
      periapsisAU,
      apoapsisAU: null,
      orbitalPeriodDays: null,
      periapsisSpeedKmS,
      apoapsisSpeedKmS: null,
      specificEnergyAu2Day2,
      isRetrograde,
      orbitClassLabel:
        body.bodyType === 'comet' ? 'Interstellar Exocomet' : 'Interstellar Asteroid',
    };
  }

  const periapsisAU = Math.max(1e-5, a * (1 - e));
  const apoapsisAU = a * (1 + e);
  const orbitalPeriodDays =
    EARTH_SIDEREAL_YEAR_DAYS * Math.sqrt((a * a * a) / mStar);
  const periapsisSpeedKmS =
    SOLAR_CIRCULAR_SPEED_KMS * Math.sqrt(Math.max(0, mStar * (2 / periapsisAU - 1 / a)));
  const apoapsisSpeedKmS =
    SOLAR_CIRCULAR_SPEED_KMS * Math.sqrt(Math.max(0, mStar * (2 / apoapsisAU - 1 / a)));
  const muAu3Day2 = Math.pow(TWO_PI / EARTH_SIDEREAL_YEAR_DAYS, 2) * mStar;
  const specificEnergyAu2Day2 = -muAu3Day2 / (2 * a);

  let orbitClassLabel: string;
  if (isRetrograde) {
    orbitClassLabel = body.bodyType === 'comet' ? 'Retrograde Comet' : 'Retrograde Asteroid';
  } else if (e >= 0.75) {
    orbitClassLabel =
      body.bodyType === 'comet' ? 'Long-Period Comet' : 'High-Eccentricity Asteroid';
  } else if (e >= 0.35) {
    orbitClassLabel = body.bodyType === 'comet' ? 'Periodic Comet' : 'Eccentric Asteroid';
  } else if (body.inclinationDeg >= 25) {
    orbitClassLabel =
      body.bodyType === 'comet' ? 'Inclined Comet' : 'High-Inclination Asteroid';
  } else {
    orbitClassLabel = body.bodyType === 'comet' ? 'Short-Period Comet' : 'Orbital Asteroid';
  }

  return {
    regime: 'elliptical',
    periapsisAU,
    apoapsisAU,
    orbitalPeriodDays,
    periapsisSpeedKmS,
    apoapsisSpeedKmS,
    specificEnergyAu2Day2,
    isRetrograde,
    orbitClassLabel,
  };
}

/**
 * Builds sorted (semiMajorAxisAU, orbitRadiusScene) anchor pairs from the active
 * star system so any physical heliocentric radius in AU maps accurately onto
 * the active system's compressed 3D orrery scale.
 */
function getSystemRadialAnchors(
  system: StarSystemData
): Array<{ au: number; scene: number }> {
  const anchors = system.planets
    .filter((p) => p.semiMajorAxisAU > 0 && p.orbitRadiusScene > 0)
    .map((p) => ({ au: p.semiMajorAxisAU, scene: p.orbitRadiusScene }))
    .sort((a, b) => a.au - b.au);

  if (anchors.length > 0) return anchors;
  return [{ au: 1.0, scene: Math.max(12, system.star.visualRadius * 3.5) }];
}

/**
 * Maps a physical heliocentric distance `rAU` into the active star system's
 * 3D scene radial distance using smooth piecewise-logarithmic interpolation
 * across the system's real planetary orbits.
 *
 * Guarantees:
 * - Every planet's exact AU distance maps to its exact `orbitRadiusScene`.
 * - Monotonically increasing for all rAU > 0.
 * - Stays cleanly outside the star's photosphere (`star.visualRadius * 1.18`).
 */
export function mapAuToSceneRadius(system: StarSystemData, rAU: number): number {
  const safeR = Math.max(1e-5, rAU);
  const anchors = getSystemRadialAnchors(system);
  const minSafeScene = system.star.visualRadius * 1.18;
  const first = anchors[0];
  const last = anchors[anchors.length - 1];

  // Inside innermost planet: smooth power curve from star clearance to first planet
  if (safeR <= first.au) {
    const ratio = Math.max(0, Math.min(1, safeR / first.au));
    return minSafeScene + (first.scene - minSafeScene) * Math.pow(ratio, 0.58);
  }

  // Between planetary anchors: piecewise log-linear interpolation
  for (let i = 0; i < anchors.length - 1; i++) {
    const a0 = anchors[i];
    const a1 = anchors[i + 1];
    if (safeR <= a1.au) {
      const logSpan = Math.log(a1.au / Math.max(1e-6, a0.au));
      const t = logSpan > 1e-6 ? Math.log(safeR / a0.au) / logSpan : 0;
      return a0.scene + (a1.scene - a0.scene) * Math.max(0, Math.min(1, t));
    }
  }

  // Beyond outermost planet: gentle logarithmic continuation so far aphelia remain visible
  const outerSlope =
    anchors.length >= 2
      ? (last.scene - anchors[anchors.length - 2].scene) /
        Math.max(0.25, Math.log(last.au / Math.max(1e-6, anchors[anchors.length - 2].au)))
      : last.scene * 0.42;
  const clampedSlope = Math.max(5.5, Math.min(18.0, outerSlope));
  const extra = Math.log(safeR / last.au) * clampedSlope;
  // Smooth asymptotic far-field compression preserves strict monotonicity & C1 continuity
  const maxExtra = Math.max(24, system.orreryOuterRadius * 1.35);
  return last.scene + (maxExtra * extra) / (maxExtra + extra);
}

/**
 * Rotates 2D perifocal coordinates `(xOrb, zOrb)` by Euler angles (ω, i, Ω)
 * into Y-up ecliptic coordinates matching `systems.ts`.
 */
function rotatePerifocalToEcliptic(
  xOrb: number,
  zOrb: number,
  inclinationDeg: number,
  argPeriapsisDeg: number,
  longitudeAscendingNodeDeg: number
): { x: number; y: number; z: number } {
  const iRad = inclinationDeg * DEG_TO_RAD;
  const omegaRad = argPeriapsisDeg * DEG_TO_RAD;
  const bigOmegaRad = longitudeAscendingNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(omegaRad);
  const sinW = Math.sin(omegaRad);
  const cosO = Math.cos(bigOmegaRad);
  const sinO = Math.sin(bigOmegaRad);
  const cosI = Math.cos(iRad);
  const sinI = Math.sin(iRad);

  const x1 = xOrb * cosW - zOrb * sinW;
  const z1 = xOrb * sinW + zOrb * cosW;
  const y2 = z1 * sinI;
  const z2 = z1 * cosI;

  return {
    x: x1 * cosO - z2 * sinO,
    y: y2,
    z: x1 * sinO + z2 * cosO,
  };
}

/**
 * Evaluates a physical AU position and scene position for a given eccentric (E)
 * or hyperbolic (H) anomaly.
 */
function evalPointFromAnomaly(
  body: Pick<
    CustomSmallBody,
    | 'semiMajorAxisAU'
    | 'eccentricity'
    | 'inclinationDeg'
    | 'longitudeAscendingNodeDeg'
    | 'argPeriapsisDeg'
  >,
  system: StarSystemData,
  anomalyRad: number
): {
  physX: number;
  physY: number;
  physZ: number;
  sceneX: number;
  sceneY: number;
  sceneZ: number;
  distanceAU: number;
  distanceScene: number;
  trueAnomalyRad: number;
} {
  const a = Math.max(1e-5, body.semiMajorAxisAU);
  const e = sanitizeEccentricity(body.eccentricity);
  const hyperbolic = isHyperbolicEccentricity(e);

  let xOrb: number;
  let zOrb: number;
  let distanceAU: number;
  let trueAnomalyRad: number;

  if (hyperbolic) {
    const coshH = Math.cosh(anomalyRad);
    const sinhH = Math.sinh(anomalyRad);
    const sqrtE2m1 = Math.sqrt(Math.max(1e-6, e * e - 1));
    xOrb = a * (e - coshH);
    zOrb = a * sqrtE2m1 * sinhH;
    distanceAU = Math.max(1e-5, a * (e * coshH - 1));
    trueAnomalyRad = Math.atan2(sqrtE2m1 * sinhH, e - coshH);
  } else {
    const cosE = Math.cos(anomalyRad);
    const sinE = Math.sin(anomalyRad);
    const sqrt1mE2 = Math.sqrt(Math.max(1e-6, 1 - e * e));
    xOrb = a * (cosE - e);
    zOrb = a * sqrt1mE2 * sinE;
    distanceAU = Math.max(1e-5, a * (1 - e * cosE));
    trueAnomalyRad = Math.atan2(sqrt1mE2 * sinE, cosE - e);
  }

  const phys = rotatePerifocalToEcliptic(
    xOrb,
    zOrb,
    body.inclinationDeg,
    body.argPeriapsisDeg,
    body.longitudeAscendingNodeDeg
  );
  const rPhys = Math.hypot(phys.x, phys.y, phys.z);
  const distanceScene = mapAuToSceneRadius(system, distanceAU);
  const scale = rPhys > 1e-8 ? distanceScene / rPhys : 0;

  return {
    physX: phys.x,
    physY: phys.y,
    physZ: phys.z,
    sceneX: phys.x * scale,
    sceneY: phys.y * scale,
    sceneZ: phys.z * scale,
    distanceAU,
    distanceScene,
    trueAnomalyRad,
  };
}

/**
 * Computes physical comet outgassing activity [0..1] based on instantaneous
 * stellar irradiance relative to the host star's volatile sublimation zone
 * (~3 AU * sqrt(L_star)).
 */
export function computeCometOutgassingActivity(
  bodyType: CustomSmallBodyType,
  distanceAU: number,
  starLuminositySolar: number
): number {
  if (bodyType !== 'comet') return 0;
  const lum = Math.max(1e-4, starLuminositySolar);
  // Water-ice sublimation onset around ~3.2 AU * sqrt(L_star)
  const sublimationEdgeAU = 3.2 * Math.sqrt(lum);
  const normalizedDist = Math.max(0.05, distanceAU / sublimationEdgeAU);
  if (normalizedDist >= 2.1) return 0.06;
  // Steep inverse-square rise inside sublimation radius
  const raw = 1 / (1 + Math.pow(normalizedDist, 2.2));
  return Math.max(0.06, Math.min(1, raw * 1.18));
}

/**
 * Evaluates full live 3D scene position, velocity tangent, physical AU state,
 * vis-viva velocity, and comet outgassing activity at `simDays`.
 */
export function computeCustomBodyState(
  body: CustomSmallBody,
  system: StarSystemData,
  simDays: number
): CustomBodyLiveState {
  if (system.id === 'solar') {
    const horizonsId = matchHorizonsSmallBodyId(body.name);
    if (horizonsId) {
      const hTable = getActiveHorizonsTable();
      const hState = hTable ? sampleHorizonsBodyState(hTable, horizonsId, simDaysToJd(simDays)) : null;
      if (hState) {
        const distanceAU = Math.max(1e-5, Math.hypot(hState.x, hState.y, hState.z));
        const distanceScene = mapAuToSceneRadius(system, distanceAU);
        const scale = distanceScene / distanceAU;
        const physX = hState.x;
        const physY = hState.z;
        const physZ = hState.y;
        const vLen = Math.hypot(hState.vx, hState.vz, hState.vy);
        const velocityKmS = (vLen * HORIZONS_AU_TO_KM) / HORIZONS_SECONDS_PER_DAY;
        const lonDeg = Math.atan2(hState.y, hState.x) * RAD_TO_DEG;
        const varpiDeg = body.longitudeAscendingNodeDeg + body.argPeriapsisDeg;
        const trueAnomalyDeg = wrapDegrees360(lonDeg - varpiDeg);
        return {
          id: body.id,
          x: physX * scale,
          y: physY * scale,
          z: physZ * scale,
          vxDir: vLen > 1e-10 ? hState.vx / vLen : 0,
          vyDir: vLen > 1e-10 ? hState.vz / vLen : 0,
          vzDir: vLen > 1e-10 ? hState.vy / vLen : 1,
          physX,
          physY,
          physZ,
          distanceAU,
          distanceScene,
          velocityKmS,
          trueAnomalyDeg,
          meanAnomalyDeg: trueAnomalyDeg,
          cometActivity: computeCometOutgassingActivity(
            body.bodyType,
            distanceAU,
            system.starLuminositySolar
          ),
          regime: 'elliptical',
        };
      }
    }
  }

  const a = Math.max(1e-5, body.semiMajorAxisAU);
  const e = sanitizeEccentricity(body.eccentricity);
  const mStar = Math.max(0.01, system.starMassSolar);
  const hyperbolic = isHyperbolicEccentricity(e);
  const dtDays = simDays - body.epochSimDays;

  // Mean motion n in rad/day (for both elliptical and hyperbolic using |a|)
  const charPeriodDays = EARTH_SIDEREAL_YEAR_DAYS * Math.sqrt((a * a * a) / mStar);
  const nRadPerDay = TWO_PI / Math.max(1e-4, charPeriodDays);
  const M0Rad = body.meanAnomalyEpochDeg * DEG_TO_RAD;
  const rawMRad = M0Rad + nRadPerDay * dtDays;

  let anomalyRad: number;
  let meanAnomalyDeg: number;
  if (hyperbolic) {
    // Clamp extreme hyperbolic mean anomaly to keep far-field visitors finite
    const clampedM = Math.max(-80, Math.min(80, rawMRad));
    anomalyRad = solveHyperbolicKepler(clampedM, e);
    meanAnomalyDeg = clampedM * RAD_TO_DEG;
  } else {
    const wrappedM = ((rawMRad % TWO_PI) + TWO_PI) % TWO_PI;
    anomalyRad = solveEllipticalKepler(wrappedM, e);
    meanAnomalyDeg = wrappedM * RAD_TO_DEG;
  }

  const cur = evalPointFromAnomaly(body, system, anomalyRad);

  // Finite-difference scene tangent for smooth velocity vector & comet dust tail curving
  const epsDays = Math.max(1e-4, Math.min(0.25, charPeriodDays * 0.0005));
  const rawPrev = M0Rad + nRadPerDay * (dtDays - epsDays);
  const rawNext = M0Rad + nRadPerDay * (dtDays + epsDays);
  const anomPrev = hyperbolic
    ? solveHyperbolicKepler(Math.max(-80, Math.min(80, rawPrev)), e)
    : solveEllipticalKepler(rawPrev, e);
  const anomNext = hyperbolic
    ? solveHyperbolicKepler(Math.max(-80, Math.min(80, rawNext)), e)
    : solveEllipticalKepler(rawNext, e);

  const prev = evalPointFromAnomaly(body, system, anomPrev);
  const next = evalPointFromAnomaly(body, system, anomNext);
  const dvx = next.sceneX - prev.sceneX;
  const dvy = next.sceneY - prev.sceneY;
  const dvz = next.sceneZ - prev.sceneZ;
  const dvLen = Math.hypot(dvx, dvy, dvz);

  const vxDir = dvLen > 1e-8 ? dvx / dvLen : 0;
  const vyDir = dvLen > 1e-8 ? dvy / dvLen : 0;
  const vzDir = dvLen > 1e-8 ? dvz / dvLen : 1;

  // Vis-viva equation: v = 29.7847 * sqrt(M_star * (2/r - s/a)) where s=+1 elliptical, -1 hyperbolic
  const energyTerm = hyperbolic ? 2 / cur.distanceAU + 1 / a : 2 / cur.distanceAU - 1 / a;
  const velocityKmS = SOLAR_CIRCULAR_SPEED_KMS * Math.sqrt(Math.max(0, mStar * energyTerm));

  const cometActivity = computeCometOutgassingActivity(
    body.bodyType,
    cur.distanceAU,
    system.starLuminositySolar
  );

  return {
    id: body.id,
    x: cur.sceneX,
    y: cur.sceneY,
    z: cur.sceneZ,
    vxDir,
    vyDir,
    vzDir,
    physX: cur.physX,
    physY: cur.physY,
    physZ: cur.physZ,
    distanceAU: cur.distanceAU,
    distanceScene: cur.distanceScene,
    velocityKmS,
    trueAnomalyDeg: wrapDegrees360(cur.trueAnomalyRad * RAD_TO_DEG),
    meanAnomalyDeg: hyperbolic ? meanAnomalyDeg : wrapDegrees360(meanAnomalyDeg),
    cometActivity,
    regime: hyperbolic ? 'hyperbolic' : 'elliptical',
  };
}

/**
 * Generates 3D scene curve vertices for a custom Keplerian orbit.
 * - Elliptical orbits: closed 360° curve sampled densely in eccentric anomaly
 *   (and skewed gently toward periapsis for smooth curvature at high e).
 * - Hyperbolic orbits: open incoming + outgoing trajectory arc extending out
 *   to ~2.4x the outermost planet's physical AU radius.
 */
export function buildCustomOrbitCurvePoints(
  body: Pick<
    CustomSmallBody,
    | 'semiMajorAxisAU'
    | 'eccentricity'
    | 'inclinationDeg'
    | 'longitudeAscendingNodeDeg'
    | 'argPeriapsisDeg'
  >,
  system: StarSystemData,
  segments = 220
): { points: Float32Array; isClosed: boolean } {
  const a = Math.max(1e-5, body.semiMajorAxisAU);
  const e = sanitizeEccentricity(body.eccentricity);
  const hyperbolic = isHyperbolicEccentricity(e);
  const arr = new Float32Array((segments + 1) * 3);

  if (hyperbolic) {
    const outerAu = Math.max(
      a * (e - 1) * 4.5,
      (system.planets[system.planets.length - 1]?.semiMajorAxisAU ?? 10) * 2.2
    );
    const coshMax = Math.max(1.8, Math.min(28, (outerAu / a + 1) / e));
    const hMax = Math.acosh(coshMax);

    for (let s = 0; s <= segments; s++) {
      const u = (s / segments) * 2 - 1; // [-1, +1]
      const H = u * hMax;
      const pt = evalPointFromAnomaly(body, system, H);
      arr[s * 3] = pt.sceneX;
      arr[s * 3 + 1] = pt.sceneY;
      arr[s * 3 + 2] = pt.sceneZ;
    }
    return { points: arr, isClosed: false };
  }

  for (let s = 0; s <= segments; s++) {
    const E = (s / segments) * TWO_PI;
    const pt = evalPointFromAnomaly(body, system, E);
    arr[s * 3] = pt.sceneX;
    arr[s * 3 + 1] = pt.sceneY;
    arr[s * 3 + 2] = pt.sceneZ;
  }
  return { points: arr, isClosed: true };
}

/**
 * Evaluates key apsides markers (periapsis `q` and, for elliptical orbits,
 * apoapsis `Q`) in 3D scene space for visual annotations on the orbit path.
 */
export function computeCustomOrbitApsides(
  body: Pick<
    CustomSmallBody,
    | 'semiMajorAxisAU'
    | 'eccentricity'
    | 'inclinationDeg'
    | 'longitudeAscendingNodeDeg'
    | 'argPeriapsisDeg'
  >,
  system: StarSystemData
): {
  periapsis: { x: number; y: number; z: number; distanceAU: number };
  apoapsis: { x: number; y: number; z: number; distanceAU: number } | null;
} {
  const e = sanitizeEccentricity(body.eccentricity);
  const peri = evalPointFromAnomaly(body, system, 0);
  if (isHyperbolicEccentricity(e)) {
    return {
      periapsis: {
        x: peri.sceneX,
        y: peri.sceneY,
        z: peri.sceneZ,
        distanceAU: peri.distanceAU,
      },
      apoapsis: null,
    };
  }
  const apo = evalPointFromAnomaly(body, system, Math.PI);
  return {
    periapsis: {
      x: peri.sceneX,
      y: peri.sceneY,
      z: peri.sceneZ,
      distanceAU: peri.distanceAU,
    },
    apoapsis: {
      x: apo.sceneX,
      y: apo.sceneY,
      z: apo.sceneZ,
      distanceAU: apo.distanceAU,
    },
  };
}

/**
 * Returns recommended semi-major axis UI slider bounds calibrated to the
 * active star system's real AU scale.
 */
export function getSystemSemiMajorBoundsAU(system: StarSystemData): {
  minAU: number;
  maxAU: number;
  stepAU: number;
  defaultAU: number;
} {
  const anchors = getSystemRadialAnchors(system);
  const innerAU = anchors[0].au;
  const outerAU = anchors[anchors.length - 1].au;
  const minAU = Number(Math.max(0.002, innerAU * 0.35).toPrecision(2));
  const maxAU = Number(Math.max(outerAU * 1.6, innerAU * 12).toPrecision(2));
  const stepAU = outerAU < 0.2 ? 0.001 : outerAU < 2 ? 0.01 : 0.05;
  const midIdx = Math.floor(anchors.length / 2);
  const defaultAU = Number(
    (anchors[midIdx]?.au ?? (innerAU + outerAU) * 0.5).toPrecision(3)
  );
  return { minAU, maxAU, stepAU, defaultAU };
}

/**
 * Validates user-entered Keplerian elements before creating/updating a body.
 */
export function validateCustomBodyDraft(
  draft: CustomSmallBodyDraft
): CustomBodyValidationResult {
  const errors: string[] = [];
  if (!draft.name.trim()) {
    errors.push('Enter a designation or name for the body.');
  }
  if (!Number.isFinite(draft.semiMajorAxisAU) || draft.semiMajorAxisAU <= 0) {
    errors.push('Semi-major axis (a) must be greater than 0 AU.');
  } else if (draft.semiMajorAxisAU > 500) {
    errors.push('Semi-major axis (a) must be 500 AU or less.');
  }
  if (!Number.isFinite(draft.eccentricity) || draft.eccentricity < 0) {
    errors.push('Eccentricity (e) must be 0 or greater.');
  } else if (draft.eccentricity > 0.99 && draft.eccentricity < 1.02) {
    errors.push('Use e ≤ 0.99 for elliptical orbits or e ≥ 1.02 for hyperbolic flybys.');
  } else if (draft.eccentricity > 7.5) {
    errors.push('Eccentricity (e) must be 7.5 or less.');
  }
  if (
    !Number.isFinite(draft.inclinationDeg) ||
    draft.inclinationDeg < 0 ||
    draft.inclinationDeg > 180
  ) {
    errors.push('Inclination (i) must be between 0° and 180°.');
  }
  if (!Number.isFinite(draft.longitudeAscendingNodeDeg)) {
    errors.push('Ascending node (Ω) must be a valid angle in degrees.');
  }
  if (!Number.isFinite(draft.argPeriapsisDeg)) {
    errors.push('Argument of periapsis (ω) must be a valid angle in degrees.');
  }
  if (!Number.isFinite(draft.meanAnomalyEpochDeg)) {
    errors.push('Mean anomaly (M₀) must be a valid angle in degrees.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Generates curated, astrophysically authentic quick-load presets tailored
 * specifically to the active star system.
 */
export function getPresetsForSystem(system: StarSystemData): CustomSmallBodyPreset[] {
  if (system.id === 'solar') {
    return [
      {
        id: 'halley',
        label: '1P/Halley',
        subtitle: 'Retrograde periodic comet · e=0.967',
        draft: {
          name: '1P/Halley',
          bodyType: 'comet',
          semiMajorAxisAU: 17.834,
          eccentricity: 0.967,
          inclinationDeg: 162.26,
          longitudeAscendingNodeDeg: 58.42,
          argPeriapsisDeg: 111.33,
          meanAnomalyEpochDeg: 12,
          colorHex: '#38bdf8',
          diameterKm: 11,
          notes: 'Iconic retrograde short-period comet diving inside Venus orbit at perihelion (0.586 AU).',
        },
      },
      {
        id: 'apophis',
        label: '99942 Apophis',
        subtitle: 'Near-Earth Aten asteroid · a=0.922 AU',
        draft: {
          name: '99942 Apophis',
          bodyType: 'asteroid',
          semiMajorAxisAU: 0.9224,
          eccentricity: 0.1912,
          inclinationDeg: 3.33,
          longitudeAscendingNodeDeg: 204.45,
          argPeriapsisDeg: 126.4,
          meanAnomalyEpochDeg: 45,
          colorHex: '#fb923c',
          diameterKm: 0.37,
          notes: 'Near-Earth asteroid famous for its ultra-close April 2029 flyby beneath geostationary satellites.',
        },
      },
      {
        id: 'ceres',
        label: '1 Ceres',
        subtitle: 'Main Belt dwarf asteroid · a=2.769 AU',
        draft: {
          name: '1 Ceres',
          bodyType: 'asteroid',
          semiMajorAxisAU: 2.769,
          eccentricity: 0.0758,
          inclinationDeg: 10.59,
          longitudeAscendingNodeDeg: 80.31,
          argPeriapsisDeg: 73.6,
          meanAnomalyEpochDeg: 168,
          colorHex: '#cbd5e1',
          diameterKm: 939,
          notes: 'Largest body in the Main Asteroid Belt between Mars and Jupiter.',
        },
      },
      {
        id: '67p',
        label: '67P/C-G',
        subtitle: 'Jupiter-family comet · e=0.641',
        draft: {
          name: '67P/Churyumov-Gerasimenko',
          bodyType: 'comet',
          semiMajorAxisAU: 3.463,
          eccentricity: 0.641,
          inclinationDeg: 7.04,
          longitudeAscendingNodeDeg: 50.14,
          argPeriapsisDeg: 12.78,
          meanAnomalyEpochDeg: 350,
          colorHex: '#67e8f9',
          diameterKm: 4.1,
          notes: 'Target of ESA Rosetta mission; orbits between Earth-Mars space and Jupiter.',
        },
      },
      {
        id: 'oumuamua',
        label: '1I/ʻOumuamua',
        subtitle: 'Hyperbolic interstellar visitor · e=1.201',
        draft: {
          name: '1I/ʻOumuamua',
          bodyType: 'asteroid',
          semiMajorAxisAU: 1.272,
          eccentricity: 1.201,
          inclinationDeg: 122.74,
          longitudeAscendingNodeDeg: 24.6,
          argPeriapsisDeg: 241.8,
          meanAnomalyEpochDeg: -35,
          colorHex: '#a78bfa',
          diameterKm: 0.23,
          notes: 'First confirmed interstellar object passing through the Solar System on an unbound hyperbolic trajectory.',
        },
      },
      {
        id: 'borisov',
        label: '2I/Borisov',
        subtitle: 'Hyperbolic interstellar comet · e=3.357',
        draft: {
          name: '2I/Borisov',
          bodyType: 'comet',
          semiMajorAxisAU: 0.851,
          eccentricity: 3.357,
          inclinationDeg: 44.05,
          longitudeAscendingNodeDeg: 308.15,
          argPeriapsisDeg: 209.13,
          meanAnomalyEpochDeg: -28,
          colorHex: '#34d399',
          diameterKm: 0.9,
          notes:
            'First confirmed interstellar comet (q = 2.01 AU); ALMA & HST spectroscopy revealed unusually CO-rich ice from a cold outer exoplanetary disk.',
        },
      },
      {
        id: '3i-atlas',
        label: '3I/ATLAS',
        subtitle: '2025 interstellar comet · e=6.139 · i=175°',
        draft: {
          name: '3I/ATLAS (C/2025 N1)',
          bodyType: 'comet',
          semiMajorAxisAU: 0.264,
          eccentricity: 6.139,
          inclinationDeg: 175.11,
          longitudeAscendingNodeDeg: 322.15,
          argPeriapsisDeg: 128.01,
          meanAnomalyEpochDeg: -22,
          colorHex: '#fb7185',
          diameterKm: 2.2,
          notes:
            'Third confirmed interstellar object (ATLAS, Jul 2025; Oct 29, 2025 perihelion at 1.36 AU): fast retrograde ~12 Gyr thick-disk interstellar comet with extreme e = 6.14.',
        },
      },
      {
        id: 'bennu',
        label: '101955 Bennu (3D)',
        subtitle: 'NASA OSIRIS-REx true 3D scan · a=1.126 AU',
        draft: {
          name: '101955 Bennu',
          bodyType: 'asteroid',
          semiMajorAxisAU: 1.1264,
          eccentricity: 0.2037,
          inclinationDeg: 6.035,
          longitudeAscendingNodeDeg: 2.06,
          argPeriapsisDeg: 66.22,
          meanAnomalyEpochDeg: 101.7,
          colorHex: '#94a3b8',
          diameterKm: 0.49,
          notes:
            'Spinning-top carbonaceous rubble pile mapped in 3D by NASA OSIRIS-REx OLA laser altimetry.',
        },
      },
      {
        id: 'kleopatra',
        label: '216 Kleopatra (3D)',
        subtitle: 'NASA dog-bone metallic scan · a=2.794 AU',
        draft: {
          name: '216 Kleopatra',
          bodyType: 'asteroid',
          semiMajorAxisAU: 2.794,
          eccentricity: 0.251,
          inclinationDeg: 13.11,
          longitudeAscendingNodeDeg: 215.5,
          argPeriapsisDeg: 179.4,
          meanAnomalyEpochDeg: 240,
          colorHex: '#f59e0b',
          diameterKm: 122,
          notes:
            'Iconic dog-bone shaped M-type metallic triple asteroid reconstructed via Arecibo delay-Doppler radar.',
        },
      },
      {
        id: 'eros',
        label: '433 Eros (3D)',
        subtitle: 'NASA NEAR Shoemaker scan · a=1.458 AU',
        draft: {
          name: '433 Eros',
          bodyType: 'asteroid',
          semiMajorAxisAU: 1.458,
          eccentricity: 0.2229,
          inclinationDeg: 10.83,
          longitudeAscendingNodeDeg: 304.3,
          argPeriapsisDeg: 178.9,
          meanAnomalyEpochDeg: 310,
          colorHex: '#d6d3d1',
          diameterKm: 16.8,
          notes:
            'Elongated Amor-class stony asteroid orbited and landed upon by NASA NEAR Shoemaker (2001).',
        },
      },
      {
        id: 'itokawa',
        label: '25143 Itokawa (3D)',
        subtitle: 'Hayabusa rubble-pile scan · a=1.324 AU',
        draft: {
          name: '25143 Itokawa',
          bodyType: 'asteroid',
          semiMajorAxisAU: 1.324,
          eccentricity: 0.2802,
          inclinationDeg: 1.62,
          longitudeAscendingNodeDeg: 69.08,
          argPeriapsisDeg: 162.8,
          meanAnomalyEpochDeg: 185,
          colorHex: '#cbd5e1',
          diameterKm: 0.33,
          notes:
            'Bilobed contact-binary S-type rubble pile mapped and sampled by JAXA Hayabusa.',
        },
      },
      {
        id: 'toutatis',
        label: '4179 Toutatis (3D)',
        subtitle: 'NASA radar bilobed scan · a=2.536 AU',
        draft: {
          name: '4179 Toutatis',
          bodyType: 'asteroid',
          semiMajorAxisAU: 2.536,
          eccentricity: 0.6288,
          inclinationDeg: 0.45,
          longitudeAscendingNodeDeg: 124.3,
          argPeriapsisDeg: 278.7,
          meanAnomalyEpochDeg: 72,
          colorHex: '#fb923c',
          diameterKm: 2.45,
          notes:
            'Chaotically tumbling bilobed near-Earth asteroid reconstructed by NASA Goldstone & Arecibo radar.',
        },
      },
    ];
  }

  // Dynamically calibrate realistic presets for any exoplanet star system
  const anchors = getSystemRadialAnchors(system);
  const innerAU = anchors[0].au;
  const outerAU = anchors[anchors.length - 1].au;
  const hzMidAU = (system.habitableZoneAU[0] + system.habitableZoneAU[1]) * 0.5;
  const roundAu = (v: number) => Number(Math.max(0.002, v).toPrecision(3));

  return [
    {
      id: `${system.id}-exocomet`,
      label: `${system.shortLabel} Exocomet`,
      subtitle: 'Grazing eccentric comet · e=0.82',
      draft: {
        name: `C/${system.shortLabel.replace(/\s+/g, '')}-1`,
        bodyType: 'comet',
        semiMajorAxisAU: roundAu(outerAU * 0.85),
        eccentricity: 0.82,
        inclinationDeg: 34.5,
        longitudeAscendingNodeDeg: 72,
        argPeriapsisDeg: 128,
        meanAnomalyEpochDeg: 345,
        colorHex: '#38bdf8',
        diameterKm: 14,
        notes: `Eccentric exocomet plunging near ${system.star.name} with bright volatile outgassing.`,
      },
    },
    {
      id: `${system.id}-hz-asteroid`,
      label: 'HZ Trojan Asteroid',
      subtitle: `Habitable-zone orbit · a=${roundAu(hzMidAU)} AU`,
      draft: {
        name: `${system.shortLabel} Belt-1`,
        bodyType: 'asteroid',
        semiMajorAxisAU: roundAu(hzMidAU),
        eccentricity: 0.14,
        inclinationDeg: 11.4,
        longitudeAscendingNodeDeg: 144,
        argPeriapsisDeg: 58,
        meanAnomalyEpochDeg: 40,
        colorHex: '#fb923c',
        diameterKm: 85,
        notes: `Rocky planetesimal orbiting within ${system.name}'s temperate zone.`,
      },
    },
    {
      id: `${system.id}-retro-comet`,
      label: 'Retrograde Comet',
      subtitle: 'Inclined 148° comet · e=0.72',
      draft: {
        name: `P/${system.shortLabel.replace(/\s+/g, '')}-R2`,
        bodyType: 'comet',
        semiMajorAxisAU: roundAu(Math.max(innerAU * 2.4, outerAU * 0.55)),
        eccentricity: 0.72,
        inclinationDeg: 148,
        longitudeAscendingNodeDeg: 215,
        argPeriapsisDeg: 84,
        meanAnomalyEpochDeg: 20,
        colorHex: '#67e8f9',
        diameterKm: 8.5,
        notes: 'Captured retrograde icy body sweeping counter to planetary motion.',
      },
    },
    {
      id: `${system.id}-interstellar`,
      label: 'Interstellar Flyby',
      subtitle: 'Hyperbolic visitor · e=1.28',
      draft: {
        name: `1I/${system.shortLabel.replace(/\s+/g, '')}`,
        bodyType: 'comet',
        semiMajorAxisAU: roundAu(Math.max(innerAU * 1.4, outerAU * 0.4)),
        eccentricity: 1.28,
        inclinationDeg: 64,
        longitudeAscendingNodeDeg: 38,
        argPeriapsisDeg: 210,
        meanAnomalyEpochDeg: -28,
        colorHex: '#a78bfa',
        diameterKm: 3.2,
        notes: `Unbound hyperbolic interstellar visitor swinging through ${system.name}.`,
      },
    },
  ];
}

/**
 * Creates a clean default draft calibrated to the active star system.
 */
export function createDefaultCustomBodyDraft(
  system: StarSystemData,
  simDays: number,
  bodyType: CustomSmallBodyType = 'comet',
  existingCount = 0
): CustomSmallBodyDraft {
  const bounds = getSystemSemiMajorBoundsAU(system);
  const idx = existingCount + 1;
  if (bodyType === 'comet') {
    return {
      name: `C/Custom-${idx}`,
      bodyType: 'comet',
      semiMajorAxisAU: Number(
        Math.min(bounds.maxAU, Math.max(bounds.minAU * 2, bounds.defaultAU * 1.25)).toPrecision(3)
      ),
      eccentricity: 0.68,
      inclinationDeg: 28,
      longitudeAscendingNodeDeg: 65,
      argPeriapsisDeg: 115,
      meanAnomalyEpochDeg: 345,
      epochSimDays: simDays,
      colorHex: '#38bdf8',
      diameterKm: 9.5,
    };
  }
  return {
    name: `Asteroid-${idx}`,
    bodyType: 'asteroid',
    semiMajorAxisAU: bounds.defaultAU,
    eccentricity: 0.18,
    inclinationDeg: 9.5,
    longitudeAscendingNodeDeg: 120,
    argPeriapsisDeg: 75,
    meanAnomalyEpochDeg: 30,
    epochSimDays: simDays,
    colorHex: '#fb923c',
    diameterKm: 42,
  };
}

export function createCustomBodyFromDraft(
  systemId: string,
  draft: CustomSmallBodyDraft,
  existingId?: string
): CustomSmallBody {
  const id =
    existingId ??
    `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    systemId,
    name: draft.name.trim(),
    bodyType: draft.bodyType,
    semiMajorAxisAU: Math.max(1e-4, Number(draft.semiMajorAxisAU)),
    eccentricity: sanitizeEccentricity(Number(draft.eccentricity)),
    inclinationDeg: Math.max(0, Math.min(180, Number(draft.inclinationDeg))),
    longitudeAscendingNodeDeg: wrapDegrees360(Number(draft.longitudeAscendingNodeDeg)),
    argPeriapsisDeg: wrapDegrees360(Number(draft.argPeriapsisDeg)),
    meanAnomalyEpochDeg: Number.isFinite(draft.meanAnomalyEpochDeg)
      ? Number(draft.meanAnomalyEpochDeg)
      : 0,
    epochSimDays: Number.isFinite(draft.epochSimDays) ? Number(draft.epochSimDays) : 0,
    colorHex: draft.colorHex || (draft.bodyType === 'comet' ? '#38bdf8' : '#fb923c'),
    diameterKm: Math.max(0.05, Number.isFinite(draft.diameterKm) ? draft.diameterKm : 10),
    visible: true,
    notes: draft.notes?.trim() || undefined,
  };
}

/**
 * Formats an orbital period in days cleanly across timescales (hours -> days -> years).
 */
export function formatCustomOrbitalPeriod(periodDays: number | null): string {
  if (periodDays === null || !Number.isFinite(periodDays)) return 'Unbound';
  if (periodDays < 2) return `${(periodDays * 24).toFixed(1)} h`;
  if (periodDays < 730) return `${periodDays.toFixed(1)} d`;
  return `${(periodDays / EARTH_SIDEREAL_YEAR_DAYS).toFixed(2)} yr`;
}

/**
 * Formats a distance in AU with adaptive precision suitable for both compact
 * red-dwarf systems (0.015 AU) and outer Solar System comets (35.1 AU).
 */
export function formatCustomDistanceAU(au: number | null): string {
  if (au === null || !Number.isFinite(au)) return '∞';
  if (au < 0.1) return `${au.toFixed(4)} AU`;
  if (au < 10) return `${au.toFixed(3)} AU`;
  return `${au.toFixed(2)} AU`;
}

export function loadCustomSmallBodies(): CustomSmallBody[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_SMALL_BODIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomSmallBody =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.systemId === 'string' &&
        typeof item.name === 'string' &&
        (item.bodyType === 'asteroid' || item.bodyType === 'comet') &&
        Number.isFinite(item.semiMajorAxisAU) &&
        item.semiMajorAxisAU > 0 &&
        Number.isFinite(item.eccentricity)
    );
  } catch {
    return [];
  }
}

export function saveCustomSmallBodies(bodies: CustomSmallBody[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CUSTOM_SMALL_BODIES_STORAGE_KEY, JSON.stringify(bodies));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
