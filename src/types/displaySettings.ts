import { CameraEasingId, DEFAULT_CAMERA_EASING } from '../data/cameraEasing';
import { LightDelayScaleMode } from '../data/lightTravelDelay';
import {
  DEFAULT_LIGHTING_ENVIRONMENT,
  LightingEnvironmentPresetId,
} from '../data/lightingEnvironment';
import { SurfaceMaterialSource } from '../data/planetaryAlbedoMaps';
import { DEFAULT_VR_ENVIRONMENT, VrEnvironmentId } from '../data/vrEnvironments';
import { ArScalePresetId } from '../three/webXrController';
import { SurfaceColorMode } from '../three/proceduralTextures';
import {
  HeadsetQualityMode,
  SkyBackgroundMode,
  StarsDisplayMode,
} from '../utils/uiPreferences';

export interface OrreryDisplaySettings {
  showOrbits: boolean;
  showCircularOrbits: boolean;
  showTrails: boolean;
  fadeOrbit: boolean;
  trailFadeStrength: number;
  trailLengthFraction: number;
  depthFadeTrails: boolean;
  orbitColors: Record<string, string>;
  showLabels: boolean;
  showHabitableZone: boolean;
  showOrreryDial: boolean;
  showEclipticGrid: boolean;
  showGravityWell: boolean;
  showLagrangePoints: boolean;
  showSunEarthLagrange: boolean;
  showL4L5Labels: boolean;
  showLagrangeContours: boolean;
  showLagrangePath: boolean;
  showLagrangeSparklines: boolean;
  lagrangeCrossingGlowIntensity: number;
  showHaloOrbits: boolean;
  showHillSphere: boolean;
  showStabilityHeatmap: boolean;
  showHeliopause: boolean;
  showVoyagerTrajectories: boolean;
  showSolarEjecta: boolean;
  showGravityAssist: boolean;
  showDopplerShift: boolean;
  parallaxView: boolean;
  sunIntensity: number;
  ambientLightIntensity: number;
  directionalSunlightIntensity: number;
  starGlowIntensity: number;
  showBloomLensFlares: boolean;
  lightingEnvironment: LightingEnvironmentPresetId;
  ambientLightEnabled: boolean;
  dynamicLighting: boolean;
  showVelocityVectors: boolean;
  showAllVelocityVectors: boolean;
  showTidalForces: boolean;
  showRings: boolean;
  showConstellations: boolean;
  showCelestialSphere: boolean;
  showResonances: boolean;
  showResonanceMap: boolean;
  showResonanceChains: boolean;
  showPeriodHistogram: boolean;
  showPerturbationAnalysis: boolean;
  showBiosignatures: boolean;
  showCollisionProximity: boolean;
  showSpectralClasses: boolean;
  showRotation: boolean;
  starClusterView: boolean;
  galaxyView: boolean;
  lightTravelDelay: boolean;
  lightDelayScale: LightDelayScaleMode;
  surfaceColorMode: SurfaceColorMode;
  surfaceMaterialSource: SurfaceMaterialSource;
  bodyMaterialOverrides: Record<string, SurfaceMaterialSource>;
  showPlanetInterior: boolean;
  vrEnvironment: VrEnvironmentId;
  vrEnvironmentDesktopPreview: boolean;
  arScalePreset: ArScalePresetId;
  arHitTestPlacement: boolean;
  cameraEasingCurve: CameraEasingId;
  cameraSpringStiffness: number | null;
  cameraSpringDamping: number | null;
  showTrajectoryParticles: boolean;
  skyBackgroundMode: SkyBackgroundMode;
  starsMode: StarsDisplayMode;
  headsetQuality: HeadsetQualityMode;
}

export type BooleanDisplaySettingKey = {
  [K in keyof OrreryDisplaySettings]: OrreryDisplaySettings[K] extends boolean ? K : never;
}[keyof OrreryDisplaySettings];

export const DEFAULT_DISPLAY_SETTINGS: OrreryDisplaySettings = {
  showOrbits: true,
  showCircularOrbits: false,
  showTrails: true,
  fadeOrbit: true,
  trailFadeStrength: 0.72,
  trailLengthFraction: 0.85,
  depthFadeTrails: true,
  orbitColors: {},
  showLabels: true,
  showHabitableZone: true,
  showOrreryDial: true,
  showEclipticGrid: false,
  showGravityWell: false,
  showLagrangePoints: false,
  showSunEarthLagrange: false,
  showL4L5Labels: true,
  showLagrangeContours: false,
  showLagrangePath: false,
  showLagrangeSparklines: false,
  lagrangeCrossingGlowIntensity: 1.0,
  showHaloOrbits: false,
  showHillSphere: false,
  showStabilityHeatmap: false,
  showHeliopause: false,
  showVoyagerTrajectories: false,
  showSolarEjecta: true,
  showGravityAssist: true,
  showDopplerShift: false,
  parallaxView: false,
  sunIntensity: 1.0,
  ambientLightIntensity: 1.0,
  directionalSunlightIntensity: 1.0,
  starGlowIntensity: 1.0,
  showBloomLensFlares: true,
  lightingEnvironment: DEFAULT_LIGHTING_ENVIRONMENT,
  ambientLightEnabled: true,
  dynamicLighting: true,
  showVelocityVectors: false,
  showAllVelocityVectors: false,
  showTidalForces: false,
  showRings: true,
  showConstellations: false,
  showCelestialSphere: false,
  showResonances: true,
  showResonanceMap: false,
  showResonanceChains: false,
  showPeriodHistogram: false,
  showPerturbationAnalysis: false,
  showBiosignatures: false,
  showCollisionProximity: false,
  showSpectralClasses: false,
  showRotation: false,
  starClusterView: false,
  galaxyView: false,
  lightTravelDelay: false,
  lightDelayScale: 'visual',
  surfaceColorMode: 'true-color',
  surfaceMaterialSource: 'procedural',
  bodyMaterialOverrides: {},
  showPlanetInterior: true,
  vrEnvironment: DEFAULT_VR_ENVIRONMENT,
  vrEnvironmentDesktopPreview: true,
  arScalePreset: 'tabletop',
  arHitTestPlacement: true,
  cameraEasingCurve: DEFAULT_CAMERA_EASING,
  cameraSpringStiffness: null,
  cameraSpringDamping: null,
  showTrajectoryParticles: true,
  skyBackgroundMode: 'real-photo',
  starsMode: 'bright',
  headsetQuality: 'smooth',
};
