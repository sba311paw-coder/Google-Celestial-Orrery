/**
 * Public-domain Voyager 1 & Voyager 2 interstellar mission ephemeris and telemetry.
 *
 * Data attribution (Public Domain / U.S. Federal Government Work, 17 U.S.C. § 105):
 * - NASA / Jet Propulsion Laboratory (JPL) Horizons System & Voyager Mission Status
 * - Reference anchor calibrated to December 6, 2026 UTC.
 */

import {
  dateToJd,
  getActiveHorizonsTable,
  HorizonsStateVector,
  sampleHorizonsBodyState,
} from './horizonsEphemeris';

export type VoyagerId = 'voyager-1' | 'voyager-2';

export interface VoyagerMilestone {
  dateIso: string;
  label: string;
  distanceAU: number;
}

export interface VoyagerMissionSpec {
  id: VoyagerId;
  name: string;
  shortName: string;
  cosparId: string;
  launchDateIso: string;
  /** Reference epoch UTC timestamp (Dec 6, 2026) */
  anchorDateIso: string;
  /** Heliocentric distance in AU at anchorDateIso (NASA/JPL Horizons) */
  anchorSunDistanceAU: number;
  /** Heliocentric cruise speed in km/s (NASA/JPL Horizons) */
  heliocentricSpeedKmS: number;
  /** Outbound J2000 ecliptic longitude in degrees */
  eclipticLonDeg: number;
  /** Outbound J2000 ecliptic latitude in degrees (+ = North, - = South) */
  eclipticLatDeg: number;
  /** Target sky constellation along outbound asymptote */
  constellation: string;
  /** Heliocentric distance (AU) at Termination Shock crossing */
  terminationShockCrossingAU: number;
  terminationShockDateIso: string;
  /** Heliocentric distance (AU) at Heliopause crossing into interstellar space */
  heliopauseCrossingAU: number;
  heliopauseDateIso: string;
  /** Primary accent color hex for trajectory & spacecraft marker */
  colorHex: string;
  /** Currently operating science instruments (Dec 2026 NASA/JPL status) */
  activeInstruments: string[];
  /** Historically powered-down instruments (RTG power conservation) */
  retiredInstruments: string[];
  /** Primary Deep Space Network station / communication note */
  dsnNote: string;
  /** Concise public-domain scientific mission status */
  statusSummary: string;
  /** Key verified historical & Dec 2026 mission milestones */
  milestones: VoyagerMilestone[];
  /** Explicit public-domain data provenance */
  publicDomainSource: string;
}

export interface VoyagerEpochSnapshot {
  mission: VoyagerMissionSpec;
  epochIso: string;
  yearsSinceLaunch: number;
  /** Heliocentric distance from the Sun in AU */
  sunDistanceAU: number;
  /** Heliocentric distance from the Sun in billions of km */
  sunDistanceBillionKm: number;
  /** Geocentric distance from Earth in AU (accounts for Earth's orbital phase) */
  earthDistanceAU: number;
  /** Geocentric distance from Earth in billions of km */
  earthDistanceBillionKm: number;
  /** One-way light / radio travel time from Earth in seconds */
  oneWayLightTimeSec: number;
  /** Formatted one-way light time (HHh MMm SSs) */
  oneWayLightTimeLabel: string;
  /** Formatted round-trip radio time (HHh MMm) */
  roundTripLightTimeLabel: string;
  /** True once Earth distance >= 1 light-day (173.145 AU) */
  beyondOneLightDay: boolean;
  /** Heliocentric speed in km/s */
  speedKmS: number;
  /** Current heliospheric region label */
  regionLabel:
    | 'Pre-Launch'
    | 'Planetary Tour'
    | 'Heliosheath'
    | 'Interstellar Space'
    | 'Interstellar (>1 Light-Day)';
  /** Distance beyond heliopause crossing in AU (negative if inside heliosphere) */
  beyondHeliopauseAU: number;
  /** Unit direction vector in Three.js Solar System scene space (+X = vernal equinox, +Y = North ecliptic pole, +Z = ecliptic 90°/270° right-handed) */
  dirX: number;
  dirY: number;
  dirZ: number;
  /** Mapped 3D scene radius calibrated against Solar System heliopauseScene */
  sceneRadius: number;
  sceneX: number;
  sceneY: number;
  sceneZ: number;
}

export const AU_IN_KM = 149_597_870.7;
export const SPEED_OF_LIGHT_KM_S = 299_792.458;
export const SECONDS_PER_DAY = 86_400;
/** 1 light-day expressed in Astronomical Units (~173.1446 AU) */
export const ONE_LIGHT_DAY_AU = (SPEED_OF_LIGHT_KM_S * SECONDS_PER_DAY) / AU_IN_KM;
const MS_PER_DAY = 86_400_000;
const DAYS_PER_JULIAN_YEAR = 365.25;
const DEG_TO_RAD = Math.PI / 180;

export const VOYAGER_ANCHOR_DATE_ISO = '2026-12-06T00:00:00Z';
export const VOYAGER_PUBLIC_DOMAIN_ATTRIBUTION =
  'Public Domain · NASA / JPL Horizons & NASA Science Voyager Mission Status (Dec 2026)';

export const VOYAGER_MISSIONS: VoyagerMissionSpec[] = [
  {
    id: 'voyager-1',
    name: 'Voyager 1',
    shortName: 'VGR-1',
    cosparId: '1977-084A · NAIF -31',
    launchDateIso: '1977-09-05T12:56:00Z',
    anchorDateIso: VOYAGER_ANCHOR_DATE_ISO,
    anchorSunDistanceAU: 172.57,
    heliocentricSpeedKmS: 16.92,
    eclipticLonDeg: 255.4,
    eclipticLatDeg: 35.0,
    constellation: 'Ophiuchus',
    terminationShockCrossingAU: 94.0,
    terminationShockDateIso: '2004-12-16',
    heliopauseCrossingAU: 121.6,
    heliopauseDateIso: '2012-08-25',
    colorHex: '#f59e0b',
    activeInstruments: ['MAG (Magnetometer)', 'PWS (Plasma Wave)'],
    retiredInstruments: ['CRS (2025)', 'LECP (2025)', 'PLS', 'ISS', 'IRIS', 'UVS'],
    dsnNote: '70m DSN Antennas (Goldstone / Madrid / Canberra) · ~48h round-trip signal',
    statusSummary:
      'Farthest human-made object in space. Crossed 1 light-day from Earth in November 2026; traveling +35° north of the ecliptic toward Ophiuchus while NASA/JPL monitors carrier and telemetry health.',
    milestones: [
      { dateIso: '1977-09-05', label: 'Launched (Titan IIIE)', distanceAU: 1.0 },
      { dateIso: '1979-03-05', label: 'Jupiter Flyby', distanceAU: 5.2 },
      { dateIso: '1980-11-12', label: 'Saturn & Titan Flyby', distanceAU: 9.5 },
      { dateIso: '2004-12-16', label: 'Termination Shock', distanceAU: 94.0 },
      { dateIso: '2012-08-25', label: 'Entered Interstellar Space', distanceAU: 121.6 },
      { dateIso: '2026-11-15', label: '1 Light-Day from Earth', distanceAU: 173.14 },
    ],
    publicDomainSource: 'NASA / JPL Horizons Ephemeris (Public Domain)',
  },
  {
    id: 'voyager-2',
    name: 'Voyager 2',
    shortName: 'VGR-2',
    cosparId: '1977-076A · NAIF -32',
    launchDateIso: '1977-08-20T14:29:00Z',
    anchorDateIso: VOYAGER_ANCHOR_DATE_ISO,
    anchorSunDistanceAU: 144.67,
    heliocentricSpeedKmS: 15.26,
    eclipticLonDeg: 289.8,
    eclipticLatDeg: -48.0,
    constellation: 'Pavo',
    terminationShockCrossingAU: 83.7,
    terminationShockDateIso: '2007-08-30',
    heliopauseCrossingAU: 119.0,
    heliopauseDateIso: '2018-11-05',
    colorHex: '#38bdf8',
    activeInstruments: ['CRS (Cosmic Ray)', 'MAG (Magnetometer)', 'PWS (Plasma Wave)'],
    retiredInstruments: ['LECP (2025)', 'PLS (2024)', 'ISS', 'IRIS', 'UVS'],
    dsnNote: '70m DSN DSS-43 Canberra (southern hemisphere downlink only)',
    statusSummary:
      'Only spacecraft to visit all four giant planets (Jupiter, Saturn, Uranus, Neptune). Descending −48° south of the ecliptic through the local interstellar medium.',
    milestones: [
      { dateIso: '1977-08-20', label: 'Launched (Titan IIIE)', distanceAU: 1.0 },
      { dateIso: '1986-01-24', label: 'Uranus Flyby', distanceAU: 19.2 },
      { dateIso: '1989-08-25', label: 'Neptune & Triton Flyby', distanceAU: 30.1 },
      { dateIso: '2007-08-30', label: 'Termination Shock', distanceAU: 83.7 },
      { dateIso: '2018-11-05', label: 'Entered Interstellar Space', distanceAU: 119.0 },
    ],
    publicDomainSource: 'NASA / JPL Horizons Ephemeris (Public Domain)',
  },
];

/**
 * Maps physical heliocentric AU distance into the Solar System Three.js scene scale,
 * staying seamlessly continuous with `solar.heliosphere` (Termination Shock 90 AU -> 72,
 * Heliopause 122 AU -> 80) so Voyager 1 (~172.6 AU) and Voyager 2 (~144.7 AU) visibly
 * pierce the heliopause shell and travel cleanly into interstellar space.
 */
export function mapVoyagerAuToSceneRadius(
  distanceAU: number,
  terminationShockScene = 72,
  heliopauseScene = 80
): number {
  if (distanceAU <= 0) return 0;
  // Inner/outer planetary zone (0..30 AU -> 0..59 scene units, matching Neptune at 59.0)
  if (distanceAU <= 30) {
    return 10 + (Math.pow(distanceAU / 30, 0.58) * 49);
  }
  // Outer Kuiper Belt to Termination Shock (30..90 AU -> 59..72)
  if (distanceAU <= 90) {
    const t = (distanceAU - 30) / 60;
    return 59 + t * (terminationShockScene - 59);
  }
  // Heliosheath (90..122 AU -> 72..80)
  if (distanceAU <= 122) {
    const t = (distanceAU - 90) / 32;
    return terminationShockScene + t * (heliopauseScene - terminationShockScene);
  }
  // Interstellar space beyond Heliopause (>122 AU): crisp proportional expansion outward
  // ~0.36 scene units per AU so 145 AU -> ~88.3 and 173 AU -> ~98.4 (well framed outside the 80-unit shell)
  return heliopauseScene + (distanceAU - 122) * 0.36;
}

/**
 * Converts J2000 ecliptic longitude & latitude to a unit 3D vector in Three.js orrery coordinates
 * (XZ = ecliptic plane, +Y = North Ecliptic Pole).
 */
export function eclipticToSceneDirection(
  lonDeg: number,
  latDeg: number
): { x: number; y: number; z: number } {
  const lon = lonDeg * DEG_TO_RAD;
  const lat = latDeg * DEG_TO_RAD;
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.cos(lon),
    y: Math.sin(lat),
    z: -cosLat * Math.sin(lon),
  };
}

export function formatLightTimeHMS(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function formatRoundTripHM(oneWaySeconds: number): string {
  const totalMin = Math.max(0, Math.round((oneWaySeconds * 2) / 60));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

/**
 * Computes Voyager 1 or Voyager 2 heliocentric & geocentric telemetry at any UTC date,
 * propagated linearly from the verified Dec 6, 2026 NASA/JPL Horizons anchor.
 */
export function computeVoyagerSnapshot(
  mission: VoyagerMissionSpec,
  epochDate: Date,
  terminationShockScene = 72,
  heliopauseScene = 80
): VoyagerEpochSnapshot {
  const epochMs = epochDate.getTime();
  const launchMs = Date.parse(mission.launchDateIso);
  const anchorMs = Date.parse(mission.anchorDateIso);

  const yearsSinceLaunch = Math.max(0, (epochMs - launchMs) / (MS_PER_DAY * DAYS_PER_JULIAN_YEAR));
  const deltaYearsFromAnchor = (epochMs - anchorMs) / (MS_PER_DAY * DAYS_PER_JULIAN_YEAR);
  const auPerYear = (mission.heliocentricSpeedKmS * SECONDS_PER_DAY * DAYS_PER_JULIAN_YEAR) / AU_IN_KM;

  const hTable = getActiveHorizonsTable();
  const jd = dateToJd(epochDate);
  const hVoyager: HorizonsStateVector | null =
    hTable && epochMs >= launchMs ? sampleHorizonsBodyState(hTable, mission.id, jd) : null;

  let sunDistanceAU: number;
  let earthDistanceAU: number;
  let speedKmS: number;
  let dir: { x: number; y: number; z: number };

  if (hVoyager) {
    sunDistanceAU = Math.max(1.0, Math.hypot(hVoyager.x, hVoyager.y, hVoyager.z));
    speedKmS =
      (Math.hypot(hVoyager.vx, hVoyager.vy, hVoyager.vz) * AU_IN_KM) / SECONDS_PER_DAY;
    // Match systems.ts scene coordinates: sceneX = +X_ecl, sceneY = +Z_ecl, sceneZ = +Y_ecl
    dir = {
      x: hVoyager.x / sunDistanceAU,
      y: hVoyager.z / sunDistanceAU,
      z: hVoyager.y / sunDistanceAU,
    };
    const hEarth = sampleHorizonsBodyState(hTable, 'earth', jd);
    if (hEarth) {
      earthDistanceAU = Math.hypot(
        hVoyager.x - hEarth.x,
        hVoyager.y - hEarth.y,
        hVoyager.z - hEarth.z
      );
    } else {
      const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
      const daysSinceJ2000 = (epochMs - j2000Ms) / MS_PER_DAY;
      const earthLonRad = ((100.46 + 0.9856474 * daysSinceJ2000) % 360) * DEG_TO_RAD;
      const ex = Math.cos(earthLonRad);
      const ey = Math.sin(earthLonRad);
      earthDistanceAU = Math.hypot(hVoyager.x - ex, hVoyager.y - ey, hVoyager.z);
    }
  } else {
    if (epochMs < launchMs) {
      sunDistanceAU = 1.0;
    } else {
      sunDistanceAU = Math.max(1.0, mission.anchorSunDistanceAU + deltaYearsFromAnchor * auPerYear);
    }
    speedKmS = mission.heliocentricSpeedKmS;

    // Approximate Earth J2000 ecliptic longitude at epochDate (1 AU circular ecliptic)
    // On Dec 6, Earth's heliocentric ecliptic longitude is ~74° (opposite Sun at ~254° in Sagittarius/Ophiuchus)
    const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
    const daysSinceJ2000 = (epochMs - j2000Ms) / MS_PER_DAY;
    const earthLonRad = ((100.46 + 0.9856474 * daysSinceJ2000) % 360) * DEG_TO_RAD;
    const ex = Math.cos(earthLonRad);
    const ez = -Math.sin(earthLonRad);

    dir = eclipticToSceneDirection(mission.eclipticLonDeg, mission.eclipticLatDeg);
    const vx = dir.x * sunDistanceAU;
    const vy = dir.y * sunDistanceAU;
    const vz = dir.z * sunDistanceAU;
    earthDistanceAU = Math.hypot(vx - ex, vy, vz - ez);
  }

  const sunDistanceBillionKm = (sunDistanceAU * AU_IN_KM) / 1e9;
  const earthDistanceBillionKm = (earthDistanceAU * AU_IN_KM) / 1e9;
  const oneWayLightTimeSec = (earthDistanceAU * AU_IN_KM) / SPEED_OF_LIGHT_KM_S;
  const beyondOneLightDay = earthDistanceAU >= ONE_LIGHT_DAY_AU;
  const beyondHeliopauseAU = sunDistanceAU - mission.heliopauseCrossingAU;

  let regionLabel: VoyagerEpochSnapshot['regionLabel'] = 'Interstellar Space';
  if (epochMs < launchMs) {
    regionLabel = 'Pre-Launch';
  } else if (sunDistanceAU < mission.terminationShockCrossingAU) {
    regionLabel = 'Planetary Tour';
  } else if (sunDistanceAU < mission.heliopauseCrossingAU) {
    regionLabel = 'Heliosheath';
  } else if (beyondOneLightDay) {
    regionLabel = 'Interstellar (>1 Light-Day)';
  }

  const sceneRadius = mapVoyagerAuToSceneRadius(
    sunDistanceAU,
    terminationShockScene,
    heliopauseScene
  );

  return {
    mission,
    epochIso: epochDate.toISOString().slice(0, 10),
    yearsSinceLaunch,
    sunDistanceAU,
    sunDistanceBillionKm,
    earthDistanceAU,
    earthDistanceBillionKm,
    oneWayLightTimeSec,
    oneWayLightTimeLabel: formatLightTimeHMS(oneWayLightTimeSec),
    roundTripLightTimeLabel: formatRoundTripHM(oneWayLightTimeSec),
    beyondOneLightDay,
    speedKmS,
    regionLabel,
    beyondHeliopauseAU,
    dirX: dir.x,
    dirY: dir.y,
    dirZ: dir.z,
    sceneRadius,
    sceneX: dir.x * sceneRadius,
    sceneY: dir.y * sceneRadius,
    sceneZ: dir.z * sceneRadius,
  };
}

/**
 * Generates an array of 3D scene points tracing Voyager's outbound path from the inner
 * Solar System past the heliopause to its live epoch position (plus optional future projection).
 */
export function sampleVoyagerTrajectoryPoints(
  snapshot: VoyagerEpochSnapshot,
  terminationShockScene = 72,
  heliopauseScene = 80
): {
  historyPoints: Array<{ x: number; y: number; z: number }>;
  heliopausePoint: { x: number; y: number; z: number };
  futurePoints: Array<{ x: number; y: number; z: number }>;
} {
  const { mission, dirX, dirY, dirZ, sunDistanceAU } = snapshot;
  const historyPoints: Array<{ x: number; y: number; z: number }> = [];
  const steps = 42;
  // Subtle planetary gravity-assist bend inside 30 AU before locking onto interstellar asymptote
  const signBend = mission.id === 'voyager-1' ? 1 : -1;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const au = 1 + t * Math.max(0.5, sunDistanceAU - 1);
    const r = mapVoyagerAuToSceneRadius(au, terminationShockScene, heliopauseScene);
    // Gentle Jupiter/Saturn ecliptic deflection curve inside 22 AU, settling cleanly onto asymptote
    const innerCurve = Math.exp(-au / 14);
    const latBlend = 1 - innerCurve * 0.72;
    const perpX = -dirZ * signBend * innerCurve * 5.2;
    const perpZ = dirX * signBend * innerCurve * 5.2;

    const px = dirX * r + perpX;
    const py = dirY * r * latBlend;
    const pz = dirZ * r + perpZ;
    historyPoints.push({ x: px, y: py, z: pz });
  }

  const hpR = mapVoyagerAuToSceneRadius(
    mission.heliopauseCrossingAU,
    terminationShockScene,
    heliopauseScene
  );
  const heliopausePoint = {
    x: dirX * hpR,
    y: dirY * hpR,
    z: dirZ * hpR,
  };

  // Projected +35 AU future interstellar cruise vector
  const futureEndR = mapVoyagerAuToSceneRadius(
    sunDistanceAU + 35,
    terminationShockScene,
    heliopauseScene
  );
  const futurePoints = [
    { x: snapshot.sceneX, y: snapshot.sceneY, z: snapshot.sceneZ },
    { x: dirX * futureEndR, y: dirY * futureEndR, z: dirZ * futureEndR },
  ];

  return { historyPoints, heliopausePoint, futurePoints };
}
