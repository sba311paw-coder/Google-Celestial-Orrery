import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildStarAngularGrid,
  bvColorIndexToRgb,
  decodeHygStarBinary,
  encodeHygStarBinary,
  expandConstellationCode,
  filterBrightHygStars,
  findNearestStarByDir,
  formatStarDistanceLy,
  HYG_BRIGHT_MAG_LIMIT,
  HygStarNamesFile,
  HygStarRecord,
  magnitudeToBrightness,
  magnitudeToPointSize,
  resolveHygStarDetails,
  unpackHygStarMeta,
} from '../hygStars';
import { CONSTELLATION_CATALOG, resolveConstellationStarDir } from '../constellations';
import { IMAGE_AND_DATA_CREDITS } from '../imageAndDataCredits';
import {
  loadStarsModePreference,
  saveStarsModePreference,
  STARS_MODE_STORAGE_KEY,
} from '../../utils/uiPreferences';

function angleBetweenDeg(
  a: readonly [number, number, number],
  b: readonly [number, number, number]
): number {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return (Math.acos(dot) * 180) / Math.PI;
}

describe('HYG star catalogue binary codec & helpers', () => {
  it('round-trips star records through encodeHygStarBinary and decodeHygStarBinary', () => {
    const sample: HygStarRecord[] = [
      {
        dx: 1,
        dy: 0,
        dz: 0,
        distPc: 2.6371,
        mag: -1.46,
        ci: 0.009,
        hip: 32349,
        conCode: 'CMa',
        spect: 'A1V',
      },
      {
        dx: 0,
        dy: 1,
        dz: 0,
        distPc: 0, // unknown distance
        mag: 7.42,
        ci: null, // missing B-V
        hip: 0,
        conCode: 'Ori',
        spect: 'M2Ib',
      },
      {
        dx: -0.6,
        dy: -0.8,
        dz: 0,
        distPc: 132.45,
        mag: 1.98,
        ci: 0.636,
        hip: 11767,
        conCode: 'UMi',
        spect: 'F7Ib',
      },
    ];

    const buf = encodeHygStarBinary(sample, true);
    const decoded = decodeHygStarBinary(buf);

    expect(decoded.count).toBe(3);
    expect(decoded.isBrightSubset).toBe(true);

    // Record 0
    expect(decoded.directions[0]).toBeCloseTo(1, 5);
    expect(decoded.directions[1]).toBeCloseTo(0, 5);
    expect(decoded.directions[2]).toBeCloseTo(0, 5);
    expect(decoded.distPc[0]).toBeCloseTo(2.6371, 3);
    expect(decoded.mag[0]).toBeCloseTo(-1.46, 2);
    expect(decoded.ci[0]).toBeCloseTo(0.009, 3);
    const meta0 = unpackHygStarMeta(decoded.packedMeta[0]);
    expect(meta0.hip).toBe(32349);
    expect(meta0.conCode).toBe('CMa');
    expect(meta0.coarseSpectral).toBe('A1');

    // Record 1: unknown distance & missing B-V
    expect(decoded.distPc[1]).toBe(0);
    expect(Number.isNaN(decoded.ci[1])).toBe(true);
    expect(formatStarDistanceLy(decoded.distPc[1])).toBe('unknown');
    const meta1 = unpackHygStarMeta(decoded.packedMeta[1]);
    expect(meta1.hip).toBeNull();
    expect(meta1.conCode).toBe('Ori');
    expect(meta1.coarseSpectral).toBe('M2');

    // Record 2
    expect(decoded.directions[6]).toBeCloseTo(-0.6, 5);
    expect(decoded.directions[7]).toBeCloseTo(-0.8, 5);
    expect(decoded.distPc[2]).toBeCloseTo(132.45, 2);
    expect(decoded.mag[2]).toBeCloseTo(1.98, 2);
    expect(decoded.ci[2]).toBeCloseTo(0.636, 3);
  });

  it('maps apparent magnitude monotonically to point size and brightness', () => {
    const siriusSize = magnitudeToPointSize(-1.46);
    const polarisSize = magnitudeToPointSize(1.98);
    const limitSize = magnitudeToPointSize(6.5);
    const faintSize = magnitudeToPointSize(11.0);

    expect(siriusSize).toBeGreaterThan(polarisSize);
    expect(polarisSize).toBeGreaterThan(limitSize);
    expect(limitSize).toBeGreaterThan(faintSize);
    expect(faintSize).toBeGreaterThanOrEqual(1.0);

    expect(magnitudeToBrightness(-1.46)).toBe(1.0);
    expect(magnitudeToBrightness(2.5)).toBeGreaterThan(magnitudeToBrightness(6.5));
    expect(magnitudeToBrightness(6.5)).toBeGreaterThan(magnitudeToBrightness(11.0));
  });

  it('converts B-V colour indices to realistic blue-white vs orange-red RGB tints', () => {
    const hotBlue = bvColorIndexToRgb(-0.25);
    const white = bvColorIndexToRgb(0.0);
    const coolRed = bvColorIndexToRgb(1.85);
    const unknown = bvColorIndexToRgb(null);

    expect(hotBlue[2]).toBeGreaterThan(hotBlue[0]); // blue > red
    expect(coolRed[0]).toBeGreaterThan(coolRed[2] + 0.25); // red >> blue
    expect(white[0]).toBeGreaterThan(0.8);
    expect(white[1]).toBeGreaterThan(0.8);
    expect(white[2]).toBeGreaterThan(0.8);
    expect(unknown[0]).toBeGreaterThan(0.85);
  });

  it('filters bright naked-eye stars with mag <= 6.5', () => {
    const list = [
      { id: 1, mag: -1.46 },
      { id: 2, mag: 6.5 },
      { id: 3, mag: 6.51 },
      { id: 4, mag: 10.2 },
    ];
    const bright = filterBrightHygStars(list, HYG_BRIGHT_MAG_LIMIT);
    expect(bright.map((s) => s.id)).toEqual([1, 2]);
  });

  it('finds the nearest star using the fast angular spatial grid (including poles & antimeridian)', () => {
    const stars: HygStarRecord[] = [
      { dx: 1, dy: 0, dz: 0, distPc: 5, mag: 1.0, ci: 0.1 },
      { dx: -1, dy: 0, dz: 0.005, distPc: 10, mag: 2.0, ci: 0.5 }, // near -PI/+PI seam
      { dx: 0.01, dy: 0.9999, dz: 0, distPc: 100, mag: 2.0, ci: 0.6 }, // near north pole
      { dx: 0, dy: -1, dz: 0, distPc: 20, mag: 3.0, ci: 1.2 }, // south pole
    ];
    const catalog = decodeHygStarBinary(encodeHygStarBinary(stars, true));
    const grid = buildStarAngularGrid(catalog);

    // Query near antimeridian on the opposite side of the -PI/+PI wrap
    const seamHit = findNearestStarByDir(grid, catalog, -1, 0, -0.005, (2 * Math.PI) / 180);
    expect(seamHit?.index).toBe(1);

    // Query near north pole
    const poleHit = findNearestStarByDir(grid, catalog, -0.005, 0.9999, 0.005, (2 * Math.PI) / 180);
    expect(poleHit?.index).toBe(2);

    // Query in empty sky far from all 4 stars
    const miss = findNearestStarByDir(grid, catalog, 0, 0, 1, (2 * Math.PI) / 180);
    expect(miss).toBeNull();
  });

  it('expands IAU constellation abbreviations and formats distances cleanly', () => {
    expect(expandConstellationCode('CMa')).toBe('Canis Major');
    expect(expandConstellationCode('Ori')).toBe('Orion');
    expect(expandConstellationCode('UMi')).toBe('Ursa Minor');
    expect(formatStarDistanceLy(2.6371)).toBe('8.60 light-years');
    expect(formatStarDistanceLy(0)).toBe('unknown');
  });
});

describe('Generated HYG v4.4 static data files & constellation alignment', () => {
  const starsDir = path.resolve(process.cwd(), 'public', 'data', 'stars');
  const brightPath = path.join(starsDir, 'hyg-bright.bin');
  const fullPath = path.join(starsDir, 'hyg-full.bin');
  const namesPath = path.join(starsDir, 'hyg-names.json');
  const licensePath = path.join(starsDir, 'README-LICENSE.txt');

  it('ships valid hyg-bright.bin, hyg-full.bin, hyg-names.json, and CC BY-SA 4.0 licence file', () => {
    expect(fs.existsSync(brightPath)).toBe(true);
    expect(fs.existsSync(fullPath)).toBe(true);
    expect(fs.existsSync(namesPath)).toBe(true);
    expect(fs.existsSync(licensePath)).toBe(true);

    const brightCat = decodeHygStarBinary(fs.readFileSync(brightPath));
    const fullCat = decodeHygStarBinary(fs.readFileSync(fullPath));
    const namesFile = JSON.parse(fs.readFileSync(namesPath, 'utf8')) as HygStarNamesFile;
    const licenseText = fs.readFileSync(licensePath, 'utf8');

    expect(brightCat.isBrightSubset).toBe(true);
    expect(brightCat.count).toBeGreaterThan(8000);
    expect(brightCat.count).toBeLessThan(10000);
    for (let i = 0; i < brightCat.count; i += 1) {
      expect(brightCat.mag[i]).toBeLessThanOrEqual(HYG_BRIGHT_MAG_LIMIT + 0.005);
    }

    expect(fullCat.isBrightSubset).toBe(false);
    expect(fullCat.count).toBeGreaterThan(115000);
    // Sun must be skipped (brightest star in HYG is Sirius at mag -1.46)
    expect(fullCat.mag[0]).toBeGreaterThan(-2.0);
    expect(namesFile.stars['0']?.n).toBe('Sirius');

    expect(licenseText).toContain('David Nash');
    expect(licenseText).toContain('CC BY-SA 4.0');
  });

  it('aligns Sirius, Betelgeuse, and Polaris within 0.2 degrees of src/data/constellations.ts', () => {
    const brightCat = decodeHygStarBinary(fs.readFileSync(brightPath));
    const namesFile = JSON.parse(fs.readFileSync(namesPath, 'utf8')) as HygStarNamesFile;

    const findConstellationStar = (starName: string) => {
      for (const c of CONSTELLATION_CATALOG) {
        const star = c.stars.find((s) => s.name === starName);
        if (star) return resolveConstellationStarDir(star);
      }
      return null;
    };

    const findHygStarIndex = (properName: string): number => {
      for (const [key, entry] of Object.entries(namesFile.stars)) {
        if (entry.n === properName) return Number(key);
      }
      return -1;
    };

    for (const targetName of ['Sirius', 'Betelgeuse', 'Polaris'] as const) {
      const refDir = findConstellationStar(targetName);
      expect(refDir, `Constellation reference missing for ${targetName}`).not.toBeNull();

      const hygIdx = findHygStarIndex(targetName);
      expect(hygIdx, `HYG name entry missing for ${targetName}`).toBeGreaterThanOrEqual(0);
      expect(hygIdx).toBeLessThan(brightCat.count);

      const i3 = hygIdx * 3;
      const hygDir: [number, number, number] = [
        brightCat.directions[i3],
        brightCat.directions[i3 + 1],
        brightCat.directions[i3 + 2],
      ];
      const refTuple: [number, number, number] = [refDir!.x, refDir!.y, refDir!.z];

      const sepDeg = angleBetweenDeg(hygDir, refTuple);
      expect(sepDeg, `${targetName} angular separation was ${sepDeg.toFixed(4)}°`).toBeLessThan(0.2);

      // Also verify picking via spatial grid at that exact constellation direction finds the star
      const grid = buildStarAngularGrid(brightCat);
      const picked = findNearestStarByDir(
        grid,
        brightCat,
        refDir!.x,
        refDir!.y,
        refDir!.z,
        (0.5 * Math.PI) / 180
      );
      expect(picked?.index).toBe(hygIdx);

      const details = resolveHygStarDetails(brightCat, hygIdx, namesFile.stars);
      expect(details?.displayName).toBe(targetName);
      expect(details?.constellationName).toBeTruthy();
      expect(details?.distanceLabel).toContain('light-years');
    }
  });

  it('registers HYG Database v4.4 CC BY-SA 4.0 in IMAGE_AND_DATA_CREDITS and persists starsMode preference', () => {
    const hygCredit = IMAGE_AND_DATA_CREDITS.find((entry) => entry.id === 'hyg-star-database');
    expect(hygCredit).toBeDefined();
    expect(hygCredit?.credit).toContain('David Nash');
    expect(hygCredit?.license).toContain('CC BY-SA 4.0');

    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };
    expect(loadStarsModePreference(storage)).toBe('bright');
    saveStarsModePreference('all', storage);
    expect(mem.get(STARS_MODE_STORAGE_KEY)).toBe('all');
    expect(loadStarsModePreference(storage)).toBe('all');
    saveStarsModePreference('off', storage);
    expect(loadStarsModePreference(storage)).toBe('off');
  });
});
