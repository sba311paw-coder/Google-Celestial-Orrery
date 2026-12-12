import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  applyXrThumbstickLocomotion,
  buildArPlacementReticle,
  BuiltArPlacementReticle,
  BuiltVrControllerRay,
  buildVrControllerPointerRay,
  canXrInputSourceSelect,
  classifyXrPinchGesture,
  computeArRigInverseScale,
  computeArTabletopRigPose,
  computePinchDragRigDelta,
  computeTwoHandPinchScale,
  computeVrPinchZoomFactor,
  computeVrRigYawRadians,
  computeXrControllerRayVisibility,
  DEFAULT_WEBXR_STATUS,
  formatXrHandTrackingDeniedNotice,
  formatXrSessionErrorMessage,
  getActiveSpatialOuterRadius,
  getArScalePreset,
  getArUnavailableReason,
  getNavigatorXr,
  getVrUnavailableReason,
  getXrVrMaxFlightRadius,
  probeAllWebXrCapabilities,
  probeWebXrSupport,
  requestCrossPlatformArSession,
  requestCrossPlatformVrSession,
  selectXrTargetFrameRate,
  wasHandTrackingGranted,
  WebXrStatusSnapshot,
  XR_AR_MAX_DIAMETER_METERS,
  XR_AR_MIN_DIAMETER_METERS,
  XR_CONTROLLER_SLOT_COUNT,
  XR_TAP_MAX_DISTANCE_METERS,
  XR_TAP_MAX_DURATION_MS,
  XrSessionMode,
} from '../three/webXrController';
import {
  buildXrSpatialMenu,
  BuiltXrSpatialMenu,
  XrMenuActionId,
} from '../three/xrSpatialMenu';
import {
  computeVisualBaselineFactor,
  getObserverPlanet,
  PARALLAX_BENCHMARK_STARS,
  ParallaxLiveTelemetry,
  ParallaxStarTelemetry,
} from '../data/parallax';
import {
  ActiveEclipseTelemetry,
  evaluatePlanetEclipsesAtEpoch,
  evaluatePlanetMoonEclipse,
} from '../data/orbitalEvents';
import { HabitabilityTier } from '../data/habitability';
import {
  computeMoonHillMetrics,
  computePlanetHillMetrics,
  computeStarHillMetrics,
  formatBodyVolumeMultiple,
  formatHillDistance,
  formatHillSubDistance,
  formatRocheCapacityVolume,
  HillMeasurementMetrics,
} from '../data/hillSphereMetrics';
import {
  detectSystemResonances,
  getResonanceHarmonicStyle,
  RESONANCE_MAP_LEGEND_ITEMS,
  shortResonanceBodyName,
} from '../data/resonances';
import {
  buildCollisionProximityPairs,
  PROXIMITY_LEGEND_ITEMS,
  shortProximityBodyName,
} from '../data/collisionProximity';
import {
  ApparentMotionTelemetry,
  buildOrbitCurvePoints,
  CelestialBodyData,
  computeKeplerianState,
  computeKeplerianVelocityDir,
  evalPhysicalKeplerianPosAU,
  evaluateApparentRetrograde,
  getStarColorFromTemperature,
  KeplerianState,
  STAR_SYSTEMS,
  StarSystemData,
} from '../data/systems';
import {
  appendOrbitalTrailPoint,
  applyMoonSurfaceMaterial,
  applyPlanetSurfaceMaterial,
  buildAsteroidBelt,
  buildEclipticGridGroup,
  buildHeliosphereBoundaryGroup,
  buildHillSphereOverlayGroup,
  buildHillStabilityHeatmapDisc,
  buildLagrangeOverlayGroup,
  buildOrreryDialGroup,
  buildParallaxOverlayGroup,
  buildPlanetGroup,
  buildStarfield,
  buildStarGroup,
  buildVelocityVectorOverlayGroup,
  BuiltAsteroidBelt,
  BuiltHeliosphereBoundary,
  BuiltHillSphereOverlay,
  BuiltHillStabilityHeatmapDisc,
  BuiltLagrangeOverlay,
  BuiltParallaxOverlay,
  BuiltPlanet,
  BuiltStar,
  BuiltVelocityVectorOverlay,
  computeVisualHillRadius,
  LAGRANGE_POINT_META,
  PARALLAX_ELLIPSE_SEGMENTS,
  PARALLAX_SKY_RADIUS,
  PARALLAX_VISUAL_GAIN,
  resetOrbitalTrail,
  syncOrbitalTrailAppearance,
  syncOrbitalTrailDepthUniforms,
} from '../three/celestialModels';
import {
  computeTrailDepthDecayRange,
  resolveOrbitColorHex,
  TrailDepthDecayRange,
} from '../data/orbitAppearance';
import {
  formatAlbedoValue,
  getPlanetaryAlbedoDescriptor,
  getSystemAlbedoCoverage,
  resolveEffectiveMaterialSource,
  SurfaceMaterialSource,
} from '../data/planetaryAlbedoMaps';
import {
  createTimeScaleEaserState,
  DEFAULT_TIME_SCALE_SMOOTH_TIME_SEC,
  PAUSE_COAST_SMOOTH_TIME_SEC,
  snapTimeScaleEaser,
  stepTimeScaleEaser,
} from '../data/timeScaleEasing';
import { PlanetaryAlbedoTextureManager } from '../three/planetaryAlbedoTextures';
import { ProceduralTextureLibrary } from '../three/proceduralTextures';
import {
  buildRealSkySphere,
  BuiltRealSkySphere,
  setXrMaxTextureWidthCap,
} from '../three/realSkySphere';
import { buildHygStarSky, BuiltHygStarSky } from '../three/hygStarSky';
import {
  buildStarAngularGrid,
  findNearestStarByDir,
  HygStarCatalog,
  HygStarNameEntry,
  loadHygBrightCatalog,
  loadHygFullCatalog,
  loadHygStarNames,
  resolveHygStarDetails,
  SelectedHygStar,
  StarAngularGrid,
} from '../data/hygStars';
import { StarsDisplayMode } from '../utils/uiPreferences';
import {
  getActiveHorizonsTable,
  HorizonsStateVector,
  sampleHorizonsBodyState,
  scheduleLazyHorizonsLoad,
  simDaysToJd,
} from '../data/horizonsEphemeris';
import { OrreryDisplaySettings } from '../types/displaySettings';
import {
  CameraViewMode,
  cancelCameraFlight,
  computeCameraGoalPose,
  createCameraFlightState,
  stepCameraFlightAndTracking,
  stepFlightDynamicFov,
} from '../three/cameraController';
import {
  BASE_CAMERA_FOV_DEG,
  beginInterstellarTransition,
  buildInterstellarWarpField,
  createInterstellarTransitionState,
  evaluateInterstellarCameraPose,
  evaluateInterstellarPhase,
  InterstellarFastTravelRequest,
  InterstellarPhaseSample,
} from '../three/interstellarTransition';
import { buildCameraTrajectoryParticles } from '../three/cameraTrajectoryParticles';
import {
  intersectPointerWithOrbitPlane,
  pickCelestialTargetAtPointer,
  pickOrbitPathAtPointer,
} from '../three/pickingController';
import {
  computeDraggedPhaseOffsetDeg,
  formatSignedPhaseDeg,
  normalizePositiveDegrees,
  phaseOffsetDegToDays,
  worldPointToOrbitMeanAnomalyRad,
} from '../data/orbitalPhasing';
import { updateProjectedBodyLabel } from '../three/labelProjector';
import {
  buildStellarLensFlarePass,
  BuiltStellarLensFlarePass,
  MAX_FLARE_STARS,
  StellarFlareEmitter,
} from '../three/stellarLensFlarePass';
import {
  CameraAngleFlareResponse,
  computeCameraAngleFlareResponse,
  computeLuminosityClassOpticalProfile,
  LuminosityClassOpticalProfile,
} from '../data/stellarBloomOptics';
import { buildGravityWellOverlay, BuiltGravityWellOverlay } from '../three/gravityWell';
import {
  buildLagrangeContoursOverlay,
  BuiltLagrangeContoursOverlay,
  LagrangeContourPlanetSnapshot,
} from '../three/lagrangeContours';
import { buildHighSpeedStreakPass, BuiltHighSpeedStreakPass } from '../three/highSpeedStreakPass';
import {
  ActiveResonanceSnapshot,
  buildOrbitalResonanceOverlay,
  BuiltOrbitalResonanceOverlay,
  ResonancePlanetCoord,
} from '../three/orbitalResonanceOverlay';
import {
  buildResonanceMapOverlay,
  BuiltResonanceMapOverlay,
} from '../three/resonanceMapOverlay';
import {
  buildResonanceChainOverlay,
  BuiltResonanceChainOverlay,
} from '../three/resonanceChainOverlay';
import {
  buildSystemResonanceChains,
  ResonanceChainFilterMode,
} from '../data/resonanceChains';
import {
  ActiveProximitySnapshot,
  buildCollisionProximityOverlay,
  BuiltCollisionProximityOverlay,
  ProximityBodyCoord,
} from '../three/collisionProximityOverlay';
import {
  buildTidalForcesOverlayGroup,
  BuiltTidalForcesOverlay,
  MAX_TIDAL_MOONS,
  TidalForcesLiveSnapshot,
  TidalMoonCoordInput,
} from '../three/tidalForcesOverlay';
import {
  pickDefaultTidalFocusPlanet,
  TIDAL_FORCE_LEGEND_ITEMS,
} from '../data/tidalForces';
import {
  buildSunEarthLagrangeOverlay,
  BuiltSunEarthLagrangeOverlay,
} from '../three/sunEarthLagrangeOverlay';
import {
  SUN_EARTH_LAGRANGE_POINTS,
  SunEarthLagrangeId,
} from '../data/sunEarthLagrange';
import {
  buildLagrangePathOverlay,
  BuiltLagrangePathOverlay,
} from '../three/lagrangePathOverlay';
import {
  buildLagrangeThresholdCrossingOverlay,
  BuiltLagrangeThresholdCrossingOverlay,
} from '../three/lagrangeThresholdCrossingOverlay';
import {
  buildHaloOrbitsOverlay,
  BuiltHaloOrbitsOverlay,
} from '../three/haloOrbitsOverlay';
import {
  computeHaloOrbitTelemetry,
  formatHaloPeriodDays,
  formatHaloSpeed,
  HALO_POINT_IDS,
  HaloFamilyBranch,
  HaloPointFilterMode,
} from '../data/haloOrbits';
import {
  buildLagrangeManeuverCsvFilename,
  buildLagrangeManeuverTrajectoryCsv,
  computeGhostManeuverTelemetry,
  computeGhostPathArrivalTelemetry,
  computeGravityAssistTelemetry,
  computeLagrangeMarkerPulse,
  computeLagrangePathTelemetry,
  computeLagrangePointTooltipData,
  computeVisualMassRatio,
  formatBufferClearanceKm,
  formatLagrangeDistanceKm,
  formatManeuverDeltaV,
  formatManeuverTofDays,
  formatMassRatioScientific,
  formatPrimaryDistanceAU,
  formatPrimaryDistanceKm,
  formatSimRealDurationSec,
  formatSimTimeScaleRate,
  formatThrustAzimuth,
  GhostBufferCandidateBody,
  GhostPathProximityAlert,
  LAGRANGE_TARGET_IDS,
  LagrangePathFilterMode,
  LagrangeTargetId,
  pickLagrangePathTargetPlanet,
} from '../data/lagrangePath';
import {
  evaluateLagrangeThresholdEntries,
  LagrangeThresholdEntityInput,
  LagrangeThresholdEntryEvent,
} from '../data/lagrangeNotifications';
import {
  computeSpectralStarGlowPalette,
  computeStarGlowShaderParams,
  StarGlowShaderParams,
} from '../data/starGlow';
import { resolveLightingRigTargets } from '../data/lightingEnvironment';
import {
  computeApsidalDeviationMetrics,
  formatEccentricityAU,
  pickHighlightEccentricPlanet,
} from '../data/circularOrbitOverlay';
import {
  buildCircularOrbitOverlay,
  BuiltCircularOrbitOverlay,
} from '../three/circularOrbitOverlay';
import { buildSunLensFlare, BuiltSunLensFlare } from '../three/sunLensFlare';
import {
  buildHostStarSpectralHalo,
  BuiltHostStarSpectralHalo,
  resolveSpectralClassification,
  SPECTRAL_CLASS_ORDER,
  SPECTRAL_CLASS_SPECS,
} from '../three/spectralClassHalo';
import {
  buildZodiacConstellationsOverlay,
  BuiltZodiacConstellationsOverlay,
  CONSTELLATION_NAMED_STARS,
  CONSTELLATION_SKY_RADIUS,
  ZODIAC_CONSTELLATION_LABELS,
} from '../three/zodiacConstellations';
import {
  buildCelestialSphereGridOverlay,
  CELESTIAL_SPHERE_RADIUS,
  CelestialSphereGridOverlay,
} from '../three/celestialSphereGrid';
import {
  AllVelocityVectorsOverlay,
  buildAllVelocityVectorsOverlay,
  MAX_VELOCITY_FIELD_INSTANCES,
  VelocityVectorEntry,
} from '../three/allVelocityVectorsOverlay';
import {
  computeGravitationalAccelNorm,
  computeMoonRelativeSpeedNorm,
  computeRelativeSpeedNorm,
  computeSystemVelocityRangeAtEpoch,
  formatVelocityKmS,
  speedNormToVelocityColor,
} from '../data/velocityVectors';
import {
  buildVrEnvironmentDome,
  BuiltVrEnvironmentDome,
} from '../three/vrEnvironmentDome';
import {
  getVrEnvironmentPreset,
  shouldRenderVrEnvironmentDome,
} from '../data/vrEnvironments';
import { CELESTIAL_SPHERE_MARKERS } from '../data/celestialCoordinates';
import {
  computeMoonLocalRotationRad,
  computeSiderealRotationRad,
  getMoonSiderealRotationHours,
} from '../three/rotationCycleOverlay';
import {
  DEFAULT_STAR_CLUSTER_OPTIONS,
  formatLightYears,
  StarClusterLayerOptions,
  StarClusterNode,
} from '../data/starClusterCatalog';
import {
  buildStarClusterLayer,
  BuiltStarClusterLayer,
} from '../three/starClusterLayer';
import {
  evaluateLightTravelDelay,
  formatLightTimeCompact,
  LightDelayScaleMode,
  LightDelayTelemetry,
} from '../data/lightTravelDelay';
import {
  buildLightDelayOverlay,
  BuiltLightDelayOverlay,
  PlanetLightDelayUpdateInput,
} from '../three/lightDelayOverlay';
import {
  buildPlanetInteriorCutaway,
  BuiltPlanetInteriorCutaway,
} from '../three/planetInteriorCutaway';
import {
  COSMIC_WEB_NODES,
  CosmicScaleMode,
  CosmicWebSceneNode,
  DEFAULT_GALAXY_LAYER_OPTIONS,
  formatGalacticDistance,
  GALAXY_ZOOM_BOUNDS,
  GalaxyLayerOptions,
  GalaxySceneNode,
  MILKY_WAY_LANDMARKS,
  MILKY_WAY_SPIRAL_ARMS,
  MILKY_WAY_STRUCTURES,
} from '../data/galacticCatalog';
import { getGalaxyInteriorObjects } from '../data/galaxyInteriors';
import {
  BeltAsteroidProfile,
  getBeltAsteroidProfile,
} from '../data/asteroidBeltCatalog';
import { MILKY_WAY_BLACK_HOLES } from '../data/blackHoles';
import { VOYAGER_MISSIONS, VoyagerId } from '../data/voyagerMissions';
import {
  buildGalacticLayer,
  BuiltGalacticLayer,
} from '../three/galacticLayer';
import {
  buildVoyagerOverlay,
  BuiltVoyagerOverlay,
} from '../three/voyagerOverlay';
import {
  buildSolarEjectaOverlay,
  BuiltSolarEjectaOverlay,
} from '../three/solarEjectaOverlay';
import {
  buildGravityAssistOverlay,
  BuiltGravityAssistOverlay,
  GravityAssistWorldAnchor,
} from '../three/gravityAssistOverlay';
import { getGravityAssistPathsForSystem } from '../data/gravityAssist';
import {
  formatRadialVelocityKmS,
  SystemDopplerSummary,
} from '../data/dopplerShift';
import {
  buildDopplerShiftOverlay,
  BuiltDopplerShiftOverlay,
  DopplerBodyFrameInput,
} from '../three/dopplerShiftOverlay';
import { compositeWebGlAndLabelsToDataUrl } from '../three/screenshotCompositor';
import {
  CustomSmallBody,
  CustomSmallBodyDraft,
  formatCustomDistanceAU,
} from '../data/customSmallBodies';
import {
  buildCustomSmallBodiesOverlay,
  BuiltCustomSmallBodiesOverlay,
} from '../three/customSmallBodiesOverlay';
import {
  buildNasaMissionsOverlay,
  BuiltNasaMissionsOverlay,
  NasaFleetHostBodyState,
} from '../three/nasaMissionsOverlay';
import {
  buildNasaAssetProxyUrl,
  NASA_ORBITING_FLEET_IDS,
  NASA_SPACECRAFT_ASSETS,
  NasaSpacecraftId,
} from '../data/nasa3dResources';
import { loadNormalizedStlGeometry } from '../three/nasaAssetLoader';

export type { CameraViewMode };

export interface LiveBodyTelemetry {
  trueAnomalyDeg: number;
  distanceAU: number;
  velocityKmS: number;
  transitPhaseNorm?: number | null;
  activeEclipse?: ActiveEclipseTelemetry | null;
  apparentMotion?: ApparentMotionTelemetry | null;
  lightDelay?: LightDelayTelemetry | null;
}

export interface GalaxyZoomCommand {
  id: number;
  mode: 'step' | 'distance';
  /** Multiplicative distance factor when mode === 'step' (<1 zooms in, >1 zooms out) */
  factor?: number;
  /** Target camera distance in scene units when mode === 'distance' */
  distance?: number;
}

export interface OrreryViewportProps {
  system: StarSystemData;
  allStarSystems?: StarSystemData[];
  focusedBodyId: string | null;
  focusedMoonId?: string | null;
  focusedParallaxStarId?: string | null;
  onSelectBody: (bodyId: string | null) => void;
  onSelectMoon?: (bodyId: string, moonId: string) => void;
  onSelectParallaxStar?: (starId: string | null) => void;
  onSelectHygStar?: (star: SelectedHygStar | null) => void;
  isPlaying: boolean;
  timeScaleDaysPerSec: number;
  simDaysRef: React.MutableRefObject<number>;
  displaySettings: OrreryDisplaySettings;
  zenMode?: boolean;
  discoveryMode?: boolean;
  discoveryMatchIds?: Record<string, HabitabilityTier>;
  discoveryEsiMap?: Record<string, number>;
  starClusterNodes?: StarClusterNode[];
  starClusterVisibleIds?: Set<string> | null;
  selectedClusterStarId?: string | null;
  starClusterOptions?: StarClusterLayerOptions;
  aimClusterStarSignal?: number;
  onSelectClusterStar?: (starId: string | null) => void;
  onJumpToSystem?: (systemId: string) => void;
  galaxyScaleMode?: CosmicScaleMode;
  galaxyNodes?: GalaxySceneNode[];
  galaxyVisibleIds?: Set<string> | null;
  cosmicWebNodes?: CosmicWebSceneNode[];
  cosmicWebVisibleIds?: Set<string> | null;
  selectedGalaxyId?: string | null;
  enteredGalaxyId?: string | null;
  selectedInteriorObjectId?: string | null;
  interiorObjectDeepMode?: boolean;
  selectedLandmarkId?: string | null;
  selectedMilkyWayStructureId?: string | null;
  selectedBlackHoleId?: string | null;
  selectedCosmicWebId?: string | null;
  galaxyLayerOptions?: GalaxyLayerOptions;
  galaxyFocusSignal?: number;
  galaxyZoomCommand?: GalaxyZoomCommand | null;
  galaxyScreenPos?: { x: number; y: number };
  galaxyPositionMode?: boolean;
  onChangeGalaxyScreenPos?: (pos: { x: number; y: number }) => void;
  onToggleGalaxyPositionMode?: (enabled?: boolean) => void;
  onGalaxyCameraDistanceChange?: (distance: number) => void;
  onSelectGalaxy?: (galaxyId: string | null) => void;
  onEnterGalaxy?: (galaxyId: string | null) => void;
  onSelectInteriorObject?: (objectId: string | null, goInside?: boolean) => void;
  onSelectLandmark?: (landmarkId: string | null) => void;
  onSelectMilkyWayStructure?: (structureId: string | null) => void;
  onSelectBlackHole?: (blackHoleId: string | null) => void;
  onSelectCosmicWeb?: (nodeId: string | null) => void;
  onChangeGalaxyScaleMode?: (mode: CosmicScaleMode) => void;
  onReturnToSolarSystem?: () => void;
  selectedBeltAsteroidId?: number | null;
  beltAsteroidCloseUp?: boolean;
  beltAsteroidFocusSignal?: number;
  onSelectBeltAsteroid?: (profile: BeltAsteroidProfile | null) => void;
  selectedVoyagerId?: VoyagerId | null;
  voyagerFocusSignal?: number;
  onSelectVoyager?: (voyagerId: VoyagerId | null) => void;
  selectedNasaSpacecraftId?: NasaSpacecraftId | null;
  nasaSpacecraftFocusSignal?: number;
  onSelectNasaSpacecraft?: (spacecraftId: NasaSpacecraftId | null) => void;
  customSmallBodies?: CustomSmallBody[];
  customBodyDraftPreview?: CustomSmallBodyDraft | null;
  selectedCustomBodyId?: string | null;
  customBodyFocusSignal?: number;
  onSelectCustomBody?: (bodyId: string | null) => void;
  cameraViewMode: CameraViewMode;
  orbitSnap?: boolean;
  cameraViewSignal: number;
  overviewSignal: number;
  focusSignal?: number;
  onEclipseDilationChange?: (dilatedDaysPerSec: number | null) => void;
  fastTravelSignal?: number;
  interstellarTravelRequest?: InterstellarFastTravelRequest | null;
  onCommitInterstellarSystem?: (systemId: string, planetId: string | null) => void;
  resetTrailsSignal: number;
  captureScreenshotRef?: React.MutableRefObject<((filename?: string) => boolean) | null>;
  captureSnapshotDataUrlRef?: React.MutableRefObject<
    (() => { dataUrl: string; aspectRatio: number } | null) | null
  >;
  toggleVrSessionRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  toggleArSessionRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  onTelemetryUpdate: (
    simDays: number,
    telemetry: Record<string, LiveBodyTelemetry>,
    activeEclipses: ActiveEclipseTelemetry[]
  ) => void;
  onParallaxUpdate?: (telemetry: ParallaxLiveTelemetry) => void;
  onDopplerUpdate?: (summary: SystemDopplerSummary | null) => void;
  onWebXrStatusChange?: (status: WebXrStatusSnapshot) => void;
  onFastTravelComplete?: () => void;
  highlightedInteriorLayerId?: string | null;
  interiorJourneyDepthFrac?: number | null;
  onLagrangeThresholdEntries?: (entries: LagrangeThresholdEntryEvent[]) => void;
  onOpenLagrangePotentialSurface?: (pointId: LagrangeTargetId) => void;
  onSetSurfaceMaterialSource?: (source: SurfaceMaterialSource) => void;
  onSetBodyMaterialOverride?: (bodyId: string, source: SurfaceMaterialSource | null) => void;
  onClearBodyMaterialOverrides?: () => void;
  onEffectiveTimeScaleChange?: (effectiveSpeed: number, isTransitioning: boolean) => void;
  resonanceChainFilterMode?: ResonanceChainFilterMode;
  selectedResonanceChainLinkId?: string | null;
  hoveredResonanceChainLinkId?: string | null;
  onSelectResonanceChainLink?: (linkId: string | null) => void;
  onHoverResonanceChainLink?: (linkId: string | null) => void;
  onXrMenuAction?: (
    action: Exclude<XrMenuActionId, 'toggle-menu' | 'reset-view' | 'exit'>
  ) => void;
}

// Pre-allocated scratch math helpers (Zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();
const _goalTarget = new THREE.Vector3();
const _goalPos = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _projAxisX = new THREE.Vector3();
const _projAxisZ = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _quatA = new THREE.Quaternion();
const _trailDepthRange: TrailDepthDecayRange = { near: 15, far: 180 };
const _velDir = { x: 0, y: 0, z: 0 };
const _velTip = new THREE.Vector3();
const _xrCamWorldPos = new THREE.Vector3();
const _xrRayOrigin = new THREE.Vector3();
const _xrRayDir = new THREE.Vector3();
const _xrMat4 = new THREE.Matrix4();
const _arHitPos = new THREE.Vector3();
const _arAnchorVec = new THREE.Vector3();
const _ambientTargetColor = new THREE.Color();
const _isoCamPos = new THREE.Vector3();
const _isoCamTarget = new THREE.Vector3();
const _isoForward = new THREE.Vector3();
const _isoVeilColorA = new THREE.Color();
const _isoVeilColorB = new THREE.Color();
const _isoVeilColorMix = new THREE.Color();
const SOLAR_INITIAL_EPOCH_DAYS = 9836;
const J2000_EPOCH_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const _hemiSkyTargetColor = new THREE.Color();
const _hemiGroundTargetColor = new THREE.Color();
const _dirTargetColor = new THREE.Color();
const _dirTargetPos = new THREE.Vector3();
const _orbitDragPlaneHit = new THREE.Vector3();
const _starGlowParamsScratch: StarGlowShaderParams = {
  photosphereRadianceBoost: 1.28,
  photosphereLimbGlow: 0.58,
  chromosphereIntensity: 1.18,
  innerCoronaOpacity: 0.62,
  innerCoronaScaleMult: 4.4,
  outerHaloOpacity: 0.42,
  outerHaloScaleMult: 7.8,
  prominenceOpacity: 0.66,
  bloomStrength: 0.44,
  lensFlareMultiplier: 1.0,
  anamorphicMultiplier: 1.0,
  clusterGlowGain: 1.0,
  starfieldBrightness: 1.0,
};
const _flareResponseScratch: CameraAngleFlareResponse = {
  bloomStrength: 0.44,
  bloomRadius: 0.56,
  bloomThreshold: 0.89,
  flareBrightness: 0,
  flareScale: 0.65,
  diffractionWeight: 1,
  anamorphicWeight: 1,
  ghostWeight: 0,
  chromaticDispersion: 0.84,
  eclipticFactor: 0.8,
  edgeFade: 1,
};
const _clusterFlareResponseScratch: CameraAngleFlareResponse = {
  bloomStrength: 0,
  bloomRadius: 0.56,
  bloomThreshold: 0.89,
  flareBrightness: 0,
  flareScale: 0.5,
  diffractionWeight: 1,
  anamorphicWeight: 1,
  ghostWeight: 0,
  chromaticDispersion: 0.84,
  eclipticFactor: 0.8,
  edgeFade: 1,
};
const _clusterStarProj = new THREE.Vector3();
const _clusterStarDir = new THREE.Vector3();
const _galaxyPickVec = new THREE.Vector3();
const _galaxyWorldPos = new THREE.Vector3();
const _galaxyFocusPos = new THREE.Vector3();
const _galaxyDirScratch = new THREE.Vector3();
const _galaxyTanScratch = new THREE.Vector3();
const _GALAXY_PRIMARY_LABEL_IDS = new Set<string>([
  'gal-milky-way',
  'gal-lmc',
  'gal-smc',
  'gal-andromeda',
  'gal-triangulum',
  'gal-m81',
  'gal-m82',
  'gal-m104',
  'gal-cena',
  'gal-m87',
]);
const _flareEmittersScratch: StellarFlareEmitter[] = Array.from(
  { length: MAX_FLARE_STARS },
  () => ({
    uvX: 0.5,
    uvY: 0.5,
    brightness: 0,
    flareScale: 0.6,
    diffractionWeight: 1,
    anamorphicWeight: 1,
    ghostWeight: 0,
    chromaticDispersion: 0.85,
    angleRoll: 0,
    alignment: 0,
    eclipticFactor: 0.8,
    isPrimary: 0,
    coreHex: '#fff5d6',
    flareHex: '#fbbf24',
  })
);
const _clusterSlotScoresScratch = new Float32Array(MAX_FLARE_STARS);
const _clusterOpticsCache = new Map<
  string,
  { optics: LuminosityClassOpticalProfile; coreHex: string; flareHex: string }
>();

const EMPTY_STAR_CLUSTER_NODES: StarClusterNode[] = [];
const EMPTY_GALAXY_NODES: GalaxySceneNode[] = [];
const EMPTY_COSMIC_WEB_NODES: CosmicWebSceneNode[] = [];
const EMPTY_CUSTOM_SMALL_BODIES: CustomSmallBody[] = [];
const DEFAULT_GALAXY_SCREEN_POS = { x: 0, y: 0 };

export const OrreryViewport: React.FC<OrreryViewportProps> = ({
  system,
  allStarSystems = STAR_SYSTEMS,
  focusedBodyId,
  focusedMoonId = null,
  focusedParallaxStarId = null,
  onSelectBody,
  onSelectMoon,
  onSelectParallaxStar,
  onSelectHygStar,
  isPlaying,
  timeScaleDaysPerSec,
  simDaysRef,
  displaySettings,
  zenMode = false,
  discoveryMode = false,
  discoveryMatchIds,
  discoveryEsiMap,
  starClusterNodes = EMPTY_STAR_CLUSTER_NODES,
  starClusterVisibleIds = null,
  selectedClusterStarId = null,
  starClusterOptions = DEFAULT_STAR_CLUSTER_OPTIONS,
  aimClusterStarSignal = 0,
  onSelectClusterStar,
  onJumpToSystem,
  galaxyScaleMode = 'milky-way',
  galaxyNodes = EMPTY_GALAXY_NODES,
  galaxyVisibleIds = null,
  cosmicWebNodes = EMPTY_COSMIC_WEB_NODES,
  cosmicWebVisibleIds = null,
  selectedGalaxyId = null,
  enteredGalaxyId = null,
  selectedInteriorObjectId = null,
  interiorObjectDeepMode = false,
  selectedLandmarkId = null,
  selectedMilkyWayStructureId = null,
  selectedBlackHoleId = null,
  selectedCosmicWebId = null,
  galaxyLayerOptions = DEFAULT_GALAXY_LAYER_OPTIONS,
  galaxyFocusSignal = 0,
  galaxyZoomCommand = null,
  galaxyScreenPos = DEFAULT_GALAXY_SCREEN_POS,
  galaxyPositionMode = false,
  onChangeGalaxyScreenPos,
  onToggleGalaxyPositionMode,
  onGalaxyCameraDistanceChange,
  onSelectGalaxy,
  onEnterGalaxy,
  onSelectInteriorObject,
  onSelectLandmark,
  onSelectMilkyWayStructure,
  onSelectBlackHole,
  onSelectCosmicWeb,
  onChangeGalaxyScaleMode,
  onReturnToSolarSystem,
  selectedBeltAsteroidId = null,
  beltAsteroidCloseUp = false,
  beltAsteroidFocusSignal = 0,
  onSelectBeltAsteroid,
  selectedVoyagerId = null,
  voyagerFocusSignal = 0,
  onSelectVoyager,
  selectedNasaSpacecraftId = null,
  nasaSpacecraftFocusSignal = 0,
  onSelectNasaSpacecraft,
  customSmallBodies = EMPTY_CUSTOM_SMALL_BODIES,
  customBodyDraftPreview = null,
  selectedCustomBodyId = null,
  customBodyFocusSignal = 0,
  onSelectCustomBody,
  cameraViewMode,
  orbitSnap = false,
  cameraViewSignal,
  overviewSignal,
  focusSignal = 0,
  onEclipseDilationChange,
  fastTravelSignal = 0,
  interstellarTravelRequest = null,
  onCommitInterstellarSystem,
  resetTrailsSignal,
  captureScreenshotRef,
  captureSnapshotDataUrlRef,
  toggleVrSessionRef,
  toggleArSessionRef,
  onTelemetryUpdate,
  onParallaxUpdate,
  onDopplerUpdate,
  onWebXrStatusChange,
  onFastTravelComplete,
  onLagrangeThresholdEntries,
  onOpenLagrangePotentialSurface,
  onSetSurfaceMaterialSource,
  onSetBodyMaterialOverride,
  onClearBodyMaterialOverrides,
  onEffectiveTimeScaleChange,
  resonanceChainFilterMode = 'all',
  selectedResonanceChainLinkId = null,
  hoveredResonanceChainLinkId = null,
  onSelectResonanceChainLink,
  onHoverResonanceChainLink,
  highlightedInteriorLayerId = null,
  interiorJourneyDepthFrac = null,
  onXrMenuAction,
}) => {
  const {
    showCircularOrbits,
    showTrails,
    showSunEarthLagrange,
    showLagrangePath,
    showHaloOrbits,
    showHillSphere,
    showStabilityHeatmap,
    showHeliopause,
    showVoyagerTrajectories,
    showGravityAssist,
    showDopplerShift,
    parallaxView,
    showVelocityVectors,
    showAllVelocityVectors,
    showTidalForces,
    showResonances,
    showResonanceMap,
    showResonanceChains,
    showCollisionProximity,
    showSpectralClasses,
    showConstellations,
    showCelestialSphere,
    starClusterView,
    galaxyView,
    lightTravelDelay,
    lightDelayScale,
    surfaceColorMode,
    surfaceMaterialSource,
    bodyMaterialOverrides,
    showPlanetInterior,
    vrEnvironment,
    vrEnvironmentDesktopPreview,
  } = displaySettings;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelsLayerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const gravityAssistBadgeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const gravityAssistTitleRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const gravityAssistMetricsRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const gravityAssistTargetIdsRef = useRef<Array<string | null>>([null, null]);
  const lightDelayBadgeRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const dopplerBadgeRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const moonLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const parallaxLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lagrangeLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sunEarthLagrangeLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const heliopauseLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const voyagerLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const voyagerAuSpanRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const nasaSpacecraftLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const customBodyLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const customBodyAuSpanRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const zodiacLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const constellationStarLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const skyOrientationFacingRef = useRef<HTMLSpanElement | null>(null);
  const celestialMarkerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const starClusterLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const galaxyLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const galaxyInteriorLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const cosmicWebLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mwLandmarkLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mwBlackHoleLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mwArmLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hoveredGalacticTargetRef = useRef<{
    kind:
      | 'galaxy'
      | 'landmark'
      | 'black-hole'
      | 'cosmic-web'
      | 'galaxy-interior-object'
      | 'mw-structure';
    id: string;
  } | null>(null);
  const resonanceLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const resonanceSepRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const resonanceMapLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const resonanceChainLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const proximityLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const proximityDistRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const proximityHillRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const proximityDotRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const spectralClassBadgeRef = useRef<HTMLButtonElement | null>(null);
  const rotationBadgeRef = useRef<HTMLDivElement | null>(null);
  const rotationTextRef = useRef<HTMLSpanElement | null>(null);
  const hillSphereLabelRef = useRef<HTMLDivElement | null>(null);
  const hillRadiusTextRef = useRef<HTMLSpanElement | null>(null);
  const hillStabilityBadgeRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorRef = useRef<HTMLDivElement | null>(null);
  const hillReticleRef = useRef<HTMLDivElement | null>(null);
  const hillCursorSwatchRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorNameRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorSubtitleRef = useRef<HTMLDivElement | null>(null);
  const hillCursorRocheVolRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorRocheRadRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorSoiRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorSoiSubRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorHillRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorHillSubRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorLimitRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorMassRatioRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorStabilityRowRef = useRef<HTMLDivElement | null>(null);
  const hillCursorStabilityPctRef = useRef<HTMLSpanElement | null>(null);
  const hillCursorStabilityFillRef = useRef<HTMLDivElement | null>(null);
  const hoverCursorStateRef = useRef<{
    bodyId: string;
    moonId?: string;
    relX: number;
    relY: number;
    source: 'canvas' | 'label';
  } | null>(null);
  const lagrangeTooltipRef = useRef<HTMLDivElement | null>(null);
  const lagrangeTooltipPointIdRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipRoleRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipPairRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipStabilityRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipStabilityDetailRef = useRef<HTMLDivElement | null>(null);
  const lagrangeTooltipPrimaryLabelRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipPrimaryAURef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipPrimaryKmRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipSecondaryRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipJacobiRef = useRef<HTMLSpanElement | null>(null);
  const lagrangeTooltipHintRef = useRef<HTMLDivElement | null>(null);
  const hoveredLagrangeRef = useRef<{
    pointId: LagrangeTargetId;
    overlaySource: 'path' | 'sun-earth' | 'lagrange';
    relX: number;
    relY: number;
    source: 'canvas' | 'label';
  } | null>(null);
  const lagrangeTooltipHoveredRef = useRef<boolean>(false);
  const lagrangeTooltipHideTimerRef = useRef<number | null>(null);
  const lagrangeCsvResetTimerRef = useRef<number | null>(null);
  const [lagrangeCsvExported, setLagrangeCsvExported] = useState(false);
  const lagrangeExportContextRef = useRef<{
    system: StarSystemData;
    planet: CelestialBodyData;
    targetId: LagrangeTargetId;
    muVis: number;
    departureRadiusNorm: number;
    instantaneousSeparationAU: number;
    currentOrbitalVelocityKmS?: number;
    timeScaleDaysPerSec: number;
    isPlaying: boolean;
    gravityAssistEnabled?: boolean;
  } | null>(null);

  const cancelLagrangeTooltipHide = () => {
    if (lagrangeTooltipHideTimerRef.current !== null) {
      window.clearTimeout(lagrangeTooltipHideTimerRef.current);
      lagrangeTooltipHideTimerRef.current = null;
    }
  };

  const scheduleLagrangeTooltipHide = (source: 'canvas' | 'label') => {
    if (lagrangeTooltipHoveredRef.current) return;
    if (lagrangeTooltipHideTimerRef.current !== null) return;
    lagrangeTooltipHideTimerRef.current = window.setTimeout(() => {
      lagrangeTooltipHideTimerRef.current = null;
      if (lagrangeTooltipHoveredRef.current) return;
      if (hoveredLagrangeRef.current?.source === source) {
        hoveredLagrangeRef.current = null;
        setLagrangeCsvExported(false);
      }
    }, 280);
  };

  const handleExportLagrangeTrajectoryCsv = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ctx = lagrangeExportContextRef.current;
    if (!ctx) return;

    const csvText = buildLagrangeManeuverTrajectoryCsv({
      system: ctx.system,
      planet: ctx.planet,
      targetId: ctx.targetId,
      muVis: ctx.muVis,
      departureRadiusNorm: ctx.departureRadiusNorm,
      instantaneousSeparationAU: ctx.instantaneousSeparationAU,
      currentOrbitalVelocityKmS: ctx.currentOrbitalVelocityKmS,
      timeScaleDaysPerSec: ctx.timeScaleDaysPerSec,
      isPlaying: ctx.isPlaying,
      gravityAssistEnabled: ctx.gravityAssistEnabled,
    });
    const filename = buildLagrangeManeuverCsvFilename(
      ctx.system.id,
      ctx.planet.id,
      ctx.targetId
    );
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setLagrangeCsvExported(true);
    if (lagrangeCsvResetTimerRef.current !== null) {
      window.clearTimeout(lagrangeCsvResetTimerRef.current);
    }
    lagrangeCsvResetTimerRef.current = window.setTimeout(() => {
      lagrangeCsvResetTimerRef.current = null;
      setLagrangeCsvExported(false);
    }, 1600);
  };
  const ghostTooltipRef = useRef<HTMLDivElement | null>(null);
  const ghostTooltipRouteRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipProfileRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipSimRateRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipArrivalMainRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipArrivalEtaRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipProgressFillRef = useRef<HTMLDivElement | null>(null);
  const ghostTooltipProgressPctRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipMissionTofRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipMissionRemRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipVelocityRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipDeltaVRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipThrustRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipAssistRowRef = useRef<HTMLDivElement | null>(null);
  const ghostTooltipAssistTextRef = useRef<HTMLSpanElement | null>(null);
  const ghostTooltipProxRowRef = useRef<HTMLDivElement | null>(null);
  const ghostTooltipProxTextRef = useRef<HTMLSpanElement | null>(null);
  const hoveredGhostPathRef = useRef<{
    relX: number;
    relY: number;
    source: 'canvas' | 'hud';
  } | null>(null);
  const velocityLabelRef = useRef<HTMLDivElement | null>(null);
  const velocityTextRef = useRef<HTMLSpanElement | null>(null);
  const allVelLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const allVelTextRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const tidalStarLabelRef = useRef<HTMLDivElement | null>(null);
  const tidalStarTextRef = useRef<HTMLSpanElement | null>(null);
  const tidalMoonLabelRef = useRef<HTMLDivElement | null>(null);
  const tidalMoonTextRef = useRef<HTMLSpanElement | null>(null);
  const ghostThrustLabelRef = useRef<HTMLDivElement | null>(null);
  const ghostThrustTextRef = useRef<HTMLSpanElement | null>(null);
  const ghostFlybyLabelRef = useRef<HTMLDivElement | null>(null);
  const ghostFlybyTextRef = useRef<HTMLSpanElement | null>(null);
  const ghostProxLabelRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const ghostProxTextRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const labelPointerHandledRef = useRef<boolean>(false);
  const captureHandlerRef = useRef(captureScreenshotRef);
  captureHandlerRef.current = captureScreenshotRef;
  const snapshotDataUrlHandlerRef = useRef(captureSnapshotDataUrlRef);
  snapshotDataUrlHandlerRef.current = captureSnapshotDataUrlRef;
  const vrToggleHandlerRef = useRef(toggleVrSessionRef);
  vrToggleHandlerRef.current = toggleVrSessionRef;
  const arToggleHandlerRef = useRef(toggleArSessionRef);
  arToggleHandlerRef.current = toggleArSessionRef;
  const [contextLost, setContextLost] = useState(false);
  const [activeResonances, setActiveResonances] = useState<ActiveResonanceSnapshot[]>([]);
  const [activeProximities, setActiveProximities] = useState<ActiveProximitySnapshot[]>([]);
  const [ghostBufferAlerts, setGhostBufferAlerts] = useState<GhostPathProximityAlert[]>([]);
  const [tidalTelemetry, setTidalTelemetry] = useState<TidalForcesLiveSnapshot | null>(null);
  const [selectedSunEarthLPoint, setSelectedSunEarthLPoint] = useState<SunEarthLagrangeId | null>(null);
  const selectedSunEarthLPointRef = useRef<SunEarthLagrangeId | null>(null);
  selectedSunEarthLPointRef.current = selectedSunEarthLPoint;
  const [lagrangePathFilter, setLagrangePathFilter] = useState<LagrangePathFilterMode>('all');
  const lagrangePathFilterRef = useRef<LagrangePathFilterMode>('all');
  lagrangePathFilterRef.current = lagrangePathFilter;
  const [selectedLagrangeTarget, setSelectedLagrangeTarget] = useState<LagrangeTargetId | null>('L2');
  const selectedLagrangeTargetRef = useRef<LagrangeTargetId | null>('L2');
  selectedLagrangeTargetRef.current = selectedLagrangeTarget;
  const [gravityAssistEnabled, setGravityAssistEnabled] = useState<boolean>(false);
  const gravityAssistEnabledRef = useRef<boolean>(false);
  gravityAssistEnabledRef.current = gravityAssistEnabled;
  const [haloPointFilter, setHaloPointFilter] = useState<HaloPointFilterMode>('all');
  const haloPointFilterRef = useRef<HaloPointFilterMode>('all');
  haloPointFilterRef.current = haloPointFilter;
  const [haloFamilyBranch, setHaloFamilyBranch] = useState<HaloFamilyBranch>('both');
  const haloFamilyBranchRef = useRef<HaloFamilyBranch>('both');
  haloFamilyBranchRef.current = haloFamilyBranch;
  const [haloPlanetOverrideId, setHaloPlanetOverrideId] = useState<string | null>(null);
  const haloPlanetOverrideIdRef = useRef<string | null>(null);
  haloPlanetOverrideIdRef.current = haloPlanetOverrideId;
  const haloLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const gravityAssistPaths = useMemo(
    () => getGravityAssistPathsForSystem(system),
    [system]
  );
  const [selectedGravityAssistPathId, setSelectedGravityAssistPathId] = useState<string | null>(
    () => getGravityAssistPathsForSystem(system)[0]?.id ?? null
  );
  const selectedGravityAssistPathIdRef = useRef<string | null>(selectedGravityAssistPathId);
  selectedGravityAssistPathIdRef.current = selectedGravityAssistPathId;

  useEffect(() => {
    setSelectedGravityAssistPathId((prev) => {
      if (prev && gravityAssistPaths.some((p) => p.id === prev)) return prev;
      return gravityAssistPaths[0]?.id ?? null;
    });
  }, [gravityAssistPaths]);

  // Latest props mirrored in refs so WebGL scene never tears down on UI state changes
  const propsRef = useRef({
    system,
    allStarSystems,
    focusedBodyId,
    focusedMoonId,
    focusedParallaxStarId,
    onSelectBody,
    onSelectMoon,
    onSelectParallaxStar,
    onSelectHygStar,
    isPlaying,
    timeScaleDaysPerSec,
    displaySettings,
    zenMode,
    discoveryMode,
    discoveryMatchIds,
    discoveryEsiMap,
    starClusterVisibleIds,
    selectedClusterStarId,
    starClusterOptions,
    galaxyScaleMode,
    galaxyVisibleIds,
    cosmicWebVisibleIds,
    selectedGalaxyId,
    enteredGalaxyId,
    selectedInteriorObjectId,
    interiorObjectDeepMode,
    selectedLandmarkId,
    selectedMilkyWayStructureId,
    selectedBlackHoleId,
    selectedCosmicWebId,
    galaxyLayerOptions,
    galaxyScreenPos,
    galaxyPositionMode,
    onChangeGalaxyScreenPos,
    onGalaxyCameraDistanceChange,
    onSelectGalaxy,
    onEnterGalaxy,
    onSelectInteriorObject,
    onSelectLandmark,
    onSelectMilkyWayStructure,
    onSelectBlackHole,
    onSelectCosmicWeb,
    onChangeGalaxyScaleMode,
    onReturnToSolarSystem,
    selectedBeltAsteroidId,
    beltAsteroidCloseUp,
    onSelectBeltAsteroid,
    selectedVoyagerId,
    onSelectVoyager,
    selectedNasaSpacecraftId,
    onSelectNasaSpacecraft,
    customSmallBodies,
    customBodyDraftPreview,
    selectedCustomBodyId,
    onSelectCustomBody,
    cameraViewMode,
    orbitSnap,
    onEclipseDilationChange,
    onTelemetryUpdate,
    onParallaxUpdate,
    onDopplerUpdate,
    onWebXrStatusChange,
    onFastTravelComplete,
    onCommitInterstellarSystem,
    onLagrangeThresholdEntries,
    onEffectiveTimeScaleChange,
    resonanceChainFilterMode,
    selectedResonanceChainLinkId,
    hoveredResonanceChainLinkId,
    highlightedInteriorLayerId,
    interiorJourneyDepthFrac,
    onXrMenuAction,
  });
  propsRef.current = {
    system,
    allStarSystems,
    focusedBodyId,
    focusedMoonId,
    focusedParallaxStarId,
    onSelectBody,
    onSelectMoon,
    onSelectParallaxStar,
    onSelectHygStar,
    isPlaying,
    timeScaleDaysPerSec,
    displaySettings,
    zenMode,
    discoveryMode,
    discoveryMatchIds,
    discoveryEsiMap,
    starClusterVisibleIds,
    selectedClusterStarId,
    starClusterOptions,
    galaxyScaleMode,
    galaxyVisibleIds,
    cosmicWebVisibleIds,
    selectedGalaxyId,
    enteredGalaxyId,
    selectedInteriorObjectId,
    interiorObjectDeepMode,
    selectedLandmarkId,
    selectedMilkyWayStructureId,
    selectedBlackHoleId,
    selectedCosmicWebId,
    galaxyLayerOptions,
    galaxyScreenPos,
    galaxyPositionMode,
    onChangeGalaxyScreenPos,
    onGalaxyCameraDistanceChange,
    onSelectGalaxy,
    onEnterGalaxy,
    onSelectInteriorObject,
    onSelectLandmark,
    onSelectMilkyWayStructure,
    onSelectBlackHole,
    onSelectCosmicWeb,
    onChangeGalaxyScaleMode,
    onReturnToSolarSystem,
    selectedBeltAsteroidId,
    beltAsteroidCloseUp,
    onSelectBeltAsteroid,
    selectedVoyagerId,
    onSelectVoyager,
    selectedNasaSpacecraftId,
    onSelectNasaSpacecraft,
    customSmallBodies,
    customBodyDraftPreview,
    selectedCustomBodyId,
    onSelectCustomBody,
    cameraViewMode,
    orbitSnap,
    onEclipseDilationChange,
    onTelemetryUpdate,
    onParallaxUpdate,
    onDopplerUpdate,
    onWebXrStatusChange,
    onFastTravelComplete,
    onCommitInterstellarSystem,
    onLagrangeThresholdEntries,
    onEffectiveTimeScaleChange,
    resonanceChainFilterMode,
    selectedResonanceChainLinkId,
    hoveredResonanceChainLinkId,
    highlightedInteriorLayerId,
    interiorJourneyDepthFrac,
    onXrMenuAction,
  };

  // Trigger flags read by the animation loop
  const systemChangeRef = useRef<StarSystemData | null>(null);
  const resetTrailsPendingRef = useRef<boolean>(false);
  const cameraFlightRef = useRef(createCameraFlightState());
  const interstellarStateRef = useRef(createInterstellarTransitionState());
  const pendingInterstellarReqRef = useRef<InterstellarFastTravelRequest | null>(null);
  const cancelInterstellarPendingRef = useRef<boolean>(false);
  const interstellarVeilRef = useRef<HTMLDivElement | null>(null);
  const orbitPhaseOffsetsRef = useRef<Record<string, number>>({});
  const [orbitPhaseHud, setOrbitPhaseHud] = useState<{
    draggingBodyId: string | null;
    draggingBodyName: string;
    draggingOffsetDeg: number;
    draggingLongitudeDeg: number;
    shiftedBodies: Array<{ id: string; name: string; offsetDeg: number }>;
  }>({
    draggingBodyId: null,
    draggingBodyName: '',
    draggingOffsetDeg: 0,
    draggingLongitudeDeg: 0,
    shiftedBodies: [],
  });

  const handleResetOrbitPhases = () => {
    for (const p of system.planets) {
      delete orbitPhaseOffsetsRef.current[p.id];
    }
    resetTrailsPendingRef.current = true;
    setOrbitPhaseHud({
      draggingBodyId: null,
      draggingBodyName: '',
      draggingOffsetDeg: 0,
      draggingLongitudeDeg: 0,
      shiftedBodies: [],
    });
  };

  const prevSystemIdRef = useRef<string>(system.id);
  const prevFocusedIdRef = useRef<string | null>(focusedBodyId);
  const prevFocusedMoonIdRef = useRef<string | null>(focusedMoonId);
  const prevFocusedParallaxStarIdRef = useRef<string | null>(focusedParallaxStarId);
  const prevParallaxViewRef = useRef<boolean>(parallaxView);
  const prevOverviewSignalRef = useRef<number>(overviewSignal);
  const prevFocusSignalRef = useRef<number>(focusSignal);
  const prevFastTravelSignalRef = useRef<number>(fastTravelSignal);
  const prevCameraViewModeRef = useRef<CameraViewMode>(cameraViewMode);
  const prevCameraViewSignalRef = useRef<number>(cameraViewSignal);
  const prevResetTrailsSignalRef = useRef<number>(resetTrailsSignal);
  const prevShowTrailsRef = useRef<boolean>(showTrails);
  const prevShowHillSphereRef = useRef<boolean>(showHillSphere);
  const prevShowHeliopauseRef = useRef<boolean>(showHeliopause);
  const prevShowVoyagerRef = useRef<boolean>(showVoyagerTrajectories);
  const prevVoyagerFocusSignalRef = useRef<number>(voyagerFocusSignal);
  const pendingVoyagerFocusRef = useRef<VoyagerId | 'overview' | null>(null);
  const prevNasaSpacecraftFocusSignalRef = useRef<number>(nasaSpacecraftFocusSignal);
  const pendingNasaSpacecraftFocusRef = useRef<NasaSpacecraftId | null>(null);
  const prevCustomBodyFocusSignalRef = useRef<number>(customBodyFocusSignal);
  const pendingCustomBodyFocusRef = useRef<string | null>(null);
  const prevShowVelocityVectorsRef = useRef<boolean>(showVelocityVectors);
  const prevShowTidalForcesRef = useRef<boolean>(showTidalForces);
  const prevShowPlanetInteriorRef = useRef<boolean>(showPlanetInterior);
  const prevAimClusterSignalRef = useRef<number>(aimClusterStarSignal);
  const prevStarClusterViewRef = useRef<boolean>(starClusterView);
  const prevGalaxyViewRef = useRef<boolean>(galaxyView);
  const prevGalaxyScaleModeRef = useRef<CosmicScaleMode>(galaxyScaleMode);
  const prevGalaxyFocusSignalRef = useRef<number>(galaxyFocusSignal);
  const prevSelectedGalaxyIdRef = useRef<string | null>(selectedGalaxyId);
  const prevEnteredGalaxyIdRef = useRef<string | null>(enteredGalaxyId);
  const prevSelectedInteriorObjectIdRef = useRef<string | null>(selectedInteriorObjectId);
  const prevInteriorObjectDeepModeRef = useRef<boolean>(interiorObjectDeepMode);
  const prevSelectedLandmarkIdRef = useRef<string | null>(selectedLandmarkId);
  const prevSelectedMwStructureIdRef = useRef<string | null>(selectedMilkyWayStructureId);
  const prevSelectedBlackHoleIdRef = useRef<string | null>(selectedBlackHoleId);
  const prevSelectedCosmicWebIdRef = useRef<string | null>(selectedCosmicWebId);
  const pendingGalaxyCameraRef = useRef<{
    kind:
      | 'overview'
      | 'galaxy'
      | 'landmark'
      | 'black-hole'
      | 'cosmic-web'
      | 'galaxy-interior-overview'
      | 'galaxy-interior-object'
      | 'mw-structure';
    scaleMode: CosmicScaleMode;
    targetId: string | null;
    deepMode?: boolean;
  } | null>(null);
  const pendingGalaxyZoomRef = useRef<GalaxyZoomCommand | null>(null);
  const prevGalaxyZoomIdRef = useRef<number>(0);
  const pendingBeltAsteroidFocusRef = useRef<{ instanceId: number; closeUp: boolean } | null>(null);
  const prevBeltAsteroidIdRef = useRef<number | null>(selectedBeltAsteroidId);
  const prevBeltAsteroidCloseUpRef = useRef<boolean>(beltAsteroidCloseUp);
  const prevBeltAsteroidFocusSignalRef = useRef<number>(beltAsteroidFocusSignal);

  useEffect(() => {
    if (prevSystemIdRef.current !== system.id) {
      prevSystemIdRef.current = system.id;
      systemChangeRef.current = system;
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
      const shiftedBodies = system.planets
        .map((p) => ({
          id: p.id,
          name: p.name,
          offsetDeg: orbitPhaseOffsetsRef.current[p.id] ?? 0,
        }))
        .filter((item) => Math.abs(item.offsetDeg) >= 0.05);
      setOrbitPhaseHud({
        draggingBodyId: null,
        draggingBodyName: '',
        draggingOffsetDeg: 0,
        draggingLongitudeDeg: 0,
        shiftedBodies,
      });
      setHaloPlanetOverrideId(null);
    }
  }, [system]);

  useEffect(() => {
    if (interstellarTravelRequest) {
      if (interstellarTravelRequest.id !== interstellarStateRef.current.requestId) {
        cancelInterstellarPendingRef.current = false;
        pendingInterstellarReqRef.current = interstellarTravelRequest;
      }
    } else if (interstellarStateRef.current.active) {
      pendingInterstellarReqRef.current = null;
      cancelInterstellarPendingRef.current = true;
    }
  }, [interstellarTravelRequest]);

  useEffect(() => {
    const isFastTravelTrigger = prevFastTravelSignalRef.current !== fastTravelSignal;
    if (
      prevFocusedIdRef.current !== focusedBodyId ||
      prevFocusedMoonIdRef.current !== focusedMoonId ||
      prevFocusSignalRef.current !== focusSignal ||
      isFastTravelTrigger
    ) {
      prevFocusedIdRef.current = focusedBodyId;
      prevFocusedMoonIdRef.current = focusedMoonId;
      prevFocusSignalRef.current = focusSignal;
      prevFastTravelSignalRef.current = fastTravelSignal;
      // Do not overwrite the active Phase 3 interstellar arrival when midpoint commit updates focusedBodyId
      const iso = interstellarStateRef.current;
      if (
        !isFastTravelTrigger &&
        iso.active &&
        iso.swapped &&
        focusedBodyId === iso.targetPlanetId &&
        focusedMoonId === null
      ) {
        return;
      }
      cameraFlightRef.current.flightKind = 'interplanetary';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.isFastTravel = isFastTravelTrigger;
      cameraFlightRef.current.pendingInit = true;
    }
  }, [focusedBodyId, focusedMoonId, focusSignal, fastTravelSignal]);

  useEffect(() => {
    const starChanged = prevFocusedParallaxStarIdRef.current !== focusedParallaxStarId;
    const toggledWhileFocused =
      prevParallaxViewRef.current !== parallaxView && Boolean(focusedParallaxStarId);
    if (starChanged || toggledWhileFocused) {
      prevFocusedParallaxStarIdRef.current = focusedParallaxStarId;
      prevParallaxViewRef.current = parallaxView;
      cameraFlightRef.current.flightKind = 'interplanetary';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
    } else {
      prevParallaxViewRef.current = parallaxView;
    }
  }, [focusedParallaxStarId, parallaxView]);

  useEffect(() => {
    if (prevOverviewSignalRef.current !== overviewSignal) {
      prevOverviewSignalRef.current = overviewSignal;
      cameraFlightRef.current.flightKind = 'interplanetary';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
    }
  }, [overviewSignal]);

  useEffect(() => {
    if (
      prevCameraViewModeRef.current !== cameraViewMode ||
      prevCameraViewSignalRef.current !== cameraViewSignal
    ) {
      prevCameraViewModeRef.current = cameraViewMode;
      prevCameraViewSignalRef.current = cameraViewSignal;
      cameraFlightRef.current.flightKind = 'interplanetary';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
    }
  }, [cameraViewMode, cameraViewSignal]);

  const prevOrbitSnapRef = useRef<boolean>(orbitSnap);
  useEffect(() => {
    if (prevOrbitSnapRef.current !== orbitSnap) {
      prevOrbitSnapRef.current = orbitSnap;
      if (orbitSnap) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [orbitSnap]);

  useEffect(() => {
    if (prevAimClusterSignalRef.current !== aimClusterStarSignal) {
      prevAimClusterSignalRef.current = aimClusterStarSignal;
      if (selectedClusterStarId) {
        const targetNode = starClusterNodes.find(
          (n) => n.star.id === selectedClusterStarId && !n.isCurrentOrigin
        );
        if (targetNode) {
          // Place camera opposite the target star bearing so we look across the active system toward that neighbor star
          const standoff = Math.max(system.orreryOuterRadius * 1.12, 46);
          const camX = -targetNode.dirX * standoff;
          const camY = THREE.MathUtils.clamp(-targetNode.dirY * standoff * 0.72 + standoff * 0.24, -standoff * 0.65, standoff * 0.78);
          const camZ = -targetNode.dirZ * standoff;
          cameraFlightRef.current.customGoalTarget.set(
            targetNode.dirX * 14,
            targetNode.dirY * 14,
            targetNode.dirZ * 14
          );
          cameraFlightRef.current.customGoalPos.set(camX, camY, camZ);
          cameraFlightRef.current.useCustomGoal = true;
          cameraFlightRef.current.pendingInit = true;
        }
      }
    }
  }, [aimClusterStarSignal, selectedClusterStarId, starClusterNodes, system.orreryOuterRadius]);

  useEffect(() => {
    if (!prevStarClusterViewRef.current && starClusterView && !focusedBodyId) {
      // Gently pull back slightly to overview when enabling Star Cluster View for an expansive view
      const [dx, dy, dz] = system.defaultCameraPos;
      cameraFlightRef.current.customGoalTarget.set(0, 0, 0);
      cameraFlightRef.current.customGoalPos.set(dx * 1.18, dy * 1.2, dz * 1.18);
      cameraFlightRef.current.flightKind = 'scale-shift';
      cameraFlightRef.current.useCustomGoal = true;
      cameraFlightRef.current.pendingInit = true;
    } else if (prevStarClusterViewRef.current && !starClusterView && !galaxyView) {
      // Smoothly dive back from interstellar Star Cluster view into interplanetary star-system framing
      cameraFlightRef.current.flightKind = 'scale-shift';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
    }
    prevStarClusterViewRef.current = starClusterView;
  }, [starClusterView, galaxyView, focusedBodyId, system.defaultCameraPos]);

  useEffect(() => {
    const enteredGalaxyView = !prevGalaxyViewRef.current && galaxyView;
    const exitedGalaxyView = prevGalaxyViewRef.current && !galaxyView;
    const scaleChanged = prevGalaxyScaleModeRef.current !== galaxyScaleMode;
    const focusTriggered = prevGalaxyFocusSignalRef.current !== galaxyFocusSignal;
    const galaxyChanged = prevSelectedGalaxyIdRef.current !== selectedGalaxyId;
    const enteredIdChanged = prevEnteredGalaxyIdRef.current !== enteredGalaxyId;
    const interiorObjChanged = prevSelectedInteriorObjectIdRef.current !== selectedInteriorObjectId;
    const interiorDeepChanged = prevInteriorObjectDeepModeRef.current !== interiorObjectDeepMode;
    const landmarkChanged = prevSelectedLandmarkIdRef.current !== selectedLandmarkId;
    const mwStructureChanged = prevSelectedMwStructureIdRef.current !== selectedMilkyWayStructureId;
    const blackHoleChanged = prevSelectedBlackHoleIdRef.current !== selectedBlackHoleId;
    const cosmicWebChanged = prevSelectedCosmicWebIdRef.current !== selectedCosmicWebId;

    prevGalaxyViewRef.current = galaxyView;
    prevGalaxyScaleModeRef.current = galaxyScaleMode;
    prevGalaxyFocusSignalRef.current = galaxyFocusSignal;
    prevSelectedGalaxyIdRef.current = selectedGalaxyId;
    prevEnteredGalaxyIdRef.current = enteredGalaxyId;
    prevSelectedInteriorObjectIdRef.current = selectedInteriorObjectId;
    prevInteriorObjectDeepModeRef.current = interiorObjectDeepMode;
    prevSelectedLandmarkIdRef.current = selectedLandmarkId;
    prevSelectedMwStructureIdRef.current = selectedMilkyWayStructureId;
    prevSelectedBlackHoleIdRef.current = selectedBlackHoleId;
    prevSelectedCosmicWebIdRef.current = selectedCosmicWebId;

    if (exitedGalaxyView) {
      pendingGalaxyCameraRef.current = null;
      cameraFlightRef.current.flightKind = 'scale-shift';
      cameraFlightRef.current.useCustomGoal = false;
      cameraFlightRef.current.pendingInit = true;
      return;
    }

    if (!galaxyView) return;

    if (enteredGalaxyId && (enteredIdChanged || enteredGalaxyView)) {
      pendingGalaxyCameraRef.current = selectedInteriorObjectId
        ? {
            kind: 'galaxy-interior-object',
            scaleMode: galaxyScaleMode,
            targetId: selectedInteriorObjectId,
            deepMode: interiorObjectDeepMode,
          }
        : {
            kind: 'galaxy-interior-overview',
            scaleMode: galaxyScaleMode,
            targetId: enteredGalaxyId,
          };
      return;
    }

    if (enteredGalaxyId && (focusTriggered || interiorObjChanged || interiorDeepChanged)) {
      pendingGalaxyCameraRef.current = selectedInteriorObjectId
        ? {
            kind: 'galaxy-interior-object',
            scaleMode: galaxyScaleMode,
            targetId: selectedInteriorObjectId,
            deepMode: interiorObjectDeepMode,
          }
        : {
            kind: 'galaxy-interior-overview',
            scaleMode: galaxyScaleMode,
            targetId: enteredGalaxyId,
          };
      return;
    }

    if (enteredGalaxyView || scaleChanged || enteredIdChanged) {
      pendingGalaxyCameraRef.current = {
        kind: 'overview',
        scaleMode: galaxyScaleMode,
        targetId: null,
      };
    } else if (
      focusTriggered ||
      galaxyChanged ||
      landmarkChanged ||
      mwStructureChanged ||
      blackHoleChanged ||
      cosmicWebChanged
    ) {
      if (galaxyScaleMode === 'milky-way') {
        if (selectedBlackHoleId) {
          pendingGalaxyCameraRef.current = {
            kind: 'black-hole',
            scaleMode: 'milky-way',
            targetId: selectedBlackHoleId,
          };
        } else if (selectedMilkyWayStructureId) {
          pendingGalaxyCameraRef.current = {
            kind: 'mw-structure',
            scaleMode: 'milky-way',
            targetId: selectedMilkyWayStructureId,
          };
        } else if (selectedLandmarkId) {
          pendingGalaxyCameraRef.current = {
            kind: 'landmark',
            scaleMode: 'milky-way',
            targetId: selectedLandmarkId,
          };
        } else {
          pendingGalaxyCameraRef.current = {
            kind: 'overview',
            scaleMode: 'milky-way',
            targetId: null,
          };
        }
      } else if (galaxyScaleMode === 'cosmic-web') {
        pendingGalaxyCameraRef.current = selectedCosmicWebId
          ? { kind: 'cosmic-web', scaleMode: 'cosmic-web', targetId: selectedCosmicWebId }
          : { kind: 'overview', scaleMode: 'cosmic-web', targetId: null };
      } else {
        pendingGalaxyCameraRef.current = selectedGalaxyId
          ? { kind: 'galaxy', scaleMode: 'local-group', targetId: selectedGalaxyId }
          : { kind: 'overview', scaleMode: 'local-group', targetId: null };
      }
    }
  }, [
    galaxyView,
    galaxyScaleMode,
    selectedGalaxyId,
    enteredGalaxyId,
    selectedInteriorObjectId,
    interiorObjectDeepMode,
    selectedLandmarkId,
    selectedMilkyWayStructureId,
    selectedBlackHoleId,
    selectedCosmicWebId,
    galaxyFocusSignal,
  ]);

  useEffect(() => {
    const idChanged = prevBeltAsteroidIdRef.current !== selectedBeltAsteroidId;
    const closeUpChanged = prevBeltAsteroidCloseUpRef.current !== beltAsteroidCloseUp;
    const sigChanged = prevBeltAsteroidFocusSignalRef.current !== beltAsteroidFocusSignal;
    prevBeltAsteroidIdRef.current = selectedBeltAsteroidId;
    prevBeltAsteroidCloseUpRef.current = beltAsteroidCloseUp;
    prevBeltAsteroidFocusSignalRef.current = beltAsteroidFocusSignal;
    if (selectedBeltAsteroidId !== null && (idChanged || closeUpChanged || sigChanged)) {
      pendingBeltAsteroidFocusRef.current = {
        instanceId: selectedBeltAsteroidId,
        closeUp: beltAsteroidCloseUp,
      };
    } else if (selectedBeltAsteroidId === null && idChanged) {
      pendingBeltAsteroidFocusRef.current = null;
    }
  }, [selectedBeltAsteroidId, beltAsteroidCloseUp, beltAsteroidFocusSignal]);

  useEffect(() => {
    if (!galaxyView || !galaxyZoomCommand) return;
    if (galaxyZoomCommand.id !== prevGalaxyZoomIdRef.current) {
      prevGalaxyZoomIdRef.current = galaxyZoomCommand.id;
      pendingGalaxyZoomRef.current = galaxyZoomCommand;
    }
  }, [galaxyView, galaxyZoomCommand]);

  useEffect(() => {
    const toggledOn = !prevShowVoyagerRef.current && showVoyagerTrajectories;
    const focusChanged = prevVoyagerFocusSignalRef.current !== voyagerFocusSignal;
    prevShowVoyagerRef.current = showVoyagerTrajectories;
    prevVoyagerFocusSignalRef.current = voyagerFocusSignal;

    if (!showVoyagerTrajectories || system.id !== 'solar' || galaxyView || starClusterView) {
      return;
    }
    if (focusChanged && selectedVoyagerId) {
      pendingVoyagerFocusRef.current = selectedVoyagerId;
    } else if (toggledOn && !focusedBodyId) {
      pendingVoyagerFocusRef.current = 'overview';
    }
  }, [
    showVoyagerTrajectories,
    voyagerFocusSignal,
    selectedVoyagerId,
    system.id,
    galaxyView,
    starClusterView,
    focusedBodyId,
  ]);

  useEffect(() => {
    const focusChanged = prevCustomBodyFocusSignalRef.current !== customBodyFocusSignal;
    prevCustomBodyFocusSignalRef.current = customBodyFocusSignal;
    if (!focusChanged || !selectedCustomBodyId || galaxyView || starClusterView) {
      return;
    }
    pendingCustomBodyFocusRef.current = selectedCustomBodyId;
  }, [customBodyFocusSignal, selectedCustomBodyId, galaxyView, starClusterView]);

  useEffect(() => {
    const focusChanged =
      prevNasaSpacecraftFocusSignalRef.current !== nasaSpacecraftFocusSignal;
    prevNasaSpacecraftFocusSignalRef.current = nasaSpacecraftFocusSignal;
    if (
      !focusChanged ||
      !selectedNasaSpacecraftId ||
      system.id !== 'solar' ||
      galaxyView ||
      starClusterView
    ) {
      return;
    }
    pendingNasaSpacecraftFocusRef.current = selectedNasaSpacecraftId;
  }, [
    nasaSpacecraftFocusSignal,
    selectedNasaSpacecraftId,
    system.id,
    galaxyView,
    starClusterView,
  ]);

  useEffect(() => {
    if (prevResetTrailsSignalRef.current !== resetTrailsSignal) {
      prevResetTrailsSignalRef.current = resetTrailsSignal;
      resetTrailsPendingRef.current = true;
      orbitPhaseOffsetsRef.current = {};
      setOrbitPhaseHud({
        draggingBodyId: null,
        draggingBodyName: '',
        draggingOffsetDeg: 0,
        draggingLongitudeDeg: 0,
        shiftedBodies: [],
      });
    }
  }, [resetTrailsSignal]);

  useEffect(() => {
    if (!showSunEarthLagrange || system.id !== 'solar') {
      setSelectedSunEarthLPoint(null);
    }
  }, [showSunEarthLagrange, system.id]);

  useEffect(() => {
    if (!prevShowTrailsRef.current && showTrails) {
      resetTrailsPendingRef.current = true;
    }
    prevShowTrailsRef.current = showTrails;
  }, [showTrails]);

  useEffect(() => {
    if (prevShowHillSphereRef.current !== showHillSphere) {
      prevShowHillSphereRef.current = showHillSphere;
      if (focusedBodyId && focusedBodyId !== system.star.id) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [showHillSphere, focusedBodyId, system.star.id]);

  useEffect(() => {
    if (prevShowHeliopauseRef.current !== showHeliopause) {
      prevShowHeliopauseRef.current = showHeliopause;
      if (!focusedBodyId) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [showHeliopause, focusedBodyId]);

  useEffect(() => {
    if (prevShowVelocityVectorsRef.current !== showVelocityVectors) {
      prevShowVelocityVectorsRef.current = showVelocityVectors;
      if (focusedBodyId && focusedBodyId !== system.star.id) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [showVelocityVectors, focusedBodyId, system.star.id]);

  useEffect(() => {
    if (prevShowTidalForcesRef.current !== showTidalForces) {
      prevShowTidalForcesRef.current = showTidalForces;
      if (focusedBodyId && focusedBodyId !== system.star.id) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [showTidalForces, focusedBodyId, system.star.id]);

  useEffect(() => {
    if (prevShowPlanetInteriorRef.current !== showPlanetInterior) {
      prevShowPlanetInteriorRef.current = showPlanetInterior;
      if (focusedBodyId && focusedBodyId !== system.star.id) {
        cameraFlightRef.current.flightKind = 'interplanetary';
        cameraFlightRef.current.useCustomGoal = false;
        cameraFlightRef.current.pendingInit = true;
      }
    }
  }, [showPlanetInterior, focusedBodyId, system.star.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    let disposed = false;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup (alpha enabled for transparent WebXR immersive-ar passthrough)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x05070d, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl && propsRef.current.displaySettings.dynamicLighting;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 3. Scene, Environment, Fog, WebXR Camera Rig & Camera
    const scene = new THREE.Scene();
    const defaultSpaceBgColor = new THREE.Color(0x05070d);
    const defaultSpaceFog = new THREE.FogExp2(0x05070d, 0.0012);
    scene.background = defaultSpaceBgColor;
    scene.fog = defaultSpaceFog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const xrRig = new THREE.Group();
    xrRig.name = 'webxr-camera-rig';
    scene.add(xrRig);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      4200
    );
    camera.position.set(...propsRef.current.system.defaultCameraPos);
    xrRig.add(camera);

    // WebXR tracked controllers + laser pointer rays across slots 0..3
    // (Apple Vision Pro places tracked hands in slots 0 & 1 and transient-pointer pinches in slots 2 & 3)
    const xrRaycaster = new THREE.Raycaster();
    xrRaycaster.layers.set(1);
    const xrControllers: THREE.XRTargetRaySpace[] = [];
    const xrRays: BuiltVrControllerRay[] = [];
    for (let slot = 0; slot < XR_CONTROLLER_SLOT_COUNT; slot++) {
      const controller = renderer.xr.getController(slot);
      const ray = buildVrControllerPointerRay(18);
      controller.add(ray.root);
      xrRig.add(controller);
      xrControllers.push(controller);
      xrRays.push(ray);
    }

    // Floating 3D in-headset spatial menu (attached to xrRig so dimensions stay in real-world meters)
    const xrSpatialMenu: BuiltXrSpatialMenu = buildXrSpatialMenu();
    xrRig.add(xrSpatialMenu.root);

    // Spatial AR hit-test surface reticle (attached to xrRig so local space = real-world meters)
    const arReticle: BuiltArPlacementReticle = buildArPlacementReticle();
    xrRig.add(arReticle.root);

    const savedDesktopCamPos = new THREE.Vector3();
    const savedDesktopCamQuat = new THREE.Quaternion();
    const savedDesktopTarget = new THREE.Vector3();
    let activeXrSession: XRSession | null = null;
    let activeXrMode: XrSessionMode = 'none';
    let activeXrRefSpaceType: 'local-floor' | 'local' = 'local-floor';
    let currentXrFrame: XRFrame | null = null;
    let arHitTestSource: XRHitTestSource | null = null;
    let arHitTestRequested = false;
    let lastArScalePreset = propsRef.current.displaySettings.arScalePreset;
    let arCurrentDiameterMeters = getArScalePreset(
      propsRef.current.displaySettings.arScalePreset
    ).diameterMeters;
    let lastArSpatialRadius = getActiveSpatialOuterRadius(
      propsRef.current.system.orreryOuterRadius,
      propsRef.current.displaySettings.galaxyView,
      propsRef.current.galaxyScaleMode ?? 'milky-way'
    );
    let xrManualOffset = false;
    let xrSmoothTextureCapApplied = false;
    let lastXrSqueezeTimestampMs = -1;
    let webXrStatus: WebXrStatusSnapshot = { ...DEFAULT_WEBXR_STATUS };

    interface ActiveXrPinch {
      inputSource: XRInputSource;
      startTimeMs: number;
      startLocalPos: THREE.Vector3;
      lastLocalPos: THREE.Vector3;
      maxMoveMeters: number;
      startRayOrigin: THREE.Vector3;
      startRayDir: THREE.Vector3;
      hasDragged: boolean;
      hasValidPose: boolean;
    }
    const activeXrPinches = new Map<XRInputSource, ActiveXrPinch>();
    let twoHandInitialDistMeters: number | null = null;
    let twoHandPrevDistMeters: number | null = null;
    let twoHandInitialArDiameterMeters = arCurrentDiameterMeters;
    const _xrPinchLocalPoseMat = new THREE.Matrix4();
    const _xrPinchWorldMat = new THREE.Matrix4();
    const _xrPinchCurrLocalPos = new THREE.Vector3();
    const _xrPinchDragDelta = new THREE.Vector3();
    const _xrTwoHandPosA = new THREE.Vector3();
    const _xrTwoHandPosB = new THREE.Vector3();
    const _xrZoomFocusPos = new THREE.Vector3();
    const _xrZoomOffset = new THREE.Vector3();

    const emitWebXrStatus = (patch: Partial<WebXrStatusSnapshot>) => {
      webXrStatus = { ...webXrStatus, ...patch };
      propsRef.current.onWebXrStatusChange?.(webXrStatus);
    };

    void probeAllWebXrCapabilities().then(({ vrSupport, arSupport, platform }) => {
      if (!disposed) {
        emitWebXrStatus({ support: vrSupport, arSupport, platform });
      }
    });

    // 3b. HDR Bloom Post-Processing Pipeline (bypassed on software WebGL or if half-float FBO unsupported)
    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const glCtx = renderer.getContext();
    const canRenderHalfFloat = renderer.capabilities.isWebGL2
      ? Boolean(
          glCtx.getExtension('EXT_color_buffer_float') ||
            glCtx.getExtension('EXT_color_buffer_half_float')
        )
      : Boolean(glCtx.getExtension('EXT_color_buffer_half_float'));

    const initialStarGlowPalette = computeSpectralStarGlowPalette(
      propsRef.current.system.star.spectralOrClass,
      propsRef.current.system.starTempK
    );

    let composer: EffectComposer | null = null;
    let renderPass: RenderPass | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let stellarFlarePass: BuiltStellarLensFlarePass | null = null;
    let highSpeedStreaks: BuiltHighSpeedStreakPass | null = null;
    let outputPass: OutputPass | null = null;

    if (!isSoftwareGl && canRenderHalfFloat) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(initW, initH);

      renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.44, 0.56, 0.89);
      composer.addPass(bloomPass);

      stellarFlarePass = buildStellarLensFlarePass();
      composer.addPass(stellarFlarePass.pass);

      highSpeedStreaks = buildHighSpeedStreakPass();
      composer.addPass(highSpeedStreaks.pass);

      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    // 4. OrbitControls with smooth exponential damping & multi-touch / visionOS gesture support
    renderer.domElement.style.touchAction = 'none';
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.85;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.minDistance = 1.5;
    controls.maxDistance = 270;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.minPolarAngle = 0.01;
    controls.target.set(0, 0, 0);

    const _zoomOffset = new THREE.Vector3();
    let wheelZoomLogImpulse = 0;
    let lastSafariGestureScale = 1;

    const cancelTransitionOnUserDrag = () => {
      const wasFastTravel = cameraFlightRef.current.isFastTravel;
      const wasInterstellar = interstellarStateRef.current.active;
      cancelCameraFlight(cameraFlightRef.current);
      if (wasInterstellar) {
        abortInterstellarTransition(true);
      } else {
        controls.enableDamping = !isSoftwareGl;
        if (wasFastTravel) {
          propsRef.current.onFastTravelComplete?.();
        }
      }
    };
    controls.addEventListener('start', cancelTransitionOnUserDrag);

    // Refined logarithmic wheel + trackpad pinch-to-zoom handler (capture phase overrides coarse linear wheel jumps
    // while keeping native two-finger touch DOLLY_ROTATE on touchscreens & Apple visionOS Safari)
    const onCanvasWheel = (e: WheelEvent) => {
      if (renderer.xr.isPresenting || !controls.enabled) return;
      e.preventDefault();
      e.stopPropagation();

      if (
        cameraFlightRef.current.active ||
        cameraFlightRef.current.pendingInit ||
        interstellarStateRef.current.active
      ) {
        cancelTransitionOnUserDrag();
      }

      // Normalize across pixel (trackpad), line (mouse wheel), and page delta modes
      let deltaPx = e.deltaY;
      if (e.deltaMode === 1) {
        deltaPx *= 26;
      } else if (e.deltaMode === 2) {
        deltaPx *= 260;
      }
      if (!Number.isFinite(deltaPx) || Math.abs(deltaPx) < 1e-4) return;
      const clampedDelta = THREE.MathUtils.clamp(deltaPx, -180, 180);

      // Trackpad pinch gestures emit wheel events with ctrlKey=true and finer pixel deltas
      const gain = e.ctrlKey ? 0.0052 : 0.00165;
      const scaleBoost = propsRef.current.displaySettings.galaxyView ? 1.2 : 1.0;
      wheelZoomLogImpulse = THREE.MathUtils.clamp(
        wheelZoomLogImpulse + clampedDelta * gain * scaleBoost,
        -1.15,
        1.15
      );
    };

    // Prevent Safari / iPadOS / Apple visionOS browser-level page zoom on trackpad/touch pinch gestures
    const onSafariGestureStart = (e: Event) => {
      if (renderer.xr.isPresenting) return;
      e.preventDefault();
      const ge = e as Event & { scale?: number };
      lastSafariGestureScale = typeof ge.scale === 'number' && ge.scale > 0 ? ge.scale : 1;
      if (cameraFlightRef.current.active || cameraFlightRef.current.pendingInit) {
        cancelTransitionOnUserDrag();
      }
    };

    const onSafariGestureChange = (e: Event) => {
      if (renderer.xr.isPresenting || !controls.enabled) return;
      e.preventDefault();
      const ge = e as Event & { scale?: number };
      const curScale = typeof ge.scale === 'number' && ge.scale > 0 ? ge.scale : 1;
      const ratio = curScale / Math.max(1e-3, lastSafariGestureScale);
      lastSafariGestureScale = curScale;
      if (Math.abs(ratio - 1) > 1e-4) {
        // Pinch out (ratio > 1) zooms in (negative log distance impulse)
        const logStep = -Math.log(ratio) * 1.15;
        wheelZoomLogImpulse = THREE.MathUtils.clamp(wheelZoomLogImpulse + logStep, -1.15, 1.15);
      }
    };

    const onSafariGestureEnd = (e: Event) => {
      e.preventDefault();
      lastSafariGestureScale = 1;
    };

    renderer.domElement.addEventListener('wheel', onCanvasWheel, { passive: false, capture: true });
    renderer.domElement.addEventListener('gesturestart', onSafariGestureStart, { passive: false });
    renderer.domElement.addEventListener('gesturechange', onSafariGestureChange, { passive: false });
    renderer.domElement.addEventListener('gestureend', onSafariGestureEnd, { passive: false });

    // 5. Studio + Astrophysical Lighting Rig
    const initialLighting = resolveLightingRigTargets(
      propsRef.current.displaySettings.lightingEnvironment,
      propsRef.current.displaySettings.ambientLightEnabled,
      propsRef.current.displaySettings.sunIntensity,
      3.6,
      propsRef.current.displaySettings.ambientLightIntensity,
      propsRef.current.displaySettings.directionalSunlightIntensity
    );
    renderer.toneMappingExposure = initialLighting.toneMappingExposure;
    scene.environmentIntensity = initialLighting.environmentIntensity;

    const ambientLight = new THREE.AmbientLight(
      initialLighting.ambientColorHex,
      initialLighting.ambientIntensity
    );
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(
      initialLighting.hemiSkyColorHex,
      initialLighting.hemiGroundColorHex,
      initialLighting.hemiIntensity
    );
    scene.add(hemiLight);

    const keyDirLight = new THREE.DirectionalLight(
      initialLighting.directionalColorHex,
      initialLighting.directionalIntensity
    );
    keyDirLight.position.set(
      initialLighting.directionalPosition[0],
      initialLighting.directionalPosition[1],
      initialLighting.directionalPosition[2]
    );
    if (!isSoftwareGl) {
      keyDirLight.castShadow = propsRef.current.displaySettings.dynamicLighting;
      keyDirLight.shadow.mapSize.width = 1024;
      keyDirLight.shadow.mapSize.height = 1024;
      const d = 45;
      keyDirLight.shadow.camera.left = -d;
      keyDirLight.shadow.camera.right = d;
      keyDirLight.shadow.camera.top = d;
      keyDirLight.shadow.camera.bottom = -d;
      keyDirLight.shadow.camera.near = 1;
      keyDirLight.shadow.camera.far = 140;
      keyDirLight.shadow.bias = -0.0005;
      keyDirLight.shadow.normalBias = 0.02;
    }
    scene.add(keyDirLight);

    const starPointLight = new THREE.PointLight(
      0xffedd5,
      initialLighting.starPointIntensity,
      0,
      0
    );
    starPointLight.position.set(0, 0, 0);
    if (!isSoftwareGl) {
      starPointLight.castShadow = propsRef.current.displaySettings.dynamicLighting;
      starPointLight.shadow.mapSize.width = 1024;
      starPointLight.shadow.mapSize.height = 1024;
      starPointLight.shadow.camera.near = 2;
      starPointLight.shadow.camera.far = 260;
      starPointLight.shadow.bias = -0.002;
    }
    scene.add(starPointLight);

    // 6. Persistent Starfield, Procedural Texture Library & Real-World Planetary Albedo Manager
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = new ProceduralTextureLibrary(maxAniso);
    const albedoManager = new PlanetaryAlbedoTextureManager(maxAniso);
    const starfield = buildStarfield(2600);
    scene.add(starfield);
    const hygStarSky: BuiltHygStarSky = buildHygStarSky();
    scene.add(hygStarSky.root);
    const realSkySphere: BuiltRealSkySphere = buildRealSkySphere(
      maxAniso,
      renderer.capabilities.maxTextureSize || 4096
    );
    scene.add(realSkySphere.root);

    // Lazily managed real HYG v4.4 star catalogue state (loaded after first frame)
    let hygBrightCatalog: HygStarCatalog | null = null;
    let hygBrightGrid: StarAngularGrid | null = null;
    let hygFullCatalog: HygStarCatalog | null = null;
    let hygFullGrid: StarAngularGrid | null = null;
    let hygNamesMap: Record<string, HygStarNameEntry> | null = null;
    let activeHygModeLoaded: StarsDisplayMode | null = null;
    let lastDesiredStarsMode: StarsDisplayMode =
      propsRef.current.displaySettings.starsMode ?? 'bright';
    let hygBrightLoadStarted = false;
    let hygNamesLoadStarted = false;
    let hygFullAbortController: AbortController | null = null;
    let hygFirstFramePassed = false;
    let hygIdleTimer: number | null = null;
    const _starPickRaycaster = new THREE.Raycaster();
    const _starPickNdc = new THREE.Vector2();

    const ensureHygNamesLoaded = () => {
      if (hygNamesLoadStarted || isViewportDisposed) return;
      hygNamesLoadStarted = true;
      void loadHygStarNames()
        .then((file) => {
          if (isViewportDisposed) return;
          hygNamesMap = file.stars;
        })
        .catch(() => {
          hygNamesLoadStarted = false;
        });
    };

    const ensureHygBrightLoaded = () => {
      if (hygBrightLoadStarted || hygBrightCatalog || isViewportDisposed) return;
      hygBrightLoadStarted = true;
      ensureHygNamesLoaded();
      void loadHygBrightCatalog()
        .then((cat) => {
          if (isViewportDisposed) return;
          hygBrightCatalog = cat;
          hygBrightGrid = buildStarAngularGrid(cat);
          if (
            lastDesiredStarsMode === 'bright' ||
            (lastDesiredStarsMode === 'all' && !hygFullCatalog)
          ) {
            hygStarSky.setCatalog(cat);
            activeHygModeLoaded = 'bright';
          }
        })
        .catch(() => {
          // Keep procedural starfield fallback if files are unavailable or offline
        });
    };

    const releaseHygFullCatalogMemory = () => {
      if (hygFullAbortController) {
        hygFullAbortController.abort();
        hygFullAbortController = null;
      }
      hygFullCatalog = null;
      hygFullGrid = null;
    };

    const syncHygStarsMode = (desiredMode: StarsDisplayMode) => {
      lastDesiredStarsMode = desiredMode;
      if (!hygFirstFramePassed || isViewportDisposed) return;

      if (desiredMode === 'off') {
        releaseHygFullCatalogMemory();
        if (activeHygModeLoaded !== 'off') {
          hygStarSky.setCatalog(null);
          activeHygModeLoaded = 'off';
        }
        return;
      }

      if (desiredMode === 'bright') {
        releaseHygFullCatalogMemory();
        if (hygBrightCatalog) {
          if (activeHygModeLoaded !== 'bright') {
            hygStarSky.setCatalog(hygBrightCatalog);
            activeHygModeLoaded = 'bright';
          }
        } else {
          ensureHygBrightLoaded();
        }
        return;
      }

      // desiredMode === 'all'
      ensureHygNamesLoaded();
      if (hygFullCatalog) {
        if (activeHygModeLoaded !== 'all') {
          hygStarSky.setCatalog(hygFullCatalog);
          activeHygModeLoaded = 'all';
        }
        return;
      }
      // Show bright real stars immediately while full catalogue downloads
      if (hygBrightCatalog) {
        if (activeHygModeLoaded !== 'bright') {
          hygStarSky.setCatalog(hygBrightCatalog);
          activeHygModeLoaded = 'bright';
        }
      } else {
        ensureHygBrightLoaded();
      }
      if (!hygFullAbortController) {
        const ctrl = new AbortController();
        hygFullAbortController = ctrl;
        void loadHygFullCatalog(ctrl.signal)
          .then((cat) => {
            if (isViewportDisposed || ctrl.signal.aborted) return;
            hygFullAbortController = null;
            if (lastDesiredStarsMode === 'all') {
              hygFullCatalog = cat;
              hygFullGrid = buildStarAngularGrid(cat);
              hygStarSky.setCatalog(cat);
              activeHygModeLoaded = 'all';
            }
          })
          .catch(() => {
            if (hygFullAbortController === ctrl) {
              hygFullAbortController = null;
            }
          });
      }
    };

    const pickHygStarFromWorldRay = (
      rayDir: THREE.Vector3,
      maxAngleDeg: number
    ): SelectedHygStar | null => {
      if (
        !hygStarSky.root.visible ||
        lastDesiredStarsMode === 'off' ||
        smoothedGalaxyOpacity >= 0.35
      ) {
        return null;
      }
      const catalog =
        activeHygModeLoaded === 'all' && hygFullCatalog ? hygFullCatalog : hygBrightCatalog;
      const grid =
        activeHygModeLoaded === 'all' && hygFullGrid ? hygFullGrid : hygBrightGrid;
      if (!catalog || !grid) return null;
      const hit = findNearestStarByDir(
        grid,
        catalog,
        rayDir.x,
        rayDir.y,
        rayDir.z,
        THREE.MathUtils.degToRad(maxAngleDeg)
      );
      if (!hit) return null;
      return resolveHygStarDetails(catalog, hit.index, hygNamesMap);
    };

    // Defer HYG star file fetch until after the first frame paints
    let hygIdleUsedRic = false;
    const scheduleHygStarLoad = () => {
      const startAfterPaint = () => {
        hygIdleTimer = null;
        if (isViewportDisposed) return;
        hygFirstFramePassed = true;
        syncHygStarsMode(lastDesiredStarsMode);
      };
      const win = typeof window !== 'undefined' ? (window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }) : null;
      if (win && typeof win.requestIdleCallback === 'function') {
        hygIdleUsedRic = true;
        hygIdleTimer = win.requestIdleCallback(startAfterPaint, { timeout: 600 });
      } else if (typeof globalThis.setTimeout === 'function') {
        hygIdleUsedRic = false;
        hygIdleTimer = globalThis.setTimeout(startAfterPaint, 140) as unknown as number;
      }
    };
    scheduleHygStarLoad();
    const cancelHorizonsLoad = scheduleLazyHorizonsLoad();
    const _horizonsMoonScratch: HorizonsStateVector = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    const warpField = buildInterstellarWarpField(220);
    scene.add(warpField.root);
    const trajectoryParticles = buildCameraTrajectoryParticles(260, 110);
    scene.add(trajectoryParticles.root);
    const vrEnvironmentDome: BuiltVrEnvironmentDome = buildVrEnvironmentDome(maxAniso);
    scene.add(vrEnvironmentDome.root);
    const _vrEnvFogColor = new THREE.Color();
    const _defaultSpaceFogColor = new THREE.Color(0x05070d);

    const parallaxOverlay: BuiltParallaxOverlay = buildParallaxOverlayGroup(textures);
    scene.add(parallaxOverlay.root);
    let zodiacOverlay: BuiltZodiacConstellationsOverlay | null = null;
    let lastSkyOrientationText = '';
    let celestialSphereOverlay: CelestialSphereGridOverlay | null = null;
    let starClusterLayer: BuiltStarClusterLayer | null = null;
    let smoothedClusterOpacity = 0;
    let galacticLayer: BuiltGalacticLayer | null = null;
    let smoothedGalaxyOpacity = 0;
    let lastReportedGalaxyDist = -1;
    let lastGalaxyDistReportTime = 0;
    const lagrangeOverlay: BuiltLagrangeOverlay = buildLagrangeOverlayGroup(textures);
    scene.add(lagrangeOverlay.root);
    const sunEarthLagrangeOverlay: BuiltSunEarthLagrangeOverlay = buildSunEarthLagrangeOverlay();
    scene.add(sunEarthLagrangeOverlay.root);
    const lagrangePathOverlay: BuiltLagrangePathOverlay = buildLagrangePathOverlay(
      textures.getGlowTexture()
    );
    scene.add(lagrangePathOverlay.root);
    const lagrangeThresholdCrossingOverlay: BuiltLagrangeThresholdCrossingOverlay =
      buildLagrangeThresholdCrossingOverlay();
    scene.add(lagrangeThresholdCrossingOverlay.root);
    const lagrangeActivePenetrationsScratch: Partial<Record<LagrangeTargetId, number>> = {};
    let latestLagrangeThresholdEntries: LagrangeThresholdEntryEvent[] = [];
    const haloOrbitsOverlay: BuiltHaloOrbitsOverlay = buildHaloOrbitsOverlay(
      textures.getGlowTexture()
    );
    scene.add(haloOrbitsOverlay.root);
    const hillSphereOverlay: BuiltHillSphereOverlay = buildHillSphereOverlayGroup('focused');
    scene.add(hillSphereOverlay.root);
    const hoverHillSphereOverlay: BuiltHillSphereOverlay = buildHillSphereOverlayGroup('hover');
    scene.add(hoverHillSphereOverlay.root);
    const velocityVectorOverlay: BuiltVelocityVectorOverlay = buildVelocityVectorOverlayGroup();
    scene.add(velocityVectorOverlay.root);
    const allVelocityVectorsOverlay: AllVelocityVectorsOverlay = buildAllVelocityVectorsOverlay();
    scene.add(allVelocityVectorsOverlay.root);
    const allVelEntriesScratch: VelocityVectorEntry[] = Array.from(
      { length: MAX_VELOCITY_FIELD_INSTANCES },
      () => ({
        id: '',
        posX: 0,
        posY: 0,
        posZ: 0,
        dirX: 0,
        dirY: 0,
        dirZ: 1,
        bodyRadius: 1,
        speedNorm: 0.5,
        isMoon: false,
        accelDirX: 0,
        accelDirY: 0,
        accelDirZ: 0,
        accelNorm: 0,
      })
    );
    const allVelPlanetMetaScratch: Array<{
      id: string;
      entryIdx: number;
      velocityKmS: number;
      colorHex: string;
    }> = [];
    const _moonTangentLocal = new THREE.Vector3();
    const tidalForcesOverlay: BuiltTidalForcesOverlay = buildTidalForcesOverlayGroup();
    scene.add(tidalForcesOverlay.root);
    const tidalMoonCoordsScratch: TidalMoonCoordInput[] = [];
    for (let m = 0; m < MAX_TIDAL_MOONS; m++) {
      tidalMoonCoordsScratch.push({
        spec: {
          id: '',
          name: '',
          radiusScene: 0.1,
          orbitRadiusScene: 1,
          orbitalPeriodDays: 1,
          color: '#cbd5e1',
          inclinationDeg: 0,
        },
        worldX: 0,
        worldY: 0,
        worldZ: 0,
      });
    }
    const sunLensFlare: BuiltSunLensFlare = buildSunLensFlare(
      initialStarGlowPalette.coreHex,
      initialStarGlowPalette.flareHex
    );
    scene.add(sunLensFlare.mesh);
    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const timeScaleEaser = createTimeScaleEaserState(
      propsRef.current.isPlaying ? propsRef.current.timeScaleDaysPerSec : 0
    );
    let lastReportedEasedSpeed = timeScaleEaser.currentSpeed;
    let lastReportedTransitioning = false;
    let lastTimeScaleEmitMs = 0;
    let prevDynamicLighting = propsRef.current.displaySettings.dynamicLighting;
    let lastParallaxKey = '';
    const parallaxStarTelemetry: ParallaxStarTelemetry[] = PARALLAX_BENCHMARK_STARS.map((s) => ({
      id: s.id,
      name: s.name,
      spectral: s.spectral,
      distancePc: s.distancePc,
      color: s.color,
      annualParallaxArcsec: 1 / s.distancePc,
      instantShiftArcsec: 1 / s.distancePc,
    }));

    // Active System Group container
    const systemRoot = new THREE.Group();
    scene.add(systemRoot);

    let loadedSystem: StarSystemData = propsRef.current.system;
    let builtStar: BuiltStar | null = null;
    let hostStarSpectralHalo: BuiltHostStarSpectralHalo | null = null;
    let baseStarIntensity = 3.8;
    let activeHostStarOptics: LuminosityClassOpticalProfile = computeLuminosityClassOpticalProfile(
      propsRef.current.system.star.spectralOrClass,
      propsRef.current.system.starLuminositySolar
    );
    let minSystemPeriodDays = 88;
    let builtPlanets: BuiltPlanet[] = [];
    let overviewStabilityDiscs: BuiltHillStabilityHeatmapDisc[] = [];
    let builtBelt: BuiltAsteroidBelt | null = null;
    let builtHeliosphere: BuiltHeliosphereBoundary | null = null;
    let voyagerOverlay: BuiltVoyagerOverlay | null = null;
    let nasaMissionsOverlay: BuiltNasaMissionsOverlay | null = null;
    const nasaFleetOrigin = new THREE.Vector3(0, 0, 0);
    const nasaFleetHosts: Record<string, NasaFleetHostBodyState> = {
      sol: { position: nasaFleetOrigin, visualRadius: 2.8, orbitRadiusScene: 0 },
    };
    let solarEjectaOverlay: BuiltSolarEjectaOverlay | null = null;
    let gravityAssistOverlay: BuiltGravityAssistOverlay | null = null;
    let dopplerShiftOverlay: BuiltDopplerShiftOverlay | null = null;
    let customSmallBodiesOverlay: BuiltCustomSmallBodiesOverlay | null = null;
    const dopplerInputsScratch: DopplerBodyFrameInput[] = [];
    let lastDopplerEmitMs = 0;
    let lastDopplerActive = false;
    const gravityAssistPosMap = new Map<string, THREE.Vector3>();
    const gravityAssistVelMap = new Map<string, THREE.Vector3>();
    let latestGravityAssistAnchors: GravityAssistWorldAnchor[] = [];
    const voyagerEpochDate = new Date(J2000_EPOCH_UTC_MS + SOLAR_INITIAL_EPOCH_DAYS * 86_400_000);
    const _voyagerPickVec = new THREE.Vector3();
    const _voyagerFocusPos = new THREE.Vector3();
    const _customBodyPickVec = new THREE.Vector3();
    const _customBodyFocusPos = new THREE.Vector3();
    const _customBodyDeltaPos = new THREE.Vector3();
    const prevCustomBodyPos = new THREE.Vector3();
    let prevTrackedCustomBodyId: string | null = null;
    const _nasaCraftPickVec = new THREE.Vector3();
    const _nasaCraftFocusPos = new THREE.Vector3();
    const _nasaCraftDeltaPos = new THREE.Vector3();
    const prevNasaCraftPos = new THREE.Vector3();
    let prevTrackedNasaCraftId: NasaSpacecraftId | null = null;
    let orbitAnimElapsedSec = 0;
    const _beltAsteroidPos = new THREE.Vector3();
    const _beltAsteroidDeltaPos = new THREE.Vector3();
    const prevBeltAsteroidPos = new THREE.Vector3();
    let prevTrackedBeltAsteroidId: number | null = null;
    const _interiorObjPos = new THREE.Vector3();
    const _interiorObjDeltaPos = new THREE.Vector3();
    const prevInteriorObjPos = new THREE.Vector3();
    let prevTrackedInteriorObjId: string | null = null;
    const beltSelectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.33, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      })
    );
    beltSelectionRing.visible = false;
    beltSelectionRing.renderOrder = 22;
    scene.add(beltSelectionRing);

    // True-shape NASA 3D Resources (.stl) close-up mesh for selected famous Solar Belt asteroids
    const beltNasaShapePivot = new THREE.Group();
    beltNasaShapePivot.name = 'belt-asteroid-nasa-shape';
    beltNasaShapePivot.visible = false;
    scene.add(beltNasaShapePivot);
    let beltNasaShapeMesh: THREE.Mesh | null = null;
    let beltNasaShapeLoadedKey: string | null = null;
    let beltNasaShapeRequestToken = 0;
    let isViewportDisposed = false;
    let dialGroup: THREE.Group | null = null;
    let hzMesh: THREE.Mesh | null = null;
    let hzDiscoveryGroup: THREE.Group | null = null;
    let eclipticGridGroup: THREE.Group | null = null;
    let circularOrbitOverlay: BuiltCircularOrbitOverlay | null = null;
    let gravityWellOverlay: BuiltGravityWellOverlay | null = null;
    let gravityPosScratch: Array<{ id: string; x: number; y: number; z: number }> = [];
    let lagrangeContoursOverlay: BuiltLagrangeContoursOverlay | null = null;
    let lagrangeContourScratch: LagrangeContourPlanetSnapshot[] = [];
    let orbitalResonanceOverlay: BuiltOrbitalResonanceOverlay | null = null;
    let resonanceMapOverlay: BuiltResonanceMapOverlay | null = null;
    let resonanceChainOverlay: BuiltResonanceChainOverlay | null = null;
    let resonancePosScratch: ResonancePlanetCoord[] = [];
    let collisionProximityOverlay: BuiltCollisionProximityOverlay | null = null;
    let proximityCoordsScratch: ProximityBodyCoord[] = [];
    const ghostProxCandidatesScratch: GhostBufferCandidateBody[] = [];
    const lagrangeThresholdEntitiesScratch: LagrangeThresholdEntityInput[] = [];
    const _proxPhysScratch = { x: 0, y: 0, z: 0 };
    let lightDelayOverlay: BuiltLightDelayOverlay | null = null;
    let lightDelayInputsScratch: PlanetLightDelayUpdateInput[] = [];
    let lightDelayBlend = propsRef.current.displaySettings.lightTravelDelay ? 1 : 0;
    let lastLightDelayEnabled = propsRef.current.displaySettings.lightTravelDelay;
    let lastLightDelayScale: LightDelayScaleMode = propsRef.current.displaySettings.lightDelayScale;
    let lastResonanceUiSync = 0;
    let rayTargets: THREE.Object3D[] = [];
    const prevPlanetPos = new Map<string, THREE.Vector3>();
    const prevMoonPos = new Map<string, THREE.Vector3>();
    const planetInteriors = new Map<string, BuiltPlanetInteriorCutaway>();
    let lastInteriorTargetId: string | null = null;
    const liveTelemetry: Record<string, LiveBodyTelemetry> = {};

    function disposeObjectTree(obj: THREE.Object3D) {
      obj.traverse((child) => {
        if (
          child instanceof THREE.Mesh ||
          child instanceof THREE.Line ||
          child instanceof THREE.Points
        ) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        } else if (child instanceof THREE.Sprite) {
          child.material.dispose();
        }
      });
    }

    function loadSystemScene(sys: StarSystemData) {
      loadedSystem = sys;
      // Clear previous system objects cleanly
      planetInteriors.forEach((interior) => interior.dispose());
      planetInteriors.clear();
      lastInteriorTargetId = null;
      while (systemRoot.children.length > 0) {
        const child = systemRoot.children[0];
        systemRoot.remove(child);
        disposeObjectTree(child);
      }
      prevPlanetPos.clear();
      prevMoonPos.clear();
      // Reset lazily-built analytical overlays so they construct on demand when toggled on
      hostStarSpectralHalo = null;
      eclipticGridGroup = null;
      circularOrbitOverlay = null;
      gravityWellOverlay = null;
      lagrangeContoursOverlay = null;
      orbitalResonanceOverlay = null;
      resonanceMapOverlay = null;
      resonanceChainOverlay = null;
      collisionProximityOverlay = null;
      lightDelayOverlay = null;
      builtHeliosphere = null;
      voyagerOverlay?.dispose();
      voyagerOverlay = null;
      nasaMissionsOverlay?.dispose();
      nasaMissionsOverlay = null;
      solarEjectaOverlay?.dispose();
      solarEjectaOverlay = null;
      gravityAssistOverlay?.dispose();
      gravityAssistOverlay = null;
      dopplerShiftOverlay?.dispose();
      dopplerShiftOverlay = null;
      customSmallBodiesOverlay?.dispose();
      customSmallBodiesOverlay = null;
      prevTrackedCustomBodyId = null;
      prevTrackedBeltAsteroidId = null;
      beltSelectionRing.visible = false;
      beltNasaShapePivot.visible = false;
      beltNasaShapeLoadedKey = null;
      beltNasaShapeRequestToken++;
      lagrangeThresholdCrossingOverlay.clear();
      latestLagrangeThresholdEntries = [];
      lagrangeActivePenetrationsScratch.L1 = 0;
      lagrangeActivePenetrationsScratch.L2 = 0;
      lagrangeActivePenetrationsScratch.L3 = 0;
      lagrangeActivePenetrationsScratch.L4 = 0;
      lagrangeActivePenetrationsScratch.L5 = 0;
      dopplerInputsScratch.length = 0;
      gravityAssistPosMap.clear();
      gravityAssistVelMap.clear();
      latestGravityAssistAnchors = [];
      overviewStabilityDiscs = [];
      Object.keys(liveTelemetry).forEach((key) => {
        delete liveTelemetry[key];
      });
      rayTargets = [];

      // Adjust point light hue & base intensity from star effective temperature,
      // and optical glow colors from the star's spectral class
      const starColorProfile = getStarColorFromTemperature(sys.starTempK);
      const starGlowPalette = computeSpectralStarGlowPalette(
        sys.star.spectralOrClass,
        sys.starTempK
      );
      starPointLight.color.set(starColorProfile.pointLightHex);
      baseStarIntensity = starColorProfile.baseLightIntensity;
      starPointLight.intensity = resolveLightingRigTargets(
        propsRef.current.displaySettings.lightingEnvironment,
        propsRef.current.displaySettings.ambientLightEnabled,
        propsRef.current.displaySettings.sunIntensity,
        baseStarIntensity,
        propsRef.current.displaySettings.ambientLightIntensity,
        propsRef.current.displaySettings.directionalSunlightIntensity
      ).starPointIntensity;
      sunLensFlare.setStarColors(starGlowPalette.coreHex, starGlowPalette.flareHex);
      activeHostStarOptics = computeLuminosityClassOpticalProfile(
        sys.star.spectralOrClass,
        sys.starLuminositySolar
      );
      minSystemPeriodDays = sys.planets.reduce(
        (minP, p) => (p.orbitalPeriodDays > 0 ? Math.min(minP, p.orbitalPeriodDays) : minP),
        88
      );

      // Build Star & Spectral Classification Halo
      builtStar = buildStarGroup(sys.star, textures);
      systemRoot.add(builtStar.root);
      rayTargets.push(builtStar.rayProxy);

      hostStarSpectralHalo = buildHostStarSpectralHalo(sys);
      systemRoot.add(hostStarSpectralHalo.root);

      // Build Orrery Dial & Habitable Zone
      const dialAssets = buildOrreryDialGroup(sys, textures);
      dialGroup = dialAssets.dialGroup;
      hzMesh = dialAssets.hzMesh;
      hzDiscoveryGroup = dialAssets.hzDiscoveryGroup;
      systemRoot.add(dialGroup);
      systemRoot.add(hzMesh);
      systemRoot.add(hzDiscoveryGroup);

      // Pre-allocate zero-GC scratch arrays for lazy analytical overlays
      gravityPosScratch = sys.planets.map((p) => ({ id: p.id, x: 0, y: 0, z: 0 }));
      lagrangeContourScratch = sys.planets.map((p) => ({
        id: p.id,
        x: 0,
        y: 0,
        z: 0,
        tanX: 0,
        tanZ: 1,
      }));
      resonancePosScratch = sys.planets.map(() => ({ x: 0, y: 0, z: 0 }));
      proximityCoordsScratch = sys.planets.map(() => ({
        sceneX: 0,
        sceneY: 0,
        sceneZ: 0,
        physX: 0,
        physY: 0,
        physZ: 0,
      }));
      lightDelayInputsScratch = sys.planets.map(() => ({
        simDays: 0,
        retardedDays: 0,
        trueX: 0,
        trueY: 0,
        trueZ: 0,
        apparentX: 0,
        apparentY: 0,
        apparentZ: 0,
      }));
      setActiveResonances([]);
      setActiveProximities([]);

      // Build Asteroid Belt if present
      builtBelt = sys.hasAsteroidBelt
        ? buildAsteroidBelt(
            sys.hasAsteroidBelt.innerScene,
            sys.hasAsteroidBelt.outerScene,
            sys.hasAsteroidBelt.count
          )
        : null;
      if (builtBelt) {
        systemRoot.add(builtBelt.mesh);
      }

      // Build Planets & Orbits
      const initSettings = propsRef.current.displaySettings;
      builtPlanets = sys.planets.map((pData, idx) => {
        const built = buildPlanetGroup(pData, textures, idx, isSoftwareGl);
        const effPlanetSrc = resolveEffectiveMaterialSource(
          pData.id,
          initSettings.surfaceMaterialSource,
          initSettings.bodyMaterialOverrides
        );
        applyPlanetSurfaceMaterial(
          built,
          initSettings.surfaceColorMode,
          effPlanetSrc,
          albedoManager
        );
        for (let mIdx = 0; mIdx < built.moons.length; mIdx++) {
          const bm = built.moons[mIdx];
          const effMoonSrc = resolveEffectiveMaterialSource(
            bm.spec.id,
            initSettings.surfaceMaterialSource,
            initSettings.bodyMaterialOverrides
          );
          applyMoonSurfaceMaterial(bm, effMoonSrc, albedoManager);
        }
        // Populate orbital curve geometry
        const pts = buildOrbitCurvePoints(pData, 160);
        const posAttr = built.orbitLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.array.set(pts);
        posAttr.needsUpdate = true;

        // Initial Keplerian position & sidereal axial spin
        const kState = computeKeplerianState(pData, simDaysRef.current, sys.starMassSolar);
        built.root.position.set(kState.x, kState.y, kState.z);
        built.ringShadowPosUniform?.value.set(kState.x, kState.y, kState.z);
        const initSpinRad = computeSiderealRotationRad(
          simDaysRef.current,
          pData.rotationPeriodHours
        );
        built.surfaceMesh.rotation.y = initSpinRad;
        if (built.cloudMesh) {
          built.cloudMesh.rotation.y = computeSiderealRotationRad(
            simDaysRef.current,
            pData.rotationPeriodHours / 1.04
          );
        }
        built.armatureGroup.visible = false;
        prevPlanetPos.set(pData.id, new THREE.Vector3(kState.x, kState.y, kState.z));
        resetOrbitalTrail(built.trail, kState.x, kState.y, kState.z);

        liveTelemetry[pData.id] = {
          trueAnomalyDeg: THREE.MathUtils.radToDeg(kState.trueAnomalyRad),
          distanceAU: kState.distanceAU,
          velocityKmS: kState.velocityKmS,
          apparentMotion: evaluateApparentRetrograde(sys, pData, simDaysRef.current),
        };

        systemRoot.add(built.orbitLine);
        systemRoot.add(built.trail.line);
        systemRoot.add(built.root);
        if (built.moons.length > 0) {
          built.root.updateMatrixWorld(true);
          for (let m = 0; m < built.moons.length; m++) {
            const bm = built.moons[m];
            bm.pivot.rotation.y = (simDaysRef.current / bm.spec.orbitalPeriodDays) * Math.PI * 2;
            bm.mesh.rotation.y = computeMoonLocalRotationRad(simDaysRef.current, bm.spec);
            built.root.updateMatrixWorld(true);
            bm.mesh.getWorldPosition(_vec3A);
            prevMoonPos.set(bm.spec.id, new THREE.Vector3(_vec3A.x, _vec3A.y, _vec3A.z));
            resetOrbitalTrail(bm.trail, _vec3A.x, _vec3A.y, _vec3A.z);
            systemRoot.add(bm.trail.line);
            rayTargets.push(bm.rayProxy);
          }
        }
        rayTargets.push(built.rayProxy);
        return built;
      });

      overviewStabilityDiscs = sys.planets.map(() => {
        const disc = buildHillStabilityHeatmapDisc();
        systemRoot.add(disc.mesh);
        return disc;
      });

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    }

    loadSystemScene(propsRef.current.system);

    // 7. Pointer Picking, Hover Raycasting & Interactive Orbit-Path Longitudinal Dragging
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const orbitRaycaster = new THREE.Raycaster();
    let pointerDownActive = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastHoverCheck = 0;
    let hoveredOrbitBodyId: string | null = null;

    const orbitDrag = {
      active: false,
      bodyId: '',
      pointerId: -1,
      basePhaseOffsetDeg: 0,
      dragStartMeanAnomalyRad: 0,
      hasMoved: false,
      lastHudSyncMs: 0,
    };

    const syncOrbitPhaseHud = (
      draggingBody: BuiltPlanet | null,
      draggingOffsetDeg: number,
      draggingLongitudeDeg: number
    ) => {
      const curSys = propsRef.current.system;
      const shiftedBodies: Array<{ id: string; name: string; offsetDeg: number }> = [];
      for (let i = 0; i < curSys.planets.length; i++) {
        const p = curSys.planets[i];
        const off = orbitPhaseOffsetsRef.current[p.id] ?? 0;
        if (Math.abs(off) >= 0.05) {
          shiftedBodies.push({ id: p.id, name: p.name, offsetDeg: off });
        }
      }
      setOrbitPhaseHud({
        draggingBodyId: draggingBody ? draggingBody.data.id : null,
        draggingBodyName: draggingBody ? draggingBody.data.name : '',
        draggingOffsetDeg,
        draggingLongitudeDeg,
        shiftedBodies,
      });
    };

    const finishOrbitDrag = (e: PointerEvent | null, allowFocusClick: boolean) => {
      if (!orbitDrag.active) return;
      const draggedId = orbitDrag.bodyId;
      const moved = orbitDrag.hasMoved;
      const capturedPointerId = orbitDrag.pointerId;
      orbitDrag.active = false;
      orbitDrag.bodyId = '';
      orbitDrag.pointerId = -1;
      orbitDrag.hasMoved = false;
      controls.enabled = true;
      if (e && capturedPointerId >= 0) {
        try {
          renderer.domElement.releasePointerCapture(capturedPointerId);
        } catch {
          // Ignore if capture was already released
        }
      }
      renderer.domElement.style.cursor = hoveredOrbitBodyId ? 'ew-resize' : 'grab';
      syncOrbitPhaseHud(null, 0, 0);

      if (allowFocusClick && !moved && draggedId) {
        propsRef.current.onSelectBody(draggedId);
      }
    };

    const pickCelestialObjectAtPointer = (e: PointerEvent) =>
      pickCelestialTargetAtPointer({
        event: e,
        domElement: renderer.domElement,
        camera,
        raycaster,
        rayTargets,
        builtPlanets,
        builtStar,
        focusedBodyId: propsRef.current.focusedBodyId,
      });

    const _lagrangePickVec = new THREE.Vector3();
    const pickLagrangeMarkerAtPointer = (
      relX: number,
      relY: number,
      cw: number,
      ch: number
    ): { pointId: LagrangeTargetId; overlaySource: 'path' | 'sun-earth' | 'lagrange' } | null => {
      if (cw <= 0 || ch <= 0) return null;
      let bestDist = 22;
      let bestHit: {
        pointId: LagrangeTargetId;
        overlaySource: 'path' | 'sun-earth' | 'lagrange';
      } | null = null;

      const testCandidate = (
        id: LagrangeTargetId,
        pos: THREE.Vector3,
        overlaySource: 'path' | 'sun-earth' | 'lagrange'
      ) => {
        _lagrangePickVec.copy(pos).project(camera);
        if (_lagrangePickVec.z < -1 || _lagrangePickVec.z > 1) return;
        const sx = ((_lagrangePickVec.x + 1) / 2) * cw;
        const sy = ((-_lagrangePickVec.y + 1) / 2) * ch;
        const d = Math.hypot(sx - relX, sy - relY);
        if (d < bestDist) {
          bestDist = d;
          bestHit = { pointId: id, overlaySource };
        }
      };

      if (lagrangePathOverlay.root.visible) {
        for (let i = 0; i < lagrangePathOverlay.markerSnapshots.length; i++) {
          const snap = lagrangePathOverlay.markerSnapshots[i];
          if (snap.visible) {
            testCandidate(snap.id, snap.position, 'path');
          }
        }
      }
      if (sunEarthLagrangeOverlay.root.visible) {
        for (let i = 0; i < sunEarthLagrangeOverlay.markers.length; i++) {
          const m = sunEarthLagrangeOverlay.markers[i];
          testCandidate(m.meta.id, m.position, 'sun-earth');
        }
      }
      if (lagrangeOverlay.root.visible) {
        for (let i = 0; i < lagrangeOverlay.points.length; i++) {
          const pt = lagrangeOverlay.points[i];
          testCandidate(pt.meta.id, pt.position, 'lagrange');
        }
      }

      return bestHit;
    };

    const _parallaxPickVec = new THREE.Vector3();
    const pickParallaxStarAtPointer = (
      relX: number,
      relY: number,
      cw: number,
      ch: number
    ): string | null => {
      if (cw <= 0 || ch <= 0 || !parallaxOverlay.root.visible) return null;
      let bestDist = 28;
      let bestStarId: string | null = null;
      for (let b = 0; b < parallaxOverlay.benchmarks.length; b++) {
        const bm = parallaxOverlay.benchmarks[b];
        _parallaxPickVec.copy(bm.apparentPos).project(camera);
        if (_parallaxPickVec.z >= -1 && _parallaxPickVec.z <= 1) {
          const sx = ((_parallaxPickVec.x + 1) / 2) * cw;
          const sy = ((-_parallaxPickVec.y + 1) / 2) * ch;
          const d = Math.hypot(sx - relX, sy - relY);
          if (d < bestDist) {
            bestDist = d;
            bestStarId = bm.spec.id;
          }
        }
        _parallaxPickVec.copy(bm.anchorPos).project(camera);
        if (_parallaxPickVec.z >= -1 && _parallaxPickVec.z <= 1) {
          const ax = ((_parallaxPickVec.x + 1) / 2) * cw;
          const ay = ((-_parallaxPickVec.y + 1) / 2) * ch;
          const ad = Math.hypot(ax - relX, ay - relY);
          if (ad < Math.min(bestDist, 18)) {
            bestDist = ad;
            bestStarId = bm.spec.id;
          }
        }
      }
      return bestStarId;
    };

    const _beltPickVec = new THREE.Vector3();
    const _beltNdc = new THREE.Vector2();
    const pickBeltAsteroidAtPointer = (
      relX: number,
      relY: number,
      cw: number,
      ch: number
    ): number | null => {
      if (
        cw <= 0 ||
        ch <= 0 ||
        !builtBelt ||
        !builtBelt.mesh.visible ||
        propsRef.current.displaySettings.galaxyView ||
        propsRef.current.displaySettings.starClusterView
      ) {
        return null;
      }
      // Stage 1: Exact 3D InstancedMesh raycast against every asteroid rock
      _beltNdc.set((relX / cw) * 2 - 1, -(relY / ch) * 2 + 1);
      orbitRaycaster.setFromCamera(_beltNdc, camera);
      const hits = orbitRaycaster.intersectObject(builtBelt.mesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        return hits[0].instanceId;
      }

      // Stage 2: Generous screen-space proximity fallback so even tiny distant rocks click effortlessly
      let bestId: number | null = null;
      let bestScreenDist = 14;
      let bestCamDistSq = Infinity;
      for (let i = 0; i < builtBelt.count; i++) {
        const ang = builtBelt.angles[i];
        const r = builtBelt.radii[i];
        const wx = Math.cos(ang) * r;
        const wy = builtBelt.heights[i];
        const wz = Math.sin(ang) * r;
        _beltPickVec.set(wx, wy, wz);
        const camDistSq = _beltPickVec.distanceToSquared(camera.position);
        _beltPickVec.project(camera);
        if (_beltPickVec.z < -1 || _beltPickVec.z > 1) continue;
        const sx = ((_beltPickVec.x + 1) / 2) * cw;
        const sy = ((-_beltPickVec.y + 1) / 2) * ch;
        const d = Math.hypot(sx - relX, sy - relY);
        if (d < bestScreenDist || (Math.abs(d - bestScreenDist) < 2 && camDistSq < bestCamDistSq)) {
          bestScreenDist = d;
          bestCamDistSq = camDistSq;
          bestId = i;
        }
      }
      return bestId;
    };

    const galaxyRaycaster = new THREE.Raycaster();
    const _galaxyNdc = new THREE.Vector2();
    const pickGalacticTargetAtPointer = (
      relX: number,
      relY: number,
      cw: number,
      ch: number
    ): {
      kind:
        | 'galaxy'
        | 'landmark'
        | 'black-hole'
        | 'cosmic-web'
        | 'galaxy-interior-object'
        | 'mw-structure';
      id: string;
    } | null => {
      if (
        cw <= 0 ||
        ch <= 0 ||
        !galacticLayer ||
        !propsRef.current.displaySettings.galaxyView ||
        smoothedGalaxyOpacity < 0.35
      ) {
        return null;
      }
      const mode = propsRef.current.galaxyScaleMode;
      const enteredGalId = propsRef.current.enteredGalaxyId ?? null;
      const visIds = propsRef.current.galaxyVisibleIds;
      const cwVisIds = propsRef.current.cosmicWebVisibleIds;
      const includeBlackHoles = propsRef.current.galaxyLayerOptions.showBlackHoles;
      const includeStructures = propsRef.current.galaxyLayerOptions.showGalacticStructures;
      const showCosmicVoids = propsRef.current.galaxyLayerOptions.showCosmicVoids;

      // Stage 1: Volumetric 3D raycast against invisible galaxy / interior / landmark / structure / black-hole / cosmic-web hit spheres
      _galaxyNdc.set((relX / cw) * 2 - 1, -(relY / ch) * 2 + 1);
      galaxyRaycaster.setFromCamera(_galaxyNdc, camera);
      const pickTargets = galacticLayer.getPickTargets(
        mode,
        includeBlackHoles,
        enteredGalId,
        includeStructures
      );
      if (pickTargets.length > 0) {
        const hits = galaxyRaycaster.intersectObjects(pickTargets, false);
        if (hits.length > 0) {
          if (enteredGalId) {
            for (let i = 0; i < hits.length; i++) {
              const ud = hits[i].object.userData as {
                kind?: 'galaxy-interior-object';
                id?: string;
              };
              if (ud?.kind === 'galaxy-interior-object' && ud.id) {
                return { kind: 'galaxy-interior-object', id: ud.id };
              }
            }
          }
          if (mode === 'local-group' && visIds && !enteredGalId) {
            // Prefer filter-matched or Milky Way hit if overlapping a dimmed galaxy
            for (let i = 0; i < hits.length; i++) {
              const ud = hits[i].object.userData as {
                kind?:
                  | 'galaxy'
                  | 'landmark'
                  | 'black-hole'
                  | 'cosmic-web'
                  | 'galaxy-interior-object'
                  | 'mw-structure';
                id?: string;
              };
              if (ud?.kind === 'galaxy' && ud.id && (ud.id === 'gal-milky-way' || visIds.has(ud.id))) {
                return { kind: 'galaxy', id: ud.id };
              }
            }
          }
          if (mode === 'cosmic-web' && !enteredGalId) {
            for (let i = 0; i < hits.length; i++) {
              const ud = hits[i].object.userData as {
                kind?:
                  | 'galaxy'
                  | 'landmark'
                  | 'black-hole'
                  | 'cosmic-web'
                  | 'galaxy-interior-object'
                  | 'mw-structure';
                id?: string;
              };
              if (ud?.kind === 'cosmic-web' && ud.id) {
                const cwNode = galacticLayer.getCosmicWebNodeById(ud.id);
                if (cwNode?.record.category === 'void' && !showCosmicVoids) continue;
                if (!cwVisIds || ud.id === 'cw-local-group' || cwVisIds.has(ud.id)) {
                  return { kind: 'cosmic-web', id: ud.id };
                }
              }
            }
          }
          const firstUd = hits[0].object.userData as {
            kind?:
              | 'galaxy'
              | 'landmark'
              | 'black-hole'
              | 'cosmic-web'
              | 'galaxy-interior-object'
              | 'mw-structure';
            id?: string;
          };
          if (firstUd?.kind && firstUd?.id) {
            if (firstUd.kind === 'cosmic-web' && !showCosmicVoids) {
              const cwNode = galacticLayer.getCosmicWebNodeById(firstUd.id);
              if (cwNode?.record.category === 'void') return null;
            }
            return { kind: firstUd.kind, id: firstUd.id };
          }
        }
      }

      // Stage 2: Generous screen-space proximity fallback for distant / small targets
      if (enteredGalId) {
        const objs = galacticLayer.getInteriorObjects();
        let bestDist = 38;
        let bestId: string | null = null;
        for (let i = 0; i < objs.length; i++) {
          const obj = objs[i];
          if (!galacticLayer.getInteriorObjectPosition(obj.id, _galaxyPickVec)) continue;
          _galaxyPickVec.project(camera);
          if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
            const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
            const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
            const d = Math.hypot(sx - relX, sy - relY);
            if (d < bestDist) {
              bestDist = d;
              bestId = obj.id;
            }
          }
        }
        return bestId ? { kind: 'galaxy-interior-object', id: bestId } : null;
      }

      if (mode === 'milky-way') {
        let bestDist = 34;
        let bestHit: { kind: 'landmark' | 'black-hole' | 'mw-structure'; id: string } | null = null;
        if (includeBlackHoles) {
          for (let i = 0; i < MILKY_WAY_BLACK_HOLES.length; i++) {
            const bh = MILKY_WAY_BLACK_HOLES[i];
            if (!galacticLayer.getBlackHolePosition(bh.id, _galaxyPickVec)) continue;
            _galaxyPickVec.project(camera);
            if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
              const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
              const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
              const d = Math.hypot(sx - relX, sy - relY);
              if (d < bestDist) {
                bestDist = d;
                bestHit = { kind: 'black-hole', id: bh.id };
              }
            }
          }
        }
        for (let i = 0; i < MILKY_WAY_LANDMARKS.length; i++) {
          const lm = MILKY_WAY_LANDMARKS[i];
          if (!galacticLayer.getLandmarkPosition(lm.id, _galaxyPickVec)) continue;
          _galaxyPickVec.project(camera);
          if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
            const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
            const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
            const d = Math.hypot(sx - relX, sy - relY);
            if (d < bestDist) {
              bestDist = d;
              bestHit = { kind: 'landmark', id: lm.id };
            }
          }
        }
        if (!bestHit && includeStructures) {
          let bestStructDist = 36;
          for (let i = 0; i < MILKY_WAY_STRUCTURES.length; i++) {
            const st = MILKY_WAY_STRUCTURES[i];
            if (!galacticLayer.getMilkyWayStructurePosition(st.id, _galaxyPickVec)) continue;
            _galaxyPickVec.project(camera);
            if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
              const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
              const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
              const d = Math.hypot(sx - relX, sy - relY);
              if (d < bestStructDist) {
                bestStructDist = d;
                bestHit = { kind: 'mw-structure', id: st.id };
              }
            }
          }
        }
        return bestHit;
      }

      if (mode === 'cosmic-web') {
        const cwNodes = galacticLayer.getCosmicWebNodes();
        let bestMatchDist = 38;
        let bestMatchId: string | null = null;
        for (let i = 0; i < cwNodes.length; i++) {
          const node = cwNodes[i];
          if (node.record.category === 'void' && !showCosmicVoids) continue;
          if (!galacticLayer.getCosmicWebPosition(node.record.id, _galaxyPickVec)) continue;
          _galaxyPickVec.project(camera);
          if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
            const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
            const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
            const d = Math.hypot(sx - relX, sy - relY);
            if (d < bestMatchDist) {
              bestMatchDist = d;
              bestMatchId = node.record.id;
            }
          }
        }
        return bestMatchId ? { kind: 'cosmic-web', id: bestMatchId } : null;
      }

      const nodes = galacticLayer.getGalaxyNodes();
      let bestMatchDist = 36;
      let bestMatchId: string | null = null;
      let bestDimDist = 32;
      let bestDimId: string | null = null;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!galacticLayer.getGalaxyPosition(node.galaxy.id, _galaxyPickVec)) continue;
        _galaxyPickVec.project(camera);
        if (_galaxyPickVec.z >= -1 && _galaxyPickVec.z <= 1) {
          const sx = ((_galaxyPickVec.x + 1) / 2) * cw;
          const sy = ((-_galaxyPickVec.y + 1) / 2) * ch;
          const d = Math.hypot(sx - relX, sy - relY);
          const isMatched = !visIds || visIds.has(node.galaxy.id) || node.isMilkyWay;
          if (isMatched) {
            if (d < bestMatchDist) {
              bestMatchDist = d;
              bestMatchId = node.galaxy.id;
            }
          } else if (d < bestDimDist) {
            bestDimDist = d;
            bestDimId = node.galaxy.id;
          }
        }
      }
      const chosenId = bestMatchId ?? bestDimId;
      return chosenId ? { kind: 'galaxy', id: chosenId } : null;
    };

    const _ghostSegA = new THREE.Vector3();
    const _ghostSegB = new THREE.Vector3();
    const pickGhostPathAtPointer = (
      relX: number,
      relY: number,
      cw: number,
      ch: number
    ): boolean => {
      if (cw <= 0 || ch <= 0) return false;
      if (!lagrangePathOverlay.root.visible || !lagrangePathOverlay.ghostSnapshot.active) {
        return false;
      }
      const n = lagrangePathOverlay.ghostSnapshot.sampleCount;
      if (n < 2) return false;
      const pts = lagrangePathOverlay.ghostSnapshot.worldPoints;
      const maxDistSq = 15 * 15;

      let prevValid = false;
      let prevX = 0;
      let prevY = 0;
      for (let i = 0; i < n; i++) {
        _ghostSegB.copy(pts[i]).project(camera);
        const curValid = _ghostSegB.z >= -1 && _ghostSegB.z <= 1;
        const curX = ((_ghostSegB.x + 1) / 2) * cw;
        const curY = ((-_ghostSegB.y + 1) / 2) * ch;

        if (curValid && prevValid) {
          const dx = curX - prevX;
          const dy = curY - prevY;
          const lenSq = dx * dx + dy * dy;
          let t = 0;
          if (lenSq > 1e-4) {
            t = Math.max(0, Math.min(1, ((relX - prevX) * dx + (relY - prevY) * dy) / lenSq));
          }
          const px = prevX + dx * t;
          const py = prevY + dy * t;
          const distSq = (relX - px) * (relX - px) + (relY - py) * (relY - py);
          if (distSq <= maxDistSq) {
            return true;
          }
        } else if (curValid) {
          const distSq = (relX - curX) * (relX - curX) + (relY - curY) * (relY - curY);
          if (distSq <= maxDistSq) {
            return true;
          }
        }
        _ghostSegA.copy(_ghostSegB);
        prevValid = curValid;
        prevX = curX;
        prevY = curY;
      }
      return false;
    };

    const galaxyScreenDrag = {
      active: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      baseScreenX: 0,
      baseScreenY: 0,
      lastCommitMs: 0,
    };
    let smoothedGalScreenX = 0;
    let smoothedGalScreenY = 0;
    let hasGalaxyViewOffset = false;

    const finishGalaxyScreenDrag = (e?: PointerEvent) => {
      if (!galaxyScreenDrag.active) return;
      galaxyScreenDrag.active = false;
      controls.enabled = true;
      if (e) {
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Non-fatal
        }
      }
      galaxyScreenDrag.pointerId = -1;
      renderer.domElement.style.cursor = propsRef.current.galaxyPositionMode ? 'move' : 'grab';
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDownActive = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;

      const downRect = renderer.domElement.getBoundingClientRect();
      if (propsRef.current.displaySettings.galaxyView && smoothedGalaxyOpacity > 0.35) {
        if (propsRef.current.galaxyPositionMode || e.shiftKey) {
          galaxyScreenDrag.active = true;
          galaxyScreenDrag.pointerId = e.pointerId;
          galaxyScreenDrag.startX = e.clientX;
          galaxyScreenDrag.startY = e.clientY;
          galaxyScreenDrag.baseScreenX = propsRef.current.galaxyScreenPos.x;
          galaxyScreenDrag.baseScreenY = propsRef.current.galaxyScreenPos.y;
          galaxyScreenDrag.lastCommitMs = 0;
          controls.enabled = false;
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Non-fatal
          }
          renderer.domElement.style.cursor = 'grabbing';
        }
        return;
      }
      const downLagrangeHit = pickLagrangeMarkerAtPointer(
        e.clientX - downRect.left,
        e.clientY - downRect.top,
        downRect.width,
        downRect.height
      );
      if (downLagrangeHit) {
        return;
      }

      const downParallaxHit = pickParallaxStarAtPointer(
        e.clientX - downRect.left,
        e.clientY - downRect.top,
        downRect.width,
        downRect.height
      );
      if (downParallaxHit) {
        return;
      }

      // Only initiate orbit-path drag if the user did not press directly on a star, planet, or moon
      const bodyHit = pickCelestialObjectAtPointer(e);
      if (!bodyHit) {
        const orbitHit = pickOrbitPathAtPointer({
          event: e,
          domElement: renderer.domElement,
          camera,
          raycaster: orbitRaycaster,
          builtPlanets,
          maxScreenDistPx: 13,
        });
        if (orbitHit) {
          const targetPlanet = builtPlanets.find((bp) => bp.data.id === orbitHit.bodyId) ?? null;
          if (targetPlanet) {
            orbitDrag.active = true;
            orbitDrag.bodyId = orbitHit.bodyId;
            orbitDrag.pointerId = e.pointerId;
            orbitDrag.basePhaseOffsetDeg = orbitPhaseOffsetsRef.current[orbitHit.bodyId] ?? 0;
            orbitDrag.dragStartMeanAnomalyRad = orbitHit.meanAnomalyRad;
            orbitDrag.hasMoved = false;
            orbitDrag.lastHudSyncMs = performance.now();
            hoveredOrbitBodyId = orbitHit.bodyId;
            controls.enabled = false;
            cancelCameraFlight(cameraFlightRef.current);
            try {
              renderer.domElement.setPointerCapture(e.pointerId);
            } catch {
              // Non-fatal if pointer capture unsupported
            }
            renderer.domElement.style.cursor = 'grabbing';
            const basePhaseDays = phaseOffsetDegToDays(
              targetPlanet.data.orbitalPeriodDays,
              orbitDrag.basePhaseOffsetDeg
            );
            const curState = computeKeplerianState(
              targetPlanet.data,
              simDaysRef.current + basePhaseDays,
              propsRef.current.system.starMassSolar
            );
            const lonDeg = normalizePositiveDegrees(
              THREE.MathUtils.radToDeg(curState.trueAnomalyRad) +
                targetPlanet.data.argPeriapsisDeg +
                targetPlanet.data.longitudeAscendingNodeDeg
            );
            syncOrbitPhaseHud(targetPlanet, orbitDrag.basePhaseOffsetDeg, lonDeg);
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (galaxyScreenDrag.active) {
        pointerDownActive = false;
        finishGalaxyScreenDrag(e);
        return;
      }
      if (orbitDrag.active) {
        pointerDownActive = false;
        finishOrbitDrag(e, true);
        return;
      }
      if (!pointerDownActive) return;
      pointerDownActive = false;
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 12) return; // Was an orbit drag, not a click

      const upRect = renderer.domElement.getBoundingClientRect();
      if (propsRef.current.displaySettings.galaxyView && smoothedGalaxyOpacity > 0.35) {
        const galHit = pickGalacticTargetAtPointer(
          e.clientX - upRect.left,
          e.clientY - upRect.top,
          upRect.width,
          upRect.height
        );
        if (galHit) {
          if (galHit.kind === 'galaxy-interior-object') {
            propsRef.current.onSelectInteriorObject?.(galHit.id, false);
          } else if (galHit.kind === 'mw-structure') {
            propsRef.current.onSelectMilkyWayStructure?.(galHit.id);
          } else if (galHit.kind === 'galaxy') {
            propsRef.current.onSelectGalaxy?.(galHit.id);
          } else if (galHit.kind === 'black-hole') {
            propsRef.current.onSelectBlackHole?.(galHit.id);
          } else if (galHit.kind === 'cosmic-web') {
            propsRef.current.onSelectCosmicWeb?.(galHit.id);
          } else {
            propsRef.current.onSelectLandmark?.(galHit.id);
          }
        }
        return;
      }

      if (
        voyagerOverlay &&
        voyagerOverlay.root.visible &&
        propsRef.current.displaySettings.showVoyagerTrajectories &&
        propsRef.current.system.id === 'solar'
      ) {
        const relX = e.clientX - upRect.left;
        const relY = e.clientY - upRect.top;
        let bestVId: VoyagerId | null = null;
        let bestVDist = 30;
        for (let i = 0; i < VOYAGER_MISSIONS.length; i++) {
          const vid = VOYAGER_MISSIONS[i].id;
          if (!voyagerOverlay.getSpacecraftPosition(vid, _voyagerPickVec)) continue;
          _voyagerPickVec.project(camera);
          if (_voyagerPickVec.z >= -1 && _voyagerPickVec.z <= 1) {
            const sx = ((_voyagerPickVec.x + 1) / 2) * upRect.width;
            const sy = ((-_voyagerPickVec.y + 1) / 2) * upRect.height;
            const d = Math.hypot(sx - relX, sy - relY);
            if (d < bestVDist) {
              bestVDist = d;
              bestVId = vid;
            }
          }
        }
        if (bestVId) {
          propsRef.current.onSelectVoyager?.(bestVId);
          pendingVoyagerFocusRef.current = bestVId;
          return;
        }
      }
      if (
        customSmallBodiesOverlay &&
        customSmallBodiesOverlay.root.visible &&
        !propsRef.current.displaySettings.galaxyView &&
        !propsRef.current.displaySettings.starClusterView
      ) {
        const curCustomBodies = propsRef.current.customSmallBodies ?? [];
        const relX = e.clientX - upRect.left;
        const relY = e.clientY - upRect.top;
        let bestCId: string | null = null;
        let bestCDist = 28;
        for (let i = 0; i < curCustomBodies.length; i++) {
          const cb = curCustomBodies[i];
          if (cb.systemId !== propsRef.current.system.id || !cb.visible) continue;
          if (!customSmallBodiesOverlay.getBodyPosition(cb.id, _customBodyPickVec)) continue;
          _customBodyPickVec.project(camera);
          if (_customBodyPickVec.z >= -1 && _customBodyPickVec.z <= 1) {
            const sx = ((_customBodyPickVec.x + 1) / 2) * upRect.width;
            const sy = ((-_customBodyPickVec.y + 1) / 2) * upRect.height;
            const d = Math.hypot(sx - relX, sy - relY);
            if (d < bestCDist) {
              bestCDist = d;
              bestCId = cb.id;
            }
          }
        }
        if (bestCId) {
          propsRef.current.onSelectCustomBody?.(bestCId);
          pendingCustomBodyFocusRef.current = bestCId;
          return;
        }
      }
      const lagrangeHit = pickLagrangeMarkerAtPointer(
        e.clientX - upRect.left,
        e.clientY - upRect.top,
        upRect.width,
        upRect.height
      );
      if (lagrangeHit) {
        if (
          lagrangeHit.overlaySource === 'path' ||
          propsRef.current.displaySettings.showLagrangePath
        ) {
          setSelectedLagrangeTarget((prev) =>
            prev === lagrangeHit.pointId ? null : lagrangeHit.pointId
          );
          return;
        }
        if (lagrangeHit.overlaySource === 'sun-earth') {
          setSelectedSunEarthLPoint((prev) =>
            prev === lagrangeHit.pointId ? null : lagrangeHit.pointId
          );
          return;
        }
      }

      const parallaxHit = pickParallaxStarAtPointer(
        e.clientX - upRect.left,
        e.clientY - upRect.top,
        upRect.width,
        upRect.height
      );
      if (parallaxHit && propsRef.current.onSelectParallaxStar) {
        propsRef.current.onSelectParallaxStar(parallaxHit);
        return;
      }

      const hit = pickCelestialObjectAtPointer(e);
      if (hit) {
        if (hit.moonId && hit.bodyId && propsRef.current.onSelectMoon) {
          propsRef.current.onSelectMoon(hit.bodyId, hit.moonId);
        } else if (hit.bodyId) {
          propsRef.current.onSelectBody(hit.bodyId);
        }
        return;
      }

      // Click ANY visible asteroid rock in the Main Asteroid Belt / debris belt
      const beltHitId = pickBeltAsteroidAtPointer(
        e.clientX - upRect.left,
        e.clientY - upRect.top,
        upRect.width,
        upRect.height
      );
      if (beltHitId !== null && builtBelt && propsRef.current.onSelectBeltAsteroid) {
        const curSysNow = propsRef.current.system;
        const beltCfg = curSysNow.hasAsteroidBelt;
        const profile = getBeltAsteroidProfile({
          instanceId: beltHitId,
          systemId: curSysNow.id,
          systemName: curSysNow.name,
          starMassSolar: curSysNow.starMassSolar,
          sceneRadius: builtBelt.radii[beltHitId],
          innerSceneR: beltCfg?.innerScene ?? 22,
          outerSceneR: beltCfg?.outerScene ?? 27,
        });
        propsRef.current.onSelectBeltAsteroid(profile);
        pendingBeltAsteroidFocusRef.current = { instanceId: beltHitId, closeUp: false };
        return;
      }

      // Lowest-priority pick: real HYG background star (planets, moons, asteroids, spacecraft & galaxies always win)
      if (propsRef.current.onSelectHygStar && upRect.width > 0 && upRect.height > 0) {
        _starPickNdc.set(
          ((e.clientX - upRect.left) / upRect.width) * 2 - 1,
          -((e.clientY - upRect.top) / upRect.height) * 2 + 1
        );
        _starPickRaycaster.setFromCamera(_starPickNdc, camera);
        const tolDeg = e.pointerType === 'touch' ? 2.2 : 1.35;
        const pickedStar = pickHygStarFromWorldRay(_starPickRaycaster.ray.direction, tolDeg);
        propsRef.current.onSelectHygStar(pickedStar);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      pointerDownActive = false;
      if (galaxyScreenDrag.active) {
        finishGalaxyScreenDrag(e);
      }
      if (orbitDrag.active) {
        finishOrbitDrag(e, false);
      }
    };

    let lastHoverHit: { bodyId: string; moonId?: string } | null = null;
    let lastParallaxHoverId: string | null = null;
    let lastLagrangeHoverHit: {
      pointId: LagrangeTargetId;
      overlaySource: 'path' | 'sun-earth' | 'lagrange';
    } | null = null;
    let lastGhostPathHovered = false;

    let lastBeltHoverId: number | null = null;
    const onPointerMove = (e: PointerEvent) => {
      if (galaxyScreenDrag.active) {
        const rect = renderer.domElement.getBoundingClientRect();
        const spanX = Math.max(120, rect.width * 0.44);
        const spanY = Math.max(120, rect.height * 0.44);
        const nextX = THREE.MathUtils.clamp(
          galaxyScreenDrag.baseScreenX + (e.clientX - galaxyScreenDrag.startX) / spanX,
          -1,
          1
        );
        const nextY = THREE.MathUtils.clamp(
          galaxyScreenDrag.baseScreenY + (e.clientY - galaxyScreenDrag.startY) / spanY,
          -1,
          1
        );
        smoothedGalScreenX = nextX;
        smoothedGalScreenY = nextY;
        const now = performance.now();
        if (now - galaxyScreenDrag.lastCommitMs >= 16) {
          galaxyScreenDrag.lastCommitMs = now;
          propsRef.current.onChangeGalaxyScreenPos?.({
            x: Math.round(nextX * 1000) / 1000,
            y: Math.round(nextY * 1000) / 1000,
          });
        }
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      if (orbitDrag.active) {
        const dragPlanet = builtPlanets.find((bp) => bp.data.id === orbitDrag.bodyId) ?? null;
        if (!dragPlanet) {
          finishOrbitDrag(e, false);
          return;
        }
        const moveDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        if (moveDist > 4) {
          orbitDrag.hasMoved = true;
        }
        const hitPlane = intersectPointerWithOrbitPlane({
          event: e,
          domElement: renderer.domElement,
          camera,
          raycaster: orbitRaycaster,
          body: dragPlanet.data,
          outPoint: _orbitDragPlaneHit,
        });
        if (hitPlane && orbitDrag.hasMoved) {
          const curMeanAnomalyRad = worldPointToOrbitMeanAnomalyRad(
            dragPlanet.data,
            _orbitDragPlaneHit.x,
            _orbitDragPlaneHit.y,
            _orbitDragPlaneHit.z
          );
          const nextOffsetDeg = computeDraggedPhaseOffsetDeg({
            basePhaseOffsetDeg: orbitDrag.basePhaseOffsetDeg,
            dragStartMeanAnomalyRad: orbitDrag.dragStartMeanAnomalyRad,
            dragCurrentMeanAnomalyRad: curMeanAnomalyRad,
          });
          if (nextOffsetDeg === 0) {
            delete orbitPhaseOffsetsRef.current[dragPlanet.data.id];
          } else {
            orbitPhaseOffsetsRef.current[dragPlanet.data.id] = nextOffsetDeg;
          }

          const phaseDays = phaseOffsetDegToDays(dragPlanet.data.orbitalPeriodDays, nextOffsetDeg);
          const kState = computeKeplerianState(
            dragPlanet.data,
            simDaysRef.current + phaseDays,
            propsRef.current.system.starMassSolar
          );
          dragPlanet.root.position.set(kState.x, kState.y, kState.z);
          resetOrbitalTrail(dragPlanet.trail, kState.x, kState.y, kState.z);

          const now = performance.now();
          if (now - orbitDrag.lastHudSyncMs >= 45) {
            orbitDrag.lastHudSyncMs = now;
            const lonDeg = normalizePositiveDegrees(
              THREE.MathUtils.radToDeg(kState.trueAnomalyRad) +
                dragPlanet.data.argPeriapsisDeg +
                dragPlanet.data.longitudeAscendingNodeDeg
            );
            syncOrbitPhaseHud(dragPlanet, nextOffsetDeg, lonDeg);
          }
        }
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      if (propsRef.current.displaySettings.galaxyView && smoothedGalaxyOpacity > 0.35) {
        if (propsRef.current.galaxyPositionMode || e.shiftKey) {
          hoveredGalacticTargetRef.current = null;
          renderer.domElement.style.cursor = 'move';
          return;
        }
        const galHover = pickGalacticTargetAtPointer(relX, relY, rect.width, rect.height);
        hoveredGalacticTargetRef.current = galHover;
        renderer.domElement.style.cursor = galHover ? 'pointer' : 'grab';
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck >= 32) {
        lastHoverCheck = now;
        lastLagrangeHoverHit = pickLagrangeMarkerAtPointer(relX, relY, rect.width, rect.height);
        if (!lastLagrangeHoverHit) {
          lastGhostPathHovered = pickGhostPathAtPointer(relX, relY, rect.width, rect.height);
          if (!lastGhostPathHovered) {
            lastParallaxHoverId = pickParallaxStarAtPointer(relX, relY, rect.width, rect.height);
            if (!lastParallaxHoverId) {
              lastHoverHit = pickCelestialObjectAtPointer(e);
              if (!lastHoverHit) {
                const orbitHit = pickOrbitPathAtPointer({
                  event: e,
                  domElement: renderer.domElement,
                  camera,
                  raycaster: orbitRaycaster,
                  builtPlanets,
                  maxScreenDistPx: 12,
                });
                hoveredOrbitBodyId = orbitHit ? orbitHit.bodyId : null;
                lastBeltHoverId = hoveredOrbitBodyId
                  ? null
                  : pickBeltAsteroidAtPointer(relX, relY, rect.width, rect.height);
              } else {
                hoveredOrbitBodyId = null;
                lastBeltHoverId = null;
              }
            } else {
              lastHoverHit = null;
              hoveredOrbitBodyId = null;
              lastBeltHoverId = null;
            }
          } else {
            lastParallaxHoverId = null;
            lastHoverHit = null;
            hoveredOrbitBodyId = null;
            lastBeltHoverId = null;
          }
        } else {
          lastParallaxHoverId = null;
          lastGhostPathHovered = false;
          lastHoverHit = null;
          hoveredOrbitBodyId = null;
          lastBeltHoverId = null;
        }
      }

      if (lastLagrangeHoverHit) {
        cancelLagrangeTooltipHide();
        if (hoveredLagrangeRef.current?.pointId !== lastLagrangeHoverHit.pointId) {
          setLagrangeCsvExported(false);
        }
        renderer.domElement.style.cursor = 'pointer';
        hoveredLagrangeRef.current = {
          pointId: lastLagrangeHoverHit.pointId,
          overlaySource: lastLagrangeHoverHit.overlaySource,
          relX,
          relY,
          source: 'canvas',
        };
        if (hoveredGhostPathRef.current?.source === 'canvas') {
          hoveredGhostPathRef.current = null;
        }
        if (hoverCursorStateRef.current?.source === 'canvas') {
          hoverCursorStateRef.current = null;
        }
      } else if (lastGhostPathHovered) {
        renderer.domElement.style.cursor = 'crosshair';
        hoveredGhostPathRef.current = {
          relX,
          relY,
          source: 'canvas',
        };
        if (hoveredLagrangeRef.current?.source === 'canvas') {
          scheduleLagrangeTooltipHide('canvas');
        }
        if (hoverCursorStateRef.current?.source === 'canvas') {
          hoverCursorStateRef.current = null;
        }
      } else {
        if (hoveredLagrangeRef.current?.source === 'canvas') {
          scheduleLagrangeTooltipHide('canvas');
        }
        if (hoveredGhostPathRef.current?.source === 'canvas') {
          hoveredGhostPathRef.current = null;
        }
        if (lastHoverHit && propsRef.current.displaySettings.showHillSphere) {
          renderer.domElement.style.cursor = 'crosshair';
          hoverCursorStateRef.current = {
            bodyId: lastHoverHit.bodyId,
            moonId: lastHoverHit.moonId,
            relX,
            relY,
            source: 'canvas',
          };
        } else if (lastParallaxHoverId || lastHoverHit || lastBeltHoverId !== null) {
          renderer.domElement.style.cursor = 'pointer';
          hoverCursorStateRef.current = null;
        } else if (hoveredOrbitBodyId) {
          renderer.domElement.style.cursor = 'ew-resize';
          if (hoverCursorStateRef.current?.source === 'canvas') {
            hoverCursorStateRef.current = null;
          }
        } else {
          renderer.domElement.style.cursor = 'grab';
          if (hoverCursorStateRef.current?.source === 'canvas') {
            hoverCursorStateRef.current = null;
          }
        }
      }
    };

    const onPointerLeave = () => {
      if (!orbitDrag.active) {
        hoveredOrbitBodyId = null;
        lastParallaxHoverId = null;
        lastLagrangeHoverHit = null;
        lastGhostPathHovered = false;
        lastBeltHoverId = null;
        hoveredGalacticTargetRef.current = null;
        renderer.domElement.style.cursor = 'grab';
      }
      if (hoverCursorStateRef.current?.source === 'canvas') {
        hoverCursorStateRef.current = null;
      }
      if (hoveredLagrangeRef.current?.source === 'canvas') {
        scheduleLagrangeTooltipHide('canvas');
      }
      if (hoveredGhostPathRef.current?.source === 'canvas') {
        hoveredGhostPathRef.current = null;
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!propsRef.current.displaySettings.galaxyView || smoothedGalaxyOpacity < 0.35) {
        // Double-click any belt asteroid rock to go straight inside / close-up cutaway
        const beltHitId = pickBeltAsteroidAtPointer(
          e.clientX - rect.left,
          e.clientY - rect.top,
          rect.width,
          rect.height
        );
        if (beltHitId !== null && builtBelt && propsRef.current.onSelectBeltAsteroid) {
          const curSysNow = propsRef.current.system;
          const beltCfg = curSysNow.hasAsteroidBelt;
          const profile = getBeltAsteroidProfile({
            instanceId: beltHitId,
            systemId: curSysNow.id,
            systemName: curSysNow.name,
            starMassSolar: curSysNow.starMassSolar,
            sceneRadius: builtBelt.radii[beltHitId],
            innerSceneR: beltCfg?.innerScene ?? 22,
            outerSceneR: beltCfg?.outerScene ?? 27,
          });
          propsRef.current.onSelectBeltAsteroid(profile);
          pendingBeltAsteroidFocusRef.current = { instanceId: beltHitId, closeUp: true };
        }
        return;
      }
      const galHit = pickGalacticTargetAtPointer(
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height
      );
      if (!galHit) return;
      if (galHit.kind === 'galaxy-interior-object') {
        propsRef.current.onSelectInteriorObject?.(galHit.id, true);
      } else if (galHit.kind === 'mw-structure') {
        propsRef.current.onSelectMilkyWayStructure?.(galHit.id);
      } else if (galHit.kind === 'galaxy') {
        if (galHit.id === 'gal-milky-way') {
          propsRef.current.onChangeGalaxyScaleMode?.('milky-way');
        } else {
          propsRef.current.onEnterGalaxy?.(galHit.id);
        }
      } else if (galHit.kind === 'black-hole') {
        propsRef.current.onSelectBlackHole?.(galHit.id);
      } else if (galHit.kind === 'cosmic-web') {
        if (galHit.id === 'cw-local-group') {
          propsRef.current.onChangeGalaxyScaleMode?.('local-group');
        } else {
          propsRef.current.onSelectCosmicWeb?.(galHit.id);
        }
      } else if (galHit.kind === 'landmark') {
        if (galHit.id === 'mw-solar-system') {
          propsRef.current.onReturnToSolarSystem?.();
        } else {
          propsRef.current.onSelectLandmark?.(galHit.id);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);

    // 8. Resize Handling (must skip while WebXR is presenting)
    const onResize = () => {
      if (!container || renderer.xr.isPresenting) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      if (
        hasGalaxyViewOffset &&
        propsRef.current.displaySettings.galaxyView &&
        (Math.abs(smoothedGalScreenX) > 1e-4 || Math.abs(smoothedGalScreenY) > 1e-4)
      ) {
        camera.setViewOffset(
          w,
          h,
          -smoothedGalScreenX * w * 0.44,
          -smoothedGalScreenY * h * 0.44,
          w,
          h
        );
      } else {
        camera.updateProjectionMatrix();
      }
      renderer.setSize(w, h);
      if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
      }
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObserver?.observe(container);

    // 9. Animation & Keplerian Simulation Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let lastTelemetryPush = 0;
    let lastEclipseSignature = '';
    let lastPushedSimDays = Number.NaN;
    let lastPushedSystemId = '';
    let lastPushedFocusId: string | null = null;
    let lastPushedMoonId: string | null = null;
    let smoothedApparentBrightness = 0.65;
    let smoothedBloomStrength = 0.44;
    let smoothedBloomRadius = 0.56;
    let smoothedBloomThreshold = 0.89;
    let smoothedStreakIntensity = 0;
    let smoothedStressIntensity = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateProjectedLabel(
      bodyId: string,
      worldX: number,
      worldY: number,
      worldZ: number,
      visualRadius: number,
      visible: boolean,
      width: number,
      height: number,
      opacityScale = 1
    ) {
      updateProjectedBodyLabel({
        el: labelRefs.current[bodyId],
        camera,
        worldX,
        worldY,
        worldZ,
        yOffset: visualRadius * 1.35 + 0.35,
        visible,
        width,
        height,
        opacity: opacityScale,
      });
    }

    function updateProjectedParallaxLabel(
      starId: string,
      worldX: number,
      worldY: number,
      worldZ: number,
      visible: boolean,
      width: number,
      height: number
    ) {
      const el = parallaxLabelRefs.current[starId];
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      _projVec.set(worldX, worldY + 2.4, worldZ);
      _projVec.project(camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = ((-_projVec.y + 1) / 2) * height;
      if (sx < -60 || sx > width + 60 || sy < 44 || sy > height - 44) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    function updateProjectedLagrangeLabel(
      pointId: string,
      worldX: number,
      worldY: number,
      worldZ: number,
      visible: boolean,
      width: number,
      height: number
    ) {
      const el = lagrangeLabelRefs.current[pointId];
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        return;
      }

      _projVec.set(worldX, worldY + 1.05, worldZ);
      _projVec.project(camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        return;
      }

      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = ((-_projVec.y + 1) / 2) * height;
      if (sx < -40 || sx > width + 40 || sy < 40 || sy > height - 40) {
        el.style.opacity = '0';
        return;
      }

      el.style.opacity = '1';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    function updateProjectedSunEarthLagrangeLabel(
      pointId: string,
      worldX: number,
      worldY: number,
      worldZ: number,
      visible: boolean,
      width: number,
      height: number
    ) {
      const el = sunEarthLagrangeLabelRefs.current[pointId];
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      _projVec.set(worldX, worldY, worldZ);
      _projVec.project(camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = ((-_projVec.y + 1) / 2) * height;
      if (sx < 24 || sx > width - 24 || sy < 48 || sy > height - 68) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy + 14).toFixed(1)}px, 0) translate(-50%, 0%)`;
    }

    function updateProjectedHeliosphereLabel(
      key: string,
      worldX: number,
      worldY: number,
      worldZ: number,
      visible: boolean,
      width: number,
      height: number
    ) {
      const el = heliopauseLabelRefs.current[key];
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        return;
      }

      _projVec.set(worldX, worldY, worldZ);
      _projVec.project(camera);
      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        return;
      }

      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = ((-_projVec.y + 1) / 2) * height;
      if (sx < 40 || sx > width - 40 || sy < 54 || sy > height - 60) {
        el.style.opacity = '0';
        return;
      }

      el.style.opacity = '1';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    function updateParallaxEllipseGeometry(
      sys: StarSystemData,
      observer: CelestialBodyData
    ) {
      const period = Math.max(0.01, observer.orbitalPeriodDays);
      const invOrbitR = 1 / Math.max(0.001, observer.orbitRadiusScene);
      const baselineScale = computeVisualBaselineFactor(
        sys,
        observer,
        observer.semiMajorAxisAU
      );

      for (let b = 0; b < parallaxOverlay.benchmarks.length; b++) {
        const bm = parallaxOverlay.benchmarks[b];
        const posAttr = bm.ellipseLoop.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const amp = PARALLAX_VISUAL_GAIN / bm.spec.distancePc;

        for (let s = 0; s < PARALLAX_ELLIPSE_SEGMENTS; s++) {
          const sampleDays = (s / PARALLAX_ELLIPSE_SEGMENTS) * period;
          const st = computeKeplerianState(observer, sampleDays, sys.starMassSolar);
          const bx = st.x * invOrbitR * baselineScale;
          const by = st.y * invOrbitR * baselineScale;
          const bz = st.z * invOrbitR * baselineScale;

          _vec3D
            .set(
              bm.baseDir.x - bx * amp,
              bm.baseDir.y - by * amp,
              bm.baseDir.z - bz * amp
            )
            .normalize()
            .multiplyScalar(PARALLAX_SKY_RADIUS);
          posAttr.setXYZ(s, _vec3D.x, _vec3D.y, _vec3D.z);
        }
        posAttr.needsUpdate = true;
      }
    }

    let prevZenModeState = propsRef.current.zenMode;
    let zenLabelFadeRemainingSec = 0;
    let lastReportedEclipseDilation: number | null = null;

    function findStarSystemById(systemId: string): StarSystemData {
      const catalog = propsRef.current.allStarSystems ?? STAR_SYSTEMS;
      return catalog.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
    }

    function resetInterstellarVisuals() {
      if (systemRoot.scale.x !== 1) {
        systemRoot.scale.setScalar(1);
      }
      if (
        !renderer.xr.isPresenting &&
        !cameraFlightRef.current.active &&
        Math.abs(cameraFlightRef.current.fovVelocity) < 1e-3 &&
        Math.abs(camera.fov - BASE_CAMERA_FOV_DEG) > 0.02
      ) {
        camera.fov = BASE_CAMERA_FOV_DEG;
        camera.updateProjectionMatrix();
      }
      controls.maxDistance = 270;
      warpField.hide();
      const veilEl = interstellarVeilRef.current;
      if (veilEl && veilEl.style.opacity !== '0') {
        veilEl.style.opacity = '0';
      }
    }

    function abortInterstellarTransition(commitPendingDestination: boolean) {
      const iso = interstellarStateRef.current;
      if (!iso.active) {
        resetInterstellarVisuals();
        return;
      }
      if (commitPendingDestination && !iso.swapped) {
        iso.swapped = true;
        const destSys = findStarSystemById(iso.toSystemId);
        const destStartDays = destSys.id === 'solar' ? SOLAR_INITIAL_EPOCH_DAYS : 0;
        simDaysRef.current = destStartDays;
        prevSystemIdRef.current = destSys.id;
        systemChangeRef.current = null;
        loadSystemScene(destSys);
        lastParallaxKey = '';
        propsRef.current.onCommitInterstellarSystem?.(destSys.id, iso.targetPlanetId);
      }
      iso.active = false;
      cancelInterstellarPendingRef.current = false;
      resetInterstellarVisuals();
      trajectoryParticles.hide();
      controls.enableDamping = !isSoftwareGl;
      propsRef.current.onFastTravelComplete?.();
    }

    function tick() {
      if (disposed) return;

      const isXrPresenting = renderer.xr.isPresenting;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const isoReducedMotion = Boolean(reducedMotionQuery?.matches);

      // Handle external cancellation of an active interstellar transition (e.g. clicking top-bar system or Reset)
      if (cancelInterstellarPendingRef.current) {
        cancelInterstellarPendingRef.current = false;
        if (interstellarStateRef.current.active) {
          interstellarStateRef.current.active = false;
          resetInterstellarVisuals();
          controls.enableDamping = !isSoftwareGl;
        }
      }

      // Initialize new interstellar Fast Travel request if queued
      if (pendingInterstellarReqRef.current) {
        const req = pendingInterstellarReqRef.current;
        pendingInterstellarReqRef.current = null;
        const destSys = findStarSystemById(req.toSystemId);
        if (isXrPresenting) {
          const destStartDays = destSys.id === 'solar' ? SOLAR_INITIAL_EPOCH_DAYS : 0;
          simDaysRef.current = destStartDays;
          prevSystemIdRef.current = destSys.id;
          systemChangeRef.current = null;
          loadSystemScene(destSys);
          lastParallaxKey = '';
          if (activeXrMode === 'ar') {
            const arPose = computeArTabletopRigPose(
              destSys.orreryOuterRadius,
              propsRef.current.displaySettings.arScalePreset,
              activeXrRefSpaceType
            );
            xrRig.scale.setScalar(arPose.invScale);
            xrRig.position.set(arPose.rigPos[0], arPose.rigPos[1], arPose.rigPos[2]);
            xrRig.rotation.set(0, 0, 0);
            lastArScalePreset = propsRef.current.displaySettings.arScalePreset;
          } else {
            xrRig.position.set(...destSys.defaultCameraPos);
            xrRig.rotation.set(
              0,
              computeVrRigYawRadians(xrRig.position, { x: 0, z: 0 }),
              0
            );
          }
          xrManualOffset = false;
          propsRef.current.onCommitInterstellarSystem?.(destSys.id, req.targetPlanetId);
          propsRef.current.onFastTravelComplete?.();
        } else {
          cancelCameraFlight(cameraFlightRef.current);
          beginInterstellarTransition(
            interstellarStateRef.current,
            req,
            camera.position,
            controls.target,
            loadedSystem.orreryOuterRadius,
            destSys.orreryOuterRadius,
            isoReducedMotion
          );
        }
      }

      // Advance 3-phase interstellar camera transition & execute midpoint scene handoff seamlessly
      let activeIsoSample: InterstellarPhaseSample | null = null;
      if (interstellarStateRef.current.active && !isXrPresenting) {
        const iso = interstellarStateRef.current;
        iso.progress = Math.min(1, iso.progress + dt / Math.max(0.05, iso.duration));
        activeIsoSample = evaluateInterstellarPhase(iso.progress, isoReducedMotion, iso.easingCurve);

        if (activeIsoSample.shouldSwap && !iso.swapped) {
          iso.swapped = true;
          const destSys = findStarSystemById(iso.toSystemId);
          const destStartDays = destSys.id === 'solar' ? SOLAR_INITIAL_EPOCH_DAYS : 0;
          simDaysRef.current = destStartDays;
          prevSystemIdRef.current = destSys.id;
          systemChangeRef.current = null;
          loadSystemScene(destSys);
          lastParallaxKey = '';
          propsRef.current.onCommitInterstellarSystem?.(destSys.id, iso.targetPlanetId);
        }

        systemRoot.scale.setScalar(activeIsoSample.systemScale);
        if (Math.abs(camera.fov - activeIsoSample.fovDeg) > 0.02) {
          camera.fov = activeIsoSample.fovDeg;
          camera.updateProjectionMatrix();
        }
      } else {
        resetInterstellarVisuals();
        // Handle immediate star system swap if triggered outside interstellar Fast Travel
        if (systemChangeRef.current) {
          const nextSys = systemChangeRef.current;
          loadSystemScene(nextSys);
          systemChangeRef.current = null;
          lastParallaxKey = '';
          if (isXrPresenting) {
            if (activeXrMode === 'ar') {
              const arPose = computeArTabletopRigPose(
                nextSys.orreryOuterRadius,
                propsRef.current.displaySettings.arScalePreset,
                activeXrRefSpaceType
              );
              xrRig.scale.setScalar(arPose.invScale);
              xrRig.position.set(arPose.rigPos[0], arPose.rigPos[1], arPose.rigPos[2]);
              xrRig.rotation.set(0, 0, 0);
              lastArScalePreset = propsRef.current.displaySettings.arScalePreset;
            } else {
              xrRig.position.set(...nextSys.defaultCameraPos);
              xrRig.rotation.set(
                0,
                computeVrRigYawRadians(xrRig.position, { x: 0, z: 0 }),
                0
              );
            }
            xrManualOffset = false;
          }
        }
      }

      const {
        focusedBodyId: propsFocus,
        focusedMoonId: curMoonFocus,
        focusedParallaxStarId: curParallaxStarFocus,
        isPlaying: playing,
        timeScaleDaysPerSec: speed,
        displaySettings: curDisplay,
        zenMode: curZenMode,
        discoveryMode: curDiscoveryMode,
        discoveryMatchIds: curDiscoveryMatchIds,
        starClusterVisibleIds: curClusterVisibleIds,
        selectedClusterStarId: curSelectedClusterStarId,
        starClusterOptions: curClusterOptions,
        galaxyScaleMode: curGalaxyScaleMode,
        galaxyVisibleIds: curGalaxyVisibleIds,
        cosmicWebVisibleIds: curCosmicWebVisibleIds,
        selectedGalaxyId: curSelectedGalaxyId,
        enteredGalaxyId: curEnteredGalaxyId,
        selectedInteriorObjectId: curSelectedInteriorObjectId,
        selectedLandmarkId: curSelectedLandmarkId,
        selectedMilkyWayStructureId: curSelectedMwStructureId,
        selectedBlackHoleId: curSelectedBlackHoleId,
        selectedCosmicWebId: curSelectedCosmicWebId,
        galaxyLayerOptions: curGalaxyLayerOptions,
        selectedBeltAsteroidId: curSelectedBeltAsteroidId,
        selectedVoyagerId: curSelectedVoyagerId,
        selectedNasaSpacecraftId: curSelectedNasaSpacecraftId,
        customSmallBodies: curCustomSmallBodies,
        customBodyDraftPreview: curCustomBodyDraftPreview,
        selectedCustomBodyId: curSelectedCustomBodyId,
        cameraViewMode: viewMode,
        orbitSnap: curOrbitSnap,
        onEclipseDilationChange: pushEclipseDilation,
        onTelemetryUpdate: pushTelemetry,
        onParallaxUpdate: pushParallax,
      } = propsRef.current;
      const curSys = loadedSystem;
      const curFocus =
        interstellarStateRef.current.active && interstellarStateRef.current.swapped
          ? interstellarStateRef.current.targetPlanetId
          : propsFocus;

      const {
        showOrbits: orbitsVis,
        showCircularOrbits: circularOrbitsVis,
        showTrails: trailsVis,
        fadeOrbit: curFadeOrbit,
        trailFadeStrength: curTrailFadeStrength,
        trailLengthFraction: curTrailLengthFraction,
        depthFadeTrails: curDepthFadeTrails,
        orbitColors: curOrbitColors,
        showHabitableZone: hzVis,
        showOrreryDial: dialVis,
        showEclipticGrid: eclipticGridVis,
        showGravityWell: rawGravityWellVis,
        showLagrangePoints: curShowLagrange,
        showSunEarthLagrange: curShowSunEarthLagrange,
        showLagrangeContours: rawLagrangeContoursVis,
        showLagrangePath: curShowLagrangePath,
        showHaloOrbits: curShowHaloOrbits,
        showL4L5Labels: curShowL4L5Labels,
        showHillSphere: curShowHillSphere,
        showStabilityHeatmap: rawShowStabilityHeatmap,
        showHeliopause: curShowHeliopause,
        showVoyagerTrajectories: curShowVoyager,
        showSolarEjecta: rawShowSolarEjecta,
        showGravityAssist: curShowGravityAssist,
        showDopplerShift: curShowDopplerShift,
        parallaxView: curParallaxView,
        sunIntensity: curSunIntensity,
        ambientLightIntensity: curAmbientLightIntensity,
        directionalSunlightIntensity: curDirectionalSunlightIntensity,
        starGlowIntensity: curStarGlowIntensity,
        showBloomLensFlares: curBloomLensFlares,
        lightingEnvironment: curLightingEnvironment,
        ambientLightEnabled: curAmbientEnabled,
        dynamicLighting: curDynamicLighting,
        showVelocityVectors: curShowVelocityVectors,
        showAllVelocityVectors: curShowAllVelocityVectors,
        showTidalForces: curShowTidalForces,
        showRings: ringsVis,
        showConstellations: rawConstellationsVis,
        showCelestialSphere: rawCelestialSphereVis,
        showResonances: rawResonancesVis,
        showResonanceMap: rawResonanceMapVis,
        showResonanceChains: rawResonanceChainsVis,
        showCollisionProximity: rawCollisionProximityVis,
        showSpectralClasses: spectralClassesVis,
        showRotation: rotationVis,
        starClusterView: curStarClusterView,
        galaxyView: curGalaxyView,
        lightTravelDelay: curLightTravelDelay,
        lightDelayScale: curLightDelayScale,
        surfaceColorMode: curSurfaceColorMode,
        surfaceMaterialSource: curSurfaceMaterialSource,
        bodyMaterialOverrides: curBodyMaterialOverrides,
        showPlanetInterior: curShowPlanetInterior,
        vrEnvironment: curVrEnvironment,
        vrEnvironmentDesktopPreview: curVrEnvironmentDesktopPreview,
        cameraEasingCurve: curCameraEasingCurve,
        cameraSpringStiffness: curCameraSpringStiffness,
        cameraSpringDamping: curCameraSpringDamping,
        showTrajectoryParticles: rawShowTrajectoryParticles,
      } = curDisplay;

      // Headset Quality: Smooth mode (default) temporarily hides the heaviest optional
      // analytical/particle overlays and caps planet & sky textures to 2048 px while presenting in XR.
      // Leaving XR or choosing Full restores every overlay & texture resolution automatically.
      const isXrSmoothMode =
        isXrPresenting && (curDisplay.headsetQuality ?? 'smooth') === 'smooth';
      if (isXrSmoothMode !== xrSmoothTextureCapApplied) {
        xrSmoothTextureCapApplied = isXrSmoothMode;
        const capPx = isXrSmoothMode ? 2048 : null;
        setXrMaxTextureWidthCap(capPx);
        realSkySphere.setTextureWidthCap(capPx);
        albedoManager.setMaxTextureWidthCap(capPx);
      }
      const gravityWellVis = isXrSmoothMode ? false : rawGravityWellVis;
      const lagrangeContoursVis = isXrSmoothMode ? false : rawLagrangeContoursVis;
      const curShowStabilityHeatmap = isXrSmoothMode ? false : rawShowStabilityHeatmap;
      const curShowSolarEjecta = isXrSmoothMode ? false : rawShowSolarEjecta;
      const constellationsVis = isXrSmoothMode ? false : rawConstellationsVis;
      const celestialSphereVis = isXrSmoothMode ? false : rawCelestialSphereVis;
      const resonancesVis = isXrSmoothMode ? false : rawResonancesVis;
      const resonanceMapVis = isXrSmoothMode ? false : rawResonanceMapVis;
      const resonanceChainsVis = isXrSmoothMode ? false : rawResonanceChainsVis;
      const collisionProximityVis = isXrSmoothMode ? false : rawCollisionProximityVis;
      const curShowTrajectoryParticles = isXrSmoothMode ? false : rawShowTrajectoryParticles;
      const curHighlightedInteriorLayerId =
        propsRef.current.highlightedInteriorLayerId ?? null;
      const curInteriorJourneyDepthFrac =
        typeof propsRef.current.interiorJourneyDepthFrac === 'number'
          ? propsRef.current.interiorJourneyDepthFrac
          : null;
      if (curZenMode && !prevZenModeState) {
        zenLabelFadeRemainingSec = 0.25;
      } else if (!curZenMode) {
        zenLabelFadeRemainingSec = 0;
      } else if (zenLabelFadeRemainingSec > 0) {
        zenLabelFadeRemainingSec = Math.max(0, zenLabelFadeRemainingSec - dt);
      }
      prevZenModeState = curZenMode;

      const hudLabelsAllowed = !curZenMode || zenLabelFadeRemainingSec > 0;
      const labelsVis = curDisplay.showLabels && hudLabelsAllowed;
      const curShowLagrangeLabels = hudLabelsAllowed;
      const curShowHillSphereLabels = labelsVis;
      const curShowHeliopauseLabels = labelsVis;
      const curParallaxLabels = hudLabelsAllowed;
      const curShowConstellationLabels = hudLabelsAllowed;
      const curShowResonanceLabels = hudLabelsAllowed;
      const curShowSpectralLabels = hudLabelsAllowed;
      const curShowRotationLabels = hudLabelsAllowed;
      const curShowStarClusterLabels = hudLabelsAllowed;

      let shouldResetTrails = resetTrailsPendingRef.current;
      resetTrailsPendingRef.current = false;

      // Smooth perceptual critically-damped easing for simulation time-scale adjustments
      const prefersReducedMotion = Boolean(reducedMotionQuery?.matches);
      const desiredTimeScale = playing ? speed : 0;
      if (shouldResetTrails && !playing) {
        snapTimeScaleEaser(timeScaleEaser, 0);
      }
      const effectiveSpeed = stepTimeScaleEaser(timeScaleEaser, desiredTimeScale, dt, {
        smoothTimeSec: playing
          ? DEFAULT_TIME_SCALE_SMOOTH_TIME_SEC
          : PAUSE_COAST_SMOOTH_TIME_SEC,
        reducedMotion: prefersReducedMotion,
      });
      const isTimeScaleTransitioning = !timeScaleEaser.isSettled;
      const emitTimeScale = propsRef.current.onEffectiveTimeScaleChange;
      if (emitTimeScale) {
        const nowEmitMs = performance.now();
        const stateChanged = isTimeScaleTransitioning !== lastReportedTransitioning;
        const speedDelta = Math.abs(effectiveSpeed - lastReportedEasedSpeed);
        const relThreshold = Math.max(0.005, Math.abs(lastReportedEasedSpeed) * 0.015);
        if (
          stateChanged ||
          (isTimeScaleTransitioning &&
            nowEmitMs - lastTimeScaleEmitMs >= 40 &&
            speedDelta >= relThreshold)
        ) {
          lastReportedEasedSpeed = effectiveSpeed;
          lastReportedTransitioning = isTimeScaleTransitioning;
          lastTimeScaleEmitMs = nowEmitMs;
          emitTimeScale(effectiveSpeed, isTimeScaleTransitioning);
        }
      }

      const prevSimDays = simDaysRef.current;
      let stepSpeed = effectiveSpeed;
      let activeEclipseDilation: number | null = null;
      if (playing && curFocus && Math.abs(effectiveSpeed) > 0.14) {
        const focusPlanetData = curSys.planets.find(
          (p) => p.id === curFocus && p.moons && p.moons.length > 0
        );
        if (focusPlanetData) {
          const activeNow = evaluatePlanetEclipsesAtEpoch(
            curSys,
            focusPlanetData,
            prevSimDays
          ).filter((ae) => ae.status === 'active');
          if (activeNow.length > 0) {
            const sign = effectiveSpeed >= 0 ? 1 : -1;
            const slowCap = Math.min(Math.abs(effectiveSpeed), 0.12);
            stepSpeed = sign * slowCap;
            activeEclipseDilation = stepSpeed;
          }
        }
      }
      if (pushEclipseDilation && activeEclipseDilation !== lastReportedEclipseDilation) {
        const changed =
          (activeEclipseDilation === null) !== (lastReportedEclipseDilation === null) ||
          (activeEclipseDilation !== null &&
            lastReportedEclipseDilation !== null &&
            Math.abs(activeEclipseDilation - lastReportedEclipseDilation) > 0.005);
        if (changed) {
          lastReportedEclipseDilation = activeEclipseDilation;
          pushEclipseDilation(activeEclipseDilation);
        }
      }
      if (Math.abs(stepSpeed) > 1e-6) {
        simDaysRef.current += dt * stepSpeed;
      }
      const simDays = simDaysRef.current;

      // Global scene lighting environment preset & dynamic ray-traced shadow controls
      const lightTargets = resolveLightingRigTargets(
        curLightingEnvironment,
        curAmbientEnabled,
        curSunIntensity,
        baseStarIntensity,
        curAmbientLightIntensity,
        curDirectionalSunlightIntensity
      );
      if (!prefersReducedMotion) {
        const orbitFlowRate = playing ? 1.0 : 0.24;
        orbitAnimElapsedSec += dt * orbitFlowRate;
      }
      const lightLerp = 1 - Math.exp(-7.5 * dt);

      _ambientTargetColor.set(lightTargets.ambientColorHex);
      ambientLight.color.lerp(_ambientTargetColor, lightLerp);
      ambientLight.intensity = THREE.MathUtils.damp(
        ambientLight.intensity,
        lightTargets.ambientIntensity,
        7.5,
        dt
      );

      _hemiSkyTargetColor.set(lightTargets.hemiSkyColorHex);
      _hemiGroundTargetColor.set(lightTargets.hemiGroundColorHex);
      hemiLight.color.lerp(_hemiSkyTargetColor, lightLerp);
      hemiLight.groundColor.lerp(_hemiGroundTargetColor, lightLerp);
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        lightTargets.hemiIntensity,
        7.5,
        dt
      );

      _dirTargetColor.set(lightTargets.directionalColorHex);
      keyDirLight.color.lerp(_dirTargetColor, lightLerp);
      keyDirLight.intensity = THREE.MathUtils.damp(
        keyDirLight.intensity,
        lightTargets.directionalIntensity,
        7.5,
        dt
      );
      _dirTargetPos.set(
        lightTargets.directionalPosition[0],
        lightTargets.directionalPosition[1],
        lightTargets.directionalPosition[2]
      );
      keyDirLight.position.lerp(_dirTargetPos, lightLerp);

      starPointLight.intensity = THREE.MathUtils.damp(
        starPointLight.intensity,
        lightTargets.starPointIntensity,
        7.5,
        dt
      );
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        lightTargets.environmentIntensity,
        7.5,
        dt
      );
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        lightTargets.toneMappingExposure,
        7.5,
        dt
      );

      if (curDynamicLighting !== prevDynamicLighting) {
        prevDynamicLighting = curDynamicLighting;
        const shadowsOn = !isSoftwareGl && curDynamicLighting;
        renderer.shadowMap.enabled = shadowsOn;
        renderer.shadowMap.needsUpdate = true;
        starPointLight.castShadow = shadowsOn;
        keyDirLight.castShadow = shadowsOn;
      }

      // Visibility toggles & lazy on-demand construction of heavy analytical overlays
      if (dialGroup) dialGroup.visible = dialVis;
      if (hzMesh) {
        hzMesh.visible = hzVis || curDiscoveryMode;
        const hzMat = hzMesh.material as THREE.MeshBasicMaterial;
        hzMat.opacity = curDiscoveryMode ? 0.96 : 0.85;
      }
      if (hzDiscoveryGroup) {
        hzDiscoveryGroup.visible = curDiscoveryMode;
        if (curDiscoveryMode) {
          const edgeMat = hzDiscoveryGroup.userData.edgeMat as THREE.MeshBasicMaterial | undefined;
          if (edgeMat) {
            edgeMat.opacity = 0.5 + 0.16 * Math.sin(elapsed * 1.9);
          }
        }
      }
      if (eclipticGridVis && !eclipticGridGroup) {
        eclipticGridGroup = buildEclipticGridGroup(curSys);
        systemRoot.add(eclipticGridGroup);
      }
      if (eclipticGridGroup) eclipticGridGroup.visible = eclipticGridVis;

      if (circularOrbitsVis && !circularOrbitOverlay) {
        circularOrbitOverlay = buildCircularOrbitOverlay(curSys);
        systemRoot.add(circularOrbitOverlay.root);
      }
      if (circularOrbitOverlay) {
        circularOrbitOverlay.root.visible = circularOrbitsVis;
        if (circularOrbitsVis) {
          circularOrbitOverlay.updateFocus(curFocus);
        }
      }

      if (gravityWellVis && !gravityWellOverlay) {
        gravityWellOverlay = buildGravityWellOverlay(curSys);
        systemRoot.add(gravityWellOverlay.root);
      }
      if (gravityWellOverlay) gravityWellOverlay.root.visible = gravityWellVis;

      if (lagrangeContoursVis && !lagrangeContoursOverlay) {
        lagrangeContoursOverlay = buildLagrangeContoursOverlay(curSys);
        systemRoot.add(lagrangeContoursOverlay.root);
      }
      if (lagrangeContoursOverlay) lagrangeContoursOverlay.root.visible = lagrangeContoursVis;

      if (resonancesVis && !orbitalResonanceOverlay) {
        orbitalResonanceOverlay = buildOrbitalResonanceOverlay(curSys);
        systemRoot.add(orbitalResonanceOverlay.root);
      }
      if (orbitalResonanceOverlay) orbitalResonanceOverlay.root.visible = resonancesVis;

      if (resonanceMapVis && !resonanceMapOverlay) {
        resonanceMapOverlay = buildResonanceMapOverlay(curSys);
        systemRoot.add(resonanceMapOverlay.root);
      }
      if (resonanceMapOverlay) resonanceMapOverlay.root.visible = resonanceMapVis;

      if (resonanceChainsVis && !resonanceChainOverlay) {
        resonanceChainOverlay = buildResonanceChainOverlay(curSys);
        systemRoot.add(resonanceChainOverlay.root);
      }
      if (resonanceChainOverlay) resonanceChainOverlay.root.visible = resonanceChainsVis;

      if (collisionProximityVis && !collisionProximityOverlay) {
        collisionProximityOverlay = buildCollisionProximityOverlay(curSys);
        systemRoot.add(collisionProximityOverlay.root);
      }
      if (collisionProximityOverlay) {
        collisionProximityOverlay.root.visible = collisionProximityVis;
      }

      if (curShowHeliopause && !builtHeliosphere) {
        builtHeliosphere = buildHeliosphereBoundaryGroup(curSys);
        systemRoot.add(builtHeliosphere.root);
      }
      if (builtHeliosphere) {
        builtHeliosphere.root.visible =
          curShowHeliopause && !curGalaxyView && !curStarClusterView;
      }

      const voyagerActive =
        curShowVoyager && curSys.id === 'solar' && !curGalaxyView && !curStarClusterView;
      if (voyagerActive) {
        voyagerEpochDate.setTime(J2000_EPOCH_UTC_MS + simDaysRef.current * 86_400_000);
        if (!voyagerOverlay) {
          voyagerOverlay = buildVoyagerOverlay(
            voyagerEpochDate,
            curSys.heliosphere.terminationShockScene,
            curSys.heliosphere.heliopauseScene
          );
          systemRoot.add(voyagerOverlay.root);
        }
        voyagerOverlay.root.visible = true;
        voyagerOverlay.update({
          epochDate: voyagerEpochDate,
          camera,
          selectedVoyagerId: curSelectedVoyagerId,
          terminationShockScene: curSys.heliosphere.terminationShockScene,
          heliopauseScene: curSys.heliosphere.heliopauseScene,
        });
      } else if (voyagerOverlay) {
        voyagerOverlay.root.visible = false;
      }

      // 3D Solar Ejecta Visuals (Prominence Loops, CME Bow-Shock Wavefronts, Parker-Spiral Plasma)
      const solarEjectaActive =
        curShowSolarEjecta && !curGalaxyView && !curStarClusterView;
      if (solarEjectaActive) {
        if (!solarEjectaOverlay) {
          solarEjectaOverlay = buildSolarEjectaOverlay(curSys);
          systemRoot.add(solarEjectaOverlay.root);
        }
        solarEjectaOverlay.root.visible = true;
        solarEjectaOverlay.update(elapsed, dt, curSunIntensity);
      } else if (solarEjectaOverlay) {
        solarEjectaOverlay.root.visible = false;
      }

      // Smoothly damp light-travel delay transition so planets glide along their orbits
      const targetLightBlend = curLightTravelDelay ? 1 : 0;
      lightDelayBlend = THREE.MathUtils.damp(lightDelayBlend, targetLightBlend, 6.5, dt);
      if (Math.abs(lightDelayBlend - targetLightBlend) < 0.0005) {
        lightDelayBlend = targetLightBlend;
      }
      const lightDelayModeChanged =
        curLightTravelDelay !== lastLightDelayEnabled ||
        curLightDelayScale !== lastLightDelayScale;
      lastLightDelayEnabled = curLightTravelDelay;
      lastLightDelayScale = curLightDelayScale;
      const isLightDelayTransitioning = Math.abs(lightDelayBlend - targetLightBlend) > 0.005;
      if (lightDelayModeChanged || isLightDelayTransitioning) {
        shouldResetTrails = true;
      }
      const lightDelayActive = lightDelayBlend > 0.0005;
      if (lightDelayActive && !lightDelayOverlay) {
        lightDelayOverlay = buildLightDelayOverlay(curSys);
        systemRoot.add(lightDelayOverlay.root);
      }
      if (lightDelayOverlay && !lightDelayActive) {
        lightDelayOverlay.root.visible = false;
      }

      // Update Star shader, spectral-class glow layers, corona halos & spin
      const activeGlowPalette =
        builtStar?.glowPalette ??
        computeSpectralStarGlowPalette(curSys.star.spectralOrClass, curSys.starTempK);
      const glowParams = computeStarGlowShaderParams(
        curStarGlowIntensity,
        curSunIntensity,
        activeGlowPalette,
        smoothedStressIntensity,
        _starGlowParamsScratch
      );

      if (builtStar) {
        builtStar.photosphereMaterial.uniforms.uTime.value = elapsed;
        builtStar.photosphereMaterial.uniforms.uRadiance.value = glowParams.photosphereRadianceBoost;
        builtStar.photosphereMaterial.uniforms.uLimbGlow.value = glowParams.photosphereLimbGlow;
        builtStar.chromosphereMaterial.uniforms.uIntensity.value = glowParams.chromosphereIntensity;
        builtStar.chromosphere.visible = glowParams.chromosphereIntensity > 0.005;

        const starSpinRad = computeSiderealRotationRad(
          simDays,
          builtStar.data.rotationPeriodHours
        );
        builtStar.photosphere.rotation.y = starSpinRad;
        builtStar.prominenceGroup.rotation.y = starSpinRad;
        builtStar.prominenceMaterial.opacity = glowParams.prominenceOpacity;
        builtStar.focusRing.visible = curFocus === builtStar.data.id;

        const coronaMat = builtStar.coronaSprite.material as THREE.SpriteMaterial;
        coronaMat.opacity = glowParams.innerCoronaOpacity;
        builtStar.coronaSprite.visible = glowParams.innerCoronaOpacity > 0.004;
        const coronaScale = builtStar.data.visualRadius * glowParams.innerCoronaScaleMult;
        builtStar.coronaSprite.scale.set(coronaScale, coronaScale, 1);

        const outerHaloMat = builtStar.outerHaloSprite.material as THREE.SpriteMaterial;
        outerHaloMat.opacity = glowParams.outerHaloOpacity;
        builtStar.outerHaloSprite.visible = glowParams.outerHaloOpacity > 0.004;
        const outerHaloScale = builtStar.data.visualRadius * glowParams.outerHaloScaleMult;
        builtStar.outerHaloSprite.scale.set(outerHaloScale, outerHaloScale, 1);
      }

      const starfieldMat = starfield.material as THREE.MeshBasicMaterial;
      starfieldMat.color.setScalar(glowParams.starfieldBrightness);

      if (spectralClassesVis && !hostStarSpectralHalo) {
        hostStarSpectralHalo = buildHostStarSpectralHalo(curSys);
        systemRoot.add(hostStarSpectralHalo.root);
      }
      if (hostStarSpectralHalo) {
        hostStarSpectralHalo.root.visible = spectralClassesVis;
        if (spectralClassesVis) {
          hostStarSpectralHalo.update(camera, elapsed);
        }
      }

      // Resolve world-space observer position (accounts for xr-camera-rig offset in XR)
      if (isXrPresenting) {
        xrRig.updateMatrixWorld(true);
        camera.getWorldPosition(_camWorldPos);
      } else {
        _camWorldPos.copy(camera.position);
      }

      // Observer sightline unit vector in XZ plane (defaults to +Z when top-down)
      const sightAnchorX = isXrPresenting
        ? (curFocus && curFocus !== builtStar?.data.id
            ? builtPlanets.find((bp) => bp.data.id === curFocus)?.root.position.x ?? 0
            : 0)
        : controls.target.x;
      const sightAnchorZ = isXrPresenting
        ? (curFocus && curFocus !== builtStar?.data.id
            ? builtPlanets.find((bp) => bp.data.id === curFocus)?.root.position.z ?? 0
            : 0)
        : controls.target.z;
      const viewX = _camWorldPos.x - sightAnchorX;
      const viewZ = _camWorldPos.z - sightAnchorZ;
      const viewHoriz = Math.hypot(viewX, viewZ);
      const sightX = viewHoriz > 1.5 ? viewX / viewHoriz : 0;
      const sightZ = viewHoriz > 1.5 ? viewZ / viewHoriz : 1;
      const starVisR = builtStar?.data.visualRadius ?? 4.0;

      // Adaptive camera-space depth range for trail & orbital path depth opacity decay (zero allocations)
      const camDistToTarget = camera.position.distanceTo(controls.target);
      let systemOuterOrbitR = 45;
      let focusBodyVisR = 0;
      for (let k = 0; k < builtPlanets.length; k++) {
        const bpCheck = builtPlanets[k];
        if (bpCheck.data.orbitRadiusScene > systemOuterOrbitR) {
          systemOuterOrbitR = bpCheck.data.orbitRadiusScene;
        }
        if (curFocus === bpCheck.data.id) {
          focusBodyVisR = bpCheck.data.visualRadius;
        }
      }
      computeTrailDepthDecayRange(
        camDistToTarget,
        systemOuterOrbitR,
        focusBodyVisR,
        _trailDepthRange
      );

      // Update Custom Keplerian Asteroids & Comets Overlay
      const activeCustomBodies = curCustomSmallBodies ?? [];
      const hasCustomBodiesForSystem =
        Boolean(curCustomBodyDraftPreview) ||
        activeCustomBodies.some((b) => b.systemId === curSys.id);
      const customBodiesActive =
        hasCustomBodiesForSystem &&
        !curGalaxyView &&
        !curStarClusterView &&
        !curParallaxView;
      if (customBodiesActive) {
        if (!customSmallBodiesOverlay) {
          customSmallBodiesOverlay = buildCustomSmallBodiesOverlay();
          systemRoot.add(customSmallBodiesOverlay.root);
        }
        customSmallBodiesOverlay.root.visible = true;
        if (shouldResetTrails) {
          customSmallBodiesOverlay.resetTrails();
        }
        customSmallBodiesOverlay.update({
          system: curSys,
          bodies: activeCustomBodies,
          draftPreview: curCustomBodyDraftPreview ?? null,
          simDays: simDaysRef.current,
          dt,
          elapsedSec: elapsed,
          selectedBodyId: curSelectedCustomBodyId ?? null,
          showOrbits: orbitsVis,
          fadeOrbit: curFadeOrbit,
          trailFadeStrength: curTrailFadeStrength,
          trailLengthFraction: curTrailLengthFraction,
          orbitDepthDecay: curDepthFadeTrails,
          depthNear: _trailDepthRange.near,
          depthFar: _trailDepthRange.far,
        });
      } else if (customSmallBodiesOverlay) {
        customSmallBodiesOverlay.root.visible = false;
      }

      // Update Planets, Axial Spin, Moons, Persistent Trails, Transit/Occultation & Focus Reticles
      let focusedPlanet: BuiltPlanet | null = null;
      const frameEclipses: ActiveEclipseTelemetry[] = [];
      const absSpeedForEclipses = Math.max(0.001, Math.abs(effectiveSpeed));
      for (let i = 0; i < builtPlanets.length; i++) {
        const bp = builtPlanets[i];
        const effPlanetSrc = resolveEffectiveMaterialSource(
          bp.data.id,
          curSurfaceMaterialSource,
          curBodyMaterialOverrides
        );
        applyPlanetSurfaceMaterial(
          bp,
          curSurfaceColorMode,
          effPlanetSrc,
          albedoManager
        );
        for (let mIdx = 0; mIdx < bp.moons.length; mIdx++) {
          const bm = bp.moons[mIdx];
          const effMoonSrc = resolveEffectiveMaterialSource(
            bm.spec.id,
            curSurfaceMaterialSource,
            curBodyMaterialOverrides
          );
          applyMoonSurfaceMaterial(bm, effMoonSrc, albedoManager);
        }
        bp.orbitLine.visible = orbitsVis || circularOrbitsVis;
        bp.trail.line.visible = trailsVis;

        // Discovery Mode: emphasize matching habitable candidates & dim non-candidates
        const discoveryTier = curDiscoveryMode ? curDiscoveryMatchIds?.[bp.data.id] : undefined;
        const customOrbitHex = resolveOrbitColorHex(bp.data, curOrbitColors);
        const orbitUniforms = bp.orbitMaterial.uniforms;
        let targetTrailOpacity = bp.baseTrailOpacity;
        let activeOrbitHex = customOrbitHex;
        if (curDiscoveryMode) {
          if (discoveryTier) {
            const tierHex =
              discoveryTier === 'earth-like'
                ? 0x34d399
                : discoveryTier === 'hz-exomoon'
                  ? 0x38bdf8
                  : 0xfbbf24;
            const tierHexStr =
              discoveryTier === 'earth-like'
                ? '#34d399'
                : discoveryTier === 'hz-exomoon'
                  ? '#38bdf8'
                  : '#fbbf24';
            const innerHex =
              discoveryTier === 'earth-like'
                ? 0x6ee7b7
                : discoveryTier === 'hz-exomoon'
                  ? 0x7dd3fc
                  : 0xfde68a;
            activeOrbitHex = tierHexStr;
            orbitUniforms.uOpacity.value = 0.92;
            targetTrailOpacity = bp.baseTrailOpacity;

            bp.discoveryBeaconGroup.visible = true;
            const pulse = 1 + 0.045 * Math.sin(elapsed * 2.2 + i * 0.9);
            bp.discoveryBeaconGroup.scale.set(pulse, 1, pulse);
            bp.discoveryBeaconOuter.rotation.y = elapsed * 0.35;
            bp.discoveryBeaconInner.rotation.y = -elapsed * 0.55;
            const outerMat = bp.discoveryBeaconOuter.material as THREE.MeshBasicMaterial;
            const innerMat = bp.discoveryBeaconInner.material as THREE.MeshBasicMaterial;
            outerMat.color.setHex(tierHex);
            outerMat.opacity = 0.72 + 0.16 * Math.sin(elapsed * 2.2 + i * 0.9);
            innerMat.color.setHex(innerHex);
            innerMat.opacity = 0.58;
          } else {
            bp.discoveryBeaconGroup.visible = false;
            orbitUniforms.uOpacity.value = curFocus === bp.data.id ? 0.42 : 0.11;
            targetTrailOpacity = curFocus === bp.data.id ? 0.55 : 0.14;
          }
        } else {
          bp.discoveryBeaconGroup.visible = false;
          orbitUniforms.uOpacity.value = bp.baseOrbitOpacity;
          targetTrailOpacity = bp.baseTrailOpacity;
        }
        const isOrbitInteractiveHighlight =
          hoveredOrbitBodyId === bp.data.id ||
          (orbitDrag.active && orbitDrag.bodyId === bp.data.id);
        if (isOrbitInteractiveHighlight) {
          orbitUniforms.uOpacity.value = 0.96;
        }
        if (bp.appliedOrbitColorHex !== activeOrbitHex) {
          bp.appliedOrbitColorHex = activeOrbitHex;
          orbitUniforms.uColor.value.set(activeOrbitHex);
        }
        orbitUniforms.uDepthDecayEnabled.value = curDepthFadeTrails ? 1.0 : 0.0;
        orbitUniforms.uDepthNear.value = _trailDepthRange.near;
        orbitUniforms.uDepthFar.value = _trailDepthRange.far;
        syncOrbitalTrailAppearance(
          bp.trail,
          activeOrbitHex,
          curFadeOrbit,
          curTrailFadeStrength,
          curTrailLengthFraction
        );
        syncOrbitalTrailDepthUniforms(
          bp.trail,
          curDepthFadeTrails,
          _trailDepthRange.near,
          _trailDepthRange.far,
          targetTrailOpacity
        );

        if (bp.ringMesh) {
          bp.ringMesh.visible = ringsVis;
        }
        if (bp.ringShadowEnabledUniform) {
          bp.ringShadowEnabledUniform.value = ringsVis ? 1.0 : 0.0;
        }
        bp.armatureGroup.visible = false;

        const planetPhaseOffsetDeg = orbitPhaseOffsetsRef.current[bp.data.id] ?? 0;
        const planetPhaseDays = phaseOffsetDegToDays(
          bp.data.orbitalPeriodDays,
          planetPhaseOffsetDeg
        );
        const phasedSimDays = simDays + planetPhaseDays;

        let kState: KeplerianState;
        let effectiveSimDays = phasedSimDays;
        let planetLightDelay: LightDelayTelemetry | null = null;
        if (lightDelayActive) {
          const lightEval = evaluateLightTravelDelay(
            bp.data,
            phasedSimDays,
            curSys.starMassSolar,
            curLightDelayScale,
            lightDelayBlend
          );
          kState = lightEval.apparentState;
          effectiveSimDays = lightEval.telemetry.retardedSimDays;
          planetLightDelay = lightEval.telemetry;

          if (i < lightDelayInputsScratch.length) {
            const inp = lightDelayInputsScratch[i];
            inp.simDays = phasedSimDays;
            inp.retardedDays = lightEval.telemetry.retardedSimDays;
            inp.trueX = lightEval.trueState.x;
            inp.trueY = lightEval.trueState.y;
            inp.trueZ = lightEval.trueState.z;
            inp.apparentX = lightEval.apparentState.x;
            inp.apparentY = lightEval.apparentState.y;
            inp.apparentZ = lightEval.apparentState.z;
          }

          const badgeEl = lightDelayBadgeRefs.current[bp.data.id];
          if (badgeEl) {
            badgeEl.textContent = `−${formatLightTimeCompact(lightEval.telemetry.lightTimeSec)}`;
          }
        } else {
          kState = computeKeplerianState(bp.data, phasedSimDays, curSys.starMassSolar);
        }

        // Subdivide trail samples when simulation moves quickly across an orbit
        const isBeingDragged = orbitDrag.active && orbitDrag.bodyId === bp.data.id;
        const deltaDays = simDays - prevSimDays;
        if (trailsVis && !shouldResetTrails && !isBeingDragged && playing && Math.abs(deltaDays) > 0) {
          const maxStepDays = Math.max(0.05, bp.data.orbitalPeriodDays / 90);
          const subSteps = Math.min(8, Math.max(1, Math.ceil(Math.abs(deltaDays) / maxStepDays)));
          if (subSteps > 1) {
            const delayOffsetDays = phasedSimDays - effectiveSimDays;
            for (let s = 1; s < subSteps; s++) {
              const subDay =
                prevSimDays + planetPhaseDays + (deltaDays * s) / subSteps - delayOffsetDays;
              const subState = computeKeplerianState(bp.data, subDay, curSys.starMassSolar);
              appendOrbitalTrailPoint(bp.trail, subState.x, subState.y, subState.z);
            }
          }
        }

        bp.root.position.set(kState.x, kState.y, kState.z);
        bp.orbitMaterial.uniforms.uPlanetPhase.value = kState.eccentricAnomalyRad / (Math.PI * 2);
        bp.orbitMaterial.uniforms.uFadeOrbit.value = curFadeOrbit ? 1.0 : 0.0;
        const activeFlowDir =
          Math.abs(effectiveSpeed) > 1e-4
            ? effectiveSpeed < 0
              ? -1.0
              : 1.0
            : speed < 0
              ? -1.0
              : 1.0;
        bp.orbitMaterial.uniforms.uDirection.value = activeFlowDir;
        bp.orbitMaterial.uniforms.uTime.value = orbitAnimElapsedSec;
        bp.orbitMaterial.uniforms.uAnimStrength.value = prefersReducedMotion ? 0.0 : 1.0;
        bp.ringShadowPosUniform?.value.set(kState.x, kState.y, kState.z);
        if (bp.ringDynamicLightingUniform) {
          bp.ringDynamicLightingUniform.value = curDynamicLighting ? 1.0 : 0.0;
        }
        if (bp.ringStarRadiusUniform) {
          bp.ringStarRadiusUniform.value = starVisR;
        }
        bp.planetShadowUniforms.uDynamicLighting.value = curDynamicLighting ? 1.0 : 0.0;
        bp.planetShadowUniforms.uStarRadius.value = starVisR;
        bp.planetShadowUniforms.uPlanetPos.value.set(kState.x, kState.y, kState.z);

        // Subtle orbital-path Transit / Occultation indicator relative to star & observer sightline
        const horizDist = Math.hypot(kState.x, kState.z);
        let transitPhaseNorm: number | null = null;
        if (horizDist > 0.1) {
          const ux = kState.x / horizDist;
          const uz = kState.z / horizDist;
          const dot = ux * sightX + uz * sightZ;
          const signedSinDelta = ux * sightZ - uz * sightX;
          const sinDelta = Math.abs(signedSinDelta);
          const threshold = THREE.MathUtils.clamp((starVisR * 1.25) / horizDist, 0.09, 0.21);

          if (dot > 0.72 && sinDelta < threshold * 1.85) {
            transitPhaseNorm = THREE.MathUtils.clamp(signedSinDelta / threshold, -1.85, 1.85);
          }

          if (sinDelta < threshold && Math.abs(dot) > 0.85) {
            const factor = THREE.MathUtils.smoothstep(threshold - sinDelta, 0, threshold);
            if (factor > 0.02) {
              const isTransit = dot > 0;
              const markerColor = isTransit ? 0x22d3ee : 0xfb7185;
              const dist3D = Math.hypot(kState.x, kState.y, kState.z);

              bp.alignmentGroup.visible = true;
              bp.alignmentGroup.lookAt(0, 0, 0);

              const reticleMat = bp.alignmentReticle.material as THREE.MeshBasicMaterial;
              reticleMat.color.setHex(markerColor);
              reticleMat.opacity = (isTransit ? 0.78 : 0.66) * factor;
              bp.alignmentReticle.rotation.y = isTransit ? 0 : Math.PI / 4;

              const rayMat = bp.alignmentRay.material as THREE.LineBasicMaterial;
              rayMat.color.setHex(markerColor);
              rayMat.opacity = (isTransit ? 0.42 : 0.28) * factor;

              const rayPos = bp.alignmentRay.geometry.getAttribute('position') as THREE.BufferAttribute;
              const startZ = bp.data.visualRadius * 1.38;
              const endZ = Math.max(startZ + 0.1, dist3D - starVisR * 1.06);
              rayPos.setXYZ(0, 0, 0, startZ);
              rayPos.setXYZ(1, 0, 0, endZ);
              rayPos.needsUpdate = true;
            } else {
              bp.alignmentGroup.visible = false;
            }
          } else {
            bp.alignmentGroup.visible = false;
          }
        } else {
          bp.alignmentGroup.visible = false;
        }

        if (shouldResetTrails || isBeingDragged) {
          resetOrbitalTrail(bp.trail, kState.x, kState.y, kState.z);
        } else if (trailsVis && playing) {
          appendOrbitalTrailPoint(bp.trail, kState.x, kState.y, kState.z);
        }

        // Actual sidereal axial spin physics (evaluated at effective retarded epoch when Light Delay is active)
        const spinRad = computeSiderealRotationRad(effectiveSimDays, bp.data.rotationPeriodHours);
        bp.surfaceMesh.rotation.y = spinRad;
        if (bp.cloudMesh) {
          bp.cloudMesh.rotation.y = computeSiderealRotationRad(
            effectiveSimDays,
            bp.data.rotationPeriodHours / 1.04
          );
        }
        bp.rotationOverlay.update(kState.x, kState.y, kState.z, spinRad, rotationVis);

        // Moons, sidereal moon spin, world-space moon trails & eclipse detector
        const moonOccSlots = bp.planetShadowUniforms.uMoonOccluders.value;
        for (let slot = 0; slot < moonOccSlots.length; slot++) {
          moonOccSlots[slot].set(0, 0, 0, 0);
        }
        let planetActiveEclipse: ActiveEclipseTelemetry | null = null;
        if (bp.moons.length > 0) {
          const hTableForMoons =
            curSys.id === 'solar' && bp.data.id === 'earth' ? getActiveHorizonsTable() : null;
          for (let m = 0; m < bp.moons.length; m++) {
            const bm = bp.moons[m];
            let usedHorizonsMoon = false;
            if (hTableForMoons && bm.spec.id === 'moon') {
              const hMoon = sampleHorizonsBodyState(
                hTableForMoons,
                'moon',
                simDaysToJd(effectiveSimDays),
                _horizonsMoonScratch
              );
              if (hMoon) {
                const rAU = Math.hypot(hMoon.x, hMoon.y, hMoon.z);
                if (rAU > 1e-7) {
                  // Geocentric Ecliptic J2000 -> scene (ux, uy, uz) = (X/r, Z/r, Y/r)
                  const ux = hMoon.x / rAU;
                  const uy = hMoon.z / rAU;
                  const uz = hMoon.y / rAU;
                  bm.pivot.rotation.order = 'YZX';
                  bm.pivot.rotation.set(
                    0,
                    Math.atan2(-uz, ux),
                    Math.asin(THREE.MathUtils.clamp(uy, -1, 1))
                  );
                  usedHorizonsMoon = true;
                }
              }
            }
            if (!usedHorizonsMoon) {
              const moonPeriod = bm.spec.orbitalPeriodDays;
              const moonAngle = (effectiveSimDays / moonPeriod) * Math.PI * 2;
              bm.pivot.rotation.order = 'XYZ';
              bm.pivot.rotation.set(0, moonAngle, THREE.MathUtils.degToRad(bm.spec.inclinationDeg));
            }
            bm.mesh.rotation.y = computeMoonLocalRotationRad(effectiveSimDays, bm.spec);
            bm.trail.line.visible = trailsVis;
            syncOrbitalTrailAppearance(
              bm.trail,
              bm.spec.color,
              curFadeOrbit,
              curTrailFadeStrength,
              curTrailLengthFraction
            );
            syncOrbitalTrailDepthUniforms(
              bm.trail,
              curDepthFadeTrails,
              _trailDepthRange.near,
              _trailDepthRange.far
            );
            bm.shadowUniforms.uDynamicLighting.value = curDynamicLighting ? 1.0 : 0.0;
            bm.shadowUniforms.uStarRadius.value = starVisR;
          }
          bp.root.updateMatrixWorld(true);
          for (let m = 0; m < bp.moons.length; m++) {
            const bm = bp.moons[m];
            bm.mesh.getWorldPosition(_vec3A);
            if (rotationVis) {
              bm.pivot.getWorldQuaternion(_quatA).invert();
              bm.rotationOverlay.update(_vec3A.x, _vec3A.y, _vec3A.z, _quatA, true);
            } else {
              bm.rotationOverlay.update(0, 0, 0, _quatA, false);
            }
            if (curDynamicLighting && m < moonOccSlots.length) {
              moonOccSlots[m].set(_vec3A.x, _vec3A.y, _vec3A.z, bm.spec.radiusScene);
            }
            if (trailsVis && (playing || shouldResetTrails || isBeingDragged)) {
              if (shouldResetTrails || isBeingDragged) {
                resetOrbitalTrail(bm.trail, _vec3A.x, _vec3A.y, _vec3A.z);
              } else {
                appendOrbitalTrailPoint(bm.trail, _vec3A.x, _vec3A.y, _vec3A.z);
              }
            }

            // Always evaluate focused planet & Earth moons; allow fast-speed culling only for ultra-rapid outer moonlets
            const isFocusedPlanet = curFocus === bp.data.id;
            const moonOrbitRealSec = Math.abs(bm.spec.orbitalPeriodDays) / absSpeedForEclipses;
            if (!playing || isFocusedPlanet || bp.data.id === 'earth' || moonOrbitRealSec >= 0.05) {
              let detected = evaluatePlanetMoonEclipse(
                bp.data.id,
                bp.data.name,
                bp.data.visualRadius,
                kState.x,
                kState.y,
                kState.z,
                bm.spec.id,
                bm.spec.name,
                bm.spec.radiusScene,
                _vec3A.x,
                _vec3A.y,
                _vec3A.z,
                simDays,
                { planet: bp.data, moon: bm.spec, starMassSolar: curSys.starMassSolar }
              );
              if (
                !detected &&
                playing &&
                (isFocusedPlanet || bp.data.id === 'earth') &&
                Math.abs(deltaDays) > 0.03
              ) {
                const midDays = prevSimDays + deltaDays * 0.5;
                const midEclipses = evaluatePlanetEclipsesAtEpoch(curSys, bp.data, midDays);
                detected = midEclipses.find((entry) => entry.moonId === bm.spec.id) ?? null;
              }
              if (detected) {
                frameEclipses.push(detected);
                if (!planetActiveEclipse || detected.impactParam < planetActiveEclipse.impactParam) {
                  planetActiveEclipse = detected;
                }
              }
            }
          }
        }

        const isFocused = curFocus === bp.data.id;
        bp.focusRing.visible = (isFocused && !curMoonFocus) || isBeingDragged;
        if (isFocused) {
          focusedPlanet = bp;
        }
        if (bp.moons.length > 0) {
          for (let m = 0; m < bp.moons.length; m++) {
            const bm = bp.moons[m];
            bm.focusRing.visible = isFocused && curMoonFocus === bm.spec.id;
          }
        }

        // Store live telemetry + instantaneous apparent retrograde state
        const apparentMotion = evaluateApparentRetrograde(curSys, bp.data, effectiveSimDays);
        const tEntry = liveTelemetry[bp.data.id];
        if (tEntry) {
          tEntry.trueAnomalyDeg = THREE.MathUtils.radToDeg(kState.trueAnomalyRad);
          tEntry.distanceAU = kState.distanceAU;
          tEntry.velocityKmS = kState.velocityKmS;
          tEntry.transitPhaseNorm = transitPhaseNorm;
          tEntry.activeEclipse = planetActiveEclipse;
          tEntry.apparentMotion = apparentMotion;
          tEntry.lightDelay = planetLightDelay;
        } else {
          liveTelemetry[bp.data.id] = {
            trueAnomalyDeg: THREE.MathUtils.radToDeg(kState.trueAnomalyRad),
            distanceAU: kState.distanceAU,
            velocityKmS: kState.velocityKmS,
            transitPhaseNorm,
            activeEclipse: planetActiveEclipse,
            apparentMotion,
            lightDelay: planetLightDelay,
          };
        }

        if (gravityWellVis && i < gravityPosScratch.length) {
          gravityPosScratch[i].x = kState.x;
          gravityPosScratch[i].y = kState.y;
          gravityPosScratch[i].z = kState.z;
        }
        if (lagrangeContoursVis && i < lagrangeContourScratch.length) {
          const snap = lagrangeContourScratch[i];
          snap.x = kState.x;
          snap.y = kState.y;
          snap.z = kState.z;
          if (computeKeplerianVelocityDir(bp.data, effectiveSimDays, _velDir)) {
            snap.tanX = _velDir.x;
            snap.tanZ = _velDir.z;
          } else {
            snap.tanX = -kState.z;
            snap.tanZ = kState.x;
          }
        }
        if ((resonancesVis || resonanceMapVis) && i < resonancePosScratch.length) {
          resonancePosScratch[i].x = kState.x;
          resonancePosScratch[i].y = kState.y;
          resonancePosScratch[i].z = kState.z;
        }
        if (collisionProximityVis && i < proximityCoordsScratch.length) {
          const pCoord = proximityCoordsScratch[i];
          pCoord.sceneX = kState.x;
          pCoord.sceneY = kState.y;
          pCoord.sceneZ = kState.z;
          evalPhysicalKeplerianPosAU(bp.data, effectiveSimDays, _proxPhysScratch);
          pCoord.physX = _proxPhysScratch.x;
          pCoord.physY = _proxPhysScratch.y;
          pCoord.physZ = _proxPhysScratch.z;
        }
      }

      // NASA Active & Historic Solar System Spacecraft Fleet (Parker, Hubble, TESS, Kepler, Juno, Cassini)
      const nasaFleetActive =
        curSys.id === 'solar' && !curGalaxyView && !curStarClusterView;
      if (nasaFleetActive) {
        if (!nasaMissionsOverlay) {
          nasaMissionsOverlay = buildNasaMissionsOverlay();
          systemRoot.add(nasaMissionsOverlay.root);
        }
        nasaFleetHosts.sol.visualRadius = curSys.star.visualRadius;
        for (let i = 0; i < builtPlanets.length; i++) {
          const bp = builtPlanets[i];
          const pid = bp.data.id;
          if (pid === 'earth' || pid === 'jupiter' || pid === 'saturn') {
            let entry = nasaFleetHosts[pid];
            if (!entry) {
              entry = {
                position: bp.root.position,
                visualRadius: bp.data.visualRadius,
                orbitRadiusScene: bp.data.orbitRadiusScene,
              };
              nasaFleetHosts[pid] = entry;
            } else {
              entry.position = bp.root.position;
              entry.visualRadius = bp.data.visualRadius;
              entry.orbitRadiusScene = bp.data.orbitRadiusScene;
            }
          }
        }
        nasaMissionsOverlay.update({
          simDays: simDaysRef.current,
          elapsedSec: elapsed,
          camera,
          hosts: nasaFleetHosts,
          visible: true,
          selectedId: curSelectedNasaSpacecraftId,
          reducedMotion: Boolean(prefersReducedMotion),
        });
      } else if (nasaMissionsOverlay) {
        nasaMissionsOverlay.root.visible = false;
      }

      if (gravityWellVis && gravityWellOverlay) {
        gravityWellOverlay.update(gravityPosScratch, elapsed);
      }
      if (lagrangeContoursVis && lagrangeContoursOverlay) {
        lagrangeContoursOverlay.update(lagrangeContourScratch, curFocus, elapsed);
      }
      if (resonancesVis && orbitalResonanceOverlay) {
        orbitalResonanceOverlay.update(resonancePosScratch, curFocus, elapsed);
      }
      if (resonanceMapVis && resonanceMapOverlay) {
        resonanceMapOverlay.update(resonancePosScratch, curFocus, elapsed);
      }
      if (resonanceChainsVis && resonanceChainOverlay) {
        resonanceChainOverlay.update(resonancePosScratch, {
          filterMode: propsRef.current.resonanceChainFilterMode,
          selectedLinkId: propsRef.current.selectedResonanceChainLinkId,
          hoveredLinkId: propsRef.current.hoveredResonanceChainLinkId,
          focusedBodyId: curFocus,
          elapsedSec: elapsed,
        });
      }
      if (collisionProximityVis && collisionProximityOverlay) {
        collisionProximityOverlay.update(proximityCoordsScratch, curFocus, elapsed);
      }
      if (lightDelayActive && lightDelayOverlay) {
        lightDelayOverlay.update(
          lightDelayInputsScratch,
          curSys.starMassSolar,
          curFocus,
          camera.quaternion,
          elapsed,
          lightDelayBlend
        );
      }

      // Update Instanced Asteroid Belt
      if (builtBelt) {
        const clampedBeltSpeed = Math.max(-120, Math.min(120, effectiveSpeed));
        const beltStep = Math.abs(clampedBeltSpeed) > 1e-5 ? dt * clampedBeltSpeed * 0.48 : 0;
        for (let i = 0; i < builtBelt.count; i++) {
          builtBelt.angles[i] += builtBelt.speeds[i] * beltStep;
          const ang = builtBelt.angles[i];
          const r = builtBelt.radii[i];
          _dummy.position.set(Math.cos(ang) * r, builtBelt.heights[i], Math.sin(ang) * r);
          _dummy.rotation.set(
            builtBelt.rotations[i * 3] + elapsed * 0.08,
            builtBelt.rotations[i * 3 + 1] + elapsed * 0.06,
            builtBelt.rotations[i * 3 + 2]
          );
          _dummy.scale.set(
            builtBelt.scales[i * 3],
            builtBelt.scales[i * 3 + 1],
            builtBelt.scales[i * 3 + 2]
          );
          _dummy.updateMatrix();
          builtBelt.mesh.setMatrixAt(i, _dummy.matrix);
        }
        if (beltStep > 0) {
          builtBelt.mesh.instanceMatrix.needsUpdate = true;
        }
      }

      // Resolve focused moon if active
      const focusedMoon =
        focusedPlanet && curMoonFocus
          ? focusedPlanet.moons.find((m) => m.spec.id === curMoonFocus) ?? null
          : null;
      if (focusedMoon && focusedPlanet) {
        focusedPlanet.root.updateMatrixWorld(true);
      }

      // Spring-Physics Camera Flight & Moving-Planet Tracking (delegated to cameraController)

      let focusedHillRadiusScene = 0;
      if (focusedPlanet && curShowHillSphere) {
        const curPos = focusedPlanet.root.position;
        const rCur = Math.hypot(curPos.x, curPos.y, curPos.z);
        if (rCur > 0.2) {
          focusedHillRadiusScene = computeVisualHillRadius(
            focusedPlanet.data,
            curSys.starMassSolar,
            rCur,
            starVisR
          );
        }
      }

      if (isXrPresenting) {
        const xrCam = renderer.xr.getCamera();
        const activeSpatialRadius = getActiveSpatialOuterRadius(
          curSys.orreryOuterRadius,
          curGalaxyView,
          curGalaxyScaleMode
        );
        const xrMaxFlightRadius = getXrVrMaxFlightRadius(curGalaxyView, curGalaxyScaleMode);

        // Update laser pointer ray visibility across EVERY active input source (slots 0..3)
        // while still hiding rays for Apple visionOS `transient-pointer` and `gaze` inputs.
        if (activeXrSession) {
          const rayVis = computeXrControllerRayVisibility(
            activeXrSession.inputSources,
            XR_CONTROLLER_SLOT_COUNT
          );
          for (let i = 0; i < xrRays.length; i++) {
            xrRays[i].root.visible = Boolean(rayVis[i]);
          }
        }

        // Update floating 3D in-headset spatial menu (visible in both VR and AR)
        xrSpatialMenu.root.visible = true;
        xrSpatialMenu.syncState({
          isPlaying: playing,
          showLabels: curDisplay.showLabels,
          systemName: curGalaxyView
            ? curGalaxyScaleMode === 'milky-way'
              ? 'Milky Way'
              : curGalaxyScaleMode === 'cosmic-web'
                ? 'Cosmic Web'
                : 'Local Group'
            : curSys.shortLabel,
          speedLabel: formatSimTimeScaleRate(propsRef.current.timeScaleDaysPerSec),
        });
        xrSpatialMenu.updateFollowPose(xrCam, xrRig, dt);

        // Hand-based single-pinch drag & two-hand pinch scaling (Vision Pro, Android XR, Quest hands)
        if (activeXrPinches.size > 0 && currentXrFrame) {
          const refSpace = renderer.xr.getReferenceSpace();
          if (refSpace) {
            const pinchList: ActiveXrPinch[] = [];
            for (const pinch of activeXrPinches.values()) {
              const pose = currentXrFrame.getPose(pinch.inputSource.targetRaySpace, refSpace);
              if (pose) {
                const pos = pose.transform.position;
                _xrPinchCurrLocalPos.set(pos.x, pos.y, pos.z);
                if (!pinch.hasValidPose) {
                  pinch.startLocalPos.copy(_xrPinchCurrLocalPos);
                  pinch.lastLocalPos.copy(_xrPinchCurrLocalPos);
                  pinch.hasValidPose = true;
                } else {
                  const travel = _xrPinchCurrLocalPos.distanceTo(pinch.startLocalPos);
                  if (travel > pinch.maxMoveMeters) {
                    pinch.maxMoveMeters = travel;
                  }
                }
                pinchList.push(pinch);
              }
            }

            if (pinchList.length >= 2) {
              const pA = pinchList[0];
              const pB = pinchList[1];
              const poseA = currentXrFrame.getPose(pA.inputSource.targetRaySpace, refSpace);
              const poseB = currentXrFrame.getPose(pB.inputSource.targetRaySpace, refSpace);
              if (poseA && poseB) {
                _xrTwoHandPosA.set(
                  poseA.transform.position.x,
                  poseA.transform.position.y,
                  poseA.transform.position.z
                );
                _xrTwoHandPosB.set(
                  poseB.transform.position.x,
                  poseB.transform.position.y,
                  poseB.transform.position.z
                );
                pA.hasDragged = true;
                pB.hasDragged = true;
                const currDist = _xrTwoHandPosA.distanceTo(_xrTwoHandPosB);
                if (twoHandInitialDistMeters === null) {
                  twoHandInitialDistMeters = Math.max(0.01, currDist);
                  twoHandPrevDistMeters = Math.max(0.01, currDist);
                  twoHandInitialArDiameterMeters = arCurrentDiameterMeters;
                } else if (currDist >= 0.01) {
                  if (activeXrMode === 'ar') {
                    const nextDiameter = computeTwoHandPinchScale(
                      twoHandInitialArDiameterMeters,
                      twoHandInitialDistMeters,
                      currDist,
                      XR_AR_MIN_DIAMETER_METERS,
                      XR_AR_MAX_DIAMETER_METERS
                    );
                    arCurrentDiameterMeters = nextDiameter;
                    const nextInvScale = computeArRigInverseScale(
                      activeSpatialRadius,
                      nextDiameter
                    );
                    const prevInvScale = Math.max(1e-3, xrRig.scale.x);
                    const ratio = nextInvScale / prevInvScale;
                    xrRig.scale.setScalar(nextInvScale);
                    xrRig.position.multiplyScalar(ratio);
                  } else {
                    const zoomFactor = computeVrPinchZoomFactor(
                      twoHandPrevDistMeters ?? currDist,
                      currDist
                    );
                    if (focusedPlanet && !curGalaxyView) {
                      _xrZoomFocusPos.copy(focusedPlanet.root.position);
                    } else {
                      _xrZoomFocusPos.set(0, 0, 0);
                    }
                    _xrZoomOffset.copy(xrRig.position).sub(_xrZoomFocusPos);
                    const curRadial = _xrZoomOffset.length();
                    const minZoomDist =
                      focusedPlanet && !curGalaxyView
                        ? Math.max(2.4, focusedPlanet.data.visualRadius * 2.5)
                        : 5.0;
                    if (curRadial > 1e-3) {
                      const nextRadial = THREE.MathUtils.clamp(
                        curRadial * zoomFactor,
                        minZoomDist,
                        xrMaxFlightRadius
                      );
                      _xrZoomOffset.multiplyScalar(nextRadial / curRadial);
                      xrRig.position.copy(_xrZoomFocusPos).add(_xrZoomOffset);
                      xrManualOffset = true;
                    }
                  }
                  twoHandPrevDistMeters = currDist;
                }
                pA.lastLocalPos.copy(_xrTwoHandPosA);
                pB.lastLocalPos.copy(_xrTwoHandPosB);
              }
            } else if (pinchList.length === 1) {
              twoHandInitialDistMeters = null;
              twoHandPrevDistMeters = null;
              const pinch = pinchList[0];
              const pose = currentXrFrame.getPose(pinch.inputSource.targetRaySpace, refSpace);
              if (pose) {
                _xrPinchCurrLocalPos.set(
                  pose.transform.position.x,
                  pose.transform.position.y,
                  pose.transform.position.z
                );
                const elapsedMs = performance.now() - pinch.startTimeMs;
                if (
                  pinch.hasDragged ||
                  pinch.maxMoveMeters >= XR_TAP_MAX_DISTANCE_METERS ||
                  elapsedMs >= XR_TAP_MAX_DURATION_MS
                ) {
                  pinch.hasDragged = true;
                  if (activeXrMode === 'ar') {
                    const invScale = Math.max(1e-3, xrRig.scale.x);
                    computePinchDragRigDelta(
                      pinch.lastLocalPos,
                      _xrPinchCurrLocalPos,
                      xrRig.quaternion,
                      invScale,
                      _xrPinchDragDelta
                    );
                    xrRig.position.add(_xrPinchDragDelta);
                  } else {
                    // Scale VR hand grab smoothly with distance from focused body / origin
                    if (focusedPlanet && !curGalaxyView) {
                      _xrZoomFocusPos.copy(focusedPlanet.root.position);
                    } else {
                      _xrZoomFocusPos.set(0, 0, 0);
                    }
                    const viewDist = xrRig.position.distanceTo(_xrZoomFocusPos);
                    const vrGrabScale = THREE.MathUtils.clamp(viewDist * 0.75, 4.0, 220.0);
                    computePinchDragRigDelta(
                      pinch.lastLocalPos,
                      _xrPinchCurrLocalPos,
                      xrRig.quaternion,
                      vrGrabScale,
                      _xrPinchDragDelta
                    );
                    xrRig.position.add(_xrPinchDragDelta);
                    const rigDist = xrRig.position.length();
                    if (rigDist > xrMaxFlightRadius) {
                      xrRig.position.multiplyScalar(xrMaxFlightRadius / rigDist);
                    }
                    xrManualOffset = true;
                  }
                }
                pinch.lastLocalPos.copy(_xrPinchCurrLocalPos);
              }
            }
          }
        } else {
          twoHandInitialDistMeters = null;
          twoHandPrevDistMeters = null;
        }

        if (activeXrMode === 'ar') {
          // Live AR tabletop/studio/room scale adjustment (syncs across Solar System, Milky Way, and 24 Galaxies)
          if (
            curDisplay.arScalePreset !== lastArScalePreset ||
            Math.abs(activeSpatialRadius - lastArSpatialRadius) > 0.5
          ) {
            const presetChanged = curDisplay.arScalePreset !== lastArScalePreset;
            lastArScalePreset = curDisplay.arScalePreset;
            lastArSpatialRadius = activeSpatialRadius;
            if (presetChanged) {
              arCurrentDiameterMeters = getArScalePreset(curDisplay.arScalePreset).diameterMeters;
            }
            const nextInvScale = computeArRigInverseScale(
              activeSpatialRadius,
              arCurrentDiameterMeters
            );
            const prevInvScale = Math.max(1e-3, xrRig.scale.x);
            const ratio = nextInvScale / prevInvScale;
            xrRig.scale.setScalar(nextInvScale);
            xrRig.position.multiplyScalar(ratio);
          }

          // Real-world surface hit-test reticle (Google Android XR, Meta Quest Passthrough)
          if (curDisplay.arHitTestPlacement && activeXrSession && currentXrFrame) {
            if (!arHitTestRequested) {
              arHitTestRequested = true;
              const sessionForHit = activeXrSession;
              if (typeof sessionForHit.requestHitTestSource === 'function') {
                void sessionForHit
                  .requestReferenceSpace('viewer')
                  .then((viewerSpace) =>
                    sessionForHit.requestHitTestSource?.({ space: viewerSpace })
                  )
                  .then((source) => {
                    if (disposed || activeXrSession !== sessionForHit) {
                      source?.cancel();
                      return;
                    }
                    arHitTestSource = source ?? null;
                    if (arHitTestSource) {
                      emitWebXrStatus({ arHitTestActive: true });
                    }
                  })
                  .catch(() => {
                    // Runtime (e.g. Apple visionOS transient-pointer) does not expose viewer hit-test
                  });
              }
            }

            const refSpace = renderer.xr.getReferenceSpace();
            if (arHitTestSource && refSpace) {
              const hitResults = currentXrFrame.getHitTestResults(arHitTestSource);
              if (hitResults.length > 0) {
                const hitPose = hitResults[0].getPose(refSpace);
                if (hitPose) {
                  arReticle.root.matrix.fromArray(hitPose.transform.matrix);
                  arReticle.root.visible = true;
                } else {
                  arReticle.root.visible = false;
                }
              } else {
                arReticle.root.visible = false;
              }
            } else {
              arReticle.root.visible = false;
            }
          } else {
            arReticle.root.visible = false;
          }

          // Optional thumbstick adjustment in AR (Meta Quest / Google XR controllers)
          applyXrThumbstickLocomotion(
            renderer.xr.getSession(),
            xrRig,
            xrCam,
            dt * 0.45,
            xrMaxFlightRadius
          );
        } else {
          // In immersive VR, headset 6DoF controls the local camera while xrRig moves smoothly
          // via controller thumbsticks or rides along with the focused planet's orbital motion.
          arReticle.root.visible = false;
          const userFlew = applyXrThumbstickLocomotion(
            renderer.xr.getSession(),
            xrRig,
            xrCam,
            dt,
            xrMaxFlightRadius
          );
          if (userFlew) {
            xrManualOffset = true;
          } else if (focusedPlanet && !xrManualOffset && !curGalaxyView) {
            const prevP = prevPlanetPos.get(focusedPlanet.data.id);
            if (prevP) {
              xrRig.position.x += focusedPlanet.root.position.x - prevP.x;
              xrRig.position.y += focusedPlanet.root.position.y - prevP.y;
              xrRig.position.z += focusedPlanet.root.position.z - prevP.z;
            }
          }
        }
      } else {
        xrSpatialMenu.root.visible = false;
        let focusedParallaxStarPos: THREE.Vector3 | null = null;
        let focusedParallaxViewDist = 34;
        if (curParallaxView && curParallaxStarFocus) {
          const bm = parallaxOverlay.benchmarks.find(
            (b) => b.spec.id === curParallaxStarFocus
          );
          if (bm) {
            const obsForFocus = getObserverPlanet(curSys, curFocus);
            if (obsForFocus) {
              const obsFState = computeKeplerianState(
                obsForFocus,
                simDays,
                curSys.starMassSolar
              );
              const invObsR = 1 / Math.max(0.001, obsForFocus.orbitRadiusScene);
              const bFactor = computeVisualBaselineFactor(
                curSys,
                obsForFocus,
                obsFState.distanceAU
              );
              const amp = PARALLAX_VISUAL_GAIN / bm.spec.distancePc;
              bm.apparentPos
                .set(
                  bm.baseDir.x - obsFState.x * invObsR * bFactor * amp,
                  bm.baseDir.y - obsFState.y * invObsR * bFactor * amp,
                  bm.baseDir.z - obsFState.z * invObsR * bFactor * amp
                )
                .normalize()
                .multiplyScalar(PARALLAX_SKY_RADIUS);
              bm.apparentMarker.position.copy(bm.apparentPos);
              const ellipseSpan = amp * bFactor * PARALLAX_SKY_RADIUS;
              focusedParallaxViewDist = THREE.MathUtils.clamp(
                Math.max(18, ellipseSpan * 2.15),
                18,
                74
              );
            }
            focusedParallaxStarPos = bm.apparentMarker.position;
          }
        }
        if (interstellarStateRef.current.active && activeIsoSample) {
          const iso = interstellarStateRef.current;
          if (activeIsoSample.phase === 'approaching') {
            computeCameraGoalPose(
              {
                system: curSys,
                viewMode,
                focusedBodyId: curFocus,
                focusedPlanet,
                focusedMoon: null,
                builtStar,
                showHillSphere: curShowHillSphere,
                showHeliopause: curShowHeliopause,
                showVelocityVectors: curShowVelocityVectors,
                showTidalForces: curShowTidalForces,
                showRings: ringsVis,
                showPlanetInterior: curShowPlanetInterior,
                orbitSnap: curOrbitSnap,
                focusedParallaxStarPos: null,
                hillRadiusScene: focusedHillRadiusScene,
              },
              _goalTarget,
              _goalPos
            );
          }

          evaluateInterstellarCameraPose(
            iso,
            activeIsoSample,
            _goalTarget,
            _goalPos,
            _isoCamTarget,
            _isoCamPos
          );

          controls.target.copy(_isoCamTarget);
          camera.position.copy(_isoCamPos);
          controls.minDistance = 1.5;
          controls.maxDistance = 600;
          controls.maxPolarAngle = Math.PI * 0.985;
          controls.enableDamping = false;
          controls.update();

          _isoForward.copy(controls.target).sub(camera.position);
          if (_isoForward.lengthSq() < 1e-6) {
            _isoForward.copy(iso.travelDir);
          } else {
            _isoForward.normalize();
          }

          warpField.update({
            cameraPos: camera.position,
            forwardDir: _isoForward,
            warpIntensity: curShowTrajectoryParticles ? activeIsoSample.warpIntensity : 0,
            dt,
            fromColorHex: iso.fromStarColorHex,
            toColorHex: iso.toStarColorHex,
            tintMix: activeIsoSample.veilTintMix,
          });

          if (curShowTrajectoryParticles && !isoReducedMotion) {
            trajectoryParticles.update({
              cameraPos: camera.position,
              travelDir: _isoForward,
              intensity: activeIsoSample.velocityNorm,
              progress: iso.progress,
              dt,
              elapsed,
              mode: 'interstellar',
              fromColorHex: iso.fromStarColorHex,
              toColorHex: iso.toStarColorHex,
              tintMix: activeIsoSample.veilTintMix,
            });
          } else {
            trajectoryParticles.hide();
          }

          const veilEl = interstellarVeilRef.current;
          if (veilEl) {
            if (activeIsoSample.veilOpacity > 0.004) {
              _isoVeilColorA.set(iso.fromStarColorHex);
              _isoVeilColorB.set(iso.toStarColorHex);
              _isoVeilColorMix.copy(_isoVeilColorA).lerp(_isoVeilColorB, activeIsoSample.veilTintMix);
              const r = Math.round(_isoVeilColorMix.r * 255);
              const g = Math.round(_isoVeilColorMix.g * 255);
              const b = Math.round(_isoVeilColorMix.b * 255);
              veilEl.style.background = `radial-gradient(circle at 50% 50%, rgba(${r}, ${g}, ${b}, 0.52) 0%, rgba(8, 13, 28, 0.72) 55%, rgba(5, 7, 13, 0.92) 100%)`;
              veilEl.style.opacity = activeIsoSample.veilOpacity.toFixed(3);
            } else if (veilEl.style.opacity !== '0') {
              veilEl.style.opacity = '0';
            }
          }

          if (iso.progress >= 1) {
            controls.target.copy(_goalTarget);
            camera.position.copy(_goalPos);
            controls.maxPolarAngle = Math.PI * 0.92;
            controls.update();
            iso.active = false;
            resetInterstellarVisuals();
            trajectoryParticles.hide();
            controls.enableDamping = !isSoftwareGl;
            propsRef.current.onFastTravelComplete?.();
          }
        } else {
          // Ensure OrbitControls minDistance, maxDistance & zoomSpeed match the active cosmic scale
          controls.minDistance = curGalaxyView
            ? curEnteredGalaxyId
              ? 3.5
              : GALAXY_ZOOM_BOUNDS[curGalaxyScaleMode].minDist
            : curSelectedBeltAsteroidId !== null
              ? 0.55
              : 1.5;
          controls.maxDistance = curGalaxyView
            ? curEnteredGalaxyId
              ? 280
              : GALAXY_ZOOM_BOUNDS[curGalaxyScaleMode].maxDist
            : curStarClusterView
              ? 420
              : 320;
          controls.zoomSpeed = curGalaxyView
            ? curEnteredGalaxyId
              ? 1.25
              : curGalaxyScaleMode === 'cosmic-web'
                ? 1.75
                : curGalaxyScaleMode === 'local-group'
                  ? 1.65
                  : 1.4
            : curStarClusterView
              ? 1.2
              : 1.0;

          // Apply smooth, inertia-damped logarithmic wheel & trackpad/Safari pinch zoom
          if (
            Math.abs(wheelZoomLogImpulse) > 1e-4 &&
            !cameraFlightRef.current.active &&
            !cameraFlightRef.current.pendingInit &&
            controls.enabled
          ) {
            const safeZoomDt = Math.max(0.001, Math.min(dt, 0.05));
            const dampStep = isSoftwareGl ? 1.0 : 1 - Math.exp(-15.0 * safeZoomDt);
            const logDelta = wheelZoomLogImpulse * dampStep;
            wheelZoomLogImpulse -= logDelta;
            if (Math.abs(wheelZoomLogImpulse) < 1e-4) {
              wheelZoomLogImpulse = 0;
            }
            _zoomOffset.copy(camera.position).sub(controls.target);
            const curZoomDist = _zoomOffset.length();
            if (curZoomDist > 1e-4) {
              const minZoomDist = curGalaxyView
                ? curEnteredGalaxyId
                  ? 3.5
                  : GALAXY_ZOOM_BOUNDS[curGalaxyScaleMode].minDist
                : controls.minDistance;
              const nextZoomDist = THREE.MathUtils.clamp(
                curZoomDist * Math.exp(logDelta),
                minZoomDist,
                controls.maxDistance
              );
              _zoomOffset.multiplyScalar(nextZoomDist / curZoomDist);
              camera.position.copy(controls.target).add(_zoomOffset);
            }
          }

          // Lazily construct Galactic & Local Group layer before camera flight so targets resolve immediately
          if (curGalaxyView && !galacticLayer) {
            galacticLayer = buildGalacticLayer();
            scene.add(galacticLayer.root);
          }

          // Resolve pending Galactic / Local Group / Cosmic Web / Galaxy Interior camera flight target
          if (curGalaxyView && galacticLayer && pendingGalaxyCameraRef.current) {
            const req = pendingGalaxyCameraRef.current;
            pendingGalaxyCameraRef.current = null;
            if (req.kind === 'galaxy-interior-overview') {
              cameraFlightRef.current.customGoalTarget.set(0, 0, 0);
              cameraFlightRef.current.customGoalPos.set(18, 92, 138);
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
              prevTrackedInteriorObjId = null;
            } else if (req.kind === 'galaxy-interior-object' && req.targetId) {
              if (galacticLayer.getInteriorObjectPosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                _galaxyDirScratch.set(_galaxyFocusPos.x, 0, _galaxyFocusPos.z);
                if (_galaxyDirScratch.lengthSq() < 0.01) {
                  _galaxyDirScratch.set(0.28, 0, 1).normalize();
                } else {
                  _galaxyDirScratch.normalize();
                }
                _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
                const standoff = req.deepMode ? 8.8 : 22.0;
                cameraFlightRef.current.customGoalPos
                  .copy(_galaxyFocusPos)
                  .addScaledVector(_galaxyDirScratch, standoff * 0.68)
                  .addScaledVector(_galaxyTanScratch, standoff * 0.44);
                cameraFlightRef.current.customGoalPos.y += standoff * (req.deepMode ? 0.34 : 0.56);
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
                prevInteriorObjPos.copy(_galaxyFocusPos);
                prevTrackedInteriorObjId = req.targetId;
              } else {
                // Interior sub-scene builds during galacticLayer.update() this frame; retry next frame
                pendingGalaxyCameraRef.current = req;
              }
            } else if (req.kind === 'mw-structure' && req.targetId) {
              if (galacticLayer.getMilkyWayStructurePosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                const standoff = req.targetId === 'struct-fermi-erosita' ? 78 : 48;
                cameraFlightRef.current.customGoalPos.set(
                  _galaxyFocusPos.x + standoff * 0.58,
                  _galaxyFocusPos.y + standoff * 0.42,
                  _galaxyFocusPos.z + standoff * 0.85
                );
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
              }
            } else if (req.kind === 'overview') {
              cameraFlightRef.current.customGoalTarget.set(0, 0, 0);
              if (req.scaleMode === 'milky-way') {
                cameraFlightRef.current.customGoalPos.set(0, 148, 198);
              } else if (req.scaleMode === 'cosmic-web') {
                cameraFlightRef.current.customGoalPos.set(92, 445, 610);
              } else {
                cameraFlightRef.current.customGoalPos.set(62, 415, 575);
              }
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
            } else if (req.kind === 'black-hole' && req.targetId) {
              if (galacticLayer.getBlackHolePosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                _galaxyDirScratch.set(_galaxyFocusPos.x, 0, _galaxyFocusPos.z);
                if (_galaxyDirScratch.lengthSq() < 0.01) {
                  _galaxyDirScratch.set(0.25, 0, 1).normalize();
                } else {
                  _galaxyDirScratch.normalize();
                }
                _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
                const standoff = req.targetId === 'bh-sgr-a' ? 36 : 26;
                cameraFlightRef.current.customGoalPos
                  .copy(_galaxyFocusPos)
                  .addScaledVector(_galaxyDirScratch, standoff * 0.72)
                  .addScaledVector(_galaxyTanScratch, standoff * 0.35);
                cameraFlightRef.current.customGoalPos.y += standoff * 0.58;
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
              }
            } else if (req.kind === 'landmark' && req.targetId) {
              if (galacticLayer.getLandmarkPosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                _galaxyDirScratch.set(_galaxyFocusPos.x, 0, _galaxyFocusPos.z);
                if (_galaxyDirScratch.lengthSq() < 0.01) {
                  _galaxyDirScratch.set(0.25, 0, 1).normalize();
                } else {
                  _galaxyDirScratch.normalize();
                }
                _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
                const standoff = req.targetId === 'mw-sgr-a' ? 38 : 30;
                cameraFlightRef.current.customGoalPos
                  .copy(_galaxyFocusPos)
                  .addScaledVector(_galaxyDirScratch, standoff * 0.72)
                  .addScaledVector(_galaxyTanScratch, standoff * 0.35);
                cameraFlightRef.current.customGoalPos.y += standoff * 0.62;
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
              }
            } else if (req.kind === 'cosmic-web' && req.targetId) {
              if (galacticLayer.getCosmicWebPosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                const vr = galacticLayer.getVisualRadiusForTarget('cosmic-web', req.targetId);
                const standoff = Math.max(48, vr * 3.25);
                if (req.targetId === 'cw-local-group' || _galaxyFocusPos.lengthSq() < 1) {
                  cameraFlightRef.current.customGoalPos.set(
                    standoff * 0.52,
                    standoff * 0.72,
                    standoff * 0.96
                  );
                } else {
                  _galaxyDirScratch.copy(_galaxyFocusPos).normalize();
                  _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
                  if (_galaxyTanScratch.lengthSq() < 0.01) {
                    _galaxyTanScratch.set(1, 0, 0);
                  } else {
                    _galaxyTanScratch.normalize();
                  }
                  cameraFlightRef.current.customGoalPos
                    .copy(_galaxyFocusPos)
                    .addScaledVector(_galaxyDirScratch, -standoff * 0.74)
                    .addScaledVector(_galaxyTanScratch, standoff * 0.54);
                  cameraFlightRef.current.customGoalPos.y += standoff * 0.44;
                }
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
              }
            } else if (req.kind === 'galaxy' && req.targetId) {
              if (galacticLayer.getGalaxyPosition(req.targetId, _galaxyFocusPos)) {
                cameraFlightRef.current.customGoalTarget.copy(_galaxyFocusPos);
                const vr = galacticLayer.getVisualRadiusForTarget('local-group', req.targetId);
                const standoff = Math.max(28, vr * 3.15);
                if (req.targetId === 'gal-milky-way' || _galaxyFocusPos.lengthSq() < 1) {
                  cameraFlightRef.current.customGoalPos.set(
                    standoff * 0.42,
                    standoff * 0.68,
                    standoff * 0.94
                  );
                } else {
                  _galaxyDirScratch.copy(_galaxyFocusPos).normalize();
                  _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
                  if (_galaxyTanScratch.lengthSq() < 0.01) {
                    _galaxyTanScratch.set(1, 0, 0);
                  } else {
                    _galaxyTanScratch.normalize();
                  }
                  cameraFlightRef.current.customGoalPos
                    .copy(_galaxyFocusPos)
                    .addScaledVector(_galaxyDirScratch, -standoff * 0.72)
                    .addScaledVector(_galaxyTanScratch, standoff * 0.58);
                  cameraFlightRef.current.customGoalPos.y += standoff * 0.46;
                }
                cameraFlightRef.current.useCustomGoal = true;
                cameraFlightRef.current.pendingInit = true;
              }
            }
          }

          // Track a selected galaxy interior object as its host galaxy slowly rotates
          if (
            curGalaxyView &&
            galacticLayer &&
            curEnteredGalaxyId &&
            curSelectedInteriorObjectId &&
            !cameraFlightRef.current.active &&
            !cameraFlightRef.current.pendingInit
          ) {
            if (galacticLayer.getInteriorObjectPosition(curSelectedInteriorObjectId, _interiorObjPos)) {
              if (prevTrackedInteriorObjId === curSelectedInteriorObjectId) {
                _interiorObjDeltaPos.subVectors(_interiorObjPos, prevInteriorObjPos);
                if (_interiorObjDeltaPos.lengthSq() < 400) {
                  controls.target.add(_interiorObjDeltaPos);
                  camera.position.add(_interiorObjDeltaPos);
                }
              }
              prevInteriorObjPos.copy(_interiorObjPos);
              prevTrackedInteriorObjId = curSelectedInteriorObjectId;
            } else {
              prevTrackedInteriorObjId = null;
            }
          } else if (!curEnteredGalaxyId || !curSelectedInteriorObjectId) {
            prevTrackedInteriorObjId = null;
          }

          // Resolve pending interactive Galaxy Zoom commands (slider or +/- step buttons)
          if (curGalaxyView && pendingGalaxyZoomRef.current) {
            const zoomCmd = pendingGalaxyZoomRef.current;
            pendingGalaxyZoomRef.current = null;
            const bounds = GALAXY_ZOOM_BOUNDS[curGalaxyScaleMode];
            const usingFlightGoal =
              zoomCmd.mode === 'step' &&
              cameraFlightRef.current.useCustomGoal &&
              (cameraFlightRef.current.active || cameraFlightRef.current.pendingInit);
            const refTarget = usingFlightGoal
              ? cameraFlightRef.current.customGoalTarget
              : controls.target;
            const refPos = usingFlightGoal
              ? cameraFlightRef.current.customGoalPos
              : camera.position;

            _galaxyDirScratch.copy(refPos).sub(refTarget);
            let curDist = _galaxyDirScratch.length();
            if (curDist < 0.01) {
              _galaxyDirScratch.set(0.14, 0.56, 0.82).normalize();
              curDist = bounds.defaultDist;
            } else {
              _galaxyDirScratch.divideScalar(curDist);
            }

            const rawNextDist =
              zoomCmd.mode === 'distance'
                ? (zoomCmd.distance ?? curDist)
                : curDist * (zoomCmd.factor ?? 1);
            const clampedNextDist = THREE.MathUtils.clamp(
              rawNextDist,
              curEnteredGalaxyId ? 3.5 : bounds.minDist,
              curEnteredGalaxyId ? 280 : bounds.maxDist
            );

            if (zoomCmd.mode === 'distance') {
              cancelCameraFlight(cameraFlightRef.current);
              camera.position
                .copy(controls.target)
                .addScaledVector(_galaxyDirScratch, clampedNextDist);
              controls.update();
              lastReportedGalaxyDist = Math.round(clampedNextDist);
            } else {
              cameraFlightRef.current.customGoalTarget.copy(refTarget);
              cameraFlightRef.current.customGoalPos
                .copy(refTarget)
                .addScaledVector(_galaxyDirScratch, clampedNextDist);
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
            }
          }

          // Resolve pending Voyager 1 & 2 camera framing or spacecraft focus
          if (voyagerActive && voyagerOverlay && pendingVoyagerFocusRef.current) {
            const vReq = pendingVoyagerFocusRef.current;
            pendingVoyagerFocusRef.current = null;
            if (vReq === 'overview') {
              cameraFlightRef.current.customGoalTarget.set(0, 4, 0);
              cameraFlightRef.current.customGoalPos.set(-48, 86, 178);
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
            } else if (voyagerOverlay.getSpacecraftPosition(vReq, _voyagerFocusPos)) {
              cameraFlightRef.current.customGoalTarget.copy(_voyagerFocusPos);
              _galaxyDirScratch.copy(_voyagerFocusPos).normalize();
              _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
              if (_galaxyTanScratch.lengthSq() < 0.01) {
                _galaxyTanScratch.set(1, 0, 0);
              } else {
                _galaxyTanScratch.normalize();
              }
              cameraFlightRef.current.customGoalPos
                .copy(_voyagerFocusPos)
                .addScaledVector(_galaxyDirScratch, -24)
                .addScaledVector(_galaxyTanScratch, 26);
              cameraFlightRef.current.customGoalPos.y += 14;
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
            }
          }

          // Resolve pending Custom Asteroid/Comet focus camera flight
          if (
            customBodiesActive &&
            customSmallBodiesOverlay &&
            pendingCustomBodyFocusRef.current
          ) {
            const cReqId = pendingCustomBodyFocusRef.current;
            pendingCustomBodyFocusRef.current = null;
            if (customSmallBodiesOverlay.getBodyPosition(cReqId, _customBodyFocusPos)) {
              cameraFlightRef.current.customGoalTarget.copy(_customBodyFocusPos);
              _galaxyDirScratch.copy(_customBodyFocusPos);
              if (_galaxyDirScratch.lengthSq() < 0.01) {
                _galaxyDirScratch.set(0.35, 0, 1).normalize();
              } else {
                _galaxyDirScratch.normalize();
              }
              _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
              if (_galaxyTanScratch.lengthSq() < 0.01) {
                _galaxyTanScratch.set(1, 0, 0);
              } else {
                _galaxyTanScratch.normalize();
              }
              const targetBody = activeCustomBodies.find((b) => b.id === cReqId);
              const standoff = targetBody?.bodyType === 'comet' ? 14 : 9.5;
              cameraFlightRef.current.customGoalPos
                .copy(_customBodyFocusPos)
                .addScaledVector(_galaxyDirScratch, standoff * 0.48)
                .addScaledVector(_galaxyTanScratch, standoff * 0.78);
              cameraFlightRef.current.customGoalPos.y += standoff * 0.48;
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
              prevCustomBodyPos.copy(_customBodyFocusPos);
              prevTrackedCustomBodyId = cReqId;
            }
          }

          // Continuously track a focused custom asteroid/comet both during spring deceleration and idle orbit
          if (
            customBodiesActive &&
            customSmallBodiesOverlay &&
            curSelectedCustomBodyId &&
            !curFocus
          ) {
            if (
              customSmallBodiesOverlay.getBodyPosition(
                curSelectedCustomBodyId,
                _customBodyFocusPos
              )
            ) {
              if (prevTrackedCustomBodyId === curSelectedCustomBodyId) {
                _customBodyDeltaPos.subVectors(_customBodyFocusPos, prevCustomBodyPos);
                if (_customBodyDeltaPos.lengthSq() < 1600) {
                  if (cameraFlightRef.current.active && cameraFlightRef.current.useCustomGoal) {
                    cameraFlightRef.current.customGoalTarget.add(_customBodyDeltaPos);
                    cameraFlightRef.current.customGoalPos.add(_customBodyDeltaPos);
                  } else if (
                    !cameraFlightRef.current.active &&
                    !cameraFlightRef.current.pendingInit
                  ) {
                    controls.target.add(_customBodyDeltaPos);
                    camera.position.add(_customBodyDeltaPos);
                  }
                }
              }
              prevCustomBodyPos.copy(_customBodyFocusPos);
              prevTrackedCustomBodyId = curSelectedCustomBodyId;
            } else {
              prevTrackedCustomBodyId = null;
            }
          } else if (!curSelectedCustomBodyId || curFocus) {
            prevTrackedCustomBodyId = null;
          }

          // Resolve pending NASA 3D Spacecraft (Hubble, Parker, TESS, Kepler, Juno, Cassini) camera flight
          if (nasaFleetActive && nasaMissionsOverlay && pendingNasaSpacecraftFocusRef.current) {
            const craftReqId = pendingNasaSpacecraftFocusRef.current;
            if (nasaMissionsOverlay.getSpacecraftPosition(craftReqId, _nasaCraftFocusPos)) {
              pendingNasaSpacecraftFocusRef.current = null;
              const asset = NASA_SPACECRAFT_ASSETS[craftReqId];
              const hostInfo = nasaFleetHosts[asset.hostId];
              cameraFlightRef.current.customGoalTarget.copy(_nasaCraftFocusPos);
              if (hostInfo) {
                _galaxyDirScratch.subVectors(_nasaCraftFocusPos, hostInfo.position);
              } else {
                _galaxyDirScratch.copy(_nasaCraftFocusPos);
              }
              if (_galaxyDirScratch.lengthSq() < 0.001) {
                _galaxyDirScratch.set(0.5, 0.25, 0.8).normalize();
              } else {
                _galaxyDirScratch.normalize();
              }
              _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
              if (_galaxyTanScratch.lengthSq() < 0.001) {
                _galaxyTanScratch.set(1, 0, 0);
              } else {
                _galaxyTanScratch.normalize();
              }
              const standoff = Math.max(2.1, asset.sceneScale * 3.8);
              cameraFlightRef.current.customGoalPos
                .copy(_nasaCraftFocusPos)
                .addScaledVector(_galaxyDirScratch, standoff * 0.65)
                .addScaledVector(_galaxyTanScratch, standoff * 0.72);
              cameraFlightRef.current.customGoalPos.y += standoff * 0.36;
              cameraFlightRef.current.flightKind = 'interplanetary';
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
              prevNasaCraftPos.copy(_nasaCraftFocusPos);
              prevTrackedNasaCraftId = craftReqId;
            }
          }

          // Continuously track focused NASA orbiting spacecraft (e.g. Hubble around Earth) during flight & idle
          if (
            nasaFleetActive &&
            nasaMissionsOverlay &&
            curSelectedNasaSpacecraftId &&
            NASA_ORBITING_FLEET_IDS.includes(curSelectedNasaSpacecraftId) &&
            !curFocus
          ) {
            if (
              nasaMissionsOverlay.getSpacecraftPosition(
                curSelectedNasaSpacecraftId,
                _nasaCraftFocusPos
              )
            ) {
              if (prevTrackedNasaCraftId === curSelectedNasaSpacecraftId) {
                _nasaCraftDeltaPos.subVectors(_nasaCraftFocusPos, prevNasaCraftPos);
                if (_nasaCraftDeltaPos.lengthSq() < 1600) {
                  if (cameraFlightRef.current.active && cameraFlightRef.current.useCustomGoal) {
                    cameraFlightRef.current.customGoalTarget.add(_nasaCraftDeltaPos);
                    cameraFlightRef.current.customGoalPos.add(_nasaCraftDeltaPos);
                  } else if (
                    !cameraFlightRef.current.active &&
                    !cameraFlightRef.current.pendingInit
                  ) {
                    controls.target.add(_nasaCraftDeltaPos);
                    camera.position.add(_nasaCraftDeltaPos);
                  }
                }
              }
              prevNasaCraftPos.copy(_nasaCraftFocusPos);
              prevTrackedNasaCraftId = curSelectedNasaSpacecraftId;
            } else {
              prevTrackedNasaCraftId = null;
            }
          } else if (!curSelectedNasaSpacecraftId || curFocus) {
            prevTrackedNasaCraftId = null;
          }

          // Resolve pending Main Belt Asteroid rock focus flight + continuous orbital tracking + selection reticle
          if (
            builtBelt &&
            !curGalaxyView &&
            !curStarClusterView &&
            curSelectedBeltAsteroidId !== null &&
            curSelectedBeltAsteroidId >= 0 &&
            curSelectedBeltAsteroidId < builtBelt.count
          ) {
            const bIdx = curSelectedBeltAsteroidId;
            const bAng = builtBelt.angles[bIdx];
            const bRad = builtBelt.radii[bIdx];
            _beltAsteroidPos.set(Math.cos(bAng) * bRad, builtBelt.heights[bIdx], Math.sin(bAng) * bRad);

            // Glowing camera-facing selection reticle around the selected asteroid rock
            beltSelectionRing.visible = true;
            beltSelectionRing.position.copy(_beltAsteroidPos);
            beltSelectionRing.quaternion.copy(camera.quaternion);
            const rockScale = Math.max(
              builtBelt.scales[bIdx * 3],
              builtBelt.scales[bIdx * 3 + 1],
              builtBelt.scales[bIdx * 3 + 2]
            );
            const camToRock = camera.position.distanceTo(_beltAsteroidPos);
            const ringScale = Math.max(rockScale * 2.1, camToRock * 0.042) * (1 + Math.sin(elapsed * 4.2) * 0.08);
            beltSelectionRing.scale.setScalar(ringScale);

            // Overlay authentic NASA 3D Resources (.stl) true-shape mesh for famous scanned Solar Belt asteroids
            if (curSys.id === 'solar') {
              const beltCfg = curSys.hasAsteroidBelt;
              const beltProfile = getBeltAsteroidProfile({
                instanceId: bIdx,
                systemId: curSys.id,
                systemName: curSys.name,
                starMassSolar: curSys.starMassSolar,
                sceneRadius: bRad,
                innerSceneR: beltCfg?.innerScene ?? 22,
                outerSceneR: beltCfg?.outerScene ?? 27,
              });
              const nasaShape = beltProfile.nasaShapeModel;
              if (nasaShape) {
                const shapeKey = `${bIdx}:${nasaShape.id}`;
                if (beltNasaShapeLoadedKey !== shapeKey) {
                  beltNasaShapeLoadedKey = shapeKey;
                  const reqToken = ++beltNasaShapeRequestToken;
                  if (beltNasaShapeMesh) {
                    beltNasaShapePivot.remove(beltNasaShapeMesh);
                    beltNasaShapeMesh.geometry.dispose();
                    (beltNasaShapeMesh.material as THREE.Material).dispose();
                    beltNasaShapeMesh = null;
                  }
                  const stlUrl = buildNasaAssetProxyUrl(nasaShape.repoPath);
                  void loadNormalizedStlGeometry(stlUrl).then((geo) => {
                    if (!geo || isViewportDisposed || reqToken !== beltNasaShapeRequestToken) {
                      geo?.dispose();
                      return;
                    }
                    const isMetal = beltProfile.spectralType === 'M-type';
                    const mat = new THREE.MeshStandardMaterial({
                      color: new THREE.Color(beltProfile.colorHex),
                      roughness: isMetal ? 0.36 : 0.84,
                      metalness: isMetal ? 0.65 : 0.14,
                      emissive: new THREE.Color(beltProfile.colorHex),
                      emissiveIntensity: 0.14,
                    });
                    const mesh = new THREE.Mesh(geo, mat);
                    mesh.renderOrder = 6;
                    beltNasaShapeMesh = mesh;
                    beltNasaShapePivot.add(mesh);
                  });
                }
                beltNasaShapePivot.visible = Boolean(beltNasaShapeMesh);
                beltNasaShapePivot.position.copy(_beltAsteroidPos);
                const shapeVisualRadius = Math.max(rockScale * 2.4, Math.min(0.45, camToRock * 0.14));
                beltNasaShapePivot.scale.setScalar(shapeVisualRadius);
                beltNasaShapePivot.rotation.set(elapsed * 0.18, elapsed * 0.42, elapsed * 0.11);
              } else {
                beltNasaShapePivot.visible = false;
              }
            } else {
              beltNasaShapePivot.visible = false;
            }

            if (pendingBeltAsteroidFocusRef.current) {
              const bReq = pendingBeltAsteroidFocusRef.current;
              pendingBeltAsteroidFocusRef.current = null;
              cameraFlightRef.current.customGoalTarget.copy(_beltAsteroidPos);
              _galaxyDirScratch.set(_beltAsteroidPos.x, 0, _beltAsteroidPos.z);
              if (_galaxyDirScratch.lengthSq() < 0.01) {
                _galaxyDirScratch.set(0.35, 0, 1).normalize();
              } else {
                _galaxyDirScratch.normalize();
              }
              _galaxyTanScratch.set(-_galaxyDirScratch.z, 0, _galaxyDirScratch.x);
              const standoff = bReq.closeUp ? 1.15 : 2.85;
              cameraFlightRef.current.customGoalPos
                .copy(_beltAsteroidPos)
                .addScaledVector(_galaxyDirScratch, standoff * 0.55)
                .addScaledVector(_galaxyTanScratch, standoff * 0.72);
              cameraFlightRef.current.customGoalPos.y += standoff * 0.42;
              cameraFlightRef.current.flightKind = 'interplanetary';
              cameraFlightRef.current.useCustomGoal = true;
              cameraFlightRef.current.pendingInit = true;
              prevBeltAsteroidPos.copy(_beltAsteroidPos);
              prevTrackedBeltAsteroidId = bIdx;
            } else if (!curFocus) {
              if (prevTrackedBeltAsteroidId === bIdx) {
                _beltAsteroidDeltaPos.subVectors(_beltAsteroidPos, prevBeltAsteroidPos);
                if (_beltAsteroidDeltaPos.lengthSq() < 25) {
                  if (cameraFlightRef.current.active && cameraFlightRef.current.useCustomGoal) {
                    cameraFlightRef.current.customGoalTarget.add(_beltAsteroidDeltaPos);
                    cameraFlightRef.current.customGoalPos.add(_beltAsteroidDeltaPos);
                  } else if (
                    !cameraFlightRef.current.active &&
                    !cameraFlightRef.current.pendingInit
                  ) {
                    controls.target.add(_beltAsteroidDeltaPos);
                    camera.position.add(_beltAsteroidDeltaPos);
                  }
                }
              }
              prevBeltAsteroidPos.copy(_beltAsteroidPos);
              prevTrackedBeltAsteroidId = bIdx;
            }
          } else {
            beltSelectionRing.visible = false;
            beltNasaShapePivot.visible = false;
            prevTrackedBeltAsteroidId = null;
          }

          stepCameraFlightAndTracking({
            flight: cameraFlightRef.current,
            goalInput: {
              system: curSys,
              viewMode,
              focusedBodyId: curFocus,
              focusedPlanet,
              focusedMoon,
              builtStar,
              showHillSphere: curShowHillSphere,
              showHeliopause: curShowHeliopause,
              showVelocityVectors: curShowVelocityVectors,
              showTidalForces: curShowTidalForces,
              showRings: ringsVis,
              showPlanetInterior: curShowPlanetInterior,
              orbitSnap: curOrbitSnap,
              focusedParallaxStarPos,
              focusedParallaxViewDist,
              hillRadiusScene: focusedHillRadiusScene,
            },
            camera,
            controls,
            dt,
            isSoftwareGl,
            prefersReducedMotion: Boolean(prefersReducedMotion),
            easingCurve: curCameraEasingCurve,
            springStiffness: curCameraSpringStiffness,
            springDamping: curCameraSpringDamping,
            prevPlanetPos,
            prevMoonPos,
            goalTargetScratch: _goalTarget,
            goalPosScratch: _goalPos,
            onFastTravelComplete: () => {
              propsRef.current.onFastTravelComplete?.();
            },
          });

          stepFlightDynamicFov(
            camera,
            cameraFlightRef.current,
            BASE_CAMERA_FOV_DEG,
            dt,
            Boolean(prefersReducedMotion)
          );

          const flight = cameraFlightRef.current;
          if (
            flight.active &&
            curShowTrajectoryParticles &&
            !isoReducedMotion &&
            flight.travelDist >= 4 &&
            flight.velocityNorm > 0.02
          ) {
            const distScale = THREE.MathUtils.clamp(flight.travelDist / 30, 0.38, 1.0);
            const starTint = getStarColorFromTemperature(curSys.starTempK).swatchHex;
            const targetTint = focusedPlanet
              ? focusedPlanet.data.swatchColor
              : flight.flightKind === 'scale-shift'
                ? '#38bdf8'
                : starTint;
            trajectoryParticles.update({
              cameraPos: camera.position,
              travelDir: flight.travelTangent,
              intensity: flight.velocityNorm * distScale,
              progress: flight.progress,
              dt,
              elapsed,
              mode: flight.flightKind === 'scale-shift' ? 'scale-shift' : 'interplanetary',
              fromColorHex: starTint,
              toColorHex: targetTint,
              tintMix: flight.progress,
            });
          } else {
            trajectoryParticles.hide();
          }
        }
      }

      // Planetary Interior Cutaway reveal: when visiting a selected planet, smoothly slide open
      // its 90° cutaway octant facing the visitor camera to reveal its concentric internal layers.
      const activeInteriorPlanetId =
        curShowPlanetInterior && focusedPlanet && !focusedMoon
          ? focusedPlanet.data.id
          : null;
      const interiorFocusChanged = activeInteriorPlanetId !== lastInteriorTargetId;
      if (interiorFocusChanged) {
        lastInteriorTargetId = activeInteriorPlanetId;
      }

      for (let i = 0; i < builtPlanets.length; i++) {
        const bp = builtPlanets[i];
        const wantsCutaway = activeInteriorPlanetId === bp.data.id;
        let interior = planetInteriors.get(bp.data.id);

        if (wantsCutaway && !interior) {
          interior = buildPlanetInteriorCutaway(
            bp.data,
            bp.surfaceMesh.material as THREE.MeshStandardMaterial,
            isSoftwareGl
          );
          bp.root.add(interior.root);
          planetInteriors.set(bp.data.id, interior);
        }

        if (interior) {
          if (wantsCutaway) {
            const surfMat = bp.surfaceMesh.material as THREE.MeshStandardMaterial;
            interior.syncExteriorTexture(
              surfMat.map,
              surfMat.bumpMap,
              surfMat.roughnessMap,
              surfMat.bumpScale,
              surfMat.roughness,
              surfMat.metalness
            );
            // Aim open octant directly toward the approaching visitor camera during flight
            // (and once on initial open or during guided Journey Inside), then hold steady
            if (cameraFlightRef.current.active) {
              interior.aimTowardDirection(
                _goalPos.x - bp.root.position.x,
                _goalPos.z - bp.root.position.z
              );
            } else if (interiorFocusChanged || curInteriorJourneyDepthFrac !== null) {
              const viewerPos =
                isXrPresenting && activeXrMode === 'vr' ? xrRig.position : camera.position;
              interior.aimTowardDirection(
                viewerPos.x - bp.root.position.x,
                viewerPos.z - bp.root.position.z
              );
            }
          }

          // Open smoothly as the camera arrives (starting at 30% of flight progress)
          const flight = cameraFlightRef.current;
          const openTarget =
            wantsCutaway && (!flight.active || flight.progress >= 0.3) ? 1 : 0;
          const prog = interior.update(
            dt,
            elapsed,
            openTarget,
            wantsCutaway ? curHighlightedInteriorLayerId : null
          );
          const cutawayShowing = prog > 0.015;
          bp.surfaceMesh.visible = !cutawayShowing;
          if (bp.cloudMesh) bp.cloudMesh.visible = !cutawayShowing;
          if (bp.atmosphereMesh) bp.atmosphereMesh.visible = !cutawayShowing;

          // Guided "Journey inside" smooth camera (and VR rig) descent from surface -> core
          if (
            wantsCutaway &&
            curInteriorJourneyDepthFrac !== null &&
            !cameraFlightRef.current.active &&
            prog > 0.25
          ) {
            const clampedDepth = THREE.MathUtils.clamp(curInteriorJourneyDepthFrac, 0, 1);
            const pRadius = bp.data.visualRadius;
            const targetHorizDist = pRadius * THREE.MathUtils.lerp(1.52, 3.2, clampedDepth);
            const targetElev = pRadius * THREE.MathUtils.lerp(0.26, 0.92, clampedDepth);
            const dampRate = prefersReducedMotion ? 18 : 4.2;

            if (isXrPresenting && activeXrMode === 'vr') {
              const dx = xrRig.position.x - bp.root.position.x;
              const dz = xrRig.position.z - bp.root.position.z;
              const hLen = Math.hypot(dx, dz) || 1;
              const dirX = dx / hLen;
              const dirZ = dz / hLen;
              xrRig.position.x = THREE.MathUtils.damp(
                xrRig.position.x,
                bp.root.position.x + dirX * targetHorizDist,
                dampRate,
                dt
              );
              xrRig.position.y = THREE.MathUtils.damp(
                xrRig.position.y,
                bp.root.position.y + targetElev * 0.55,
                dampRate,
                dt
              );
              xrRig.position.z = THREE.MathUtils.damp(
                xrRig.position.z,
                bp.root.position.z + dirZ * targetHorizDist,
                dampRate,
                dt
              );
            } else if (!isXrPresenting) {
              const dx = camera.position.x - bp.root.position.x;
              const dz = camera.position.z - bp.root.position.z;
              const hLen = Math.hypot(dx, dz) || 1;
              const dirX = dx / hLen;
              const dirZ = dz / hLen;
              camera.position.x = THREE.MathUtils.damp(
                camera.position.x,
                bp.root.position.x + dirX * targetHorizDist,
                dampRate,
                dt
              );
              camera.position.y = THREE.MathUtils.damp(
                camera.position.y,
                bp.root.position.y + targetElev,
                dampRate,
                dt
              );
              camera.position.z = THREE.MathUtils.damp(
                camera.position.z,
                bp.root.position.z + dirZ * targetHorizDist,
                dampRate,
                dt
              );
              controls.target.x = THREE.MathUtils.damp(
                controls.target.x,
                bp.root.position.x + dirX * pRadius * clampedDepth * 0.25,
                dampRate,
                dt
              );
              controls.target.y = THREE.MathUtils.damp(
                controls.target.y,
                bp.root.position.y,
                dampRate,
                dt
              );
              controls.target.z = THREE.MathUtils.damp(
                controls.target.z,
                bp.root.position.z + dirZ * pRadius * clampedDepth * 0.25,
                dampRate,
                dt
              );
            }
          }
        } else {
          bp.surfaceMesh.visible = true;
          if (bp.cloudMesh) bp.cloudMesh.visible = true;
          if (bp.atmosphereMesh) bp.atmosphereMesh.visible = true;
        }
      }

      // 3D Gravity Assist Indicator Overlay (uses live planet positions & orbital velocity vectors)
      const gravityAssistActive =
        curShowGravityAssist &&
        !curGalaxyView &&
        !curStarClusterView &&
        !curParallaxView;
      if (gravityAssistActive) {
        if (!gravityAssistOverlay) {
          gravityAssistOverlay = buildGravityAssistOverlay(curSys);
          systemRoot.add(gravityAssistOverlay.root);
        }
        gravityAssistOverlay.root.visible = true;
        for (let i = 0; i < builtPlanets.length; i++) {
          const bp = builtPlanets[i];
          const pid = bp.data.id;
          let posVec = gravityAssistPosMap.get(pid);
          if (!posVec) {
            posVec = new THREE.Vector3();
            gravityAssistPosMap.set(pid, posVec);
          }
          posVec.copy(bp.root.position);

          let velVec = gravityAssistVelMap.get(pid);
          if (!velVec) {
            velVec = new THREE.Vector3();
            gravityAssistVelMap.set(pid, velVec);
          }
          const prev = prevPlanetPos.get(pid);
          if (prev) {
            velVec.subVectors(bp.root.position, prev);
          }
          if (velVec.lengthSq() < 1e-10) {
            // Prograde fallback tangent perpendicular to radial position in XZ plane
            velVec.set(-bp.root.position.z, 0, bp.root.position.x);
          }
        }
        latestGravityAssistAnchors = gravityAssistOverlay.update({
          system: curSys,
          focusedBodyId: curFocus,
          selectedPathId: selectedGravityAssistPathIdRef.current,
          planetPositions: gravityAssistPosMap,
          planetVelocities: gravityAssistVelMap,
          elapsedSec: elapsed,
        });
      } else {
        if (gravityAssistOverlay) gravityAssistOverlay.root.visible = false;
        latestGravityAssistAnchors = [];
      }

      // 3D Astrophysical Doppler Shift Visuals (anisotropic wavefronts + camera line-of-sight Fresnel shift)
      const dopplerActive =
        curShowDopplerShift &&
        !curGalaxyView &&
        !curStarClusterView &&
        !curParallaxView;
      if (dopplerActive) {
        if (!dopplerShiftOverlay) {
          dopplerShiftOverlay = buildDopplerShiftOverlay(curSys);
          systemRoot.add(dopplerShiftOverlay.root);
        }
        dopplerShiftOverlay.root.visible = true;
        while (dopplerInputsScratch.length < builtPlanets.length) {
          dopplerInputsScratch.push({
            body: builtPlanets[dopplerInputsScratch.length].data,
            worldPos: new THREE.Vector3(),
            velUnitDir: { x: 0, y: 0, z: 1 },
            orbitalSpeedKmS: 0,
          });
        }
        dopplerInputsScratch.length = builtPlanets.length;
        for (let i = 0; i < builtPlanets.length; i++) {
          const bp = builtPlanets[i];
          const entry = dopplerInputsScratch[i];
          entry.body = bp.data;
          entry.worldPos.copy(bp.root.position);
          computeKeplerianVelocityDir(bp.data, simDaysRef.current, entry.velUnitDir);
          entry.orbitalSpeedKmS = liveTelemetry[bp.data.id]?.velocityKmS ?? 0;
        }
        const dopplerSummary = dopplerShiftOverlay.update(
          dopplerInputsScratch,
          camera.position,
          curFocus,
          elapsed
        );
        // Update lightweight projected 3D radial-velocity badge spans directly without React re-renders
        for (let i = 0; i < dopplerSummary.bodies.length; i++) {
          const item = dopplerSummary.bodies[i];
          const span = dopplerBadgeRefs.current[item.bodyId];
          if (!span) continue;
          span.textContent = formatRadialVelocityKmS(item.radialVelocityKmS);
          span.style.color =
            item.direction === 'blueshift'
              ? '#7dd3fc'
              : item.direction === 'redshift'
                ? '#fda4af'
                : '#cbd5e1';
        }
        const nowMs = performance.now();
        if (!lastDopplerActive || nowMs - lastDopplerEmitMs >= 110) {
          lastDopplerEmitMs = nowMs;
          lastDopplerActive = true;
          propsRef.current.onDopplerUpdate?.(dopplerSummary);
        }
      } else {
        if (dopplerShiftOverlay) dopplerShiftOverlay.root.visible = false;
        if (lastDopplerActive) {
          lastDopplerActive = false;
          propsRef.current.onDopplerUpdate?.(null);
        }
      }

      // Sync previous planet & moon positions after camera delta
      for (let i = 0; i < builtPlanets.length; i++) {
        const bp = builtPlanets[i];
        const prev = prevPlanetPos.get(bp.data.id);
        if (prev) prev.copy(bp.root.position);
        if (bp.moons.length > 0) {
          bp.root.updateMatrixWorld(true);
          for (let m = 0; m < bp.moons.length; m++) {
            const bm = bp.moons[m];
            const pm = prevMoonPos.get(bm.spec.id);
            if (pm) {
              bm.mesh.getWorldPosition(_vec3C);
              pm.copy(_vec3C);
            }
          }
        }
      }

      // Update Stellar Parallax Visualization (only when Parallax View is enabled)
      const observerPlanet = curParallaxView
        ? getObserverPlanet(curSys, curFocus)
        : null;
      parallaxOverlay.root.visible = curParallaxView && observerPlanet !== null;
      const focusedParallaxBenchmark =
        curParallaxView && observerPlanet && curParallaxStarFocus
          ? parallaxOverlay.benchmarks.find((bm) => bm.spec.id === curParallaxStarFocus) ?? null
          : null;
      let observerDistAU = 0;
      let parallaxBaselineFactor = 1;

      if (curParallaxView && observerPlanet) {
        const parallaxKey = `${curSys.id}|${observerPlanet.id}`;
        if (lastParallaxKey !== parallaxKey) {
          lastParallaxKey = parallaxKey;
          updateParallaxEllipseGeometry(curSys, observerPlanet);
        }

        const obsState = computeKeplerianState(
          observerPlanet,
          simDays,
          curSys.starMassSolar
        );
        observerDistAU = obsState.distanceAU;

        const basePosAttr = parallaxOverlay.baselineLine.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        basePosAttr.setXYZ(0, 0, 0, 0);
        basePosAttr.setXYZ(1, obsState.x, obsState.y, obsState.z);
        basePosAttr.needsUpdate = true;

        const invOrbitR = 1 / Math.max(0.001, observerPlanet.orbitRadiusScene);
        parallaxBaselineFactor = computeVisualBaselineFactor(
          curSys,
          observerPlanet,
          obsState.distanceAU
        );
        const bx = obsState.x * invOrbitR * parallaxBaselineFactor;
        const by = obsState.y * invOrbitR * parallaxBaselineFactor;
        const bz = obsState.z * invOrbitR * parallaxBaselineFactor;

        _vec3C.set(obsState.x, obsState.y, obsState.z).normalize();

        for (let b = 0; b < parallaxOverlay.benchmarks.length; b++) {
          const bm = parallaxOverlay.benchmarks[b];
          const isFocusedBm = focusedParallaxBenchmark === bm;
          const amp = PARALLAX_VISUAL_GAIN / bm.spec.distancePc;
          bm.apparentPos
            .set(
              bm.baseDir.x - bx * amp,
              bm.baseDir.y - by * amp,
              bm.baseDir.z - bz * amp
            )
            .normalize()
            .multiplyScalar(PARALLAX_SKY_RADIUS);

          bm.apparentMarker.position.copy(bm.apparentPos);
          bm.apparentHalo.position.copy(bm.apparentPos);
          const haloScale = isFocusedBm ? 14.0 : 9.5;
          bm.apparentHalo.scale.set(haloScale, haloScale, 1);
          (bm.displacementLine.material as THREE.LineBasicMaterial).opacity = isFocusedBm
            ? 1.0
            : 0.78;
          (bm.ellipseLoop.material as THREE.LineBasicMaterial).opacity = isFocusedBm
            ? 0.92
            : 0.42;
          bm.spectralClassRing.visible = spectralClassesVis;
          if (spectralClassesVis) {
            bm.spectralClassRing.position.copy(bm.apparentPos);
            bm.spectralClassRing.quaternion.copy(camera.quaternion);
          }

          const dispAttr = bm.displacementLine.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          dispAttr.setXYZ(
            0,
            bm.anchorPos.x,
            bm.anchorPos.y,
            bm.anchorPos.z
          );
          dispAttr.setXYZ(
            1,
            bm.apparentPos.x,
            bm.apparentPos.y,
            bm.apparentPos.z
          );
          dispAttr.needsUpdate = true;

          // Compute exact physical parallax projection sin(psi) = |u x r_hat|
          _vec3D.copy(bm.baseDir).cross(_vec3C);
          const sinPsi = _vec3D.length();
          const annualArcsec = obsState.distanceAU / bm.spec.distancePc;
          parallaxStarTelemetry[b].annualParallaxArcsec = annualArcsec;
          parallaxStarTelemetry[b].instantShiftArcsec = annualArcsec * sinPsi;
        }

        // Update depth-layered foreground parallax starfield points
        const fieldPosAttr = parallaxOverlay.fieldPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        for (let i = 0; i < parallaxOverlay.fieldCount; i++) {
          const idx = i * 3;
          const amp =
            PARALLAX_VISUAL_GAIN / parallaxOverlay.fieldDistancesPc[i];
          const radius = parallaxOverlay.fieldRadii[i];
          _vec3D
            .set(
              parallaxOverlay.fieldBaseDirs[idx] - bx * amp,
              parallaxOverlay.fieldBaseDirs[idx + 1] - by * amp,
              parallaxOverlay.fieldBaseDirs[idx + 2] - bz * amp
            )
            .normalize()
            .multiplyScalar(radius);
          fieldPosAttr.setXYZ(i, _vec3D.x, _vec3D.y, _vec3D.z);
        }
        fieldPosAttr.needsUpdate = true;
      }

      // Update L1-L5 Lagrange Points Overlay (for focused planet or system reference planet)
      const lagrangePlanet = curShowLagrange ? getObserverPlanet(curSys, curFocus) : null;
      lagrangeOverlay.root.visible = curShowLagrange && lagrangePlanet !== null;
      let lagrangeSepAU = lagrangePlanet?.semiMajorAxisAU ?? 1;
      let lagrangeVelocityKmS: number | undefined = undefined;
      let lagrangeMuVis = 0.014;
      let lagrangeDepNorm = 0.032;
      const hoveredLagrangePointId = hoveredLagrangeRef.current?.pointId ?? null;

      if (curShowLagrange && lagrangePlanet) {
        const lagrangePhaseDays = phaseOffsetDegToDays(
          lagrangePlanet.orbitalPeriodDays,
          orbitPhaseOffsetsRef.current[lagrangePlanet.id] ?? 0
        );
        const lState = computeKeplerianState(
          lagrangePlanet,
          simDays + lagrangePhaseDays,
          curSys.starMassSolar
        );
        lagrangeSepAU = lState.distanceAU;
        lagrangeVelocityKmS = lState.velocityKmS;
        const lAhead = computeKeplerianState(
          lagrangePlanet,
          simDays + lagrangePhaseDays + Math.max(0.01, lagrangePlanet.orbitalPeriodDays) * 0.001,
          curSys.starMassSolar
        );

        const rScene = Math.hypot(lState.x, lState.y, lState.z);
        if (rScene > 0.2) {
          _vec3A.set(lState.x, lState.y, lState.z).normalize(); // u: radial star -> planet
          _vec3D.set(lAhead.x, lAhead.y, lAhead.z);
          _vec3B.copy(_vec3A).cross(_vec3D).normalize(); // orbital plane normal
          _vec3C.copy(_vec3B).cross(_vec3A).normalize(); // t: leading tangent along motion

          const starMassEarth = Math.max(1, curSys.starMassSolar * 332946);
          const mu = lagrangePlanet.massEarth / (starMassEarth + lagrangePlanet.massEarth);
          const hillOffset = computeVisualHillRadius(
            lagrangePlanet,
            curSys.starMassSolar,
            rScene,
            starVisR
          );
          lagrangeMuVis = computeVisualMassRatio(mu, hillOffset / rScene);
          lagrangeDepNorm = Math.max(0.018, (lagrangePlanet.visualRadius / rScene) * 1.45);

          const pL1 = lagrangeOverlay.points[0];
          const pL2 = lagrangeOverlay.points[1];
          const pL3 = lagrangeOverlay.points[2];
          const pL4 = lagrangeOverlay.points[3];
          const pL5 = lagrangeOverlay.points[4];

          // L1 (sunward saddle) & L2 (anti-stellar saddle)
          pL1.position
            .set(lState.x, lState.y, lState.z)
            .addScaledVector(_vec3A, -hillOffset * 0.96);
          pL2.position
            .set(lState.x, lState.y, lState.z)
            .addScaledVector(_vec3A, hillOffset * 1.04);

          // L3 (anti-orbital collinear saddle)
          const r3 = rScene * (1 - (7 / 12) * mu);
          pL3.position.copy(_vec3A).multiplyScalar(-r3);

          // L4 (+60 deg leading Trojan) & L5 (-60 deg trailing Trojan)
          const cos60 = 0.5;
          const sin60 = 0.8660254037844386;
          pL4.position
            .copy(_vec3A)
            .multiplyScalar(cos60 * rScene)
            .addScaledVector(_vec3C, sin60 * rScene);
          pL5.position
            .copy(_vec3A)
            .multiplyScalar(cos60 * rScene)
            .addScaledVector(_vec3C, -sin60 * rScene);

          for (let k = 0; k < lagrangeOverlay.points.length; k++) {
            const pt = lagrangeOverlay.points[k];
            const isHovered = hoveredLagrangePointId === pt.meta.id;
            const hoverBoost = isHovered ? 1.28 : 1.0;
            pt.group.position.copy(pt.position);
            pt.group.lookAt(camera.position);
            if (curShowLagrangePath) {
              const pulse = computeLagrangeMarkerPulse(
                elapsed,
                k,
                pt.meta.stable ? 'stable' : 'saddle',
                Boolean(prefersReducedMotion)
              );
              pt.core.scale.setScalar(pulse.coreScale * hoverBoost);
              pt.ring.scale.setScalar(pulse.reticleScale * hoverBoost);
              (pt.ring.material as THREE.MeshBasicMaterial).opacity = isHovered
                ? 1.0
                : pulse.reticleOpacity;
              const haloS = 3.2 * pulse.haloScale * (isHovered ? 1.38 : 1.0);
              pt.halo.scale.set(haloS, haloS, 1);
              (pt.halo.material as THREE.SpriteMaterial).opacity = isHovered
                ? 0.92
                : (pt.meta.stable ? 0.42 : 0.34) + pulse.haloOpacity * 0.72;
            } else {
              pt.core.scale.setScalar(hoverBoost);
              pt.ring.scale.setScalar(hoverBoost);
              (pt.ring.material as THREE.MeshBasicMaterial).opacity = isHovered ? 1.0 : 0.9;
              const haloS = 3.2 * (isHovered ? 1.35 : 1.0);
              pt.halo.scale.set(haloS, haloS, 1);
              (pt.halo.material as THREE.SpriteMaterial).opacity = isHovered
                ? 0.9
                : pt.meta.stable
                  ? 0.58
                  : 0.45;
            }
            if (pt.labelSprite) {
              pt.labelSprite.visible = curShowL4L5Labels;
              if (curShowL4L5Labels) {
                pt.labelSprite.position.copy(pt.position);
                const dCam = Math.max(2, camera.position.distanceTo(pt.position));
                const hWorld = dCam * 0.044;
                pt.labelSprite.scale.set(hWorld * (512 / 144), hWorld, 1);
              }
            }
          }

          // Update collinear axis (L3 -> Star -> L1 -> Planet -> L2)
          const colAttr = lagrangeOverlay.collinearLine.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          colAttr.setXYZ(0, pL3.position.x, pL3.position.y, pL3.position.z);
          colAttr.setXYZ(1, 0, 0, 0);
          colAttr.setXYZ(2, pL1.position.x, pL1.position.y, pL1.position.z);
          colAttr.setXYZ(3, lState.x, lState.y, lState.z);
          colAttr.setXYZ(4, pL2.position.x, pL2.position.y, pL2.position.z);
          colAttr.needsUpdate = true;

          // Update equilateral Trojan triangles (Star->L4, L4->Planet, Star->L5, L5->Planet)
          const triAttr = lagrangeOverlay.triangleSegments.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          triAttr.setXYZ(0, 0, 0, 0);
          triAttr.setXYZ(1, pL4.position.x, pL4.position.y, pL4.position.z);
          triAttr.setXYZ(2, pL4.position.x, pL4.position.y, pL4.position.z);
          triAttr.setXYZ(3, lState.x, lState.y, lState.z);
          triAttr.setXYZ(4, 0, 0, 0);
          triAttr.setXYZ(5, pL5.position.x, pL5.position.y, pL5.position.z);
          triAttr.setXYZ(6, pL5.position.x, pL5.position.y, pL5.position.z);
          triAttr.setXYZ(7, lState.x, lState.y, lState.z);
          triAttr.needsUpdate = true;
        }
      }

      // Update Sun–Earth L1–L5 Subtle Marker Icons Overlay (Solar System)
      let sunEarthLagrangeActive = false;
      let sunEarthPlanetData: CelestialBodyData | null = null;
      let sunEarthSepAU = 1.0;
      let sunEarthVelocityKmS: number | undefined = undefined;
      if (curShowSunEarthLagrange && curSys.id === 'solar') {
        let earthBuilt: BuiltPlanet | null = null;
        for (let i = 0; i < builtPlanets.length; i++) {
          if (builtPlanets[i].data.id === 'earth') {
            earthBuilt = builtPlanets[i];
            break;
          }
        }
        if (earthBuilt) {
          sunEarthPlanetData = earthBuilt.data;
          const earthPhaseDays = phaseOffsetDegToDays(
            earthBuilt.data.orbitalPeriodDays,
            orbitPhaseOffsetsRef.current['earth'] ?? 0
          );
          const earthEffectiveDays =
            curLightTravelDelay && liveTelemetry['earth']?.lightDelay
              ? liveTelemetry['earth'].lightDelay.retardedSimDays
              : simDays + earthPhaseDays;
          const earthCurState = computeKeplerianState(
            earthBuilt.data,
            earthEffectiveDays,
            curSys.starMassSolar
          );
          sunEarthSepAU = earthCurState.distanceAU;
          sunEarthVelocityKmS = earthCurState.velocityKmS;
          const earthAhead = computeKeplerianState(
            earthBuilt.data,
            earthEffectiveDays + 0.365,
            curSys.starMassSolar
          );
          const lunaOrbitR = earthBuilt.data.moons?.[0]?.orbitRadiusScene ?? 2.35;
          sunEarthLagrangeActive = sunEarthLagrangeOverlay.update(
            earthBuilt.root.position,
            earthAhead,
            earthBuilt.data.visualRadius,
            lunaOrbitR,
            camera.position,
            selectedSunEarthLPointRef.current,
            elapsed,
            curShowLagrangePath,
            Boolean(prefersReducedMotion),
            hoveredLagrangePointId,
            earthEffectiveDays
          );
          sunEarthLagrangeOverlay.root.visible = sunEarthLagrangeActive;
        } else {
          sunEarthLagrangeOverlay.root.visible = false;
        }
      } else {
        sunEarthLagrangeOverlay.root.visible = false;
      }

      // Update Lagrange Point Path Mission Trajectory & Stability Regions Overlay
      const lagrangePathPlanet = curShowLagrangePath
        ? pickLagrangePathTargetPlanet(curSys, curFocus)
        : null;
      let lagrangePathSepAU = lagrangePathPlanet?.semiMajorAxisAU ?? 1;
      let lagrangePathVelocityKmS: number | undefined = undefined;
      let lagrangePathMuVis = 0.014;
      let lagrangePathMuPhys = 3e-6;
      let lagrangePathRScene = 0;
      let lagrangePathDepNorm = 0.032;
      lagrangePathOverlay.root.visible = curShowLagrangePath && lagrangePathPlanet !== null;
      if (curShowLagrangePath && lagrangePathPlanet) {
        const lpPhaseDays = phaseOffsetDegToDays(
          lagrangePathPlanet.orbitalPeriodDays,
          orbitPhaseOffsetsRef.current[lagrangePathPlanet.id] ?? 0
        );
        const lpEffectiveDays =
          curLightTravelDelay && liveTelemetry[lagrangePathPlanet.id]?.lightDelay
            ? liveTelemetry[lagrangePathPlanet.id].lightDelay!.retardedSimDays
            : simDays + lpPhaseDays;
        const lpState = computeKeplerianState(
          lagrangePathPlanet,
          lpEffectiveDays,
          curSys.starMassSolar
        );
        lagrangePathSepAU = lpState.distanceAU;
        lagrangePathVelocityKmS = lpState.velocityKmS;
        const lpAhead = computeKeplerianState(
          lagrangePathPlanet,
          lpEffectiveDays + Math.max(0.01, lagrangePathPlanet.orbitalPeriodDays) * 0.001,
          curSys.starMassSolar
        );
        const rSceneLP = Math.hypot(lpState.x, lpState.y, lpState.z);
        if (rSceneLP > 0.25) {
          const starMassEarthLP = Math.max(1, curSys.starMassSolar * 332946.0487);
          const muPhysLP = lagrangePathPlanet.massEarth / (starMassEarthLP + lagrangePathPlanet.massEarth);
          lagrangePathMuPhys = muPhysLP;
          lagrangePathRScene = rSceneLP;
          const hillOffsetLP = computeVisualHillRadius(
            lagrangePathPlanet,
            curSys.starMassSolar,
            rSceneLP,
            starVisR
          );
          lagrangePathMuVis = computeVisualMassRatio(muPhysLP, hillOffsetLP / rSceneLP);
          lagrangePathDepNorm = Math.max(0.018, (lagrangePathPlanet.visualRadius / rSceneLP) * 1.45);
          const activeGhostTargetNow = selectedLagrangeTargetRef.current;
          const assistTelemetryNow =
            activeGhostTargetNow && gravityAssistEnabledRef.current
              ? computeGravityAssistTelemetry(curSys, lagrangePathPlanet, activeGhostTargetNow)
              : null;
          const departureBurnDvKmS = assistTelemetryNow
            ? assistTelemetryNow.assistedDepartureDeltaVKmS
            : activeGhostTargetNow
              ? computeGhostManeuverTelemetry(curSys, lagrangePathPlanet, activeGhostTargetNow)
                  .departureDeltaVKmS
              : undefined;

          // Collect live world-space positions for all candidate bodies (star, planets, moons)
          // to power the automated Ghost Path Collision Proximity buffer zone scanner
          let candCount = 0;
          const pushCandidate = (
            id: string,
            name: string,
            kind: 'star' | 'planet' | 'moon',
            colorHex: string,
            visualRadius: number,
            x: number,
            y: number,
            z: number,
            parentPlanetId?: string
          ) => {
            if (candCount < ghostProxCandidatesScratch.length) {
              const slot = ghostProxCandidatesScratch[candCount];
              slot.id = id;
              slot.name = name;
              slot.kind = kind;
              slot.parentPlanetId = parentPlanetId;
              slot.colorHex = colorHex;
              slot.visualRadius = visualRadius;
              slot.scenePos.x = x;
              slot.scenePos.y = y;
              slot.scenePos.z = z;
            } else {
              ghostProxCandidatesScratch.push({
                id,
                name,
                kind,
                parentPlanetId,
                colorHex,
                visualRadius,
                scenePos: { x, y, z },
              });
            }
            candCount += 1;
          };

          // Always collect live world positions while Lagrange Point Path is active so both
          // the Ghost Path Collision Proximity scanner and Lagrange Stability Threshold alerts
          // track moons and planets with zero GC allocations.
          pushCandidate(
            curSys.star.id,
            curSys.star.name,
            'star',
            curSys.star.swatchColor,
            starVisR,
            0,
            0,
            0
          );
          for (let pi = 0; pi < builtPlanets.length; pi++) {
            const bp = builtPlanets[pi];
            pushCandidate(
              bp.data.id,
              bp.data.name,
              'planet',
              bp.data.swatchColor,
              bp.data.visualRadius,
              bp.root.position.x,
              bp.root.position.y,
              bp.root.position.z
            );
            for (let mi = 0; mi < bp.moons.length; mi++) {
              const bm = bp.moons[mi];
              bm.mesh.getWorldPosition(_vec3A);
              pushCandidate(
                `${bp.data.id}:${bm.spec.id}`,
                bm.spec.name,
                'moon',
                bm.spec.color,
                bm.spec.radiusScene,
                _vec3A.x,
                _vec3A.y,
                _vec3A.z,
                bp.data.id
              );
            }
          }
          ghostProxCandidatesScratch.length = candCount;

          lagrangePathOverlay.update({
            configKey: `${curSys.id}:${lagrangePathPlanet.id}`,
            muPhys: muPhysLP,
            visualHillRatio: hillOffsetLP / rSceneLP,
            planetPos: lpState,
            planetAheadPos: lpAhead,
            filterMode: lagrangePathFilterRef.current,
            elapsedSec: elapsed,
            reducedMotion: Boolean(prefersReducedMotion),
            selectedTargetId: activeGhostTargetNow,
            hoveredMarkerId: hoveredLagrangePointId,
            hoveredGhostPath: hoveredGhostPathRef.current !== null,
            planetVisualRadiusNorm: lagrangePathPlanet.visualRadius / rSceneLP,
            departureDeltaVKmS: departureBurnDvKmS,
            gravityAssistEnabled: Boolean(assistTelemetryNow),
            gravityAssistTelemetry: assistTelemetryNow,
            proximityCandidates: activeGhostTargetNow ? ghostProxCandidatesScratch : [],
            excludeBodyId: lagrangePathPlanet.id,
            separationAU: lagrangePathSepAU,
            activeThresholdPenetrations: lagrangeActivePenetrationsScratch,
            crossingGlowIntensity: propsRef.current.displaySettings.lagrangeCrossingGlowIntensity,
            dt,
          });

          // Live 60fps Lagrange potential threshold scan for 3D pulsing entrance/exit indicators
          // covering ghost spacecraft, planets, moons, and custom asteroids/comets (zero GC).
          let entCount = 0;
          const pushThresholdEntity = (
            id: string,
            name: string,
            kind: 'spacecraft' | 'moon' | 'planet' | 'asteroid' | 'comet',
            colorHex: string,
            visualRadius: number,
            x: number,
            y: number,
            z: number,
            parentPlanetId?: string,
            targetPointId?: LagrangeTargetId | null,
            progress01?: number
          ) => {
            if (entCount < lagrangeThresholdEntitiesScratch.length) {
              const slot = lagrangeThresholdEntitiesScratch[entCount];
              slot.id = id;
              slot.name = name;
              slot.kind = kind;
              slot.colorHex = colorHex;
              slot.visualRadius = visualRadius;
              slot.parentPlanetId = parentPlanetId;
              slot.targetPointId = targetPointId;
              slot.progress01 = progress01;
              slot.scenePos.x = x;
              slot.scenePos.y = y;
              slot.scenePos.z = z;
            } else {
              lagrangeThresholdEntitiesScratch.push({
                id,
                name,
                kind,
                colorHex,
                visualRadius,
                parentPlanetId,
                targetPointId,
                progress01,
                scenePos: { x, y, z },
              });
            }
            entCount += 1;
          };

          if (
            lagrangePathOverlay.ghostSnapshot.active &&
            lagrangePathOverlay.ghostSnapshot.targetId
          ) {
            const cp = lagrangePathOverlay.ghostSnapshot.craftWorldPos;
            pushThresholdEntity(
              'ghost-spacecraft',
              'Ghost Spacecraft',
              'spacecraft',
              '#38bdf8',
              Math.max(0.08, lagrangePathRScene * 0.01),
              cp.x,
              cp.y,
              cp.z,
              undefined,
              lagrangePathOverlay.ghostSnapshot.targetId,
              lagrangePathOverlay.ghostSnapshot.progress01
            );
          }

          for (let ci = 0; ci < ghostProxCandidatesScratch.length; ci++) {
            const cand = ghostProxCandidatesScratch[ci];
            if (cand.kind === 'star' || cand.id === lagrangePathPlanet.id) continue;
            pushThresholdEntity(
              cand.id,
              cand.name,
              cand.kind,
              cand.colorHex,
              cand.visualRadius,
              cand.scenePos.x,
              cand.scenePos.y,
              cand.scenePos.z,
              cand.parentPlanetId
            );
          }

          if (customSmallBodiesOverlay && customSmallBodiesOverlay.root.visible) {
            const curCustomBodies = propsRef.current.customSmallBodies ?? [];
            for (let cbi = 0; cbi < curCustomBodies.length; cbi++) {
              const cb = curCustomBodies[cbi];
              if (cb.systemId !== curSys.id) continue;
              if (!customSmallBodiesOverlay.getBodyPosition(cb.id, _vec3A)) continue;
              pushThresholdEntity(
                cb.id,
                cb.name,
                cb.bodyType,
                cb.colorHex,
                cb.bodyType === 'comet' ? 0.24 : 0.18,
                _vec3A.x,
                _vec3A.y,
                _vec3A.z
              );
            }
          }
          lagrangeThresholdEntitiesScratch.length = entCount;

          latestLagrangeThresholdEntries = evaluateLagrangeThresholdEntries({
            systemId: curSys.id,
            primaryName: curSys.star.name,
            secondaryBodyId: lagrangePathPlanet.id,
            secondaryName: lagrangePathPlanet.name,
            muPhys: lagrangePathMuPhys,
            muVis: lagrangePathMuVis,
            rScene: lagrangePathRScene,
            separationAU: lagrangePathSepAU,
            markers: lagrangePathOverlay.markerSnapshots,
            entities: lagrangeThresholdEntitiesScratch,
          });

          lagrangeActivePenetrationsScratch.L1 = 0;
          lagrangeActivePenetrationsScratch.L2 = 0;
          lagrangeActivePenetrationsScratch.L3 = 0;
          lagrangeActivePenetrationsScratch.L4 = 0;
          lagrangeActivePenetrationsScratch.L5 = 0;
          for (let ti = 0; ti < latestLagrangeThresholdEntries.length; ti++) {
            const entry = latestLagrangeThresholdEntries[ti];
            const prevPen = lagrangeActivePenetrationsScratch[entry.pointId] ?? 0;
            if (entry.penetration01 > prevPen) {
              lagrangeActivePenetrationsScratch[entry.pointId] = entry.penetration01;
            }
          }

          const curLagrangeGlowIntensity =
            propsRef.current.displaySettings.lagrangeCrossingGlowIntensity;
          lagrangeThresholdCrossingOverlay.update({
            entries: latestLagrangeThresholdEntries,
            rScene: lagrangePathRScene,
            separationAU: lagrangePathSepAU,
            elapsedSec: elapsed,
            dt,
            reducedMotion: Boolean(prefersReducedMotion),
            glowIntensity: curLagrangeGlowIntensity,
          });
        } else {
          lagrangePathOverlay.root.visible = false;
          latestLagrangeThresholdEntries = [];
          lagrangeActivePenetrationsScratch.L1 = 0;
          lagrangeActivePenetrationsScratch.L2 = 0;
          lagrangeActivePenetrationsScratch.L3 = 0;
          lagrangeActivePenetrationsScratch.L4 = 0;
          lagrangeActivePenetrationsScratch.L5 = 0;
          lagrangeThresholdCrossingOverlay.update({
            entries: latestLagrangeThresholdEntries,
            rScene: 1,
            separationAU: 1,
            elapsedSec: elapsed,
            dt,
            reducedMotion: Boolean(prefersReducedMotion),
            glowIntensity: propsRef.current.displaySettings.lagrangeCrossingGlowIntensity,
          });
        }
      } else {
        latestLagrangeThresholdEntries = [];
        lagrangeActivePenetrationsScratch.L1 = 0;
        lagrangeActivePenetrationsScratch.L2 = 0;
        lagrangeActivePenetrationsScratch.L3 = 0;
        lagrangeActivePenetrationsScratch.L4 = 0;
        lagrangeActivePenetrationsScratch.L5 = 0;
        lagrangeThresholdCrossingOverlay.update({
          entries: latestLagrangeThresholdEntries,
          rScene: 1,
          separationAU: 1,
          elapsedSec: elapsed,
          dt,
          reducedMotion: Boolean(prefersReducedMotion),
          glowIntensity: propsRef.current.displaySettings.lagrangeCrossingGlowIntensity,
        });
      }

      // Update standalone 3D Halo Orbits visualization layer for any selected star system & planet
      const haloOverrideId = haloPlanetOverrideIdRef.current;
      const haloOverridePlanet = haloOverrideId
        ? curSys.planets.find((p) => p.id === haloOverrideId)
        : undefined;
      const haloTargetPlanet = curShowHaloOrbits
        ? haloOverridePlanet ?? pickLagrangePathTargetPlanet(curSys, curFocus)
        : null;
      haloOrbitsOverlay.root.visible = curShowHaloOrbits && haloTargetPlanet !== null;
      if (curShowHaloOrbits && haloTargetPlanet) {
        const hpPhaseDays = phaseOffsetDegToDays(
          haloTargetPlanet.orbitalPeriodDays,
          orbitPhaseOffsetsRef.current[haloTargetPlanet.id] ?? 0
        );
        const hpEffectiveDays =
          curLightTravelDelay && liveTelemetry[haloTargetPlanet.id]?.lightDelay
            ? liveTelemetry[haloTargetPlanet.id].lightDelay!.retardedSimDays
            : simDays + hpPhaseDays;
        const hpState = computeKeplerianState(
          haloTargetPlanet,
          hpEffectiveDays,
          curSys.starMassSolar
        );
        const hpAhead = computeKeplerianState(
          haloTargetPlanet,
          hpEffectiveDays + Math.max(0.01, haloTargetPlanet.orbitalPeriodDays) * 0.001,
          curSys.starMassSolar
        );
        const rSceneHP = Math.hypot(hpState.x, hpState.y, hpState.z);
        if (rSceneHP > 0.25) {
          const starMassEarthHP = Math.max(1, curSys.starMassSolar * 332946.0487);
          const muPhysHP = haloTargetPlanet.massEarth / (starMassEarthHP + haloTargetPlanet.massEarth);
          const hillOffsetHP = computeVisualHillRadius(
            haloTargetPlanet,
            curSys.starMassSolar,
            rSceneHP,
            starVisR
          );
          haloOrbitsOverlay.update({
            configKey: `${curSys.id}:${haloTargetPlanet.id}`,
            muPhys: muPhysHP,
            visualHillRatio: hillOffsetHP / rSceneHP,
            planetPos: hpState,
            planetAheadPos: hpAhead,
            pointFilter: haloPointFilterRef.current,
            familyBranch: haloFamilyBranchRef.current,
            elapsedSec: elapsed,
            reducedMotion: Boolean(prefersReducedMotion),
          });
        } else {
          haloOrbitsOverlay.root.visible = false;
        }
      }

      // Update Focused Planet Hill Sphere Boundary, Stability Heatmap & Interactive Hover Measurement Overlay
      const heatmapActive = curShowHillSphere && curShowStabilityHeatmap;
      let activeHillRadiusScene = 0;
      let activeHillRadiusAU = 0;
      let activeHillStabilityPct = 0;
      if (curShowHillSphere && focusedPlanet) {
        const fpPos = focusedPlanet.root.position;
        const rScene = Math.hypot(fpPos.x, fpPos.y, fpPos.z);
        if (rScene > 0.2) {
          activeHillRadiusScene = computeVisualHillRadius(
            focusedPlanet.data,
            curSys.starMassSolar,
            rScene,
            starVisR
          );
          const fpTele = liveTelemetry[focusedPlanet.data.id];
          const distAU = fpTele ? fpTele.distanceAU : focusedPlanet.data.semiMajorAxisAU;
          const focusedHillMetrics = computePlanetHillMetrics(curSys, focusedPlanet.data, distAU);
          activeHillRadiusAU = focusedHillMetrics.hillRadiusAU;
          activeHillStabilityPct = focusedHillMetrics.stabilityIntegrityPct;

          hillSphereOverlay.root.visible = true;
          hillSphereOverlay.root.position.copy(fpPos);
          hillSphereOverlay.root.scale.setScalar(activeHillRadiusScene);
          hillSphereOverlay.updateRatios(
            focusedHillMetrics.soiToHillRatio,
            focusedHillMetrics.rocheToHillRatio,
            0,
            0,
            0
          );
          const invR = 1 / rScene;
          hillSphereOverlay.updateHeatmap({
            enabled: heatmapActive,
            timeSec: elapsed,
            bodyRadiusNorm: focusedPlanet.data.visualRadius / Math.max(0.1, activeHillRadiusScene),
            rocheLimitToHillRatio: focusedHillMetrics.rocheLimitToHillRatio,
            rocheToHillRatio: focusedHillMetrics.rocheToHillRatio,
            soiToHillRatio: focusedHillMetrics.soiToHillRatio,
            stabilityIntegrityPct: focusedHillMetrics.stabilityIntegrityPct,
            starDirX: -fpPos.x * invR,
            starDirY: -fpPos.y * invR,
            starDirZ: -fpPos.z * invR,
            reducedMotion: Boolean(prefersReducedMotion),
          });
        } else {
          hillSphereOverlay.root.visible = false;
        }
      } else {
        hillSphereOverlay.root.visible = false;
      }

      const hoverState = curShowHillSphere ? hoverCursorStateRef.current : null;
      let hoveredMetrics: HillMeasurementMetrics | null = null;
      let hoveredPlanetIdForOverviewSkip: string | null = null;
      if (hoverState) {
        if (hoverState.moonId) {
          const hBp = builtPlanets.find((bp) => bp.data.id === hoverState.bodyId);
          const hBm = hBp?.moons.find((m) => m.spec.id === hoverState.moonId);
          if (hBp && hBm) {
            hBp.root.updateMatrixWorld(true);
            hBm.mesh.getWorldPosition(_vec3B);
            hoveredMetrics = computeMoonHillMetrics(hBp.data, hBm.spec);
            const moonVisScale = Math.max(
              hBm.spec.radiusScene * 2.3,
              hBm.spec.orbitRadiusScene * 0.24
            );
            hoverHillSphereOverlay.root.visible = true;
            hoverHillSphereOverlay.root.position.copy(_vec3B);
            hoverHillSphereOverlay.root.scale.setScalar(moonVisScale);
            hoverHillSphereOverlay.updateRatios(
              hoveredMetrics.soiToHillRatio,
              hoveredMetrics.rocheToHillRatio,
              hBp.root.position.x,
              hBp.root.position.y,
              hBp.root.position.z
            );
            _vec3C.copy(hBp.root.position).sub(_vec3B);
            const pLen = Math.max(1e-4, _vec3C.length());
            hoverHillSphereOverlay.updateHeatmap({
              enabled: heatmapActive,
              timeSec: elapsed,
              bodyRadiusNorm: hBm.spec.radiusScene / Math.max(0.05, moonVisScale),
              rocheLimitToHillRatio: hoveredMetrics.rocheLimitToHillRatio,
              rocheToHillRatio: hoveredMetrics.rocheToHillRatio,
              soiToHillRatio: hoveredMetrics.soiToHillRatio,
              stabilityIntegrityPct: hoveredMetrics.stabilityIntegrityPct,
              starDirX: _vec3C.x / pLen,
              starDirY: _vec3C.y / pLen,
              starDirZ: _vec3C.z / pLen,
              reducedMotion: Boolean(prefersReducedMotion),
            });
          } else {
            hoverHillSphereOverlay.root.visible = false;
          }
        } else if (builtStar && hoverState.bodyId === builtStar.data.id) {
          hoveredMetrics = computeStarHillMetrics(curSys);
          let domBp = builtPlanets[0];
          let domScore = -1;
          for (let i = 0; i < builtPlanets.length; i++) {
            const p = builtPlanets[i];
            const sc = p.data.massEarth / Math.max(0.01, p.data.semiMajorAxisAU);
            if (sc > domScore) {
              domScore = sc;
              domBp = p;
            }
          }
          const refPos = domBp ? domBp.root.position : _vec3B.set(5, 0, 0);
          const starOverlayScale = Math.max(
            starVisR * 2.1,
            (curSys.planets[0]?.orbitRadiusScene ?? 4) * 0.52
          );
          hoverHillSphereOverlay.root.visible = true;
          hoverHillSphereOverlay.root.position.set(0, 0, 0);
          hoverHillSphereOverlay.root.scale.setScalar(starOverlayScale);
          hoverHillSphereOverlay.updateRatios(
            hoveredMetrics.soiToHillRatio,
            hoveredMetrics.rocheToHillRatio,
            refPos.x,
            refPos.y,
            refPos.z
          );
          const refLen = Math.max(1e-4, refPos.length());
          hoverHillSphereOverlay.updateHeatmap({
            enabled: heatmapActive,
            timeSec: elapsed,
            bodyRadiusNorm: starVisR / Math.max(0.1, starOverlayScale),
            rocheLimitToHillRatio: hoveredMetrics.rocheLimitToHillRatio,
            rocheToHillRatio: hoveredMetrics.rocheToHillRatio,
            soiToHillRatio: hoveredMetrics.soiToHillRatio,
            stabilityIntegrityPct: hoveredMetrics.stabilityIntegrityPct,
            starDirX: refPos.x / refLen,
            starDirY: refPos.y / refLen,
            starDirZ: refPos.z / refLen,
            reducedMotion: Boolean(prefersReducedMotion),
          });
        } else {
          const hBp = builtPlanets.find((bp) => bp.data.id === hoverState.bodyId);
          if (hBp) {
            hoveredPlanetIdForOverviewSkip = hBp.data.id;
            const hpPos = hBp.root.position;
            const hrScene = Math.hypot(hpPos.x, hpPos.y, hpPos.z);
            const hpTele = liveTelemetry[hBp.data.id];
            const hDistAU = hpTele ? hpTele.distanceAU : hBp.data.semiMajorAxisAU;
            hoveredMetrics = computePlanetHillMetrics(curSys, hBp.data, hDistAU);
            const hoverVisR =
              hrScene > 0.2
                ? computeVisualHillRadius(hBp.data, curSys.starMassSolar, hrScene, starVisR)
                : hBp.data.visualRadius * 2.2;
            if (focusedPlanet === hBp) {
              hillSphereOverlay.root.visible = false;
            }
            hoverHillSphereOverlay.root.visible = true;
            hoverHillSphereOverlay.root.position.copy(hpPos);
            hoverHillSphereOverlay.root.scale.setScalar(hoverVisR);
            hoverHillSphereOverlay.updateRatios(
              hoveredMetrics.soiToHillRatio,
              hoveredMetrics.rocheToHillRatio,
              0,
              0,
              0
            );
            const invHr = hrScene > 1e-4 ? 1 / hrScene : 0;
            hoverHillSphereOverlay.updateHeatmap({
              enabled: heatmapActive,
              timeSec: elapsed,
              bodyRadiusNorm: hBp.data.visualRadius / Math.max(0.1, hoverVisR),
              rocheLimitToHillRatio: hoveredMetrics.rocheLimitToHillRatio,
              rocheToHillRatio: hoveredMetrics.rocheToHillRatio,
              soiToHillRatio: hoveredMetrics.soiToHillRatio,
              stabilityIntegrityPct: hoveredMetrics.stabilityIntegrityPct,
              starDirX: invHr > 0 ? -hpPos.x * invHr : 0,
              starDirY: invHr > 0 ? -hpPos.y * invHr : 0,
              starDirZ: invHr > 0 ? -hpPos.z * invHr : 1,
              reducedMotion: Boolean(prefersReducedMotion),
            });
          } else {
            hoverHillSphereOverlay.root.visible = false;
          }
        }
      } else {
        hoverHillSphereOverlay.root.visible = false;
      }

      // Overview Stability Heatmap discs across all planets (lazily built on first enable)
      if (heatmapActive && !focusedPlanet && overviewStabilityDiscs.length === 0 && builtPlanets.length > 0) {
        overviewStabilityDiscs = builtPlanets.map(() => {
          const disc = buildHillStabilityHeatmapDisc();
          systemRoot.add(disc.mesh);
          return disc;
        });
      }
      for (let i = 0; i < overviewStabilityDiscs.length; i++) {
        const disc = overviewStabilityDiscs[i];
        const bp = builtPlanets[i];
        const showOverviewDisc =
          heatmapActive &&
          !focusedPlanet &&
          Boolean(bp) &&
          bp.data.id !== hoveredPlanetIdForOverviewSkip;
        if (!showOverviewDisc) {
          disc.mesh.visible = false;
          continue;
        }
        const pPos = bp.root.position;
        const rScene = Math.hypot(pPos.x, pPos.y, pPos.z);
        if (rScene <= 0.2) {
          disc.mesh.visible = false;
          continue;
        }
        const hillR = computeVisualHillRadius(bp.data, curSys.starMassSolar, rScene, starVisR);
        const pTele = liveTelemetry[bp.data.id];
        const distAU = pTele ? pTele.distanceAU : bp.data.semiMajorAxisAU;
        const pMetrics = computePlanetHillMetrics(curSys, bp.data, distAU);
        const invR = 1 / rScene;
        disc.mesh.position.copy(pPos);
        disc.mesh.scale.setScalar(hillR);
        disc.update({
          enabled: true,
          timeSec: elapsed,
          bodyRadiusNorm: bp.data.visualRadius / Math.max(0.1, hillR),
          rocheLimitToHillRatio: pMetrics.rocheLimitToHillRatio,
          rocheToHillRatio: pMetrics.rocheToHillRatio,
          soiToHillRatio: pMetrics.soiToHillRatio,
          stabilityIntegrityPct: pMetrics.stabilityIntegrityPct,
          starDirX: -pPos.x * invR,
          starDirY: -pPos.y * invR,
          starDirZ: -pPos.z * invR,
          reducedMotion: Boolean(prefersReducedMotion),
          intensity: 0.82,
        });
      }

      // Lazily construct and anchor Zodiac Constellations celestial sphere on active viewer position
      const activeViewCamera: THREE.Camera = isXrPresenting ? renderer.xr.getCamera() : camera;
      activeViewCamera.updateMatrixWorld();
      activeViewCamera.getWorldPosition(_xrCamWorldPos);

      const isArPassthrough = isXrPresenting && activeXrMode === 'ar';
      const isVrPresentingNow = isXrPresenting && activeXrMode === 'vr';
      const useRealSkyPhoto = propsRef.current.displaySettings.skyBackgroundMode !== 'simple-stars';
      const useVrOpenSpaceRealSky =
        !isArPassthrough && isVrPresentingNow && curVrEnvironment === 'deep-space' && useRealSkyPhoto;

      realSkySphere.update(
        dt,
        useRealSkyPhoto && !useVrOpenSpaceRealSky,
        smoothedGalaxyOpacity,
        _xrCamWorldPos,
        glowParams.starfieldBrightness,
        isArPassthrough
      );

      const showVrEnvNow =
        !isArPassthrough &&
        (shouldRenderVrEnvironmentDome(
          curVrEnvironment,
          isVrPresentingNow,
          curVrEnvironmentDesktopPreview
        ) ||
          useVrOpenSpaceRealSky);
      vrEnvironmentDome.update(
        dt,
        curVrEnvironment,
        showVrEnvNow,
        _xrCamWorldPos,
        useVrOpenSpaceRealSky
      );
      const vrEnvOpacity = vrEnvironmentDome.getCurrentOpacity();
      // Gently blend procedural starfield down once the real ESO Milky Way photo fades in
      const realSkyCoverage = Math.max(
        realSkySphere.getCurrentOpacity(),
        useVrOpenSpaceRealSky ? vrEnvOpacity : 0
      );
      const rawStarsMode: StarsDisplayMode =
        propsRef.current.displaySettings.starsMode ?? 'bright';
      const effectiveStarsMode: StarsDisplayMode =
        isXrSmoothMode && rawStarsMode === 'all' ? 'bright' : rawStarsMode;
      syncHygStarsMode(effectiveStarsMode);

      const hygLoaded = hygStarSky.isLoaded();
      const hygGalaxyFade = Math.max(0, 1 - smoothedGalaxyOpacity * 1.4);
      const hygVisibleNow =
        !isArPassthrough &&
        effectiveStarsMode !== 'off' &&
        hygLoaded &&
        hygGalaxyFade > 0.02;
      const hygBrightness =
        glowParams.starfieldBrightness *
        (1 - realSkyCoverage * 0.28) *
        hygGalaxyFade;
      hygStarSky.update(
        _xrCamWorldPos,
        hygBrightness,
        renderer.getPixelRatio(),
        hygVisibleNow,
        isXrPresenting
      );

      // Keep procedural buildStarfield as instant fallback while HYG loads or if offline,
      // and hide it once HYG real stars are active (or when Stars is set to Off).
      starfield.visible =
        !isArPassthrough &&
        effectiveStarsMode !== 'off' &&
        (!hygLoaded || smoothedGalaxyOpacity > 0.5);
      starfieldMat.color.setScalar(
        glowParams.starfieldBrightness * (1 - realSkyCoverage * 0.72)
      );
      if (!isArPassthrough && scene.fog instanceof THREE.FogExp2) {
        if (vrEnvOpacity > 0.01 && curVrEnvironment !== 'deep-space') {
          _vrEnvFogColor.set(getVrEnvironmentPreset(curVrEnvironment).fogColorHex);
          scene.fog.color.copy(_defaultSpaceFogColor).lerp(_vrEnvFogColor, vrEnvOpacity);
        } else {
          scene.fog.color.copy(_defaultSpaceFogColor);
        }
      }

      if (constellationsVis && !zodiacOverlay) {
        zodiacOverlay = buildZodiacConstellationsOverlay();
        scene.add(zodiacOverlay.root);
      }
      if (zodiacOverlay) {
        zodiacOverlay.root.visible = constellationsVis;
        if (constellationsVis) {
          zodiacOverlay.root.position.copy(_xrCamWorldPos);
        }
      }

      if (celestialSphereVis && !celestialSphereOverlay) {
        celestialSphereOverlay = buildCelestialSphereGridOverlay();
        scene.add(celestialSphereOverlay.root);
      }
      if (celestialSphereOverlay) {
        celestialSphereOverlay.root.visible = celestialSphereVis;
        if (celestialSphereVis) {
          celestialSphereOverlay.root.position.copy(_xrCamWorldPos);
        }
      }

      // Lazily construct & smoothly fade Star Cluster View navigational background layer
      if (curStarClusterView && !starClusterLayer) {
        starClusterLayer = buildStarClusterLayer(curSys.id);
        scene.add(starClusterLayer.root);
      }
      smoothedClusterOpacity = THREE.MathUtils.damp(
        smoothedClusterOpacity,
        curStarClusterView && !curGalaxyView ? 1 : 0,
        7.5,
        Math.max(0.001, dt)
      );
      if (curGalaxyView && !galacticLayer) {
        galacticLayer = buildGalacticLayer();
        scene.add(galacticLayer.root);
      }
      smoothedGalaxyOpacity = THREE.MathUtils.damp(
        smoothedGalaxyOpacity,
        curGalaxyView ? 1 : 0,
        6.5,
        Math.max(0.001, dt)
      );
      if (!activeIsoSample) {
        if (smoothedGalaxyOpacity > 0.004) {
          const orreryScale = Math.max(0.001, 1 - smoothedGalaxyOpacity);
          systemRoot.scale.setScalar(orreryScale);
          systemRoot.visible = smoothedGalaxyOpacity < 0.88;
        } else {
          if (!systemRoot.visible) systemRoot.visible = true;
          if (systemRoot.scale.x !== 1) systemRoot.scale.setScalar(1);
        }
      } else if (!systemRoot.visible) {
        systemRoot.visible = true;
      }
      if (!activeIsoSample) {
        controls.maxDistance = curGalaxyView
          ? curEnteredGalaxyId
            ? 280
            : GALAXY_ZOOM_BOUNDS[curGalaxyScaleMode].maxDist
          : curStarClusterView
            ? 420
            : 320;
      }
      if (galacticLayer) {
        const hoveredGalTarget = hoveredGalacticTargetRef.current;
        galacticLayer.update({
          elapsed,
          dt,
          camera,
          scaleMode: curGalaxyScaleMode,
          opacity: smoothedGalaxyOpacity,
          selectedGalaxyId: curSelectedGalaxyId,
          enteredGalaxyId: curEnteredGalaxyId,
          selectedInteriorObjectId: curSelectedInteriorObjectId,
          hoveredInteriorObjectId:
            hoveredGalTarget?.kind === 'galaxy-interior-object' ? hoveredGalTarget.id : null,
          selectedLandmarkId: curSelectedLandmarkId,
          selectedStructureId: curSelectedMwStructureId,
          hoveredStructureId:
            hoveredGalTarget?.kind === 'mw-structure' ? hoveredGalTarget.id : null,
          selectedBlackHoleId: curSelectedBlackHoleId,
          selectedCosmicWebId: curSelectedCosmicWebId,
          hoveredGalaxyId: hoveredGalTarget?.kind === 'galaxy' ? hoveredGalTarget.id : null,
          hoveredLandmarkId: hoveredGalTarget?.kind === 'landmark' ? hoveredGalTarget.id : null,
          hoveredBlackHoleId: hoveredGalTarget?.kind === 'black-hole' ? hoveredGalTarget.id : null,
          hoveredCosmicWebId: hoveredGalTarget?.kind === 'cosmic-web' ? hoveredGalTarget.id : null,
          visibleGalaxyIds: curGalaxyVisibleIds,
          visibleCosmicWebIds: curCosmicWebVisibleIds,
          showDistanceRings: curGalaxyLayerOptions.showDistanceRings,
          showDropStems: curGalaxyLayerOptions.showDropStems,
          showGroupFilaments: curGalaxyLayerOptions.showGroupFilaments,
          showArmLabels: curGalaxyLayerOptions.showArmLabels,
          showBlackHoles: curGalaxyLayerOptions.showBlackHoles,
          showGalacticStructures: curGalaxyLayerOptions.showGalacticStructures,
          showCosmicFlows: curGalaxyLayerOptions.showCosmicFlows,
          showCosmicVoids: curGalaxyLayerOptions.showCosmicVoids,
          rotateGalaxies: curGalaxyLayerOptions.rotateGalaxies,
          rotationSpeed: curGalaxyLayerOptions.rotationSpeed,
          turntableOrbit: curGalaxyLayerOptions.turntableOrbit,
          starGlowIntensity: glowParams.clusterGlowGain,
        });
      }
      if (curGalaxyView && elapsed - lastGalaxyDistReportTime >= 0.1) {
        const liveDist = Math.round(camera.position.distanceTo(controls.target));
        if (Math.abs(liveDist - lastReportedGalaxyDist) >= 2) {
          lastReportedGalaxyDist = liveDist;
          lastGalaxyDistReportTime = elapsed;
          propsRef.current.onGalaxyCameraDistanceChange?.(liveDist);
        }
      }
      // Smooth free screen positioning in Galaxy View via camera view offset (auto-cleared outside Galaxy View or in XR)
      if (!renderer.xr.isPresenting) {
        const targetScreenX = curGalaxyView ? propsRef.current.galaxyScreenPos.x : 0;
        const targetScreenY = curGalaxyView ? propsRef.current.galaxyScreenPos.y : 0;
        if (!galaxyScreenDrag.active) {
          smoothedGalScreenX = THREE.MathUtils.damp(
            smoothedGalScreenX,
            targetScreenX,
            11,
            Math.max(0.001, dt)
          );
          smoothedGalScreenY = THREE.MathUtils.damp(
            smoothedGalScreenY,
            targetScreenY,
            11,
            Math.max(0.001, dt)
          );
        }
        if (Math.abs(smoothedGalScreenX) > 1e-4 || Math.abs(smoothedGalScreenY) > 1e-4) {
          const vw = Math.max(1, container?.clientWidth ?? 1);
          const vh = Math.max(1, container?.clientHeight ?? 1);
          camera.setViewOffset(
            vw,
            vh,
            -smoothedGalScreenX * vw * 0.44,
            -smoothedGalScreenY * vh * 0.44,
            vw,
            vh
          );
          hasGalaxyViewOffset = true;
        } else if (hasGalaxyViewOffset) {
          camera.clearViewOffset();
          hasGalaxyViewOffset = false;
        }
      } else if (hasGalaxyViewOffset) {
        camera.clearViewOffset();
        hasGalaxyViewOffset = false;
      }
      if (starClusterLayer) {
        starClusterLayer.setOriginSystem(curSys.id);
        starClusterLayer.update({
          elapsed,
          camera,
          selectedStarId: curSelectedClusterStarId,
          visibleStarIds: curClusterVisibleIds,
          showNetworkLines: curClusterOptions.showNetworkLines,
          showDropStems: curClusterOptions.showDropStems,
          showDistanceRings: curClusterOptions.showDistanceRings,
          opacity: smoothedClusterOpacity,
          starGlowIntensity: glowParams.clusterGlowGain,
        });
      }

      // Update Camera-Angle & Scale Responsive Sun Lens Flare
      const cw = container?.clientWidth ?? window.innerWidth;
      const ch = Math.max(1, container?.clientHeight ?? window.innerHeight);
      _projVec.set(0, 0, 0).project(activeViewCamera);
      const sunInFront = _projVec.z >= -1 && _projVec.z <= 1;
      _vec3A.set(0, 0, 0).sub(_xrCamWorldPos);
      const camDistToSun = _vec3A.length();

      let alignment = 0;
      let angleRoll = 0;
      let occlusionFactor = 1.0;

      if (camDistToSun > 0.001 && sunInFront) {
        _vec3A.divideScalar(camDistToSun);
        activeViewCamera.getWorldDirection(_vec3B);
        alignment = THREE.MathUtils.clamp(_vec3B.dot(_vec3A), 0, 1);
        angleRoll = Math.atan2(_xrCamWorldPos.x, _xrCamWorldPos.z) * 0.65 + _vec3A.y * 0.85;

        // Analytic ray-sphere solar eclipse occlusion by planets between camera and Sun
        for (let i = 0; i < builtPlanets.length; i++) {
          const bp = builtPlanets[i];
          _vec3C.copy(bp.root.position).sub(_xrCamWorldPos);
          const projT = _vec3C.dot(_vec3A);
          if (projT > 0.05 && projT < camDistToSun - starVisR * 0.4) {
            const perpDist = Math.sqrt(Math.max(0, _vec3C.lengthSq() - projT * projT));
            const planetR = bp.data.visualRadius;
            const starProjR = starVisR * (projT / camDistToSun) * 0.38;
            const occ = THREE.MathUtils.smoothstep(
              perpDist,
              Math.max(0.01, planetR * 0.88),
              planetR + starProjR + 0.12
            );
            occlusionFactor = Math.min(occlusionFactor, occ);
          }
        }
      }

      const starFocusDim = curFocus && builtStar && curFocus === builtStar.data.id ? 0.48 : 1.0;
      const hostAngularRadius =
        camDistToSun > 0.001 ? Math.atan2(starVisR, Math.max(0.5, camDistToSun)) : 0.05;
      const hostFlareResp = computeCameraAngleFlareResponse(
        {
          alignment,
          ndcX: _projVec.x,
          ndcY: _projVec.y,
          inFront: sunInFront,
          angularRadiusRad: hostAngularRadius,
          elevationAbs: Math.abs(_vec3A.y),
          occlusionFactor,
          opticalProfile: activeHostStarOptics,
          starGlowIntensity: curStarGlowIntensity,
          sunIntensity: curSunIntensity,
          stressIntensity: smoothedStressIntensity,
          starFocusDim,
          enabled: curBloomLensFlares,
        },
        _flareResponseScratch
      );

      // Smoothly modulate post-processing UnrealBloomPass based on luminosity class & camera angle
      const safeDt = Math.max(0.001, dt);
      smoothedBloomStrength = THREE.MathUtils.damp(
        smoothedBloomStrength,
        hostFlareResp.bloomStrength,
        9.5,
        safeDt
      );
      smoothedBloomRadius = THREE.MathUtils.damp(
        smoothedBloomRadius,
        hostFlareResp.bloomRadius,
        8.5,
        safeDt
      );
      smoothedBloomThreshold = THREE.MathUtils.damp(
        smoothedBloomThreshold,
        hostFlareResp.bloomThreshold,
        8.5,
        safeDt
      );
      if (bloomPass) {
        const galBloomBlend = THREE.MathUtils.clamp(smoothedGalaxyOpacity, 0, 1);
        bloomPass.enabled = curBloomLensFlares || (smoothedStressIntensity > 0.01 && galBloomBlend < 0.05);
        bloomPass.strength = THREE.MathUtils.lerp(
          smoothedBloomStrength,
          Math.min(smoothedBloomStrength, 0.16),
          galBloomBlend
        );
        bloomPass.radius = THREE.MathUtils.lerp(smoothedBloomRadius, 0.24, galBloomBlend);
        bloomPass.threshold = THREE.MathUtils.lerp(smoothedBloomThreshold, 0.94, galBloomBlend);
      }

      const useGpuStellarFlarePass = Boolean(composer && stellarFlarePass && !isXrPresenting);

      const orreryFlareFade = Math.max(0, 1 - smoothedGalaxyOpacity * 1.4);

      // Software-WebGL / WebXR scene-space lens flare fallback (yields when GPU post pass is active)
      sunLensFlare.update({
        sunNdcX: _projVec.x,
        sunNdcY: _projVec.y,
        sunInFront,
        aspect: cw / ch,
        alignment,
        angleRoll,
        scaleFactor: hostFlareResp.flareScale,
        eclipticFactor: hostFlareResp.eclipticFactor,
        occlusionFactor,
        sunIntensity: curBloomLensFlares ? hostFlareResp.flareBrightness * orreryFlareFade : 0,
        starFocusDim,
        hasPostStellarFlare: useGpuStellarFlarePass,
        diffractionGain: hostFlareResp.diffractionWeight,
        ghostGain: activeHostStarOptics.ghostRingGain,
      });

      if (stellarFlarePass) {
        smoothedApparentBrightness = THREE.MathUtils.damp(
          smoothedApparentBrightness,
          hostFlareResp.flareBrightness * orreryFlareFade,
          10.5,
          safeDt
        );

        let emitterCount = 0;
        if (curBloomLensFlares) {
          // Slot 0: Active host star with full luminosity-class optics & eclipse occlusion
          if (sunInFront && smoothedApparentBrightness > 0.003 && orreryFlareFade > 0.01) {
            const primary = _flareEmittersScratch[0];
            primary.uvX = (_projVec.x + 1) * 0.5;
            primary.uvY = (_projVec.y + 1) * 0.5;
            primary.brightness = smoothedApparentBrightness;
            primary.flareScale = hostFlareResp.flareScale;
            primary.diffractionWeight = hostFlareResp.diffractionWeight;
            primary.anamorphicWeight = hostFlareResp.anamorphicWeight;
            primary.ghostWeight = hostFlareResp.ghostWeight;
            primary.chromaticDispersion = hostFlareResp.chromaticDispersion;
            primary.angleRoll = angleRoll;
            primary.alignment = alignment;
            primary.eclipticFactor = hostFlareResp.eclipticFactor;
            primary.isPrimary = 1.0;
            primary.coreHex = activeGlowPalette.coreHex;
            primary.flareHex = activeGlowPalette.flareHex;
            emitterCount = 1;
          }

          // Slots 1..7: Brightest visible catalog stars (Giants, Subgiants, luminous Main Sequence)
          // in Star Cluster View, each driven by its own Yerkes luminosity class & camera angle
          if (starClusterLayer && smoothedClusterOpacity > 0.03) {
            const clusterNodes = starClusterLayer.getNodes();
            const firstSecondary = emitterCount;
            let secondaryCount = 0;
            const maxSecondaries = MAX_FLARE_STARS - firstSecondary;
            activeViewCamera.getWorldDirection(_vec3B);

            for (let nIdx = 0; nIdx < clusterNodes.length; nIdx++) {
              const node = clusterNodes[nIdx];
              if (node.isCurrentOrigin) continue;
              if (curClusterVisibleIds && !curClusterVisibleIds.has(node.star.id)) continue;

              _clusterStarProj.set(node.sceneX, node.sceneY, node.sceneZ).project(activeViewCamera);
              if (
                _clusterStarProj.z < -1 ||
                _clusterStarProj.z > 1 ||
                Math.abs(_clusterStarProj.x) > 1.18 ||
                Math.abs(_clusterStarProj.y) > 1.18
              ) {
                continue;
              }

              _clusterStarDir
                .set(node.sceneX, node.sceneY, node.sceneZ)
                .sub(_xrCamWorldPos);
              const distToStar = _clusterStarDir.length();
              if (distToStar < 0.1) continue;
              _clusterStarDir.divideScalar(distToStar);

              const starAlign = THREE.MathUtils.clamp(_vec3B.dot(_clusterStarDir), 0, 1);
              if (starAlign < 0.25) continue;

              let cached = _clusterOpticsCache.get(node.star.id);
              if (!cached) {
                const pal = computeSpectralStarGlowPalette(node.star.spectralType, node.star.tempK);
                cached = {
                  optics: computeLuminosityClassOpticalProfile(
                    node.star.spectralType,
                    node.star.luminositySolar
                  ),
                  coreHex: pal.coreHex,
                  flareHex: pal.flareHex,
                };
                _clusterOpticsCache.set(node.star.id, cached);
              }

              const isSelectedCluster = curSelectedClusterStarId === node.star.id;
              const starAngRad = Math.atan2(
                Math.max(0.85, node.sceneRadius * 2.2),
                Math.max(6, distToStar)
              );
              const cResp = computeCameraAngleFlareResponse(
                {
                  alignment: starAlign,
                  ndcX: _clusterStarProj.x,
                  ndcY: _clusterStarProj.y,
                  inFront: true,
                  angularRadiusRad: starAngRad,
                  elevationAbs: Math.abs(_clusterStarDir.y),
                  occlusionFactor: 1.0,
                  opticalProfile: cached.optics,
                  starGlowIntensity: curStarGlowIntensity,
                  sunIntensity: Math.max(0.75, curSunIntensity),
                  starFocusDim: isSelectedCluster ? 1.0 : 0.72,
                  enabled: true,
                },
                _clusterFlareResponseScratch
              );

              const clusterBrightness =
                cResp.flareBrightness *
                smoothedClusterOpacity *
                (isSelectedCluster ? 0.76 : 0.44);
              if (clusterBrightness < 0.04) continue;

              const score = clusterBrightness * (isSelectedCluster ? 1.8 : 1.0);
              let insertSlot = -1;
              if (secondaryCount < maxSecondaries) {
                insertSlot = firstSecondary + secondaryCount;
                secondaryCount++;
              } else {
                let minIdx = firstSecondary;
                let minScore = _clusterSlotScoresScratch[firstSecondary];
                for (let k = firstSecondary + 1; k < firstSecondary + maxSecondaries; k++) {
                  if (_clusterSlotScoresScratch[k] < minScore) {
                    minScore = _clusterSlotScoresScratch[k];
                    minIdx = k;
                  }
                }
                if (score > minScore) {
                  insertSlot = minIdx;
                }
              }

              if (insertSlot >= 0) {
                _clusterSlotScoresScratch[insertSlot] = score;
                const slot = _flareEmittersScratch[insertSlot];
                slot.uvX = (_clusterStarProj.x + 1) * 0.5;
                slot.uvY = (_clusterStarProj.y + 1) * 0.5;
                slot.brightness = clusterBrightness;
                slot.flareScale = THREE.MathUtils.clamp(cResp.flareScale * 0.72, 0.24, 1.25);
                slot.diffractionWeight = cResp.diffractionWeight * 0.92;
                slot.anamorphicWeight = cResp.anamorphicWeight * 0.65;
                slot.ghostWeight = cResp.ghostWeight * 0.55;
                slot.chromaticDispersion = cResp.chromaticDispersion;
                slot.angleRoll =
                  angleRoll * 0.7 +
                  Math.atan2(_clusterStarDir.x, _clusterStarDir.z) * 0.45;
                slot.alignment = starAlign;
                slot.eclipticFactor = cResp.eclipticFactor;
                slot.isPrimary = 0.0;
                slot.coreHex = cached.coreHex;
                slot.flareHex = cached.flareHex;
              }
            }

            emitterCount = firstSecondary + secondaryCount;
          }
        }

        const pxRatio = renderer.getPixelRatio();
        stellarFlarePass.update({
          enabled: curBloomLensFlares,
          aspect: cw / ch,
          texelWidth: 1 / Math.max(1, cw * pxRatio),
          texelHeight: 1 / Math.max(1, ch * pxRatio),
          timeSec: elapsed,
          hdrConvolutionGain:
            curBloomLensFlares && emitterCount > 0
              ? THREE.MathUtils.clamp(
                  smoothedApparentBrightness * activeHostStarOptics.anamorphicStreakGain,
                  0,
                  2.0
                )
              : 0,
          hdrStreakThreshold: smoothedBloomThreshold,
          emitters: _flareEmittersScratch,
          emitterCount,
        });
      }

      if (highSpeedStreaks) {
        const suppressStreaks =
          curGalaxyView ||
          curStarClusterView ||
          smoothedGalaxyOpacity > 0.02 ||
          smoothedClusterOpacity > 0.02;
        const absSpeed = Math.abs(effectiveSpeed);
        const revPerSec = absSpeed / Math.max(0.2, minSystemPeriodDays);
        const sysSpeedNorm = THREE.MathUtils.smoothstep(revPerSec, 0.35, 3.2);
        const absSpeedNorm = THREE.MathUtils.smoothstep(absSpeed, 35, 320);
        const targetStreak =
          !suppressStreaks && absSpeed > 1e-3 ? Math.max(sysSpeedNorm, absSpeedNorm * 0.85) : 0;
        if (suppressStreaks) {
          smoothedStreakIntensity = 0;
          smoothedStressIntensity = 0;
        } else {
          smoothedStreakIntensity = THREE.MathUtils.damp(
            smoothedStreakIntensity,
            targetStreak,
            9,
            Math.max(0.001, dt)
          );

          // Temporal color-shifting stress bloom triggers specifically when playback speed exceeds 500x (500 d/s)
          const targetStress =
            absSpeed > 500
              ? THREE.MathUtils.clamp(0.28 + 0.72 * THREE.MathUtils.smoothstep(absSpeed, 500, 700), 0, 1)
              : 0;
          smoothedStressIntensity = THREE.MathUtils.damp(
            smoothedStressIntensity,
            targetStress,
            8,
            Math.max(0.001, dt)
          );
        }

        const streaksActive =
          !suppressStreaks &&
          (smoothedStreakIntensity > 0.004 || smoothedStressIntensity > 0.004);
        highSpeedStreaks.pass.enabled = streaksActive;

        if (streaksActive) {
          const basisStep = Math.max(0.5, camera.position.distanceTo(controls.target) * 0.08);
          _vec3D.copy(controls.target).project(camera);
          _projAxisX
            .set(controls.target.x + basisStep, controls.target.y, controls.target.z)
            .project(camera);
          _projAxisZ
            .set(controls.target.x, controls.target.y, controls.target.z + basisStep)
            .project(camera);

          highSpeedStreaks.update({
            aspect: cw / ch,
            starUvX: (_projVec.x + 1) * 0.5,
            starUvY: (_projVec.y + 1) * 0.5,
            axisX: (_projAxisX.x - _vec3D.x) * 0.5,
            axisXy: (_projAxisX.y - _vec3D.y) * 0.5,
            axisZ: (_projAxisZ.x - _vec3D.x) * 0.5,
            axisZy: (_projAxisZ.y - _vec3D.y) * 0.5,
            streakIntensity: smoothedStreakIntensity,
            stressIntensity: smoothedStressIntensity,
            directionSign: effectiveSpeed < 0 ? -1.0 : 1.0,
            timeSec: elapsed,
          });
        } else {
          highSpeedStreaks.update({
            aspect: cw / ch,
            starUvX: 0.5,
            starUvY: 0.5,
            axisX: 0,
            axisXy: 0,
            axisZ: 0,
            axisZy: 0,
            streakIntensity: 0,
            stressIntensity: 0,
            directionSign: 1.0,
            timeSec: elapsed,
          });
        }
      }

      // Update Velocity & Gravitational Acceleration Vector Overlay for currently focused planetary body
      const vectorReducedMotion = Boolean(prefersReducedMotion);
      let activeVelocityKmS = 0;
      let velocityVectorActive = false;
      if (curShowVelocityVectors && focusedPlanet) {
        const fpTele = liveTelemetry[focusedPlanet.data.id];
        activeVelocityKmS = fpTele ? fpTele.velocityKmS : 0;
        const fpDistAU = fpTele ? fpTele.distanceAU : focusedPlanet.data.semiMajorAxisAU;
        const hasDir = computeKeplerianVelocityDir(focusedPlanet.data, simDays, _velDir);
        if (hasDir && activeVelocityKmS > 0.001) {
          const fpPos = focusedPlanet.root.position;
          velocityVectorOverlay.update({
            visible: true,
            posX: fpPos.x,
            posY: fpPos.y,
            posZ: fpPos.z,
            dirX: _velDir.x,
            dirY: _velDir.y,
            dirZ: _velDir.z,
            bodyRadius: focusedPlanet.data.visualRadius,
            velocityKmS: activeVelocityKmS,
            tipWorldOut: _velTip,
            bodyId: focusedPlanet.data.id,
            dt,
            elapsedSec: elapsed,
            reducedMotion: vectorReducedMotion,
            starMassSolar: curSys.starMassSolar,
            distanceAU: fpDistAU,
          });
          velocityVectorActive = true;
        } else {
          velocityVectorOverlay.update({
            visible: false,
            posX: 0,
            posY: 0,
            posZ: 0,
            dirX: 0,
            dirY: 0,
            dirZ: 1,
            bodyRadius: 1,
            velocityKmS: 0,
            dt,
            elapsedSec: elapsed,
            reducedMotion: vectorReducedMotion,
          });
        }
      } else {
        velocityVectorOverlay.update({
          visible: false,
          posX: 0,
          posY: 0,
          posZ: 0,
          dirX: 0,
          dirY: 0,
          dirZ: 1,
          bodyRadius: 1,
          velocityKmS: 0,
          dt,
          elapsedSec: elapsed,
          reducedMotion: vectorReducedMotion,
        });
      }

      // Update All-Body Orbital Velocity & Gravitational Acceleration Field Overlay
      allVelPlanetMetaScratch.length = 0;
      if (curShowAllVelocityVectors && builtPlanets.length > 0) {
        let minSysSpeed = Infinity;
        let maxSysSpeed = -Infinity;
        for (let i = 0; i < builtPlanets.length; i++) {
          const tele = liveTelemetry[builtPlanets[i].data.id];
          const v = tele ? tele.velocityKmS : 0;
          if (v > 0) {
            if (v < minSysSpeed) minSysSpeed = v;
            if (v > maxSysSpeed) maxSysSpeed = v;
          }
        }
        if (!Number.isFinite(minSysSpeed)) {
          minSysSpeed = 0;
          maxSysSpeed = 1;
        }

        let entryCount = 0;
        for (let i = 0; i < builtPlanets.length; i++) {
          if (entryCount >= MAX_VELOCITY_FIELD_INSTANCES) break;
          const bp = builtPlanets[i];
          const tele = liveTelemetry[bp.data.id];
          const vKmS = tele ? tele.velocityKmS : 0;

          // Avoid overlapping double arrows on the focused planet when focused Velocity Vectors is also active
          const skipFocusedDuplicate = velocityVectorActive && focusedPlanet === bp;
          if (!skipFocusedDuplicate && vKmS > 0.001) {
            const pPhaseDeg = orbitPhaseOffsetsRef.current[bp.data.id] ?? 0;
            const pPhaseDays = phaseOffsetDegToDays(bp.data.orbitalPeriodDays, pPhaseDeg);
            const hasDir = computeKeplerianVelocityDir(bp.data, simDays + pPhaseDays, _velDir);
            if (hasDir) {
              const speedNorm = computeRelativeSpeedNorm(vKmS, minSysSpeed, maxSysSpeed);
              const px = bp.root.position.x;
              const py = bp.root.position.y;
              const pz = bp.root.position.z;
              const rScene = Math.hypot(px, py, pz);
              const distAU = tele ? tele.distanceAU : bp.data.semiMajorAxisAU;
              const accelNorm =
                rScene > 1e-4
                  ? computeGravitationalAccelNorm(distAU, curSys.starMassSolar).accelNorm
                  : 0;

              const slot = allVelEntriesScratch[entryCount];
              slot.id = bp.data.id;
              slot.posX = px;
              slot.posY = py;
              slot.posZ = pz;
              slot.dirX = _velDir.x;
              slot.dirY = _velDir.y;
              slot.dirZ = _velDir.z;
              slot.bodyRadius = bp.data.visualRadius;
              slot.speedNorm = speedNorm;
              slot.isMoon = false;
              if (rScene > 1e-4) {
                const invR = 1 / rScene;
                slot.accelDirX = -px * invR;
                slot.accelDirY = -py * invR;
                slot.accelDirZ = -pz * invR;
                slot.accelNorm = accelNorm;
              } else {
                slot.accelDirX = 0;
                slot.accelDirY = 0;
                slot.accelDirZ = 0;
                slot.accelNorm = 0;
              }

              allVelPlanetMetaScratch.push({
                id: bp.data.id,
                entryIdx: entryCount,
                velocityKmS: vKmS,
                colorHex: speedNormToVelocityColor(speedNorm).hex,
              });
              entryCount++;
            }
          }

          // Include all moons orbiting this planet
          if (bp.moons.length > 0 && entryCount < MAX_VELOCITY_FIELD_INSTANCES) {
            for (let m = 0; m < bp.moons.length; m++) {
              if (entryCount >= MAX_VELOCITY_FIELD_INSTANCES) break;
              const bm = bp.moons[m];
              bm.mesh.getWorldPosition(_vec3A);
              bm.pivot.getWorldQuaternion(_quatA);
              const dirSign = bm.spec.orbitalPeriodDays < 0 ? 1 : -1;
              _moonTangentLocal.set(0, 0, dirSign).applyQuaternion(_quatA).normalize();

              const moonSpeedNorm = computeMoonRelativeSpeedNorm(
                bm.spec.orbitRadiusScene,
                bm.spec.orbitalPeriodDays
              );
              // Radial direction from moon toward its host planet
              const mToPx = bp.root.position.x - _vec3A.x;
              const mToPy = bp.root.position.y - _vec3A.y;
              const mToPz = bp.root.position.z - _vec3A.z;
              const mDist = Math.hypot(mToPx, mToPy, mToPz);

              const mSlot = allVelEntriesScratch[entryCount];
              mSlot.id = bm.spec.id;
              mSlot.posX = _vec3A.x;
              mSlot.posY = _vec3A.y;
              mSlot.posZ = _vec3A.z;
              mSlot.dirX = _moonTangentLocal.x;
              mSlot.dirY = _moonTangentLocal.y;
              mSlot.dirZ = _moonTangentLocal.z;
              mSlot.bodyRadius = bm.spec.radiusScene;
              mSlot.speedNorm = moonSpeedNorm;
              mSlot.isMoon = true;
              if (mDist > 1e-4) {
                const invMDist = 1 / mDist;
                mSlot.accelDirX = mToPx * invMDist;
                mSlot.accelDirY = mToPy * invMDist;
                mSlot.accelDirZ = mToPz * invMDist;
                mSlot.accelNorm = Math.min(1, moonSpeedNorm * 0.92);
              } else {
                mSlot.accelDirX = 0;
                mSlot.accelDirY = 0;
                mSlot.accelDirZ = 0;
                mSlot.accelNorm = 0;
              }
              entryCount++;
            }
          }
        }

        allVelocityVectorsOverlay.update(
          true,
          allVelEntriesScratch,
          entryCount,
          dt,
          elapsed,
          vectorReducedMotion
        );
      } else {
        allVelocityVectorsOverlay.update(
          false,
          allVelEntriesScratch,
          0,
          dt,
          elapsed,
          vectorReducedMotion
        );
      }

      // Update Real-Time 3D Tidal Force Vector Overlay (Primary Star + Nearby Moons)
      if (curShowTidalForces && focusedPlanet) {
        const fpPos = focusedPlanet.root.position;
        const fpTele = liveTelemetry[focusedPlanet.data.id];
        const fpDistAU = fpTele ? fpTele.distanceAU : focusedPlanet.data.semiMajorAxisAU;
        let moonCoordCount = 0;
        if (focusedPlanet.moons.length > 0) {
          focusedPlanet.root.updateMatrixWorld(true);
          const limit = Math.min(focusedPlanet.moons.length, MAX_TIDAL_MOONS);
          for (let m = 0; m < limit; m++) {
            const bm = focusedPlanet.moons[m];
            bm.mesh.getWorldPosition(_vec3A);
            const slot = tidalMoonCoordsScratch[moonCoordCount];
            slot.spec = bm.spec;
            slot.worldX = _vec3A.x;
            slot.worldY = _vec3A.y;
            slot.worldZ = _vec3A.z;
            moonCoordCount++;
          }
        }
        tidalForcesOverlay.update({
          visible: true,
          planet: focusedPlanet.data,
          starName: curSys.star.name,
          starMassSolar: curSys.starMassSolar,
          planetX: fpPos.x,
          planetY: fpPos.y,
          planetZ: fpPos.z,
          distanceAU: fpDistAU,
          moons: tidalMoonCoordsScratch,
          moonCount: moonCoordCount,
          elapsedSec: elapsed,
          dt,
          reducedMotion: vectorReducedMotion,
        });
      } else {
        tidalForcesOverlay.update({
          visible: false,
          planet: null,
          starName: curSys.star.name,
          starMassSolar: curSys.starMassSolar,
          planetX: 0,
          planetY: 0,
          planetZ: 0,
          distanceAU: 1,
          moons: tidalMoonCoordsScratch,
          moonCount: 0,
          elapsedSec: elapsed,
          dt,
          reducedMotion: vectorReducedMotion,
        });
      }

      // Bypass 2D screen-space EffectComposer in WebXR so stereo multiview renders natively
      if (composer && !isXrPresenting) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Update projected 3D DOM labels directly via style.transform (zero React re-renders!)
      if (!isXrPresenting) {
      const orreryLabelsVis = labelsVis && smoothedGalaxyOpacity < 0.35;
      if (builtStar) {
        updateProjectedLabel(
          builtStar.data.id,
          0,
          0,
          0,
          builtStar.data.visualRadius,
          orreryLabelsVis,
          cw,
          ch,
          curDiscoveryMode && curFocus !== builtStar.data.id ? 0.72 : 1
        );
        const specEl = spectralClassBadgeRef.current;
        if (specEl) {
          if (spectralClassesVis && curShowSpectralLabels && smoothedGalaxyOpacity < 0.35) {
            _projVec.set(0, -builtStar.data.visualRadius * 1.45, 0).project(camera);
            if (_projVec.z <= 1 && _projVec.z >= -1) {
              const sx = ((_projVec.x + 1) / 2) * cw;
              const sy = ((-_projVec.y + 1) / 2) * ch + (orreryLabelsVis ? 10 : 4);
              if (sx >= 60 && sx <= cw - 60 && sy >= 56 && sy <= ch - 72) {
                specEl.style.opacity = '1';
                specEl.style.pointerEvents = 'auto';
                specEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, 0%)`;
              } else {
                specEl.style.opacity = '0';
                specEl.style.pointerEvents = 'none';
              }
            } else {
              specEl.style.opacity = '0';
              specEl.style.pointerEvents = 'none';
            }
          } else {
            specEl.style.opacity = '0';
            specEl.style.pointerEvents = 'none';
          }
        }
      }
      for (let i = 0; i < builtPlanets.length; i++) {
        const bp = builtPlanets[i];
        const p = bp.root.position;
        const isDiscoveryMatch = Boolean(curDiscoveryMatchIds?.[bp.data.id]);
        const labelOpacity =
          curDiscoveryMode && !isDiscoveryMatch && curFocus !== bp.data.id ? 0.28 : 1;
        updateProjectedLabel(
          bp.data.id,
          p.x,
          p.y,
          p.z,
          bp.data.visualRadius,
          orreryLabelsVis,
          cw,
          ch,
          labelOpacity
        );
        if (bp.moons.length > 0) {
          const showMoonsForPlanet = orreryLabelsVis && curFocus === bp.data.id;
          if (showMoonsForPlanet) {
            bp.root.updateMatrixWorld(true);
          }
          for (let m = 0; m < bp.moons.length; m++) {
            const bm = bp.moons[m];
            const mEl = moonLabelRefs.current[bm.spec.id];
            if (!mEl) continue;
            if (!showMoonsForPlanet) {
              mEl.style.opacity = '0';
              mEl.style.pointerEvents = 'none';
              continue;
            }
            bm.mesh.getWorldPosition(_vec3C);
            _projVec.set(_vec3C.x, _vec3C.y + bm.spec.radiusScene * 1.45 + 0.14, _vec3C.z);
            _projVec.project(camera);
            if (_projVec.z > 1 || _projVec.z < -1) {
              mEl.style.opacity = '0';
              mEl.style.pointerEvents = 'none';
              continue;
            }
            const msx = ((_projVec.x + 1) / 2) * cw;
            const msy = ((-_projVec.y + 1) / 2) * ch;
            if (msx < -40 || msx > cw + 40 || msy < 40 || msy > ch - 40) {
              mEl.style.opacity = '0';
              mEl.style.pointerEvents = 'none';
              continue;
            }
            mEl.style.opacity = '1';
            mEl.style.pointerEvents = 'auto';
            mEl.style.transform = `translate3d(${msx.toFixed(1)}px, ${msy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
      }

      // Projected 3D Sidereal Rotation & Day/Night Callout on focused body when Show Rotation is active
      const rotEl = rotationBadgeRef.current;
      if (rotEl) {
        let rotVisible = false;
        if (rotationVis && curShowRotationLabels) {
          if (focusedPlanet && curMoonFocus) {
            const fm = focusedPlanet.moons.find((m) => m.spec.id === curMoonFocus);
            if (fm) {
              focusedPlanet.root.updateMatrixWorld(true);
              fm.mesh.getWorldPosition(_vec3C);
              _projVec.set(_vec3C.x, _vec3C.y - fm.spec.radiusScene * 1.45, _vec3C.z).project(camera);
              if (_projVec.z >= -1 && _projVec.z <= 1) {
                const rsx = ((_projVec.x + 1) / 2) * cw;
                const rsy = ((-_projVec.y + 1) / 2) * ch + 10;
                if (rsx >= 60 && rsx <= cw - 60 && rsy >= 56 && rsy <= ch - 72) {
                  const sidH = getMoonSiderealRotationHours(fm.spec);
                  const isSync =
                    Math.abs(Math.abs(sidH) - Math.abs(fm.spec.orbitalPeriodDays * 24)) < 1.0;
                  const dirLabel = sidH < 0 ? 'Retrograde' : 'Prograde';
                  if (rotationTextRef.current) {
                    rotationTextRef.current.textContent = isSync
                      ? `${fm.spec.name} · Tidally Locked ${Math.abs(sidH).toFixed(1)} h (${Math.abs(fm.spec.orbitalPeriodDays).toFixed(2)} d)`
                      : `${fm.spec.name} · Sidereal ${sidH.toFixed(1)} h · ${dirLabel}`;
                  }
                  rotEl.style.opacity = '1';
                  rotEl.style.transform = `translate3d(${rsx.toFixed(1)}px, ${rsy.toFixed(1)}px, 0) translate(-50%, 0%)`;
                  rotVisible = true;
                }
              }
            }
          } else if (focusedPlanet) {
            const fp = focusedPlanet.root.position;
            const fpR = focusedPlanet.data.visualRadius;
            _projVec.set(fp.x, fp.y - fpR * 1.45, fp.z).project(camera);
            if (_projVec.z >= -1 && _projVec.z <= 1) {
              const rsx = ((_projVec.x + 1) / 2) * cw;
              const rsy = ((-_projVec.y + 1) / 2) * ch + 10;
              if (rsx >= 60 && rsx <= cw - 60 && rsy >= 56 && rsy <= ch - 72) {
                const rotH = focusedPlanet.data.rotationPeriodHours;
                const dirLabel = rotH < 0 ? 'Retrograde' : 'Prograde';
                const absH = Math.abs(rotH);
                const periodStr =
                  absH >= 120
                    ? `${(rotH / 24).toFixed(1)} d (${rotH.toFixed(0)} h)`
                    : `${rotH.toFixed(2)} h`;
                const isSyncPlanet =
                  Math.abs(absH - Math.abs(focusedPlanet.data.orbitalPeriodDays * 24)) < 1.0;
                if (rotationTextRef.current) {
                  rotationTextRef.current.textContent = isSyncPlanet
                    ? `Sidereal ${periodStr} · 1:1 Tidally Locked · Tilt ${focusedPlanet.data.axialTiltDeg.toFixed(1)}°`
                    : `Sidereal ${periodStr} · ${dirLabel} · Tilt ${focusedPlanet.data.axialTiltDeg.toFixed(1)}°`;
                }
                rotEl.style.opacity = '1';
                rotEl.style.transform = `translate3d(${rsx.toFixed(1)}px, ${rsy.toFixed(1)}px, 0) translate(-50%, 0%)`;
                rotVisible = true;
              }
            }
          } else if (builtStar && curFocus === builtStar.data.id && !spectralClassesVis) {
            _projVec.set(0, -builtStar.data.visualRadius * 1.45, 0).project(camera);
            if (_projVec.z >= -1 && _projVec.z <= 1) {
              const rsx = ((_projVec.x + 1) / 2) * cw;
              const rsy = ((-_projVec.y + 1) / 2) * ch + (labelsVis ? 10 : 4);
              if (rsx >= 60 && rsx <= cw - 60 && rsy >= 56 && rsy <= ch - 72) {
                const starH = builtStar.data.rotationPeriodHours;
                if (rotationTextRef.current) {
                  rotationTextRef.current.textContent = `Sidereal ${(starH / 24).toFixed(2)} d (${starH.toFixed(1)} h) · Tilt ${builtStar.data.axialTiltDeg.toFixed(2)}°`;
                }
                rotEl.style.opacity = '1';
                rotEl.style.transform = `translate3d(${rsx.toFixed(1)}px, ${rsy.toFixed(1)}px, 0) translate(-50%, 0%)`;
                rotVisible = true;
              }
            }
          }
        }
        if (!rotVisible) {
          rotEl.style.opacity = '0';
        }
      }
      for (let b = 0; b < parallaxOverlay.benchmarks.length; b++) {
        const bm = parallaxOverlay.benchmarks[b];
        updateProjectedParallaxLabel(
          bm.spec.id,
          bm.apparentPos.x,
          bm.apparentPos.y,
          bm.apparentPos.z,
          curParallaxView && curParallaxLabels && observerPlanet !== null,
          cw,
          ch
        );
      }
      for (let k = 0; k < lagrangeOverlay.points.length; k++) {
        const lp = lagrangeOverlay.points[k];
        const isTrojanBillboard = lp.meta.id === 'L4' || lp.meta.id === 'L5';
        updateProjectedLagrangeLabel(
          lp.meta.id,
          lp.position.x,
          lp.position.y,
          lp.position.z,
          !isTrojanBillboard && curShowLagrange && curShowLagrangeLabels && lagrangePlanet !== null,
          cw,
          ch
        );
      }
      for (let k = 0; k < sunEarthLagrangeOverlay.markers.length; k++) {
        const m = sunEarthLagrangeOverlay.markers[k];
        updateProjectedSunEarthLagrangeLabel(
          m.meta.id,
          m.position.x,
          m.position.y,
          m.position.z,
          sunEarthLagrangeActive && hudLabelsAllowed,
          cw,
          ch
        );
      }

      if (builtHeliosphere) {
        const hpVis =
          curShowHeliopause && curShowHeliopauseLabels && !curGalaxyView && !curStarClusterView;
        const rightX = sightZ;
        const rightZ = -sightX;
        const hpR = builtHeliosphere.heliopauseRadius;
        const tsR = builtHeliosphere.terminationShockRadius;
        updateProjectedHeliosphereLabel(
          'heliopause',
          (rightX * 0.94 + sightX * 0.34) * hpR,
          hpR * 0.14,
          (rightZ * 0.94 + sightZ * 0.34) * hpR,
          hpVis,
          cw,
          ch
        );
        updateProjectedHeliosphereLabel(
          'termination-shock',
          (-rightX * 0.9 + sightX * 0.44) * tsR,
          0,
          (-rightZ * 0.9 + sightZ * 0.44) * tsR,
          hpVis,
          cw,
          ch
        );
      }

      // Project clickable 3D Voyager 1 & Voyager 2 labels with live AU readout
      for (let i = 0; i < VOYAGER_MISSIONS.length; i++) {
        const vm = VOYAGER_MISSIONS[i];
        const el = voyagerLabelRefs.current[vm.id];
        if (!el) continue;
        if (!voyagerActive || !voyagerOverlay || !hudLabelsAllowed) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        if (!voyagerOverlay.getSpacecraftPosition(vm.id, _voyagerPickVec)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        _projVec.set(_voyagerPickVec.x, _voyagerPickVec.y + 3.4, _voyagerPickVec.z).project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < 36 || sx > cw - 36 || sy < 48 || sy > ch - 68) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const auSpan = voyagerAuSpanRefs.current[vm.id];
        if (auSpan) {
          const snap = voyagerOverlay.getSnapshots()[vm.id];
          if (snap) {
            auSpan.textContent = `${snap.sunDistanceAU.toFixed(1)} AU`;
          }
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      // Project clickable 3D NASA Spacecraft Fleet labels (Hubble, TESS, Kepler, Parker, Juno, Cassini)
      for (let i = 0; i < NASA_ORBITING_FLEET_IDS.length; i++) {
        const craftId = NASA_ORBITING_FLEET_IDS[i];
        const el = nasaSpacecraftLabelRefs.current[craftId];
        if (!el) continue;
        if (!nasaFleetActive || !nasaMissionsOverlay || !hudLabelsAllowed) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        if (!nasaMissionsOverlay.getSpacecraftPosition(craftId, _nasaCraftPickVec)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const craftAsset = NASA_SPACECRAFT_ASSETS[craftId];
        const isCraftSelected = curSelectedNasaSpacecraftId === craftId;
        const isHostFocused = curFocus === craftAsset.hostId;
        const camDistToCraft = camera.position.distanceTo(_nasaCraftPickVec);
        if (!isCraftSelected && !isHostFocused && camDistToCraft > 44) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        _projVec
          .set(
            _nasaCraftPickVec.x,
            _nasaCraftPickVec.y + Math.max(0.55, craftAsset.sceneScale * 0.9),
            _nasaCraftPickVec.z
          )
          .project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < 36 || sx > cw - 36 || sy < 48 || sy > ch - 68) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      // Project clickable 3D Custom Asteroid & Comet labels with live AU & km/s readout
      const customSnaps = customSmallBodiesOverlay?.getSnapshots() ?? {};
      for (let i = 0; i < activeCustomBodies.length; i++) {
        const cb = activeCustomBodies[i];
        const el = customBodyLabelRefs.current[cb.id];
        if (!el) continue;
        if (
          !customBodiesActive ||
          !customSmallBodiesOverlay ||
          !cb.visible ||
          !hudLabelsAllowed ||
          cb.systemId !== curSys.id
        ) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        if (!customSmallBodiesOverlay.getBodyPosition(cb.id, _customBodyPickVec)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        _projVec
          .set(_customBodyPickVec.x, _customBodyPickVec.y + 1.55, _customBodyPickVec.z)
          .project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < 36 || sx > cw - 36 || sy < 48 || sy > ch - 68) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const auSpan = customBodyAuSpanRefs.current[cb.id];
        if (auSpan) {
          const snap = customSnaps[cb.id];
          if (snap) {
            auSpan.textContent = `${formatCustomDistanceAU(snap.distanceAU)} · ${snap.velocityKmS.toFixed(1)} km/s`;
          }
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      // Project clickable 3D Gravity Assist periapsis telemetry badges
      for (let i = 0; i < 2; i++) {
        const el = gravityAssistBadgeRefs.current[i];
        if (!el) continue;
        const anchor = latestGravityAssistAnchors[i];
        if (!gravityAssistActive || !anchor || !hudLabelsAllowed) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          gravityAssistTargetIdsRef.current[i] = null;
          continue;
        }
        _projVec
          .set(anchor.worldPosition.x, anchor.worldPosition.y + 1.35, anchor.worldPosition.z)
          .project(camera);
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < 44 || sx > cw - 44 || sy < 52 || sy > ch - 76) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        gravityAssistTargetIdsRef.current[i] = anchor.telemetry.planetId;
        const titleSpan = gravityAssistTitleRefs.current[i];
        if (titleSpan) {
          titleSpan.textContent = `Gravity Assist · ${anchor.telemetry.planetName}`;
        }
        const metricsSpan = gravityAssistMetricsRefs.current[i];
        if (metricsSpan) {
          metricsSpan.textContent = `+Δv ${anchor.telemetry.deltaVGainKmS.toFixed(1)} km/s · δ ${Math.round(anchor.telemetry.deflectionAngleDeg)}°`;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      const hillEl = hillSphereLabelRef.current;
      if (hillEl) {
        if (
          curShowHillSphere &&
          curShowHillSphereLabels &&
          focusedPlanet &&
          activeHillRadiusScene > 0
        ) {
          const fpPos = focusedPlanet.root.position;
          const rightX = sightZ;
          const rightZ = -sightX;
          _projVec.set(
            fpPos.x + (rightX * 0.88 + sightX * 0.47) * activeHillRadiusScene,
            fpPos.y + activeHillRadiusScene * 0.28,
            fpPos.z + (rightZ * 0.88 + sightZ * 0.47) * activeHillRadiusScene
          );
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 48 && sy <= ch - 52) {
              hillEl.style.opacity = '1';
              hillEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
              if (hillRadiusTextRef.current) {
                const au = activeHillRadiusAU;
                hillRadiusTextRef.current.textContent =
                  au >= 0.1
                    ? `${au.toFixed(3)} AU`
                    : au >= 0.001
                      ? `${au.toFixed(4)} AU`
                      : `${Math.round(au * 149597870).toLocaleString('en-US')} km`;
              }
              if (hillStabilityBadgeRef.current) {
                if (heatmapActive) {
                  hillStabilityBadgeRef.current.style.display = 'inline';
                  hillStabilityBadgeRef.current.textContent = `· ${Math.round(activeHillStabilityPct)}% Stable`;
                } else {
                  hillStabilityBadgeRef.current.style.display = 'none';
                }
              }
            } else {
              hillEl.style.opacity = '0';
            }
          } else {
            hillEl.style.opacity = '0';
          }
        } else {
          hillEl.style.opacity = '0';
        }
      }

      // Interactive Hill/Roche/SOI Measurement Cursor DOM Sync
      const cursorEl = hillCursorRef.current;
      const reticleEl = hillReticleRef.current;
      if (cursorEl && reticleEl) {
        if (hoveredMetrics && hoverState) {
          reticleEl.style.opacity = '1';
          reticleEl.style.transform = `translate3d(${hoverState.relX.toFixed(1)}px, ${hoverState.relY.toFixed(1)}px, 0) translate(-50%, -50%)`;

          const flipX = hoverState.relX + 292 > cw;
          const flipY = hoverState.relY + 195 > ch;
          const tx = flipX ? Math.max(10, hoverState.relX - 282) : hoverState.relX + 18;
          const ty = flipY
            ? Math.max(58, hoverState.relY - 182)
            : Math.max(58, hoverState.relY + 16);

          cursorEl.style.opacity = '1';
          cursorEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;

          if (hillCursorSwatchRef.current) {
            hillCursorSwatchRef.current.style.backgroundColor = hoveredMetrics.accentColor;
          }
          if (hillCursorNameRef.current) {
            hillCursorNameRef.current.textContent = hoveredMetrics.bodyName;
          }
          if (hillCursorSubtitleRef.current) {
            hillCursorSubtitleRef.current.textContent = hoveredMetrics.subtitle;
          }
          if (hillCursorRocheVolRef.current) {
            hillCursorRocheVolRef.current.textContent = `${formatRocheCapacityVolume(
              hoveredMetrics.rocheVolumeKm3
            )} (${formatBodyVolumeMultiple(hoveredMetrics.rocheCapacityInBodyVolumes)})`;
          }
          if (hillCursorRocheRadRef.current) {
            hillCursorRocheRadRef.current.textContent = `R_L ${formatHillDistance(
              hoveredMetrics.rocheLobeKm,
              hoveredMetrics.rocheLobeAU
            )}`;
          }
          if (hillCursorSoiRef.current) {
            hillCursorSoiRef.current.textContent = formatHillDistance(
              hoveredMetrics.soiRadiusKm,
              hoveredMetrics.soiRadiusAU
            );
          }
          if (hillCursorSoiSubRef.current) {
            hillCursorSoiSubRef.current.textContent = formatHillSubDistance(
              hoveredMetrics.soiRadiusKm,
              hoveredMetrics.soiRadiusAU
            );
          }
          if (hillCursorHillRef.current) {
            hillCursorHillRef.current.textContent = formatHillDistance(
              hoveredMetrics.hillRadiusKm,
              hoveredMetrics.hillRadiusAU
            );
          }
          if (hillCursorHillSubRef.current) {
            hillCursorHillSubRef.current.textContent = formatHillSubDistance(
              hoveredMetrics.hillRadiusKm,
              hoveredMetrics.hillRadiusAU
            );
          }
          if (hillCursorLimitRef.current) {
            const rlKm = hoveredMetrics.fluidRocheLimitKm;
            hillCursorLimitRef.current.textContent =
              rlKm >= 1_000_000
                ? `${(rlKm / 1_000_000).toFixed(2)}M km`
                : `${Math.round(rlKm).toLocaleString('en-US')} km`;
          }
          if (hillCursorMassRatioRef.current) {
            const qVal = hoveredMetrics.massRatio;
            hillCursorMassRatioRef.current.textContent =
              qVal < 0.001 || qVal >= 1000 ? qVal.toExponential(2) : qVal.toFixed(4);
          }
          if (hillCursorStabilityRowRef.current) {
            hillCursorStabilityRowRef.current.style.display = heatmapActive ? 'block' : 'none';
            if (heatmapActive) {
              const pct = Math.round(hoveredMetrics.stabilityIntegrityPct);
              if (hillCursorStabilityPctRef.current) {
                hillCursorStabilityPctRef.current.textContent = `${pct}% Bound`;
                hillCursorStabilityPctRef.current.className =
                  pct >= 55
                    ? 'font-mono-tabular font-semibold text-sky-300'
                    : pct >= 30
                      ? 'font-mono-tabular font-semibold text-amber-300'
                      : 'font-mono-tabular font-semibold text-rose-400';
              }
              if (hillCursorStabilityFillRef.current) {
                hillCursorStabilityFillRef.current.style.width = `${pct}%`;
              }
            }
          }
        } else {
          cursorEl.style.opacity = '0';
          reticleEl.style.opacity = '0';
        }
      }

      // Interactive Lagrange Point Hover Tooltip DOM Sync
      const lpTooltipEl = lagrangeTooltipRef.current;
      if (lpTooltipEl) {
        const hoveredLp = hoveredLagrangeRef.current;
        const anyLagrangeVisible =
          lagrangePathOverlay.root.visible ||
          sunEarthLagrangeOverlay.root.visible ||
          lagrangeOverlay.root.visible;

        let tooltipPlanet: CelestialBodyData | null = null;
        let tooltipSepAU = 1;
        let tooltipVelocityKmS: number | undefined = undefined;
        let tooltipMuVis = 0.014;
        let tooltipDepNorm = 0.032;
        if (hoveredLp && anyLagrangeVisible) {
          if (hoveredLp.overlaySource === 'path' && lagrangePathPlanet) {
            tooltipPlanet = lagrangePathPlanet;
            tooltipSepAU = lagrangePathSepAU;
            tooltipVelocityKmS = lagrangePathVelocityKmS;
            tooltipMuVis = lagrangePathMuVis;
            tooltipDepNorm = lagrangePathDepNorm;
          } else if (hoveredLp.overlaySource === 'sun-earth' && sunEarthPlanetData) {
            tooltipPlanet = sunEarthPlanetData;
            tooltipSepAU = sunEarthSepAU;
            tooltipVelocityKmS = sunEarthVelocityKmS;
          } else if (lagrangePlanet) {
            tooltipPlanet = lagrangePlanet;
            tooltipSepAU = lagrangeSepAU;
            tooltipVelocityKmS = lagrangeVelocityKmS;
            tooltipMuVis = lagrangeMuVis;
            tooltipDepNorm = lagrangeDepNorm;
          } else if (lagrangePathPlanet) {
            tooltipPlanet = lagrangePathPlanet;
            tooltipSepAU = lagrangePathSepAU;
            tooltipVelocityKmS = lagrangePathVelocityKmS;
            tooltipMuVis = lagrangePathMuVis;
            tooltipDepNorm = lagrangePathDepNorm;
          } else if (sunEarthPlanetData) {
            tooltipPlanet = sunEarthPlanetData;
            tooltipSepAU = sunEarthSepAU;
            tooltipVelocityKmS = sunEarthVelocityKmS;
          }
        }

        if (hoveredLp && tooltipPlanet) {
          const info = computeLagrangePointTooltipData(
            curSys,
            tooltipPlanet,
            hoveredLp.pointId,
            tooltipSepAU
          );
          lagrangeExportContextRef.current = {
            system: curSys,
            planet: tooltipPlanet,
            targetId: info.pointId,
            muVis: tooltipMuVis,
            departureRadiusNorm: tooltipDepNorm,
            instantaneousSeparationAU: tooltipSepAU,
            currentOrbitalVelocityKmS: tooltipVelocityKmS,
            timeScaleDaysPerSec: propsRef.current.timeScaleDaysPerSec,
            isPlaying: propsRef.current.isPlaying,
            gravityAssistEnabled:
              gravityAssistEnabledRef.current &&
              selectedLagrangeTargetRef.current === info.pointId,
          };

          lpTooltipEl.style.opacity = '1';
          lpTooltipEl.style.pointerEvents = 'auto';

          if (!lagrangeTooltipHoveredRef.current) {
            const flipX = hoveredLp.relX + 272 > cw;
            const flipY = hoveredLp.relY + 218 > ch;
            const tx = flipX ? Math.max(10, hoveredLp.relX - 262) : hoveredLp.relX + 10;
            const ty = flipY
              ? Math.max(58, hoveredLp.relY - 208)
              : Math.max(58, hoveredLp.relY + 8);
            lpTooltipEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
          }

          lpTooltipEl.style.borderColor =
            info.stabilityType === 'Stable'
              ? 'rgba(52, 211, 153, 0.58)'
              : info.pointId === 'L3'
                ? 'rgba(251, 113, 133, 0.58)'
                : 'rgba(251, 191, 36, 0.58)';

          if (lagrangeTooltipPointIdRef.current) {
            lagrangeTooltipPointIdRef.current.textContent = info.pointId;
            lagrangeTooltipPointIdRef.current.style.color = info.accentHex;
          }
          if (lagrangeTooltipRoleRef.current) {
            lagrangeTooltipRoleRef.current.textContent = info.pointRole;
          }
          if (lagrangeTooltipPairRef.current) {
            lagrangeTooltipPairRef.current.textContent = `${info.primaryName} – ${info.secondaryName}`;
          }
          if (lagrangeTooltipStabilityRef.current) {
            const isStable = info.stabilityType === 'Stable';
            lagrangeTooltipStabilityRef.current.textContent = isStable
              ? '● Stable'
              : '◆ Unstable';
            lagrangeTooltipStabilityRef.current.style.color = info.accentHex;
          }
          if (lagrangeTooltipStabilityDetailRef.current) {
            lagrangeTooltipStabilityDetailRef.current.textContent = info.stabilityDetail;
          }
          if (lagrangeTooltipPrimaryLabelRef.current) {
            lagrangeTooltipPrimaryLabelRef.current.textContent = `Dist. from ${info.primaryName}`;
          }
          if (lagrangeTooltipPrimaryAURef.current) {
            lagrangeTooltipPrimaryAURef.current.textContent = formatPrimaryDistanceAU(
              info.distanceFromPrimaryAU
            );
          }
          if (lagrangeTooltipPrimaryKmRef.current) {
            lagrangeTooltipPrimaryKmRef.current.textContent = formatPrimaryDistanceKm(
              info.distanceFromPrimaryKm
            );
          }
          if (lagrangeTooltipSecondaryRef.current) {
            lagrangeTooltipSecondaryRef.current.textContent = `${info.secondaryName}: ${formatPrimaryDistanceKm(
              info.distanceFromSecondaryKm
            )}`;
          }
          if (lagrangeTooltipJacobiRef.current) {
            lagrangeTooltipJacobiRef.current.textContent = `Cⱼ ${info.jacobiConstant.toFixed(4)}`;
          }
          if (lagrangeTooltipHintRef.current) {
            if (curShowLagrangePath) {
              const isGhostTarget = selectedLagrangeTargetRef.current === info.pointId;
              lagrangeTooltipHintRef.current.style.display = 'block';
              lagrangeTooltipHintRef.current.textContent = isGhostTarget
                ? 'Active ghost maneuver target · click to hide'
                : 'Click marker to plot ghost maneuver';
            } else if (hoveredLp.overlaySource === 'sun-earth') {
              lagrangeTooltipHintRef.current.style.display = 'block';
              lagrangeTooltipHintRef.current.textContent = 'Click marker to inspect mission zone';
            } else {
              lagrangeTooltipHintRef.current.style.display = 'none';
            }
          }
        } else {
          lagrangeExportContextRef.current = null;
          lpTooltipEl.style.opacity = '0';
          lpTooltipEl.style.pointerEvents = 'none';
        }
      }

      // Interactive Ghost Spacecraft Path Hover Tooltip (Time-to-Arrival Indicator)
      const gpTooltipEl = ghostTooltipRef.current;
      if (gpTooltipEl) {
        const hoveredGp = hoveredGhostPathRef.current;
        const activeGhostTarget = selectedLagrangeTargetRef.current;
        if (
          hoveredGp &&
          curShowLagrangePath &&
          lagrangePathOverlay.root.visible &&
          lagrangePathPlanet &&
          activeGhostTarget
        ) {
          const gaActiveNow = gravityAssistEnabledRef.current;
          const arrival = computeGhostPathArrivalTelemetry({
            system: curSys,
            planet: lagrangePathPlanet,
            targetId: activeGhostTarget,
            currentOrbitalVelocityKmS: lagrangePathVelocityKmS,
            timeScaleDaysPerSec: propsRef.current.timeScaleDaysPerSec,
            isPlaying: propsRef.current.isPlaying,
            progress01: lagrangePathOverlay.ghostSnapshot.progress01,
            gravityAssistEnabled: gaActiveNow,
          });

          const flipX = hoveredGp.relX + 292 > cw;
          const flipY = hoveredGp.relY + 218 > ch;
          const tx = flipX ? Math.max(10, hoveredGp.relX - 280) : hoveredGp.relX + 16;
          const ty = flipY
            ? Math.max(58, hoveredGp.relY - 204)
            : Math.max(58, hoveredGp.relY + 16);

          gpTooltipEl.style.opacity = '1';
          gpTooltipEl.style.borderColor = gaActiveNow
            ? 'rgba(52, 211, 153, 0.68)'
            : 'rgba(56, 189, 248, 0.6)';
          gpTooltipEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;

          if (ghostTooltipRouteRef.current) {
            ghostTooltipRouteRef.current.textContent = `${arrival.secondaryName} → ${arrival.targetId}`;
          }
          if (ghostTooltipProfileRef.current) {
            ghostTooltipProfileRef.current.textContent = arrival.maneuverLabel;
          }
          const rateLabel = formatSimTimeScaleRate(arrival.timeScaleDaysPerSec);
          if (ghostTooltipSimRateRef.current) {
            ghostTooltipSimRateRef.current.textContent = arrival.isPlaying
              ? `@ ${rateLabel}`
              : `Paused · ${rateLabel}`;
          }
          if (ghostTooltipArrivalMainRef.current) {
            ghostTooltipArrivalMainRef.current.textContent = arrival.isPlaying
              ? formatSimRealDurationSec(arrival.simRealSecondsTotal)
              : `Paused (${formatSimRealDurationSec(arrival.simRealSecondsTotal)})`;
          }
          if (ghostTooltipArrivalEtaRef.current) {
            ghostTooltipArrivalEtaRef.current.textContent = arrival.isPlaying
              ? `ETA ${formatSimRealDurationSec(arrival.simRealSecondsRemaining)}`
              : `Rem. ${formatSimRealDurationSec(arrival.simRealSecondsRemaining)}`;
          }
          const pct = Math.round(arrival.progress01 * 100);
          if (ghostTooltipProgressFillRef.current) {
            ghostTooltipProgressFillRef.current.style.width = `${pct}%`;
          }
          if (ghostTooltipProgressPctRef.current) {
            ghostTooltipProgressPctRef.current.textContent = `${pct}%`;
          }
          if (ghostTooltipMissionTofRef.current) {
            ghostTooltipMissionTofRef.current.textContent = formatManeuverTofDays(
              arrival.missionTofDays
            );
          }
          if (ghostTooltipMissionRemRef.current) {
            ghostTooltipMissionRemRef.current.textContent = `Rem. ${formatManeuverTofDays(
              arrival.remainingMissionDays
            )}`;
          }
          if (ghostTooltipVelocityRef.current) {
            ghostTooltipVelocityRef.current.textContent = `v_orb ${arrival.orbitalVelocityKmS.toFixed(2)} km/s`;
          }
          if (ghostTooltipDeltaVRef.current) {
            ghostTooltipDeltaVRef.current.textContent = `Δv ${formatManeuverDeltaV(
              arrival.totalDeltaVKmS
            )}`;
          }
          if (ghostTooltipThrustRef.current) {
            const tv = lagrangePathOverlay.thrustVectorSnapshot;
            if (tv.active) {
              ghostTooltipThrustRef.current.textContent = `Δv₀ ${formatManeuverDeltaV(
                tv.departureDeltaVKmS
              )} · ${tv.orientationLabel} (${formatThrustAzimuth(tv.azimuthDeg)})`;
            } else {
              ghostTooltipThrustRef.current.textContent = '—';
            }
          }
          if (ghostTooltipAssistRowRef.current && ghostTooltipAssistTextRef.current) {
            const gaSnap = lagrangePathOverlay.gravityAssistSnapshot;
            if (gaSnap.active) {
              ghostTooltipAssistRowRef.current.style.display = 'flex';
              ghostTooltipAssistTextRef.current.textContent = `${gaSnap.assistRole} · −${formatManeuverDeltaV(
                gaSnap.deltaVSavedKmS
              )} (−${Math.round(gaSnap.deltaVSavedPct)}%)`;
            } else {
              ghostTooltipAssistRowRef.current.style.display = 'none';
            }
          }
          if (ghostTooltipProxRowRef.current && ghostTooltipProxTextRef.current) {
            const proxSnap = lagrangePathOverlay.proximitySnapshot;
            if (proxSnap.active && proxSnap.alertCount > 0) {
              const topAlert = proxSnap.alerts[0];
              const extra = proxSnap.alertCount > 1 ? ` +${proxSnap.alertCount - 1}` : '';
              ghostTooltipProxRowRef.current.style.display = 'flex';
              ghostTooltipProxTextRef.current.textContent = `${topAlert.severityGlyph} ${topAlert.bodyName} · ${formatBufferClearanceKm(
                topAlert.clearanceKm
              )}${extra}`;
              ghostTooltipProxTextRef.current.style.color = topAlert.accentHex;
            } else if (proxSnap.active) {
              ghostTooltipProxRowRef.current.style.display = 'flex';
              ghostTooltipProxTextRef.current.textContent = '● Buffer Clear';
              ghostTooltipProxTextRef.current.style.color = '#6ee7b7';
            } else {
              ghostTooltipProxRowRef.current.style.display = 'none';
            }
          }
        } else {
          gpTooltipEl.style.opacity = '0';
        }
      }

      const velEl = velocityLabelRef.current;
      if (velEl) {
        if (velocityVectorActive && labelsVis) {
          if (velocityTextRef.current) {
            velocityTextRef.current.textContent = `v = ${activeVelocityKmS.toFixed(2)} km/s`;
          }
          _projVec.copy(_velTip);
          _projVec.y += 0.35;
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
              velEl.style.opacity = '1';
              velEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              velEl.style.opacity = '0';
            }
          } else {
            velEl.style.opacity = '0';
          }
        } else {
          velEl.style.opacity = '0';
        }
      }

      // Project compact speed readouts at each planet's arrow tip when All Velocity Vectors is active
      if (builtPlanets.length > 0) {
        const showAllVelLabels = curShowAllVelocityVectors && labelsVis;
        if (!showAllVelLabels) {
          for (let i = 0; i < builtPlanets.length; i++) {
            const el = allVelLabelRefs.current[builtPlanets[i].data.id];
            if (el) el.style.opacity = '0';
          }
        } else {
          // Hide focused planet's duplicate tag if detailed Velocity Vectors label is already visible
          if (velocityVectorActive && focusedPlanet) {
            const fEl = allVelLabelRefs.current[focusedPlanet.data.id];
            if (fEl) fEl.style.opacity = '0';
          }
          for (let i = 0; i < allVelPlanetMetaScratch.length; i++) {
            const meta = allVelPlanetMetaScratch[i];
            const el = allVelLabelRefs.current[meta.id];
            if (!el) continue;
            const txtEl = allVelTextRefs.current[meta.id];
            if (txtEl) {
              txtEl.textContent = formatVelocityKmS(meta.velocityKmS);
              txtEl.style.color = meta.colorHex;
            }
            const tip = allVelocityVectorsOverlay.tipPositions[meta.entryIdx];
            _projVec.set(tip.x, tip.y + 0.25, tip.z).project(camera);
            if (_projVec.z <= 1 && _projVec.z >= -1) {
              const sx = ((_projVec.x + 1) / 2) * cw;
              const sy = ((-_projVec.y + 1) / 2) * ch;
              if (sx >= 28 && sx <= cw - 28 && sy >= 48 && sy <= ch - 60) {
                el.style.opacity = '1';
                el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
              } else {
                el.style.opacity = '0';
              }
            } else {
              el.style.opacity = '0';
            }
          }
        }
      }

      const tidalSnap = tidalForcesOverlay.snapshot;
      const tidalStarEl = tidalStarLabelRef.current;
      if (tidalStarEl) {
        if (tidalSnap.active && labelsVis) {
          if (tidalStarTextRef.current) {
            tidalStarTextRef.current.textContent = `Star Tide · ${tidalSnap.formattedStarAccel}`;
          }
          _projVec.set(tidalSnap.starTipX, tidalSnap.starTipY + 0.25, tidalSnap.starTipZ);
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
              tidalStarEl.style.opacity = '1';
              tidalStarEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              tidalStarEl.style.opacity = '0';
            }
          } else {
            tidalStarEl.style.opacity = '0';
          }
        } else {
          tidalStarEl.style.opacity = '0';
        }
      }

      const tidalMoonEl = tidalMoonLabelRef.current;
      if (tidalMoonEl) {
        if (tidalSnap.active && tidalSnap.hasDominantMoonTip && labelsVis) {
          if (tidalMoonTextRef.current) {
            tidalMoonTextRef.current.textContent = `${tidalSnap.dominantMoonName} Tide · ${tidalSnap.formattedDominantMoonAccel}`;
          }
          _projVec.set(tidalSnap.moonTipX, tidalSnap.moonTipY + 0.25, tidalSnap.moonTipZ);
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
              tidalMoonEl.style.opacity = '1';
              tidalMoonEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              tidalMoonEl.style.opacity = '0';
            }
          } else {
            tidalMoonEl.style.opacity = '0';
          }
        } else {
          tidalMoonEl.style.opacity = '0';
        }
      }

      const ghostThrustSnap = lagrangePathOverlay.thrustVectorSnapshot;
      const ghostThrustEl = ghostThrustLabelRef.current;
      if (ghostThrustEl) {
        if (
          curShowLagrangePath &&
          lagrangePathOverlay.root.visible &&
          ghostThrustSnap.active &&
          labelsVis
        ) {
          if (ghostThrustTextRef.current) {
            ghostThrustTextRef.current.textContent = `Δv₀ ${formatManeuverDeltaV(
              ghostThrustSnap.departureDeltaVKmS
            )} · ${ghostThrustSnap.orientationLabel} ${formatThrustAzimuth(
              ghostThrustSnap.azimuthDeg
            )}`;
          }
          _projVec.copy(ghostThrustSnap.tipWorld);
          _projVec.y += 0.28;
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
              ghostThrustEl.style.opacity = '1';
              ghostThrustEl.style.borderColor = ghostThrustSnap.accentHex;
              ghostThrustEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              ghostThrustEl.style.opacity = '0';
            }
          } else {
            ghostThrustEl.style.opacity = '0';
          }
        } else {
          ghostThrustEl.style.opacity = '0';
        }
      }

      const ghostAssistSnap = lagrangePathOverlay.gravityAssistSnapshot;
      const ghostFlybyEl = ghostFlybyLabelRef.current;
      if (ghostFlybyEl) {
        if (
          curShowLagrangePath &&
          lagrangePathOverlay.root.visible &&
          ghostAssistSnap.active &&
          labelsVis
        ) {
          if (ghostFlybyTextRef.current) {
            ghostFlybyTextRef.current.textContent = `${ghostAssistSnap.assistRole} · −${Math.round(
              ghostAssistSnap.deltaVSavedPct
            )}% Δv (${ghostAssistSnap.deflectionAngleDeg.toFixed(0)}°)`;
          }
          _projVec.copy(ghostAssistSnap.flybyWorld);
          _projVec.y += 0.34;
          _projVec.project(camera);
          if (_projVec.z <= 1 && _projVec.z >= -1) {
            const sx = ((_projVec.x + 1) / 2) * cw;
            const sy = ((-_projVec.y + 1) / 2) * ch;
            if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
              ghostFlybyEl.style.opacity = '1';
              ghostFlybyEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              ghostFlybyEl.style.opacity = '0';
            }
          } else {
            ghostFlybyEl.style.opacity = '0';
          }
        } else {
          ghostFlybyEl.style.opacity = '0';
        }
      }

      // Projected floating 3D callouts over bodies currently inside the ghost path's buffer zone
      const ghostProxSnap = lagrangePathOverlay.proximitySnapshot;
      const ghostProxSlots = ghostProxLabelRefs.current;
      const ghostProxTexts = ghostProxTextRefs.current;
      const showGhostProxLabels =
        curShowLagrangePath &&
        lagrangePathOverlay.root.visible &&
        ghostProxSnap.active &&
        labelsVis;
      for (let i = 0; i < ghostProxSlots.length; i++) {
        const el = ghostProxSlots[i];
        if (!el) continue;
        if (!showGhostProxLabels || i >= ghostProxSnap.alerts.length) {
          el.style.opacity = '0';
          continue;
        }
        const alert = ghostProxSnap.alerts[i];
        const txtEl = ghostProxTexts[i];
        if (txtEl) {
          txtEl.textContent = `${alert.severityGlyph} ${alert.bodyName} · ${formatBufferClearanceKm(
            alert.clearanceKm
          )}`;
          txtEl.style.color = alert.accentHex;
        }
        _projVec.set(
          alert.bodyPos.x,
          alert.bodyPos.y + Math.max(0.45, alert.visualRadius * 1.95),
          alert.bodyPos.z
        );
        _projVec.project(camera);
        if (_projVec.z <= 1 && _projVec.z >= -1) {
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx >= 30 && sx <= cw - 30 && sy >= 44 && sy <= ch - 48) {
            el.style.opacity = '1';
            el.style.borderColor = alert.accentHex;
            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          } else {
            el.style.opacity = '0';
          }
        } else {
          el.style.opacity = '0';
        }
      }

      // Projected 3D labels over active L1 / L2 / L3 Halo Orbit centers
      const showHaloLabelsNow = curShowHaloOrbits && haloOrbitsOverlay.root.visible && labelsVis;
      for (let hi = 0; hi < haloOrbitsOverlay.anchorSnapshots.length; hi++) {
        const snap = haloOrbitsOverlay.anchorSnapshots[hi];
        const hEl = haloLabelRefs.current[snap.pointId];
        if (!hEl) continue;
        if (!showHaloLabelsNow || !snap.visible) {
          hEl.style.opacity = '0';
          continue;
        }
        _projVec.copy(snap.position).project(camera);
        if (_projVec.z <= 1 && _projVec.z >= -1) {
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx >= 28 && sx <= cw - 28 && sy >= 44 && sy <= ch - 48) {
            hEl.style.opacity = '1';
            hEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy - 14).toFixed(1)}px, 0) translate(-50%, -100%)`;
          } else {
            hEl.style.opacity = '0';
          }
        } else {
          hEl.style.opacity = '0';
        }
      }

      const showZodiacLabelsNow = constellationsVis && curShowConstellationLabels;
      if (zodiacOverlay) {
        let best1Dist = Infinity;
        let best2Dist = Infinity;
        let best3Dist = Infinity;
        let best1Name = '';
        let best2Name = '';
        let best3Name = '';

        for (let z = 0; z < zodiacOverlay.labels.length; z++) {
          const zLbl = zodiacOverlay.labels[z];
          const zEl = zodiacLabelRefs.current[zLbl.id];
          if (!constellationsVis) {
            if (zEl) zEl.style.opacity = '0';
            continue;
          }
          _projVec
            .set(
              camera.position.x + zLbl.dir.x * CONSTELLATION_SKY_RADIUS,
              camera.position.y + zLbl.dir.y * CONSTELLATION_SKY_RADIUS,
              camera.position.z + zLbl.dir.z * CONSTELLATION_SKY_RADIUS
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            if (zEl) zEl.style.opacity = '0';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 36 || sx > cw - 36 || sy < 52 || sy > ch - 68) {
            if (zEl) zEl.style.opacity = '0';
            continue;
          }
          const ndcDist = Math.hypot(_projVec.x, _projVec.y);
          if (ndcDist < best1Dist) {
            best3Dist = best2Dist;
            best3Name = best2Name;
            best2Dist = best1Dist;
            best2Name = best1Name;
            best1Dist = ndcDist;
            best1Name = zLbl.name;
          } else if (ndcDist < best2Dist) {
            best3Dist = best2Dist;
            best3Name = best2Name;
            best2Dist = ndcDist;
            best2Name = zLbl.name;
          } else if (ndcDist < best3Dist) {
            best3Dist = ndcDist;
            best3Name = zLbl.name;
          }

          if (zEl) {
            if (!showZodiacLabelsNow) {
              zEl.style.opacity = '0';
            } else {
              const edgeFade =
                ndcDist > 0.78 ? Math.max(0.32, 1 - (ndcDist - 0.78) * 1.8) : 1;
              zEl.style.opacity = edgeFade.toFixed(2);
              zEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            }
          }
        }

        const facingEl = skyOrientationFacingRef.current;
        if (!constellationsVis) {
          lastSkyOrientationText = '';
        } else if (facingEl) {
          let nextOrientation = 'Pan sky to orient';
          if (best1Name) {
            nextOrientation = best2Name
              ? best3Name
                ? `${best1Name} · ${best2Name} · ${best3Name}`
                : `${best1Name} · ${best2Name}`
              : best1Name;
          }
          if (nextOrientation !== lastSkyOrientationText) {
            lastSkyOrientationText = nextOrientation;
            facingEl.textContent = nextOrientation;
          }
        }

        for (let s = 0; s < zodiacOverlay.starLabels.length; s++) {
          const sLbl = zodiacOverlay.starLabels[s];
          const sEl = constellationStarLabelRefs.current[sLbl.id];
          if (!sEl) continue;
          if (!showZodiacLabelsNow) {
            sEl.style.opacity = '0';
            continue;
          }
          _projVec
            .set(
              camera.position.x + sLbl.dir.x * CONSTELLATION_SKY_RADIUS,
              camera.position.y + sLbl.dir.y * CONSTELLATION_SKY_RADIUS,
              camera.position.z + sLbl.dir.z * CONSTELLATION_SKY_RADIUS
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            sEl.style.opacity = '0';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 32 || sx > cw - 48 || sy < 48 || sy > ch - 64) {
            sEl.style.opacity = '0';
            continue;
          }
          const starNdcDist = Math.hypot(_projVec.x, _projVec.y);
          const starFade =
            starNdcDist > 0.72 ? Math.max(0.28, 1 - (starNdcDist - 0.72) * 1.9) : 0.96;
          sEl.style.opacity = starFade.toFixed(2);
          sEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(8px, -50%)`;
        }
      }

      const showCelestialMarkersNow = celestialSphereVis && hudLabelsAllowed;
      if (celestialSphereOverlay) {
        for (let m = 0; m < celestialSphereOverlay.markers.length; m++) {
          const marker = celestialSphereOverlay.markers[m];
          const mEl = celestialMarkerRefs.current[marker.id];
          if (!mEl) continue;
          if (!showCelestialMarkersNow) {
            mEl.style.opacity = '0';
            continue;
          }
          _projVec
            .set(
              camera.position.x + marker.dir.x * CELESTIAL_SPHERE_RADIUS,
              camera.position.y + marker.dir.y * CELESTIAL_SPHERE_RADIUS,
              camera.position.z + marker.dir.z * CELESTIAL_SPHERE_RADIUS
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            mEl.style.opacity = '0';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 28 || sx > cw - 28 || sy < 48 || sy > ch - 64) {
            mEl.style.opacity = '0';
            continue;
          }
          mEl.style.opacity = '1';
          mEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }

      // Project interactive 3D Star Cluster navigational star labels (zero React re-renders)
      if (starClusterLayer) {
        const showClusterLabelsNow =
          curStarClusterView && curShowStarClusterLabels && smoothedClusterOpacity > 0.08;
        const clusterNodesList = starClusterLayer.getNodes();
        for (let c = 0; c < clusterNodesList.length; c++) {
          const node = clusterNodesList[c];
          const cEl = starClusterLabelRefs.current[node.star.id];
          if (!cEl) continue;

          const isSelected = curSelectedClusterStarId === node.star.id;
          const isFilteredMatch =
            curClusterVisibleIds === null || curClusterVisibleIds.has(node.star.id);
          // Show labels for selected star, simulatable systems, and the closest/filtered neighbors
          const allowLabel =
            showClusterLabelsNow &&
            !node.isCurrentOrigin &&
            (isSelected ||
              (isFilteredMatch &&
                (Boolean(node.star.linkedSystemId) ||
                  node.distanceFromOriginLy <= 26 ||
                  (curClusterVisibleIds !== null && curClusterVisibleIds.size <= 18))));

          if (!allowLabel) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }

          _projVec.set(node.sceneX, node.sceneY + 2.8, node.sceneZ).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 42 || sx > cw - 42 || sy < 56 || sy > ch - 76) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }

          const op = (isSelected ? 1 : node.star.linkedSystemId ? 0.94 : 0.78) * smoothedClusterOpacity;
          cEl.style.opacity = op.toFixed(2);
          cEl.style.pointerEvents = 'auto';
          cEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Project interactive 3D Galactic & Local Group labels (zero React re-renders)
      if (galacticLayer) {
        const showGalacticLabels =
          curGalaxyView &&
          hudLabelsAllowed &&
          smoothedGalaxyOpacity > 0.1;
        const isMilkyWayMode = curGalaxyScaleMode === 'milky-way';

        // Milky Way Landmarks (suppress landmark label when its linked black hole is actively selected)
        const selectedBhLinkedLandmarkId =
          curGalaxyLayerOptions.showBlackHoles && curSelectedBlackHoleId
            ? MILKY_WAY_BLACK_HOLES.find((b) => b.id === curSelectedBlackHoleId)
                ?.linkedLandmarkId ?? null
            : null;
        for (let i = 0; i < MILKY_WAY_LANDMARKS.length; i++) {
          const lm = MILKY_WAY_LANDMARKS[i];
          const el = mwLandmarkLabelRefs.current[lm.id];
          if (!el) continue;
          if (
            !showGalacticLabels ||
            !isMilkyWayMode ||
            selectedBhLinkedLandmarkId === lm.id
          ) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          if (!galacticLayer.getLandmarkPosition(lm.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          _projVec.set(_galaxyWorldPos.x, _galaxyWorldPos.y + 3.2, _galaxyWorldPos.z).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 40 || sx > cw - 40 || sy < 52 || sy > ch - 72) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const isSel = curSelectedLandmarkId === lm.id;
          const isSol = lm.category === 'solar-system';
          el.style.opacity = ((isSel || isSol ? 1.0 : 0.86) * smoothedGalaxyOpacity).toFixed(2);
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }

        // Milky Way Public-Domain Black Holes (Gaia DR4, Chandra, Hubble IMBH)
        for (let i = 0; i < MILKY_WAY_BLACK_HOLES.length; i++) {
          const bh = MILKY_WAY_BLACK_HOLES[i];
          const el = mwBlackHoleLabelRefs.current[bh.id];
          if (!el) continue;
          const isSelBh = curSelectedBlackHoleId === bh.id;
          // Avoid overlapping Sgr A* & Omega Cen landmark labels unless directly selected as a black hole
          const suppressDuplicate = Boolean(bh.linkedLandmarkId) && !isSelBh;
          if (
            !showGalacticLabels ||
            !isMilkyWayMode ||
            !curGalaxyLayerOptions.showBlackHoles ||
            suppressDuplicate
          ) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          if (!galacticLayer.getBlackHolePosition(bh.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          _projVec.set(_galaxyWorldPos.x, _galaxyWorldPos.y + 3.0, _galaxyWorldPos.z).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 38 || sx > cw - 38 || sy < 50 || sy > ch - 70) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          el.style.opacity = ((isSelBh ? 1.0 : 0.88) * smoothedGalaxyOpacity).toFixed(2);
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }

        // Milky Way Spiral Arm Guides
        for (let i = 0; i < MILKY_WAY_SPIRAL_ARMS.length; i++) {
          const arm = MILKY_WAY_SPIRAL_ARMS[i];
          const el = mwArmLabelRefs.current[arm.id];
          if (!el) continue;
          if (!showGalacticLabels || !isMilkyWayMode || !curGalaxyLayerOptions.showArmLabels) {
            el.style.opacity = '0';
            continue;
          }
          if (!galacticLayer.getArmLabelPosition(arm.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            continue;
          }
          _projVec.set(_galaxyWorldPos.x, _galaxyWorldPos.y + 1.5, _galaxyWorldPos.z).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 48 || sx > cw - 48 || sy < 56 || sy > ch - 76) {
            el.style.opacity = '0';
            continue;
          }
          el.style.opacity = (0.72 * smoothedGalaxyOpacity).toFixed(2);
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }

        // Local Group & Neighboring Galaxies (all matching galaxies remain clickable in 3D)
        const isLocalGroupMode = curGalaxyScaleMode === 'local-group' && !curEnteredGalaxyId;
        const isCosmicWebMode = curGalaxyScaleMode === 'cosmic-web' && !curEnteredGalaxyId;
        const galNodes = galacticLayer.getGalaxyNodes();
        const hoveredGal = hoveredGalacticTargetRef.current;
        const hoveredGalId = hoveredGal?.kind === 'galaxy' ? hoveredGal.id : null;
        for (let i = 0; i < galNodes.length; i++) {
          const node = galNodes[i];
          const el = galaxyLabelRefs.current[node.galaxy.id];
          if (!el) continue;
          if (!showGalacticLabels || !isLocalGroupMode) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const isSel = curSelectedGalaxyId === node.galaxy.id;
          const isHov = hoveredGalId === node.galaxy.id;
          const isMatch =
            curGalaxyVisibleIds === null ||
            curGalaxyVisibleIds.has(node.galaxy.id) ||
            node.isMilkyWay;
          const isPrimary = _GALAXY_PRIMARY_LABEL_IDS.has(node.galaxy.id);
          const showThisGalaxy = isSel || isHov || isMatch;

          if (!showThisGalaxy) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }

          if (!galacticLayer.getGalaxyPosition(node.galaxy.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          _projVec
            .set(
              _galaxyWorldPos.x,
              _galaxyWorldPos.y + Math.max(3.6, node.visualRadius * 0.72),
              _galaxyWorldPos.z
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 36 || sx > cw - 36 || sy < 48 || sy > ch - 68) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const baseOp =
            isSel || isHov
              ? 1.0
              : node.isMilkyWay || node.galaxy.id === 'gal-andromeda'
                ? 0.96
                : isPrimary
                  ? 0.84
                  : 0.68;
          const op = baseOp * smoothedGalaxyOpacity;
          el.style.opacity = op.toFixed(2);
          el.style.zIndex = isHov ? '25' : isSel ? '20' : isPrimary ? '10' : '5';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }

        // Deep-Inside Galaxy Interior Objects (clickable SMBH, nebulae, clusters, remnants, asteroid belts)
        const interiorObjs = galacticLayer.getInteriorObjects();
        const hoveredIntId = hoveredGal?.kind === 'galaxy-interior-object' ? hoveredGal.id : null;
        for (let i = 0; i < interiorObjs.length; i++) {
          const obj = interiorObjs[i];
          const el = galaxyInteriorLabelRefs.current[obj.id];
          if (!el) continue;
          if (!showGalacticLabels || !curEnteredGalaxyId) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          if (!galacticLayer.getInteriorObjectPosition(obj.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          _projVec
            .set(
              _galaxyWorldPos.x,
              _galaxyWorldPos.y + Math.max(2.6, obj.visualRadius * 0.85),
              _galaxyWorldPos.z
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 36 || sx > cw - 36 || sy < 48 || sy > ch - 68) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const isSel = curSelectedInteriorObjectId === obj.id;
          const isHov = hoveredIntId === obj.id;
          el.style.opacity = ((isSel || isHov ? 1.0 : 0.9) * smoothedGalaxyOpacity).toFixed(2);
          el.style.zIndex = isHov ? '28' : isSel ? '24' : '12';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }

        // Laniakea & Cosmic Web 3D Labels (Superclusters, Clusters, Voids, JWST Horizon)
        const cwNodes = galacticLayer.getCosmicWebNodes();
        const hoveredCwId = hoveredGal?.kind === 'cosmic-web' ? hoveredGal.id : null;
        for (let i = 0; i < cwNodes.length; i++) {
          const node = cwNodes[i];
          const el = cosmicWebLabelRefs.current[node.record.id];
          if (!el) continue;
          const isSel = curSelectedCosmicWebId === node.record.id;
          const isHov = hoveredCwId === node.record.id;
          const hiddenVoid =
            node.record.category === 'void' && !curGalaxyLayerOptions.showCosmicVoids && !isSel;
          const isMatch =
            curCosmicWebVisibleIds === null ||
            curCosmicWebVisibleIds.has(node.record.id) ||
            node.isOrigin;
          if (!showGalacticLabels || !isCosmicWebMode || hiddenVoid || (!isSel && !isHov && !isMatch)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          if (!galacticLayer.getCosmicWebPosition(node.record.id, _galaxyWorldPos)) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          _projVec
            .set(
              _galaxyWorldPos.x,
              _galaxyWorldPos.y + Math.max(6.0, node.visualRadius * 0.78),
              _galaxyWorldPos.z
            )
            .project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 38 || sx > cw - 38 || sy < 48 || sy > ch - 68) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const baseOp =
            isSel || isHov
              ? 1.0
              : node.isOrigin || node.record.category === 'supercluster' || node.record.category === 'jwst-horizon'
                ? 0.92
                : 0.78;
          el.style.opacity = (baseOp * smoothedGalaxyOpacity).toFixed(2);
          el.style.zIndex = isHov ? '25' : isSel ? '20' : node.record.category === 'supercluster' ? '12' : '6';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Update projected Orbital Resonance midpoint indicators (zero React re-renders!)
      if (orbitalResonanceOverlay) {
        const showResNow = resonancesVis && curShowResonanceLabels;
        for (let r = 0; r < orbitalResonanceOverlay.pairs.length; r++) {
          const snap = orbitalResonanceOverlay.pairs[r];
          const rEl = resonanceLabelRefs.current[snap.id];
          if (!rEl) continue;
          if (!showResNow || snap.intensity <= 0.14) {
            rEl.style.opacity = '0';
            continue;
          }
          _projVec.set(snap.midX, snap.midY + 0.7, snap.midZ).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            rEl.style.opacity = '0';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 44 || sx > cw - 44 || sy < 52 || sy > ch - 68) {
            rEl.style.opacity = '0';
            continue;
          }
          const sepEl = resonanceSepRefs.current[snap.id];
          if (sepEl) {
            sepEl.textContent = `Δ${snap.separationDeg.toFixed(1)}°`;
          }
          rEl.style.opacity = String(THREE.MathUtils.clamp(snap.intensity * 1.15, 0, 1));
          rEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Update projected Orbital Resonance Map arc-apex ratio badges (zero React re-renders!)
      if (resonanceMapOverlay) {
        const showMapNow = resonanceMapVis && curShowResonanceLabels;
        for (let r = 0; r < resonanceMapOverlay.pairs.length; r++) {
          const snap = resonanceMapOverlay.pairs[r];
          const mEl = resonanceMapLabelRefs.current[snap.id];
          if (!mEl) continue;
          if (!showMapNow || snap.emphasis <= 0.05) {
            mEl.style.opacity = '0';
            mEl.style.pointerEvents = 'none';
            continue;
          }
          _projVec.set(snap.apexX, snap.apexY + 0.55, snap.apexZ).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            mEl.style.opacity = '0';
            mEl.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 44 || sx > cw - 44 || sy < 56 || sy > ch - 72) {
            mEl.style.opacity = '0';
            mEl.style.pointerEvents = 'none';
            continue;
          }
          mEl.style.opacity = String(THREE.MathUtils.clamp(snap.emphasis * 0.96, 0.2, 0.98));
          mEl.style.pointerEvents = 'auto';
          mEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Update projected Orbital Resonance Chains clickable dashed-link ratio badges (zero React re-renders!)
      if (resonanceChainOverlay) {
        const showChainBadgesNow = resonanceChainsVis && curShowResonanceLabels;
        for (let c = 0; c < resonanceChainOverlay.links.length; c++) {
          const snap = resonanceChainOverlay.links[c];
          const cEl = resonanceChainLabelRefs.current[snap.id];
          if (!cEl) continue;
          if (!showChainBadgesNow || !snap.visible || snap.emphasis <= 0.1) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }
          _projVec.set(snap.midX, snap.midY + 0.55, snap.midZ).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 44 || sx > cw - 44 || sy < 56 || sy > ch - 72) {
            cEl.style.opacity = '0';
            cEl.style.pointerEvents = 'none';
            continue;
          }
          cEl.style.opacity = String(THREE.MathUtils.clamp(snap.emphasis * 0.98, 0.22, 1.0));
          cEl.style.pointerEvents = 'auto';
          cEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      // Update projected Collision Proximity distance readout markers (zero React re-renders!)
      if (collisionProximityOverlay) {
        const showProxNow = collisionProximityVis && curShowResonanceLabels;
        for (let p = 0; p < collisionProximityOverlay.pairs.length; p++) {
          const snap = collisionProximityOverlay.pairs[p];
          const pEl = proximityLabelRefs.current[snap.id];
          if (!pEl) continue;
          if (!showProxNow || !snap.active || snap.opacity <= 0.08) {
            pEl.style.opacity = '0';
            pEl.style.pointerEvents = 'none';
            continue;
          }
          _projVec.set(snap.midX, snap.midY + 0.55, snap.midZ).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            pEl.style.opacity = '0';
            pEl.style.pointerEvents = 'none';
            continue;
          }
          const sx = ((_projVec.x + 1) / 2) * cw;
          const sy = ((-_projVec.y + 1) / 2) * ch;
          if (sx < 44 || sx > cw - 44 || sy < 56 || sy > ch - 72) {
            pEl.style.opacity = '0';
            pEl.style.pointerEvents = 'none';
            continue;
          }
          pEl.style.borderColor = snap.cssHex;
          const dotEl = proximityDotRefs.current[snap.id];
          if (dotEl) dotEl.style.backgroundColor = snap.cssHex;
          const distEl = proximityDistRefs.current[snap.id];
          if (distEl) {
            distEl.textContent = snap.formattedDistance;
            distEl.style.color = snap.cssHex;
          }
          const hillEl = proximityHillRefs.current[snap.id];
          if (hillEl) {
            hillEl.textContent =
              snap.hillRatio < 100
                ? `${snap.hillRatio.toFixed(1)} R_H`
                : `${Math.round(snap.hillRatio)} R_H`;
          }
          pEl.style.opacity = String(THREE.MathUtils.clamp(snap.opacity, 0.25, 0.98));
          pEl.style.pointerEvents = 'auto';
          pEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      } // end if (!isXrPresenting) DOM label projection

      // Sort detected active eclipses (focused planet first, then central alignment)
      if (frameEclipses.length > 1) {
        frameEclipses.sort((a, b) => {
          const aFocused = curFocus === a.planetId ? 0 : 1;
          const bFocused = curFocus === b.planetId ? 0 : 1;
          if (aFocused !== bFocused) return aFocused - bFocused;
          const aActive = a.status === 'active' ? 0 : 1;
          const bActive = b.status === 'active' ? 0 : 1;
          if (aActive !== bActive) return aActive - bActive;
          return a.impactParam - b.impactParam;
        });
      }
      const eclipseSignature =
        frameEclipses.length > 0 ? frameEclipses.map((e) => e.id).join('|') : '';

      // Throttled telemetry push (~10Hz), or immediate on active eclipse transition / epoch jump
      const nowMs = performance.now();
      const telemetryStateChanged =
        lastTelemetryPush === 0 ||
        shouldResetTrails ||
        eclipseSignature !== lastEclipseSignature ||
        curSys.id !== lastPushedSystemId ||
        curFocus !== lastPushedFocusId ||
        curMoonFocus !== lastPushedMoonId ||
        Math.abs(simDays - lastPushedSimDays) > 1e-7;
      if (
        telemetryStateChanged &&
        (lastTelemetryPush === 0 ||
          shouldResetTrails ||
          eclipseSignature !== lastEclipseSignature ||
          curSys.id !== lastPushedSystemId ||
          curFocus !== lastPushedFocusId ||
          curMoonFocus !== lastPushedMoonId ||
          nowMs - lastTelemetryPush >= 100)
      ) {
        lastTelemetryPush = nowMs;
        lastEclipseSignature = eclipseSignature;
        lastPushedSimDays = simDays;
        lastPushedSystemId = curSys.id;
        lastPushedFocusId = curFocus;
        lastPushedMoonId = curMoonFocus;
        pushTelemetry(simDays, { ...liveTelemetry }, frameEclipses);
        if (curParallaxView && observerPlanet && pushParallax) {
          pushParallax({
            observerId: observerPlanet.id,
            observerName: observerPlanet.name,
            observerDistanceAU: observerDistAU,
            observerSemiMajorAU: observerPlanet.semiMajorAxisAU,
            orbitalPeriodDays: observerPlanet.orbitalPeriodDays,
            stars: parallaxStarTelemetry.map((s) => ({ ...s })),
          });
        }
        if (nowMs - lastResonanceUiSync >= 140) {
          lastResonanceUiSync = nowMs;
          if (resonancesVis && orbitalResonanceOverlay) {
            const activeList = orbitalResonanceOverlay.pairs
              .filter((p) => p.intensity > 0.14)
              .sort((a, b) => a.separationDeg - b.separationDeg)
              .map((p) => ({ ...p }));
            setActiveResonances((prev) =>
              prev.length === 0 && activeList.length === 0 ? prev : activeList
            );
          } else {
            setActiveResonances((prev) => (prev.length === 0 ? prev : []));
          }
          if (collisionProximityVis && collisionProximityOverlay) {
            const proxList = collisionProximityOverlay.pairs
              .filter((p) => p.active)
              .sort((a, b) => a.hillRatio - b.hillRatio)
              .map((p) => ({ ...p }));
            setActiveProximities((prev) =>
              prev.length === 0 && proxList.length === 0 ? prev : proxList
            );
          } else {
            setActiveProximities((prev) => (prev.length === 0 ? prev : []));
          }
          if (curShowTidalForces && tidalForcesOverlay.snapshot.active) {
            setTidalTelemetry({ ...tidalForcesOverlay.snapshot });
          } else {
            setTidalTelemetry((prev) => (prev === null ? prev : null));
          }
          if (
            curShowLagrangePath &&
            lagrangePathOverlay.root.visible &&
            lagrangePathOverlay.proximitySnapshot.active
          ) {
            const nextAlerts = lagrangePathOverlay.proximitySnapshot.alerts.slice(0, 4);
            setGhostBufferAlerts((prev) =>
              prev.length === 0 && nextAlerts.length === 0 ? prev : nextAlerts
            );
          } else {
            setGhostBufferAlerts((prev) => (prev.length === 0 ? prev : []));
          }

          if (propsRef.current.onLagrangeThresholdEntries) {
            if (
              curShowLagrangePath &&
              lagrangePathOverlay.root.visible &&
              lagrangePathPlanet &&
              lagrangePathRScene > 0.25
            ) {
              propsRef.current.onLagrangeThresholdEntries(latestLagrangeThresholdEntries);
            } else if (curShowLagrangePath) {
              propsRef.current.onLagrangeThresholdEntries([]);
            }
          }
        }
      }

      // When presenting in WebXR, renderer.setAnimationLoop drives tick() at headset refresh rate
      if (!isXrPresenting) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    }

    // Unified WebXR Controller, Hand-Pinch & Gaze-Pinch Interaction (Vision Pro, Android XR, Meta Quest)
    // Listens directly on XRSession `selectstart`/`selectend` so ANY input source works (including
    // Apple Vision Pro transient-pointer pinches landing in slots 2/3 when hands occupy slots 0/1).
    // Quick tap (< 3 cm, < 400 ms) selects (in-headset 3D menu first, then galaxy/body/AR surface).
    // Dragging moves the view (1 hand) or scales/zooms (2 hands). Grip/squeeze resets overview.
    const onXrControllerSqueeze = () => {
      if (!renderer.xr.isPresenting) return;
      const nowMs = performance.now();
      if (nowMs - lastXrSqueezeTimestampMs < 180) return;
      lastXrSqueezeTimestampMs = nowMs;

      propsRef.current.onSelectBody(null);
      const isGalView = propsRef.current.displaySettings.galaxyView;
      const galScale = propsRef.current.galaxyScaleMode ?? 'milky-way';
      if (activeXrMode === 'ar') {
        const activeRadius = getActiveSpatialOuterRadius(
          propsRef.current.system.orreryOuterRadius,
          isGalView,
          galScale
        );
        arCurrentDiameterMeters = getArScalePreset(
          propsRef.current.displaySettings.arScalePreset
        ).diameterMeters;
        const arPose = computeArTabletopRigPose(
          activeRadius,
          propsRef.current.displaySettings.arScalePreset,
          activeXrRefSpaceType
        );
        lastArSpatialRadius = activeRadius;
        xrRig.scale.setScalar(arPose.invScale);
        xrRig.position.set(arPose.rigPos[0], arPose.rigPos[1], arPose.rigPos[2]);
        xrRig.rotation.set(0, 0, 0);
        emitWebXrStatus({ arSurfacePlaced: false });
        xrManualOffset = false;
        return;
      }
      if (isGalView) {
        if (galScale === 'milky-way') {
          xrRig.position.set(0, 148, 198);
        } else if (galScale === 'cosmic-web') {
          xrRig.position.set(92, 445, 610);
        } else {
          xrRig.position.set(62, 415, 575);
        }
      } else {
        const defPos = propsRef.current.system.defaultCameraPos;
        xrRig.position.set(defPos[0], defPos[1], defPos[2]);
      }
      xrRig.rotation.set(0, computeVrRigYawRadians(xrRig.position, { x: 0, z: 0 }), 0);
      xrManualOffset = false;
    };

    const performXrTapSelection = (rayOrigin: THREE.Vector3, rayDir: THREE.Vector3) => {
      if (!renderer.xr.isPresenting) return;
      xrRaycaster.ray.origin.copy(rayOrigin);
      xrRaycaster.ray.direction.copy(rayDir).normalize();

      // 1. Check in-headset 3D floating menu FIRST so tapping menu buttons never picks planets behind them
      const menuMeshes = xrSpatialMenu.getInteractiveMeshes();
      if (menuMeshes.length > 0) {
        xrSpatialMenu.root.updateMatrixWorld(true);
        xrRaycaster.layers.enableAll();
        const menuHits = xrRaycaster.intersectObjects(menuMeshes, false);
        xrRaycaster.layers.set(1);
        if (menuHits.length > 0) {
          const action = xrSpatialMenu.resolveActionFromHit(menuHits[0].object);
          if (action) {
            xrSpatialMenu.flashAction(action);
            if (action === 'toggle-menu') {
              xrSpatialMenu.toggleOpen();
            } else if (action === 'reset-view') {
              onXrControllerSqueeze();
            } else if (action === 'exit') {
              void activeXrSession?.end().catch(() => {});
            } else {
              propsRef.current.onXrMenuAction?.(action);
            }
          }
          // Always intercept hits on the floating 3D menu or its backdrop
          return;
        }
      }

      // 2. In Galaxy / Local Group view, support direct XR gaze-pinch & controller picking of galaxies, landmarks, and black holes
      if (propsRef.current.displaySettings.galaxyView && galacticLayer) {
        const curScale = propsRef.current.galaxyScaleMode ?? 'milky-way';
        const showBh = propsRef.current.galaxyLayerOptions?.showBlackHoles ?? true;
        const galTargets = galacticLayer.getPickTargets(curScale, showBh);
        xrRaycaster.layers.enableAll();
        const galHits = xrRaycaster.intersectObjects(galTargets, false);
        xrRaycaster.layers.set(1);
        if (galHits.length > 0) {
          const ud = galHits[0].object.userData as { kind?: string; id?: string } | undefined;
          if (ud?.id) {
            if (ud.kind === 'galaxy') {
              propsRef.current.onSelectGalaxy?.(ud.id);
            } else if (ud.kind === 'black-hole') {
              propsRef.current.onSelectBlackHole?.(ud.id);
            } else if (ud.kind === 'cosmic-web') {
              propsRef.current.onSelectCosmicWeb?.(ud.id);
            } else if (ud.kind === 'landmark') {
              propsRef.current.onSelectLandmark?.(ud.id);
            }
            return;
          }
        }
      }

      // 3. Pick planets & host stars (VR fly-to, AR inspect)
      const hits = xrRaycaster.intersectObjects(rayTargets, false);
      if (hits.length > 0) {
        const bodyId = hits[0].object.userData?.bodyId as string | undefined;
        if (!bodyId) return;

        propsRef.current.onSelectBody(bodyId);
        // In AR passthrough keep the holographic system anchored in physical space
        if (activeXrMode === 'ar') {
          return;
        }

        const targetPlanet = builtPlanets.find((bp) => bp.data.id === bodyId);
        if (targetPlanet) {
          const offsetDist = Math.max(4.5, targetPlanet.data.visualRadius * 4.8);
          const px = targetPlanet.root.position.x;
          const py = targetPlanet.root.position.y;
          const pz = targetPlanet.root.position.z;
          const radialLen = Math.hypot(px, pz) || 1;
          xrRig.position.set(
            px + (px / radialLen) * offsetDist,
            py + offsetDist * 0.28,
            pz + (pz / radialLen) * offsetDist
          );
          xrRig.rotation.set(0, computeVrRigYawRadians(xrRig.position, { x: px, z: pz }), 0);
          xrManualOffset = false;
        } else if (builtStar && bodyId === builtStar.data.id) {
          const starDist = Math.max(12, builtStar.data.visualRadius * 5.2);
          xrRig.position.set(0, starDist * 0.35, starDist);
          xrRig.rotation.set(0, computeVrRigYawRadians(xrRig.position, { x: 0, z: 0 }), 0);
          xrManualOffset = false;
        }
        return;
      }

      // 4. In AR passthrough, selecting while surface reticle is visible anchors the star system or galaxy map onto the detected plane
      if (activeXrMode === 'ar' && arReticle.root.visible) {
        _arHitPos.setFromMatrixPosition(arReticle.root.matrix);
        const invScale = Math.max(1e-3, xrRig.scale.x);
        // Lift the host star / galactic core 0.22m above the detected tabletop/floor surface so planets and disks clear cleanly
        _arAnchorVec
          .set(_arHitPos.x, _arHitPos.y + 0.22, _arHitPos.z)
          .multiplyScalar(invScale)
          .applyQuaternion(xrRig.quaternion)
          .negate();
        xrRig.position.copy(_arAnchorVec);
        emitWebXrStatus({ arSurfacePlaced: true });
        return;
      }

      // 5. Lowest-priority pick in VR: pick a real HYG background star if nothing foreground was hit
      if (activeXrMode !== 'ar' && propsRef.current.onSelectHygStar) {
        const pickedStar = pickHygStarFromWorldRay(xrRaycaster.ray.direction, 2.2);
        propsRef.current.onSelectHygStar(pickedStar);
      }
    };

    const computeInputSourceWorldRay = (
      inputSource: XRInputSource,
      frame: XRFrame | null | undefined,
      outOrigin: THREE.Vector3,
      outDir: THREE.Vector3,
      outLocalPos: THREE.Vector3
    ): boolean => {
      const refSpace = renderer.xr.getReferenceSpace();
      if (!frame || !refSpace || !inputSource.targetRaySpace) return false;
      const pose = frame.getPose(inputSource.targetRaySpace, refSpace);
      if (!pose) return false;

      xrRig.updateMatrixWorld(true);
      _xrPinchLocalPoseMat.fromArray(pose.transform.matrix);
      outLocalPos.set(
        pose.transform.position.x,
        pose.transform.position.y,
        pose.transform.position.z
      );
      _xrPinchWorldMat.multiplyMatrices(xrRig.matrixWorld, _xrPinchLocalPoseMat);
      outOrigin.setFromMatrixPosition(_xrPinchWorldMat);
      _xrMat4.identity().extractRotation(_xrPinchWorldMat);
      outDir.set(0, 0, -1).applyMatrix4(_xrMat4).normalize();
      return true;
    };

    const onXrSessionSelectStart = (event: XRInputSourceEvent) => {
      if (!renderer.xr.isPresenting) return;
      const src = event.inputSource;
      if (!canXrInputSourceSelect(src)) return;

      const startLocalPos = new THREE.Vector3();
      const startRayOrigin = new THREE.Vector3();
      const startRayDir = new THREE.Vector3(0, 0, -1);
      const hasValidPose = computeInputSourceWorldRay(
        src,
        event.frame,
        startRayOrigin,
        startRayDir,
        startLocalPos
      );

      activeXrPinches.set(src, {
        inputSource: src,
        startTimeMs: performance.now(),
        startLocalPos,
        lastLocalPos: startLocalPos.clone(),
        maxMoveMeters: 0,
        startRayOrigin,
        startRayDir,
        hasDragged: activeXrPinches.size > 0, // second simultaneous pinch starts scaling, never taps
        hasValidPose,
      });

      if (activeXrPinches.size >= 2) {
        for (const p of activeXrPinches.values()) {
          p.hasDragged = true;
        }
        twoHandInitialDistMeters = null;
        twoHandPrevDistMeters = null;
        twoHandInitialArDiameterMeters = arCurrentDiameterMeters;
      }
    };

    const onXrSessionSelectEnd = (event: XRInputSourceEvent) => {
      const src = event.inputSource;
      const pinch = activeXrPinches.get(src);
      activeXrPinches.delete(src);

      if (activeXrPinches.size < 2) {
        twoHandInitialDistMeters = null;
        twoHandPrevDistMeters = null;
      }

      if (!pinch || !renderer.xr.isPresenting) return;

      const endLocalPos = pinch.lastLocalPos.clone();
      const refSpace = renderer.xr.getReferenceSpace();
      if (event.frame && refSpace && src.targetRaySpace) {
        const endPose = event.frame.getPose(src.targetRaySpace, refSpace);
        if (endPose) {
          endLocalPos.set(
            endPose.transform.position.x,
            endPose.transform.position.y,
            endPose.transform.position.z
          );
          if (!pinch.hasValidPose) {
            computeInputSourceWorldRay(
              src,
              event.frame,
              pinch.startRayOrigin,
              pinch.startRayDir,
              pinch.startLocalPos
            );
            pinch.hasValidPose = true;
          }
        }
      }

      const durationMs = performance.now() - pinch.startTimeMs;
      const gesture = classifyXrPinchGesture(
        pinch.startLocalPos,
        endLocalPos,
        durationMs,
        pinch.maxMoveMeters
      );

      if (!pinch.hasDragged && gesture === 'tap' && pinch.hasValidPose) {
        performXrTapSelection(pinch.startRayOrigin, pinch.startRayDir);
      }
    };

    const onXrSessionSqueezeStart = () => {
      onXrControllerSqueeze();
    };

    for (let i = 0; i < xrControllers.length; i++) {
      xrControllers[i].addEventListener('squeezestart', onXrControllerSqueeze);
    }

    const restoreOpaqueSpaceBackdrop = () => {
      scene.background = defaultSpaceBgColor;
      scene.fog = defaultSpaceFog;
      renderer.setClearColor(0x05070d, 1);
      starfield.visible = !hygStarSky.isLoaded();
    };

    const applyTransparentArBackdrop = () => {
      scene.background = null;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);
      starfield.visible = false;
      hygStarSky.root.visible = false;
      realSkySphere.root.visible = false;
      vrEnvironmentDome.root.visible = false;
    };

    const detachActiveSessionListeners = (session: XRSession) => {
      session.removeEventListener('end', handleXrSessionEnd);
      session.removeEventListener('selectstart', onXrSessionSelectStart);
      session.removeEventListener('selectend', onXrSessionSelectEnd);
      session.removeEventListener('squeezestart', onXrSessionSqueezeStart);
    };

    const attachActiveSessionListeners = (session: XRSession) => {
      session.addEventListener('end', handleXrSessionEnd);
      session.addEventListener('selectstart', onXrSessionSelectStart);
      session.addEventListener('selectend', onXrSessionSelectEnd);
      session.addEventListener('squeezestart', onXrSessionSqueezeStart);
    };

    const applyPreferredXrFrameRate = (session: XRSession) => {
      const extSession = session as XRSession & {
        supportedFrameRates?: Float32Array | number[];
        updateTargetFrameRate?: (rate: number) => Promise<void>;
      };
      const targetRate = selectXrTargetFrameRate(extSession.supportedFrameRates);
      if (targetRate !== null && typeof extSession.updateTargetFrameRate === 'function') {
        void extSession.updateTargetFrameRate(targetRate).catch(() => {
          // Ignore runtimes that disallow dynamic frame rate changes
        });
      }
    };

    const handleXrSessionEnd = () => {
      if (arHitTestSource) {
        try {
          arHitTestSource.cancel();
        } catch {
          // Ignore cancel errors on already-ended sessions
        }
        arHitTestSource = null;
      }
      arHitTestRequested = false;
      currentXrFrame = null;
      activeXrPinches.clear();
      twoHandInitialDistMeters = null;
      twoHandPrevDistMeters = null;

      if (activeXrSession) {
        detachActiveSessionListeners(activeXrSession);
        activeXrSession = null;
      }
      activeXrMode = 'none';
      renderer.setAnimationLoop(null);
      for (let i = 0; i < xrRays.length; i++) {
        xrRays[i].root.visible = false;
      }
      xrSpatialMenu.setOpen(false);
      xrSpatialMenu.root.visible = false;
      xrSpatialMenu.resetFollowPose();
      arReticle.root.visible = false;
      xrManualOffset = false;

      // Restore full desktop texture cap if Smooth mode capped textures during XR
      if (xrSmoothTextureCapApplied) {
        xrSmoothTextureCapApplied = false;
        setXrMaxTextureWidthCap(null);
        realSkySphere.setTextureWidthCap(null);
        albedoManager.setMaxTextureWidthCap(null);
      }

      if (!disposed) {
        restoreOpaqueSpaceBackdrop();
        xrRig.scale.set(1, 1, 1);
        xrRig.position.set(0, 0, 0);
        xrRig.rotation.set(0, 0, 0);
        camera.position.copy(savedDesktopCamPos);
        camera.quaternion.copy(savedDesktopCamQuat);
        controls.target.copy(savedDesktopTarget);
        controls.enabled = true;
        controls.update();
        onResize();
        emitWebXrStatus({
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          arHitTestActive: false,
          arSurfacePlaced: false,
          errorMessage: null,
          noticeMessage: null,
        });

        if (isSoftwareGl) {
          renderer.render(scene, camera);
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };

    const bindXrSessionWithFallback = async (
      session: XRSession
    ): Promise<'local-floor' | 'local'> => {
      try {
        renderer.xr.setReferenceSpaceType('local-floor');
        await renderer.xr.setSession(session);
        return 'local-floor';
      } catch {
        renderer.xr.setReferenceSpaceType('local');
        await renderer.xr.setSession(session);
        return 'local';
      }
    };

    const toggleVrSession = async (): Promise<void> => {
      if (disposed || webXrStatus.isTransitioning) return;

      // Exit active XR session (if currently in VR, stop here; if in AR, end AR first then enter VR)
      if (activeXrSession) {
        const wasVr = activeXrMode === 'vr';
        emitWebXrStatus({ isTransitioning: true, errorMessage: null });
        try {
          await activeXrSession.end();
        } catch (err) {
          emitWebXrStatus({
            isTransitioning: false,
            errorMessage: err instanceof Error ? err.message : 'Unable to exit WebXR session.',
          });
          return;
        }
        if (wasVr) return;
      }

      // Verify WebXR VR availability before requesting session
      const support = await probeWebXrSupport();
      if (disposed) return;
      if (support !== 'supported') {
        emitWebXrStatus({
          support,
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          errorMessage: getVrUnavailableReason(support),
        });
        return;
      }

      const xr = getNavigatorXr();
      if (!xr || typeof xr.requestSession !== 'function') {
        emitWebXrStatus({
          support: 'unsupported',
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          errorMessage: getVrUnavailableReason('unsupported'),
        });
        return;
      }

      emitWebXrStatus({ support: 'supported', isTransitioning: true, errorMessage: null });
      try {
        const session = await requestCrossPlatformVrSession(xr);

        if (disposed) {
          await session.end();
          return;
        }

        // Snapshot desktop camera and position XR camera rig at level horizon overlooking target
        savedDesktopCamPos.copy(camera.position);
        savedDesktopCamQuat.copy(camera.quaternion);
        savedDesktopTarget.copy(controls.target);

        cancelCameraFlight(cameraFlightRef.current);
        controls.enabled = false;

        restoreOpaqueSpaceBackdrop();
        xrRig.scale.set(1, 1, 1);
        xrRig.position.copy(savedDesktopCamPos);
        xrRig.rotation.set(
          0,
          computeVrRigYawRadians(savedDesktopCamPos, savedDesktopTarget),
          0
        );
        camera.position.set(0, 0, 0);
        camera.quaternion.identity();
        xrManualOffset = false;

        // Halt desktop loop before handing frame scheduling to WebXR
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);

        activeXrSession = session;
        activeXrMode = 'vr';
        attachActiveSessionListeners(session);
        try {
          renderer.xr.setFoveation?.(0.5);
        } catch {
          // Foveation optional across runtimes
        }
        activeXrRefSpaceType = await bindXrSessionWithFallback(session);
        applyPreferredXrFrameRate(session);

        const handGranted = wasHandTrackingGranted(
          session as XRSession & { enabledFeatures?: Iterable<string> }
        );
        const handDeniedNotice =
          handGranted === false ? formatXrHandTrackingDeniedNotice() : null;

        for (let i = 0; i < xrRays.length; i++) {
          xrRays[i].root.visible = false;
        }
        xrSpatialMenu.setOpen(false);
        xrSpatialMenu.resetFollowPose();
        arReticle.root.visible = false;
        emitWebXrStatus({
          support: 'supported',
          activeMode: 'vr',
          isPresenting: true,
          isTransitioning: false,
          arHitTestActive: false,
          arSurfacePlaced: false,
          errorMessage: null,
          noticeMessage: handDeniedNotice,
        });

        renderer.setAnimationLoop((_time, xrFrame) => {
          currentXrFrame = xrFrame ?? null;
          tick();
          currentXrFrame = null;
        });
      } catch (err) {
        activeXrMode = 'none';
        controls.enabled = true;
        emitWebXrStatus({
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          errorMessage: formatXrSessionErrorMessage('vr', err, webXrStatus.platform),
          noticeMessage: null,
        });
      }
    };

    const toggleArSession = async (): Promise<void> => {
      if (disposed || webXrStatus.isTransitioning) return;

      // Exit active XR session (if currently in AR, stop here; if in VR, end VR first then enter AR)
      if (activeXrSession) {
        const wasAr = activeXrMode === 'ar';
        emitWebXrStatus({ isTransitioning: true, errorMessage: null });
        try {
          await activeXrSession.end();
        } catch (err) {
          emitWebXrStatus({
            isTransitioning: false,
            errorMessage: err instanceof Error ? err.message : 'Unable to exit WebXR AR session.',
          });
          return;
        }
        if (wasAr) return;
      }

      // Probe AR passthrough availability and platform
      const { vrSupport, arSupport, platform } = await probeAllWebXrCapabilities();
      if (disposed) return;
      if (arSupport !== 'supported') {
        emitWebXrStatus({
          support: vrSupport,
          arSupport,
          platform,
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          errorMessage: getArUnavailableReason(arSupport, platform),
        });
        return;
      }

      const xr = getNavigatorXr();
      if (!xr || typeof xr.requestSession !== 'function') {
        emitWebXrStatus({
          arSupport: 'unsupported',
          platform,
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          errorMessage: getArUnavailableReason('unsupported', platform),
        });
        return;
      }

      emitWebXrStatus({
        arSupport: 'supported',
        platform,
        isTransitioning: true,
        errorMessage: null,
      });

      try {
        const arDomOverlayRoot =
          typeof document !== 'undefined'
            ? document.getElementById('webxr-ar-dom-overlay')
            : null;
        const session = await requestCrossPlatformArSession(xr, arDomOverlayRoot);

        if (disposed) {
          await session.end();
          return;
        }

        savedDesktopCamPos.copy(camera.position);
        savedDesktopCamQuat.copy(camera.quaternion);
        savedDesktopTarget.copy(controls.target);

        cancelCameraFlight(cameraFlightRef.current);
        controls.enabled = false;

        // Halt desktop loop before handing frame scheduling to WebXR AR
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);

        activeXrSession = session;
        activeXrMode = 'ar';
        arHitTestSource = null;
        arHitTestRequested = false;
        attachActiveSessionListeners(session);
        try {
          renderer.xr.setFoveation?.(0.5);
        } catch {
          // Foveation optional across runtimes
        }

        // Bind XR session with graceful local-floor -> local fallback (Apple visionOS compatibility)
        activeXrRefSpaceType = await bindXrSessionWithFallback(session);
        applyPreferredXrFrameRate(session);

        const handGranted = wasHandTrackingGranted(
          session as XRSession & { enabledFeatures?: Iterable<string> }
        );
        const handDeniedNotice =
          handGranted === false ? formatXrHandTrackingDeniedNotice() : null;

        // Transparent passthrough backdrop & tabletop inverse rig scaling (works for Solar System & Galaxy views)
        applyTransparentArBackdrop();
        const activeSpatialRadius = getActiveSpatialOuterRadius(
          propsRef.current.system.orreryOuterRadius,
          propsRef.current.displaySettings.galaxyView,
          propsRef.current.galaxyScaleMode ?? 'milky-way'
        );
        arCurrentDiameterMeters = getArScalePreset(
          propsRef.current.displaySettings.arScalePreset
        ).diameterMeters;
        const arPose = computeArTabletopRigPose(
          activeSpatialRadius,
          propsRef.current.displaySettings.arScalePreset,
          activeXrRefSpaceType
        );
        lastArScalePreset = propsRef.current.displaySettings.arScalePreset;
        lastArSpatialRadius = activeSpatialRadius;
        xrRig.scale.setScalar(arPose.invScale);
        xrRig.position.set(arPose.rigPos[0], arPose.rigPos[1], arPose.rigPos[2]);
        xrRig.rotation.set(0, 0, 0);
        camera.position.set(0, 0, 0);
        camera.quaternion.identity();
        xrManualOffset = false;

        for (let i = 0; i < xrRays.length; i++) {
          xrRays[i].root.visible = false;
        }
        xrSpatialMenu.setOpen(false);
        xrSpatialMenu.resetFollowPose();
        arReticle.root.visible = false;

        emitWebXrStatus({
          arSupport: 'supported',
          platform,
          activeMode: 'ar',
          isPresenting: true,
          isTransitioning: false,
          arHitTestActive: false,
          arSurfacePlaced: false,
          errorMessage: null,
          noticeMessage: handDeniedNotice,
        });

        renderer.setAnimationLoop((_time, xrFrame) => {
          currentXrFrame = xrFrame ?? null;
          tick();
          currentXrFrame = null;
        });
      } catch (err) {
        activeXrMode = 'none';
        restoreOpaqueSpaceBackdrop();
        xrRig.scale.set(1, 1, 1);
        controls.enabled = true;
        emitWebXrStatus({
          activeMode: 'none',
          isPresenting: false,
          isTransitioning: false,
          arHitTestActive: false,
          arSurfacePlaced: false,
          errorMessage: formatXrSessionErrorMessage('ar', err, platform),
          noticeMessage: null,
        });
      }
    };

    if (vrToggleHandlerRef.current) {
      vrToggleHandlerRef.current.current = toggleVrSession;
    }
    if (arToggleHandlerRef.current) {
      arToggleHandlerRef.current.current = toggleArSession;
    }

    const captureCompositedPng = (): { dataUrl: string; aspectRatio: number } | null => {
      if (disposed) return null;
      if (composer && !renderer.xr.isPresenting) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      const dataUrl = compositeWebGlAndLabelsToDataUrl(
        renderer.domElement,
        labelsLayerRef.current,
        { includeLabels: true }
      );
      const w = renderer.domElement.width || 16;
      const h = renderer.domElement.height || 9;
      return { dataUrl, aspectRatio: w / Math.max(1, h) };
    };

    if (captureHandlerRef.current) {
      captureHandlerRef.current.current = (filename?: string): boolean => {
        const captured = captureCompositedPng();
        if (!captured) return false;
        const link = document.createElement('a');
        link.download = filename || `celestial-orrery-${Date.now()}.png`;
        link.href = captured.dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return true;
      };
    }

    if (snapshotDataUrlHandlerRef.current) {
      snapshotDataUrlHandlerRef.current.current = captureCompositedPng;
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelLagrangeTooltipHide();
      if (lagrangeCsvResetTimerRef.current !== null) {
        window.clearTimeout(lagrangeCsvResetTimerRef.current);
        lagrangeCsvResetTimerRef.current = null;
      }
      if (captureHandlerRef.current) {
        captureHandlerRef.current.current = null;
      }
      if (snapshotDataUrlHandlerRef.current) {
        snapshotDataUrlHandlerRef.current.current = null;
      }
      if (vrToggleHandlerRef.current) {
        vrToggleHandlerRef.current.current = null;
      }
      if (arToggleHandlerRef.current) {
        arToggleHandlerRef.current.current = null;
      }
      if (arHitTestSource) {
        try {
          arHitTestSource.cancel();
        } catch {
          // Ignore cancel error during unmount
        }
        arHitTestSource = null;
      }
      if (activeXrSession) {
        detachActiveSessionListeners(activeXrSession);
        void activeXrSession.end().catch(() => {});
        activeXrSession = null;
      }
      activeXrPinches.clear();
      if (xrSmoothTextureCapApplied) {
        xrSmoothTextureCapApplied = false;
        setXrMaxTextureWidthCap(null);
      }
      renderer.setAnimationLoop(null);
      for (let i = 0; i < xrControllers.length; i++) {
        xrControllers[i].removeEventListener('squeezestart', onXrControllerSqueeze);
      }
      for (let i = 0; i < xrRays.length; i++) {
        xrRays[i].dispose();
      }
      xrSpatialMenu.dispose();
      arReticle.dispose();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', cancelTransitionOnUserDrag);
      controls.dispose();
      renderer.domElement.removeEventListener('wheel', onCanvasWheel, { capture: true });
      renderer.domElement.removeEventListener('gesturestart', onSafariGestureStart);
      renderer.domElement.removeEventListener('gesturechange', onSafariGestureChange);
      renderer.domElement.removeEventListener('gestureend', onSafariGestureEnd);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderPass?.dispose();
      bloomPass?.dispose();
      stellarFlarePass?.dispose();
      highSpeedStreaks?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      warpField.dispose();
      trajectoryParticles.dispose();
      starClusterLayer?.dispose();
      galacticLayer?.dispose();
      isViewportDisposed = true;
      if (beltNasaShapeMesh) {
        beltNasaShapePivot.remove(beltNasaShapeMesh);
        beltNasaShapeMesh.geometry.dispose();
        (beltNasaShapeMesh.material as THREE.Material).dispose();
        beltNasaShapeMesh = null;
      }
      voyagerOverlay?.dispose();
      nasaMissionsOverlay?.dispose();
      solarEjectaOverlay?.dispose();
      gravityAssistOverlay?.dispose();
      dopplerShiftOverlay?.dispose();
      customSmallBodiesOverlay?.dispose();
      cancelHorizonsLoad();
      if (hygIdleTimer !== null) {
        const win = typeof window !== 'undefined' ? (window as Window & {
          cancelIdleCallback?: (id: number) => void;
        }) : null;
        if (hygIdleUsedRic && win && typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(hygIdleTimer);
        } else {
          globalThis.clearTimeout(hygIdleTimer);
        }
        hygIdleTimer = null;
      }
      releaseHygFullCatalogMemory();
      hygBrightCatalog = null;
      hygBrightGrid = null;
      hygNamesMap = null;
      hygStarSky.dispose();
      vrEnvironmentDome.dispose();
      realSkySphere.dispose();
      zodiacOverlay?.dispose();
      celestialSphereOverlay?.dispose();
      velocityVectorOverlay.dispose();
      allVelocityVectorsOverlay.dispose();
      tidalForcesOverlay.dispose();
      sunEarthLagrangeOverlay.dispose?.();
      for (const m of sunEarthLagrangeOverlay.markers) {
        (m.sprite.material as THREE.SpriteMaterial).map?.dispose();
      }
      lagrangePathOverlay.dispose();
      lagrangeThresholdCrossingOverlay.dispose();
      haloOrbitsOverlay.dispose();
      planetInteriors.forEach((interior) => interior.dispose());
      planetInteriors.clear();
      disposeObjectTree(scene);
      envTarget.dispose();
      albedoManager.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [simDaysRef]);

  const allBodies: CelestialBodyData[] = [system.star, ...system.planets];
  const systemResonances = useMemo(() => detectSystemResonances(system).slice(0, 8), [system]);
  const systemResonanceChainAnalysis = useMemo(
    () => buildSystemResonanceChains(system, 2.2),
    [system]
  );
  const proximityPairs = useMemo(() => buildCollisionProximityPairs(system), [system]);
  const hostSpectralInfo = useMemo(
    () => resolveSpectralClassification(system.star.spectralOrClass, system.starTempK),
    [system]
  );
  const focusedPlanetMoons =
    system.planets.find((p) => p.id === focusedBodyId)?.moons?.map((m) => ({
      parentBodyId: focusedBodyId!,
      moon: m,
    })) ?? [];
  const enteredGalaxyObjects = useMemo(() => {
    if (!enteredGalaxyId) return [];
    const node = galaxyNodes.find((n) => n.galaxy.id === enteredGalaxyId);
    return node ? getGalaxyInteriorObjects(node.galaxy) : [];
  }, [enteredGalaxyId, galaxyNodes]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070d]">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Subtle Starlight Atmospheric Veil for Interstellar Fast Travel Midpoint Handoff */}
      <div
        ref={interstellarVeilRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 z-[5]"
      />

      {/* Projected 3D Celestial Labels Layer */}
      <div
        ref={labelsLayerRef}
        aria-hidden={zenMode}
        className={`pointer-events-none absolute inset-0 overflow-hidden z-10 zen-hud-layer ${
          zenMode ? 'zen-hud-hidden' : 'zen-hud-visible'
        }`}
      >
        {allBodies.map((body) => {
          const isFocused = focusedBodyId === body.id;
          const matchTier = discoveryMode ? discoveryMatchIds?.[body.id] : undefined;
          const esiVal = discoveryEsiMap?.[body.id];
          const labelStyleClass = isFocused
            ? 'bg-[#0b1220]/95 text-cyan-300 border border-cyan-400/60'
            : matchTier === 'earth-like'
              ? 'bg-[#071513]/92 text-emerald-100 border border-emerald-400/70'
              : matchTier === 'hz-exomoon'
                ? 'bg-[#07131d]/92 text-sky-100 border border-sky-400/65'
                : matchTier === 'hz-edge'
                  ? 'bg-[#171207]/92 text-amber-100 border border-amber-400/65'
                  : 'bg-[#070b14]/80 text-slate-200 border border-slate-700/60 hover:border-cyan-400/50 hover:text-white';
          return (
            <button
              key={body.id}
              ref={(el) => {
                labelRefs.current[body.id] = el;
              }}
              type="button"
              onPointerEnter={(e) => {
                if (!propsRef.current.displaySettings.showHillSphere || !mountRef.current) return;
                const rect = mountRef.current.getBoundingClientRect();
                hoverCursorStateRef.current = {
                  bodyId: body.id,
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerMove={(e) => {
                if (!propsRef.current.displaySettings.showHillSphere || !mountRef.current) return;
                const rect = mountRef.current.getBoundingClientRect();
                hoverCursorStateRef.current = {
                  bodyId: body.id,
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerLeave={() => {
                if (hoverCursorStateRef.current?.source === 'label') {
                  hoverCursorStateRef.current = null;
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 0) {
                  labelPointerHandledRef.current = true;
                  onSelectBody(body.id);
                }
              }}
              onClick={() => {
                if (labelPointerHandledRef.current) {
                  labelPointerHandledRef.current = false;
                  return;
                }
                onSelectBody(body.id);
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${labelStyleClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: body.swatchColor }}
              />
              <span>{body.name}</span>
              {matchTier && typeof esiVal === 'number' ? (
                <span
                  className={`text-[10px] font-mono-tabular ml-0.5 ${
                    matchTier === 'earth-like'
                      ? 'text-emerald-300'
                      : matchTier === 'hz-exomoon'
                        ? 'text-sky-300'
                        : 'text-amber-300'
                  }`}
                >
                  ESI {esiVal.toFixed(2)}
                </span>
              ) : (
                body.inHabitableZone && (
                  <span className="text-[10px] font-mono-tabular text-emerald-400 ml-0.5">HZ</span>
                )
              )}
              {lightTravelDelay && body.kind !== 'star' && (
                <span
                  ref={(el) => {
                    lightDelayBadgeRefs.current[body.id] = el;
                  }}
                  className="text-[10px] font-mono-tabular text-amber-300 ml-0.5"
                >
                  −{formatLightTimeCompact(body.semiMajorAxisAU * 499.00478)}
                </span>
              )}
              {showDopplerShift && body.kind !== 'star' && (
                <span
                  ref={(el) => {
                    dopplerBadgeRefs.current[body.id] = el;
                  }}
                  className="text-[10px] font-mono-tabular text-sky-300 ml-0.5"
                >
                  0.0 km/s
                </span>
              )}
            </button>
          );
        })}

        {focusedPlanetMoons.map(({ parentBodyId, moon }) => {
          const isMoonSelected = focusedMoonId === moon.id;
          return (
            <button
              key={moon.id}
              ref={(el) => {
                moonLabelRefs.current[moon.id] = el;
              }}
              type="button"
              onPointerEnter={(e) => {
                if (!propsRef.current.displaySettings.showHillSphere || !mountRef.current) return;
                const rect = mountRef.current.getBoundingClientRect();
                hoverCursorStateRef.current = {
                  bodyId: parentBodyId,
                  moonId: moon.id,
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerMove={(e) => {
                if (!propsRef.current.displaySettings.showHillSphere || !mountRef.current) return;
                const rect = mountRef.current.getBoundingClientRect();
                hoverCursorStateRef.current = {
                  bodyId: parentBodyId,
                  moonId: moon.id,
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerLeave={() => {
                if (hoverCursorStateRef.current?.source === 'label') {
                  hoverCursorStateRef.current = null;
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 0 && onSelectMoon) {
                  labelPointerHandledRef.current = true;
                  onSelectMoon(parentBodyId, moon.id);
                }
              }}
              onClick={() => {
                if (labelPointerHandledRef.current) {
                  labelPointerHandledRef.current = false;
                  return;
                }
                if (onSelectMoon) onSelectMoon(parentBodyId, moon.id);
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`absolute flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                isMoonSelected
                  ? 'bg-[#0b1220]/95 text-sky-300 border border-sky-400/70'
                  : 'bg-[#070b14]/82 text-slate-300 border border-slate-700/60 hover:border-sky-400/60 hover:text-white'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: moon.color }}
              />
              <span>{moon.name}</span>
            </button>
          );
        })}

        {PARALLAX_BENCHMARK_STARS.map((star) => {
          const starSpecInfo = resolveSpectralClassification(star.spectral);
          const isParallaxStarFocused = focusedParallaxStarId === star.id;
          return (
            <button
              key={star.id}
              type="button"
              aria-pressed={isParallaxStarFocused}
              onClick={() => onSelectParallaxStar?.(star.id)}
              title={`Fly camera to ${star.name} (${star.distancePc.toFixed(star.distancePc < 10 ? 2 : 1)} pc)`}
              ref={(el) => {
                parallaxLabelRefs.current[star.id] = el;
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                isParallaxStarFocused
                  ? 'bg-[#0b1526]/95 border border-cyan-300/90 shadow-lg shadow-cyan-500/20'
                  : 'bg-[#070b14]/85 border border-cyan-500/35 hover:border-cyan-300/80 hover:bg-[#0b1526]/92'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{
                  backgroundColor: showSpectralClasses
                    ? starSpecInfo.spec.colorHex
                    : star.color,
                }}
              />
              <span
                className={`font-medium ${
                  isParallaxStarFocused ? 'text-cyan-200' : 'text-slate-100'
                }`}
              >
                {star.name}
              </span>
              {showSpectralClasses && (
                <span
                  className="font-mono-tabular font-semibold"
                  style={{ color: starSpecInfo.spec.accentHex }}
                >
                  {starSpecInfo.mkCode}
                </span>
              )}
              <span className="font-mono-tabular text-cyan-300">
                {star.distancePc.toFixed(star.distancePc < 10 ? 2 : 1)} pc
              </span>
            </button>
          );
        })}

        {LAGRANGE_POINT_META.map((pt) => (
          <div
            key={pt.id}
            ref={(el) => {
              lagrangeLabelRefs.current[pt.id] = el;
            }}
            title={pt.title}
            style={{ opacity: 0, left: 0, top: 0 }}
            className={`pointer-events-none absolute flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#070b14]/88 text-[10px] font-mono-tabular whitespace-nowrap border ${
              pt.stable
                ? 'border-emerald-400/50 text-emerald-200'
                : 'border-amber-400/45 text-amber-200'
            }`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: pt.color }}
            />
            <span className="font-semibold">{pt.id}</span>
            <span className="text-[9px] text-slate-400">
              {pt.stable ? 'Stable' : 'Saddle'}
            </span>
          </div>
        ))}

        {SUN_EARTH_LAGRANGE_POINTS.map((pt) => {
          const isSelected = selectedSunEarthLPoint === pt.id;
          const isStable = pt.stability === 'stable';
          return (
            <button
              key={`se-${pt.id}`}
              ref={(el) => {
                sunEarthLagrangeLabelRefs.current[pt.id] = el;
              }}
              type="button"
              onPointerEnter={(e) => {
                cancelLagrangeTooltipHide();
                const rect = mountRef.current?.getBoundingClientRect();
                if (!rect) return;
                if (hoveredLagrangeRef.current?.pointId !== pt.id) {
                  setLagrangeCsvExported(false);
                }
                hoveredLagrangeRef.current = {
                  pointId: pt.id,
                  overlaySource: 'sun-earth',
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerMove={(e) => {
                cancelLagrangeTooltipHide();
                const rect = mountRef.current?.getBoundingClientRect();
                if (!rect) return;
                hoveredLagrangeRef.current = {
                  pointId: pt.id,
                  overlaySource: 'sun-earth',
                  relX: e.clientX - rect.left,
                  relY: e.clientY - rect.top,
                  source: 'label',
                };
              }}
              onPointerLeave={() => {
                if (hoveredLagrangeRef.current?.source === 'label') {
                  scheduleLagrangeTooltipHide('label');
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 0) {
                  labelPointerHandledRef.current = true;
                  setSelectedSunEarthLPoint((prev) => (prev === pt.id ? null : pt.id));
                }
              }}
              onClick={() => {
                if (labelPointerHandledRef.current) {
                  labelPointerHandledRef.current = false;
                  return;
                }
                setSelectedSunEarthLPoint((prev) => (prev === pt.id ? null : pt.id));
              }}
              aria-label={`${pt.name} (${pt.stability === 'stable' ? 'Stable' : 'Unstable'})`}
              style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
              className={`absolute flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#070b14]/88 text-[10px] font-mono-tabular whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-400 ${
                isSelected
                  ? isStable
                    ? 'border-teal-300 text-teal-100 shadow-[0_0_10px_rgba(94,234,212,0.28)]'
                    : 'border-amber-300 text-amber-100 shadow-[0_0_10px_rgba(252,211,77,0.28)]'
                  : isStable
                    ? 'border-teal-400/40 text-teal-200/90 hover:border-teal-300/75'
                    : 'border-amber-400/35 text-amber-200/90 hover:border-amber-300/75'
              }`}
            >
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                {isStable ? (
                  <>
                    <circle cx="6" cy="6" r="4.2" fill="none" stroke={pt.cssHex} strokeWidth="1.2" />
                    <circle cx="6" cy="6" r="1.4" fill={pt.cssHex} />
                  </>
                ) : (
                  <>
                    <polygon
                      points="6,1.4 10.6,6 6,10.6 1.4,6"
                      fill="none"
                      stroke={pt.cssHex}
                      strokeWidth="1.2"
                    />
                    <circle cx="6" cy="6" r="1.3" fill={pt.cssHex} />
                  </>
                )}
              </svg>
              <span className="font-semibold tracking-tight">{pt.id}</span>
            </button>
          );
        })}

        <div
          ref={(el) => {
            heliopauseLabelRefs.current['heliopause'] = el;
          }}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/88 border border-sky-400/45 text-[10px] font-mono-tabular whitespace-nowrap text-sky-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
          <span className="font-semibold">Heliopause</span>
          <span className="text-sky-300">~{system.heliosphere.heliopauseAU} AU</span>
        </div>

        <div
          ref={(el) => {
            heliopauseLabelRefs.current['termination-shock'] = el;
          }}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/88 border border-teal-400/45 text-[10px] font-mono-tabular whitespace-nowrap text-teal-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
          <span className="font-semibold">Term. Shock</span>
          <span className="text-teal-300">~{system.heliosphere.terminationShockAU} AU</span>
        </div>

        {showVoyagerTrajectories &&
          system.id === 'solar' &&
          !galaxyView &&
          !starClusterView &&
          VOYAGER_MISSIONS.map((vm) => {
            const isSelV = selectedVoyagerId === vm.id;
            return (
              <button
                key={vm.id}
                ref={(el) => {
                  voyagerLabelRefs.current[vm.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectVoyager?.(vm.id);
                    pendingVoyagerFocusRef.current = vm.id;
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectVoyager?.(vm.id);
                  pendingVoyagerFocusRef.current = vm.id;
                }}
                title={`${vm.name} (${vm.constellation}, ${vm.eclipticLatDeg >= 0 ? '+' : ''}${vm.eclipticLatDeg}°) — Click to focus spacecraft`}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono-tabular whitespace-nowrap transition-colors cursor-pointer ${
                  isSelV
                    ? 'bg-[#1a1307]/95 border border-amber-300 text-amber-100'
                    : 'bg-[#070b14]/90 border border-amber-400/55 text-slate-100 hover:border-amber-300'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: vm.colorHex }}
                />
                <span className="font-semibold">{vm.name}</span>
                <span
                  ref={(el) => {
                    voyagerAuSpanRefs.current[vm.id] = el;
                  }}
                  className="text-amber-300"
                >
                  {vm.anchorSunDistanceAU.toFixed(1)} AU
                </span>
              </button>
            );
          })}

        {system.id === 'solar' &&
          !galaxyView &&
          !starClusterView &&
          !parallaxView &&
          NASA_ORBITING_FLEET_IDS.map((craftId) => {
            const craft = NASA_SPACECRAFT_ASSETS[craftId];
            const isSelCraft = selectedNasaSpacecraftId === craftId;
            return (
              <button
                key={craftId}
                ref={(el) => {
                  nasaSpacecraftLabelRefs.current[craftId] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectNasaSpacecraft?.(craftId);
                    pendingNasaSpacecraftFocusRef.current = craftId;
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectNasaSpacecraft?.(craftId);
                  pendingNasaSpacecraftFocusRef.current = craftId;
                }}
                title={`${craft.name} (${craft.orbitDescription}) — Click to frame NASA 3D model`}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono-tabular whitespace-nowrap transition-colors cursor-pointer ${
                  isSelCraft
                    ? 'bg-[#0b1930]/96 border border-sky-300 text-sky-100'
                    : 'bg-[#070b14]/92 border border-sky-400/50 text-slate-100 hover:border-sky-300'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: craft.colorHex }}
                />
                <span className="font-semibold">{craft.shortLabel}</span>
              </button>
            );
          })}

        {!galaxyView &&
          !starClusterView &&
          !parallaxView &&
          customSmallBodies
            .filter((cb) => cb.systemId === system.id && cb.visible)
            .map((cb) => {
              const isSelC = selectedCustomBodyId === cb.id;
              return (
                <button
                  key={cb.id}
                  ref={(el) => {
                    customBodyLabelRefs.current[cb.id] = el;
                  }}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button === 0) {
                      labelPointerHandledRef.current = true;
                      onSelectCustomBody?.(cb.id);
                      pendingCustomBodyFocusRef.current = cb.id;
                    }
                  }}
                  onClick={() => {
                    if (labelPointerHandledRef.current) {
                      labelPointerHandledRef.current = false;
                      return;
                    }
                    onSelectCustomBody?.(cb.id);
                    pendingCustomBodyFocusRef.current = cb.id;
                  }}
                  title={`${cb.name} (${cb.bodyType === 'comet' ? 'Comet' : 'Asteroid'} · e=${cb.eccentricity.toFixed(3)}) — Click to focus`}
                  style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                  className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono-tabular whitespace-nowrap transition-colors cursor-pointer ${
                    isSelC
                      ? 'bg-[#081b2a]/95 border border-cyan-300 text-cyan-50'
                      : 'bg-[#070b14]/90 border border-slate-700/90 text-slate-100 hover:border-cyan-400/75'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: cb.colorHex }}
                  />
                  <span className="font-semibold">{cb.name}</span>
                  <span
                    ref={(el) => {
                      customBodyAuSpanRefs.current[cb.id] = el;
                    }}
                    className="text-cyan-300"
                  >
                    {formatCustomDistanceAU(cb.semiMajorAxisAU)}
                  </span>
                </button>
              );
            })}

        {showGravityAssist &&
          !galaxyView &&
          !starClusterView &&
          !parallaxView &&
          [0, 1].map((slot) => (
            <button
              key={`gravity-assist-badge-${slot}`}
              ref={(el) => {
                gravityAssistBadgeRefs.current[slot] = el;
              }}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 0) {
                  const targetId = gravityAssistTargetIdsRef.current[slot];
                  if (targetId) {
                    labelPointerHandledRef.current = true;
                    onSelectBody(targetId);
                  }
                }
              }}
              onClick={() => {
                if (labelPointerHandledRef.current) {
                  labelPointerHandledRef.current = false;
                  return;
                }
                const targetId = gravityAssistTargetIdsRef.current[slot];
                if (targetId) onSelectBody(targetId);
              }}
              title="Prograde Gravitational Slingshot indicator — click to focus planet"
              style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
              className="absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#071412]/92 border border-emerald-400/55 text-[10px] font-mono-tabular whitespace-nowrap text-emerald-100 hover:border-emerald-300 transition-colors cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span
                ref={(el) => {
                  gravityAssistTitleRefs.current[slot] = el;
                }}
                className="font-semibold text-white"
              >
                Gravity Assist
              </span>
              <span
                ref={(el) => {
                  gravityAssistMetricsRefs.current[slot] = el;
                }}
                className="text-emerald-300"
              />
            </button>
          ))}

        <div
          ref={hillSphereLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/88 border border-indigo-400/50 text-[10px] font-mono-tabular whitespace-nowrap text-indigo-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
          <span className="font-semibold">Hill Sphere</span>
          <span ref={hillRadiusTextRef} className="text-indigo-300" />
          <span ref={hillStabilityBadgeRef} style={{ display: 'none' }} className="text-sky-300" />
        </div>

        <div
          ref={velocityLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/90 border border-emerald-400/55 text-[10px] font-mono-tabular whitespace-nowrap text-emerald-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          <span ref={velocityTextRef} className="font-semibold" />
        </div>

        {system.planets.map((planet) => (
          <div
            key={`all-vel-${planet.id}`}
            ref={(el) => {
              allVelLabelRefs.current[planet.id] = el;
            }}
            style={{
              opacity: 0,
              left: 0,
              top: 0,
              textShadow: '0 1px 4px rgba(2, 4, 9, 0.96)',
            }}
            className="pointer-events-none absolute px-1.5 py-0.5 rounded bg-[#070b14]/82 border border-slate-700/75 text-[10px] font-mono-tabular whitespace-nowrap"
          >
            <span
              ref={(el) => {
                allVelTextRefs.current[planet.id] = el;
              }}
              className="font-semibold text-teal-300"
            />
          </div>
        ))}

        <div
          ref={tidalStarLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 border border-amber-400/60 text-[10px] font-mono-tabular whitespace-nowrap text-amber-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          <span ref={tidalStarTextRef} className="font-semibold" />
        </div>

        <div
          ref={tidalMoonLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 border border-sky-400/60 text-[10px] font-mono-tabular whitespace-nowrap text-sky-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
          <span ref={tidalMoonTextRef} className="font-semibold" />
        </div>

        <div
          ref={ghostThrustLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 border border-amber-400/70 text-[10px] font-mono-tabular whitespace-nowrap text-amber-100 shadow-lg"
        >
          <span className="text-orange-400 font-bold" aria-hidden="true">↗</span>
          <span ref={ghostThrustTextRef} className="font-semibold" />
        </div>

        <div
          ref={ghostFlybyLabelRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 border border-emerald-400/75 text-[10px] font-mono-tabular whitespace-nowrap text-emerald-100 shadow-lg"
        >
          <span className="text-teal-300 font-bold" aria-hidden="true">↺</span>
          <span ref={ghostFlybyTextRef} className="font-semibold" />
        </div>

        {[0, 1, 2, 3].map((slotIdx) => (
          <div
            key={`ghost-prox-lbl-${slotIdx}`}
            ref={(el) => {
              ghostProxLabelRefs.current[slotIdx] = el;
            }}
            style={{ opacity: 0, left: 0, top: 0 }}
            className="pointer-events-none absolute flex items-center gap-1 px-2 py-0.5 rounded bg-[#070b14]/95 border border-amber-400/75 text-[10px] font-mono-tabular whitespace-nowrap text-slate-100 shadow-lg"
          >
            <span
              ref={(el) => {
                ghostProxTextRefs.current[slotIdx] = el;
              }}
              className="font-semibold"
            />
          </div>
        ))}

        {ZODIAC_CONSTELLATION_LABELS.map((c) => {
          const isEcliptic = c.region === 'ecliptic';
          return (
            <div
              key={c.id}
              ref={(el) => {
                zodiacLabelRefs.current[c.id] = el;
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/82 border text-[10px] whitespace-nowrap ${
                isEcliptic
                  ? 'border-sky-400/40 text-sky-200'
                  : 'border-indigo-400/40 text-indigo-200'
              }`}
            >
              <span
                className={`font-semibold ${
                  isEcliptic ? 'text-sky-300' : 'font-mono-tabular text-[9px] text-indigo-300'
                }`}
              >
                {c.symbol}
              </span>
              <span className="font-medium tracking-wide">{c.name}</span>
              <span className="font-mono-tabular text-[9px] text-slate-400">
                {c.eclipticLonRange}
              </span>
            </div>
          );
        })}

        {CONSTELLATION_NAMED_STARS.map((star) => {
          const hueClass =
            star.hue === 'warm'
              ? 'text-amber-200/90'
              : star.hue === 'cool'
                ? 'text-sky-200/90'
                : 'text-slate-200/85';
          return (
            <div
              key={star.id}
              ref={(el) => {
                constellationStarLabelRefs.current[star.id] = el;
              }}
              style={{
                opacity: 0,
                left: 0,
                top: 0,
                textShadow: '0 1px 4px rgba(2, 4, 9, 0.95)',
              }}
              className={`pointer-events-none absolute flex items-center gap-1 text-[10px] font-medium tracking-wide whitespace-nowrap ${hueClass}`}
            >
              <span>{star.name}</span>
              <span className="font-mono-tabular text-[9px] text-slate-400/80">
                {star.mag.toFixed(1)}m
              </span>
            </div>
          );
        })}

        {CELESTIAL_SPHERE_MARKERS.map((marker) => {
          const isGalactic = marker.kind === 'galactic';
          const isPole = marker.kind === 'pole';
          const isEquinox = marker.kind === 'equinox';
          const isDec = marker.kind === 'dec';

          if (isGalactic) {
            return (
              <div
                key={marker.id}
                ref={(el) => {
                  celestialMarkerRefs.current[marker.id] = el;
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/85 border border-amber-400/50 text-[10px] whitespace-nowrap text-amber-200 shadow-md"
              >
                <span className="font-semibold tracking-wide">{marker.label}</span>
                {marker.sublabel && (
                  <span className="font-mono-tabular text-[9px] text-amber-300/80">
                    {marker.sublabel}
                  </span>
                )}
              </div>
            );
          }

          if (isEquinox || isPole) {
            return (
              <div
                key={marker.id}
                ref={(el) => {
                  celestialMarkerRefs.current[marker.id] = el;
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/85 text-[10px] whitespace-nowrap shadow-md ${
                  isEquinox
                    ? 'border border-teal-400/55 text-teal-200'
                    : 'border border-sky-400/50 text-sky-200'
                }`}
              >
                <span className="font-mono-tabular font-semibold">{marker.label}</span>
                {marker.sublabel && (
                  <span className="text-[9px] text-slate-300/85">{marker.sublabel}</span>
                )}
              </div>
            );
          }

          return (
            <div
              key={marker.id}
              ref={(el) => {
                celestialMarkerRefs.current[marker.id] = el;
              }}
              style={{
                opacity: 0,
                left: 0,
                top: 0,
                textShadow: '0 1px 4px rgba(2, 4, 9, 0.96)',
              }}
              className={`pointer-events-none absolute font-mono-tabular whitespace-nowrap ${
                isDec
                  ? 'text-[9px] text-sky-300/75'
                  : 'px-1.5 py-0.5 rounded bg-[#070b14]/70 border border-sky-400/30 text-[10px] font-medium text-sky-200/95'
              }`}
            >
              {marker.label}
            </div>
          );
        })}

        {starClusterView &&
          starClusterNodes.map((node) => {
            if (node.isCurrentOrigin) return null;
            const isSelected = selectedClusterStarId === node.star.id;
            const isSimulated = Boolean(node.star.linkedSystemId);
            return (
              <button
                key={node.star.id}
                ref={(el) => {
                  starClusterLabelRefs.current[node.star.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectClusterStar?.(node.star.id);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectClusterStar?.(node.star.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (node.star.linkedSystemId) {
                    onJumpToSystem?.(node.star.linkedSystemId);
                  }
                }}
                title={
                  isSimulated
                    ? `${node.star.name} (${formatLightYears(node.distanceFromOriginLy)}) — click to lock bearing, double-click to enter system`
                    : `${node.star.name} · ${node.star.spectralType} (${formatLightYears(node.distanceFromOriginLy)}) — click to lock bearing`
                }
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-400 ${
                  isSelected
                    ? 'bg-[#091224]/95 border border-sky-400/75 text-sky-100'
                    : isSimulated
                      ? 'bg-[#071513]/88 border border-emerald-400/55 text-emerald-100 hover:border-emerald-300'
                      : 'bg-[#070b14]/78 border border-indigo-400/35 text-slate-200 hover:border-indigo-300/70 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: node.colorHex }}
                />
                <span className="font-medium">{node.star.name}</span>
                <span className="font-mono-tabular text-[9px] text-sky-300">
                  {formatLightYears(node.distanceFromOriginLy)}
                </span>
                {isSimulated && (
                  <span className="font-mono-tabular text-[9px] text-emerald-300">Sim</span>
                )}
              </button>
            );
          })}

        {galaxyView &&
          galaxyScaleMode === 'milky-way' &&
          MILKY_WAY_SPIRAL_ARMS.map((arm) => (
            <div
              key={arm.id}
              ref={(el) => {
                mwArmLabelRefs.current[arm.id] = el;
              }}
              style={{
                opacity: 0,
                left: 0,
                top: 0,
                color: arm.colorHex,
                textShadow: '0 1px 6px rgba(2, 4, 9, 0.95)',
              }}
              className="pointer-events-none absolute font-display text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap"
            >
              {arm.name}
            </div>
          ))}

        {galaxyView &&
          galaxyScaleMode === 'milky-way' &&
          MILKY_WAY_LANDMARKS.map((lm) => {
            const isSelected = selectedLandmarkId === lm.id;
            const isSolarSystem = lm.category === 'solar-system';
            return (
              <button
                key={lm.id}
                ref={(el) => {
                  mwLandmarkLabelRefs.current[lm.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectLandmark?.(lm.id);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectLandmark?.(lm.id);
                }}
                onPointerEnter={() => {
                  hoveredGalacticTargetRef.current = { kind: 'landmark', id: lm.id };
                }}
                onPointerLeave={() => {
                  if (
                    hoveredGalacticTargetRef.current?.kind === 'landmark' &&
                    hoveredGalacticTargetRef.current.id === lm.id
                  ) {
                    hoveredGalacticTargetRef.current = null;
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (isSolarSystem) {
                    onReturnToSolarSystem?.();
                  }
                }}
                title={
                  isSolarSystem
                    ? `${lm.name} — ${lm.planetaryData.planetStatusLabel} · ${lm.planetaryData.atmosphereStatusLabel} (double-click to enter Orrery)`
                    : `${lm.name} — ${lm.planetaryData.planetStatusLabel} · ${lm.planetaryData.atmosphereStatusLabel}`
                }
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                  isSolarSystem
                    ? isSelected
                      ? 'bg-[#081d2a]/95 border border-cyan-300 text-cyan-100'
                      : 'bg-[#071520]/90 border border-cyan-400/65 text-cyan-200 hover:border-cyan-300'
                    : isSelected
                      ? 'bg-[#171229]/95 border border-violet-400/80 text-violet-100'
                      : 'bg-[#070b14]/82 border border-slate-700/80 text-slate-200 hover:border-violet-400/65 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: lm.colorHex }}
                />
                <span className="font-medium">{lm.name}</span>
                <span className="font-mono-tabular text-[9px] text-slate-400">
                  {lm.distanceFromCenterKly < 0.1
                    ? 'Core'
                    : `${lm.distanceFromCenterKly.toFixed(1)} kly`}
                </span>
              </button>
            );
          })}

        {galaxyView &&
          galaxyScaleMode === 'milky-way' &&
          MILKY_WAY_BLACK_HOLES.map((bh) => {
            const isSelBh = selectedBlackHoleId === bh.id;
            return (
              <button
                key={bh.id}
                ref={(el) => {
                  mwBlackHoleLabelRefs.current[bh.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectBlackHole?.(bh.id);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectBlackHole?.(bh.id);
                }}
                onPointerEnter={() => {
                  hoveredGalacticTargetRef.current = { kind: 'black-hole', id: bh.id };
                }}
                onPointerLeave={() => {
                  if (
                    hoveredGalacticTargetRef.current?.kind === 'black-hole' &&
                    hoveredGalacticTargetRef.current.id === bh.id
                  ) {
                    hoveredGalacticTargetRef.current = null;
                  }
                }}
                title={`${bh.name} (${bh.massLabel}, ${bh.distanceLabel}) · ${bh.publicDomainSource}`}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                  isSelBh
                    ? 'bg-[#1c1306]/95 border border-amber-300 text-amber-100'
                    : 'bg-[#070b14]/88 border border-amber-500/45 text-amber-100/90 hover:border-amber-300 hover:text-white'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full bg-black shrink-0"
                  style={{ boxShadow: `0 0 0 1.25px ${bh.colorHex}` }}
                />
                <span className="font-medium">{bh.name}</span>
                <span className="font-mono-tabular text-[9px] text-amber-300/90">
                  {bh.massLabel}
                </span>
              </button>
            );
          })}

        {galaxyView &&
          galaxyScaleMode === 'local-group' &&
          !enteredGalaxyId &&
          galaxyNodes.map((node) => {
            const g = node.galaxy;
            const isSelected = selectedGalaxyId === g.id;
            const isHome = node.isMilkyWay;
            const isM31 = g.id === 'gal-andromeda';
            const pd = g.planetaryData;
            const planetHint =
              pd.planetStatus === 'confirmed'
                ? 'Planets'
                : pd.planetStatus === 'candidate'
                  ? 'Candidate'
                  : pd.planetStatus === 'disks-observed'
                    ? 'Disks'
                    : null;
            return (
              <button
                key={g.id}
                ref={(el) => {
                  galaxyLabelRefs.current[g.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectGalaxy?.(g.id);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectGalaxy?.(g.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (isHome) {
                    onChangeGalaxyScaleMode?.('milky-way');
                  } else {
                    onEnterGalaxy?.(g.id);
                  }
                }}
                onPointerEnter={() => {
                  hoveredGalacticTargetRef.current = { kind: 'galaxy', id: g.id };
                }}
                onPointerLeave={() => {
                  if (
                    hoveredGalacticTargetRef.current?.kind === 'galaxy' &&
                    hoveredGalacticTargetRef.current.id === g.id
                  ) {
                    hoveredGalacticTargetRef.current = null;
                  }
                }}
                title={`${g.name} (${g.morphology}) · ${formatGalacticDistance(g.distanceMly)} — ${pd.planetStatusLabel} · ${pd.atmosphereStatusLabel} (double-click to go deep inside)`}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet-400 ${
                  isSelected
                    ? 'bg-[#17112b]/95 border border-violet-300 text-violet-100'
                    : isHome
                      ? 'bg-[#071624]/92 border border-cyan-400/65 text-cyan-100 hover:border-cyan-300'
                      : isM31
                        ? 'bg-[#140f26]/90 border border-indigo-400/65 text-indigo-100 hover:border-indigo-300'
                        : 'bg-[#070b14]/84 border border-slate-700/80 text-slate-200 hover:border-violet-400/65 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: g.colorHex }}
                />
                <span className="font-medium">{g.name}</span>
                <span className="font-mono-tabular text-[9px] text-violet-300">
                  {isHome ? 'Home' : formatGalacticDistance(g.distanceMly)}
                </span>
                {planetHint && (
                  <span
                    className={`font-mono-tabular text-[9px] ${
                      pd.planetStatus === 'confirmed'
                        ? 'text-emerald-300'
                        : pd.planetStatus === 'candidate'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                    }`}
                  >
                    · {planetHint}
                  </span>
                )}
              </button>
            );
          })}

        {galaxyView &&
          enteredGalaxyId &&
          enteredGalaxyObjects.map((obj) => {
            const isSelected = selectedInteriorObjectId === obj.id;
            const isBelt = obj.category === 'asteroid-belt';
            const isSmbh = obj.category === 'smbh';
            return (
              <button
                key={obj.id}
                ref={(el) => {
                  galaxyInteriorLabelRefs.current[obj.id] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectInteriorObject?.(obj.id, false);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectInteriorObject?.(obj.id, false);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectInteriorObject?.(obj.id, true);
                }}
                onPointerEnter={() => {
                  hoveredGalacticTargetRef.current = { kind: 'galaxy-interior-object', id: obj.id };
                }}
                onPointerLeave={() => {
                  if (
                    hoveredGalacticTargetRef.current?.kind === 'galaxy-interior-object' &&
                    hoveredGalacticTargetRef.current.id === obj.id
                  ) {
                    hoveredGalacticTargetRef.current = null;
                  }
                }}
                title={`${obj.name} (${obj.categoryLabel}) · ${obj.massOrScaleLabel} — click to fly close, double-click to inspect inside`}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                  isSelected
                    ? 'bg-[#081d2a]/95 border border-cyan-300 text-cyan-100'
                    : isSmbh
                      ? 'bg-[#1c1306]/92 border border-amber-400/65 text-amber-100 hover:border-amber-300'
                      : isBelt
                        ? 'bg-[#0b1824]/92 border border-teal-400/60 text-teal-100 hover:border-teal-300'
                        : 'bg-[#070b14]/86 border border-slate-700/80 text-slate-200 hover:border-cyan-400/65 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: obj.colorHex }}
                />
                <span className="font-medium">{obj.name}</span>
                <span className="font-mono-tabular text-[9px] text-cyan-300/90">
                  {obj.categoryLabel}
                </span>
              </button>
            );
          })}

        {galaxyView &&
          galaxyScaleMode === 'cosmic-web' &&
          (cosmicWebNodes.length > 0 ? cosmicWebNodes.map((n) => n.record) : COSMIC_WEB_NODES).map(
            (rec) => {
              const isSelected = selectedCosmicWebId === rec.id;
              const isOrigin = rec.id === 'cw-local-group';
              const isVoid = rec.category === 'void';
              const isHorizon = rec.category === 'jwst-horizon';
              return (
                <button
                  key={rec.id}
                  ref={(el) => {
                    cosmicWebLabelRefs.current[rec.id] = el;
                  }}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button === 0) {
                      labelPointerHandledRef.current = true;
                      onSelectCosmicWeb?.(rec.id);
                    }
                  }}
                  onClick={() => {
                    if (labelPointerHandledRef.current) {
                      labelPointerHandledRef.current = false;
                      return;
                    }
                    onSelectCosmicWeb?.(rec.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (isOrigin) {
                      onChangeGalaxyScaleMode?.('local-group');
                    } else {
                      onSelectCosmicWeb?.(rec.id);
                    }
                  }}
                  onPointerEnter={() => {
                    hoveredGalacticTargetRef.current = { kind: 'cosmic-web', id: rec.id };
                  }}
                  onPointerLeave={() => {
                    if (
                      hoveredGalacticTargetRef.current?.kind === 'cosmic-web' &&
                      hoveredGalacticTargetRef.current.id === rec.id
                    ) {
                      hoveredGalacticTargetRef.current = null;
                    }
                  }}
                  title={`${rec.name} · ${rec.distanceLabel} — ${rec.flowSummary}${isOrigin ? ' (double-click to zoom into 44 Galaxies)' : ''}`}
                  style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                  className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'bg-[#1a1428]/95 border border-amber-300 text-amber-100'
                      : isOrigin
                        ? 'bg-[#071624]/92 border border-cyan-400/70 text-cyan-100 hover:border-cyan-300'
                        : isHorizon
                          ? 'bg-[#220a18]/92 border border-rose-400/70 text-rose-100 hover:border-rose-300'
                          : isVoid
                            ? 'bg-[#0d0d24]/88 border border-indigo-400/55 text-indigo-200 hover:border-indigo-300'
                            : 'bg-[#070b14]/86 border border-slate-700/80 text-slate-200 hover:border-amber-400/65 hover:text-white'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: rec.colorHex }}
                  />
                  <span className="font-medium">{rec.name}</span>
                  <span className="font-mono-tabular text-[9px] text-amber-300/90">
                    {isOrigin
                      ? 'Home'
                      : rec.redshift && rec.category === 'jwst-horizon'
                        ? `z=${rec.redshift}`
                        : `${rec.distanceMly} Mly`}
                  </span>
                </button>
              );
            }
          )}

        {systemResonances.map((res) => {
          const isFirstOrder = res.p - res.q === 1;
          return (
            <div
              key={res.id}
              ref={(el) => {
                resonanceLabelRefs.current[res.id] = el;
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/92 text-[10px] whitespace-nowrap border ${
                isFirstOrder
                  ? 'border-amber-400/65 text-amber-200'
                  : 'border-sky-400/60 text-sky-200'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: res.innerBody.swatchColor }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: res.outerBody.swatchColor }}
              />
              <span className="font-mono-tabular font-semibold">{res.ratioLabel}</span>
              <span className="text-slate-300">
                {shortResonanceBodyName(res.innerBody.name)} ·{' '}
                {shortResonanceBodyName(res.outerBody.name)}
              </span>
              <span
                ref={(el) => {
                  resonanceSepRefs.current[res.id] = el;
                }}
                className="font-mono-tabular text-[9px] text-amber-300"
              />
            </div>
          );
        })}

        {systemResonances.slice(0, 8).map((res) => {
          const style = getResonanceHarmonicStyle(res.p, res.q, res.deviationPct);
          return (
            <button
              key={`map-${res.id}`}
              ref={(el) => {
                resonanceMapLabelRefs.current[res.id] = el;
              }}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.button === 0) {
                  labelPointerHandledRef.current = true;
                  onSelectBody(res.innerBody.id);
                }
              }}
              onClick={() => {
                if (labelPointerHandledRef.current) {
                  labelPointerHandledRef.current = false;
                  return;
                }
                onSelectBody(res.innerBody.id);
              }}
              style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
              title={`${res.ratioLabel} ${style.stabilityLabel} (${res.innerBody.name} / ${res.outerBody.name}, Δ${res.deviationPct.toFixed(2)}%) — click to focus ${res.innerBody.name}`}
              className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 text-[10px] whitespace-nowrap border cursor-pointer hover:brightness-115 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${style.badgeBorderClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: style.cssHex }}
              />
              <span className={`font-mono-tabular font-bold ${style.badgeTextClass}`}>
                {res.ratioLabel}
              </span>
              <span className="text-slate-300">
                {shortResonanceBodyName(res.innerBody.name)}–
                {shortResonanceBodyName(res.outerBody.name)}
              </span>
            </button>
          );
        })}

        {showResonanceChains &&
          systemResonanceChainAnalysis.allLinks.map((link) => {
            const isSelected = selectedResonanceChainLinkId === link.id;
            const isHovered = hoveredResonanceChainLinkId === link.id;
            return (
              <button
                key={`chain-${link.id}`}
                ref={(el) => {
                  resonanceChainLabelRefs.current[link.id] = el;
                }}
                type="button"
                onMouseEnter={() => onHoverResonanceChainLink?.(link.id)}
                onMouseLeave={() => onHoverResonanceChainLink?.(null)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) {
                    labelPointerHandledRef.current = true;
                    onSelectResonanceChainLink?.(isSelected ? null : link.id);
                  }
                }}
                onClick={() => {
                  if (labelPointerHandledRef.current) {
                    labelPointerHandledRef.current = false;
                    return;
                  }
                  onSelectResonanceChainLink?.(isSelected ? null : link.id);
                }}
                style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
                title={`${link.innerName} ↔ ${link.outerName} ${link.ratioLabel} (${link.style.stabilityLabel}, Δ${link.deviationPct.toFixed(2)}%) — click to inspect chain link`}
                className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/95 text-[10px] whitespace-nowrap border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
                  isSelected
                    ? 'border-white/80 ring-1 ring-emerald-400/70'
                    : isHovered
                      ? 'border-emerald-300/90 brightness-115'
                      : link.style.badgeBorderClass
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-3 border-t-2 border-dashed shrink-0"
                  style={{ borderColor: link.style.cssHex }}
                />
                <span className={`font-mono-tabular font-bold ${link.style.badgeTextClass}`}>
                  {link.ratioLabel}
                </span>
                <span className="text-slate-200">
                  {link.innerName}–{link.outerName}
                </span>
              </button>
            );
          })}

        {proximityPairs.map((pair) => (
          <button
            key={pair.id}
            ref={(el) => {
              proximityLabelRefs.current[pair.id] = el;
            }}
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button === 0) {
                labelPointerHandledRef.current = true;
                onSelectBody(pair.isStarPair ? pair.bodyB.id : pair.bodyA.id);
              }
            }}
            onClick={() => {
              if (labelPointerHandledRef.current) {
                labelPointerHandledRef.current = false;
                return;
              }
              onSelectBody(pair.isStarPair ? pair.bodyB.id : pair.bodyA.id);
            }}
            style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
            title={`Close approach marker (${pair.bodyA.name} – ${pair.bodyB.name}) — click to inspect`}
            className="absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/94 border border-cyan-400/70 text-[10px] whitespace-nowrap cursor-pointer hover:brightness-115 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-400"
          >
            <span
              ref={(el) => {
                proximityDotRefs.current[pair.id] = el;
              }}
              className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0"
            />
            <span
              ref={(el) => {
                proximityDistRefs.current[pair.id] = el;
              }}
              className="font-mono-tabular font-semibold text-cyan-200"
            />
            <span className="text-slate-400">
              {shortProximityBodyName(pair.bodyA.name)}–{shortProximityBodyName(pair.bodyB.name)}
            </span>
            <span
              ref={(el) => {
                proximityHillRefs.current[pair.id] = el;
              }}
              className="font-mono-tabular text-[9px] text-slate-300"
            />
          </button>
        ))}
        <button
          ref={spectralClassBadgeRef}
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.button === 0) {
              labelPointerHandledRef.current = true;
              onSelectBody(system.star.id);
            }
          }}
          onClick={() => {
            if (labelPointerHandledRef.current) {
              labelPointerHandledRef.current = false;
              return;
            }
            onSelectBody(system.star.id);
          }}
          style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
          title={`Spectral class ${hostSpectralInfo.mkCode} (${hostSpectralInfo.spec.typeTag} · ${hostSpectralInfo.spec.tempRange}) — click to focus ${system.star.name}`}
          className={`absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/92 border text-[10px] whitespace-nowrap cursor-pointer hover:brightness-110 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-yellow-400 ${hostSpectralInfo.spec.badgeBorderClass}`}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: hostSpectralInfo.spec.colorHex }}
          />
          <span
            className={`font-mono-tabular font-semibold ${hostSpectralInfo.spec.badgeTextClass}`}
          >
            {hostSpectralInfo.mkCode}
          </span>
          <span className="text-slate-300">
            {hostSpectralInfo.spec.typeTag} · {hostSpectralInfo.spec.classificationLabel}
          </span>
          <span className="font-mono-tabular text-slate-400">
            {system.starTempK.toLocaleString('en-US')} K
          </span>
          <span className="hidden sm:inline-flex items-center gap-0.5 pl-1 ml-0.5 border-l border-slate-700/80 font-mono-tabular text-[9px]">
            {SPECTRAL_CLASS_ORDER.map((cls) => {
              const activeCls = cls === hostSpectralInfo.spec.key;
              return (
                <span
                  key={cls}
                  className={
                    activeCls
                      ? 'px-1 rounded font-bold text-slate-950'
                      : 'text-slate-500 px-0.5'
                  }
                  style={
                    activeCls
                      ? { backgroundColor: SPECTRAL_CLASS_SPECS[cls].colorHex }
                      : undefined
                  }
                >
                  {cls}
                </span>
              );
            })}
          </span>
        </button>
        <div
          ref={rotationBadgeRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#070b14]/92 border border-cyan-400/55 text-[10px] font-mono-tabular whitespace-nowrap text-cyan-200"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          <span ref={rotationTextRef} className="font-medium" />
        </div>
        {HALO_POINT_IDS.map((pid) => {
          const borderClass =
            pid === 'L1'
              ? 'border-sky-400/65 text-sky-200'
              : pid === 'L2'
                ? 'border-amber-400/65 text-amber-200'
                : 'border-rose-400/65 text-rose-200';
          return (
            <div
              key={`halo-lbl-${pid}`}
              ref={(el) => {
                haloLabelRefs.current[pid] = el;
              }}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`pointer-events-none absolute flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#070b14]/94 border text-[10px] font-mono-tabular whitespace-nowrap ${borderClass}`}
            >
              <span className="font-semibold">{pid}</span>
              <span className="text-slate-300">Halo</span>
            </div>
          );
        })}
      </div>

      {/* Interactive Hill Sphere / Roche Lobe / SOI Measurement Cursor HUD */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
        <div
          ref={hillReticleRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute w-6 h-6"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <circle
              cx="12"
              cy="12"
              r="7.5"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1"
              strokeOpacity="0.85"
            />
            <line x1="12" y1="1" x2="12" y2="5.5" stroke="#fbbf24" strokeWidth="1.1" />
            <line x1="12" y1="18.5" x2="12" y2="23" stroke="#fbbf24" strokeWidth="1.1" />
            <line x1="1" y1="12" x2="5.5" y2="12" stroke="#22d3ee" strokeWidth="1.1" />
            <line x1="18.5" y1="12" x2="23" y2="12" stroke="#22d3ee" strokeWidth="1.1" />
          </svg>
        </div>

        <div
          ref={hillCursorRef}
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute w-[264px] rounded-lg border border-cyan-400/55 bg-[#070b14]/95 px-3 py-2 text-slate-100 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/90">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                ref={hillCursorSwatchRef}
                className="w-2 h-2 rounded-full shrink-0"
              />
              <span
                ref={hillCursorNameRef}
                className="font-display text-xs font-semibold text-white truncate"
              />
            </div>
            <span className="font-mono-tabular text-[9px] uppercase tracking-wider text-cyan-300 shrink-0">
              Gravity Probe
            </span>
          </div>
          <div
            ref={hillCursorSubtitleRef}
            className="text-[10px] text-slate-400 truncate mt-1 mb-1.5"
          />

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">Roche Lobe Cap.</span>
              <div className="text-right min-w-0">
                <span
                  ref={hillCursorRocheVolRef}
                  className="font-mono-tabular font-semibold text-amber-300 block"
                />
                <span
                  ref={hillCursorRocheRadRef}
                  className="font-mono-tabular text-[10px] text-amber-200/80 block"
                />
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">SOI Radius</span>
              <div className="text-right">
                <span
                  ref={hillCursorSoiRef}
                  className="font-mono-tabular font-semibold text-emerald-300"
                />
                <span
                  ref={hillCursorSoiSubRef}
                  className="font-mono-tabular text-[10px] text-slate-400 ml-1.5"
                />
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">Hill Sphere</span>
              <div className="text-right">
                <span
                  ref={hillCursorHillRef}
                  className="font-mono-tabular font-semibold text-cyan-300"
                />
                <span
                  ref={hillCursorHillSubRef}
                  className="font-mono-tabular text-[10px] text-slate-400 ml-1.5"
                />
              </div>
            </div>
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
            <span>
              Tidal Roche: <span ref={hillCursorLimitRef} className="text-slate-200" />
            </span>
            <span>
              q: <span ref={hillCursorMassRatioRef} className="text-slate-200" />
            </span>
          </div>

          <div
            ref={hillCursorStabilityRowRef}
            style={{ display: 'none' }}
            className="mt-1.5 pt-1.5 border-t border-slate-800/80 space-y-1"
          >
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400">Stability Integrity</span>
              <span ref={hillCursorStabilityPctRef} className="font-mono-tabular text-sky-300" />
            </div>
            <div className="relative h-1.5 w-full rounded-full bg-slate-800/95 overflow-hidden">
              <div
                ref={hillCursorStabilityFillRef}
                className="h-full rounded-full transition-[width] duration-100"
                style={{
                  width: '0%',
                  background: 'linear-gradient(90deg, #ef4444 0%, #f59e0b 32%, #38bdf8 68%, #2563eb 100%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Interactive Lagrange Point Hover Tooltip (Stability Type, Primary Distance & CSV Export) */}
        <div
          ref={lagrangeTooltipRef}
          role="tooltip"
          onPointerEnter={() => {
            lagrangeTooltipHoveredRef.current = true;
            cancelLagrangeTooltipHide();
          }}
          onPointerLeave={() => {
            lagrangeTooltipHoveredRef.current = false;
            cancelLagrangeTooltipHide();
            hoveredLagrangeRef.current = null;
            setLagrangeCsvExported(false);
          }}
          style={{ opacity: 0, left: 0, top: 0, pointerEvents: 'none' }}
          className="absolute w-[252px] rounded-lg border border-emerald-400/55 bg-[#070b14]/96 px-3 py-2 text-slate-100 shadow-2xl transition-opacity duration-100"
        >
          <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-800/90">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                ref={lagrangeTooltipPointIdRef}
                className="font-mono-tabular text-xs font-bold shrink-0"
              />
              <span
                ref={lagrangeTooltipRoleRef}
                className="font-display text-[11px] font-medium text-slate-200 truncate"
              />
            </div>
            <span
              ref={lagrangeTooltipPairRef}
              className="font-mono-tabular text-[10px] text-slate-400 whitespace-nowrap shrink-0"
            />
          </div>

          <div className="mt-1.5 space-y-1.5 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">Stability</span>
              <span
                ref={lagrangeTooltipStabilityRef}
                className="font-mono-tabular font-semibold whitespace-nowrap"
              />
            </div>
            <div
              ref={lagrangeTooltipStabilityDetailRef}
              className="text-[10px] text-slate-400 leading-snug"
            />

            <div className="pt-1 border-t border-slate-800/80 flex items-baseline justify-between gap-2">
              <span
                ref={lagrangeTooltipPrimaryLabelRef}
                className="text-slate-400 truncate"
              />
              <div className="text-right shrink-0">
                <span
                  ref={lagrangeTooltipPrimaryAURef}
                  className="font-mono-tabular font-semibold text-white block"
                />
                <span
                  ref={lagrangeTooltipPrimaryKmRef}
                  className="font-mono-tabular text-[10px] text-slate-400 block"
                />
              </div>
            </div>
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] text-slate-400 font-mono-tabular">
            <span ref={lagrangeTooltipSecondaryRef} className="truncate" />
            <span ref={lagrangeTooltipJacobiRef} className="text-slate-300 shrink-0" />
          </div>

          <div
            ref={lagrangeTooltipHintRef}
            style={{ display: 'none' }}
            className="mt-1 pt-1 border-t border-slate-800/70 text-[9px] font-mono-tabular text-sky-300/90"
          />

          <div className="mt-2 pt-1.5 border-t border-slate-800/80">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleExportLagrangeTrajectoryCsv}
              className={`w-full flex items-center justify-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                lagrangeCsvExported
                  ? 'border-emerald-400/70 bg-emerald-950/85 text-emerald-200'
                  : 'border-slate-700/90 bg-slate-900/95 text-slate-100 hover:border-sky-400/75 hover:bg-slate-800/95 hover:text-white'
              }`}
            >
              {lagrangeCsvExported ? (
                <svg
                  viewBox="0 0 16 16"
                  className="w-3.5 h-3.5 shrink-0 text-emerald-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 16 16"
                  className="w-3.5 h-3.5 shrink-0 text-sky-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 2.5v7.5" />
                  <path d="m5 7.2 3 3 3-3" />
                  <path d="M3 12.5h10" />
                </svg>
              )}
              <span>{lagrangeCsvExported ? 'Exported CSV' : 'Export Trajectory CSV'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Ghost Spacecraft Path Hover Tooltip (Time-to-Arrival Indicator) */}
        <div
          ref={ghostTooltipRef}
          role="tooltip"
          style={{ opacity: 0, left: 0, top: 0 }}
          className="pointer-events-none absolute w-[268px] rounded-lg border border-sky-400/60 bg-[#070b14]/96 px-3 py-2 text-slate-100 shadow-2xl transition-opacity duration-100"
        >
          <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-800/90">
            <span
              ref={ghostTooltipRouteRef}
              className="font-mono-tabular text-xs font-bold text-white whitespace-nowrap shrink-0"
            />
            <span
              ref={ghostTooltipProfileRef}
              className="font-display text-[10px] text-sky-200 truncate"
            />
          </div>

          <div className="mt-1.5 space-y-1.5 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">Time to Arrival</span>
              <span
                ref={ghostTooltipSimRateRef}
                className="font-mono-tabular text-[10px] text-sky-300 whitespace-nowrap"
              />
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span
                ref={ghostTooltipArrivalMainRef}
                className="font-mono-tabular text-sm font-semibold text-emerald-300 whitespace-nowrap"
              />
              <span
                ref={ghostTooltipArrivalEtaRef}
                className="font-mono-tabular text-[10px] font-medium text-sky-200 whitespace-nowrap"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="relative h-1.5 flex-1 rounded-full bg-slate-800/95 overflow-hidden">
                <div
                  ref={ghostTooltipProgressFillRef}
                  className="h-full rounded-full"
                  style={{
                    width: '0%',
                    background: 'linear-gradient(90deg, #38bdf8 0%, #34d399 100%)',
                  }}
                />
              </div>
              <span
                ref={ghostTooltipProgressPctRef}
                className="font-mono-tabular text-[10px] text-slate-400 w-7 text-right shrink-0"
              />
            </div>

            <div className="pt-1 border-t border-slate-800/80 flex items-baseline justify-between gap-2">
              <span className="text-slate-400 shrink-0">Mission Transit</span>
              <div className="text-right whitespace-nowrap">
                <span
                  ref={ghostTooltipMissionTofRef}
                  className="font-mono-tabular font-semibold text-white"
                />
                <span className="text-slate-600 mx-1">·</span>
                <span
                  ref={ghostTooltipMissionRemRef}
                  className="font-mono-tabular text-[10px] text-slate-400"
                />
              </div>
            </div>
          </div>

          <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
            <span ref={ghostTooltipVelocityRef} className="text-slate-300 whitespace-nowrap" />
            <span ref={ghostTooltipDeltaVRef} className="text-amber-300 whitespace-nowrap" />
          </div>

          <div className="mt-1 pt-1 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
            <span className="text-slate-400 shrink-0">Departure Burn</span>
            <span ref={ghostTooltipThrustRef} className="text-orange-300 font-medium truncate" />
          </div>

          <div
            ref={ghostTooltipAssistRowRef}
            style={{ display: 'none' }}
            className="mt-1 pt-1 border-t border-slate-800/70 items-center justify-between gap-2 text-[10px] font-mono-tabular"
          >
            <span className="text-slate-400 shrink-0">Gravity Assist</span>
            <span ref={ghostTooltipAssistTextRef} className="text-emerald-300 font-medium truncate" />
          </div>

          <div
            ref={ghostTooltipProxRowRef}
            style={{ display: 'none' }}
            className="mt-1 pt-1 border-t border-slate-800/70 items-center justify-between gap-2 text-[10px] font-mono-tabular"
          >
            <span className="text-slate-400 shrink-0">Collision Proximity</span>
            <span ref={ghostTooltipProxTextRef} className="font-medium truncate" />
          </div>
        </div>
      </div>

      {/* Top-Center Analytical Indicator Stack: Orbital Phasing, Ideal Circular Orbit, Sun–Earth L1–L5, Tidal Forces, Collision Proximity, Resonance Map, Light-Travel Delay, Stability Heatmap & Active Resonances */}
      {(orbitPhaseHud.draggingBodyId !== null ||
        orbitPhaseHud.shiftedBodies.length > 0 ||
        showCircularOrbits ||
        showSunEarthLagrange ||
        showLagrangePath ||
        showHaloOrbits ||
        showTidalForces ||
        lightTravelDelay ||
        showCollisionProximity ||
        showResonanceMap ||
        showConstellations ||
        showCelestialSphere ||
        showAllVelocityVectors ||
        (vrEnvironment !== 'deep-space' && vrEnvironmentDesktopPreview) ||
        (showHillSphere && showStabilityHeatmap) ||
        (showResonances && activeResonances.length > 0)) && (
        <div className="pointer-events-none fixed top-[58px] left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
          <div
            aria-hidden={zenMode}
            className={`flex flex-col items-center gap-1.5 zen-hud-layer ${
              zenMode ? 'zen-hud-hidden zen-hud-offset-top' : 'zen-hud-visible'
            }`}
          >
          {(orbitPhaseHud.draggingBodyId !== null || orbitPhaseHud.shiftedBodies.length > 0) && (
            <div
              role="status"
              aria-live="polite"
              aria-label="Interactive orbital phasing readout"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-cyan-400/50 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
            >
              <span className="font-display font-semibold text-cyan-200 whitespace-nowrap">
                Orbital Phasing
              </span>
              {orbitPhaseHud.draggingBodyId ? (
                <div className="flex items-center gap-2 font-mono-tabular">
                  <span className="font-semibold text-white whitespace-nowrap">
                    {orbitPhaseHud.draggingBodyName}
                  </span>
                  <span className="text-slate-300 whitespace-nowrap">
                    Lon {orbitPhaseHud.draggingLongitudeDeg.toFixed(1)}°
                  </span>
                  <span className="text-cyan-300 font-semibold whitespace-nowrap">
                    Δ {formatSignedPhaseDeg(orbitPhaseHud.draggingOffsetDeg)}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
                  {orbitPhaseHud.shiftedBodies.slice(0, 3).map((item) => (
                    <span
                      key={item.id}
                      className="text-slate-300 whitespace-nowrap"
                    >
                      <span className="text-white font-medium">{item.name}</span>{' '}
                      <span className="text-cyan-300">
                        {formatSignedPhaseDeg(item.offsetDeg)}
                      </span>
                    </span>
                  ))}
                  {orbitPhaseHud.shiftedBodies.length > 3 && (
                    <span className="text-slate-400 whitespace-nowrap">
                      +{orbitPhaseHud.shiftedBodies.length - 3} more
                    </span>
                  )}
                </div>
              )}
              {orbitPhaseHud.shiftedBodies.length > 0 && !orbitPhaseHud.draggingBodyId && (
                <>
                  <span className="text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={handleResetOrbitPhases}
                    className="px-1.5 py-0.5 rounded border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Reset Phases
                  </button>
                </>
              )}
            </div>
          )}
          {showCircularOrbits && (() => {
            const samplePlanet = pickHighlightEccentricPlanet(system, focusedBodyId);
            const metrics = samplePlanet ? computeApsidalDeviationMetrics(samplePlanet) : null;
            return (
              <div
                role="note"
                aria-label="Ideal circular orbit versus Keplerian ellipse eccentricity comparison"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-amber-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <span className="font-display font-semibold text-amber-200 whitespace-nowrap">
                  Orbital Eccentricity
                </span>
                <div className="flex items-center gap-2 font-mono-tabular">
                  <span className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap">
                    <span className="w-3 border-t border-dashed border-sky-400 shrink-0" />
                    <span>Ideal Circle (e=0)</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap">
                    <span className="w-3 h-0.5 rounded-full bg-slate-200 shrink-0" />
                    <span>Keplerian Ellipse</span>
                  </span>
                </div>
                {metrics && (
                  <>
                    <span className="hidden md:inline text-slate-600">|</span>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
                      <span className="font-semibold text-white whitespace-nowrap">
                        {metrics.bodyName}
                      </span>
                      <span className="text-amber-300 whitespace-nowrap">
                        e={metrics.eccentricity.toFixed(4)} (±{metrics.radialDeviationPct.toFixed(1)}%)
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-amber-200/90 whitespace-nowrap">
                        q {formatEccentricityAU(metrics.perihelionAU)}
                      </span>
                      <span className="text-slate-500">/</span>
                      <span className="text-violet-300 whitespace-nowrap">
                        Q {formatEccentricityAU(metrics.aphelionAU)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })()}
          {showLagrangePath && (() => {
            const targetPlanet = pickLagrangePathTargetPlanet(system, focusedBodyId);
            const telemetry = targetPlanet
              ? computeLagrangePathTelemetry(system, targetPlanet)
              : null;
            const maneuverTelemetry =
              targetPlanet && selectedLagrangeTarget
                ? computeGhostManeuverTelemetry(system, targetPlanet, selectedLagrangeTarget)
                : null;
            const gravityAssistTelemetry =
              targetPlanet && selectedLagrangeTarget && gravityAssistEnabled
                ? computeGravityAssistTelemetry(system, targetPlanet, selectedLagrangeTarget)
                : null;
            return (
              <div
                role="note"
                aria-label="Lagrange Point Path mission trajectory planning overlay legend"
                className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                  <span className="font-display font-semibold text-emerald-200 whitespace-nowrap">
                    Lagrange Point Path
                  </span>
                  {telemetry && (
                    <span className="font-mono-tabular text-white whitespace-nowrap">
                      {telemetry.primaryName} – {telemetry.secondaryName}
                    </span>
                  )}
                  <span className="hidden sm:inline text-slate-600">|</span>
                  <div
                    role="group"
                    aria-label="Lagrange trajectory layer filter"
                    className="flex items-center gap-1 font-mono-tabular"
                  >
                    {(
                      [
                        { id: 'all', label: 'All Regions' },
                        { id: 'manifolds', label: 'L1/L2 Transfer' },
                        { id: 'stable-zones', label: 'L4/L5 Stable' },
                      ] as const
                    ).map((opt) => {
                      const active = lagrangePathFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLagrangePathFilter(opt.id)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-100 font-semibold'
                              : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden md:inline text-slate-600">|</span>
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 font-mono-tabular text-slate-300">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-2 rounded-xs bg-emerald-400/35 border border-emerald-400 shrink-0" />
                      <span>Stable Basin (L4/L5)</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-3 h-0.5 bg-sky-400 shrink-0" />
                      <span>Wˢ Approach</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-3 h-0.5 bg-amber-400 shrink-0" />
                      <span>3D Halo</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-3 border-t border-dashed border-rose-400 shrink-0" />
                      <span>Wᵘ / Saddle</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-3 border-t border-dashed border-sky-200 shrink-0" />
                      <span>Ghost Transfer</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-2 rounded-xs bg-sky-400/20 border border-amber-400/80 shrink-0" />
                      <span>Buffer Zone</span>
                    </span>
                  </div>
                  {telemetry && (
                    <>
                      <span className="hidden lg:inline text-slate-600">|</span>
                      <div className="hidden lg:flex items-center gap-2 font-mono-tabular text-slate-300 whitespace-nowrap">
                        <span>
                          μ={formatMassRatioScientific(telemetry.muPhys)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span>
                          L1/L2 {formatLagrangeDistanceKm(telemetry.l1DistanceKm)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span>
                          Cⱼ {telemetry.jacobiL1.toFixed(4)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-amber-300">
                          Δv ~{telemetry.l12StationKeepingMsYr.toFixed(1)} m/s·yr
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={
                            telemetry.isL4L5Stable ? 'text-emerald-300' : 'text-rose-300'
                          }
                        >
                          {telemetry.isL4L5Stable ? 'L4/L5 Stable' : 'L4/L5 Unstable'}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Ghost Spacecraft Maneuver Target Selector & Mission Telemetry */}
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 pt-1 border-t border-slate-800/80 w-full font-mono-tabular">
                  <span className="text-sky-200 font-semibold whitespace-nowrap">
                    Ghost Maneuver
                  </span>
                  <div
                    role="group"
                    aria-label="Select destination Lagrange point for ghost spacecraft maneuver"
                    className="flex items-center gap-1"
                  >
                    {LAGRANGE_TARGET_IDS.map((lId) => {
                      const active = selectedLagrangeTarget === lId;
                      return (
                        <button
                          key={lId}
                          type="button"
                          aria-pressed={active}
                          title={
                            active
                              ? `Hide ghost spacecraft transfer to ${lId}`
                              : `Plot ghost spacecraft transfer from ${targetPlanet?.name ?? 'body'} to ${lId}`
                          }
                          onClick={() =>
                            setSelectedLagrangeTarget((prev) => (prev === lId ? null : lId))
                          }
                          className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-sky-300/80 bg-sky-400/20 text-sky-100 font-semibold'
                              : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-sky-400/60 hover:text-white'
                          }`}
                        >
                          {lId}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    aria-pressed={gravityAssistEnabled}
                    disabled={!selectedLagrangeTarget}
                    title={
                      selectedLagrangeTarget
                        ? gravityAssistEnabled
                          ? 'Switch back to direct Lagrange transfer'
                          : 'Visualize a moon or planetary gravity-assist slingshot to reduce Δv'
                        : 'Select a Lagrange target (L1–L5) to enable gravity assist'
                    }
                    onClick={() => setGravityAssistEnabled((prev) => !prev)}
                    className={`px-2 py-0.5 rounded border text-[10px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
                      !selectedLagrangeTarget
                        ? 'border-slate-800 bg-[#0a0f1c] text-slate-600 cursor-not-allowed'
                        : gravityAssistEnabled
                          ? 'border-emerald-300/80 bg-emerald-500/20 text-emerald-100 font-semibold cursor-pointer'
                          : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-emerald-400/60 hover:text-white cursor-pointer'
                    }`}
                  >
                    Gravity Assist
                  </button>
                  {onOpenLagrangePotentialSurface && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLagrangePotentialSurface(selectedLagrangeTarget ?? 'L2')
                      }
                      title="Open D3 stability potential well surface around the selected Lagrange point (Shift+U)"
                      className="px-2 py-0.5 rounded border border-cyan-400/55 bg-cyan-500/15 hover:bg-cyan-500/25 text-[10px] font-medium text-cyan-200 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                    >
                      Potential Surface
                    </button>
                  )}
                  {maneuverTelemetry ? (
                    <>
                      <span className="hidden sm:inline text-slate-600">|</span>
                      <div
                        onPointerEnter={(e) => {
                          const rect = mountRef.current?.getBoundingClientRect();
                          if (!rect) return;
                          hoveredGhostPathRef.current = {
                            relX: e.clientX - rect.left,
                            relY: e.clientY - rect.top,
                            source: 'hud',
                          };
                        }}
                        onPointerMove={(e) => {
                          const rect = mountRef.current?.getBoundingClientRect();
                          if (!rect) return;
                          hoveredGhostPathRef.current = {
                            relX: e.clientX - rect.left,
                            relY: e.clientY - rect.top,
                            source: 'hud',
                          };
                        }}
                        onPointerLeave={() => {
                          if (hoveredGhostPathRef.current?.source === 'hud') {
                            hoveredGhostPathRef.current = null;
                          }
                        }}
                        className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-slate-300 whitespace-nowrap cursor-help"
                      >
                        <span className="text-white font-semibold">
                          {maneuverTelemetry.secondaryName} → {maneuverTelemetry.targetId}
                        </span>
                        <span className="text-slate-600">·</span>
                        {gravityAssistTelemetry ? (
                          <>
                            <span className="text-emerald-200 font-medium">
                              via {gravityAssistTelemetry.assistBody.name}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span>
                              Δv{' '}
                              <span className="text-emerald-300 font-semibold">
                                {formatManeuverDeltaV(
                                  gravityAssistTelemetry.assistedTotalDeltaVKmS
                                )}
                              </span>{' '}
                              <span className="text-slate-500 line-through">
                                {formatManeuverDeltaV(
                                  gravityAssistTelemetry.directTotalDeltaVKmS
                                )}
                              </span>{' '}
                              <span className="text-teal-300 font-semibold">
                                (−{Math.round(gravityAssistTelemetry.deltaVSavedPct)}%)
                              </span>
                            </span>
                            <span className="text-slate-600">·</span>
                            <span>
                              ToF{' '}
                              <span className="text-sky-200 font-semibold">
                                {formatManeuverTofDays(gravityAssistTelemetry.assistedTofDays)}
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-sky-200">
                              {maneuverTelemetry.maneuverLabel}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span>
                              Δv{' '}
                              <span className="text-amber-300 font-semibold">
                                {formatManeuverDeltaV(maneuverTelemetry.totalDeltaVKmS)}
                              </span>
                            </span>
                            <span className="text-slate-600">·</span>
                            <span>
                              ToF{' '}
                              <span className="text-emerald-300 font-semibold">
                                {formatManeuverTofDays(maneuverTelemetry.tofDays)}
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-400 whitespace-nowrap">
                      Select L1–L5 to plot spacecraft transfer
                    </span>
                  )}
                </div>

                {/* Automated Ghost-Path Collision Proximity Buffer Readout */}
                {selectedLagrangeTarget && (
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 pt-1 border-t border-slate-800/70 w-full font-mono-tabular text-[10px]">
                    <span className="text-slate-400 font-medium whitespace-nowrap">
                      Collision Proximity
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    {ghostBufferAlerts.length === 0 ? (
                      <span className="text-emerald-300 whitespace-nowrap">
                        ● Buffer Zone Clear
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
                        {ghostBufferAlerts.slice(0, 3).map((alert) => (
                          <button
                            key={alert.bodyId}
                            type="button"
                            onClick={() => {
                              if (alert.bodyKind === 'moon' && alert.parentPlanetId) {
                                const moonId = alert.bodyId.split(':')[1];
                                onSelectBody(alert.parentPlanetId);
                                if (moonId) onSelectMoon?.(alert.parentPlanetId, moonId);
                              } else {
                                onSelectBody(alert.bodyId);
                              }
                            }}
                            title={`Focus ${alert.bodyName} (${alert.severityLabel} — ${formatBufferClearanceKm(alert.clearanceKm)} from ghost path)`}
                            className="inline-flex items-center gap-1 whitespace-nowrap hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded-xs"
                            style={{ color: alert.accentHex }}
                          >
                            <span aria-hidden="true">{alert.severityGlyph}</span>
                            <span className="font-semibold">{alert.bodyName}</span>
                            <span className="text-slate-300">
                              ({alert.severityLabel} · {formatBufferClearanceKm(alert.clearanceKm)})
                            </span>
                          </button>
                        ))}
                        {ghostBufferAlerts.length > 3 && (
                          <span className="text-slate-400 whitespace-nowrap">
                            +{ghostBufferAlerts.length - 3} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
          {showHaloOrbits && (() => {
            const haloOverridePlanet = haloPlanetOverrideId
              ? system.planets.find((p) => p.id === haloPlanetOverrideId)
              : undefined;
            const haloPlanet =
              haloOverridePlanet ?? pickLagrangePathTargetPlanet(system, focusedBodyId);
            const haloTele = haloPlanet ? computeHaloOrbitTelemetry(system, haloPlanet) : null;
            const summaryPointId = haloPointFilter === 'all' ? 'L2' : haloPointFilter;
            const summaryPt = haloTele ? haloTele.points[summaryPointId] : null;
            return (
              <div
                role="note"
                aria-label="3D Halo Orbit trajectory families legend and controls"
                className="pointer-events-auto flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                  <span className="font-display font-semibold text-amber-200 whitespace-nowrap">
                    Halo Orbits
                  </span>
                  {haloPlanet && (
                    <div className="flex items-center gap-1 font-mono-tabular">
                      <span className="text-slate-400 whitespace-nowrap">
                        {system.star.name} –
                      </span>
                      <select
                        aria-label="Select planet for Halo Orbit trajectories"
                        value={haloPlanet.id}
                        onChange={(e) => setHaloPlanetOverrideId(e.target.value)}
                        className="rounded border border-slate-700/90 bg-[#0d1424] px-1.5 py-0.5 text-[10px] font-medium text-white cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400"
                      >
                        {system.planets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <span className="hidden sm:inline text-slate-600">|</span>
                  <div
                    role="group"
                    aria-label="Filter Halo Orbits by Lagrange point"
                    className="flex items-center gap-1 font-mono-tabular"
                  >
                    {(
                      [
                        { id: 'all', label: 'All (L1–L3)' },
                        { id: 'L1', label: 'L1' },
                        { id: 'L2', label: 'L2' },
                        { id: 'L3', label: 'L3' },
                      ] as const
                    ).map((opt) => {
                      const active = haloPointFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setHaloPointFilter(opt.id)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                            active
                              ? 'border-amber-300/75 bg-amber-500/20 text-amber-100 font-semibold'
                              : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden sm:inline text-slate-600">|</span>
                  <div
                    role="group"
                    aria-label="Select Northern or Southern Halo Orbit family"
                    className="flex items-center gap-1 font-mono-tabular"
                  >
                    {(
                      [
                        { id: 'both', label: 'N + S' },
                        { id: 'northern', label: 'North (+Z)' },
                        { id: 'southern', label: 'South (−Z)' },
                      ] as const
                    ).map((opt) => {
                      const active = haloFamilyBranch === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setHaloFamilyBranch(opt.id)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 ${
                            active
                              ? 'border-sky-300/75 bg-sky-500/20 text-sky-100 font-semibold'
                              : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {onOpenLagrangePotentialSurface && (
                    <button
                      type="button"
                      onClick={() => onOpenLagrangePotentialSurface(summaryPointId)}
                      title={`Inspect D3 potential well surface around ${summaryPointId}`}
                      className="px-2 py-0.5 rounded border border-cyan-400/55 bg-cyan-500/15 hover:bg-cyan-500/25 text-[10px] font-medium text-cyan-200 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                    >
                      Potential Well
                    </button>
                  )}
                </div>

                {summaryPt && (
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 pt-1 border-t border-slate-800/80 w-full font-mono-tabular text-slate-300">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-0.5 bg-sky-400 shrink-0" />
                      <span>L1</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-0.5 bg-amber-400 shrink-0" />
                      <span>L2</span>
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span className="w-2.5 h-0.5 bg-rose-400 shrink-0" />
                      <span>L3</span>
                    </span>
                    <span className="text-slate-600">|</span>
                    <span className="text-white font-semibold whitespace-nowrap">
                      {summaryPointId} Nominal
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="whitespace-nowrap">
                      Period {formatHaloPeriodDays(summaryPt.periodDays)}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="whitespace-nowrap">
                      Az {formatLagrangeDistanceKm(summaryPt.azAmplitudeKm)}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="whitespace-nowrap text-sky-300">
                      v ~{formatHaloSpeed(summaryPt.characteristicSpeedMs)}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="whitespace-nowrap text-amber-300">
                      Δv ~{summaryPt.stationKeepingMsYr.toFixed(1)} m/s·yr
                    </span>
                  </div>
                )}
              </div>
            );
          })()}
          {(surfaceMaterialSource === 'albedo-map' ||
            Object.keys(bodyMaterialOverrides).length > 0) && (() => {
            const coverage = getSystemAlbedoCoverage(system);
            const activeBodyId = focusedMoonId ?? focusedBodyId ?? 'earth';
            const activeDesc =
              getPlanetaryAlbedoDescriptor(activeBodyId) ??
              (coverage.supportedBodyIds.length > 0
                ? getPlanetaryAlbedoDescriptor(coverage.supportedBodyIds[0])
                : null);
            const overrideCount = Object.keys(bodyMaterialOverrides).length;
            const activeEffSource = activeDesc
              ? resolveEffectiveMaterialSource(
                  activeDesc.bodyId,
                  surfaceMaterialSource,
                  bodyMaterialOverrides
                )
              : 'procedural';
            const isFalseColorActive = surfaceColorMode === 'false-albedo';

            return (
              <div
                role="note"
                aria-label="Dynamic planetary surface material system status and controls"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-emerald-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <span className="font-display font-semibold text-emerald-200 whitespace-nowrap">
                  {surfaceMaterialSource === 'albedo-map'
                    ? 'Real Planetary Albedo Maps'
                    : 'Custom Surface Materials'}
                </span>
                <span className="text-slate-600">·</span>
                {coverage.supportedCount > 0 ? (
                  <span className="font-mono-tabular text-slate-300 whitespace-nowrap">
                    {coverage.supportedPlanets} Planets + {coverage.supportedMoons} Moons Mapped
                  </span>
                ) : (
                  <span className="text-slate-400 whitespace-nowrap">
                    Exoplanet system — procedural synthesis active
                  </span>
                )}
                {isFalseColorActive && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300 whitespace-nowrap">
                      False-color geological overlay active
                    </span>
                  </>
                )}
                {activeDesc && !isFalseColorActive && (
                  <>
                    <span className="hidden sm:inline text-slate-600">|</span>
                    <span className="font-mono-tabular text-slate-200 whitespace-nowrap">
                      {activeDesc.bodyName}:{' '}
                      <span className="text-emerald-300">
                        {activeEffSource === 'albedo-map'
                          ? activeDesc.shortDatasetLabel
                          : 'Procedural'}
                      </span>
                    </span>
                    <span className="hidden md:inline text-slate-600">·</span>
                    <span className="hidden md:inline font-mono-tabular text-slate-400 whitespace-nowrap">
                      Ag {formatAlbedoValue(activeDesc.geometricAlbedo)} · AB{' '}
                      {formatAlbedoValue(activeDesc.bondAlbedo)}
                    </span>
                    {onSetBodyMaterialOverride && (
                      <button
                        type="button"
                        onClick={() =>
                          onSetBodyMaterialOverride(
                            activeDesc.bodyId,
                            activeEffSource === 'albedo-map' ? 'procedural' : 'albedo-map'
                          )
                        }
                        className="px-1.5 py-0.5 rounded border border-slate-700/80 bg-[#0d1424] hover:border-emerald-400/60 hover:text-emerald-200 text-[10px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
                      >
                        {activeEffSource === 'albedo-map'
                          ? `Procedural ${activeDesc.bodyName}`
                          : `Albedo ${activeDesc.bodyName}`}
                      </button>
                    )}
                  </>
                )}
                {overrideCount > 0 && onClearBodyMaterialOverrides && (
                  <button
                    type="button"
                    onClick={onClearBodyMaterialOverrides}
                    className="px-1.5 py-0.5 rounded border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-[10px] font-medium text-amber-200 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400"
                  >
                    Reset {overrideCount} Override{overrideCount > 1 ? 's' : ''}
                  </button>
                )}
                {surfaceMaterialSource === 'albedo-map' && onSetSurfaceMaterialSource && (
                  <button
                    type="button"
                    onClick={() => onSetSurfaceMaterialSource('procedural')}
                    className="px-1.5 py-0.5 rounded border border-slate-700/80 bg-[#0d1424] hover:border-slate-500 text-[10px] text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
                  >
                    Switch All Procedural
                  </button>
                )}
              </div>
            );
          })()}
          {showSunEarthLagrange && (() => {
            const inspectedMeta =
              SUN_EARTH_LAGRANGE_POINTS.find((p) => p.id === selectedSunEarthLPoint) ??
              SUN_EARTH_LAGRANGE_POINTS[1]; // Default summary: L2 (JWST)
            const isSolar = system.id === 'solar';
            return (
              <div
                role="note"
                aria-label="Sun–Earth L1–L5 Lagrange equilibrium overlay legend"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-teal-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <span className="font-display font-semibold text-teal-200 whitespace-nowrap">
                  Sun–Earth L1–L5
                </span>
                {isSolar ? (
                  <>
                    <div className="hidden sm:flex items-center gap-2 font-mono-tabular text-slate-300">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                          <polygon
                            points="6,1.4 10.6,6 6,10.6 1.4,6"
                            fill="none"
                            stroke="#fcd34d"
                            strokeWidth="1.2"
                          />
                          <circle cx="6" cy="6" r="1.3" fill="#fcd34d" />
                        </svg>
                        <span>Saddle L1–L3</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 shrink-0" aria-hidden="true">
                          <circle cx="6" cy="6" r="4.2" fill="none" stroke="#5eead4" strokeWidth="1.2" />
                          <circle cx="6" cy="6" r="1.4" fill="#5eead4" />
                        </svg>
                        <span>Stable L4–L5</span>
                      </span>
                    </div>
                    <span className="hidden sm:inline text-slate-600">|</span>
                    <div className="flex items-center gap-1 font-mono-tabular">
                      {SUN_EARTH_LAGRANGE_POINTS.map((pt) => {
                        const active = selectedSunEarthLPoint === pt.id;
                        const isStable = pt.stability === 'stable';
                        return (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() =>
                              setSelectedSunEarthLPoint((prev) => (prev === pt.id ? null : pt.id))
                            }
                            className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer ${
                              active
                                ? isStable
                                  ? 'border-teal-300 bg-teal-500/25 text-teal-100 font-semibold'
                                  : 'border-amber-300 bg-amber-500/25 text-amber-100 font-semibold'
                                : 'border-slate-700/80 bg-[#0d1424] text-slate-300 hover:border-slate-500 hover:text-white'
                            }`}
                          >
                            {pt.id}
                          </button>
                        );
                      })}
                    </div>
                    <span className="hidden md:inline text-slate-600">|</span>
                    <span className="font-mono-tabular text-slate-300 whitespace-nowrap">
                      <span
                        className={
                          inspectedMeta.stability === 'stable'
                            ? 'text-teal-300 font-semibold'
                            : 'text-amber-300 font-semibold'
                        }
                      >
                        {inspectedMeta.id}
                      </span>{' '}
                      {inspectedMeta.distanceFromEarthLabel} · {inspectedMeta.notableOccupants}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBody('earth')}
                      className="px-1.5 py-0.5 rounded border border-slate-700/90 bg-[#0d1424] text-cyan-200 hover:border-cyan-400/60 hover:text-white transition-colors cursor-pointer font-mono-tabular whitespace-nowrap"
                    >
                      Focus Earth
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-slate-400 whitespace-nowrap">
                      Solar System gravity-balanced frame
                    </span>
                    {onJumpToSystem && (
                      <button
                        type="button"
                        onClick={() => onJumpToSystem('solar')}
                        className="px-2 py-0.5 rounded border border-teal-400/55 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25 hover:text-white transition-colors cursor-pointer font-mono-tabular whitespace-nowrap"
                      >
                        Switch to Sol System
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          {showTidalForces && (() => {
            const fallbackPlanet = pickDefaultTidalFocusPlanet(system);
            return (
              <div
                role="note"
                aria-label="Real-time tidal force vectors legend and telemetry"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-fuchsia-400/50 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
              >
                <span className="font-display font-semibold text-fuchsia-200 whitespace-nowrap">
                  Tidal Forces
                </span>
                <div className="flex items-center gap-2 font-mono-tabular">
                  {TIDAL_FORCE_LEGEND_ITEMS.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap"
                    >
                      <span
                        className="w-2 h-0.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.cssHex }}
                      />
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
                <span className="hidden md:inline text-slate-600">|</span>
                {tidalTelemetry && tidalTelemetry.active ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
                    <span className="font-semibold text-white whitespace-nowrap">
                      {tidalTelemetry.planetName}
                    </span>
                    <span className="text-amber-300 whitespace-nowrap">
                      Star {tidalTelemetry.formattedStarAccel}
                    </span>
                    {tidalTelemetry.moonCount > 0 ? (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-sky-300 whitespace-nowrap">
                          {tidalTelemetry.moonCount === 1
                            ? tidalTelemetry.dominantMoonName
                            : `${tidalTelemetry.moonCount} Moons`}{' '}
                          {tidalTelemetry.formattedTotalMoonAccel}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={
                            tidalTelemetry.tidalPhase === 'spring'
                              ? 'text-fuchsia-300 font-semibold whitespace-nowrap'
                              : tidalTelemetry.tidalPhase === 'neap'
                                ? 'text-sky-200 whitespace-nowrap'
                                : 'text-slate-300 whitespace-nowrap'
                          }
                        >
                          {tidalTelemetry.tidalPhaseLabel} ({tidalTelemetry.alignmentPct}%)
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 whitespace-nowrap">
                          Stellar Tide Only
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
                      Focus a planet to inspect star &amp; moon tidal vectors
                    </span>
                    {fallbackPlanet && (
                      <button
                        type="button"
                        onClick={() => onSelectBody(fallbackPlanet.id)}
                        className="px-2 py-0.5 rounded border border-fuchsia-400/55 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-100 font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Focus {fallbackPlanet.name}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
          {showCollisionProximity && (
            <div
              role="note"
              aria-label="Collision proximity close-approach legend"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-rose-400/50 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
            >
              <span className="font-display font-semibold text-rose-200 whitespace-nowrap">
                Collision Proximity
              </span>
              <div className="flex items-center gap-2 font-mono-tabular">
                {PROXIMITY_LEGEND_ITEMS.map((item) => (
                  <span
                    key={item.severity}
                    className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.cssHex }}
                    />
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
              <span className="hidden md:inline text-slate-600">|</span>
              {activeProximities.length === 0 ? (
                <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
                  All bodies outside dynamic close-approach threshold
                </span>
              ) : (
                <div className="hidden md:flex items-center gap-1">
                  {activeProximities.slice(0, 3).map((prox) => (
                    <button
                      key={`prox-pill-${prox.id}`}
                      type="button"
                      onClick={() => onSelectBody(prox.isStarPair ? prox.bodyBId : prox.bodyAId)}
                      title={`${prox.severityLabel} close approach: ${prox.bodyAName} – ${prox.bodyBName} (${prox.formattedDistance}, ${prox.hillRatio.toFixed(1)} mutual Hill radii)`}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-[#060a14] hover:brightness-120 transition-colors cursor-pointer whitespace-nowrap ${prox.badgeBorderClass}`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: prox.cssHex }}
                      />
                      <span className={`font-mono-tabular font-semibold ${prox.badgeTextClass}`}>
                        {prox.formattedDistance}
                      </span>
                      <span className="text-slate-300">
                        {prox.bodyAName}/{prox.bodyBName}
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {prox.hillRatio.toFixed(1)} R_H
                      </span>
                    </button>
                  ))}
                  {activeProximities.length > 3 && (
                    <span className="font-mono-tabular text-slate-400 px-1 whitespace-nowrap">
                      +{activeProximities.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
          {showResonanceMap && (
            <div
              role="note"
              aria-label="Orbital resonance map color legend"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-3 py-1 rounded-lg border border-emerald-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg"
            >
              <span className="font-display font-semibold text-emerald-200 whitespace-nowrap">
                Resonance Map
              </span>
              <div className="flex items-center gap-2 font-mono-tabular">
                {RESONANCE_MAP_LEGEND_ITEMS.map((item) => (
                  <span
                    key={item.family}
                    className="inline-flex items-center gap-1 text-slate-300 whitespace-nowrap"
                  >
                    <span
                      className="w-2 h-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.cssHex }}
                    />
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
              <span className="hidden md:inline text-slate-600">|</span>
              {systemResonances.length === 0 ? (
                <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
                  No low-order locked pairs (≤2%) in {system.shortLabel}
                </span>
              ) : (
                <div className="hidden md:flex items-center gap-1">
                  {systemResonances.slice(0, 4).map((res) => {
                    const style = getResonanceHarmonicStyle(res.p, res.q, res.deviationPct);
                    return (
                      <button
                        key={`legend-${res.id}`}
                        type="button"
                        onClick={() => onSelectBody(res.innerBody.id)}
                        title={`Focus ${res.innerBody.name} (${res.ratioLabel} ${style.stabilityLabel}, Δ${res.deviationPct.toFixed(2)}%)`}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-[#060a14] hover:brightness-120 transition-colors cursor-pointer whitespace-nowrap ${style.badgeBorderClass}`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: style.cssHex }}
                        />
                        <span className={`font-mono-tabular font-semibold ${style.badgeTextClass}`}>
                          {res.ratioLabel}
                        </span>
                        <span className="text-slate-300">
                          {shortResonanceBodyName(res.innerBody.name)}/
                          {shortResonanceBodyName(res.outerBody.name)}
                        </span>
                      </button>
                    );
                  })}
                  {systemResonances.length > 4 && (
                    <span className="font-mono-tabular text-slate-400 px-1 whitespace-nowrap">
                      +{systemResonances.length - 4}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
          {lightTravelDelay && (
            <div
              role="note"
              aria-label="Light-travel delay legend"
              className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg border border-amber-400/50 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
            >
              <span className="font-display font-semibold text-amber-300">
                Light-Travel Delay
              </span>
              <span className="font-mono-tabular text-amber-200">
                {lightDelayScale === 'visual' ? 'Visual (c/1500)' : 'Exact (1c)'}
              </span>
              <span className="hidden sm:inline text-slate-500">·</span>
              <span className="hidden sm:inline text-slate-300">
                Planet = Apparent Position
              </span>
              <span className="hidden md:inline text-slate-500">·</span>
              <span className="hidden md:inline text-amber-300/90">
                Gold Ring = True Instantaneous Position
              </span>
            </div>
          )}
          {showAllVelocityVectors && (() => {
            const range = computeSystemVelocityRangeAtEpoch(system, simDaysRef.current);
            return (
              <div
                role="note"
                aria-label="All-body orbital velocity vector speed scale"
                className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 rounded-lg border border-teal-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
              >
                <span className="font-display font-semibold text-teal-200">
                  Orbital Velocity Field
                </span>
                <span className="font-mono-tabular text-sky-300">
                  {formatVelocityKmS(range.minKmS)}
                </span>
                <div
                  aria-hidden="true"
                  className="w-20 sm:w-28 h-1.5 rounded-full border border-slate-700/80"
                  style={{
                    background:
                      'linear-gradient(90deg, #38bdf8 0%, #34d399 50%, #f59e0b 100%)',
                  }}
                />
                <span className="font-mono-tabular text-amber-300">
                  {formatVelocityKmS(range.maxKmS)}
                </span>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline text-slate-400">
                  Arrow length &amp; hue = relative speed
                </span>
              </div>
            );
          })()}
          {vrEnvironment !== 'deep-space' && vrEnvironmentDesktopPreview && (() => {
            const preset = getVrEnvironmentPreset(vrEnvironment);
            return (
              <div
                role="note"
                aria-label="Active VR Celestial Office background environment"
                className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg border border-violet-400/40 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
              >
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: preset.accentHex }}
                  aria-hidden="true"
                />
                <span className="font-display font-semibold text-violet-200">
                  VR Celestial Office
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-medium text-slate-100">{preset.name}</span>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline font-mono-tabular text-slate-400">
                  Shift+V to cycle
                </span>
              </div>
            );
          })()}
          {showConstellations && (
            <div
              role="note"
              aria-label="Night sky constellations in current view"
              className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 rounded-lg border border-indigo-400/40 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
            >
              <span className="font-display font-semibold text-indigo-200">
                Night Sky Constellations
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-sky-300 font-mono-tabular">
                <span className="w-2.5 h-0.5 bg-sky-300 shrink-0" />
                Ecliptic (12)
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-indigo-300 font-mono-tabular">
                <span className="w-2.5 h-0.5 bg-indigo-300 shrink-0" />
                Major Sky (14)
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">In View:</span>
              <span
                ref={skyOrientationFacingRef}
                className="font-mono-tabular font-medium text-slate-100"
              >
                Orienting sky…
              </span>
            </div>
          )}
          {showCelestialSphere && (
            <div
              role="note"
              aria-label="Celestial sphere reference frame legend"
              className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 rounded-lg border border-sky-400/40 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
            >
              <span className="font-display font-semibold text-sky-200">
                Celestial Sphere J2000
              </span>
              <span className="flex items-center gap-1.5 text-sky-300 font-mono-tabular">
                <span className="w-3 h-0.5 bg-sky-400 shrink-0" />
                RA/Dec Eq (23.4°)
              </span>
              <span className="flex items-center gap-1.5 text-amber-300 font-mono-tabular">
                <span className="w-3 h-0.5 bg-amber-400 shrink-0" />
                Galactic Plane (60.2°)
              </span>
              <span className="hidden sm:flex items-center gap-1.5 text-teal-300 font-mono-tabular">
                <span className="w-3 h-0.5 bg-teal-400 shrink-0" />
                Ecliptic (0°)
              </span>
            </div>
          )}
          {showHillSphere && showStabilityHeatmap && (
            <div
              role="note"
              aria-label="Hill sphere stability heatmap legend"
              className="pointer-events-auto flex items-center gap-2.5 px-3 py-1 rounded-lg border border-sky-400/45 bg-[#0a0f1c]/95 text-[10px] text-slate-200 shadow-lg whitespace-nowrap"
            >
              <span className="font-display font-semibold text-sky-200">
                Hill Stability
              </span>
              <span className="flex items-center gap-1 text-rose-300 font-mono-tabular">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                Roche Limit
              </span>
              <div
                aria-hidden="true"
                className="w-24 sm:w-32 h-1.5 rounded-full border border-slate-700/80"
                style={{
                  background:
                    'linear-gradient(90deg, #ef4444 0%, #f59e0b 20%, #38bdf8 44%, #1d4ed8 60%, #38bdf8 76%, #f59e0b 88%, #ef4444 100%)',
                }}
              />
              <span className="flex items-center gap-1 text-sky-300 font-mono-tabular">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                High Stability
              </span>
              <span className="hidden sm:inline text-slate-500">·</span>
              <span className="hidden sm:inline font-mono-tabular text-rose-300/90">
                L1/L2 Escape
              </span>
            </div>
          )}

          {showResonances && activeResonances.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {activeResonances.slice(0, 2).map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => onSelectBody(res.innerId)}
                  title={`Resonant conjunction synchronized (${res.ratioLabel}) — click to focus ${res.innerName}`}
                  className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-400/55 bg-[#0a0f1c]/95 text-[11px] text-amber-100 hover:border-amber-300 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
                >
                  <span className="font-mono-tabular font-semibold text-amber-300">
                    {res.ratioLabel} Resonance
                  </span>
                  <span className="text-slate-500">·</span>
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: res.innerColor }}
                  />
                  <span>{res.innerName}</span>
                  <span className="text-slate-500">/</span>
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: res.outerColor }}
                  />
                  <span>{res.outerName}</span>
                  <span className="font-mono-tabular text-[10px] text-amber-300/90 ml-0.5">
                    Δ{res.separationDeg.toFixed(1)}°
                  </span>
                </button>
              ))}
              {activeResonances.length > 2 && (
                <span className="px-2 py-1 rounded-lg border border-amber-400/40 bg-[#0a0f1c]/95 font-mono-tabular text-[10px] text-amber-300 whitespace-nowrap">
                  +{activeResonances.length - 2} synced
                </span>
              )}
            </div>
          )}
          {showGravityAssist &&
            !galaxyView &&
            !starClusterView &&
            !parallaxView &&
            gravityAssistPaths.length > 0 && (() => {
              const activePath =
                gravityAssistPaths.find((p) => p.id === selectedGravityAssistPathId) ??
                gravityAssistPaths[0];
              if (!activePath) return null;
              return (
                <div
                  role="region"
                  aria-label="Gravity Assist Paths selector"
                  className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-400/45 bg-[#071412]/94 text-[11px] text-slate-200 shadow-lg max-w-[94vw]"
                >
                  <span className="font-display font-semibold text-emerald-300 whitespace-nowrap">
                    Gravity Assist Paths
                  </span>
                  <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Select gravity assist path">
                    {gravityAssistPaths.map((path) => {
                      const active = path.id === activePath.id;
                      return (
                        <button
                          key={path.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedGravityAssistPathId(path.id)}
                          title={path.summary}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-emerald-400/65 bg-emerald-500/22 text-emerald-100'
                              : 'border-slate-800 bg-[#070b14] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {path.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[10px] text-amber-300 whitespace-nowrap">
                    Total +Δv {activePath.totalDeltaVKmS.toFixed(1)} km/s · Σδ{' '}
                    {activePath.totalDeflectionDeg.toFixed(0)}°
                  </span>
                </div>
              );
            })()}

          {galaxyView && (galaxyPositionMode || Math.abs(galaxyScreenPos.x) > 0.02 || Math.abs(galaxyScreenPos.y) > 0.02) && (
            <div
              role="status"
              className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg border border-violet-400/55 bg-[#0a0f1c]/95 text-[11px] text-violet-100 shadow-lg whitespace-nowrap"
            >
              <span className="font-medium text-violet-200">
                {galaxyPositionMode
                  ? 'Position Mode: Drag anywhere on screen to place galaxy'
                  : `Galaxy Positioned (${Math.round(galaxyScreenPos.x * 100)}%, ${Math.round(galaxyScreenPos.y * 100)}%)`}
              </span>
              {onToggleGalaxyPositionMode && (
                <button
                  type="button"
                  onClick={() => onToggleGalaxyPositionMode(!galaxyPositionMode)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                    galaxyPositionMode
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  {galaxyPositionMode ? 'Done Moving' : 'Move'}
                </button>
              )}
              {onChangeGalaxyScreenPos &&
                (Math.abs(galaxyScreenPos.x) > 0.01 || Math.abs(galaxyScreenPos.y) > 0.01) && (
                  <button
                    type="button"
                    onClick={() => onChangeGalaxyScreenPos({ x: 0, y: 0 })}
                    className="px-2 py-0.5 rounded text-[10px] font-medium border border-violet-400/45 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25 transition-colors cursor-pointer"
                  >
                    Center
                  </button>
                )}
            </div>
          )}

          </div>
        </div>
      )}

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#05070d]/95 p-6">
          <div className="max-w-md border border-slate-800 bg-[#0c1220] p-6 text-center rounded-xl">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              3D Viewport Paused
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              WebGL rendering context was temporarily interrupted by the browser. Waiting for GPU
              restoration.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
