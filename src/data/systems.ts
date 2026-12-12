import {
  getActiveHorizonsTable,
  HORIZONS_AU_TO_KM,
  HORIZONS_PLANET_IDS,
  HORIZONS_SECONDS_PER_DAY,
  HorizonsStateVector,
  sampleHorizonsBodyState,
  simDaysToJd,
} from './horizonsEphemeris';

export type PlanetTextureType =
  | 'sun'
  | 'red-dwarf'
  | 'orange-dwarf'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'lava'
  | 'temperate'
  | 'ice-world'
  | 'cobalt-giant'
  | 'super-earth';

export interface MoonSpec {
  id: string;
  name: string;
  radiusScene: number;
  orbitRadiusScene: number;
  orbitalPeriodDays: number;
  rotationPeriodHours?: number;
  color: string;
  inclinationDeg: number;
}

export interface RingSpec {
  innerScale: number;
  outerScale: number;
  palette: 'saturn' | 'uranus' | 'jupiter' | 'neptune' | 'dust';
  opacity: number;
}

export interface CelestialBodyData {
  id: string;
  name: string;
  designation: string;
  kind: 'star' | 'terrestrial' | 'gas-giant' | 'ice-giant' | 'super-earth' | 'hot-jupiter';
  textureType: PlanetTextureType;
  swatchColor: string;
  atmosphereColor?: string;
  atmosphereOpacity?: number;
  hasClouds?: boolean;
  cloudTint?: string;
  rings?: RingSpec;
  moons?: MoonSpec[];
  inHabitableZone?: boolean;

  // Visual 3D orrery parameters
  visualRadius: number;
  orbitRadiusScene: number;

  // Real physical & orbital parameters for telemetry & Keplerian solver
  semiMajorAxisAU: number;
  eccentricity: number;
  inclinationDeg: number;
  longitudeAscendingNodeDeg: number;
  argPeriapsisDeg: number;
  meanAnomalyEpochDeg: number;
  orbitalPeriodDays: number;
  axialTiltDeg: number;
  rotationPeriodHours: number;

  // Physical telemetry
  radiusKm: number;
  massEarth: number;
  meanTempK: number;
  gravityG: number;
  spectralOrClass: string;
  discoveryInfo: string;
  summary: string;
}

export interface StarSystemData {
  id: string;
  name: string;
  shortLabel: string;
  thumbnailUrl: string;
  distanceLightYears: number;
  constellation: string;
  starMassSolar: number;
  starLuminositySolar: number;
  starTempK: number;
  habitableZoneAU: [number, number];
  habitableZoneScene: [number, number];
  hasAsteroidBelt?: {
    innerScene: number;
    outerScene: number;
    count: number;
  };
  defaultCameraPos: [number, number, number];
  orreryOuterRadius: number;
  heliosphere: {
    terminationShockAU: number;
    heliopauseAU: number;
    terminationShockScene: number;
    heliopauseScene: number;
  };
  star: CelestialBodyData;
  planets: CelestialBodyData[];
}

export interface StellarColorProfile {
  spectralClass: 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';
  coreHex: string;
  midHex: string;
  edgeHex: string;
  coronaHex: string;
  pointLightHex: string;
  swatchHex: string;
  baseLightIntensity: number;
}

const STELLAR_TEMP_STOPS: Array<[number, [number, number, number]]> = [
  [2000, [255, 76, 36]],
  [2600, [255, 108, 56]],
  [3400, [255, 146, 84]],
  [3800, [255, 168, 108]],
  [4600, [255, 198, 142]],
  [5100, [255, 214, 164]],
  [5800, [255, 240, 206]],
  [6500, [255, 250, 244]],
  [8000, [224, 236, 255]],
  [11000, [182, 210, 255]],
  [20000, [148, 188, 255]],
  [35000, [128, 174, 255]],
];

function samplePlanckianRgb(tempK: number): [number, number, number] {
  const clamped = Math.max(2000, Math.min(35000, tempK));
  for (let i = 0; i < STELLAR_TEMP_STOPS.length - 1; i++) {
    const [t0, c0] = STELLAR_TEMP_STOPS[i];
    const [t1, c1] = STELLAR_TEMP_STOPS[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const f = (clamped - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return STELLAR_TEMP_STOPS[STELLAR_TEMP_STOPS.length - 1][1];
}

function rgbToHex(rgb: [number, number, number]): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function getSpectralClassFromTemp(
  tempK: number
): StellarColorProfile['spectralClass'] {
  if (tempK >= 30000) return 'O';
  if (tempK >= 10000) return 'B';
  if (tempK >= 7500) return 'A';
  if (tempK >= 6000) return 'F';
  if (tempK >= 5200) return 'G';
  if (tempK >= 3700) return 'K';
  return 'M';
}

/**
 * Maps a star's effective temperature (Kelvin) and spectral class to physically
 * grounded photosphere, limb-darkening, corona, and point-light colors.
 */
export function getStarColorFromTemperature(tempK: number): StellarColorProfile {
  const midRgb = samplePlanckianRgb(tempK);
  const coreBase = samplePlanckianRgb(tempK * 1.22);
  const coreRgb = mixRgb(coreBase, [255, 255, 255], 0.28);

  const limbBase = samplePlanckianRgb(Math.max(2000, tempK * 0.68));
  const limbScale = tempK < 3200 ? 0.48 : tempK < 5200 ? 0.54 : 0.6;
  const edgeRgb: [number, number, number] = [
    Math.round(limbBase[0] * limbScale),
    Math.round(limbBase[1] * limbScale),
    Math.round(limbBase[2] * limbScale),
  ];

  const coronaRgb = mixRgb(midRgb, coreRgb, 0.24);
  const pointLightRgb = mixRgb(midRgb, [255, 255, 255], 0.58);
  const baseLightIntensity =
    tempK < 3200 ? 3.2 : tempK < 4600 ? 3.45 : tempK < 5500 ? 3.65 : 3.85;

  return {
    spectralClass: getSpectralClassFromTemp(tempK),
    coreHex: rgbToHex(coreRgb),
    midHex: rgbToHex(midRgb),
    edgeHex: rgbToHex(edgeRgb),
    coronaHex: rgbToHex(coronaRgb),
    pointLightHex: rgbToHex(pointLightRgb),
    swatchHex: rgbToHex(midRgb),
    baseLightIntensity,
  };
}

export const STAR_SYSTEMS: StarSystemData[] = [
  {
    id: 'solar',
    name: 'Solar System',
    shortLabel: 'Sol System',
    thumbnailUrl: '/assets/aistudio/celestial-orrery-solar-2026-12-13_843d5268.png',
    distanceLightYears: 0.0000158,
    constellation: 'Local Interstellar Cloud',
    starMassSolar: 1.0,
    starLuminositySolar: 1.0,
    starTempK: 5772,
    habitableZoneAU: [0.95, 1.37],
    habitableZoneScene: [17.2, 22.8],
    hasAsteroidBelt: {
      innerScene: 26.8,
      outerScene: 32.5,
      count: 550,
    },
    defaultCameraPos: [0, 38, 72],
    orreryOuterRadius: 68,
    heliosphere: {
      terminationShockAU: 90,
      heliopauseAU: 122,
      terminationShockScene: 72,
      heliopauseScene: 80,
    },
    star: {
      id: 'sol',
      name: 'Sol (Sun)',
      designation: 'G2V Main-Sequence Star',
      kind: 'star',
      textureType: 'sun',
      swatchColor: getStarColorFromTemperature(5772).swatchHex,
      visualRadius: 4.8,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 7.25,
      rotationPeriodHours: 609.12,
      radiusKm: 696340,
      massEarth: 332946,
      meanTempK: 5772,
      gravityG: 27.94,
      spectralOrClass: 'G2V Yellow Dwarf',
      discoveryInfo: 'Home Star · 4.603 Gyr',
      summary: 'A G-type main-sequence star containing 99.86% of the Solar System mass, fusing ~600 million metric tons of hydrogen every second.',
    },
    planets: [
      {
        id: 'mercury',
        name: 'Mercury',
        designation: 'Sol I',
        kind: 'terrestrial',
        textureType: 'mercury',
        swatchColor: '#94a3b8',
        visualRadius: 0.62,
        orbitRadiusScene: 9.2,
        semiMajorAxisAU: 0.3871,
        eccentricity: 0.2056,
        inclinationDeg: 7.0,
        longitudeAscendingNodeDeg: 48.3,
        argPeriapsisDeg: 29.1,
        meanAnomalyEpochDeg: 174.8,
        orbitalPeriodDays: 87.97,
        axialTiltDeg: 0.034,
        rotationPeriodHours: 1407.6,
        radiusKm: 2439.7,
        massEarth: 0.0553,
        meanTempK: 440,
        gravityG: 0.38,
        spectralOrClass: 'Silicate Terrestrial',
        discoveryInfo: 'Classical Planet · 0 Moons · 0 Rings',
        summary: 'Innermost heavily cratered silicate world locked in a 3:2 spin-orbit resonance, marked by tectonic scarps (wrinkle ridges), vast volcanic plains, and an ultra-thin exosphere.',
      },
      {
        id: 'venus',
        name: 'Venus',
        designation: 'Sol II',
        kind: 'terrestrial',
        textureType: 'venus',
        swatchColor: '#eab308',
        atmosphereColor: '#fde68a',
        atmosphereOpacity: 0.38,
        hasClouds: true,
        cloudTint: '#fef3c7',
        visualRadius: 1.05,
        orbitRadiusScene: 13.5,
        semiMajorAxisAU: 0.7233,
        eccentricity: 0.0067,
        inclinationDeg: 3.39,
        longitudeAscendingNodeDeg: 76.7,
        argPeriapsisDeg: 54.9,
        meanAnomalyEpochDeg: 50.1,
        orbitalPeriodDays: 224.7,
        axialTiltDeg: 177.36,
        rotationPeriodHours: -5832.5,
        radiusKm: 6051.8,
        massEarth: 0.815,
        meanTempK: 737,
        gravityG: 0.904,
        spectralOrClass: 'Super-Greenhouse Terrestrial',
        discoveryInfo: 'Classical Planet · Retrograde Spin',
        summary: 'Shrouded by sulfuric acid cloud decks and a 92-bar CO2 atmosphere, Venus rotates slowly backward on a nearly circular orbit.',
      },
      {
        id: 'earth',
        name: 'Earth',
        designation: 'Sol III',
        kind: 'terrestrial',
        textureType: 'earth',
        swatchColor: '#38bdf8',
        atmosphereColor: '#38bdf8',
        atmosphereOpacity: 0.42,
        hasClouds: true,
        cloudTint: '#ffffff',
        inHabitableZone: true,
        moons: [
          {
            id: 'moon',
            name: 'Luna',
            radiusScene: 0.28,
            orbitRadiusScene: 2.35,
            orbitalPeriodDays: 27.32,
            rotationPeriodHours: 655.72,
            color: '#cbd5e1',
            inclinationDeg: 5.14,
          },
        ],
        visualRadius: 1.15,
        orbitRadiusScene: 18.8,
        semiMajorAxisAU: 1.0,
        eccentricity: 0.0167,
        inclinationDeg: 0.0,
        longitudeAscendingNodeDeg: -11.2,
        argPeriapsisDeg: 114.2,
        meanAnomalyEpochDeg: 357.529,
        orbitalPeriodDays: 365.25636,
        axialTiltDeg: 23.44,
        rotationPeriodHours: 23.93,
        radiusKm: 6371.0,
        massEarth: 1.0,
        meanTempK: 288,
        gravityG: 1.0,
        spectralOrClass: 'Oceanic Terrestrial',
        discoveryInfo: 'Reference World · 1.000 AU',
        summary: 'Liquid-water ocean world sheltered by a dipolar magnetosphere and nitrogen-oxygen atmosphere within the Solar habitable zone.',
      },
      {
        id: 'mars',
        name: 'Mars',
        designation: 'Sol IV',
        kind: 'terrestrial',
        textureType: 'mars',
        swatchColor: '#ef4444',
        atmosphereColor: '#fb923c',
        atmosphereOpacity: 0.2,
        moons: [
          {
            id: 'phobos',
            name: 'Phobos',
            radiusScene: 0.11,
            orbitRadiusScene: 1.35,
            orbitalPeriodDays: 0.32,
            rotationPeriodHours: 7.66,
            color: '#a8a29e',
            inclinationDeg: 1.1,
          },
          {
            id: 'deimos',
            name: 'Deimos',
            radiusScene: 0.08,
            orbitRadiusScene: 1.75,
            orbitalPeriodDays: 1.26,
            rotationPeriodHours: 30.31,
            color: '#d6d3d1',
            inclinationDeg: 1.8,
          },
        ],
        visualRadius: 0.78,
        orbitRadiusScene: 24.0,
        semiMajorAxisAU: 1.5237,
        eccentricity: 0.0934,
        inclinationDeg: 1.85,
        longitudeAscendingNodeDeg: 49.6,
        argPeriapsisDeg: 286.5,
        meanAnomalyEpochDeg: 19.4,
        orbitalPeriodDays: 686.98,
        axialTiltDeg: 25.19,
        rotationPeriodHours: 24.62,
        radiusKm: 3389.5,
        massEarth: 0.107,
        meanTempK: 210,
        gravityG: 0.379,
        spectralOrClass: 'Ferric-Oxide Terrestrial',
        discoveryInfo: 'Classical Planet · 2 Moons · Polar Ice Caps',
        summary: 'Cold desert world hosting Olympus Mons, Valles Marineris, basaltic plains, and seasonal CO2/water ice caps orbited by Phobos and Deimos.',
      },
      {
        id: 'jupiter',
        name: 'Jupiter',
        designation: 'Sol V',
        kind: 'gas-giant',
        textureType: 'jupiter',
        swatchColor: '#fdba74',
        atmosphereColor: '#fed7aa',
        atmosphereOpacity: 0.22,
        hasClouds: true,
        cloudTint: '#ffedd5',
        rings: {
          innerScale: 1.28,
          outerScale: 1.76,
          palette: 'jupiter',
          opacity: 0.28,
        },
        moons: [
          {
            id: 'io',
            name: 'Io',
            radiusScene: 0.19,
            orbitRadiusScene: 3.4,
            orbitalPeriodDays: 1.77,
            rotationPeriodHours: 42.46,
            color: '#facc15',
            inclinationDeg: 0.05,
          },
          {
            id: 'europa',
            name: 'Europa',
            radiusScene: 0.17,
            orbitRadiusScene: 4.1,
            orbitalPeriodDays: 3.55,
            rotationPeriodHours: 85.23,
            color: '#e2e8f0',
            inclinationDeg: 0.47,
          },
          {
            id: 'ganymede',
            name: 'Ganymede',
            radiusScene: 0.24,
            orbitRadiusScene: 4.9,
            orbitalPeriodDays: 7.15,
            rotationPeriodHours: 171.71,
            color: '#94a3b8',
            inclinationDeg: 0.2,
          },
          {
            id: 'callisto',
            name: 'Callisto',
            radiusScene: 0.22,
            orbitRadiusScene: 5.75,
            orbitalPeriodDays: 16.69,
            rotationPeriodHours: 400.54,
            color: '#78716c',
            inclinationDeg: 0.19,
          },
        ],
        visualRadius: 2.45,
        orbitRadiusScene: 36.2,
        semiMajorAxisAU: 5.2044,
        eccentricity: 0.0489,
        inclinationDeg: 1.304,
        longitudeAscendingNodeDeg: 100.5,
        argPeriapsisDeg: 273.9,
        meanAnomalyEpochDeg: 20.0,
        orbitalPeriodDays: 4332.59,
        axialTiltDeg: 3.13,
        rotationPeriodHours: 9.93,
        radiusKm: 69911,
        massEarth: 317.8,
        meanTempK: 165,
        gravityG: 2.528,
        spectralOrClass: 'Hydrogen-Helium Gas Giant',
        discoveryInfo: 'Classical Planet · 95 Known Moons',
        summary: 'Dominant gas giant sculpting the Solar System dynamics, featuring banded ammonia cloud belts and the anticyclonic Great Red Spot.',
      },
      {
        id: 'saturn',
        name: 'Saturn',
        designation: 'Sol VI',
        kind: 'gas-giant',
        textureType: 'saturn',
        swatchColor: '#fde047',
        atmosphereColor: '#fef08a',
        atmosphereOpacity: 0.18,
        rings: {
          innerScale: 1.35,
          outerScale: 2.48,
          palette: 'saturn',
          opacity: 0.92,
        },
        moons: [
          {
            id: 'enceladus',
            name: 'Enceladus',
            radiusScene: 0.12,
            orbitRadiusScene: 3.15,
            orbitalPeriodDays: 1.37,
            rotationPeriodHours: 32.89,
            color: '#f8fafc',
            inclinationDeg: 0.02,
          },
          {
            id: 'titan',
            name: 'Titan',
            radiusScene: 0.24,
            orbitRadiusScene: 5.4,
            orbitalPeriodDays: 15.95,
            rotationPeriodHours: 382.68,
            color: '#f59e0b',
            inclinationDeg: 0.35,
          },
        ],
        visualRadius: 2.05,
        orbitRadiusScene: 46.5,
        semiMajorAxisAU: 9.5826,
        eccentricity: 0.0565,
        inclinationDeg: 2.485,
        longitudeAscendingNodeDeg: 113.7,
        argPeriapsisDeg: 339.4,
        meanAnomalyEpochDeg: 317.0,
        orbitalPeriodDays: 10759.22,
        axialTiltDeg: 26.73,
        rotationPeriodHours: 10.66,
        radiusKm: 58232,
        massEarth: 95.16,
        meanTempK: 134,
        gravityG: 1.065,
        spectralOrClass: 'Ringed Gas Giant',
        discoveryInfo: 'Classical Planet · 146+ Moons · Ice Ring System',
        summary: 'Low-density gas giant crowned by a persistent north polar hexagonal jet stream and encircled by a vast water-ice ring system divided by the Cassini Division.',
      },
      {
        id: 'uranus',
        name: 'Uranus',
        designation: 'Sol VII',
        kind: 'ice-giant',
        textureType: 'uranus',
        swatchColor: '#67e8f9',
        atmosphereColor: '#a5f3fc',
        atmosphereOpacity: 0.25,
        rings: {
          innerScale: 1.45,
          outerScale: 1.85,
          palette: 'uranus',
          opacity: 0.45,
        },
        moons: [
          {
            id: 'titania',
            name: 'Titania',
            radiusScene: 0.14,
            orbitRadiusScene: 2.95,
            orbitalPeriodDays: 8.71,
            rotationPeriodHours: 208.94,
            color: '#cbd5e1',
            inclinationDeg: 0.34,
          },
        ],
        visualRadius: 1.45,
        orbitRadiusScene: 55.5,
        semiMajorAxisAU: 19.2184,
        eccentricity: 0.0472,
        inclinationDeg: 0.773,
        longitudeAscendingNodeDeg: 74.0,
        argPeriapsisDeg: 96.9,
        meanAnomalyEpochDeg: 142.2,
        orbitalPeriodDays: 30688.5,
        axialTiltDeg: 97.77,
        rotationPeriodHours: -17.24,
        radiusKm: 25362,
        massEarth: 14.54,
        meanTempK: 76,
        gravityG: 0.886,
        spectralOrClass: 'Methane-Water Ice Giant',
        discoveryInfo: 'Herschel · 1781 · 28 Moons · 13 Dark Rings',
        summary: 'Tilted nearly sideways at 97.77 degrees with 13 dark narrow rings, driving extreme 42-year polar seasons across its cyan methane-tinted upper atmosphere.',
      },
      {
        id: 'neptune',
        name: 'Neptune',
        designation: 'Sol VIII',
        kind: 'ice-giant',
        textureType: 'neptune',
        swatchColor: '#3b82f6',
        atmosphereColor: '#60a5fa',
        atmosphereOpacity: 0.34,
        hasClouds: true,
        cloudTint: '#dbeafe',
        rings: {
          innerScale: 1.42,
          outerScale: 2.02,
          palette: 'neptune',
          opacity: 0.34,
        },
        moons: [
          {
            id: 'triton',
            name: 'Triton',
            radiusScene: 0.18,
            orbitRadiusScene: 2.8,
            orbitalPeriodDays: -5.88,
            rotationPeriodHours: -141.04,
            color: '#cbd5e1',
            inclinationDeg: 23.0,
          },
        ],
        visualRadius: 1.4,
        orbitRadiusScene: 63.5,
        semiMajorAxisAU: 30.11,
        eccentricity: 0.0086,
        inclinationDeg: 1.77,
        longitudeAscendingNodeDeg: 131.8,
        argPeriapsisDeg: 273.2,
        meanAnomalyEpochDeg: 256.2,
        orbitalPeriodDays: 60195,
        axialTiltDeg: 28.32,
        rotationPeriodHours: 16.11,
        radiusKm: 24622,
        massEarth: 17.15,
        meanTempK: 72,
        gravityG: 1.137,
        spectralOrClass: 'Supersonic Ice Giant',
        discoveryInfo: 'Le Verrier / Galle · 1846 · 16 Moons · 5 Rings',
        summary: 'Outermost major planet swept by 2,000+ km/h supersonic winds, bright methane cirrus streaks, and captured retrograde Kuiper Belt moon Triton.',
      },
    ],
  },
  {
    id: 'trappist1',
    name: 'TRAPPIST-1',
    shortLabel: 'TRAPPIST-1',
    thumbnailUrl: '/assets/aistudio/celestial-orrery-trappist1-2000-02-09_fe996dad.png',
    distanceLightYears: 40.66,
    constellation: 'Aquarius',
    starMassSolar: 0.0898,
    starLuminositySolar: 0.000553,
    starTempK: 2566,
    habitableZoneAU: [0.024, 0.049],
    habitableZoneScene: [19.2, 32.5],
    defaultCameraPos: [0, 28, 52],
    orreryOuterRadius: 46,
    heliosphere: {
      terminationShockAU: 14,
      heliopauseAU: 19,
      terminationShockScene: 52,
      heliopauseScene: 62,
    },
    star: {
      id: 'trappist-star',
      name: 'TRAPPIST-1 A',
      designation: 'M8V Ultra-Cool Red Dwarf',
      kind: 'star',
      textureType: 'red-dwarf',
      swatchColor: getStarColorFromTemperature(2566).swatchHex,
      visualRadius: 3.6,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 0.2,
      rotationPeriodHours: 79.2,
      radiusKm: 82970,
      massEarth: 29900,
      meanTempK: 2566,
      gravityG: 43.0,
      spectralOrClass: 'M8V Ultra-Cool Dwarf',
      discoveryInfo: 'Gillon et al. · 40.66 ly · Aquarius',
      summary: 'A Jupiter-sized ultra-cool red dwarf hosting the richest known resonant chain of seven temperate Earth-sized rocky worlds.',
    },
    planets: [
      {
        id: 'trappist-b',
        name: 'TRAPPIST-1 b',
        designation: '2MASS J23062928-0502285 b',
        kind: 'terrestrial',
        textureType: 'lava',
        swatchColor: '#fb7185',
        atmosphereColor: '#fca5a5',
        atmosphereOpacity: 0.14,
        visualRadius: 1.08,
        orbitRadiusScene: 8.6,
        semiMajorAxisAU: 0.01154,
        eccentricity: 0.0062,
        inclinationDeg: 0.35,
        longitudeAscendingNodeDeg: 12,
        argPeriapsisDeg: 40,
        meanAnomalyEpochDeg: 15,
        orbitalPeriodDays: 1.511,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 36.26,
        radiusKm: 7110,
        massEarth: 1.374,
        meanTempK: 400,
        gravityG: 1.1,
        spectralOrClass: 'Tidally Locked Rocky',
        discoveryInfo: 'Transit · 2016 · 8:5 Resonance',
        summary: 'Innermost rocky exoplanet receiving 4.2x Earth irradiance; JWST thermal emission reveals an airless dark basaltic surface.',
      },
      {
        id: 'trappist-c',
        name: 'TRAPPIST-1 c',
        designation: 'TRAPPIST-1 c',
        kind: 'terrestrial',
        textureType: 'mercury',
        swatchColor: '#fb923c',
        visualRadius: 1.05,
        orbitRadiusScene: 12.2,
        semiMajorAxisAU: 0.0158,
        eccentricity: 0.0065,
        inclinationDeg: 0.22,
        longitudeAscendingNodeDeg: 48,
        argPeriapsisDeg: 95,
        meanAnomalyEpochDeg: 112,
        orbitalPeriodDays: 2.422,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 58.13,
        radiusKm: 6990,
        massEarth: 1.308,
        meanTempK: 342,
        gravityG: 1.09,
        spectralOrClass: 'Bare-Rock Terrestrial',
        discoveryInfo: 'Transit · 2016 · 5:3 Resonance',
        summary: 'Venus-sized rocky world at 0.0158 AU showing minimal thick CO2 atmosphere in JWST MIRI secondary eclipse observations.',
      },
      {
        id: 'trappist-d',
        name: 'TRAPPIST-1 d',
        designation: 'TRAPPIST-1 d',
        kind: 'terrestrial',
        textureType: 'mars',
        swatchColor: '#fbbf24',
        atmosphereColor: '#fde68a',
        atmosphereOpacity: 0.2,
        visualRadius: 0.82,
        orbitRadiusScene: 16.0,
        semiMajorAxisAU: 0.02227,
        eccentricity: 0.0084,
        inclinationDeg: 0.11,
        longitudeAscendingNodeDeg: 88,
        argPeriapsisDeg: 160,
        meanAnomalyEpochDeg: 205,
        orbitalPeriodDays: 4.049,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 97.18,
        radiusKm: 5020,
        massEarth: 0.388,
        meanTempK: 288,
        gravityG: 0.62,
        spectralOrClass: 'Sub-Earth Rocky',
        discoveryInfo: 'Transit · 2016 · Inner HZ Edge',
        summary: 'Mars-to-Earth transitional rocky world straddling the inner edge of TRAPPIST-1’s conservative habitable zone.',
      },
      {
        id: 'trappist-e',
        name: 'TRAPPIST-1 e',
        designation: 'TRAPPIST-1 e',
        kind: 'terrestrial',
        textureType: 'temperate',
        swatchColor: '#34d399',
        atmosphereColor: '#38bdf8',
        atmosphereOpacity: 0.42,
        hasClouds: true,
        cloudTint: '#e0f2fe',
        inHabitableZone: true,
        visualRadius: 0.96,
        orbitRadiusScene: 20.6,
        semiMajorAxisAU: 0.02925,
        eccentricity: 0.0051,
        inclinationDeg: 0.21,
        longitudeAscendingNodeDeg: 132,
        argPeriapsisDeg: 210,
        meanAnomalyEpochDeg: 295,
        orbitalPeriodDays: 6.101,
        axialTiltDeg: 0.0,
        rotationPeriodHours: 146.4,
        radiusKm: 5860,
        massEarth: 0.692,
        meanTempK: 251,
        gravityG: 0.82,
        spectralOrClass: 'Temperate Habitable-Zone',
        discoveryInfo: 'Transit · 2017 · Prime Ocean Candidate',
        summary: 'Earth-density iron-core world in the heart of the habitable zone, considered the highest-priority target for liquid surface oceans.',
      },
      {
        id: 'trappist-f',
        name: 'TRAPPIST-1 f',
        designation: 'TRAPPIST-1 f',
        kind: 'terrestrial',
        textureType: 'earth',
        swatchColor: '#22d3ee',
        atmosphereColor: '#67e8f9',
        atmosphereOpacity: 0.36,
        hasClouds: true,
        cloudTint: '#f0f9ff',
        inHabitableZone: true,
        visualRadius: 1.04,
        orbitRadiusScene: 25.8,
        semiMajorAxisAU: 0.03849,
        eccentricity: 0.0101,
        inclinationDeg: 0.26,
        longitudeAscendingNodeDeg: 195,
        argPeriapsisDeg: 35,
        meanAnomalyEpochDeg: 45,
        orbitalPeriodDays: 9.207,
        axialTiltDeg: 0.0,
        rotationPeriodHours: 221.0,
        radiusKm: 6660,
        massEarth: 1.039,
        meanTempK: 219,
        gravityG: 0.95,
        spectralOrClass: 'Volatile-Rich Habitable',
        discoveryInfo: 'Transit · 2017 · 3:2 Outer Chain',
        summary: 'Earth-sized volatile-rich planet likely retaining substantial water/ice inventories capable of sustaining global oceans under CO2 greenhouse warming.',
      },
      {
        id: 'trappist-g',
        name: 'TRAPPIST-1 g',
        designation: 'TRAPPIST-1 g',
        kind: 'super-earth',
        textureType: 'ice-world',
        swatchColor: '#60a5fa',
        atmosphereColor: '#93c5fd',
        atmosphereOpacity: 0.3,
        inHabitableZone: true,
        visualRadius: 1.13,
        orbitRadiusScene: 31.2,
        semiMajorAxisAU: 0.04683,
        eccentricity: 0.0021,
        inclinationDeg: 0.25,
        longitudeAscendingNodeDeg: 250,
        argPeriapsisDeg: 118,
        meanAnomalyEpochDeg: 148,
        orbitalPeriodDays: 12.352,
        axialTiltDeg: 0.0,
        rotationPeriodHours: 296.4,
        radiusKm: 7190,
        massEarth: 1.321,
        meanTempK: 199,
        gravityG: 1.03,
        spectralOrClass: 'Outer Habitable Super-Earth',
        discoveryInfo: 'Transit · 2017 · 4:3 Resonance',
        summary: 'Largest world in the TRAPPIST-1 system, orbiting near the outer frost boundary of the habitable zone with deep ocean potential.',
      },
      {
        id: 'trappist-h',
        name: 'TRAPPIST-1 h',
        designation: 'TRAPPIST-1 h',
        kind: 'terrestrial',
        textureType: 'ice-world',
        swatchColor: '#a5b4fc',
        visualRadius: 0.78,
        orbitRadiusScene: 38.0,
        semiMajorAxisAU: 0.06189,
        eccentricity: 0.0057,
        inclinationDeg: 0.2,
        longitudeAscendingNodeDeg: 310,
        argPeriapsisDeg: 245,
        meanAnomalyEpochDeg: 262,
        orbitalPeriodDays: 18.77,
        axialTiltDeg: 0.0,
        rotationPeriodHours: 450.5,
        radiusKm: 4930,
        massEarth: 0.326,
        meanTempK: 173,
        gravityG: 0.55,
        spectralOrClass: 'Cryogenic Ice World',
        discoveryInfo: 'Transit · 2017 · Resonance Predicted',
        summary: 'Cold outer snowball planet whose 18.77-day orbital period was predicted mathematically from Laplace resonances before confirmation.',
      },
    ],
  },
  {
    id: 'kepler186',
    name: 'Kepler-186',
    shortLabel: 'Kepler-186',
    thumbnailUrl: '/src/assets/images/kepler186_thumb_1795994779503.jpg',
    distanceLightYears: 579,
    constellation: 'Cygnus',
    starMassSolar: 0.544,
    starLuminositySolar: 0.055,
    starTempK: 3755,
    habitableZoneAU: [0.23, 0.46],
    habitableZoneScene: [24.0, 36.5],
    defaultCameraPos: [0, 30, 56],
    orreryOuterRadius: 44,
    heliosphere: {
      terminationShockAU: 28,
      heliopauseAU: 38,
      terminationShockScene: 50,
      heliopauseScene: 60,
    },
    star: {
      id: 'kepler186-star',
      name: 'Kepler-186',
      designation: 'M1V Red Dwarf Star',
      kind: 'star',
      textureType: 'orange-dwarf',
      swatchColor: getStarColorFromTemperature(3755).swatchHex,
      visualRadius: 4.1,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 1.5,
      rotationPeriodHours: 808.8,
      radiusKm: 364000,
      massEarth: 181100,
      meanTempK: 3755,
      gravityG: 37.8,
      spectralOrClass: 'M1V Main-Sequence Dwarf',
      discoveryInfo: 'Kepler Mission · 579 ly · Cygnus',
      summary: 'An M1 red dwarf half the mass of the Sun, famous for hosting the first validated Earth-size exoplanet inside a star’s habitable zone.',
    },
    planets: [
      {
        id: 'kepler186-b',
        name: 'Kepler-186 b',
        designation: 'Kepler-186 b',
        kind: 'terrestrial',
        textureType: 'lava',
        swatchColor: '#f87171',
        visualRadius: 0.98,
        orbitRadiusScene: 9.2,
        semiMajorAxisAU: 0.0432,
        eccentricity: 0.04,
        inclinationDeg: 1.4,
        longitudeAscendingNodeDeg: 22,
        argPeriapsisDeg: 45,
        meanAnomalyEpochDeg: 35,
        orbitalPeriodDays: 3.887,
        axialTiltDeg: 0.2,
        rotationPeriodHours: 93.3,
        radiusKm: 6820,
        massEarth: 1.24,
        meanTempK: 579,
        gravityG: 1.08,
        spectralOrClass: 'Hot Rocky Terrestrial',
        discoveryInfo: 'Transit · 2014 · 3.9d Period',
        summary: 'Scorched innermost rocky planet orbiting every 3.89 days at 0.043 AU.',
      },
      {
        id: 'kepler186-c',
        name: 'Kepler-186 c',
        designation: 'Kepler-186 c',
        kind: 'terrestrial',
        textureType: 'venus',
        swatchColor: '#fbbf24',
        atmosphereColor: '#fde047',
        atmosphereOpacity: 0.25,
        visualRadius: 1.12,
        orbitRadiusScene: 13.5,
        semiMajorAxisAU: 0.0574,
        eccentricity: 0.03,
        inclinationDeg: 1.1,
        longitudeAscendingNodeDeg: 75,
        argPeriapsisDeg: 110,
        meanAnomalyEpochDeg: 120,
        orbitalPeriodDays: 7.267,
        axialTiltDeg: 0.3,
        rotationPeriodHours: 174.4,
        radiusKm: 7960,
        massEarth: 2.1,
        meanTempK: 470,
        gravityG: 1.35,
        spectralOrClass: 'Super-Venus Terrestrial',
        discoveryInfo: 'Transit · 2014 · 7.3d Period',
        summary: 'Hot terrestrial world 25% wider than Earth experiencing intense stellar irradiation.',
      },
      {
        id: 'kepler186-d',
        name: 'Kepler-186 d',
        designation: 'Kepler-186 d',
        kind: 'super-earth',
        textureType: 'super-earth',
        swatchColor: '#f59e0b',
        atmosphereColor: '#fdba74',
        atmosphereOpacity: 0.3,
        visualRadius: 1.28,
        orbitRadiusScene: 18.2,
        semiMajorAxisAU: 0.0861,
        eccentricity: 0.02,
        inclinationDeg: 0.8,
        longitudeAscendingNodeDeg: 140,
        argPeriapsisDeg: 180,
        meanAnomalyEpochDeg: 215,
        orbitalPeriodDays: 13.343,
        axialTiltDeg: 0.5,
        rotationPeriodHours: 320.2,
        radiusKm: 8920,
        massEarth: 2.54,
        meanTempK: 384,
        gravityG: 1.3,
        spectralOrClass: 'Inner Super-Earth',
        discoveryInfo: 'Transit · 2014 · 13.3d Period',
        summary: 'Largest inner planet in the Kepler-186 system, likely bridging rocky super-Earths and volatile-envelope sub-Neptunes.',
      },
      {
        id: 'kepler186-e',
        name: 'Kepler-186 e',
        designation: 'Kepler-186 e',
        kind: 'terrestrial',
        textureType: 'mars',
        swatchColor: '#fb7185',
        visualRadius: 1.15,
        orbitRadiusScene: 23.0,
        semiMajorAxisAU: 0.1216,
        eccentricity: 0.03,
        inclinationDeg: 0.6,
        longitudeAscendingNodeDeg: 210,
        argPeriapsisDeg: 260,
        meanAnomalyEpochDeg: 310,
        orbitalPeriodDays: 22.408,
        axialTiltDeg: 1.2,
        rotationPeriodHours: 537.8,
        radiusKm: 8090,
        massEarth: 2.15,
        meanTempK: 323,
        gravityG: 1.33,
        spectralOrClass: 'Warm Terrestrial',
        discoveryInfo: 'Transit · 2014 · 22.4d Period',
        summary: 'Warm rocky world orbiting just interior to the system habitable zone boundary.',
      },
      {
        id: 'kepler186-f',
        name: 'Kepler-186 f',
        designation: 'Kepler-186 f',
        kind: 'terrestrial',
        textureType: 'temperate',
        swatchColor: '#22d3ee',
        atmosphereColor: '#38bdf8',
        atmosphereOpacity: 0.4,
        hasClouds: true,
        cloudTint: '#e0f2fe',
        inHabitableZone: true,
        visualRadius: 1.12,
        orbitRadiusScene: 32.8,
        semiMajorAxisAU: 0.432,
        eccentricity: 0.04,
        inclinationDeg: 0.4,
        longitudeAscendingNodeDeg: 295,
        argPeriapsisDeg: 40,
        meanAnomalyEpochDeg: 85,
        orbitalPeriodDays: 129.944,
        axialTiltDeg: 3.5,
        rotationPeriodHours: 48.0,
        radiusKm: 7450,
        massEarth: 1.44,
        meanTempK: 188,
        gravityG: 1.17,
        spectralOrClass: 'Habitable-Zone Earth Analog',
        discoveryInfo: 'Quintana et al. · 2014 · Historic First',
        summary: 'The first validated Earth-sized planet discovered in another star’s habitable zone, receiving roughly one-third of Earth’s solar flux.',
      },
    ],
  },
  {
    id: 'cancri55',
    name: '55 Cancri',
    shortLabel: '55 Cancri',
    thumbnailUrl: '/src/assets/images/cancri55_thumb_1795994780059.jpg',
    distanceLightYears: 41.06,
    constellation: 'Cancer',
    starMassSolar: 0.905,
    starLuminositySolar: 0.582,
    starTempK: 5172,
    habitableZoneAU: [0.73, 1.32],
    habitableZoneScene: [24.5, 34.0],
    defaultCameraPos: [0, 34, 62],
    orreryOuterRadius: 56,
    heliosphere: {
      terminationShockAU: 70,
      heliopauseAU: 95,
      terminationShockScene: 62,
      heliopauseScene: 74,
    },
    star: {
      id: 'cancri55-star',
      name: '55 Cancri A (Copernicus)',
      designation: 'G8V Yellow-Orange Dwarf',
      kind: 'star',
      textureType: 'sun',
      swatchColor: getStarColorFromTemperature(5172).swatchHex,
      visualRadius: 4.5,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 4.0,
      rotationPeriodHours: 1025,
      radiusKm: 656600,
      massEarth: 301300,
      meanTempK: 5172,
      gravityG: 28.4,
      spectralOrClass: 'G8V Binary Primary',
      discoveryInfo: 'IAU Copernicus · 41.06 ly · Cancer',
      summary: 'A metal-rich G8V star in a wide binary system hosting five planets spanning an ultra-short-period lava world to a cold outer giant.',
    },
    planets: [
      {
        id: 'cancri-e',
        name: '55 Cancri e (Janssen)',
        designation: '55 Cnc e',
        kind: 'super-earth',
        textureType: 'lava',
        swatchColor: '#f97316',
        atmosphereColor: '#fb923c',
        atmosphereOpacity: 0.35,
        visualRadius: 1.25,
        orbitRadiusScene: 8.8,
        semiMajorAxisAU: 0.01544,
        eccentricity: 0.05,
        inclinationDeg: 6.5,
        longitudeAscendingNodeDeg: 18,
        argPeriapsisDeg: 30,
        meanAnomalyEpochDeg: 40,
        orbitalPeriodDays: 0.7365,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 17.68,
        radiusKm: 11950,
        massEarth: 7.99,
        meanTempK: 2573,
        gravityG: 2.27,
        spectralOrClass: 'Magma-Ocean Super-Earth',
        discoveryInfo: 'Radial Velocity · 2004 · 17.7h Year',
        summary: 'Skimming its star every 17.7 hours, Janssen’s dayside is a global silicate magma ocean exceeding 2,500 K under a volatile vapor atmosphere.',
      },
      {
        id: 'cancri-b',
        name: '55 Cancri b (Galileo)',
        designation: '55 Cnc b',
        kind: 'hot-jupiter',
        textureType: 'jupiter',
        swatchColor: '#fbbf24',
        atmosphereColor: '#fde68a',
        atmosphereOpacity: 0.25,
        visualRadius: 2.1,
        orbitRadiusScene: 14.8,
        semiMajorAxisAU: 0.1152,
        eccentricity: 0.014,
        inclinationDeg: 3.1,
        longitudeAscendingNodeDeg: 85,
        argPeriapsisDeg: 110,
        meanAnomalyEpochDeg: 145,
        orbitalPeriodDays: 14.651,
        axialTiltDeg: 2.0,
        rotationPeriodHours: 351.6,
        radiusKm: 64000,
        massEarth: 263.8,
        meanTempK: 700,
        gravityG: 2.6,
        spectralOrClass: 'Warm Gas Giant',
        discoveryInfo: 'Butler et al. · 1996 · 14.65d Orbit',
        summary: 'Hot/warm gas giant nearly the mass of Jupiter completing an orbit every 14.65 Earth days.',
      },
      {
        id: 'cancri-c',
        name: '55 Cancri c (Brahe)',
        designation: '55 Cnc c',
        kind: 'gas-giant',
        textureType: 'saturn',
        swatchColor: '#e2c07d',
        visualRadius: 1.65,
        orbitRadiusScene: 20.8,
        semiMajorAxisAU: 0.2414,
        eccentricity: 0.086,
        inclinationDeg: 2.4,
        longitudeAscendingNodeDeg: 155,
        argPeriapsisDeg: 195,
        meanAnomalyEpochDeg: 250,
        orbitalPeriodDays: 44.398,
        axialTiltDeg: 4.5,
        rotationPeriodHours: 14.2,
        radiusKm: 41000,
        massEarth: 54.4,
        meanTempK: 485,
        gravityG: 1.32,
        spectralOrClass: 'Sub-Saturn Gas Giant',
        discoveryInfo: 'McArthur et al. · 2002 · 3:1 Resonance',
        summary: 'Saturn-class gas giant locked near a 3:1 mean-motion resonance with inner companion Galileo.',
      },
      {
        id: 'cancri-f',
        name: '55 Cancri f (Harriot)',
        designation: '55 Cnc f',
        kind: 'gas-giant',
        textureType: 'uranus',
        swatchColor: '#38bdf8',
        atmosphereColor: '#7dd3fc',
        atmosphereOpacity: 0.28,
        inHabitableZone: true,
        visualRadius: 1.6,
        orbitRadiusScene: 29.2,
        semiMajorAxisAU: 0.788,
        eccentricity: 0.08,
        inclinationDeg: 1.9,
        longitudeAscendingNodeDeg: 245,
        argPeriapsisDeg: 280,
        meanAnomalyEpochDeg: 320,
        orbitalPeriodDays: 260.7,
        axialTiltDeg: 12.0,
        rotationPeriodHours: 15.8,
        radiusKm: 39500,
        massEarth: 44.8,
        meanTempK: 278,
        gravityG: 1.18,
        spectralOrClass: 'Temperate Gas Giant',
        discoveryInfo: 'Fischer et al. · 2007 · HZ Giant',
        summary: 'Half-Saturn-mass giant orbiting inside 55 Cancri’s habitable zone; any large rocky exomoons could sustain temperate liquid water.',
      },
      {
        id: 'cancri-d',
        name: '55 Cancri d (Lipperhey)',
        designation: '55 Cnc d',
        kind: 'gas-giant',
        textureType: 'cobalt-giant',
        swatchColor: '#60a5fa',
        rings: {
          innerScale: 1.4,
          outerScale: 2.1,
          palette: 'dust',
          opacity: 0.5,
        },
        visualRadius: 2.4,
        orbitRadiusScene: 48.0,
        semiMajorAxisAU: 5.77,
        eccentricity: 0.13,
        inclinationDeg: 3.8,
        longitudeAscendingNodeDeg: 320,
        argPeriapsisDeg: 25,
        meanAnomalyEpochDeg: 95,
        orbitalPeriodDays: 4825,
        axialTiltDeg: 8.2,
        rotationPeriodHours: 9.4,
        radiusKm: 72000,
        massEarth: 1230,
        meanTempK: 105,
        gravityG: 9.7,
        spectralOrClass: 'Super-Jupiter Analog',
        discoveryInfo: 'Marcy et al. · 2002 · 13.2 yr Orbit',
        summary: 'Massive 3.87-Jupiter-mass outer giant orbiting at a Jupiter-like distance of 5.77 AU.',
      },
    ],
  },
  {
    id: 'hd189733',
    name: 'HD 189733',
    shortLabel: 'HD 189733',
    thumbnailUrl: '/src/assets/images/hd189733_thumb_1795994781342.jpg',
    distanceLightYears: 64.5,
    constellation: 'Vulpecula',
    starMassSolar: 0.846,
    starLuminositySolar: 0.328,
    starTempK: 5052,
    habitableZoneAU: [0.55, 1.05],
    habitableZoneScene: [24.0, 34.0],
    defaultCameraPos: [0, 22, 42],
    orreryOuterRadius: 38,
    heliosphere: {
      terminationShockAU: 62,
      heliopauseAU: 85,
      terminationShockScene: 44,
      heliopauseScene: 54,
    },
    star: {
      id: 'hd189733-star',
      name: 'HD 189733 A',
      designation: 'K1-K2V Orange Dwarf',
      kind: 'star',
      textureType: 'orange-dwarf',
      swatchColor: getStarColorFromTemperature(5052).swatchHex,
      visualRadius: 4.3,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 2.1,
      rotationPeriodHours: 286.8,
      radiusKm: 533000,
      massEarth: 281600,
      meanTempK: 5052,
      gravityG: 31.8,
      spectralOrClass: 'K2V Active Orange Dwarf',
      discoveryInfo: 'Bouchy et al. · 64.5 ly · Vulpecula',
      summary: 'Active K-type orange dwarf star whose intense UV/X-ray flux heats and slowly photo-evaporates its iconic cobalt-blue hot Jupiter.',
    },
    planets: [
      {
        id: 'hd189733-b',
        name: 'HD 189733 b',
        designation: 'HD 189733 A b',
        kind: 'hot-jupiter',
        textureType: 'cobalt-giant',
        swatchColor: '#2563eb',
        atmosphereColor: '#3b82f6',
        atmosphereOpacity: 0.55,
        hasClouds: true,
        cloudTint: '#93c5fd',
        visualRadius: 2.35,
        orbitRadiusScene: 13.5,
        semiMajorAxisAU: 0.0313,
        eccentricity: 0.0041,
        inclinationDeg: 4.2,
        longitudeAscendingNodeDeg: 35,
        argPeriapsisDeg: 65,
        meanAnomalyEpochDeg: 25,
        orbitalPeriodDays: 2.2186,
        axialTiltDeg: 0.8,
        rotationPeriodHours: 53.25,
        radiusKm: 80030,
        massEarth: 363.0,
        meanTempK: 1201,
        gravityG: 2.31,
        spectralOrClass: 'Silicate-Cloud Hot Jupiter',
        discoveryInfo: 'Transit & Polarimetry · 2005 · 2.22d Orbit',
        summary: 'Deep azure hot Jupiter swept by 8,700 km/h equatorial jet streams and sideways molten silicate-glass rain.',
      },
    ],
  },
  {
    id: 'barnard',
    name: "Barnard's Star",
    shortLabel: "Barnard's Star",
    thumbnailUrl: '/assets/aistudio/celestial-orrery-trappist1-2000-02-09_fe996dad.png',
    distanceLightYears: 5.963,
    constellation: 'Ophiuchus',
    starMassSolar: 0.162,
    starLuminositySolar: 0.0035,
    starTempK: 3134,
    habitableZoneAU: [0.056, 0.115],
    habitableZoneScene: [27.0, 37.0],
    defaultCameraPos: [0, 26, 48],
    orreryOuterRadius: 42,
    heliosphere: {
      terminationShockAU: 22,
      heliopauseAU: 30,
      terminationShockScene: 48,
      heliopauseScene: 58,
    },
    star: {
      id: 'barnard-star',
      name: "Barnard's Star",
      designation: 'GJ 699 · M4Ve Red Dwarf',
      kind: 'star',
      textureType: 'red-dwarf',
      swatchColor: getStarColorFromTemperature(3134).swatchHex,
      visualRadius: 3.75,
      orbitRadiusScene: 0,
      semiMajorAxisAU: 0,
      eccentricity: 0,
      inclinationDeg: 0,
      longitudeAscendingNodeDeg: 0,
      argPeriapsisDeg: 0,
      meanAnomalyEpochDeg: 0,
      orbitalPeriodDays: 0,
      axialTiltDeg: 0.8,
      rotationPeriodHours: 3480,
      radiusKm: 130400,
      massEarth: 53940,
      meanTempK: 3134,
      gravityG: 39.2,
      spectralOrClass: 'M4Ve Ancient Red Dwarf',
      discoveryInfo: 'E. E. Barnard · 5.963 ly · Ophiuchus · Fastest Proper Motion',
      summary:
        'Closest single star to the Sun (~10 Gyr old); ESPRESSO & MAROON-X (2024–2025) confirmed a compact family of four sub-Earth rocky worlds orbiting inside its habitable zone.',
    },
    planets: [
      {
        id: 'barnard-d',
        name: 'Barnard d',
        designation: 'GJ 699 d',
        kind: 'terrestrial',
        textureType: 'lava',
        swatchColor: '#fb7185',
        visualRadius: 0.8,
        orbitRadiusScene: 9.2,
        semiMajorAxisAU: 0.0188,
        eccentricity: 0.04,
        inclinationDeg: 0.6,
        longitudeAscendingNodeDeg: 18,
        argPeriapsisDeg: 45,
        meanAnomalyEpochDeg: 22,
        orbitalPeriodDays: 2.3402,
        axialTiltDeg: 0.2,
        rotationPeriodHours: 56.16,
        radiusKm: 4140,
        massEarth: 0.263,
        meanTempK: 485,
        gravityG: 0.62,
        spectralOrClass: 'Sub-Earth Rocky',
        discoveryInfo: 'MAROON-X & ESPRESSO · 2025 · 2.34d Orbit',
        summary:
          'Innermost known world around Barnard’s Star (~0.26 M⊕); intense close-in irradiation and ancient stellar flares likely stripped any primordial volatiles into bare Mg-rich rock.',
      },
      {
        id: 'barnard-b',
        name: 'Barnard b',
        designation: 'GJ 699 b',
        kind: 'terrestrial',
        textureType: 'mercury',
        swatchColor: '#fb923c',
        visualRadius: 0.84,
        orbitRadiusScene: 13.0,
        semiMajorAxisAU: 0.0229,
        eccentricity: 0.03,
        inclinationDeg: 0.4,
        longitudeAscendingNodeDeg: 84,
        argPeriapsisDeg: 112,
        meanAnomalyEpochDeg: 118,
        orbitalPeriodDays: 3.1542,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 75.7,
        radiusKm: 4330,
        massEarth: 0.299,
        meanTempK: 439,
        gravityG: 0.65,
        spectralOrClass: 'Sub-Earth Rocky',
        discoveryInfo: 'VLT ESPRESSO · 2024 · 3.15d Orbit',
        summary:
          'First confirmed planet around Barnard’s Star (~0.30 M⊕); 2026 interior-climate modeling suggests a tidally locked, heat-baked silicate-and-periclase rocky world.',
      },
      {
        id: 'barnard-c',
        name: 'Barnard c',
        designation: 'GJ 699 c',
        kind: 'terrestrial',
        textureType: 'mars',
        swatchColor: '#fbbf24',
        atmosphereColor: '#fde68a',
        atmosphereOpacity: 0.12,
        visualRadius: 0.88,
        orbitRadiusScene: 17.2,
        semiMajorAxisAU: 0.0274,
        eccentricity: 0.03,
        inclinationDeg: 0.3,
        longitudeAscendingNodeDeg: 162,
        argPeriapsisDeg: 210,
        meanAnomalyEpochDeg: 224,
        orbitalPeriodDays: 4.1244,
        axialTiltDeg: 0.1,
        rotationPeriodHours: 98.99,
        radiusKm: 4490,
        massEarth: 0.335,
        meanTempK: 401,
        gravityG: 0.68,
        spectralOrClass: 'Sub-Earth Rocky',
        discoveryInfo: 'MAROON-X & ESPRESSO · 2025 · 4.12d Orbit',
        summary:
          'Most massive member of the quartet (~0.34 M⊕, roughly 3× Mars mass), orbiting near the inner margin of the star’s warm rocky zone.',
      },
      {
        id: 'barnard-e',
        name: 'Barnard e',
        designation: 'GJ 699 e',
        kind: 'terrestrial',
        textureType: 'mercury',
        swatchColor: '#cbd5e1',
        atmosphereColor: '#bae6fd',
        atmosphereOpacity: 0.14,
        visualRadius: 0.74,
        orbitRadiusScene: 22.8,
        semiMajorAxisAU: 0.0381,
        eccentricity: 0.04,
        inclinationDeg: 0.5,
        longitudeAscendingNodeDeg: 248,
        argPeriapsisDeg: 295,
        meanAnomalyEpochDeg: 315,
        orbitalPeriodDays: 6.7392,
        axialTiltDeg: 0.2,
        rotationPeriodHours: 161.74,
        radiusKm: 3730,
        massEarth: 0.193,
        meanTempK: 340,
        gravityG: 0.56,
        spectralOrClass: 'Mars-Scale Sub-Earth',
        discoveryInfo: 'MAROON-X & ESPRESSO · 2025 · 6.74d Orbit',
        summary:
          'One of the lowest-mass exoplanets ever measured by radial velocity (~0.19 M⊕, ~1.8× Mars mass), orbiting just inside Barnard’s Star’s habitable zone.',
      },
    ],
  },
];

export interface KeplerianState {
  x: number;
  y: number;
  z: number;
  trueAnomalyRad: number;
  eccentricAnomalyRad: number;
  distanceAU: number;
  velocityKmS: number;
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Solves Kepler's Equation M = E - e * sin(E) using Newton-Raphson iteration,
 * then projects orbital plane coordinates into 3D scene coordinates (Y-up).
 */
export function computeKeplerianState(
  body: CelestialBodyData,
  simDays: number,
  starMassSolar: number,
  outVec?: { x: number; y: number; z: number }
): KeplerianState {
  if (body.orbitalPeriodDays <= 0 || body.orbitRadiusScene <= 0) {
    if (outVec) {
      outVec.x = 0;
      outVec.y = 0;
      outVec.z = 0;
    }
    return {
      x: 0,
      y: 0,
      z: 0,
      trueAnomalyRad: 0,
      eccentricAnomalyRad: 0,
      distanceAU: 0,
      velocityKmS: 0,
    };
  }

  // Use precomputed NASA/JPL Horizons state vectors for Solar System planets when loaded & in range
  if (
    HORIZONS_PLANET_IDS.has(body.id) &&
    Math.abs(starMassSolar - 1.0) < 0.05 &&
    body.semiMajorAxisAU > 0
  ) {
    const hTable = getActiveHorizonsTable();
    if (hTable) {
      const hState = sampleHorizonsBodyState(hTable, body.id, simDaysToJd(simDays), _horizonsScratch);
      if (hState) {
        // Scene mapping matches Keplerian frame: sceneX = +X_ecl, sceneY = +Z_ecl, sceneZ = +Y_ecl
        const scale = body.orbitRadiusScene / body.semiMajorAxisAU;
        const x = hState.x * scale;
        const y = hState.z * scale;
        const z = hState.y * scale;
        if (outVec) {
          outVec.x = x;
          outVec.y = y;
          outVec.z = z;
        }
        const distanceAU = Math.max(1e-6, Math.hypot(hState.x, hState.y, hState.z));
        const velocityKmS =
          (Math.hypot(hState.vx, hState.vy, hState.vz) * HORIZONS_AU_TO_KM) /
          HORIZONS_SECONDS_PER_DAY;
        const lonRad = Math.atan2(hState.y, hState.x);
        const varpiRad = (body.longitudeAscendingNodeDeg + body.argPeriapsisDeg) * DEG_TO_RAD;
        const nu = (((lonRad - varpiRad) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const e = Math.min(body.eccentricity, 0.85);
        const halfNu = nu * 0.5;
        const E =
          (((2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(halfNu), Math.sqrt(1 + e) * Math.cos(halfNu))) %
            (2 * Math.PI)) +
            2 * Math.PI) %
          (2 * Math.PI);
        return {
          x,
          y,
          z,
          trueAnomalyRad: nu,
          eccentricAnomalyRad: E,
          distanceAU,
          velocityKmS,
        };
      }
    }
  }

  const n = (2 * Math.PI) / body.orbitalPeriodDays; // mean motion (rad/day)
  const M0 = body.meanAnomalyEpochDeg * DEG_TO_RAD;
  const M = ((M0 + n * simDays) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);

  const e = Math.min(body.eccentricity, 0.85);
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / fp;
  }

  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sqrtOneMinusE2 = Math.sqrt(1 - e * e);

  // True anomaly
  const nu = Math.atan2(sqrtOneMinusE2 * sinE, cosE - e);

  // Scene radius with subtle eccentricity distortion (scaled cleanly so eccentric orbits stay visible)
  const eVisual = Math.min(e, 0.28);
  const rFactor = 1 - eVisual * cosE;
  const xOrb = body.orbitRadiusScene * (cosE - eVisual);
  const zOrb = body.orbitRadiusScene * Math.sqrt(1 - eVisual * eVisual) * sinE;

  // Rotate by argument of periapsis (w), inclination (i), and ascending node (Omega)
  const iRad = body.inclinationDeg * DEG_TO_RAD;
  const omegaRad = body.argPeriapsisDeg * DEG_TO_RAD;
  const bigOmegaRad = body.longitudeAscendingNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(omegaRad);
  const sinW = Math.sin(omegaRad);
  const cosO = Math.cos(bigOmegaRad);
  const sinO = Math.sin(bigOmegaRad);
  const cosI = Math.cos(iRad);
  const sinI = Math.sin(iRad);

  // 2D orbital plane (xOrb, zOrb) rotated by arg of periapsis
  const x1 = xOrb * cosW - zOrb * sinW;
  const z1 = xOrb * sinW + zOrb * cosW;

  // Apply inclination around X-axis in Y-up space
  const y2 = z1 * sinI;
  const z2 = z1 * cosI;

  // Apply longitude of ascending node around Y-axis
  const x = x1 * cosO - z2 * sinO;
  const y = y2;
  const z = x1 * sinO + z2 * cosO;

  if (outVec) {
    outVec.x = x;
    outVec.y = y;
    outVec.z = z;
  }

  // Real physical telemetry using vis-viva equation: v = 29.7847 * sqrt(M_star * (2/r - 1/a))
  const rRealAU = Math.max(1e-6, body.semiMajorAxisAU * (1 - e * cosE));
  const aRealAU = Math.max(1e-6, body.semiMajorAxisAU);
  const visViva = 29.7847 * Math.sqrt(Math.max(0, starMassSolar * (2 / rRealAU - 1 / aRealAU)));
  void rFactor;

  return {
    x,
    y,
    z,
    trueAnomalyRad: ((nu % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
    eccentricAnomalyRad: ((E % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
    distanceAU: rRealAU,
    velocityKmS: visViva,
  };
}

const _horizonsScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
const _velPosPrev = { x: 0, y: 0, z: 0 };
const _velPosNext = { x: 0, y: 0, z: 0 };

function evalKeplerianScenePos(
  body: CelestialBodyData,
  simDays: number,
  out: { x: number; y: number; z: number }
): void {
  const n = (2 * Math.PI) / body.orbitalPeriodDays;
  const M0 = body.meanAnomalyEpochDeg * DEG_TO_RAD;
  const M = ((M0 + n * simDays) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const e = Math.min(body.eccentricity, 0.85);
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / fp;
  }

  const eVisual = Math.min(e, 0.28);
  const xOrb = body.orbitRadiusScene * (Math.cos(E) - eVisual);
  const zOrb = body.orbitRadiusScene * Math.sqrt(1 - eVisual * eVisual) * Math.sin(E);

  const iRad = body.inclinationDeg * DEG_TO_RAD;
  const omegaRad = body.argPeriapsisDeg * DEG_TO_RAD;
  const bigOmegaRad = body.longitudeAscendingNodeDeg * DEG_TO_RAD;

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

  out.x = x1 * cosO - z2 * sinO;
  out.y = y2;
  out.z = x1 * sinO + z2 * cosO;
}

/**
 * Computes the unit 3D orbital velocity tangent direction in scene space (zero allocations).
 */
export function computeKeplerianVelocityDir(
  body: CelestialBodyData,
  simDays: number,
  outDir: { x: number; y: number; z: number }
): boolean {
  if (body.orbitalPeriodDays === 0 || body.orbitRadiusScene <= 0) {
    outDir.x = 0;
    outDir.y = 0;
    outDir.z = 0;
    return false;
  }

  if (HORIZONS_PLANET_IDS.has(body.id) && body.semiMajorAxisAU > 0) {
    const hTable = getActiveHorizonsTable();
    if (hTable) {
      const hState = sampleHorizonsBodyState(hTable, body.id, simDaysToJd(simDays), _horizonsScratch);
      if (hState) {
        const len = Math.hypot(hState.vx, hState.vz, hState.vy);
        if (len > 1e-10) {
          outDir.x = hState.vx / len;
          outDir.y = hState.vz / len;
          outDir.z = hState.vy / len;
          return true;
        }
      }
    }
  }

  const eps = Math.max(1e-4, Math.abs(body.orbitalPeriodDays) * 0.0004);
  evalKeplerianScenePos(body, simDays - eps, _velPosPrev);
  evalKeplerianScenePos(body, simDays + eps, _velPosNext);

  const dx = _velPosNext.x - _velPosPrev.x;
  const dy = _velPosNext.y - _velPosPrev.y;
  const dz = _velPosNext.z - _velPosPrev.z;
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-8) {
    outDir.x = 0;
    outDir.y = 0;
    outDir.z = 1;
    return false;
  }
  outDir.x = dx / len;
  outDir.y = dy / len;
  outDir.z = dz / len;
  return true;
}

/**
 * Generates an array of [x, y, z] orbit path points for the full 360-degree ellipse.
 */
export function buildOrbitCurvePoints(body: CelestialBodyData, segments = 160): Float32Array {
  const arr = new Float32Array((segments + 1) * 3);
  const eVisual = Math.min(body.eccentricity, 0.28);
  const iRad = body.inclinationDeg * DEG_TO_RAD;
  const omegaRad = body.argPeriapsisDeg * DEG_TO_RAD;
  const bigOmegaRad = body.longitudeAscendingNodeDeg * DEG_TO_RAD;

  const cosW = Math.cos(omegaRad);
  const sinW = Math.sin(omegaRad);
  const cosO = Math.cos(bigOmegaRad);
  const sinO = Math.sin(bigOmegaRad);
  const cosI = Math.cos(iRad);
  const sinI = Math.sin(iRad);
  const bScale = Math.sqrt(1 - eVisual * eVisual);

  for (let s = 0; s <= segments; s++) {
    const E = (s / segments) * Math.PI * 2;
    const xOrb = body.orbitRadiusScene * (Math.cos(E) - eVisual);
    const zOrb = body.orbitRadiusScene * bScale * Math.sin(E);

    const x1 = xOrb * cosW - zOrb * sinW;
    const z1 = xOrb * sinW + zOrb * cosW;
    const y2 = z1 * sinI;
    const z2 = z1 * cosI;

    arr[s * 3] = x1 * cosO - z2 * sinO;
    arr[s * 3 + 1] = y2;
    arr[s * 3 + 2] = x1 * sinO + z2 * cosO;
  }

  return arr;
}

export type ApparentMotionState = 'prograde' | 'stationary' | 'retrograde';

export interface ApparentMotionTelemetry {
  state: ApparentMotionState;
  angularRateDegPerDay: number;
  observerId: string;
  observerName: string;
}

const _physPosTargetPrev = { x: 0, y: 0, z: 0 };
const _physPosTargetNext = { x: 0, y: 0, z: 0 };
const _physPosObsPrev = { x: 0, y: 0, z: 0 };
const _physPosObsNext = { x: 0, y: 0, z: 0 };

export function evalPhysicalKeplerianPosAU(
  body: CelestialBodyData,
  simDays: number,
  out: { x: number; y: number; z: number }
): void {
  if (HORIZONS_PLANET_IDS.has(body.id) && body.semiMajorAxisAU > 0) {
    const hTable = getActiveHorizonsTable();
    if (hTable) {
      const hState = sampleHorizonsBodyState(hTable, body.id, simDaysToJd(simDays), _horizonsScratch);
      if (hState) {
        out.x = hState.x;
        out.y = hState.z;
        out.z = hState.y;
        return;
      }
    }
  }

  const n = (2 * Math.PI) / body.orbitalPeriodDays;
  const M0 = body.meanAnomalyEpochDeg * DEG_TO_RAD;
  const M = ((M0 + n * simDays) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const e = Math.min(body.eccentricity, 0.85);
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / fp;
  }

  const a = body.semiMajorAxisAU;
  const xOrb = a * (Math.cos(E) - e);
  const zOrb = a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(E);

  const iRad = body.inclinationDeg * DEG_TO_RAD;
  const omegaRad = body.argPeriapsisDeg * DEG_TO_RAD;
  const bigOmegaRad = body.longitudeAscendingNodeDeg * DEG_TO_RAD;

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

  out.x = x1 * cosO - z2 * sinO;
  out.y = y2;
  out.z = x1 * sinO + z2 * cosO;
}

function getApparentObserverForBody(
  system: StarSystemData,
  target: CelestialBodyData
): CelestialBodyData | null {
  if (system.planets.length < 2) return null;

  if (system.id === 'solar') {
    if (target.id !== 'earth') {
      return system.planets.find((p) => p.id === 'earth') ?? null;
    }
    return system.planets.find((p) => p.id === 'venus') ?? system.planets[0] ?? null;
  }

  const ref =
    system.planets.find((p) => p.inHabitableZone) ??
    system.planets[Math.min(1, system.planets.length - 1)] ??
    null;
  if (ref && ref.id !== target.id) {
    return ref;
  }

  // Pick closest neighbor by semi-major axis if the focused body itself is the system reference
  let best: CelestialBodyData | null = null;
  let bestDelta = Infinity;
  for (let i = 0; i < system.planets.length; i++) {
    const p = system.planets[i];
    if (p.id === target.id) continue;
    const delta = Math.abs(Math.log(Math.max(1e-5, p.semiMajorAxisAU) / Math.max(1e-5, target.semiMajorAxisAU)));
    if (delta < bestDelta) {
      bestDelta = delta;
      best = p;
    }
  }
  return best;
}

/**
 * Evaluates instantaneous apparent angular motion (deg/day in ecliptic longitude) of a body
 * as seen from a reference observer planet against the background stars.
 * Negative values (opposite prograde ecliptic rotation) indicate apparent retrograde motion.
 */
export function evaluateApparentRetrograde(
  system: StarSystemData,
  target: CelestialBodyData,
  simDays: number
): ApparentMotionTelemetry | null {
  if (target.kind === 'star' || target.orbitalPeriodDays === 0 || target.semiMajorAxisAU <= 0) {
    return null;
  }
  const observer = getApparentObserverForBody(system, target);
  if (!observer || observer.orbitalPeriodDays === 0 || observer.semiMajorAxisAU <= 0) {
    return null;
  }

  const minP = Math.min(Math.abs(target.orbitalPeriodDays), Math.abs(observer.orbitalPeriodDays));
  const eps = Math.max(1e-4, Math.min(0.05, minP * 0.0005));

  evalPhysicalKeplerianPosAU(target, simDays - eps, _physPosTargetPrev);
  evalPhysicalKeplerianPosAU(target, simDays + eps, _physPosTargetNext);
  evalPhysicalKeplerianPosAU(observer, simDays - eps, _physPosObsPrev);
  evalPhysicalKeplerianPosAU(observer, simDays + eps, _physPosObsNext);

  const rx = (_physPosTargetNext.x + _physPosTargetPrev.x) * 0.5 - (_physPosObsNext.x + _physPosObsPrev.x) * 0.5;
  const rz = (_physPosTargetNext.z + _physPosTargetPrev.z) * 0.5 - (_physPosObsNext.z + _physPosObsPrev.z) * 0.5;
  const rSq = rx * rx + rz * rz;
  if (rSq < 1e-10) return null;

  const inv2Eps = 1 / (2 * eps);
  const vx = ((_physPosTargetNext.x - _physPosTargetPrev.x) - (_physPosObsNext.x - _physPosObsPrev.x)) * inv2Eps;
  const vz = ((_physPosTargetNext.z - _physPosTargetPrev.z) - (_physPosObsNext.z - _physPosObsPrev.z)) * inv2Eps;

  // In this ecliptic Y-up coordinate system, normal prograde orbital motion has (x * vz - z * vx) > 0
  const omegaRadPerDay = (rx * vz - rz * vx) / rSq;
  const angularRateDegPerDay = omegaRadPerDay * (180 / Math.PI);

  const meanRateDegPerDay = 360 / Math.max(0.1, Math.abs(target.orbitalPeriodDays));
  const stationaryBand = Math.min(0.025, Math.max(0.0008, meanRateDegPerDay * 0.045));

  let state: ApparentMotionState = 'prograde';
  if (Math.abs(angularRateDegPerDay) <= stationaryBand) {
    state = 'stationary';
  } else if (angularRateDegPerDay < 0) {
    state = 'retrograde';
  }

  return {
    state,
    angularRateDegPerDay,
    observerId: observer.id,
    observerName: observer.name.replace(/\s*\([^)]*\)/g, ''),
  };
}

export interface OrbitSnapTarget {
  kind: 'overview' | 'star' | 'planet' | 'moon';
  system: StarSystemData;
  planet?: CelestialBodyData;
  moon?: MoonSpec;
  showRings?: boolean;
  hillRadiusScene?: number;
  velocityMinDist?: number;
  showHeliopause?: boolean;
}

/**
 * Computes a locked Orbit Snap camera distance anchored relative to the focused
 * body's orbital semi-major axis (with clearance for globe, rings, and active overlays).
 */
export function computeOrbitSnapDistance(target: OrbitSnapTarget): number {
  const {
    kind,
    system,
    planet,
    moon,
    showRings = true,
    hillRadiusScene = 0,
    velocityMinDist = 0,
    showHeliopause = false,
  } = target;

  if (kind === 'moon' && moon) {
    const semiMajorSnap = Math.max(moon.orbitRadiusScene * 0.92, 2.2);
    const minClearance = Math.max(moon.radiusScene * 9.0, 2.2);
    return Math.max(semiMajorSnap, minClearance);
  }

  if (kind === 'planet' && planet) {
    const semiMajorScene = Math.max(planet.orbitRadiusScene, planet.visualRadius * 3.0);
    // Lock distance directly proportional to semi-major axis in scene space
    const semiMajorSnap = Math.max(semiMajorScene * 0.48, 3.4);
    const ringFactor = planet.rings && showRings ? planet.rings.outerScale * 1.18 : 1.0;
    const bodyClearance = Math.max(planet.visualRadius * 3.5 * ringFactor, 3.1);
    return Math.max(semiMajorSnap, bodyClearance, hillRadiusScene * 2.8, velocityMinDist);
  }

  if (kind === 'star') {
    const innerSemiMajor = system.planets[0]?.orbitRadiusScene ?? system.star.visualRadius * 3.5;
    return Math.max(system.star.visualRadius * 4.6, innerSemiMajor * 1.25);
  }

  // System overview: frame the full semi-major axis architecture
  const hpDist = showHeliopause ? system.heliosphere.heliopauseScene * 2.65 : 0;
  return Math.max(system.orreryOuterRadius * 1.38, hpDist);
}
