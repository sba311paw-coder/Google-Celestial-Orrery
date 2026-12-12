import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  dateToJd,
  decodeHorizonsEphemerisBinary,
  encodeHorizonsEphemerisBinary,
  evaluateCubicHermite1D,
  HorizonsSeriesInput,
  HorizonsStateVector,
  isJdInHorizonsRange,
  isSimDaysInHorizonsRange,
  jdToSimDays,
  mapSolarAuToSceneRadius,
  sampleHorizonsBodyState,
  setActiveHorizonsTable,
  simDaysToJd,
} from '../horizonsEphemeris';
import { IMAGE_AND_DATA_CREDITS } from '../imageAndDataCredits';
import {
  computeKeplerianState,
  evalPhysicalKeplerianPosAU,
  STAR_SYSTEMS,
} from '../systems';
import { computeVoyagerSnapshot, VOYAGER_MISSIONS } from '../voyagerMissions';

const EPHEMERIS_BIN_PATH = path.resolve(
  process.cwd(),
  'public/data/ephemeris/horizons-2026-2028.bin'
);

function shortestAngleDiffDeg(aDeg: number, bDeg: number): number {
  let diff = ((aDeg - bDeg) % 360 + 540) % 360 - 180;
  if (diff < -180) diff += 360;
  return Math.abs(diff);
}

afterEach(() => {
  setActiveHorizonsTable(null);
});

describe('NASA/JPL Horizons ephemeris codec & cubic Hermite evaluator', () => {
  it('round-trips binary HZE1 tables faithfully', () => {
    const startJd = 2461041.5; // 2026-01-01 00:00
    const series: HorizonsSeriesInput[] = [
      {
        id: 'earth',
        startJd,
        stepDays: 1,
        centerCode: 10,
        samples: [
          { x: -0.175, y: 0.968, z: -0.0001, vx: -0.0172, vy: -0.0031, vz: 0.00001 },
          { x: -0.192, y: 0.964, z: -0.00009, vx: -0.0171, vy: -0.0034, vz: 0.00001 },
          { x: -0.209, y: 0.961, z: -0.00008, vx: -0.017, vy: -0.0037, vz: 0.00001 },
        ],
      },
      {
        id: 'moon',
        startJd,
        stepDays: 0.25,
        centerCode: 399,
        samples: [
          { x: 0.0021, y: 0.0014, z: 0.0001, vx: -0.00035, vy: 0.00048, vz: 0.00002 },
          { x: 0.00201, y: 0.00152, z: 0.000105, vx: -0.00037, vy: 0.00046, vz: 0.00002 },
        ],
      },
    ];

    const encoded = encodeHorizonsEphemerisBinary(series, startJd, startJd + 2, 1);
    const decoded = decodeHorizonsEphemerisBinary(encoded);

    expect(decoded.version).toBe(1);
    expect(decoded.bodies.size).toBe(2);
    expect(decoded.rangeStartIso).toBe('2026-01-01');
    expect(decoded.rangeStopIso).toBe('2026-01-03');

    const earth = decoded.bodies.get('earth');
    expect(earth).toBeDefined();
    expect(earth!.sampleCount).toBe(3);
    expect(earth!.centerCode).toBe(10);

    const s0 = sampleHorizonsBodyState(decoded, 'earth', startJd);
    expect(s0).not.toBeNull();
    expect(s0!.x).toBeCloseTo(-0.175, 5);
    expect(s0!.y).toBeCloseTo(0.968, 5);
    expect(s0!.vx).toBeCloseTo(-0.0172, 5);

    const moon = decoded.bodies.get('moon');
    expect(moon).toBeDefined();
    expect(moon!.stepDays).toBe(0.25);
    expect(moon!.centerCode).toBe(399);
  });

  it('rejects corrupt binary headers cleanly', () => {
    const bad = new ArrayBuffer(64);
    expect(() => decodeHorizonsEphemerisBinary(bad)).toThrow(/magic/i);
  });

  it('reproduces a straight-line trajectory exactly with cubic Hermite interpolation', () => {
    const startJd = 2461041.5;
    const p0 = { x: 1.25, y: -3.4, z: 0.8 };
    const vel = { vx: 0.015, vy: -0.022, vz: 0.004 };
    const samples: HorizonsStateVector[] = [];
    for (let d = 0; d <= 5; d += 1) {
      samples.push({
        x: p0.x + vel.vx * d,
        y: p0.y + vel.vy * d,
        z: p0.z + vel.vz * d,
        vx: vel.vx,
        vy: vel.vy,
        vz: vel.vz,
      });
    }
    const table = decodeHorizonsEphemerisBinary(
      encodeHorizonsEphemerisBinary(
        [{ id: 'line-probe', startJd, stepDays: 1, centerCode: 10, samples }],
        startJd,
        startJd + 5,
        1
      )
    );

    for (const t of [0.25, 1.37, 2.5, 4.89]) {
      const st = sampleHorizonsBodyState(table, 'line-probe', startJd + t);
      expect(st).not.toBeNull();
      expect(st!.x).toBeCloseTo(p0.x + vel.vx * t, 5);
      expect(st!.y).toBeCloseTo(p0.y + vel.vy * t, 5);
      expect(st!.z).toBeCloseTo(p0.z + vel.vz * t, 5);
      expect(st!.vx).toBeCloseTo(vel.vx, 5);
      expect(st!.vy).toBeCloseTo(vel.vy, 5);
      expect(st!.vz).toBeCloseTo(vel.vz, 5);
    }

    // Direct 1D Hermite sanity check: p0=2, v0=3, p1=5, v1=3, h=1, u=0.5 -> p=3.5, v=3
    const h1d = evaluateCubicHermite1D(2, 3, 5, 3, 1, 0.5);
    expect(h1d.p).toBeCloseTo(3.5, 12);
    expect(h1d.v).toBeCloseTo(3.0, 12);
  });

  it('interpolates a circular orbit with sub-micro-AU accuracy between 1-day knots', () => {
    const startJd = 2461041.5;
    const radius = 1.0;
    const periodDays = 365.25636;
    const omega = (2 * Math.PI) / periodDays;
    const samples: HorizonsStateVector[] = [];
    for (let d = 0; d <= 10; d += 1) {
      const theta = omega * d;
      samples.push({
        x: radius * Math.cos(theta),
        y: radius * Math.sin(theta),
        z: 0,
        vx: -radius * omega * Math.sin(theta),
        vy: radius * omega * Math.cos(theta),
        vz: 0,
      });
    }
    const table = decodeHorizonsEphemerisBinary(
      encodeHorizonsEphemerisBinary(
        [{ id: 'circ-orbit', startJd, stepDays: 1, centerCode: 10, samples }],
        startJd,
        startJd + 10,
        1
      )
    );

    for (const t of [0.5, 2.35, 5.72, 9.5]) {
      const st = sampleHorizonsBodyState(table, 'circ-orbit', startJd + t);
      expect(st).not.toBeNull();
      const theta = omega * t;
      const expectedX = radius * Math.cos(theta);
      const expectedY = radius * Math.sin(theta);
      const expectedVx = -radius * omega * Math.sin(theta);
      const expectedVy = radius * omega * Math.cos(theta);
      expect(Math.abs(st!.x - expectedX)).toBeLessThan(1e-6);
      expect(Math.abs(st!.y - expectedY)).toBeLessThan(1e-6);
      expect(Math.abs(st!.vx - expectedVx)).toBeLessThan(1e-5);
      expect(Math.abs(st!.vy - expectedVy)).toBeLessThan(1e-5);
    }
  });

  it('returns null outside coverage and falls back seamlessly to the Keplerian/Voyager models', () => {
    const startJd = 2461041.5; // 2026-01-01
    const table = decodeHorizonsEphemerisBinary(
      encodeHorizonsEphemerisBinary(
        [
          {
            id: 'earth',
            startJd,
            stepDays: 1,
            centerCode: 10,
            samples: [
              { x: 0.5, y: 0.5, z: 0, vx: -0.01, vy: 0.01, vz: 0 },
              { x: 0.49, y: 0.51, z: 0, vx: -0.01, vy: 0.01, vz: 0 },
            ],
          },
        ],
        startJd,
        startJd + 1,
        1
      )
    );

    expect(isJdInHorizonsRange(null, startJd)).toBe(false);
    expect(isJdInHorizonsRange(table, startJd - 1)).toBe(false);
    expect(isJdInHorizonsRange(table, startJd + 0.5)).toBe(true);
    expect(isJdInHorizonsRange(table, startJd + 2)).toBe(false);
    expect(sampleHorizonsBodyState(table, 'earth', startJd - 5)).toBeNull();
    expect(sampleHorizonsBodyState(table, 'mars', startJd + 0.5)).toBeNull();

    const solar = STAR_SYSTEMS.find((s) => s.id === 'solar')!;
    const earth = solar.planets.find((p) => p.id === 'earth')!;

    // Compute baseline Keplerian state outside table range (2035-01-01)
    const outsideSimDays = jdToSimDays(dateToJd(new Date('2035-01-01T00:00:00Z')));
    setActiveHorizonsTable(null);
    const keplerOutside = computeKeplerianState(earth, outsideSimDays, solar.starMassSolar);
    const voyagerOutsideBaseline = computeVoyagerSnapshot(
      VOYAGER_MISSIONS[0],
      new Date('2035-01-01T00:00:00Z')
    );

    // Activate table: dates outside range must match Keplerian/Voyager fallback bit-for-bit
    setActiveHorizonsTable(table);
    expect(isSimDaysInHorizonsRange(table, outsideSimDays)).toBe(false);
    const withTableOutside = computeKeplerianState(earth, outsideSimDays, solar.starMassSolar);
    expect(withTableOutside.x).toBe(keplerOutside.x);
    expect(withTableOutside.y).toBe(keplerOutside.y);
    expect(withTableOutside.z).toBe(keplerOutside.z);

    const voyagerOutsideWithTable = computeVoyagerSnapshot(
      VOYAGER_MISSIONS[0],
      new Date('2035-01-01T00:00:00Z')
    );
    expect(voyagerOutsideWithTable.sunDistanceAU).toBe(voyagerOutsideBaseline.sunDistanceAU);

    // Exoplanet systems stay completely untouched
    const exoSys = STAR_SYSTEMS.find((s) => s.id !== 'solar')!;
    const exoPlanet = exoSys.planets[0];
    const inRangeSimDays = jdToSimDays(startJd + 0.5);
    const exoWithTable = computeKeplerianState(exoPlanet, inRangeSimDays, exoSys.starMassSolar);
    setActiveHorizonsTable(null);
    const exoWithoutTable = computeKeplerianState(exoPlanet, inRangeSimDays, exoSys.starMassSolar);
    expect(exoWithTable.x).toBe(exoWithoutTable.x);
    expect(exoWithTable.z).toBe(exoWithoutTable.z);
  });

  it('matches Earth heliocentric ecliptic longitude on 2027-01-01 within 1 degree of the orbit model', () => {
    expect(fs.existsSync(EPHEMERIS_BIN_PATH)).toBe(true);
    const raw = fs.readFileSync(EPHEMERIS_BIN_PATH);
    expect(raw.byteLength).toBeGreaterThan(100_000);
    expect(raw.byteLength).toBeLessThan(25 * 1024 * 1024);

    const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const table = decodeHorizonsEphemerisBinary(arrayBuffer);

    // Confirm all 17 expected bodies are present in the precomputed table
    for (const expectedId of [
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'pluto',
      'ceres',
      'vesta',
      'moon',
      'voyager-1',
      'voyager-2',
      'parker-solar-probe',
      'juno',
      'jwst',
    ]) {
      expect(table.bodies.has(expectedId)).toBe(true);
    }

    // Evaluate Earth on 2027-01-01 00:00 UTC/TDB
    const date2027 = new Date('2027-01-01T00:00:00Z');
    const jd2027 = dateToJd(date2027);
    const simDays2027 = jdToSimDays(jd2027);
    expect(simDaysToJd(simDays2027)).toBeCloseTo(jd2027, 8);

    const horizonsEarth = sampleHorizonsBodyState(table, 'earth', jd2027);
    expect(horizonsEarth).not.toBeNull();
    const horizonsLonDeg = (Math.atan2(horizonsEarth!.y, horizonsEarth!.x) * 180) / Math.PI;
    const horizonsDistAU = Math.hypot(horizonsEarth!.x, horizonsEarth!.y, horizonsEarth!.z);
    // Earth is near perihelion in early January (~0.983 AU)
    expect(horizonsDistAU).toBeGreaterThan(0.98);
    expect(horizonsDistAU).toBeLessThan(0.99);

    const solar = STAR_SYSTEMS.find((s) => s.id === 'solar')!;
    const earthBody = solar.planets.find((p) => p.id === 'earth')!;

    // Evaluate orbit model (with Horizons disabled) and verify coordinate frame alignment < 1°
    setActiveHorizonsTable(null);
    const keplerPhys = { x: 0, y: 0, z: 0 };
    evalPhysicalKeplerianPosAU(earthBody, simDays2027, keplerPhys);
    const keplerLonDeg = (Math.atan2(keplerPhys.z, keplerPhys.x) * 180) / Math.PI;
    expect(shortestAngleDiffDeg(horizonsLonDeg, keplerLonDeg)).toBeLessThan(1.0);

    const keplerScene = computeKeplerianState(earthBody, simDays2027, solar.starMassSolar);
    const keplerSceneLonDeg = (Math.atan2(keplerScene.z, keplerScene.x) * 180) / Math.PI;
    expect(shortestAngleDiffDeg(horizonsLonDeg, keplerSceneLonDeg)).toBeLessThan(1.0);

    // Activate Horizons table and confirm live evaluators pick up real Horizons state vectors
    setActiveHorizonsTable(table);
    const liveEarth = computeKeplerianState(earthBody, simDays2027, solar.starMassSolar);
    expect(liveEarth.distanceAU).toBeCloseTo(horizonsDistAU, 5);
    const liveEarthLonDeg = (Math.atan2(liveEarth.z, liveEarth.x) * 180) / Math.PI;
    expect(shortestAngleDiffDeg(horizonsLonDeg, liveEarthLonDeg)).toBeLessThan(0.01);

    // Confirm Moon, JWST, and Voyager 1 sample cleanly on 2027-01-01
    const moonState = sampleHorizonsBodyState(table, 'moon', jd2027);
    expect(moonState).not.toBeNull();
    const moonDistAU = Math.hypot(moonState!.x, moonState!.y, moonState!.z);
    expect(moonDistAU).toBeGreaterThan(0.0022);
    expect(moonDistAU).toBeLessThan(0.0029);

    const v1Snapshot = computeVoyagerSnapshot(VOYAGER_MISSIONS[0], date2027);
    expect(v1Snapshot.sunDistanceAU).toBeGreaterThan(170);
    expect(v1Snapshot.sunDistanceAU).toBeLessThan(176);

    // Monotonic AU-to-scene mapping sanity check for Parker Solar Probe
    expect(mapSolarAuToSceneRadius(0.05)).toBeLessThan(mapSolarAuToSceneRadius(0.39));
    expect(mapSolarAuToSceneRadius(0.39)).toBeLessThan(mapSolarAuToSceneRadius(1.0));
  });

  it('includes NASA/JPL-Caltech Solar System Dynamics, Horizons System in credits', () => {
    const entry = IMAGE_AND_DATA_CREDITS.find((c) =>
      c.credit.includes('NASA/JPL-Caltech Solar System Dynamics, Horizons System')
    );
    expect(entry).toBeDefined();
    expect(entry!.url).toBe('https://ssd.jpl.nasa.gov/horizons/');
  });
});
