/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  BookMarked,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Compass,
  Database,
  Eclipse,
  Eye,
  EyeOff,
  FastForward,
  FileJson,
  FileText,
  Glasses,
  Keyboard,
  Layers,
  Mountain,
  Network,
  Orbit,
  Pause,
  Play,
  Plus,
  QrCode,
  Radar,
  Rocket,
  Ruler,
  ScrollText,
  Search,
  SlidersHorizontal,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { BiosignatureOverlay } from './components/BiosignatureOverlay';
import { BottomControlDock } from './components/BottomControlDock';
import { CelestialVoyageOverlay } from './components/CelestialVoyageOverlay';
import { CustomBodiesPanel } from './components/CustomBodiesPanel';
import { DiscoveryPanel } from './components/DiscoveryPanel';
import { DopplerSpectrographBar } from './components/DopplerSpectrographBar';
import { ExoplanetArchiveModal } from './components/ExoplanetArchiveModal';
import { ExoplanetSurfaceModal } from './components/ExoplanetSurfaceModal';
import { ExtraDimensionsModal } from './components/ExtraDimensionsModal';
import { StringTheoryView } from './components/StringTheoryView';
import { BeyondGalaxiesModal } from './components/BeyondGalaxiesModal';
import {
  FastForwardEventPanel,
  FastForwardWarpHud,
} from './components/FastForwardEventPanel';
import { GlossaryModal } from './components/GlossaryModal';
import { HabitableZoneChartModal } from './components/HabitableZoneChartModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { LightCurveModal } from './components/LightCurveModal';
import { MoonPhasesPanel } from './components/MoonPhasesPanel';
import { NavigationBreadcrumbBar } from './components/NavigationBreadcrumbBar';
import { OrbitalEventTicker } from './components/OrbitalEventTicker';
import { OrbitalExportModal } from './components/OrbitalExportModal';
import { OrbitalPerturbationOverlay } from './components/OrbitalPerturbationOverlay';
import {
  CameraViewMode,
  GalaxyZoomCommand,
  LiveBodyTelemetry,
  OrreryViewport,
} from './components/OrreryViewport';
import { ParallaxPanel } from './components/ParallaxPanel';
import { PeriodHistogramOverlay } from './components/PeriodHistogramOverlay';
import { PlanetInteriorOverlay } from './components/PlanetInteriorOverlay';
import {
  buildPlanetaryInteriorProfile,
  getJourneyLayersSurfaceToCore,
} from './data/planetaryInteriors';
import { ResonanceChainOverlay } from './components/ResonanceChainOverlay';
import { VoyagerMissionPanel } from './components/VoyagerMissionPanel';
import { VOYAGER_MISSIONS, VoyagerId } from './data/voyagerMissions';
import { ResonanceNotificationPanel } from './components/ResonanceNotificationPanel';
import { ScaleComparisonOverlay } from './components/ScaleComparisonOverlay';
import { copyShareText, ShareQrModal } from './components/ShareQrModal';
import { SoundscapeControl } from './components/SoundscapeControl';
import { LagrangePotentialOverlay } from './components/LagrangePotentialOverlay';
import { LagrangePotentialSparklineOverlay } from './components/LagrangePotentialSparklineOverlay';
import { SolarSystemNotesModal } from './components/SolarSystemNotesModal';
import { StarClusterPanel } from './components/StarClusterPanel';
import { GalaxyExplorerPanel } from './components/GalaxyExplorerPanel';
import { BeltAsteroidInspectorCard } from './components/BeltAsteroidInspectorCard';
import { StarDetailsCard } from './components/StarDetailsCard';
import { SelectedHygStar } from './data/hygStars';
import {
  getActiveHorizonsTable,
  HorizonsEphemerisTable,
  isSimDaysInHorizonsRange,
  subscribeHorizonsTable,
} from './data/horizonsEphemeris';
import { LiveEclipsePanel } from './components/LiveEclipsePanel';
import { MoreSystemsDropdown } from './components/MoreSystemsDropdown';
import { NasaSpacecraftInspectorCard } from './components/NasaSpacecraftInspectorCard';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  getMoreSystemsList,
  loadDockCollapsedPreference,
  loadHeadsetQualityPreference,
  loadSkyBackgroundPreference,
  loadStarsModePreference,
  saveDockCollapsedPreference,
  saveHeadsetQualityPreference,
  saveSkyBackgroundPreference,
  saveStarsModePreference,
} from './utils/uiPreferences';
import { BeltAsteroidProfile } from './data/asteroidBeltCatalog';
import {
  buildCelestialSearchItems,
  CelestialSearchItem,
  filterCelestialSearchItems,
} from './data/celestialSearch';
import {
  NASA_ORBITING_FLEET_IDS,
  NASA_SPACECRAFT_ASSETS,
  NasaSpacecraftId,
} from './data/nasa3dResources';
import {
  clampLightingIntensity,
  DEFAULT_AMBIENT_LIGHT_INTENSITY,
  DEFAULT_DIRECTIONAL_SUNLIGHT_INTENSITY,
} from './data/lightingEnvironment';
import { SystemComparisonModal } from './components/SystemComparisonModal';
import { OverlayPresence } from './components/OverlayPresence';
import { TelemetryCard } from './components/TelemetryCard';
import { TransitEventLogModal } from './components/TransitEventLogModal';
import { VoiceCommandControl } from './components/VoiceCommandControl';
import { XrSetupGuideModal } from './components/XrSetupGuideModal';
import { BLACK_HOLES_CATALOG } from './data/blackHoles';
import {
  CELESTIAL_VOYAGE_STOPS,
  CelestialVoyageStop,
} from './data/celestialVoyage';
import {
  createCustomBodyFromDraft,
  CustomSmallBody,
  CustomSmallBodyDraft,
  CustomSmallBodyType,
  getPresetsForSystem,
  loadCustomSmallBodies,
  saveCustomSmallBodies,
} from './data/customSmallBodies';
import {
  buildOrbitPathShareUrl,
  OrbitPathShareState,
} from './data/orbitPathShare';
import {
  buildViewShareUrl,
  parseSharedViewParams,
  ShareableViewSnapshot,
} from './data/shareView';
import {
  DEFAULT_SOUNDSCAPE_SETTINGS,
  SoundscapeLayerKey,
  SoundscapeSettings,
  SpaceSoundscapeEngine,
} from './data/soundscapeEngine';
import {
  AUTO_TRANSITION_DWELL_PRESETS_SEC,
  AutoTransitionDwellSec,
  buildOrbitalTransitionSequence,
  computeWaypointDwellMs,
  OrbitalTransitionWaypoint,
  stepOrbitalTransitionIndex,
} from './data/orbitalAutoTransition';
import { buildOrbitalSystemExportPayload } from './data/orbitalExport';
import {
  buildOrbitalPdfFilename,
  triggerOrbitalPdfDownload,
} from './data/orbitalPdfExport';
import { SystemDopplerSummary } from './data/dopplerShift';
import {
  ActiveFastForwardState,
  evaluateFastForwardProgress,
  FastForwardEventCategory,
  FastForwardWarpSpeedId,
  findNextEventForFastForward,
  getWarpPresetById,
} from './data/fastForwardEvent';
import { VoiceCommandAction } from './data/voiceCommands';
import {
  clearNavigationHistory,
  createInitialNavigationHistory,
  jumpToNavigationIndex,
  NavigationHistoryEntry,
  NavigationHistoryState,
  pushNavigationHistory,
  stepBackNavigation,
  stepForwardNavigation,
} from './data/navigationHistory';
import { ResonanceChainFilterMode } from './data/resonanceChains';
import { FastTravelTransitState } from './data/fastTravel';
import {
  buildDiscoveryCatalog,
  DEFAULT_DISCOVERY_FILTERS,
  DiscoveryFilters,
} from './data/habitability';
import {
  computeStarRelativeLayout,
  DEFAULT_STAR_CLUSTER_FILTERS,
  DEFAULT_STAR_CLUSTER_OPTIONS,
  filterStarClusterNodes,
  StarClusterFilters,
  StarClusterLayerOptions,
} from './data/starClusterCatalog';
import {
  buildCosmicWebSceneNodes,
  buildGalaxySceneNodes,
  COSMIC_WEB_NODES,
  CosmicScaleMode,
  CosmicWebFilters,
  DEFAULT_COSMIC_WEB_FILTERS,
  DEFAULT_GALAXY_FILTERS,
  DEFAULT_GALAXY_LAYER_OPTIONS,
  filterCosmicWebNodes,
  filterGalaxyNodes,
  GalaxyFilters,
  GalaxyLayerOptions,
  MILKY_WAY_LANDMARKS,
  NEIGHBOR_GALAXIES_CATALOG,
} from './data/galacticCatalog';
import {
  ActiveEclipseTelemetry,
  computeUpcomingOrbitalEvents,
  detectActiveEclipses,
  getEventLookaheadDays,
  OrbitalEvent,
} from './data/orbitalEvents';
import {
  appendObservedTransitEntry,
  createObservedTransitEntry,
  loadObservedTransitLog,
  saveObservedTransitLog,
  TransitLogEntry,
} from './data/transitEventLog';
import { ParallaxLiveTelemetry } from './data/parallax';
import {
  createRecentSearchEntry,
  loadRecentSearches,
  RecentSearchEntry,
  recordRecentSearch,
  removeRecentSearch,
  saveRecentSearches,
} from './data/recentSearches';
import { getStarColorFromTemperature, STAR_SYSTEMS, StarSystemData } from './data/systems';
import {
  buildStarSystemFromExoplanetSummary,
  ExoplanetSystemSummary,
  loadImportedSystems,
  saveImportedSystems,
} from './data/liveAstronomy';
import {
  computeInterstellarTrajectory,
  InterstellarFastTravelRequest,
} from './three/interstellarTransition';
import {
  clampCameraSpringDamping,
  clampCameraSpringStiffness,
  getCameraEasingPreset,
} from './data/cameraEasing';
import { fetchBriefingEnabled } from './data/astronomyBriefing';
import { getNextVrEnvironmentPreset } from './data/vrEnvironments';
import { detectSystemResonances } from './data/resonances';
import {
  ActiveResonanceNotification,
  createResonanceNotificationTracker,
  evaluateResonanceApproaches,
  MAX_VISIBLE_RESONANCE_NOTIFICATIONS,
  selectNewResonanceNotifications,
} from './data/resonanceNotifications';
import { ORBIT_TRAIL_FADE_PRESETS } from './data/orbitAppearance';
import {
  ActiveTransitOrbitAlert,
  createTransitAlertTracker,
  DEFAULT_TRANSIT_ALERT_SETTINGS,
  evaluateTransitOrbitAlerts,
  findNextAlertableTransitEvent,
  MAX_VISIBLE_TRANSIT_ALERTS,
  selectNewTransitOrbitAlerts,
  TransitAlertSettings,
} from './data/transitOrbitAlerts';
import {
  ActiveLagrangeNotification,
  createLagrangeNotificationTracker,
  evaluateSystemLagrangeThresholdEntries,
  LagrangeThresholdEntryEvent,
  MAX_VISIBLE_LAGRANGE_NOTIFICATIONS,
  selectNewLagrangeNotifications,
} from './data/lagrangeNotifications';
import { LagrangeTargetId } from './data/lagrangePath';
import {
  extractStarSpectralCode,
  extractStarSpectralLetter,
  filterStarSystems,
  getSpectralCodeTextClass,
} from './data/systemSearch';
import { pickDefaultTidalFocusPlanet } from './data/tidalForces';
import { getNextLightingEnvironmentPreset } from './data/lightingEnvironment';
import {
  DEFAULT_WEBXR_STATUS,
  exportGalaxyMapToUsdzBlob,
  exportSystemToUsdzBlob,
  formatVisionOsQuickLookUrl,
  getArScalePreset,
  WebXrStatusSnapshot,
} from './three/webXrController';
import {
  BooleanDisplaySettingKey,
  DEFAULT_DISPLAY_SETTINGS,
  OrreryDisplaySettings,
} from './types/displaySettings';

// J2000 reference epoch: Jan 1, 2000 12:00 UTC
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const INITIAL_SOLAR_OFFSET_DAYS = 9836; // Dec 6, 2026 live epoch offset from J2000

function formatSimEpoch(simDays: number): string {
  const date = new Date(J2000_MS + simDays * 86400000);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (y < 1 || y > 9999) {
    return '';
  }
  return `${String(y).padStart(4, '0')}-${m}-${d}`;
}

function parseEpochDateToSimDays(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  utcDate.setUTCFullYear(year);
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return (utcDate.getTime() - J2000_MS) / 86400000;
}

function getDefaultTimeScaleForSystem(systemId: string, system?: StarSystemData): number {
  switch (systemId) {
    case 'trappist1':
    case 'hd189733':
    case 'barnard':
      return 0.5;
    case 'kepler186':
      return 2.0;
    case 'cancri55':
      return 1.5;
    case 'solar':
      return 5.0;
    default: {
      if (system && system.planets.length > 0) {
        const minPeriod = Math.min(...system.planets.map((p) => p.orbitalPeriodDays));
        if (minPeriod < 10) return 0.5;
        if (minPeriod < 45) return 1.5;
        if (minPeriod < 180) return 3.0;
        if (minPeriod > 2000) return 25.0;
      }
      return 5.0;
    }
  }
}

export default function App() {
  const [activeSystemId, setActiveSystemId] = useState<string>('solar');
  const [systemSearchQuery, setSystemSearchQuery] = useState<string>('');
  const [focusedBodyId, setFocusedBodyId] = useState<string | null>(null);
  const [focusedMoonId, setFocusedMoonId] = useState<string | null>(null);
  const [focusedParallaxStarId, setFocusedParallaxStarId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [timeScaleDaysPerSec, setTimeScaleDaysPerSec] = useState<number>(5.0);
  const [effectiveTimeScaleState, setEffectiveTimeScaleState] = useState<{
    speed: number;
    isTransitioning: boolean;
  }>({ speed: 5.0, isTransitioning: false });
  const handleEffectiveTimeScaleChange = useCallback(
    (speed: number, isTransitioning: boolean) => {
      setEffectiveTimeScaleState((prev) =>
        prev.speed === speed && prev.isTransitioning === isTransitioning
          ? prev
          : { speed, isTransitioning }
      );
    },
    []
  );
  const [importedSystems, setImportedSystems] = useState<StarSystemData[]>(() =>
    loadImportedSystems()
  );
  const [exoplanetArchiveOpen, setExoplanetArchiveOpen] = useState<boolean>(false);
  const allStarSystems = useMemo(
    () => [...STAR_SYSTEMS, ...importedSystems],
    [importedSystems]
  );
  const existingSystemIds = useMemo(
    () => new Set(allStarSystems.map((s) => s.id)),
    [allStarSystems]
  );
  const filteredStarSystems = useMemo(
    () => filterStarSystems(allStarSystems, systemSearchQuery),
    [allStarSystems, systemSearchQuery]
  );
  const celestialSearchItems = useMemo(
    () => buildCelestialSearchItems(allStarSystems),
    [allStarSystems]
  );
  const celestialSearchResults = useMemo(
    () => filterCelestialSearchItems(celestialSearchItems, systemSearchQuery, 12),
    [celestialSearchItems, systemSearchQuery]
  );
  const [searchDropdownOpen, setSearchDropdownOpen] = useState<boolean>(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState<number>(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchDropdownRef = useRef<HTMLDivElement | null>(null);
  const [searchDropdownRect, setSearchDropdownRect] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const [displaySettings, setDisplaySettings] = useState<OrreryDisplaySettings>(() => {
    if (typeof window === 'undefined') return DEFAULT_DISPLAY_SETTINGS;
    let next = DEFAULT_DISPLAY_SETTINGS;
    try {
      const saved = window.localStorage.getItem('orrery.lightingFineTune.v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<{
          ambientLightIntensity: number;
          directionalSunlightIntensity: number;
        }>;
        next = {
          ...next,
          ambientLightIntensity: clampLightingIntensity(
            Number(parsed.ambientLightIntensity),
            0,
            2.5,
            DEFAULT_AMBIENT_LIGHT_INTENSITY
          ),
          directionalSunlightIntensity: clampLightingIntensity(
            Number(parsed.directionalSunlightIntensity),
            0,
            2.5,
            DEFAULT_DIRECTIONAL_SUNLIGHT_INTENSITY
          ),
        };
      }
    } catch {
      // Ignore invalid stored lighting preferences
    }
    try {
      const savedSpring = window.localStorage.getItem('orrery.cameraSpring.v1');
      if (savedSpring) {
        const parsed = JSON.parse(savedSpring) as Partial<{
          stiffness: number | null;
          damping: number | null;
        }>;
        next = {
          ...next,
          cameraSpringStiffness:
            typeof parsed.stiffness === 'number' && Number.isFinite(parsed.stiffness)
              ? clampCameraSpringStiffness(parsed.stiffness)
              : null,
          cameraSpringDamping:
            typeof parsed.damping === 'number' && Number.isFinite(parsed.damping)
              ? clampCameraSpringDamping(parsed.damping)
              : null,
        };
      }
    } catch {
      // Ignore invalid stored camera spring preferences
    }
    next = {
      ...next,
      skyBackgroundMode: loadSkyBackgroundPreference(),
      starsMode: loadStarsModePreference(),
      headsetQuality: loadHeadsetQualityPreference(),
    };
    return next;
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'orrery.lightingFineTune.v1',
        JSON.stringify({
          ambientLightIntensity: displaySettings.ambientLightIntensity,
          directionalSunlightIntensity: displaySettings.directionalSunlightIntensity,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    displaySettings.ambientLightIntensity,
    displaySettings.directionalSunlightIntensity,
  ]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (
        displaySettings.cameraSpringStiffness === null &&
        displaySettings.cameraSpringDamping === null
      ) {
        window.localStorage.removeItem('orrery.cameraSpring.v1');
      } else {
        window.localStorage.setItem(
          'orrery.cameraSpring.v1',
          JSON.stringify({
            stiffness: displaySettings.cameraSpringStiffness,
            damping: displaySettings.cameraSpringDamping,
          })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [
    displaySettings.cameraSpringStiffness,
    displaySettings.cameraSpringDamping,
  ]);
  useEffect(() => {
    saveSkyBackgroundPreference(displaySettings.skyBackgroundMode);
  }, [displaySettings.skyBackgroundMode]);
  useEffect(() => {
    saveStarsModePreference(displaySettings.starsMode);
    if (displaySettings.starsMode === 'off') {
      setSelectedHygStar(null);
    }
  }, [displaySettings.starsMode]);
  useEffect(() => {
    saveHeadsetQualityPreference(displaySettings.headsetQuality);
  }, [displaySettings.headsetQuality]);
  const [selectedHygStar, setSelectedHygStar] = useState<SelectedHygStar | null>(null);
  const [liveEclipsePanelOpen, setLiveEclipsePanelOpen] = useState<boolean>(false);
  const [selectedNasaSpacecraftId, setSelectedNasaSpacecraftId] =
    useState<NasaSpacecraftId | null>(null);
  const [nasaSpacecraftFocusSignal, setNasaSpacecraftFocusSignal] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(() =>
    loadDockCollapsedPreference()
  );
  useEffect(() => {
    saveDockCollapsedPreference(dockCollapsed);
  }, [dockCollapsed]);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [comparisonOpen, setComparisonOpen] = useState<boolean>(false);
  const [scaleComparisonOpen, setScaleComparisonOpen] = useState<boolean>(false);
  const [lagrangePotentialOpen, setLagrangePotentialOpen] = useState<boolean>(false);
  const [lagrangePotentialPointId, setLagrangePotentialPointId] =
    useState<LagrangeTargetId>('L2');
  const [lightCurveOpen, setLightCurveOpen] = useState<boolean>(false);
  const [surfaceViewerOpen, setSurfaceViewerOpen] = useState<boolean>(false);
  const [hzChartOpen, setHzChartOpen] = useState<boolean>(false);
  const [orbitSnap, setOrbitSnap] = useState<boolean>(false);
  const [eclipseDilatedSpeed, setEclipseDilatedSpeed] = useState<number | null>(null);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [briefingEnabled, setBriefingEnabled] = useState<boolean>(false);
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void fetchBriefingEnabled(controller.signal).then((enabled) => {
      if (!cancelled) {
        setBriefingEnabled(enabled);
      }
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);
  const [glossaryOpen, setGlossaryOpen] = useState<boolean>(false);
  const [glossaryInitialTermId, setGlossaryInitialTermId] = useState<string | null>(null);
  const [xrGuideOpen, setXrGuideOpen] = useState<boolean>(false);
  const [shareQrOpen, setShareQrOpen] = useState<boolean>(false);
  const [shareQrIncludeOrbitPath, setShareQrIncludeOrbitPath] = useState<boolean>(true);
  const [soundscapeSettings, setSoundscapeSettings] = useState<SoundscapeSettings>(
    DEFAULT_SOUNDSCAPE_SETTINGS
  );
  const soundscapeEngineRef = useRef<SpaceSoundscapeEngine | null>(null);
  const [transitLogOpen, setTransitLogOpen] = useState<boolean>(false);
  const [observedTransitLog, setObservedTransitLog] = useState<TransitLogEntry[]>(() =>
    loadObservedTransitLog()
  );
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [autoAnimateTransitions, setAutoAnimateTransitions] = useState<boolean>(false);
  const [autoTransitionIndex, setAutoTransitionIndex] = useState<number>(0);
  const [autoTransitionDwellSec, setAutoTransitionDwellSec] = useState<AutoTransitionDwellSec>(8);
  const [autoTransitionProgress, setAutoTransitionProgress] = useState<number>(0);
  const [dopplerSummary, setDopplerSummary] = useState<SystemDopplerSummary | null>(null);
  const [customSmallBodies, setCustomSmallBodies] = useState<CustomSmallBody[]>(() =>
    loadCustomSmallBodies()
  );
  const [customBodiesOpen, setCustomBodiesOpen] = useState<boolean>(false);
  const [customBodyInitialType, setCustomBodyInitialType] =
    useState<CustomSmallBodyType>('comet');
  const [selectedCustomBodyId, setSelectedCustomBodyId] = useState<string | null>(null);
  const [customBodyFocusSignal, setCustomBodyFocusSignal] = useState<number>(0);
  const [customBodyDraftPreview, setCustomBodyDraftPreview] =
    useState<CustomSmallBodyDraft | null>(null);
  const [fastForwardOpen, setFastForwardOpen] = useState<boolean>(false);
  const [fastForwardCategory, setFastForwardCategory] =
    useState<FastForwardEventCategory>('any');
  const [fastForwardWarpSpeed, setFastForwardWarpSpeed] =
    useState<FastForwardWarpSpeedId>('rapid');
  const [fastForwardAutoFocus, setFastForwardAutoFocus] = useState<boolean>(true);
  const [activeFastForward, setActiveFastForward] = useState<ActiveFastForwardState | null>(null);
  const [fastForwardHud, setFastForwardHud] = useState<{
    progress: number;
    remainingDays: number;
    rate: number;
  }>({ progress: 0, remainingDays: 0, rate: 0 });
  const wasPlayingBeforeWarpRef = useRef<boolean>(true);
  const [celestialVoyageActive, setCelestialVoyageActive] = useState<boolean>(false);
  const [voyageStopIndex, setVoyageStopIndex] = useState<number>(0);
  const [voyageAutoPlaying, setVoyageAutoPlaying] = useState<boolean>(true);
  const [voyageDwellProgress, setVoyageDwellProgress] = useState<number>(0);
  const voyageFocusTimerRef = useRef<number | null>(null);
  const [toolsMenuOpen, setToolsMenuOpen] = useState<boolean>(false);
  const [extraDimensionsOpen, setExtraDimensionsOpen] = useState<boolean>(false);
  const [stringTheoryViewOpen, setStringTheoryViewOpen] = useState<boolean>(false);
  const [beyondGalaxiesOpen, setBeyondGalaxiesOpen] = useState<boolean>(false);
  const [beyondGalaxiesInitialShellId, setBeyondGalaxiesInitialShellId] = useState<
    string | undefined
  >(undefined);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const toolsBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !toolsMenuRef.current?.contains(target) &&
        !toolsBtnRef.current?.contains(target)
      ) {
        setToolsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setToolsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [toolsMenuOpen]);

  useEffect(() => {
    if (zenMode) setToolsMenuOpen(false);
  }, [zenMode]);

  const handleSetSlowMoSpeed = useCallback((absDaysPerSec: number) => {
    setTimeScaleDaysPerSec((prev) => (prev < 0 ? -Math.abs(absDaysPerSec) : Math.abs(absDaysPerSec)));
    setIsPlaying(true);
  }, []);
  const [resonanceChainFilterMode, setResonanceChainFilterMode] =
    useState<ResonanceChainFilterMode>('all');
  const [selectedResonanceChainLinkId, setSelectedResonanceChainLinkId] = useState<string | null>(
    null
  );
  const [hoveredResonanceChainLinkId, setHoveredResonanceChainLinkId] = useState<string | null>(
    null
  );
  const [highlightedInteriorLayerId, setHighlightedInteriorLayerId] = useState<string | null>(
    null
  );
  const [interiorJourneyStep, setInteriorJourneyStep] = useState<number | null>(null);
  useEffect(() => {
    setInteriorJourneyStep(null);
    setHighlightedInteriorLayerId(null);
  }, [focusedBodyId, activeSystemId]);
  const [discoveryMode, setDiscoveryMode] = useState<boolean>(false);
  const activeToolsCount =
    (discoveryMode ? 1 : 0) +
    (scaleComparisonOpen ? 1 : 0) +
    (lagrangePotentialOpen ? 1 : 0) +
    (lightCurveOpen ? 1 : 0) +
    (surfaceViewerOpen ? 1 : 0) +
    (hzChartOpen ? 1 : 0) +
    (comparisonOpen ? 1 : 0) +
    (liveEclipsePanelOpen ? 1 : 0) +
    (transitLogOpen ? 1 : 0) +
    (fastForwardOpen ? 1 : 0) +
    (customBodiesOpen ? 1 : 0) +
    (displaySettings.showDopplerShift ? 1 : 0) +
    (notesOpen ? 1 : 0) +
    (glossaryOpen ? 1 : 0) +
    (exportModalOpen ? 1 : 0);

  useEffect(() => {
    saveCustomSmallBodies(customSmallBodies);
  }, [customSmallBodies]);

  const activeSystemCustomBodyCount = useMemo(
    () => customSmallBodies.filter((b) => b.systemId === activeSystemId).length,
    [customSmallBodies, activeSystemId]
  );

  const handleSelectAndFocusCustomBody = useCallback((bodyId: string | null) => {
    setSelectedCustomBodyId(bodyId);
    if (bodyId) {
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setSelectedVoyagerId(null);
      setCustomBodyFocusSignal((n) => n + 1);
    }
  }, []);

  const handleAddCustomBody = useCallback((body: CustomSmallBody) => {
    setCustomSmallBodies((prev) => [...prev, body]);
  }, []);

  const handleUpdateCustomBody = useCallback((updated: CustomSmallBody) => {
    setCustomSmallBodies((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }, []);

  const handleDeleteCustomBody = useCallback((id: string) => {
    setCustomSmallBodies((prev) => prev.filter((b) => b.id !== id));
    setSelectedCustomBodyId((cur) => (cur === id ? null : cur));
  }, []);

  const handleToggleCustomBodyVisibility = useCallback((id: string) => {
    setCustomSmallBodies((prev) =>
      prev.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b))
    );
  }, []);

  const handleClearSystemCustomBodies = useCallback(() => {
    setCustomSmallBodies((prev) => prev.filter((b) => b.systemId !== activeSystemId));
    setSelectedCustomBodyId(null);
  }, [activeSystemId]);
  const [discoveryFilters, setDiscoveryFilters] = useState<DiscoveryFilters>(
    DEFAULT_DISCOVERY_FILTERS
  );
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>(() =>
    loadRecentSearches([...STAR_SYSTEMS, ...loadImportedSystems()])
  );
  const hasTrackedInitialFocusRef = useRef<boolean>(false);
  const [selectedClusterStarId, setSelectedClusterStarId] = useState<string | null>(null);
  const [clusterFilters, setClusterFilters] = useState<StarClusterFilters>(
    DEFAULT_STAR_CLUSTER_FILTERS
  );
  const [clusterLayerOptions, setClusterLayerOptions] = useState<StarClusterLayerOptions>(
    DEFAULT_STAR_CLUSTER_OPTIONS
  );
  const [aimClusterStarSignal, setAimClusterStarSignal] = useState<number>(0);
  const [galaxyScaleMode, setGalaxyScaleMode] = useState<CosmicScaleMode>('milky-way');
  const [selectedGalaxyId, setSelectedGalaxyId] = useState<string | null>('gal-andromeda');
  const [enteredGalaxyId, setEnteredGalaxyId] = useState<string | null>(null);
  const [selectedInteriorObjectId, setSelectedInteriorObjectId] = useState<string | null>(null);
  const [interiorObjectDeepMode, setInteriorObjectDeepMode] = useState<boolean>(false);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string | null>('mw-solar-system');
  const [selectedMilkyWayStructureId, setSelectedMilkyWayStructureId] = useState<string | null>(null);
  const [selectedBlackHoleId, setSelectedBlackHoleId] = useState<string | null>(null);
  const [selectedCosmicWebId, setSelectedCosmicWebId] = useState<string | null>(null);
  const [selectedBeltAsteroid, setSelectedBeltAsteroid] = useState<BeltAsteroidProfile | null>(null);
  const [beltAsteroidCloseUp, setBeltAsteroidCloseUp] = useState<boolean>(false);
  const [beltAsteroidFocusSignal, setBeltAsteroidFocusSignal] = useState<number>(0);
  const [selectedVoyagerId, setSelectedVoyagerId] = useState<VoyagerId | null>('voyager-1');
  const [voyagerFocusSignal, setVoyagerFocusSignal] = useState<number>(0);
  const [galaxyFilters, setGalaxyFilters] = useState<GalaxyFilters>(DEFAULT_GALAXY_FILTERS);
  const [cosmicWebFilters, setCosmicWebFilters] = useState<CosmicWebFilters>(
    DEFAULT_COSMIC_WEB_FILTERS
  );
  const [galaxyLayerOptions, setGalaxyLayerOptions] = useState<GalaxyLayerOptions>(
    DEFAULT_GALAXY_LAYER_OPTIONS
  );
  const [galaxyFocusSignal, setGalaxyFocusSignal] = useState<number>(0);
  const [galaxyZoomCommand, setGalaxyZoomCommand] = useState<GalaxyZoomCommand | null>(null);
  const galaxyZoomIdRef = useRef<number>(0);
  const [galaxyCameraDistance, setGalaxyCameraDistance] = useState<number>(712);
  const [galaxyScreenPos, setGalaxyScreenPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [galaxyPositionMode, setGalaxyPositionMode] = useState<boolean>(false);
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('system-follow');
  const [eclipseAutoSlow, setEclipseAutoSlow] = useState<boolean>(true);
  const [cameraViewSignal, setCameraViewSignal] = useState<number>(0);
  const [overviewSignal, setOverviewSignal] = useState<number>(0);
  const [focusSignal, setFocusSignal] = useState<number>(0);
  const [fastTravelSignal, setFastTravelSignal] = useState<number>(0);
  const [fastTravelTransit, setFastTravelTransit] = useState<FastTravelTransitState | null>(null);
  const [interstellarTravelRequest, setInterstellarTravelRequest] =
    useState<InterstellarFastTravelRequest | null>(null);
  const interstellarReqIdRef = useRef<number>(0);
  const [resetTrailsSignal, setResetTrailsSignal] = useState<number>(0);

  const [webXrStatus, setWebXrStatus] = useState<WebXrStatusSnapshot>(DEFAULT_WEBXR_STATUS);
  const [usdzExporting, setUsdzExporting] = useState<boolean>(false);

  const simDaysRef = useRef<number>(INITIAL_SOLAR_OFFSET_DAYS);
  const screenshotCaptureRef = useRef<((filename?: string) => boolean) | null>(null);
  const snapshotDataUrlRef = useRef<
    (() => { dataUrl: string; aspectRatio: number } | null) | null
  >(null);
  const toggleVrSessionRef = useRef<(() => Promise<void>) | null>(null);
  const toggleArSessionRef = useRef<(() => Promise<void>) | null>(null);
  const screenshotTimerRef = useRef<number | null>(null);
  const eclipseHoldRef = useRef<{
    eclipses: ActiveEclipseTelemetry[];
    expiresAtMs: number;
  } | null>(null);
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;
  const [displayDays, setDisplayDays] = useState<number>(INITIAL_SOLAR_OFFSET_DAYS);
  const [horizonsTable, setHorizonsTable] = useState<HorizonsEphemerisTable | null>(() =>
    getActiveHorizonsTable()
  );
  useEffect(() => subscribeHorizonsTable(setHorizonsTable), []);
  const [eventAnchorDays, setEventAnchorDays] = useState<number>(INITIAL_SOLAR_OFFSET_DAYS);
  const [liveTelemetry, setLiveTelemetry] = useState<Record<string, LiveBodyTelemetry>>({});
  const [activeEclipses, setActiveEclipses] = useState<ActiveEclipseTelemetry[]>(() =>
    detectActiveEclipses(STAR_SYSTEMS[0], INITIAL_SOLAR_OFFSET_DAYS)
  );
  const [parallaxTelemetry, setParallaxTelemetry] = useState<ParallaxLiveTelemetry | null>(null);
  const [isEditingDate, setIsEditingDate] = useState<boolean>(false);
  const [draftDate, setDraftDate] = useState<string>('');
  const [screenshotSaved, setScreenshotSaved] = useState<boolean>(false);
  const [resonanceNotifications, setResonanceNotifications] = useState<
    ActiveResonanceNotification[]
  >([]);
  const resonanceTrackerRef = useRef(createResonanceNotificationTracker());
  const prevResonanceDaysRef = useRef<number | null>(null);
  const [lagrangeNotifications, setLagrangeNotifications] = useState<
    ActiveLagrangeNotification[]
  >([]);
  const [activeLagrangeCrossings, setActiveLagrangeCrossings] = useState<
    LagrangeThresholdEntryEvent[]
  >([]);
  const lastLagrangeCrossingSigRef = useRef('');
  const lagrangeTrackerRef = useRef(createLagrangeNotificationTracker());
  const [transitAlertSettings, setTransitAlertSettings] = useState<TransitAlertSettings>(
    DEFAULT_TRANSIT_ALERT_SETTINGS
  );
  const [transitAlerts, setTransitAlerts] = useState<ActiveTransitOrbitAlert[]>([]);
  const [recentTransitAlerts, setRecentTransitAlerts] = useState<ActiveTransitOrbitAlert[]>([]);
  const transitAlertTrackerRef = useRef(createTransitAlertTracker());
  const zenModeRef = useRef(zenMode);
  zenModeRef.current = zenMode;

  const activeSystem: StarSystemData = useMemo(
    () => allStarSystems.find((s) => s.id === activeSystemId) ?? STAR_SYSTEMS[0],
    [activeSystemId, allStarSystems]
  );

  const focusedPlanetForInterior = useMemo(
    () =>
      focusedBodyId && focusedBodyId !== activeSystem.star.id
        ? activeSystem.planets.find((p) => p.id === focusedBodyId) ?? null
        : null,
    [activeSystem, focusedBodyId]
  );

  const activeJourneyLayer = useMemo(() => {
    if (!focusedPlanetForInterior || interiorJourneyStep === null) return null;
    const layers = getJourneyLayersSurfaceToCore(
      buildPlanetaryInteriorProfile(focusedPlanetForInterior)
    );
    if (interiorJourneyStep < 0 || interiorJourneyStep >= layers.length) return null;
    return layers[interiorJourneyStep];
  }, [focusedPlanetForInterior, interiorJourneyStep]);

  const effectiveHighlightedInteriorLayerId = activeJourneyLayer
    ? activeJourneyLayer.id
    : highlightedInteriorLayerId;

  const interiorJourneyDepthFrac = activeJourneyLayer
    ? (activeJourneyLayer.innerFrac + activeJourneyLayer.outerFrac) * 0.5
    : null;

  const handleStartInteriorJourney = useCallback(() => {
    if (!focusedPlanetForInterior) return;
    setDisplaySettings((prev) =>
      prev.showPlanetInterior ? prev : { ...prev, showPlanetInterior: true }
    );
    setInteriorJourneyStep(0);
  }, [focusedPlanetForInterior]);

  const activeSystemResonances = useMemo(
    () => detectSystemResonances(activeSystem, 2.5),
    [activeSystem]
  );

  const discoveryCatalog = useMemo(
    () => buildDiscoveryCatalog(allStarSystems, discoveryFilters, activeSystem.id),
    [allStarSystems, discoveryFilters, activeSystem.id]
  );

  const activeDiscoveryMatchIds = discoveryCatalog.matchingIdsBySystem[activeSystem.id];
  const activeDiscoveryEsiMap = discoveryCatalog.esiBySystem[activeSystem.id];
  const usingHorizonsPositions = useMemo(
    () => activeSystem.id === 'solar' && isSimDaysInHorizonsRange(horizonsTable, displayDays),
    [activeSystem.id, horizonsTable, displayDays]
  );
  const horizonsRangeLabel = horizonsTable?.rangeLabel ?? '2026-01-01 – 2029-01-01';

  const starClusterNodes = useMemo(
    () => computeStarRelativeLayout(activeSystem.id),
    [activeSystem.id]
  );

  const filteredStarClusterNodes = useMemo(
    () => filterStarClusterNodes(starClusterNodes, clusterFilters),
    [starClusterNodes, clusterFilters]
  );

  const visibleClusterStarIds = useMemo(
    () => new Set(filteredStarClusterNodes.map((n) => n.star.id)),
    [filteredStarClusterNodes]
  );

  const allGalaxyNodes = useMemo(() => buildGalaxySceneNodes(), []);

  const filteredGalaxyNodes = useMemo(
    () => filterGalaxyNodes(allGalaxyNodes, galaxyFilters),
    [allGalaxyNodes, galaxyFilters]
  );

  const visibleGalaxyIds = useMemo(
    () => new Set(filteredGalaxyNodes.map((n) => n.galaxy.id)),
    [filteredGalaxyNodes]
  );

  const allCosmicWebNodes = useMemo(() => buildCosmicWebSceneNodes(), []);

  const filteredCosmicWebNodes = useMemo(
    () => filterCosmicWebNodes(allCosmicWebNodes, cosmicWebFilters),
    [allCosmicWebNodes, cosmicWebFilters]
  );

  const visibleCosmicWebIds = useMemo(
    () => new Set(filteredCosmicWebNodes.map((n) => n.record.id)),
    [filteredCosmicWebNodes]
  );

  const focusedPlanetWithMoons = useMemo(() => {
    if (!focusedBodyId) return null;
    const found = activeSystem.planets.find((p) => p.id === focusedBodyId);
    return found && found.moons && found.moons.length > 0 ? found : null;
  }, [activeSystem, focusedBodyId]);

  const formattedEpoch = useMemo(() => formatSimEpoch(displayDays), [displayDays]);
  const currentEpochDate = useMemo(
    () => new Date(J2000_MS + displayDays * 86400000),
    [displayDays]
  );

  const lookaheadDays = useMemo(() => getEventLookaheadDays(activeSystem), [activeSystem]);

  const upcomingEvents = useMemo(
    () => computeUpcomingOrbitalEvents(activeSystem, eventAnchorDays, 24),
    [activeSystem, eventAnchorDays]
  );

  const visibleUpcomingEvents = useMemo(
    () => upcomingEvents.filter((ev) => ev.simDays >= displayDays - 0.02),
    [upcomingEvents, displayDays]
  );

  // Refs mirroring latest state so telemetry callbacks process epoch-driven alerts/logs
  // in the same React batch instead of scheduling cascading setState calls inside useEffect.
  const activeSystemRef = useRef<StarSystemData>(activeSystem);
  activeSystemRef.current = activeSystem;
  const activeSystemResonancesRef = useRef(activeSystemResonances);
  activeSystemResonancesRef.current = activeSystemResonances;
  const upcomingEventsRef = useRef(upcomingEvents);
  upcomingEventsRef.current = upcomingEvents;
  const eventAnchorDaysRef = useRef<number>(eventAnchorDays);
  eventAnchorDaysRef.current = eventAnchorDays;
  const lookaheadDaysRef = useRef<number>(lookaheadDays);
  lookaheadDaysRef.current = lookaheadDays;
  const transitAlertSettingsRef = useRef<TransitAlertSettings>(transitAlertSettings);
  transitAlertSettingsRef.current = transitAlertSettings;
  const timeScaleDaysPerSecRef = useRef<number>(timeScaleDaysPerSec);
  timeScaleDaysPerSecRef.current = timeScaleDaysPerSec;
  const focusedBodyIdRef = useRef<string | null>(focusedBodyId);
  focusedBodyIdRef.current = focusedBodyId;
  const showLagrangePathRef = useRef<boolean>(displaySettings.showLagrangePath);
  showLagrangePathRef.current = displaySettings.showLagrangePath;
  const observedTransitLogRef = useRef<TransitLogEntry[]>(observedTransitLog);
  observedTransitLogRef.current = observedTransitLog;
  const activeEclipsesSigRef = useRef<string>('');

  const buildEclipsesSignature = (list: ActiveEclipseTelemetry[]): string =>
    list.length === 0
      ? ''
      : list
          .map((e) => `${e.id}:${e.status}:${e.phase}:${Math.round(e.impactParam * 100)}`)
          .join('|');

  const commitActiveEclipsesIfChanged = useCallback((nextList: ActiveEclipseTelemetry[]) => {
    const nextSig = buildEclipsesSignature(nextList);
    if (nextSig === activeEclipsesSigRef.current) return;
    activeEclipsesSigRef.current = nextSig;
    setActiveEclipses((prev) =>
      prev.length === 0 && nextList.length === 0 ? prev : nextList
    );
  }, []);

  const handleLagrangeThresholdEntries = useCallback(
    (entries: LagrangeThresholdEntryEvent[]) => {
      const sig = entries
        .map((e) => `${e.key}:${e.phase}:${Math.round(e.potentialCrossingPct / 5)}`)
        .join('|');
      if (sig !== lastLagrangeCrossingSigRef.current) {
        lastLagrangeCrossingSigRef.current = sig;
        setActiveLagrangeCrossings(entries);
      }

      const newlyTriggered = selectNewLagrangeNotifications(
        entries,
        lagrangeTrackerRef.current,
        performance.now()
      );
      if (newlyTriggered.length > 0 && !zenModeRef.current) {
        setLagrangeNotifications((prev) => {
          const incomingKeys = new Set(newlyTriggered.map((n) => n.key));
          const kept = prev.filter((item) => !incomingKeys.has(item.key));
          return [...kept, ...newlyTriggered].slice(-MAX_VISIBLE_LAGRANGE_NOTIFICATIONS);
        });
      }
    },
    []
  );

  // Batch epoch-driven updates (event anchor, transit log, alerts, resonances, Lagrange)
  // directly inside telemetry & epoch handlers rather than cascading passive useEffects.
  const processEpochTelemetryEffects = useCallback(
    (
      system: StarSystemData,
      simDays: number,
      resolvedEclipses: ActiveEclipseTelemetry[],
      options?: { isSystemSwitch?: boolean }
    ) => {
      if (!Number.isFinite(simDays)) return;

      // 1. Keep upcoming-events lookahead window anchored near current epoch
      if (
        simDays < eventAnchorDaysRef.current - 0.05 ||
        simDays > eventAnchorDaysRef.current + lookaheadDaysRef.current * 0.35
      ) {
        eventAnchorDaysRef.current = simDays;
        setEventAnchorDays(simDays);
      }

      // 2. Record live-detected eclipses into the persistent Transit & Eclipse Event Log
      const liveEclipses = resolvedEclipses.filter((ae) => ae.status !== 'imminent');
      if (liveEclipses.length > 0) {
        const prevLog = observedTransitLogRef.current;
        let nextLog = prevLog;
        for (const eclipse of liveEclipses) {
          const entry = createObservedTransitEntry(system, eclipse);
          nextLog = appendObservedTransitEntry(nextLog, entry);
        }
        if (nextLog !== prevLog) {
          observedTransitLogRef.current = nextLog;
          saveObservedTransitLog(nextLog);
          setObservedTransitLog(nextLog);
        }
      }

      // 3. Monitor live & approaching Transit Orbit Alerts
      const alertSettings = transitAlertSettingsRef.current;
      if (alertSettings.enabled && !zenModeRef.current) {
        const candidates = evaluateTransitOrbitAlerts(
          system,
          simDays,
          resolvedEclipses,
          upcomingEventsRef.current,
          alertSettings
        );
        const newlyTriggered = selectNewTransitOrbitAlerts(
          candidates,
          transitAlertTrackerRef.current,
          performance.now()
        );
        if (newlyTriggered.length > 0) {
          setTransitAlerts((prev) => {
            const incomingKeys = new Set(newlyTriggered.map((a) => a.key));
            const kept = prev.filter((item) => !incomingKeys.has(item.key));
            return [...kept, ...newlyTriggered].slice(-MAX_VISIBLE_TRANSIT_ALERTS);
          });
          setRecentTransitAlerts((prev) => {
            const incomingKeys = new Set(newlyTriggered.map((a) => a.key));
            const kept = prev.filter((item) => !incomingKeys.has(item.key));
            return [...newlyTriggered, ...kept].slice(0, 6);
          });
        }
      }

      // 4. Monitor approaching orbital resonance points in the currently viewed system
      const resonances =
        system.id === activeSystemRef.current.id ? activeSystemResonancesRef.current : [];
      if (resonances.length === 0) {
        prevResonanceDaysRef.current = simDays;
      } else {
        const prevDays = options?.isSystemSwitch ? null : prevResonanceDaysRef.current;
        prevResonanceDaysRef.current = simDays;
        const speed = timeScaleDaysPerSecRef.current;
        const jumped =
          prevDays !== null && Math.abs(simDays - prevDays) > Math.max(45, Math.abs(speed) * 2.5);
        const approaches = evaluateResonanceApproaches(system, simDays, {
          prevSimDays: prevDays !== null && !jumped ? prevDays : undefined,
          timeDirection: speed < 0 ? -1 : 1,
          resonances,
        });
        const newlyTriggered = selectNewResonanceNotifications(
          approaches,
          resonanceTrackerRef.current,
          performance.now()
        );
        if (newlyTriggered.length > 0 && !zenModeRef.current) {
          setResonanceNotifications((prev) => {
            const incomingKeys = new Set(newlyTriggered.map((n) => n.key));
            const kept = prev.filter((item) => !incomingKeys.has(item.key));
            return [...kept, ...newlyTriggered].slice(-MAX_VISIBLE_RESONANCE_NOTIFICATIONS);
          });
        }
      }

      // 5. Fallback automated Lagrange stability-threshold monitor when 3D Lagrange Path is off
      if (!showLagrangePathRef.current) {
        const entries = evaluateSystemLagrangeThresholdEntries(
          system,
          focusedBodyIdRef.current,
          simDays
        );
        handleLagrangeThresholdEntries(entries);
      }
    },
    [handleLagrangeThresholdEntries]
  );

  useEffect(() => {
    if (!isPlaying) {
      eclipseHoldRef.current = null;
      const detected = detectActiveEclipses(activeSystem, simDaysRef.current);
      commitActiveEclipsesIfChanged(detected);
    }
  }, [isPlaying, activeSystem, commitActiveEclipsesIfChanged]);

  const syncEclipsesForEpoch = useCallback(
    (system: StarSystemData, simDays: number) => {
      eclipseHoldRef.current = null;
      const detected = detectActiveEclipses(system, simDays);
      commitActiveEclipsesIfChanged(detected);
      processEpochTelemetryEffects(system, simDays, detected);
    },
    [commitActiveEclipsesIfChanged, processEpochTelemetryEffects]
  );

  // Clear active transit alert toasts immediately when the user disables Transit Orbit Alerts
  useEffect(() => {
    if (!transitAlertSettings.enabled) {
      setTransitAlerts((prev) => (prev.length === 0 ? prev : []));
    }
  }, [transitAlertSettings.enabled]);

  // Turn off direct galaxy drag-to-position mode when leaving Galaxy View
  useEffect(() => {
    if (!displaySettings.galaxyView && galaxyPositionMode) {
      setGalaxyPositionMode(false);
    }
  }, [displaySettings.galaxyView, galaxyPositionMode]);

  // Reset resonance, Lagrange & transit orbit alert state cleanly when switching star systems
  useEffect(() => {
    resonanceTrackerRef.current = createResonanceNotificationTracker();
    prevResonanceDaysRef.current = null;
    setResonanceNotifications((prev) => (prev.length === 0 ? prev : []));
    lagrangeTrackerRef.current = createLagrangeNotificationTracker();
    setLagrangeNotifications((prev) => (prev.length === 0 ? prev : []));
    lastLagrangeCrossingSigRef.current = '';
    setActiveLagrangeCrossings((prev) => (prev.length === 0 ? prev : []));
    transitAlertTrackerRef.current = createTransitAlertTracker();
    setTransitAlerts((prev) => (prev.length === 0 ? prev : []));
    setRecentTransitAlerts((prev) => (prev.length === 0 ? prev : []));
    setSelectedResonanceChainLinkId(null);
    setHoveredResonanceChainLinkId(null);
  }, [activeSystem.id]);

  // Refresh fallback Lagrange stability-threshold monitor on discrete focus/system/overlay toggles
  useEffect(() => {
    if (displaySettings.showLagrangePath) return;
    const entries = evaluateSystemLagrangeThresholdEntries(
      activeSystem,
      focusedBodyId,
      simDaysRef.current
    );
    handleLagrangeThresholdEntries(entries);
  }, [
    activeSystem,
    focusedBodyId,
    displaySettings.showLagrangePath,
    handleLagrangeThresholdEntries,
  ]);

  const handleDismissResonanceNotification = useCallback((toastId: string) => {
    setResonanceNotifications((prev) => prev.filter((n) => n.toastId !== toastId));
  }, []);

  const handleDismissLagrangeNotification = useCallback((toastId: string) => {
    setLagrangeNotifications((prev) => prev.filter((n) => n.toastId !== toastId));
  }, []);

  const handleUpdateTransitAlertSettings = useCallback(
    (patch: Partial<TransitAlertSettings>) => {
      setTransitAlertSettings((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleDismissTransitAlert = useCallback((toastId: string) => {
    setTransitAlerts((prev) => prev.filter((a) => a.toastId !== toastId));
  }, []);

  const handleSelectSystem = useCallback(
    (systemId: string, options?: { instant?: boolean }) => {
      const startDays = systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
      const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];

      // Launch smooth interstellar camera transition + trajectory particles when switching
      // between star systems directly in the 3D viewport (outside Galaxy View / XR / instant jumps).
      const shouldAnimateInterstellar =
        !options?.instant &&
        systemId !== activeSystemId &&
        !displaySettings.galaxyView &&
        !webXrStatus.isPresenting &&
        !celestialVoyageActive;

      if (shouldAnimateInterstellar) {
        const originSys = allStarSystems.find((s) => s.id === activeSystemId) ?? STAR_SYSTEMS[0];
        const originStarColor = getStarColorFromTemperature(originSys.starTempK).swatchHex;
        const targetStarColor = getStarColorFromTemperature(targetSys.starTempK).swatchHex;
        const trajectory = computeInterstellarTrajectory(originSys.id, targetSys.id);
        const easingPreset = getCameraEasingPreset(displaySettings.cameraEasingCurve);

        interstellarReqIdRef.current += 1;
        setFocusedParallaxStarId(null);
        setSelectedCustomBodyId(null);
        setSelectedBeltAsteroid(null);
        setBeltAsteroidCloseUp(false);
        setFastTravelTransit({
          systemId: targetSys.id,
          planetId: null,
          planetName: targetSys.name,
          systemShortLabel: targetSys.shortLabel,
          fromSystemShortLabel: originSys.shortLabel,
          distanceLy: trajectory.distanceLy,
          isInterstellar: true,
          swatchColor: targetStarColor,
          easingLabel: easingPreset.shortLabel,
        });
        setInterstellarTravelRequest({
          id: interstellarReqIdRef.current,
          fromSystemId: originSys.id,
          toSystemId: targetSys.id,
          targetPlanetId: null,
          distanceLy: trajectory.distanceLy,
          travelDir: trajectory.travelDir,
          fromStarColorHex: originStarColor,
          toStarColorHex: targetStarColor,
          easingCurve: displaySettings.cameraEasingCurve,
        });
        return;
      }

      setInterstellarTravelRequest(null);
      setActiveSystemId(systemId);
      setFastTravelTransit(null);
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setSelectedCustomBodyId(null);
      if (displaySettings.galaxyView) {
        setDisplaySettings((prev) => (prev.galaxyView ? { ...prev, galaxyView: false } : prev));
        setOverviewSignal((n) => n + 1);
      }
      setSelectedClusterStarId((prev) => {
        if (!prev) return null;
        const matched = computeStarRelativeLayout(systemId).find(
          (n) => n.star.id === prev && !n.isCurrentOrigin
        );
        return matched ? prev : null;
      });
      setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(systemId, targetSys));
      simDaysRef.current = startDays;
      setDisplayDays(startDays);
      setEventAnchorDays(startDays);
      setIsEditingDate(false);
      syncEclipsesForEpoch(targetSys, startDays);
    },
    [
      activeSystemId,
      allStarSystems,
      celestialVoyageActive,
      displaySettings.cameraEasingCurve,
      displaySettings.galaxyView,
      syncEclipsesForEpoch,
      webXrStatus.isPresenting,
    ]
  );

  const handleImportExoplanetSystem = useCallback(
    (summary: ExoplanetSystemSummary) => {
      const built = buildStarSystemFromExoplanetSummary(summary);
      setImportedSystems((prev) => {
        const next = [built, ...prev.filter((s) => s.id !== built.id)].slice(0, 12);
        saveImportedSystems(next);
        return next;
      });
      setExoplanetArchiveOpen(false);
      setCelestialVoyageActive(false);
      setInterstellarTravelRequest(null);
      setActiveSystemId(built.id);
      setFastTravelTransit(null);
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setSelectedCustomBodyId(null);
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: false,
        starClusterView: false,
        parallaxView: false,
        showVoyagerTrajectories: false,
      }));
      setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(built.id, built));
      simDaysRef.current = 0;
      setDisplayDays(0);
      setEventAnchorDays(0);
      setIsEditingDate(false);
      setOverviewSignal((n) => n + 1);
      syncEclipsesForEpoch(built, 0);
    },
    [syncEclipsesForEpoch]
  );

  const handleRemoveImportedSystem = useCallback(
    (systemId: string) => {
      setImportedSystems((prev) => {
        const next = prev.filter((s) => s.id !== systemId);
        saveImportedSystems(next);
        return next;
      });
      if (activeSystemId === systemId) {
        handleSelectSystem('solar', { instant: true });
      }
    },
    [activeSystemId, handleSelectSystem]
  );

  const handleSelectBody = useCallback((bodyId: string | null) => {
    setInterstellarTravelRequest(null);
    setFastTravelTransit(null);
    setFocusedBodyId(bodyId);
    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setSelectedCustomBodyId(null);
    setSelectedNasaSpacecraftId(null);
    setSelectedBeltAsteroid(null);
    setSelectedHygStar(null);
    setBeltAsteroidCloseUp(false);
    setHighlightedInteriorLayerId(null);
    setFocusSignal((n) => n + 1);
  }, []);

  const handleSelectPlanetInSurfaceViewer = useCallback(
    (systemId: string, bodyId: string) => {
      if (systemId !== activeSystemId) {
        handleSelectSystem(systemId, { instant: true });
      }
      setInterstellarTravelRequest(null);
      setFastTravelTransit(null);
      setFocusedBodyId(bodyId);
      setFocusedMoonId(null);
      setFocusSignal((n) => n + 1);
    },
    [activeSystemId, handleSelectSystem]
  );

  const handleCommitInterstellarSystem = useCallback(
    (systemId: string, planetId: string | null) => {
      const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
      const startDays = systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
      setActiveSystemId(systemId);
      setFocusedBodyId(planetId);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setHighlightedInteriorLayerId(null);
      setSelectedClusterStarId((prev) => {
        if (!prev) return null;
        const matched = computeStarRelativeLayout(systemId).find(
          (n) => n.star.id === prev && !n.isCurrentOrigin
        );
        return matched ? prev : null;
      });
      setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(systemId, targetSys));
      simDaysRef.current = startDays;
      setDisplayDays(startDays);
      setEventAnchorDays(startDays);
      setIsEditingDate(false);
      syncEclipsesForEpoch(targetSys, startDays);
    },
    [allStarSystems, syncEclipsesForEpoch]
  );

  const handleFastTravel = useCallback(
    (systemId: string, planetId: string | null) => {
      const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
      const targetPlanet = planetId
        ? targetSys.planets.find((p) => p.id === planetId) ?? null
        : null;
      if (planetId && !targetPlanet) return;

      const targetStarColor = getStarColorFromTemperature(targetSys.starTempK).swatchHex;
      const easingPreset = getCameraEasingPreset(displaySettings.cameraEasingCurve);

      if (systemId !== activeSystemId) {
        const originSys = allStarSystems.find((s) => s.id === activeSystemId) ?? STAR_SYSTEMS[0];
        const originStarColor = getStarColorFromTemperature(originSys.starTempK).swatchHex;
        const trajectory = computeInterstellarTrajectory(originSys.id, targetSys.id);

        interstellarReqIdRef.current += 1;
        setFocusedParallaxStarId(null);
        setFastTravelTransit({
          systemId: targetSys.id,
          planetId: targetPlanet ? targetPlanet.id : null,
          planetName: targetPlanet ? targetPlanet.name : targetSys.name,
          systemShortLabel: targetSys.shortLabel,
          fromSystemShortLabel: originSys.shortLabel,
          distanceLy: trajectory.distanceLy,
          isInterstellar: true,
          swatchColor: targetPlanet ? targetPlanet.swatchColor : targetStarColor,
          easingLabel: easingPreset.shortLabel,
        });
        setInterstellarTravelRequest({
          id: interstellarReqIdRef.current,
          fromSystemId: originSys.id,
          toSystemId: targetSys.id,
          targetPlanetId: targetPlanet ? targetPlanet.id : null,
          distanceLy: trajectory.distanceLy,
          travelDir: trajectory.travelDir,
          fromStarColorHex: originStarColor,
          toStarColorHex: targetStarColor,
          easingCurve: displaySettings.cameraEasingCurve,
        });
        return;
      }

      setInterstellarTravelRequest(null);
      setFocusedBodyId(targetPlanet ? targetPlanet.id : null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setFastTravelTransit({
        systemId: targetSys.id,
        planetId: targetPlanet ? targetPlanet.id : null,
        planetName: targetPlanet ? targetPlanet.name : `${targetSys.shortLabel} Overview`,
        systemShortLabel: targetSys.shortLabel,
        isInterstellar: false,
        swatchColor: targetPlanet ? targetPlanet.swatchColor : targetStarColor,
        easingLabel: easingPreset.shortLabel,
      });
      setFastTravelSignal((n) => n + 1);
    },
    [activeSystemId, allStarSystems, displaySettings.cameraEasingCurve]
  );

  const handleFastTravelComplete = useCallback(() => {
    setFastTravelTransit(null);
    setInterstellarTravelRequest(null);
  }, []);

  const handleToggleDisplaySetting = useCallback(
    (key: BooleanDisplaySettingKey) => {
      const nextVal = !displaySettings[key];
      if (key === 'showStabilityHeatmap' && nextVal) {
        setDisplaySettings((prev) => ({
          ...prev,
          showStabilityHeatmap: true,
          showHillSphere: true,
        }));
        return;
      }
      if (key === 'starClusterView' && nextVal) {
        setSelectedClusterStarId((cur) => {
          if (cur) return cur;
          const nearest = starClusterNodes.find((n) => !n.isCurrentOrigin);
          return nearest ? nearest.star.id : null;
        });
        setDisplaySettings((prev) => ({ ...prev, starClusterView: true, galaxyView: false }));
        return;
      }
      if (key === 'galaxyView' && nextVal) {
        setFocusedBodyId(null);
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);
        setDisplaySettings((prev) => ({
          ...prev,
          galaxyView: true,
          starClusterView: false,
          parallaxView: false,
        }));
        return;
      }
      if (key === 'parallaxView' && nextVal) {
        setDisplaySettings((prev) => ({ ...prev, parallaxView: true, galaxyView: false }));
        return;
      }
      if (key === 'showTidalForces' && nextVal) {
        const isStarOrOverview = !focusedBodyId || focusedBodyId === activeSystem.star.id;
        if (isStarOrOverview) {
          const defaultPlanet = pickDefaultTidalFocusPlanet(activeSystem);
          if (defaultPlanet) {
            setFocusedBodyId(defaultPlanet.id);
            setFocusedMoonId(null);
            setFocusSignal((n) => n + 1);
          }
        }
      }
      setDisplaySettings((prev) => ({ ...prev, [key]: nextVal }));
    },
    [activeSystem, displaySettings, focusedBodyId, starClusterNodes]
  );

  const handleUpdateDisplaySettings = useCallback((patch: Partial<OrreryDisplaySettings>) => {
    setDisplaySettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleDiscoveryMode = useCallback(() => {
    const next = !discoveryMode;
    setDiscoveryMode(next);
    if (next) {
      setDisplaySettings((ds) => (ds.showHabitableZone ? ds : { ...ds, showHabitableZone: true }));
    }
  }, [discoveryMode]);

  const handleToggleStarClusterView = useCallback(() => {
    const next = !displaySettings.starClusterView;
    if (next) {
      setSelectedClusterStarId((cur) => {
        if (cur) return cur;
        const nearest = starClusterNodes.find((n) => !n.isCurrentOrigin);
        return nearest ? nearest.star.id : null;
      });
    }
    setDisplaySettings((prev) => ({
      ...prev,
      starClusterView: next,
      galaxyView: next ? false : prev.galaxyView,
    }));
  }, [displaySettings.starClusterView, starClusterNodes]);

  const handleToggleGalaxyView = useCallback(() => {
    const next = !displaySettings.galaxyView;
    if (next) {
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setSelectedBeltAsteroid(null);
      setBeltAsteroidCloseUp(false);
      setSelectedGalaxyId(null);
      setEnteredGalaxyId(null);
      setSelectedInteriorObjectId(null);
      setInteriorObjectDeepMode(false);
      setSelectedLandmarkId(null);
      setSelectedMilkyWayStructureId(null);
      setSelectedBlackHoleId(null);
      setSelectedCosmicWebId(null);
      setGalaxyScaleMode('local-group');
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: true,
        starClusterView: false,
        parallaxView: false,
      }));
      return;
    }
    setEnteredGalaxyId(null);
    setSelectedInteriorObjectId(null);
    setInteriorObjectDeepMode(false);
    setDisplaySettings((prev) => ({ ...prev, galaxyView: false }));
    setOverviewSignal((n) => n + 1);
  }, [displaySettings.galaxyView]);

  const handleZoomOutGalaxyOverview = useCallback(() => {
    if (enteredGalaxyId) {
      setSelectedInteriorObjectId(null);
      setInteriorObjectDeepMode(false);
      setGalaxyScreenPos({ x: 0, y: 0 });
      setGalaxyFocusSignal((n) => n + 1);
      return;
    }
    setSelectedGalaxyId(null);
    setSelectedLandmarkId(null);
    setSelectedMilkyWayStructureId(null);
    setSelectedBlackHoleId(null);
    setSelectedCosmicWebId(null);
    setGalaxyScreenPos({ x: 0, y: 0 });
    setGalaxyFocusSignal((n) => n + 1);
  }, [enteredGalaxyId]);

  const handleChangeGalaxyScreenPos = useCallback((pos: { x: number; y: number }) => {
    setGalaxyScreenPos({
      x: Math.max(-1, Math.min(1, pos.x)),
      y: Math.max(-1, Math.min(1, pos.y)),
    });
  }, []);

  const handleToggleGalaxyPositionMode = useCallback((enabled?: boolean) => {
    setGalaxyPositionMode((prev) => (typeof enabled === 'boolean' ? enabled : !prev));
  }, []);

  const handleGalaxyZoomStep = useCallback((factor: number) => {
    galaxyZoomIdRef.current += 1;
    setGalaxyZoomCommand({
      id: galaxyZoomIdRef.current,
      mode: 'step',
      factor,
    });
  }, []);

  const handleGalaxyZoomSetDistance = useCallback((distance: number) => {
    galaxyZoomIdRef.current += 1;
    setGalaxyCameraDistance(Math.round(distance));
    setGalaxyZoomCommand({
      id: galaxyZoomIdRef.current,
      mode: 'distance',
      distance,
    });
  }, []);

  const handleUpdateGalaxyLayerOptions = useCallback(
    (patch: Partial<GalaxyLayerOptions>) => {
      setGalaxyLayerOptions((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleChangeGalaxyScaleMode = useCallback((mode: CosmicScaleMode) => {
    setEnteredGalaxyId(null);
    setSelectedInteriorObjectId(null);
    setInteriorObjectDeepMode(false);
    setSelectedMilkyWayStructureId(null);
    setGalaxyScaleMode(mode);
  }, []);

  const handleSelectGalaxy = useCallback((galaxyId: string | null) => {
    setSelectedGalaxyId(galaxyId);
    setSelectedHygStar(null);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleEnterGalaxy = useCallback((galaxyId: string | null) => {
    if (galaxyId === 'gal-milky-way') {
      setEnteredGalaxyId(null);
      setSelectedInteriorObjectId(null);
      setInteriorObjectDeepMode(false);
      setGalaxyScaleMode('milky-way');
      setGalaxyFocusSignal((n) => n + 1);
      return;
    }
    setEnteredGalaxyId(galaxyId);
    setSelectedInteriorObjectId(null);
    setInteriorObjectDeepMode(false);
    if (galaxyId) {
      setSelectedGalaxyId(galaxyId);
    }
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectInteriorObject = useCallback((objectId: string | null, goInside?: boolean) => {
    setSelectedInteriorObjectId(objectId);
    setInteriorObjectDeepMode(Boolean(objectId && goInside));
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleToggleInteriorObjectDeepMode = useCallback(() => {
    setInteriorObjectDeepMode((prev) => !prev);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectLandmark = useCallback((landmarkId: string | null) => {
    setSelectedBlackHoleId(null);
    setSelectedMilkyWayStructureId(null);
    setSelectedLandmarkId(landmarkId);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectMilkyWayStructure = useCallback((structureId: string | null) => {
    setSelectedLandmarkId(null);
    setSelectedBlackHoleId(null);
    setSelectedMilkyWayStructureId(structureId);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectBlackHole = useCallback((blackHoleId: string | null) => {
    setSelectedLandmarkId(null);
    setSelectedMilkyWayStructureId(null);
    setSelectedBlackHoleId(blackHoleId);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectCosmicWeb = useCallback((nodeId: string | null) => {
    setSelectedCosmicWebId(nodeId);
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleSelectBeltAsteroid = useCallback((profile: BeltAsteroidProfile | null) => {
    if (profile) {
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setSelectedCustomBodyId(null);
      setSelectedBeltAsteroid(profile);
      setBeltAsteroidCloseUp(false);
      setBeltAsteroidFocusSignal((n) => n + 1);
    } else {
      setSelectedBeltAsteroid(null);
      setBeltAsteroidCloseUp(false);
      setOverviewSignal((n) => n + 1);
    }
  }, []);

  const handleToggleBeltAsteroidCloseUp = useCallback(() => {
    setBeltAsteroidCloseUp((prev) => !prev);
    setBeltAsteroidFocusSignal((n) => n + 1);
  }, []);

  const handleRecenterBeltAsteroid = useCallback(() => {
    setBeltAsteroidFocusSignal((n) => n + 1);
  }, []);

  const handleOpenBlackHolesView = useCallback(() => {
    setFocusedBodyId(null);
    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setGalaxyScaleMode('milky-way');
    setGalaxyLayerOptions((prev) => ({ ...prev, showBlackHoles: true }));
    setSelectedLandmarkId(null);
    setSelectedBlackHoleId('bh-gaia-bh21');
    setDisplaySettings((prev) => ({
      ...prev,
      galaxyView: true,
      starClusterView: false,
      parallaxView: false,
    }));
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleToggleVoyagerTracker = useCallback(() => {
    const next = !displaySettings.showVoyagerTrajectories;
    if (next) {
      if (activeSystemId !== 'solar') {
        setActiveSystemId('solar');
        simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
        setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
      }
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setDisplaySettings((prev) => ({
        ...prev,
        showVoyagerTrajectories: true,
        showHeliopause: true,
        galaxyView: false,
        starClusterView: false,
      }));
      return;
    }
    setDisplaySettings((prev) => ({ ...prev, showVoyagerTrajectories: false }));
  }, [activeSystemId, displaySettings.showVoyagerTrajectories]);

  const handleFocusVoyager = useCallback((id: VoyagerId) => {
    setSelectedVoyagerId(id);
    setSelectedNasaSpacecraftId(null);
    setFocusedBodyId(null);
    setFocusedMoonId(null);
    setVoyagerFocusSignal((n) => n + 1);
  }, []);

  const handleSelectNasaSpacecraft = useCallback(
    (craftId: NasaSpacecraftId | null) => {
      if (!craftId) {
        setSelectedNasaSpacecraftId(null);
        return;
      }
      setCelestialVoyageActive(false);
      if (activeSystemId !== 'solar') {
        setActiveSystemId('solar');
        simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
        setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
      }
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setSelectedBeltAsteroid(null);
      setBeltAsteroidCloseUp(false);
      setSelectedCustomBodyId(null);
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: false,
        starClusterView: false,
        parallaxView: false,
      }));
      setSelectedNasaSpacecraftId(craftId);
      setNasaSpacecraftFocusSignal((n) => n + 1);
    },
    [activeSystemId]
  );

  const handleSelectCelestialSearchItem = useCallback(
    (item: CelestialSearchItem) => {
      setSearchDropdownOpen(false);
      setSystemSearchQuery('');
      setSearchActiveIndex(0);
      setCelestialVoyageActive(false);

      if (item.kind === 'spacecraft' && item.spacecraftId) {
        if (item.spacecraftId === 'voyager-1' || item.spacecraftId === 'voyager-2') {
          if (activeSystemId !== 'solar') {
            setActiveSystemId('solar');
            simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
            setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
            setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
          }
          setDisplaySettings((prev) => ({
            ...prev,
            showVoyagerTrajectories: true,
            showHeliopause: true,
            galaxyView: false,
            starClusterView: false,
            parallaxView: false,
          }));
          handleFocusVoyager(item.spacecraftId);
          return;
        }
        if (item.spacecraftId === 'jwst' || item.spacecraftId === 'dscovr') {
          if (activeSystemId !== 'solar') {
            setActiveSystemId('solar');
            simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
            setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
            setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
          }
          setDisplaySettings((prev) => ({
            ...prev,
            showSunEarthLagrange: true,
            showLagrangePoints: true,
            galaxyView: false,
            starClusterView: false,
            parallaxView: false,
          }));
          setSelectedNasaSpacecraftId(null);
          setFocusedBodyId('earth');
          setFocusedMoonId(null);
          setFocusSignal((n) => n + 1);
          return;
        }
        handleSelectNasaSpacecraft(item.spacecraftId);
        return;
      }

      if (item.kind === 'system' && item.systemId) {
        setSelectedNasaSpacecraftId(null);
        handleSelectSystem(item.systemId);
        return;
      }

      if ((item.kind === 'planet' || item.kind === 'star') && item.systemId && item.bodyId) {
        setSelectedNasaSpacecraftId(null);
        if (item.systemId !== activeSystemId) {
          handleSelectSystem(item.systemId, { instant: true });
        } else {
          setDisplaySettings((prev) =>
            prev.galaxyView || prev.starClusterView || prev.parallaxView
              ? { ...prev, galaxyView: false, starClusterView: false, parallaxView: false }
              : prev
          );
        }
        handleSelectBody(item.bodyId);
        return;
      }

      if (item.kind === 'moon' && item.systemId && item.bodyId && item.moonId) {
        setSelectedNasaSpacecraftId(null);
        if (item.systemId !== activeSystemId) {
          handleSelectSystem(item.systemId, { instant: true });
        } else {
          setDisplaySettings((prev) =>
            prev.galaxyView || prev.starClusterView || prev.parallaxView
              ? { ...prev, galaxyView: false, starClusterView: false, parallaxView: false }
              : prev
          );
        }
        setFocusedBodyId(item.bodyId);
        setFocusedMoonId(item.moonId);
        setFocusSignal((n) => n + 1);
        return;
      }

      if (item.kind === 'galaxy' && item.galaxyId) {
        setSelectedNasaSpacecraftId(null);
        setFocusedBodyId(null);
        setFocusedMoonId(null);
        setGalaxyScaleMode('local-group');
        setSelectedGalaxyId(item.galaxyId);
        setEnteredGalaxyId(null);
        setDisplaySettings((prev) => ({
          ...prev,
          galaxyView: true,
          starClusterView: false,
          parallaxView: false,
        }));
        setGalaxyFocusSignal((n) => n + 1);
        return;
      }

      if (item.kind === 'landmark' && item.landmarkId) {
        setSelectedNasaSpacecraftId(null);
        setFocusedBodyId(null);
        setFocusedMoonId(null);
        setGalaxyScaleMode('milky-way');
        setSelectedLandmarkId(item.landmarkId);
        setSelectedBlackHoleId(null);
        setDisplaySettings((prev) => ({
          ...prev,
          galaxyView: true,
          starClusterView: false,
          parallaxView: false,
        }));
        setGalaxyFocusSignal((n) => n + 1);
      }
    },
    [
      activeSystemId,
      handleFocusVoyager,
      handleSelectBody,
      handleSelectNasaSpacecraft,
      handleSelectSystem,
    ]
  );

  useEffect(() => {
    setSearchActiveIndex(0);
  }, [systemSearchQuery]);

  useEffect(() => {
    if (!searchDropdownOpen) return;
    const syncRect = () => {
      const box = searchBoxRef.current;
      if (!box) return;
      const r = box.getBoundingClientRect();
      const desiredWidth = Math.min(372, window.innerWidth - 24);
      const clampedLeft = Math.max(12, Math.min(r.left, window.innerWidth - desiredWidth - 12));
      setSearchDropdownRect({
        left: clampedLeft,
        top: r.bottom + 6,
        width: desiredWidth,
      });
    };
    syncRect();
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !searchBoxRef.current?.contains(target) &&
        !searchDropdownRef.current?.contains(target)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    window.addEventListener('resize', syncRect);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('resize', syncRect);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [searchDropdownOpen, systemSearchQuery]);

  const handleFlyToGalaxyTarget = useCallback(() => {
    setGalaxyFocusSignal((n) => n + 1);
  }, []);

  const handleReturnToSolarSystem = useCallback(() => {
    setCelestialVoyageActive(false);
    setEnteredGalaxyId(null);
    setSelectedInteriorObjectId(null);
    setInteriorObjectDeepMode(false);
    setSelectedMilkyWayStructureId(null);
    setSelectedBeltAsteroid(null);
    setBeltAsteroidCloseUp(false);
    setDisplaySettings((prev) => ({ ...prev, galaxyView: false }));
    if (activeSystemId !== 'solar') {
      setActiveSystemId('solar');
      simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
      setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
      setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
    }
    setFocusedBodyId(null);
    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setOverviewSignal((n) => n + 1);
  }, [activeSystemId]);

  const handleFocusSun = useCallback(() => {
    if (voyageFocusTimerRef.current !== null) {
      window.clearTimeout(voyageFocusTimerRef.current);
      voyageFocusTimerRef.current = null;
    }
    const needsSceneSwitch =
      activeSystemId !== 'solar' ||
      displaySettings.galaxyView ||
      displaySettings.starClusterView ||
      displaySettings.parallaxView;

    setCelestialVoyageActive(false);
    setInterstellarTravelRequest(null);
    setFastTravelTransit(null);
    setDisplaySettings((prev) => ({
      ...prev,
      galaxyView: false,
      starClusterView: false,
      parallaxView: false,
      showVoyagerTrajectories: false,
    }));

    if (activeSystemId !== 'solar') {
      setActiveSystemId('solar');
      simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
      setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
      setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
    }

    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setFocusedBodyId('sol');

    if (needsSceneSwitch) {
      voyageFocusTimerRef.current = window.setTimeout(() => {
        setFocusSignal((n) => n + 1);
      }, 90);
    } else {
      setFocusSignal((n) => n + 1);
    }
  }, [
    activeSystemId,
    displaySettings.galaxyView,
    displaySettings.parallaxView,
    displaySettings.starClusterView,
  ]);

  // ── Guided "A Celestial Voyage" Tour Controller ────────────────────────────
  const applyVoyageStop = useCallback(
    (stop: CelestialVoyageStop) => {
      if (voyageFocusTimerRef.current !== null) {
        window.clearTimeout(voyageFocusTimerRef.current);
        voyageFocusTimerRef.current = null;
      }
      setVoyageDwellProgress(0);
      const target = stop.target;

      if (target.kind === 'body') {
        const wasInGalaxy = displaySettings.galaxyView;
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);

        if (wasInGalaxy) {
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: false,
            starClusterView: false,
            parallaxView: false,
            showVoyagerTrajectories: false,
          }));
          if (activeSystemId !== target.systemId) {
            handleCommitInterstellarSystem(target.systemId, target.bodyId);
          } else {
            setFocusedBodyId(target.bodyId);
          }
          voyageFocusTimerRef.current = window.setTimeout(() => {
            setFocusSignal((n) => n + 1);
          }, 90);
          return;
        }

        setDisplaySettings((prev) => ({
          ...prev,
          starClusterView: false,
          parallaxView: false,
          showVoyagerTrajectories: false,
        }));

        if (activeSystemId !== target.systemId) {
          handleFastTravel(target.systemId, target.bodyId);
        } else {
          setInterstellarTravelRequest(null);
          setFastTravelTransit(null);
          setFocusedBodyId(target.bodyId);
          setFastTravelSignal((n) => n + 1);
        }
        return;
      }

      if (target.kind === 'voyager') {
        if (activeSystemId !== 'solar') {
          handleCommitInterstellarSystem('solar', null);
        }
        setInterstellarTravelRequest(null);
        setFastTravelTransit(null);
        setFocusedBodyId(null);
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);
        setSelectedVoyagerId(target.voyagerId);
        setDisplaySettings((prev) => ({
          ...prev,
          galaxyView: false,
          starClusterView: false,
          parallaxView: false,
          showVoyagerTrajectories: true,
          showHeliopause: true,
        }));
        voyageFocusTimerRef.current = window.setTimeout(() => {
          setVoyagerFocusSignal((n) => n + 1);
        }, 120);
        return;
      }

      const alreadyInGalaxy = displaySettings.galaxyView;
      const sameScale = alreadyInGalaxy && galaxyScaleMode === target.scaleMode;

      setInterstellarTravelRequest(null);
      setFastTravelTransit(null);
      setFocusedBodyId(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      setGalaxyScaleMode(target.scaleMode);

      if (target.kind === 'mw-landmark') {
        setSelectedBlackHoleId(null);
        setSelectedLandmarkId(target.landmarkId);
      } else if (target.kind === 'mw-black-hole') {
        setGalaxyLayerOptions((prev) => ({ ...prev, showBlackHoles: true }));
        setSelectedLandmarkId(null);
        setSelectedBlackHoleId(target.blackHoleId);
      } else if (target.kind === 'galaxy') {
        setSelectedGalaxyId(target.galaxyId);
      } else if (target.kind === 'galaxy-overview') {
        setSelectedGalaxyId(null);
        setSelectedLandmarkId(null);
        setSelectedBlackHoleId(null);
      }

      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: true,
        starClusterView: false,
        parallaxView: false,
        showVoyagerTrajectories: false,
      }));

      if (sameScale || target.kind === 'galaxy-overview') {
        setGalaxyFocusSignal((n) => n + 1);
      } else {
        // Allow brief establishing panorama when entering a new cosmic scale, then glide to target
        voyageFocusTimerRef.current = window.setTimeout(() => {
          setGalaxyFocusSignal((n) => n + 1);
        }, 900);
      }
    },
    [
      activeSystemId,
      displaySettings.galaxyView,
      galaxyScaleMode,
      handleCommitInterstellarSystem,
      handleFastTravel,
    ]
  );

  const handleToggleCelestialVoyage = useCallback(() => {
    if (celestialVoyageActive) {
      if (voyageFocusTimerRef.current !== null) {
        window.clearTimeout(voyageFocusTimerRef.current);
        voyageFocusTimerRef.current = null;
      }
      setCelestialVoyageActive(false);
      return;
    }
    setZenMode(false);
    setDiscoveryMode(false);
    setToolsMenuOpen(false);
    setCelestialVoyageActive(true);
    setVoyageAutoPlaying(true);
    setVoyageStopIndex(0);
    setVoyageDwellProgress(0);
    applyVoyageStop(CELESTIAL_VOYAGE_STOPS[0]);
  }, [applyVoyageStop, celestialVoyageActive]);

  const handleSelectVoyageStop = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(CELESTIAL_VOYAGE_STOPS.length - 1, index));
      setVoyageStopIndex(clamped);
      applyVoyageStop(CELESTIAL_VOYAGE_STOPS[clamped]);
    },
    [applyVoyageStop]
  );

  const handlePrevVoyageStop = useCallback(() => {
    handleSelectVoyageStop(voyageStopIndex - 1);
  }, [handleSelectVoyageStop, voyageStopIndex]);

  const handleNextVoyageStop = useCallback(() => {
    handleSelectVoyageStop(voyageStopIndex + 1);
  }, [handleSelectVoyageStop, voyageStopIndex]);

  const handleRestartVoyageFromEarth = useCallback(() => {
    setVoyageAutoPlaying(true);
    handleSelectVoyageStop(0);
  }, [handleSelectVoyageStop]);

  const handleOpenGlossaryTerm = useCallback((termId?: string) => {
    setGlossaryInitialTermId(termId ?? null);
    setGlossaryOpen(true);
  }, []);

  const voyageDeepLinkHydratedRef = useRef(false);

  // Hydrate shared deep links (Celestial Voyage, Galaxy View, Voyager, Cluster, or System/Body) on load
  useEffect(() => {
    if (voyageDeepLinkHydratedRef.current || typeof window === 'undefined') return;
    voyageDeepLinkHydratedRef.current = true;
    const parsed = parseSharedViewParams(window.location.search);
    if (parsed.kind === 'none') return;

    setZenMode(false);
    setDiscoveryMode(false);
    setToolsMenuOpen(false);

    if (parsed.kind === 'voyage') {
      setCelestialVoyageActive(true);
      setVoyageAutoPlaying(true);
      setVoyageStopIndex(parsed.stopIndex);
      setVoyageDwellProgress(0);
      applyVoyageStop(CELESTIAL_VOYAGE_STOPS[parsed.stopIndex]);
      return;
    }

    if (parsed.kind === 'galaxy') {
      setGalaxyScaleMode(parsed.scaleMode);
      if (parsed.cosmicWebId) {
        setSelectedCosmicWebId(parsed.cosmicWebId);
      } else if (parsed.blackHoleId) {
        setGalaxyLayerOptions((prev) => ({ ...prev, showBlackHoles: true }));
        setSelectedLandmarkId(null);
        setSelectedBlackHoleId(parsed.blackHoleId);
      } else if (parsed.landmarkId) {
        setSelectedBlackHoleId(null);
        setSelectedLandmarkId(parsed.landmarkId);
      } else {
        setSelectedGalaxyId(parsed.galaxyId);
      }
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: true,
        starClusterView: false,
        parallaxView: false,
        showVoyagerTrajectories: false,
      }));
      voyageFocusTimerRef.current = window.setTimeout(() => {
        setGalaxyFocusSignal((n) => n + 1);
      }, 220);
      return;
    }

    if (parsed.kind === 'voyager') {
      setActiveSystemId('solar');
      setSelectedVoyagerId(parsed.voyagerId);
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: false,
        starClusterView: false,
        showVoyagerTrajectories: true,
        showHeliopause: true,
      }));
      voyageFocusTimerRef.current = window.setTimeout(() => {
        setVoyagerFocusSignal((n) => n + 1);
      }, 150);
      return;
    }

    if (parsed.kind === 'cluster') {
      setActiveSystemId(parsed.systemId);
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: false,
        starClusterView: true,
      }));
      return;
    }

    if (parsed.kind === 'system') {
      setActiveSystemId(parsed.systemId);
      setFocusedBodyId(parsed.bodyId);
      const orbitOverlay = parsed.orbitPath;
      if (orbitOverlay?.hasOrbitShareData) {
        if (typeof orbitOverlay.simDays === 'number') {
          simDaysRef.current = orbitOverlay.simDays;
          setDisplayDays(orbitOverlay.simDays);
          setEventAnchorDays(orbitOverlay.simDays);
        }
        setTimeScaleDaysPerSec(
          typeof orbitOverlay.timeScaleDaysPerSec === 'number'
            ? orbitOverlay.timeScaleDaysPerSec
            : getDefaultTimeScaleForSystem(parsed.systemId)
        );
        if (orbitOverlay.cameraViewMode) {
          setCameraViewMode(orbitOverlay.cameraViewMode);
        }
        if (Object.keys(orbitOverlay.displayPatch).length > 0) {
          setDisplaySettings((prev) => ({
            ...prev,
            ...orbitOverlay.displayPatch,
            orbitColors: {
              ...prev.orbitColors,
              ...orbitOverlay.orbitColors,
            },
          }));
        }
      } else {
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(parsed.systemId));
      }
      if (parsed.bodyId) {
        voyageFocusTimerRef.current = window.setTimeout(() => {
          setFocusSignal((n) => n + 1);
        }, 120);
      }
    }
  }, [applyVoyageStop]);

  // Natural Spacecraft Audio Soundscape lifecycle & live target sync
  useEffect(() => {
    return () => {
      soundscapeEngineRef.current?.dispose();
      soundscapeEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!soundscapeSettings.enabled && !soundscapeEngineRef.current) return;
    if (!soundscapeEngineRef.current) {
      soundscapeEngineRef.current = new SpaceSoundscapeEngine();
    }
    soundscapeEngineRef.current.applyState(soundscapeSettings, focusedBodyId, focusedMoonId);
  }, [soundscapeSettings, focusedBodyId, focusedMoonId]);

  const handleToggleSoundscapeMaster = useCallback(() => {
    setSoundscapeSettings((prev) => ({ ...prev, enabled: !prev.enabled }));
  }, []);

  const handleChangeSoundscapeVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setSoundscapeSettings((prev) => ({ ...prev, masterVolume: clamped }));
  }, []);

  const handleToggleSoundscapeLayer = useCallback((layer: SoundscapeLayerKey) => {
    setSoundscapeSettings((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const handleEnableAllSoundscapeLayers = useCallback(() => {
    setSoundscapeSettings((prev) => ({
      ...prev,
      enabled: true,
      martianWind: true,
      planetaryChorus: true,
      solarRadio: true,
      saturnAuroras: true,
    }));
  }, []);

  const handleMuteSoundscape = useCallback(() => {
    setSoundscapeSettings((prev) => ({ ...prev, enabled: false }));
  }, []);

  const prevVoyageActiveRef = useRef(false);

  // Clear voyage share query params from URL only when exiting an active voyage
  useEffect(() => {
    const wasActive = prevVoyageActiveRef.current;
    prevVoyageActiveRef.current = celestialVoyageActive;
    if (!wasActive || celestialVoyageActive || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('voyage') && !params.has('stop')) return;
    params.delete('voyage');
    params.delete('stop');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [celestialVoyageActive]);

  const orbitPathShareState = useMemo<OrbitPathShareState>(
    () => ({
      systemId: activeSystemId,
      focusedBodyId,
      simDays: displayDays,
      timeScaleDaysPerSec,
      cameraViewMode,
      showOrbits: displaySettings.showOrbits,
      showTrails: displaySettings.showTrails,
      fadeOrbit: displaySettings.fadeOrbit,
      depthFadeTrails: displaySettings.depthFadeTrails,
      showCircularOrbits: displaySettings.showCircularOrbits,
      showHabitableZone: displaySettings.showHabitableZone,
      showDopplerShift: displaySettings.showDopplerShift,
      showGravityAssist: displaySettings.showGravityAssist,
      showSolarEjecta: displaySettings.showSolarEjecta,
      orbitColors: displaySettings.orbitColors,
    }),
    [
      activeSystemId,
      cameraViewMode,
      displayDays,
      displaySettings.depthFadeTrails,
      displaySettings.fadeOrbit,
      displaySettings.orbitColors,
      displaySettings.showCircularOrbits,
      displaySettings.showDopplerShift,
      displaySettings.showGravityAssist,
      displaySettings.showHabitableZone,
      displaySettings.showOrbits,
      displaySettings.showSolarEjecta,
      displaySettings.showTrails,
      focusedBodyId,
      timeScaleDaysPerSec,
    ]
  );

  const handleCopyOrbitPathUrl = useCallback(async () => {
    const baseHref =
      typeof window !== 'undefined' ? window.location.href : 'https://celestial-orrery.local/';
    const url = buildOrbitPathShareUrl(baseHref, orbitPathShareState);
    return copyShareText(url);
  }, [orbitPathShareState]);

  const handleOpenOrbitPathShareQr = useCallback(() => {
    setShareQrIncludeOrbitPath(true);
    setShareQrOpen(true);
  }, []);

  const shareViewSnapshot = useMemo<ShareableViewSnapshot>(
    () => ({
      celestialVoyageActive,
      voyageStopIndex,
      activeSystemId,
      focusedBodyId,
      galaxyView: displaySettings.galaxyView,
      galaxyScaleMode,
      selectedGalaxyId,
      selectedLandmarkId,
      selectedBlackHoleId,
      selectedCosmicWebId,
      showVoyagerTrajectories: displaySettings.showVoyagerTrajectories,
      selectedVoyagerId,
      starClusterView: displaySettings.starClusterView,
      orbitPathState: orbitPathShareState,
    }),
    [
      activeSystemId,
      celestialVoyageActive,
      displaySettings.galaxyView,
      displaySettings.showVoyagerTrajectories,
      displaySettings.starClusterView,
      focusedBodyId,
      galaxyScaleMode,
      orbitPathShareState,
      selectedBlackHoleId,
      selectedCosmicWebId,
      selectedGalaxyId,
      selectedLandmarkId,
      selectedVoyagerId,
      voyageStopIndex,
    ]
  );

  const telemetryShareUrl = useMemo(() => {
    const baseHref =
      typeof window !== 'undefined' ? window.location.href : 'https://celestial-orrery.local/';
    return buildViewShareUrl(baseHref, shareViewSnapshot, { includeOrbitPath: true });
  }, [shareViewSnapshot]);

  useEffect(() => {
    return () => {
      if (voyageFocusTimerRef.current !== null) {
        window.clearTimeout(voyageFocusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      !celestialVoyageActive ||
      !voyageAutoPlaying ||
      glossaryOpen ||
      voyageStopIndex >= CELESTIAL_VOYAGE_STOPS.length - 1
    ) {
      return;
    }
    const stop = CELESTIAL_VOYAGE_STOPS[voyageStopIndex];
    const durationMs = Math.max(4000, stop.dwellSeconds * 1000);
    const startMs = Date.now();
    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - startMs;
      const ratio = Math.min(1, elapsed / durationMs);
      setVoyageDwellProgress(ratio);
      if (ratio >= 1) {
        window.clearInterval(intervalId);
        const nextIdx = Math.min(CELESTIAL_VOYAGE_STOPS.length - 1, voyageStopIndex + 1);
        setVoyageStopIndex(nextIdx);
        applyVoyageStop(CELESTIAL_VOYAGE_STOPS[nextIdx]);
      }
    }, 120);
    return () => window.clearInterval(intervalId);
  }, [applyVoyageStop, celestialVoyageActive, glossaryOpen, voyageAutoPlaying, voyageStopIndex]);

  // ── Navigation History Breadcrumb Tracker ──────────────────────────────────
  const currentNavigationEntry = useMemo<NavigationHistoryEntry>(() => {
    const baseState = {
      systemId: activeSystem.id,
      bodyId: focusedBodyId,
      galaxyView: displaySettings.galaxyView,
      galaxyScaleMode,
      selectedGalaxyId,
      selectedLandmarkId,
      selectedBlackHoleId,
      selectedCosmicWebId,
      showVoyagerTrajectories: displaySettings.showVoyagerTrajectories,
      selectedVoyagerId: selectedVoyagerId ?? 'voyager-1',
      starClusterView: displaySettings.starClusterView,
    };

    if (displaySettings.galaxyView) {
      if (galaxyScaleMode === 'cosmic-web') {
        const cw = selectedCosmicWebId
          ? COSMIC_WEB_NODES.find((n) => n.id === selectedCosmicWebId)
          : null;
        return {
          ...baseState,
          key: `cosmic-web:${cw?.id ?? 'overview'}`,
          kind: 'cosmic-web',
          label: cw ? cw.name : 'Cosmic Web',
          contextLabel: cw
            ? `${cw.categoryLabel} · ${cw.distanceLabel}`
            : 'Laniakea & Cosmic Web',
        };
      }
      if (galaxyScaleMode === 'local-group') {
        const gal = selectedGalaxyId
          ? NEIGHBOR_GALAXIES_CATALOG.find((g) => g.id === selectedGalaxyId)
          : null;
        return {
          ...baseState,
          key: `local-group:${gal?.id ?? 'overview'}`,
          kind: 'local-group',
          label: gal ? gal.name : 'Local Group',
          contextLabel: gal ? `${gal.groupName} · ${gal.distanceMly.toFixed(2)} Mly` : 'Extragalactic',
        };
      }
      if (selectedBlackHoleId) {
        const bh = BLACK_HOLES_CATALOG.find((b) => b.id === selectedBlackHoleId);
        return {
          ...baseState,
          key: `mw-bh:${selectedBlackHoleId}`,
          kind: 'milky-way',
          label: bh ? bh.name : 'Milky Way Black Hole',
          contextLabel: bh ? `Milky Way · ${bh.distanceLabel}` : 'Milky Way',
        };
      }
      const lm = selectedLandmarkId
        ? MILKY_WAY_LANDMARKS.find((l) => l.id === selectedLandmarkId)
        : null;
      return {
        ...baseState,
        key: `milky-way:${lm?.id ?? 'overview'}`,
        kind: 'milky-way',
        label: lm ? lm.name : 'Milky Way',
        contextLabel: 'Milky Way Galaxy',
      };
    }

    if (displaySettings.starClusterView) {
      return {
        ...baseState,
        key: `cluster:${activeSystem.id}`,
        kind: 'star-cluster',
        label: 'Star Cluster',
        contextLabel: `Centered on ${activeSystem.shortLabel}`,
      };
    }

    if (displaySettings.showVoyagerTrajectories && activeSystem.id === 'solar' && !focusedBodyId) {
      const probe = VOYAGER_MISSIONS.find((p) => p.id === (selectedVoyagerId ?? 'voyager-1'));
      return {
        ...baseState,
        key: `voyager:${selectedVoyagerId ?? 'voyager-1'}`,
        kind: 'voyager',
        label: probe ? probe.name : 'Voyager 1 & 2',
        contextLabel: 'Interstellar Mission · Sol System',
      };
    }

    if (focusedBodyId) {
      const body =
        activeSystem.star.id === focusedBodyId
          ? activeSystem.star
          : activeSystem.planets.find((p) => p.id === focusedBodyId) ?? null;
      if (body) {
        return {
          ...baseState,
          key: `body:${activeSystem.id}:${body.id}`,
          kind: 'body',
          label: body.name,
          contextLabel: activeSystem.shortLabel,
        };
      }
    }

    return {
      ...baseState,
      key: `system:${activeSystem.id}`,
      kind: 'system',
      label: activeSystem.shortLabel,
      contextLabel: activeSystem.star.spectralOrClass,
    };
  }, [
    activeSystem,
    displaySettings.galaxyView,
    displaySettings.showVoyagerTrajectories,
    displaySettings.starClusterView,
    focusedBodyId,
    galaxyScaleMode,
    selectedBlackHoleId,
    selectedCosmicWebId,
    selectedGalaxyId,
    selectedLandmarkId,
    selectedVoyagerId,
  ]);

  const [navigationHistory, setNavigationHistory] = useState<NavigationHistoryState>(() =>
    createInitialNavigationHistory(currentNavigationEntry)
  );
  const suppressNextHistoryPushRef = useRef<boolean>(false);

  useEffect(() => {
    if (suppressNextHistoryPushRef.current) {
      suppressNextHistoryPushRef.current = false;
      return;
    }
    setNavigationHistory((prev) => pushNavigationHistory(prev, currentNavigationEntry));
  }, [currentNavigationEntry]);

  const applyNavigationHistoryEntry = useCallback(
    (entry: NavigationHistoryEntry) => {
      suppressNextHistoryPushRef.current = true;
      setCelestialVoyageActive(false);
      setInterstellarTravelRequest(null);
      setFastTravelTransit(null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);

      if (entry.galaxyView) {
        const sameScale = displaySettings.galaxyView && galaxyScaleMode === entry.galaxyScaleMode;
        setFocusedBodyId(null);
        setGalaxyScaleMode(entry.galaxyScaleMode);
        setSelectedGalaxyId(entry.selectedGalaxyId);
        setSelectedLandmarkId(entry.selectedLandmarkId);
        setSelectedBlackHoleId(entry.selectedBlackHoleId);
        setSelectedCosmicWebId(entry.selectedCosmicWebId ?? null);
        if (entry.selectedBlackHoleId) {
          setGalaxyLayerOptions((prev) => ({ ...prev, showBlackHoles: true }));
        }
        setDisplaySettings((prev) => ({
          ...prev,
          galaxyView: true,
          starClusterView: false,
          parallaxView: false,
          showVoyagerTrajectories: false,
        }));
        if (sameScale) {
          setGalaxyFocusSignal((n) => n + 1);
        } else {
          window.setTimeout(() => setGalaxyFocusSignal((n) => n + 1), 160);
        }
        return;
      }

      const leavingGalaxy = displaySettings.galaxyView;
      if (entry.systemId !== activeSystemId) {
        const startDays = entry.systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
        const targetSys = allStarSystems.find((s) => s.id === entry.systemId) ?? STAR_SYSTEMS[0];
        setActiveSystemId(entry.systemId);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(entry.systemId, targetSys));
        simDaysRef.current = startDays;
        setDisplayDays(startDays);
        setEventAnchorDays(startDays);
        syncEclipsesForEpoch(targetSys, startDays);
      }

      setSelectedVoyagerId(entry.selectedVoyagerId);
      setFocusedBodyId(entry.bodyId);
      setDisplaySettings((prev) => ({
        ...prev,
        galaxyView: false,
        starClusterView: entry.starClusterView,
        showVoyagerTrajectories: entry.showVoyagerTrajectories,
        showHeliopause: entry.showVoyagerTrajectories ? true : prev.showHeliopause,
      }));

      const triggerFocus = () => {
        if (entry.showVoyagerTrajectories && !entry.bodyId) {
          setVoyagerFocusSignal((n) => n + 1);
        } else if (entry.bodyId) {
          setFocusSignal((n) => n + 1);
        } else {
          setOverviewSignal((n) => n + 1);
        }
      };

      if (leavingGalaxy) {
        window.setTimeout(triggerFocus, 90);
      } else {
        triggerFocus();
      }
    },
    [activeSystemId, allStarSystems, displaySettings.galaxyView, galaxyScaleMode, syncEclipsesForEpoch]
  );

  const handleHistoryBack = useCallback(() => {
    const { nextState, target } = stepBackNavigation(navigationHistory);
    if (nextState !== navigationHistory) {
      setNavigationHistory(nextState);
    }
    if (target) {
      applyNavigationHistoryEntry(target);
    }
  }, [applyNavigationHistoryEntry, navigationHistory]);

  const handleHistoryForward = useCallback(() => {
    const { nextState, target } = stepForwardNavigation(navigationHistory);
    if (nextState !== navigationHistory) {
      setNavigationHistory(nextState);
    }
    if (target) {
      applyNavigationHistoryEntry(target);
    }
  }, [applyNavigationHistoryEntry, navigationHistory]);

  const handleHistoryJumpToIndex = useCallback(
    (index: number) => {
      const { nextState, target } = jumpToNavigationIndex(navigationHistory, index);
      if (nextState !== navigationHistory) {
        setNavigationHistory(nextState);
      }
      if (target) {
        applyNavigationHistoryEntry(target);
      }
    },
    [applyNavigationHistoryEntry, navigationHistory]
  );

  const handleClearNavigationHistory = useCallback(() => {
    setNavigationHistory((prev) => clearNavigationHistory(prev));
  }, []);

  const handleUpdateClusterLayerOptions = useCallback(
    (patch: Partial<StarClusterLayerOptions>) => {
      setClusterLayerOptions((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleAimAtClusterStar = useCallback((starId: string) => {
    setSelectedClusterStarId(starId);
    setFocusedBodyId(null);
    setFocusedMoonId(null);
    setAimClusterStarSignal((n) => n + 1);
  }, []);

  const handleSelectMoon = useCallback((bodyId: string, moonId: string) => {
    setFocusedBodyId(bodyId);
    setFocusedMoonId(moonId);
    setFocusedParallaxStarId(null);
    setSelectedBeltAsteroid(null);
    setBeltAsteroidCloseUp(false);
    setFocusSignal((n) => n + 1);
  }, []);

  const handleSelectParallaxStar = useCallback((starId: string | null) => {
    setFocusedParallaxStarId(starId);
    if (starId) {
      setFocusedMoonId(null);
    }
    setFocusSignal((n) => n + 1);
  }, []);

  const handleResetOverview = useCallback(() => {
    setInterstellarTravelRequest(null);
    setFastTravelTransit(null);
    setFocusedBodyId(null);
    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setSelectedCustomBodyId(null);
    setSelectedBeltAsteroid(null);
    setBeltAsteroidCloseUp(false);
    setOverviewSignal((n) => n + 1);
  }, []);

  const handleResetEpoch = useCallback(() => {
    const resetDays = activeSystemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
    simDaysRef.current = resetDays;
    setDisplayDays(resetDays);
    setEventAnchorDays(resetDays);
    setIsEditingDate(false);
    setResetTrailsSignal((n) => n + 1);
    syncEclipsesForEpoch(activeSystem, resetDays);
  }, [activeSystem, activeSystemId, syncEclipsesForEpoch]);

  const handleJumpToDate = useCallback(
    (dateStr: string) => {
      const targetDays = parseEpochDateToSimDays(dateStr);
      if (targetDays === null) return;
      simDaysRef.current = targetDays;
      setDisplayDays(targetDays);
      setEventAnchorDays(targetDays);
      setResetTrailsSignal((n) => n + 1);
      syncEclipsesForEpoch(activeSystem, targetDays);
    },
    [activeSystem, syncEclipsesForEpoch]
  );

  const handleJumpToEvent = useCallback(
    (ev: OrbitalEvent) => {
      setActiveFastForward(null);
      simDaysRef.current = ev.simDays;
      setDisplayDays(ev.simDays);
      setEventAnchorDays(ev.simDays);
      setIsEditingDate(false);
      setResetTrailsSignal((n) => n + 1);
      syncEclipsesForEpoch(activeSystem, ev.simDays);
      if (ev.moonId) {
        setFocusedBodyId(ev.primaryBodyId);
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);
        setFocusSignal((n) => n + 1);
      } else if (ev.category === 'solar-transit') {
        setFocusedBodyId(ev.secondaryBodyId ?? ev.primaryBodyId);
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);
        setFocusSignal((n) => n + 1);
      }
      if (ev.category === 'solar-eclipse' || ev.category === 'lunar-eclipse') {
        setTimeScaleDaysPerSec((prev) => {
          const dir = prev < 0 ? -1 : 1;
          return Math.abs(prev) > 0.2 ? dir * 0.08 : prev;
        });
      } else if (ev.category === 'solar-transit') {
        setTimeScaleDaysPerSec((prev) => {
          const dir = prev < 0 ? -1 : 1;
          return Math.abs(prev) > 0.5 ? dir * 0.25 : prev;
        });
      }
    },
    [activeSystem, syncEclipsesForEpoch]
  );

  const handleStartFastForward = useCallback(
    (ev: OrbitalEvent) => {
      const startDays = simDaysRef.current;
      const deltaDays = ev.simDays - startDays;
      if (!Number.isFinite(deltaDays) || deltaDays <= 0.02) {
        handleJumpToEvent(ev);
        setFastForwardOpen(false);
        return;
      }

      setCelestialVoyageActive(false);
      setAutoAnimateTransitions(false);
      setAutoTransitionProgress(0);
      setIsEditingDate(false);
      setDisplaySettings((prev) =>
        prev.galaxyView || prev.starClusterView || prev.parallaxView
          ? { ...prev, galaxyView: false, starClusterView: false, parallaxView: false }
          : prev
      );

      if (!activeFastForward) {
        wasPlayingBeforeWarpRef.current = isPlayingRef.current;
      }
      setIsPlaying(false);

      if (fastForwardAutoFocus) {
        const focusTargetId =
          ev.category === 'solar-transit'
            ? ev.secondaryBodyId ?? ev.primaryBodyId
            : ev.primaryBodyId;
        if (focusTargetId) {
          setFocusedBodyId(focusTargetId);
          setFocusedMoonId(null);
          setFocusedParallaxStarId(null);
          setFastTravelSignal((n) => n + 1);
        }
      }

      const preset = getWarpPresetById(fastForwardWarpSpeed);
      const scaleFactor = Math.max(0.55, Math.min(1.45, Math.log10(Math.max(1.5, deltaDays)) * 0.55));
      const durationMs = Math.round(preset.targetDurationSec * 1000 * scaleFactor);

      setFastForwardOpen(false);
      setFastForwardHud({ progress: 0, remainingDays: deltaDays, rate: 0 });
      setActiveFastForward({
        event: ev,
        startSimDays: startDays,
        targetSimDays: ev.simDays,
        totalDeltaDays: deltaDays,
        warpPresetId: fastForwardWarpSpeed,
        startedAtMs: performance.now(),
        durationMs,
        autoFocusBody: fastForwardAutoFocus,
      });
    },
    [activeFastForward, fastForwardAutoFocus, fastForwardWarpSpeed, handleJumpToEvent]
  );

  const handleSnapFastForward = useCallback(() => {
    if (!activeFastForward) return;
    const targetEvent = activeFastForward.event;
    setActiveFastForward(null);
    simDaysRef.current = targetEvent.simDays;
    setDisplayDays(targetEvent.simDays);
    setEventAnchorDays(targetEvent.simDays);
    syncEclipsesForEpoch(activeSystem, targetEvent.simDays);
    if (
      targetEvent.category === 'solar-eclipse' ||
      targetEvent.category === 'lunar-eclipse'
    ) {
      setTimeScaleDaysPerSec((prev) => {
        const dir = prev < 0 ? -1 : 1;
        return Math.abs(prev) > 0.2 ? dir * 0.08 : prev;
      });
    } else if (targetEvent.category === 'solar-transit') {
      setTimeScaleDaysPerSec((prev) => {
        const dir = prev < 0 ? -1 : 1;
        return Math.abs(prev) > 0.5 ? dir * 0.25 : prev;
      });
    }
    setIsPlaying(wasPlayingBeforeWarpRef.current);
  }, [activeFastForward, activeSystem, syncEclipsesForEpoch]);

  const handleCancelFastForward = useCallback(() => {
    if (!activeFastForward) return;
    setActiveFastForward(null);
    setDisplayDays(simDaysRef.current);
    setEventAnchorDays(simDaysRef.current);
    syncEclipsesForEpoch(activeSystem, simDaysRef.current);
    setIsPlaying(wasPlayingBeforeWarpRef.current);
  }, [activeFastForward, activeSystem, syncEclipsesForEpoch]);

  // Cancel fast-forward warp cleanly if system changes or user enters Galaxy / Star Cluster / Voyage view
  useEffect(() => {
    if (!activeFastForward) return;
    if (
      celestialVoyageActive ||
      displaySettings.galaxyView ||
      displaySettings.starClusterView
    ) {
      setActiveFastForward(null);
    }
  }, [
    activeFastForward,
    celestialVoyageActive,
    displaySettings.galaxyView,
    displaySettings.starClusterView,
  ]);

  useEffect(() => {
    setActiveFastForward(null);
    setDopplerSummary(null);
  }, [activeSystem.id]);

  // Smooth quintic ease-in-out time-warp loop driving simDaysRef toward the selected orbital event
  useEffect(() => {
    if (!activeFastForward) return;
    let rafId = 0;
    let lastHudSyncMs = 0;

    const step = (now: number) => {
      const evalRes = evaluateFastForwardProgress(
        now - activeFastForward.startedAtMs,
        activeFastForward.durationMs,
        activeFastForward.startSimDays,
        activeFastForward.targetSimDays
      );
      simDaysRef.current = evalRes.simDays;

      if (evalRes.completed) {
        const targetEvent = activeFastForward.event;
        setDisplayDays(targetEvent.simDays);
        setEventAnchorDays(targetEvent.simDays);
        syncEclipsesForEpoch(activeSystem, targetEvent.simDays);
        if (
          targetEvent.category === 'solar-eclipse' ||
          targetEvent.category === 'lunar-eclipse'
        ) {
          setTimeScaleDaysPerSec((prev) => {
            const dir = prev < 0 ? -1 : 1;
            return Math.abs(prev) > 0.2 ? dir * 0.08 : prev;
          });
        } else if (targetEvent.category === 'solar-transit') {
          setTimeScaleDaysPerSec((prev) => {
            const dir = prev < 0 ? -1 : 1;
            return Math.abs(prev) > 0.5 ? dir * 0.25 : prev;
          });
        }
        setActiveFastForward(null);
        setIsPlaying(wasPlayingBeforeWarpRef.current);
        return;
      }

      if (now - lastHudSyncMs >= 40) {
        lastHudSyncMs = now;
        setDisplayDays(evalRes.simDays);
        setFastForwardHud({
          progress: evalRes.progress,
          remainingDays: evalRes.remainingDays,
          rate: evalRes.instantaneousRateDaysPerSec,
        });
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeFastForward, activeSystem, syncEclipsesForEpoch]);

  const handleSeekSimDays = useCallback(
    (targetSimDays: number, autoPlay?: boolean) => {
      if (!Number.isFinite(targetSimDays)) return;
      simDaysRef.current = targetSimDays;
      setDisplayDays(targetSimDays);
      setEventAnchorDays(targetSimDays);
      setIsEditingDate(false);
      setResetTrailsSignal((n) => n + 1);
      syncEclipsesForEpoch(activeSystem, targetSimDays);
      if (typeof autoPlay === 'boolean') {
        setIsPlaying(autoPlay);
      }
    },
    [activeSystem, syncEclipsesForEpoch]
  );

  const handleSelectActiveEclipse = useCallback((eclipse: ActiveEclipseTelemetry) => {
    setFocusedBodyId(eclipse.planetId);
    setFocusedMoonId(null);
    setFocusSignal((n) => n + 1);
  }, []);

  const handleJumpToTransitLogEntry = useCallback(
    (entry: TransitLogEntry) => {
      if (entry.systemId !== activeSystem.id) {
        handleSelectSystem(entry.systemId);
      }
      handleJumpToEvent({
        id: entry.id,
        kind: entry.kind,
        category: entry.category,
        label: entry.label,
        title: entry.title,
        detail: entry.detail,
        primaryBodyId: entry.primaryBodyId,
        secondaryBodyId: entry.secondaryBodyId,
        moonId: entry.moonId,
        simDays: entry.simDays,
        impactParam: entry.impactParam,
      });
    },
    [activeSystem.id, handleJumpToEvent, handleSelectSystem]
  );

  const handleClearObservedTransitLog = useCallback(() => {
    setObservedTransitLog((prev) => {
      const remaining = prev.filter((item) => item.systemId !== activeSystem.id);
      observedTransitLogRef.current = remaining;
      saveObservedTransitLog(remaining);
      return remaining;
    });
  }, [activeSystem.id]);

  const handleHalfOrbitJump = useCallback(
    (halfPeriodDays: number) => {
      if (!Number.isFinite(halfPeriodDays) || halfPeriodDays <= 0) return;
      const nextDays = simDaysRef.current + halfPeriodDays;
      simDaysRef.current = nextDays;
      setDisplayDays(nextDays);
      setEventAnchorDays(nextDays);
      setIsEditingDate(false);
      setResetTrailsSignal((n) => n + 1);
      syncEclipsesForEpoch(activeSystem, nextDays);
    },
    [activeSystem, syncEclipsesForEpoch]
  );

  const handleTelemetryUpdate = useCallback(
    (
      simDays: number,
      telemetry: Record<string, LiveBodyTelemetry>,
      detectedEclipses: ActiveEclipseTelemetry[]
    ) => {
      setDisplayDays(simDays);
      setLiveTelemetry(telemetry);
      const now = performance.now();
      let resolvedEclipses: ActiveEclipseTelemetry[];
      if (detectedEclipses.length > 0) {
        eclipseHoldRef.current = {
          eclipses: detectedEclipses,
          expiresAtMs: now + 2400,
        };
        resolvedEclipses = detectedEclipses;
      } else if (
        isPlayingRef.current &&
        eclipseHoldRef.current &&
        now < eclipseHoldRef.current.expiresAtMs
      ) {
        resolvedEclipses = eclipseHoldRef.current.eclipses;
      } else {
        eclipseHoldRef.current = null;
        resolvedEclipses = [];
      }
      commitActiveEclipsesIfChanged(resolvedEclipses);
      processEpochTelemetryEffects(activeSystemRef.current, simDays, resolvedEclipses);
    },
    [commitActiveEclipsesIfChanged, processEpochTelemetryEffects]
  );

  const handleChangeCameraViewMode = useCallback((mode: CameraViewMode) => {
    setCameraViewMode(mode);
    setCameraViewSignal((n) => n + 1);
  }, []);

  const autoTransitionSequence = useMemo(
    () => buildOrbitalTransitionSequence(activeSystem),
    [activeSystem]
  );

  const applyAutoTransitionWaypoint = useCallback((waypoint: OrbitalTransitionWaypoint) => {
    setFocusedMoonId(null);
    setFocusedParallaxStarId(null);
    setDisplaySettings((prev) =>
      prev.galaxyView || prev.starClusterView || prev.parallaxView
        ? { ...prev, galaxyView: false, starClusterView: false, parallaxView: false }
        : prev
    );
    setCameraViewMode(waypoint.cameraMode);
    if (waypoint.bodyId === null) {
      setFocusedBodyId(null);
      setOverviewSignal((n) => n + 1);
      setCameraViewSignal((n) => n + 1);
    } else {
      setFocusedBodyId(waypoint.bodyId);
      setFastTravelSignal((n) => n + 1);
    }
  }, []);

  const handleToggleAutoAnimateTransitions = useCallback(
    (explicitEnabled?: boolean) => {
      const nextEnabled =
        typeof explicitEnabled === 'boolean' ? explicitEnabled : !autoAnimateTransitions;
      if (!nextEnabled) {
        setAutoAnimateTransitions(false);
        setAutoTransitionProgress(0);
        return;
      }
      setCelestialVoyageActive(false);
      setIsPlaying(true);
      const seq = buildOrbitalTransitionSequence(activeSystem);
      if (seq.length === 0) return;
      // If a body is already focused, glide smoothly to the next body in sequence; otherwise start at index 1 (host star / first planet) or 0
      const currentMatchIdx = focusedBodyId
        ? seq.findIndex((wp) => wp.bodyId === focusedBodyId)
        : -1;
      const startIdx =
        currentMatchIdx >= 0
          ? stepOrbitalTransitionIndex(currentMatchIdx, seq.length, 1)
          : seq.length > 2
            ? 2
            : 0;
      setAutoTransitionIndex(startIdx);
      setAutoTransitionProgress(0);
      setAutoAnimateTransitions(true);
      applyAutoTransitionWaypoint(seq[startIdx]);
    },
    [activeSystem, applyAutoTransitionWaypoint, autoAnimateTransitions, focusedBodyId]
  );

  const handleStepAutoTransition = useCallback(
    (delta: 1 | -1) => {
      if (autoTransitionSequence.length === 0) return;
      const nextIdx = stepOrbitalTransitionIndex(
        autoTransitionIndex,
        autoTransitionSequence.length,
        delta
      );
      setAutoTransitionIndex(nextIdx);
      setAutoTransitionProgress(0);
      applyAutoTransitionWaypoint(autoTransitionSequence[nextIdx]);
    },
    [applyAutoTransitionWaypoint, autoTransitionIndex, autoTransitionSequence]
  );

  // Stop auto orbital transitions if user switches into Celestial Voyage, Galaxy View, or Star Cluster View
  useEffect(() => {
    if (
      autoAnimateTransitions &&
      (celestialVoyageActive || displaySettings.galaxyView || displaySettings.starClusterView)
    ) {
      setAutoAnimateTransitions(false);
      setAutoTransitionProgress(0);
    }
  }, [
    autoAnimateTransitions,
    celestialVoyageActive,
    displaySettings.galaxyView,
    displaySettings.starClusterView,
  ]);

  // Reset waypoint index cleanly if the user switches star systems while Auto Orbit is running
  useEffect(() => {
    if (!autoAnimateTransitions) return;
    const seq = buildOrbitalTransitionSequence(activeSystem);
    if (seq.length === 0) return;
    setAutoTransitionIndex(0);
    setAutoTransitionProgress(0);
    applyAutoTransitionWaypoint(seq[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSystem.id]);

  // Auto-advance orbital transition timer with smooth progress feedback
  useEffect(() => {
    if (
      !autoAnimateTransitions ||
      autoTransitionSequence.length === 0 ||
      exportModalOpen ||
      transitLogOpen ||
      glossaryOpen ||
      comparisonOpen ||
      notesOpen ||
      shareQrOpen ||
      xrGuideOpen
    ) {
      return;
    }
    const safeIdx = Math.min(autoTransitionIndex, autoTransitionSequence.length - 1);
    const currentWp = autoTransitionSequence[safeIdx];
    const dwellMs = computeWaypointDwellMs(autoTransitionDwellSec, currentWp);
    const startedAt = performance.now();

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const ratio = Math.min(1, elapsed / dwellMs);
      setAutoTransitionProgress(ratio);
      if (elapsed >= dwellMs) {
        window.clearInterval(intervalId);
        const nextIdx = stepOrbitalTransitionIndex(
          safeIdx,
          autoTransitionSequence.length,
          1
        );
        setAutoTransitionIndex(nextIdx);
        setAutoTransitionProgress(0);
        applyAutoTransitionWaypoint(autoTransitionSequence[nextIdx]);
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [
    applyAutoTransitionWaypoint,
    autoAnimateTransitions,
    autoTransitionDwellSec,
    autoTransitionIndex,
    autoTransitionSequence,
    comparisonOpen,
    exportModalOpen,
    glossaryOpen,
    notesOpen,
    shareQrOpen,
    transitLogOpen,
    xrGuideOpen,
  ]);

  const handleExportScreenshot = useCallback(() => {
    const capture = screenshotCaptureRef.current;
    if (!capture) return;
    const epochPart = formattedEpoch || 'snapshot';
    const scopeSlug = displaySettings.galaxyView
      ? galaxyScaleMode === 'cosmic-web'
        ? 'cosmic-web'
        : galaxyScaleMode === 'local-group'
          ? '36-galaxies'
          : 'milky-way'
      : displaySettings.starClusterView
        ? 'star-cluster'
        : activeSystem.id;
    const filename = `celestial-orrery-${scopeSlug}-${epochPart}.png`;
    if (capture(filename)) {
      setScreenshotSaved(true);
      if (screenshotTimerRef.current !== null) {
        window.clearTimeout(screenshotTimerRef.current);
      }
      screenshotTimerRef.current = window.setTimeout(() => {
        setScreenshotSaved(false);
        screenshotTimerRef.current = null;
      }, 1500);
    }
  }, [
    activeSystem.id,
    displaySettings.galaxyView,
    displaySettings.starClusterView,
    formattedEpoch,
    galaxyScaleMode,
  ]);

  const handleQuickExportPdf = useCallback(() => {
    const payload = buildOrbitalSystemExportPayload({
      system: activeSystem,
      simDays: simDaysRef.current,
      isPlaying,
      targetTimeScaleDaysPerSec: timeScaleDaysPerSec,
      effectiveTimeScaleDaysPerSec: effectiveTimeScaleState.speed,
      focusedBodyId,
      focusedMoonId,
      liveTelemetry,
    });
    const epochLabel = payload.simulation.epochUtc
      ? payload.simulation.epochUtc.slice(0, 10)
      : formattedEpoch || 'snapshot';
    const pdfFilename = buildOrbitalPdfFilename(activeSystem.id, epochLabel, null, 'system');
    const snap = snapshotDataUrlRef.current?.() ?? null;
    const sysTransits = observedTransitLog.filter((item) => item.systemId === activeSystem.id);
    triggerOrbitalPdfDownload(payload, pdfFilename, {
      snapshotDataUrl: snap?.dataUrl ?? null,
      snapshotAspectRatio: snap?.aspectRatio,
      transitEntries: sysTransits,
      formatEpochDate: formatSimEpoch,
    });
  }, [
    activeSystem,
    effectiveTimeScaleState.speed,
    focusedBodyId,
    focusedMoonId,
    formattedEpoch,
    isPlaying,
    liveTelemetry,
    observedTransitLog,
    timeScaleDaysPerSec,
  ]);

  const handleExecuteVoiceCommand = useCallback(
    (action: VoiceCommandAction) => {
      switch (action.type) {
        case 'focus-sun':
          handleFocusSun();
          return;
        case 'reset-overview':
          handleResetOverview();
          return;
        case 'select-system':
          setCelestialVoyageActive(false);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: false,
            starClusterView: false,
          }));
          handleSelectSystem(action.systemId);
          return;
        case 'focus-body':
          setCelestialVoyageActive(false);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: false,
            starClusterView: false,
          }));
          if (activeSystemId !== action.systemId) {
            handleFastTravel(action.systemId, action.bodyId);
          } else {
            handleSelectBody(action.bodyId);
          }
          return;
        case 'open-galaxy-view':
          setCelestialVoyageActive(false);
          setGalaxyScaleMode(action.scaleMode);
          if (action.zoomOutAll) {
            setSelectedGalaxyId(null);
            setSelectedLandmarkId(null);
            setSelectedBlackHoleId(null);
            setSelectedCosmicWebId(null);
          }
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: true,
            starClusterView: false,
            parallaxView: false,
            showVoyagerTrajectories: false,
          }));
          setGalaxyFocusSignal((n) => n + 1);
          return;
        case 'focus-galaxy':
          setCelestialVoyageActive(false);
          setGalaxyScaleMode('local-group');
          setSelectedLandmarkId(null);
          setSelectedBlackHoleId(null);
          setSelectedGalaxyId(action.galaxyId);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: true,
            starClusterView: false,
            parallaxView: false,
          }));
          voyageFocusTimerRef.current = window.setTimeout(() => {
            setGalaxyFocusSignal((n) => n + 1);
          }, 120);
          return;
        case 'focus-landmark':
          setCelestialVoyageActive(false);
          setGalaxyScaleMode('milky-way');
          setSelectedBlackHoleId(null);
          setSelectedLandmarkId(action.landmarkId);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: true,
            starClusterView: false,
            parallaxView: false,
          }));
          voyageFocusTimerRef.current = window.setTimeout(() => {
            setGalaxyFocusSignal((n) => n + 1);
          }, 120);
          return;
        case 'focus-black-hole':
          setCelestialVoyageActive(false);
          setGalaxyScaleMode('milky-way');
          setGalaxyLayerOptions((prev) => ({ ...prev, showBlackHoles: true }));
          setSelectedLandmarkId(null);
          setSelectedBlackHoleId(action.blackHoleId);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: true,
            starClusterView: false,
            parallaxView: false,
          }));
          voyageFocusTimerRef.current = window.setTimeout(() => {
            setGalaxyFocusSignal((n) => n + 1);
          }, 120);
          return;
        case 'set-galaxy-rotation':
          setGalaxyLayerOptions((prev) => ({ ...prev, rotateGalaxies: action.rotating }));
          return;
        case 'galaxy-zoom':
          if (displaySettings.galaxyView) {
            handleGalaxyZoomStep(action.direction === 'in' ? 0.65 : 1.5);
          } else if (action.direction === 'out') {
            handleResetOverview();
          }
          return;
        case 'focus-voyager':
          setCelestialVoyageActive(false);
          if (activeSystemId !== 'solar') {
            setActiveSystemId('solar');
            simDaysRef.current = INITIAL_SOLAR_OFFSET_DAYS;
            setDisplayDays(INITIAL_SOLAR_OFFSET_DAYS);
            setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem('solar'));
          }
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: false,
            starClusterView: false,
            showVoyagerTrajectories: true,
            showHeliopause: true,
          }));
          handleFocusVoyager(action.voyagerId);
          return;
        case 'toggle-star-cluster':
          if (typeof action.enabled === 'boolean') {
            setDisplaySettings((prev) => ({
              ...prev,
              starClusterView: action.enabled ?? !prev.starClusterView,
              galaxyView: action.enabled ? false : prev.galaxyView,
            }));
          } else {
            handleToggleStarClusterView();
          }
          return;
        case 'voyage-start':
          if (!celestialVoyageActive) handleToggleCelestialVoyage();
          return;
        case 'voyage-stop':
          setCelestialVoyageActive(false);
          return;
        case 'voyage-next':
          if (celestialVoyageActive) handleNextVoyageStop();
          return;
        case 'voyage-prev':
          if (celestialVoyageActive) handlePrevVoyageStop();
          return;
        case 'voyage-restart':
          if (!celestialVoyageActive) {
            handleToggleCelestialVoyage();
          } else {
            handleRestartVoyageFromEarth();
          }
          return;
        case 'voyage-pause':
          setVoyageAutoPlaying(false);
          return;
        case 'voyage-resume':
          if (!celestialVoyageActive) {
            handleToggleCelestialVoyage();
          } else {
            setVoyageAutoPlaying(true);
          }
          return;
        case 'playback-set':
          setIsPlaying(action.playing);
          return;
        case 'playback-speed':
          setTimeScaleDaysPerSec((prev) => {
            if (action.direction === 'reverse') return -Math.abs(prev || 1);
            if (action.direction === 'forward') return Math.abs(prev || 1);
            const sign = prev < 0 ? -1 : 1;
            const mag = Math.max(0.05, Math.abs(prev || 1));
            const nextMag =
              action.direction === 'faster'
                ? Math.min(730, mag * 2.5)
                : Math.max(0.05, mag / 2.5);
            return sign * nextMag;
          });
          return;
        case 'set-orbit-speed':
          setTimeScaleDaysPerSec((prev) => (prev < 0 ? -action.daysPerSec : action.daysPerSec));
          setIsPlaying(true);
          return;
        case 'reset-epoch':
          handleResetEpoch();
          return;
        case 'toggle-overlay':
          if (typeof action.enabled === 'boolean') {
            handleUpdateDisplaySettings({ [action.key]: action.enabled });
          } else {
            handleToggleDisplaySetting(action.key);
          }
          return;
        case 'open-share-qr':
          setShareQrIncludeOrbitPath(true);
          setShareQrOpen(true);
          return;
        case 'share-orbit-path':
          setShareQrIncludeOrbitPath(true);
          setShareQrOpen(true);
          return;
        case 'soundscape-toggle':
          setSoundscapeSettings((prev) => {
            if (action.layer) {
              const nextLayerVal =
                typeof action.enabled === 'boolean' ? action.enabled : !prev[action.layer];
              return {
                ...prev,
                enabled: nextLayerVal ? true : prev.enabled,
                [action.layer]: nextLayerVal,
              };
            }
            return {
              ...prev,
              enabled: typeof action.enabled === 'boolean' ? action.enabled : !prev.enabled,
            };
          });
          return;
        case 'transit-alerts-toggle':
          setTransitAlertSettings((prev) => ({
            ...prev,
            enabled: typeof action.enabled === 'boolean' ? action.enabled : !prev.enabled,
          }));
          return;
        case 'trail-fade-preset': {
          const preset = ORBIT_TRAIL_FADE_PRESETS.find((p) => p.id === action.preset);
          if (preset) {
            handleUpdateDisplaySettings({
              showTrails: true,
              fadeOrbit: preset.fadeOrbit,
              trailFadeStrength: preset.fadeStrength,
              trailLengthFraction: preset.lengthFraction,
            });
          }
          return;
        }
        case 'open-custom-orbits': {
          setCelestialVoyageActive(false);
          setDisplaySettings((prev) => ({
            ...prev,
            galaxyView: false,
            starClusterView: false,
            parallaxView: false,
          }));
          if (action.bodyType) {
            setCustomBodyInitialType(action.bodyType);
          }
          if (action.presetId) {
            const preset = getPresetsForSystem(activeSystem).find(
              (p) => p.id === action.presetId
            );
            if (preset) {
              const created = createCustomBodyFromDraft(activeSystem.id, {
                ...preset.draft,
                epochSimDays: simDaysRef.current,
              });
              setCustomSmallBodies((prev) => [...prev, created]);
              handleSelectAndFocusCustomBody(created.id);
            }
          }
          setCustomBodiesOpen(true);
          return;
        }
        case 'open-transit-log':
          setTransitLogOpen(true);
          return;
        case 'toggle-galaxy-position-mode':
          if (!displaySettings.galaxyView) {
            setDisplaySettings((prev) => ({
              ...prev,
              galaxyView: true,
              starClusterView: false,
              parallaxView: false,
              showVoyagerTrajectories: false,
            }));
          }
          handleToggleGalaxyPositionMode(action.enabled);
          return;
        case 'center-galaxy-position':
          setGalaxyScreenPos({ x: 0, y: 0 });
          setGalaxyPositionMode(false);
          return;
        case 'open-glossary':
          handleOpenGlossaryTerm();
          return;
        case 'open-xr-guide':
          setXrGuideOpen(true);
          return;
        case 'export-screenshot':
          handleExportScreenshot();
          return;
        case 'export-pdf':
          handleQuickExportPdf();
          return;
        case 'toggle-auto-transitions':
          handleToggleAutoAnimateTransitions(action.enabled);
          return;
        case 'fast-forward-event': {
          setFastForwardCategory(action.category);
          const nextEv = findNextEventForFastForward(
            visibleUpcomingEvents,
            simDaysRef.current,
            action.category,
            focusedBodyId
          );
          if (nextEv) {
            handleStartFastForward(nextEv);
          } else {
            setFastForwardOpen(true);
          }
          return;
        }
        case 'cancel-fast-forward':
          handleCancelFastForward();
          return;
        case 'set-zen-mode':
          setZenMode(action.enabled);
          return;
      }
    },
    [
      activeSystemId,
      celestialVoyageActive,
      displaySettings.galaxyView,
      focusedBodyId,
      handleCancelFastForward,
      handleExportScreenshot,
      handleFastTravel,
      handleFocusSun,
      handleFocusVoyager,
      handleGalaxyZoomStep,
      handleNextVoyageStop,
      handleOpenGlossaryTerm,
      handlePrevVoyageStop,
      handleQuickExportPdf,
      handleResetEpoch,
      handleResetOverview,
      handleRestartVoyageFromEarth,
      handleSelectBody,
      handleSelectSystem,
      handleStartFastForward,
      handleToggleAutoAnimateTransitions,
      handleToggleCelestialVoyage,
      handleToggleDisplaySetting,
      handleToggleGalaxyPositionMode,
      handleToggleStarClusterView,
      handleUpdateDisplaySettings,
      visibleUpcomingEvents,
    ]
  );

  useEffect(() => {
    return () => {
      if (screenshotTimerRef.current !== null) {
        window.clearTimeout(screenshotTimerRef.current);
      }
    };
  }, []);

  const handleToggleVrMode = useCallback(() => {
    const toggle = toggleVrSessionRef.current;
    if (!toggle) return;
    void toggle();
  }, []);

  const handleToggleArMode = useCallback(() => {
    const toggle = toggleArSessionRef.current;
    if (!toggle) return;
    void toggle();
  }, []);

  const handleLaunchUsdzAr = useCallback(async () => {
    if (usdzExporting) return;
    setUsdzExporting(true);
    try {
      const preset = getArScalePreset(displaySettings.arScalePreset);
      const isGalaxy = displaySettings.galaxyView;
      const blob = isGalaxy
        ? await exportGalaxyMapToUsdzBlob(
            galaxyScaleMode,
            allGalaxyNodes,
            preset.diameterMeters
          )
        : await exportSystemToUsdzBlob(
            activeSystem,
            simDaysRef.current,
            preset.diameterMeters
          );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.rel = 'ar';
      anchor.href = formatVisionOsQuickLookUrl(url, true);
      anchor.download = isGalaxy
        ? galaxyScaleMode === 'milky-way'
          ? 'milky-way-spatial-map.usdz'
          : galaxyScaleMode === 'cosmic-web'
            ? 'laniakea-cosmic-web-spatial-map.usdz'
            : 'local-group-36-galaxies-spatial-map.usdz'
        : `${activeSystem.id}-spatial-orrery.usdz`;
      // Apple visionOS / iOS Safari requires an <img> child inside <a rel="ar"> to launch native AR Quick Look
      const previewImg = document.createElement('img');
      previewImg.alt = isGalaxy
        ? galaxyScaleMode === 'milky-way'
          ? 'Milky Way Spatial AR Quick Look'
          : galaxyScaleMode === 'cosmic-web'
            ? 'Laniakea Cosmic Web Spatial AR Quick Look'
            : '36-Galaxy Cosmic Map Spatial AR Quick Look'
        : `${activeSystem.name} Spatial AR Quick Look`;
      previewImg.src =
        'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      previewImg.style.width = '1px';
      previewImg.style.height = '1px';
      anchor.appendChild(previewImg);
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setWebXrStatus((prev) => ({
        ...prev,
        errorMessage:
          err instanceof Error
            ? `Unable to export Apple visionOS USDZ: ${err.message}`
            : 'Unable to package Spatial AR (.usdz) scene.',
      }));
    } finally {
      setUsdzExporting(false);
    }
  }, [
    activeSystem,
    allGalaxyNodes,
    displaySettings.arScalePreset,
    displaySettings.galaxyView,
    galaxyScaleMode,
    usdzExporting,
  ]);

  const handleDismissVrNotice = useCallback(() => {
    setWebXrStatus((prev) =>
      prev.errorMessage || prev.noticeMessage
        ? { ...prev, errorMessage: null, noticeMessage: null }
        : prev
    );
  }, []);

  const handleXrMenuAction = useCallback(
    (
      action:
        | 'prev-system'
        | 'next-system'
        | 'slower'
        | 'toggle-play'
        | 'faster'
        | 'toggle-labels'
    ) => {
      if (action === 'prev-system' || action === 'next-system') {
        const idx = allStarSystems.findIndex((s) => s.id === activeSystemId);
        const safeIdx = idx >= 0 ? idx : 0;
        const delta = action === 'next-system' ? 1 : -1;
        const nextIdx = (safeIdx + delta + allStarSystems.length) % allStarSystems.length;
        const target = allStarSystems[nextIdx];
        if (target) {
          handleSelectSystem(target.id, { instant: true });
        }
        return;
      }
      if (action === 'toggle-play') {
        setIsPlaying((prev) => !prev);
        return;
      }
      if (action === 'slower') {
        setTimeScaleDaysPerSec((prev) => {
          const sign = prev < 0 ? -1 : 1;
          const nextMag = Math.max(0.05, Math.abs(prev) * 0.5);
          return Number((sign * nextMag).toFixed(3));
        });
        return;
      }
      if (action === 'faster') {
        setTimeScaleDaysPerSec((prev) => {
          const sign = prev < 0 ? -1 : 1;
          const nextMag = Math.min(365, Math.abs(prev) * 2.0);
          return Number((sign * nextMag).toFixed(3));
        });
        return;
      }
      if (action === 'toggle-labels') {
        setDisplaySettings((prev) => ({
          ...prev,
          showLabels: !prev.showLabels,
        }));
      }
    },
    [activeSystemId, allStarSystems, handleSelectSystem]
  );

  const handleInspectFromModal = useCallback(
    (systemId: string, bodyId?: string) => {
      if (systemId !== activeSystemId) {
        const startDays = systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
        const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
        setActiveSystemId(systemId);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(systemId, targetSys));
        simDaysRef.current = startDays;
        setDisplayDays(startDays);
        setEventAnchorDays(startDays);
        syncEclipsesForEpoch(targetSys, startDays);
      }
      setFocusedBodyId(bodyId ?? null);
      setFocusedMoonId(null);
      setFocusedParallaxStarId(null);
      if (bodyId) {
        setFocusSignal((n) => n + 1);
      } else {
        setOverviewSignal((n) => n + 1);
      }
      setComparisonOpen(false);
      setHzChartOpen(false);
      setNotesOpen(false);
      setLightCurveOpen(false);
    },
    [activeSystemId, allStarSystems, syncEclipsesForEpoch]
  );

  const handleCloseHzChart = useCallback(() => {
    setHzChartOpen(false);
  }, []);

  const handleInspectPlanetFromHzChart = useCallback(
    (sysId: string, bodyId: string) => {
      setHzChartOpen(false);
      handleInspectFromModal(sysId, bodyId);
    },
    [handleInspectFromModal]
  );

  const handleInspectFromScaleOverlay = useCallback(
    (systemId: string, bodyId: string) => {
      if (systemId !== activeSystemId) {
        const startDays = systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
        const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
        setActiveSystemId(systemId);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(systemId, targetSys));
        simDaysRef.current = startDays;
        setDisplayDays(startDays);
        setEventAnchorDays(startDays);
        syncEclipsesForEpoch(targetSys, startDays);
      }
      setFocusedBodyId(bodyId);
      setFocusedMoonId(null);
      setFocusSignal((n) => n + 1);
    },
    [activeSystemId, allStarSystems, syncEclipsesForEpoch]
  );

  const handleInspectMoonFromModal = useCallback(
    (systemId: string, bodyId: string, moonId: string) => {
      if (systemId !== activeSystemId) {
        const startDays = systemId === 'solar' ? INITIAL_SOLAR_OFFSET_DAYS : 0;
        const targetSys = allStarSystems.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
        setActiveSystemId(systemId);
        setTimeScaleDaysPerSec(getDefaultTimeScaleForSystem(systemId, targetSys));
        simDaysRef.current = startDays;
        setDisplayDays(startDays);
        setEventAnchorDays(startDays);
        syncEclipsesForEpoch(targetSys, startDays);
      }
      setFocusedBodyId(bodyId);
      setFocusedMoonId(moonId);
      setFocusedParallaxStarId(null);
      setFocusSignal((n) => n + 1);
      setComparisonOpen(false);
      setHzChartOpen(false);
      setNotesOpen(false);
      setLightCurveOpen(false);
    },
    [activeSystemId, allStarSystems, syncEclipsesForEpoch]
  );

  const pushRecentFocus = useCallback(
    (systemId: string, bodyId: string | null) => {
      const entry = createRecentSearchEntry(allStarSystems, systemId, bodyId);
      if (!entry) return;
      setRecentSearches((prev) => {
        const next = recordRecentSearch(prev, entry);
        saveRecentSearches(next);
        return next;
      });
    },
    [allStarSystems]
  );

  useEffect(() => {
    if (!hasTrackedInitialFocusRef.current) {
      hasTrackedInitialFocusRef.current = true;
      return;
    }
    pushRecentFocus(activeSystemId, focusedBodyId);
  }, [activeSystemId, focusedBodyId, pushRecentFocus]);

  const handleSelectRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      if (entry.kind === 'planet' && entry.bodyId) {
        handleInspectFromModal(entry.systemId, entry.bodyId);
        pushRecentFocus(entry.systemId, entry.bodyId);
      } else {
        if (entry.systemId === activeSystemId) {
          handleResetOverview();
        } else {
          handleSelectSystem(entry.systemId);
        }
        pushRecentFocus(entry.systemId, null);
      }
    },
    [
      activeSystemId,
      handleInspectFromModal,
      handleResetOverview,
      handleSelectSystem,
      pushRecentFocus,
    ]
  );

  const handleRemoveRecentSearch = useCallback((entryId: string) => {
    setRecentSearches((prev) => {
      const next = removeRecentSearch(prev, entryId);
      saveRecentSearches(next);
      return next;
    });
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveRecentSearches([]);
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const viewOrder: CameraViewMode[] = ['system-follow', 'top-down', 'isometric'];
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        if (exportModalOpen) {
          setExportModalOpen(false);
        } else if (surfaceViewerOpen) {
          setSurfaceViewerOpen(false);
        } else if (hzChartOpen) {
          setHzChartOpen(false);
        } else if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (lightCurveOpen) {
          setLightCurveOpen(false);
        } else if (notesOpen) {
          setNotesOpen(false);
        } else if (transitLogOpen) {
          setTransitLogOpen(false);
        } else if (comparisonOpen) {
          setComparisonOpen(false);
        } else if (scaleComparisonOpen) {
          setScaleComparisonOpen(false);
        } else if (lagrangePotentialOpen) {
          setLagrangePotentialOpen(false);
        } else if (focusedParallaxStarId) {
          setFocusedParallaxStarId(null);
        } else {
          handleResetOverview();
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setExportModalOpen(false);
        setSurfaceViewerOpen(false);
        setComparisonOpen(false);
        setHzChartOpen(false);
        setNotesOpen(false);
        setLightCurveOpen(false);
        setShortcutsOpen((o) => !o);
        return;
      }

      if ((e.key === 'c' || e.key === 'C') && !e.shiftKey) {
        setExportModalOpen(false);
        setSurfaceViewerOpen(false);
        setShortcutsOpen(false);
        setHzChartOpen(false);
        setNotesOpen(false);
        setLightCurveOpen(false);
        setComparisonOpen((o) => !o);
        return;
      }

      if ((e.key === 'n' || e.key === 'N') && !e.shiftKey) {
        setExportModalOpen(false);
        setSurfaceViewerOpen(false);
        setShortcutsOpen(false);
        setHzChartOpen(false);
        setComparisonOpen(false);
        setLightCurveOpen(false);
        setNotesOpen((o) => !o);
        return;
      }

      if (e.key === 'F' && e.shiftKey) {
        e.preventDefault();
        setExportModalOpen(false);
        setSurfaceViewerOpen(false);
        setShortcutsOpen(false);
        setComparisonOpen(false);
        setNotesOpen(false);
        setLightCurveOpen((o) => !o);
        return;
      }

      if (e.key === 'I' && e.shiftKey) {
        e.preventDefault();
        setExportModalOpen(false);
        setShortcutsOpen(false);
        setComparisonOpen(false);
        setNotesOpen(false);
        setLightCurveOpen(false);
        setSurfaceViewerOpen((o) => !o);
        return;
      }

      if (e.key === 'S' && e.shiftKey) {
        e.preventDefault();
        setSurfaceViewerOpen(false);
        setShortcutsOpen(false);
        setComparisonOpen(false);
        setNotesOpen(false);
        setLightCurveOpen(false);
        setExportModalOpen((o) => !o);
        return;
      }

      if (e.key === 'H' && e.shiftKey) {
        e.preventDefault();
        setExportModalOpen(false);
        setSurfaceViewerOpen(false);
        setShortcutsOpen(false);
        setComparisonOpen(false);
        setNotesOpen(false);
        setLightCurveOpen(false);
        setHzChartOpen((o) => !o);
        return;
      }

      if (e.key === 'M' && e.shiftKey) {
        e.preventDefault();
        setOrbitSnap((v) => !v);
        return;
      }

      if (
        comparisonOpen ||
        transitLogOpen ||
        shortcutsOpen ||
        notesOpen ||
        glossaryOpen ||
        lightCurveOpen ||
        surfaceViewerOpen ||
        hzChartOpen ||
        exportModalOpen
      )
        return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'H' && e.shiftKey) {
        handleToggleDisplaySetting('showHaloOrbits');
      } else if (e.key === 'h' || e.key === 'H') {
        setZenMode((z) => !z);
      } else if (e.key === 'R' && e.shiftKey) {
        handleToggleDisplaySetting('showResonanceChains');
      } else if ((e.key === 'r' || e.key === 'R') && !e.shiftKey) {
        setTimeScaleDaysPerSec((s) => -s);
      } else if (e.key === '[') {
        setTimeScaleDaysPerSec((s) => {
          const sign = s < 0 ? -1 : 1;
          return sign * Math.max(0.05, Math.abs(s) * 0.5);
        });
      } else if (e.key === ']') {
        setTimeScaleDaysPerSec((s) => {
          const sign = s < 0 ? -1 : 1;
          return sign * Math.min(730, Math.abs(s) * 2);
        });
      } else if (e.key === '0') {
        handleResetEpoch();
      } else if (e.key >= '1' && e.key <= '9') {
        const target = allStarSystems[Number(e.key) - 1];
        if (target) handleSelectSystem(target.id);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const bodies = [activeSystem.star, ...activeSystem.planets];
        if (bodies.length === 0) return;
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const curIdx = focusedBodyId ? bodies.findIndex((b) => b.id === focusedBodyId) : -1;
        const nextIdx =
          curIdx === -1
            ? dir > 0
              ? 1 % bodies.length
              : bodies.length - 1
            : (curIdx + dir + bodies.length) % bodies.length;
        setFocusedBodyId(bodies[nextIdx].id);
        setFocusedMoonId(null);
        setFocusedParallaxStarId(null);
        setFocusSignal((n) => n + 1);
      } else if (e.key === 'V' && e.shiftKey) {
        setDisplaySettings((prev) => ({
          ...prev,
          vrEnvironment: getNextVrEnvironmentPreset(prev.vrEnvironment).id,
        }));
      } else if ((e.key === 'v' || e.key === 'V') && !e.shiftKey) {
        const nextMode = viewOrder[(viewOrder.indexOf(cameraViewMode) + 1) % viewOrder.length];
        handleChangeCameraViewMode(nextMode);
      } else if (e.key === 'O' && e.shiftKey) {
        handleToggleDisplaySetting('fadeOrbit');
      } else if ((e.key === 'o' || e.key === 'O') && !e.shiftKey) {
        handleToggleDisplaySetting('showOrbits');
      } else if (e.key === 'T' && e.shiftKey) {
        handleToggleDisplaySetting('showTidalForces');
      } else if ((e.key === 't' || e.key === 'T') && !e.shiftKey) {
        handleToggleDisplaySetting('showTrails');
      } else if (e.key === 'L' && e.shiftKey) {
        setDisplaySettings((prev) => ({
          ...prev,
          lightingEnvironment: getNextLightingEnvironmentPreset(prev.lightingEnvironment),
        }));
      } else if ((e.key === 'l' || e.key === 'L') && !e.shiftKey) {
        handleToggleDisplaySetting('showLabels');
      } else if (e.key === 'Z' && e.shiftKey) {
        handleToggleDisplaySetting('showBiosignatures');
      } else if ((e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        handleToggleDisplaySetting('showHabitableZone');
      } else if (e.key === 'D' && e.shiftKey) {
        handleToggleDisplaySetting('depthFadeTrails');
      } else if ((e.key === 'd' || e.key === 'D') && !e.shiftKey) {
        handleToggleDisplaySetting('showOrreryDial');
      } else if (e.key === 'E' && e.shiftKey) {
        handleToggleDisplaySetting('showCircularOrbits');
      } else if ((e.key === 'e' || e.key === 'E') && !e.shiftKey) {
        handleToggleDisplaySetting('showEclipticGrid');
      } else if ((e.key === 'f' || e.key === 'F') && !e.shiftKey) {
        handleToggleDisplaySetting('showGravityWell');
      } else if (e.key === 'B' && e.shiftKey) {
        handleToggleDisplaySetting('showBloomLensFlares');
      } else if ((e.key === 'b' || e.key === 'B') && !e.shiftKey) {
        handleToggleDisplaySetting('showHeliopause');
      } else if (e.key === 'K' && e.shiftKey) {
        handleToggleDisplaySetting('showLagrangeSparklines');
      } else if ((e.key === 'k' || e.key === 'K') && !e.shiftKey) {
        handleToggleDisplaySetting('showHillSphere');
      } else if (e.key === ',') {
        handleToggleDisplaySetting('showStabilityHeatmap');
      } else if (e.key === 'G' && e.shiftKey) {
        handleToggleDisplaySetting('showSunEarthLagrange');
      } else if ((e.key === 'g' || e.key === 'G') && !e.shiftKey) {
        handleToggleDisplaySetting('showLagrangePoints');
      } else if (e.key === 'J' && e.shiftKey) {
        handleToggleDisplaySetting('showLagrangePath');
      } else if ((e.key === 'j' || e.key === 'J') && !e.shiftKey) {
        handleToggleDisplaySetting('showLagrangeContours');
      } else if (e.key === 'N' && e.shiftKey) {
        handleToggleDisplaySetting('showPerturbationAnalysis');
      } else if (e.key === 'P' && e.shiftKey) {
        handleToggleDisplaySetting('showPeriodHistogram');
      } else if ((e.key === 'p' || e.key === 'P') && !e.shiftKey) {
        handleToggleDisplaySetting('parallaxView');
      } else if (e.key === 'W' && e.shiftKey) {
        handleToggleDisplaySetting('showAllVelocityVectors');
      } else if ((e.key === 'w' || e.key === 'W') && !e.shiftKey) {
        handleToggleDisplaySetting('showVelocityVectors');
      } else if (e.key === 'y' || e.key === 'Y') {
        handleToggleDisplaySetting('dynamicLighting');
      } else if (e.key === 'M' && e.shiftKey) {
        setDisplaySettings((prev) => {
          const nextSource =
            prev.surfaceMaterialSource === 'procedural' ? 'albedo-map' : 'procedural';
          return {
            ...prev,
            surfaceMaterialSource: nextSource,
            ...(nextSource === 'albedo-map' ? { surfaceColorMode: 'true-color' } : {}),
          };
        });
      } else if ((e.key === 'm' || e.key === 'M') && !e.shiftKey) {
        setDisplaySettings((prev) => ({
          ...prev,
          surfaceColorMode:
            prev.surfaceColorMode === 'true-color' ? 'false-albedo' : 'true-color',
        }));
      } else if (e.key === 'A' && e.shiftKey) {
        handleToggleDisplaySetting('showCelestialSphere');
      } else if ((e.key === 'a' || e.key === 'A') && !e.shiftKey) {
        handleToggleDisplaySetting('ambientLightEnabled');
      } else if ((e.key === 'i' || e.key === 'I') && !e.shiftKey) {
        handleToggleDisplaySetting('showRings');
      } else if (e.key === 'U' && e.shiftKey) {
        e.preventDefault();
        setScaleComparisonOpen(false);
        setLagrangePotentialOpen((o) => !o);
      } else if (e.key === 'u' || e.key === 'U') {
        handleToggleDisplaySetting('showConstellations');
      } else if (e.key === 'C' && e.shiftKey) {
        handleToggleDisplaySetting('showCollisionProximity');
      } else if (e.key === 'X' && e.shiftKey) {
        handleToggleDisplaySetting('showResonanceMap');
      } else if (e.key === 'x' || e.key === 'X') {
        handleToggleDisplaySetting('showResonances');
      } else if (e.key === 'Q' && e.shiftKey) {
        handleToggleDisplaySetting('showPlanetInterior');
      } else if ((e.key === 'q' || e.key === 'Q') && !e.shiftKey) {
        handleToggleDisplaySetting('showSpectralClasses');
      } else if (e.key === ';') {
        handleToggleDisplaySetting('showRotation');
      } else if (e.key === '/') {
        e.preventDefault();
        handleToggleDiscoveryMode();
      } else if (e.key === '|') {
        e.preventDefault();
        handleToggleGalaxyView();
      } else if (e.key === '\\') {
        e.preventDefault();
        handleToggleStarClusterView();
      } else if (e.key === '=') {
        e.preventDefault();
        setLagrangePotentialOpen(false);
        setScaleComparisonOpen((o) => !o);
      } else if (e.key === '.') {
        handleToggleDisplaySetting('lightTravelDelay');
      } else if ((e.key === 's' || e.key === 'S') && !e.shiftKey) {
        handleExportScreenshot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSystem,
    cameraViewMode,
    comparisonOpen,
    exportModalOpen,
    focusedBodyId,
    focusedParallaxStarId,
    handleChangeCameraViewMode,
    handleExportScreenshot,
    handleResetEpoch,
    handleResetOverview,
    handleSelectSystem,
    handleToggleDiscoveryMode,
    handleToggleDisplaySetting,
    handleToggleGalaxyView,
    handleToggleStarClusterView,
    lagrangePotentialOpen,
    lightCurveOpen,
    notesOpen,
    glossaryOpen,
    scaleComparisonOpen,
    shortcutsOpen,
    surfaceViewerOpen,
    transitLogOpen,
    hzChartOpen,
    allStarSystems,
  ]);

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#05070d] text-slate-100">
      {/* Full-Bleed Interactive 3D Three.js Orrery */}
      <OrreryViewport
        system={activeSystem}
        allStarSystems={allStarSystems}
        focusedBodyId={focusedBodyId}
        focusedMoonId={focusedMoonId}
        focusedParallaxStarId={focusedParallaxStarId}
        onSelectBody={handleSelectBody}
        onSelectMoon={handleSelectMoon}
        onSelectParallaxStar={handleSelectParallaxStar}
        onSelectHygStar={setSelectedHygStar}
        isPlaying={isPlaying}
        timeScaleDaysPerSec={timeScaleDaysPerSec}
        simDaysRef={simDaysRef}
        displaySettings={displaySettings}
        zenMode={zenMode}
        discoveryMode={discoveryMode}
        discoveryMatchIds={activeDiscoveryMatchIds}
        discoveryEsiMap={activeDiscoveryEsiMap}
        starClusterNodes={starClusterNodes}
        starClusterVisibleIds={visibleClusterStarIds}
        selectedClusterStarId={selectedClusterStarId}
        starClusterOptions={clusterLayerOptions}
        aimClusterStarSignal={aimClusterStarSignal}
        onSelectClusterStar={setSelectedClusterStarId}
        onJumpToSystem={(sysId) => handleFastTravel(sysId, null)}
        galaxyScaleMode={galaxyScaleMode}
        galaxyNodes={allGalaxyNodes}
        galaxyVisibleIds={visibleGalaxyIds}
        selectedGalaxyId={selectedGalaxyId}
        enteredGalaxyId={enteredGalaxyId}
        selectedInteriorObjectId={selectedInteriorObjectId}
        interiorObjectDeepMode={interiorObjectDeepMode}
        selectedLandmarkId={selectedLandmarkId}
        selectedMilkyWayStructureId={selectedMilkyWayStructureId}
        selectedBlackHoleId={selectedBlackHoleId}
        cosmicWebNodes={allCosmicWebNodes}
        cosmicWebVisibleIds={visibleCosmicWebIds}
        selectedCosmicWebId={selectedCosmicWebId}
        galaxyLayerOptions={galaxyLayerOptions}
        galaxyFocusSignal={galaxyFocusSignal}
        galaxyZoomCommand={galaxyZoomCommand}
        galaxyScreenPos={galaxyScreenPos}
        galaxyPositionMode={galaxyPositionMode}
        onChangeGalaxyScreenPos={handleChangeGalaxyScreenPos}
        onToggleGalaxyPositionMode={handleToggleGalaxyPositionMode}
        onGalaxyCameraDistanceChange={setGalaxyCameraDistance}
        onSelectGalaxy={handleSelectGalaxy}
        onEnterGalaxy={handleEnterGalaxy}
        onSelectInteriorObject={handleSelectInteriorObject}
        onSelectLandmark={handleSelectLandmark}
        onSelectMilkyWayStructure={handleSelectMilkyWayStructure}
        onSelectBlackHole={handleSelectBlackHole}
        onSelectCosmicWeb={handleSelectCosmicWeb}
        onChangeGalaxyScaleMode={handleChangeGalaxyScaleMode}
        onReturnToSolarSystem={handleReturnToSolarSystem}
        selectedBeltAsteroidId={selectedBeltAsteroid?.instanceId ?? null}
        beltAsteroidCloseUp={beltAsteroidCloseUp}
        beltAsteroidFocusSignal={beltAsteroidFocusSignal}
        onSelectBeltAsteroid={handleSelectBeltAsteroid}
        selectedVoyagerId={selectedVoyagerId}
        voyagerFocusSignal={voyagerFocusSignal}
        onSelectVoyager={setSelectedVoyagerId}
        selectedNasaSpacecraftId={selectedNasaSpacecraftId}
        nasaSpacecraftFocusSignal={nasaSpacecraftFocusSignal}
        onSelectNasaSpacecraft={handleSelectNasaSpacecraft}
        customSmallBodies={customSmallBodies}
        customBodyDraftPreview={customBodiesOpen ? customBodyDraftPreview : null}
        selectedCustomBodyId={selectedCustomBodyId}
        customBodyFocusSignal={customBodyFocusSignal}
        onSelectCustomBody={handleSelectAndFocusCustomBody}
        cameraViewMode={cameraViewMode}
        orbitSnap={orbitSnap}
        cameraViewSignal={cameraViewSignal}
        overviewSignal={overviewSignal}
        focusSignal={focusSignal}
        onEclipseDilationChange={setEclipseDilatedSpeed}
        fastTravelSignal={fastTravelSignal}
        interstellarTravelRequest={interstellarTravelRequest}
        onCommitInterstellarSystem={handleCommitInterstellarSystem}
        resetTrailsSignal={resetTrailsSignal}
        captureScreenshotRef={screenshotCaptureRef}
        captureSnapshotDataUrlRef={snapshotDataUrlRef}
        toggleVrSessionRef={toggleVrSessionRef}
        toggleArSessionRef={toggleArSessionRef}
        onTelemetryUpdate={handleTelemetryUpdate}
        onParallaxUpdate={setParallaxTelemetry}
        onDopplerUpdate={setDopplerSummary}
        onWebXrStatusChange={setWebXrStatus}
        onFastTravelComplete={handleFastTravelComplete}
        highlightedInteriorLayerId={effectiveHighlightedInteriorLayerId}
        interiorJourneyDepthFrac={interiorJourneyDepthFrac}
        onLagrangeThresholdEntries={handleLagrangeThresholdEntries}
        onOpenLagrangePotentialSurface={(pointId) => {
          setLagrangePotentialPointId(pointId);
          setScaleComparisonOpen(false);
          setLagrangePotentialOpen(true);
        }}
        onSetSurfaceMaterialSource={(source) =>
          setDisplaySettings((prev) => ({
            ...prev,
            surfaceMaterialSource: source,
            ...(source === 'albedo-map' ? { surfaceColorMode: 'true-color' } : {}),
          }))
        }
        onSetBodyMaterialOverride={(bodyId, source) =>
          setDisplaySettings((prev) => {
            const nextOverrides = { ...prev.bodyMaterialOverrides };
            if (source === null) {
              delete nextOverrides[bodyId];
            } else {
              nextOverrides[bodyId] = source;
            }
            return {
              ...prev,
              bodyMaterialOverrides: nextOverrides,
              ...(source === 'albedo-map' ? { surfaceColorMode: 'true-color' } : {}),
            };
          })
        }
        onClearBodyMaterialOverrides={() =>
          setDisplaySettings((prev) => ({
            ...prev,
            bodyMaterialOverrides: {},
          }))
        }
        onEffectiveTimeScaleChange={handleEffectiveTimeScaleChange}
        resonanceChainFilterMode={resonanceChainFilterMode}
        selectedResonanceChainLinkId={selectedResonanceChainLinkId}
        hoveredResonanceChainLinkId={hoveredResonanceChainLinkId}
        onSelectResonanceChainLink={setSelectedResonanceChainLinkId}
        onHoverResonanceChainLink={setHoveredResonanceChainLinkId}
        onXrMenuAction={handleXrMenuAction}
      />

      {/* WebXR AR DOM Overlay HUD (active during immersive-ar passthrough) */}
      <div
        id="webxr-ar-dom-overlay"
        className={
          webXrStatus.isPresenting && webXrStatus.activeMode === 'ar'
            ? 'fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-4 pointer-events-none'
            : 'hidden'
        }
      >
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-cyan-500/45 bg-[#0a0f1c]/92 px-3.5 py-2 shadow-2xl">
          <span className="text-xs font-medium text-cyan-200 whitespace-nowrap">
            AR ·{' '}
            {displaySettings.galaxyView
              ? galaxyScaleMode === 'milky-way'
                ? 'Milky Way (105.7 kly)'
                : galaxyScaleMode === 'cosmic-web'
                  ? 'Laniakea & Cosmic Web'
                  : `All ${allGalaxyNodes.length} Galaxies (140 Mly)`
              : focusedBodyId
                ? activeSystem.planets.find((p) => p.id === focusedBodyId)?.name ??
                  activeSystem.star.name
                : activeSystem.shortLabel}
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex items-center gap-1 min-h-[34px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          {(focusedBodyId !== null || focusedParallaxStarId !== null) && (
            <button
              type="button"
              onClick={handleResetOverview}
              className="min-h-[34px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              Overview
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleArMode}
            className="flex items-center gap-1 min-h-[34px] rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/30 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit AR</span>
          </button>
        </div>
      </div>

      {/* Top Navigation & System Switcher Ribbon */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-30 flex flex-col min-[1420px]:flex-row min-[1420px]:items-center min-[1420px]:justify-between gap-1.5 min-[1420px]:gap-2 2xl:gap-3 px-3 sm:px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5 min-[1420px]:py-2.5 hud-mount-top">
        {/* Top Row Wrapper on Mobile/Tablet/1280px (transparent via min-[1420px]:contents on Wide Desktop) */}
        <div className="flex items-center justify-between gap-2 min-w-0 min-[1420px]:contents">
          {/* Zone 1: Brand Wordmark */}
          <div className="pointer-events-auto flex items-center shrink-0 min-[1420px]:order-1">
            <button
              type="button"
              onClick={handleResetOverview}
              className="font-display text-sm sm:text-base font-semibold tracking-tight text-white hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer hud-btn-interactive"
            >
              Celestial Orrery
            </button>
          </div>

          {/* Zone 3: Epoch Clock, Scale Views (Star Cluster / Galaxy), Observatory Tools Menu & Zen */}
          <div className="pointer-events-auto relative flex items-center gap-1.5 shrink-0 min-[1420px]:order-3">
            <div
              aria-hidden={zenMode}
              className={`flex items-center gap-1.5 shrink-0 zen-hud-layer ${
                zenMode ? 'zen-hud-hidden zen-hud-offset-top' : 'zen-hud-visible'
              }`}
            >
              <button
                type="button"
                aria-pressed={displaySettings.starClusterView}
                onClick={handleToggleStarClusterView}
                title="Toggle Star Cluster View navigational neighboring stars (\)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 ${
                  displaySettings.starClusterView
                    ? 'border-indigo-400/65 bg-indigo-500/22 text-indigo-100'
                    : 'border-slate-800/90 bg-[#0a0f1c]/95 text-indigo-300 hover:text-indigo-200 hover:border-indigo-500/45'
                }`}
              >
                <Network className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Star Cluster</span>
                <span className="2xl:hidden">Cluster</span>
              </button>

              <button
                type="button"
                aria-pressed={stringTheoryViewOpen}
                onClick={() => setStringTheoryViewOpen((o) => !o)}
                title="Open interactive 3D String Theory & Calabi–Yau visualization"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 hud-btn-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  stringTheoryViewOpen
                    ? 'border-violet-400/65 bg-violet-500/22 text-violet-100'
                    : 'border-slate-800/90 bg-[#0a0f1c]/95 text-violet-300 hover:text-violet-200 hover:border-violet-500/45'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">String Theory</span>
                <span className="2xl:hidden">String 3D</span>
              </button>

              <button
                type="button"
                onClick={handleExportScreenshot}
                title="Export PNG screenshot (S)"
                aria-label={screenshotSaved ? 'Screenshot saved' : 'Export PNG screenshot'}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  screenshotSaved
                    ? 'border-emerald-400/65 bg-emerald-500/20 text-emerald-100'
                    : 'border-slate-800/90 bg-[#0a0f1c]/95 text-cyan-300 hover:text-cyan-200 hover:border-cyan-500/45'
                }`}
              >
                {screenshotSaved ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {screenshotSaved ? 'Saved' : 'Screenshot'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShareQrOpen(true)}
                title="Share current view via scannable QR code"
                aria-label="Share current view via QR code"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  shareQrOpen
                    ? 'border-cyan-400/65 bg-cyan-500/20 text-cyan-100'
                    : 'border-slate-800/90 bg-[#0a0f1c]/95 text-cyan-300 hover:text-cyan-200 hover:border-cyan-500/45'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="hidden xl:inline">Share QR</span>
              </button>

              <SoundscapeControl
                settings={soundscapeSettings}
                focusedBodyId={focusedBodyId}
                focusedMoonId={focusedMoonId}
                onToggleMaster={handleToggleSoundscapeMaster}
                onChangeVolume={handleChangeSoundscapeVolume}
                onToggleLayer={handleToggleSoundscapeLayer}
                onEnableAllLayers={handleEnableAllSoundscapeLayers}
                onMuteAll={handleMuteSoundscape}
              />

              <VoiceCommandControl onExecuteAction={handleExecuteVoiceCommand} />

              <PWAInstallButton variant="header" />

              {/* Observatory Tools Dropdown Trigger */}
              <button
                ref={toolsBtnRef}
                type="button"
                aria-expanded={toolsMenuOpen}
                aria-haspopup="menu"
                onClick={() => setToolsMenuOpen((o) => !o)}
                title="Analysis tools, charts, Discovery Mode, and export options"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 hud-btn-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  toolsMenuOpen || activeToolsCount > 0
                    ? 'border-cyan-400/60 bg-cyan-500/18 text-cyan-100'
                    : 'border-slate-800/90 bg-[#0a0f1c]/95 text-slate-200 hover:text-white hover:border-slate-700'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Tools</span>
                {activeToolsCount > 0 && (
                  <span className="font-mono-tabular text-[11px] text-cyan-300">
                    · {activeToolsCount}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${
                    toolsMenuOpen ? 'rotate-180 text-cyan-300' : ''
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZenMode((z) => !z)}
              title={zenMode ? 'Show HUD (H)' : 'Hide HUD for clean view (H)'}
              aria-label={zenMode ? 'Show HUD' : 'Hide HUD'}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-800/90 bg-[#0a0f1c]/95 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 hud-btn-interactive"
            >
              {zenMode ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="hidden sm:inline">Show HUD</span>
                </>
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </button>

            {/* Observatory Tools Popover Menu */}
            {toolsMenuOpen && !zenMode && (
              <div
                ref={toolsMenuRef}
                role="menu"
                aria-label="Observatory tools and utilities"
                className="absolute right-0 top-full mt-2 w-[296px] sm:w-[320px] rounded-xl border border-slate-700/90 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden z-50 hud-popover-enter"
              >
                {/* Simulation Epoch Picker */}
                <div className="px-3 py-2.5 border-b border-slate-800/90 bg-[#070b14]">
                  <label
                    htmlFor="epoch-date-picker"
                    className="flex items-center justify-between gap-2 text-xs text-slate-300"
                  >
                    <span className="text-slate-400 font-medium">Epoch (UTC)</span>
                    <input
                      id="epoch-date-picker"
                      type="date"
                      min="0001-01-01"
                      max="9999-12-31"
                      aria-label="Jump to simulation epoch date"
                      value={isEditingDate ? draftDate : formattedEpoch}
                      onFocus={() => {
                        setIsEditingDate(true);
                        setDraftDate(formattedEpoch);
                      }}
                      onBlur={() => setIsEditingDate(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setDraftDate(nextVal);
                        handleJumpToDate(nextVal);
                      }}
                      className="orrery-date-input bg-slate-900 border border-slate-700/90 rounded px-2 py-1 font-mono-tabular font-medium text-slate-100 text-xs focus:outline-none focus:border-teal-400/70 cursor-pointer"
                    />
                  </label>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px]">
                    <span className={usingHorizonsPositions ? 'text-teal-300' : 'text-slate-400'}>
                      {usingHorizonsPositions
                        ? 'Positions: NASA JPL Horizons'
                        : 'Positions: orbit model'}
                    </span>
                    {activeSystem.id === 'solar' && (
                      <span className="font-mono-tabular text-[10px] text-slate-500">
                        {horizonsRangeLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Section 1: Science & Analysis */}
                <div className="p-2.5 border-b border-slate-800/80 space-y-1.5">
                  <div className="px-1.5 text-[11px] font-medium text-slate-400">
                    Analysis &amp; Visualizations
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={discoveryMode}
                      onClick={() => {
                        handleToggleDiscoveryMode();
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        discoveryMode
                          ? 'border-emerald-400/65 bg-emerald-500/20 text-emerald-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-emerald-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Radar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">Discovery</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-500">/</span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={scaleComparisonOpen}
                      onClick={() => {
                        setLagrangePotentialOpen(false);
                        setScaleComparisonOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        scaleComparisonOpen
                          ? 'border-sky-400/65 bg-sky-500/22 text-sky-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-sky-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Ruler className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="truncate">Scale</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-500">=</span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={lagrangePotentialOpen}
                      onClick={() => {
                        setScaleComparisonOpen(false);
                        setLagrangePotentialOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        lagrangePotentialOpen
                          ? 'border-emerald-400/65 bg-emerald-500/22 text-emerald-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-emerald-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Mountain className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">Potential Well</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={lightCurveOpen}
                      onClick={() => {
                        setLightCurveOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        lightCurveOpen
                          ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Light Curve</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={surfaceViewerOpen}
                      onClick={() => {
                        setSurfaceViewerOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        surfaceViewerOpen
                          ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Mountain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Surface 3D</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={hzChartOpen}
                      onClick={() => {
                        setHzChartOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        hzChartOpen
                          ? 'border-emerald-400/65 bg-emerald-500/22 text-emerald-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-emerald-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <BarChart3 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">HZ Chart</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleOpenBlackHolesView();
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        displaySettings.galaxyView && selectedBlackHoleId
                          ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-amber-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <CircleDot className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Black Holes</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setComparisonOpen(true);
                        setToolsMenuOpen(false);
                      }}
                      className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-medium text-cyan-200 hover:border-cyan-500/45 hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Compare</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-slate-500">C</span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={displaySettings.showDopplerShift}
                      onClick={() => {
                        handleToggleDisplaySetting('showDopplerShift');
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        displaySettings.showDopplerShift
                          ? 'border-sky-400/65 bg-sky-500/20 text-sky-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-sky-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Waves className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span className="truncate">Doppler Shift</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={fastForwardOpen || Boolean(activeFastForward)}
                      onClick={() => {
                        setFastForwardOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        fastForwardOpen || activeFastForward
                          ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <FastForward className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Fast Forward</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={customBodiesOpen}
                      onClick={() => {
                        setCustomBodiesOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`col-span-2 flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        customBodiesOpen || activeSystemCustomBodyCount > 0
                          ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Orbit className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Custom Asteroids &amp; Comets</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-cyan-300/90">
                        {activeSystemCustomBodyCount > 0
                          ? `${activeSystemCustomBodyCount} active`
                          : 'Keplerian'}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={liveEclipsePanelOpen}
                      onClick={() => {
                        setLiveEclipsePanelOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`col-span-2 flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        liveEclipsePanelOpen
                          ? 'border-amber-400/65 bg-amber-500/20 text-amber-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-amber-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Eclipse className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Live Eclipse Data</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-amber-300/90">
                        {activeEclipses.filter((e) => e.status !== 'imminent').length > 0
                          ? `${activeEclipses.filter((e) => e.status !== 'imminent').length} live`
                          : 'Monitor'}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={transitLogOpen}
                      onClick={() => {
                        setTransitLogOpen((o) => !o);
                        setToolsMenuOpen(false);
                      }}
                      className={`col-span-2 flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        transitLogOpen
                          ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-cyan-500/45 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <ScrollText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">Transit &amp; Eclipse Event Log</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-cyan-300/90">
                        CSV
                      </span>
                    </button>
                  </div>
                </div>

                {/* Section 2: Export & Reference */}
                <div className="p-2.5 space-y-1 bg-[#070b14]">
                  <div className="px-1.5 pb-0.5 text-[11px] font-medium text-slate-400">
                    Export &amp; Reference
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setXrGuideOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Glasses className="w-3.5 h-3.5 text-violet-400" />
                      <span>VR, AR &amp; visionOS Setup Guide</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">XR</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleOpenGlossaryTerm();
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <BookMarked className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Astronomy Glossary &amp; Resources</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">Ref</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setStringTheoryViewOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-violet-400" />
                      <span>3D String Theory View</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-violet-300/90">3D</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setBeyondGalaxiesInitialShellId(undefined);
                      setBeyondGalaxiesOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Compass className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Beyond the Galaxies &amp; Horizon</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-cyan-300/90">Cosmo</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExtraDimensionsOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-amber-400" />
                      <span>Extra Dimensions &amp; String Theory</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-amber-300/90">Theory</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShareQrIncludeOrbitPath(true);
                      setShareQrOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <QrCode className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Share Orbit Path &amp; QR Code</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">QR</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleToggleAutoAnimateTransitions();
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      <span>
                        {autoAnimateTransitions
                          ? 'Stop Auto-Animate Orbit'
                          : 'Auto-Animate Orbital Transitions'}
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">
                      {autoAnimateTransitions ? 'On' : 'Auto'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportModalOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileJson className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Export Orbital Data (JSON / PDF)</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">Shift+S</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleQuickExportPdf();
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-amber-400" />
                      <span>Download PDF Data Report</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">PDF</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNotesOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                      <span>Review &amp; Reference Notes</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">N</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExoplanetArchiveOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Live NASA Exoplanet Archive</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-cyan-300">TAP</span>
                  </button>

                  <PWAInstallButton
                    variant="menu"
                    onAfterAction={() => setToolsMenuOpen(false)}
                  />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShortcutsOpen(true);
                      setToolsMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                      <span>Keyboard Shortcuts</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-500">?</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Zone 2: Star System Switcher Ribbon with Name & Spectral Class Filter */}
        <nav
          aria-label="Star Systems"
          aria-hidden={zenMode}
          className={`pointer-events-auto flex items-center gap-1.5 p-1 rounded-lg border border-slate-800/90 bg-[#0a0f1c]/95 w-full sm:w-fit sm:max-w-full min-[1420px]:w-auto min-[1420px]:max-w-none min-[1420px]:order-2 min-w-0 overflow-hidden zen-hud-layer ${
            zenMode ? 'zen-hud-hidden zen-hud-offset-top' : 'zen-hud-visible'
          }`}
        >
          {/* Universal Celestial Search Input (with unclipped floating results dropdown) */}
          <div
            ref={searchBoxRef}
            className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-800/90 bg-slate-950/85 focus-within:border-cyan-400/65 focus-within:ring-1 focus-within:ring-cyan-400/25 w-[116px] sm:w-[132px] min-[1420px]:w-[122px] 2xl:w-[156px] shrink-0 transition-colors"
          >
            <Search className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              role="combobox"
              aria-expanded={searchDropdownOpen && systemSearchQuery.trim().length > 0}
              aria-controls="celestial-search-results"
              aria-autocomplete="list"
              value={systemSearchQuery}
              onFocus={() => setSearchDropdownOpen(true)}
              onChange={(e) => {
                setSystemSearchQuery(e.target.value);
                setSearchDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  if (searchDropdownOpen) {
                    setSearchDropdownOpen(false);
                  } else if (systemSearchQuery) {
                    setSystemSearchQuery('');
                  } else {
                    e.currentTarget.blur();
                  }
                } else if (e.key === 'ArrowDown' && celestialSearchResults.length > 0) {
                  e.preventDefault();
                  setSearchDropdownOpen(true);
                  setSearchActiveIndex((idx) => (idx + 1) % celestialSearchResults.length);
                } else if (e.key === 'ArrowUp' && celestialSearchResults.length > 0) {
                  e.preventDefault();
                  setSearchDropdownOpen(true);
                  setSearchActiveIndex(
                    (idx) => (idx - 1 + celestialSearchResults.length) % celestialSearchResults.length
                  );
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const targetItem =
                    celestialSearchResults[searchActiveIndex] ?? celestialSearchResults[0];
                  if (targetItem) {
                    handleSelectCelestialSearchItem(targetItem);
                    e.currentTarget.blur();
                  } else if (filteredStarSystems.length > 0) {
                    handleSelectSystem(filteredStarSystems[0].id);
                    setSearchDropdownOpen(false);
                    e.currentTarget.blur();
                  }
                }
              }}
              autoComplete="off"
              spellCheck={false}
              placeholder="Search worlds, Hubble…"
              aria-label="Search planets, moons, NASA spacecraft like Hubble, star systems, and galaxies"
              title="Search planets, moons, Hubble & NASA spacecraft, star systems, or galaxies"
              className="bg-transparent text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0 flex-1"
            />
            {systemSearchQuery.trim().length > 0 && (
              <>
                <span
                  aria-live="polite"
                  className="font-mono-tabular text-[10px] text-cyan-300 shrink-0 select-none"
                >
                  {celestialSearchResults.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSystemSearchQuery('');
                    setSearchDropdownOpen(false);
                  }}
                  aria-label="Clear search query"
                  title="Clear search"
                  className="p-0.5 rounded text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <div className="h-4 w-px bg-slate-800/90 shrink-0" aria-hidden="true" />

          {/* Top Bar Strip: Galaxy, Sol System, Voyager 1 & 2, A Celestial Voyage, More systems, + Archive */}
          {(() => {
            const solarSystem = allStarSystems.find((s) => s.id === 'solar') ?? STAR_SYSTEMS[0];
            const isSolarSelected =
              solarSystem.id === activeSystem.id &&
              !displaySettings.galaxyView &&
              !celestialVoyageActive &&
              !(displaySettings.showVoyagerTrajectories && !focusedBodyId);
            const solarSpectralCode = extractStarSpectralCode(solarSystem);
            const solarSpectralLetter = extractStarSpectralLetter(solarSystem);
            const solarSpectralColorClass = getSpectralCodeTextClass(solarSpectralLetter);
            const discoveryMatchCounts = new Map<string, number>();
            for (const item of discoveryCatalog.systemSummaries) {
              discoveryMatchCounts.set(item.system.id, item.matchingCount);
            }
            const solarMatchCount = discoveryMatchCounts.get(solarSystem.id) ?? 0;
            const solarHasMatches = solarMatchCount > 0;
            const solarBtnClass = discoveryMode
              ? isSolarSelected
                ? solarHasMatches
                  ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/75'
                  : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                : solarHasMatches
                  ? 'bg-emerald-500/12 text-emerald-200 border border-emerald-400/45 hover:bg-emerald-500/20 hover:text-white'
                  : 'text-slate-400 border border-transparent opacity-40 hover:opacity-85 hover:text-slate-200 hover:bg-slate-800/60'
              : isSolarSelected
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                : 'text-slate-300 border border-transparent hover:text-white hover:bg-slate-800/70';

            const moreSystems = getMoreSystemsList(
              systemSearchQuery.trim().length > 0 ? filteredStarSystems : allStarSystems
            );
            const isActiveInMoreMenu =
              activeSystem.id !== 'solar' && !displaySettings.galaxyView && !celestialVoyageActive;
            const importedIdSet = new Set(importedSystems.map((s) => s.id));

            return (
              <div className="flex items-center gap-0.5 xl:gap-1 overflow-x-auto orrery-nav-scroll-hidden min-w-0 flex-1">
                <button
                  type="button"
                  aria-pressed={displaySettings.galaxyView && !celestialVoyageActive}
                  onClick={() => {
                    setCelestialVoyageActive(false);
                    handleToggleGalaxyView();
                  }}
                  title="Expand to Milky Way Galaxy & Neighboring Galaxies (Shift+\)"
                  className={`flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                    displaySettings.galaxyView && !celestialVoyageActive
                      ? 'bg-violet-500/25 text-violet-100 border border-violet-400/70'
                      : 'text-violet-300 border border-transparent hover:text-violet-100 hover:bg-violet-500/15 hover:border-violet-500/40'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Galaxy</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCelestialVoyageActive(false);
                    handleSelectSystem(solarSystem.id);
                  }}
                  title={
                    discoveryMode
                      ? solarHasMatches
                        ? `${solarSystem.name} (${solarSystem.star.spectralOrClass}): ${solarMatchCount} habitable-zone candidate${solarMatchCount === 1 ? '' : 's'} matching filter`
                        : `${solarSystem.name} (${solarSystem.star.spectralOrClass}): no candidates match current Discovery filter`
                      : `${solarSystem.name} · ${solarSystem.star.spectralOrClass}`
                  }
                  className={`flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${solarBtnClass}`}
                >
                  <span>{solarSystem.shortLabel}</span>
                  <span
                    className={`font-mono-tabular text-[10px] font-normal ${
                      isSolarSelected ? 'text-cyan-300/90' : solarSpectralColorClass
                    }`}
                  >
                    {solarSpectralCode}
                  </span>
                  {discoveryMode && (
                    <span
                      className={`font-mono-tabular text-[10px] ${
                        solarHasMatches ? 'text-emerald-300' : 'text-slate-500'
                      }`}
                    >
                      · {solarMatchCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  aria-pressed={displaySettings.showVoyagerTrajectories && !celestialVoyageActive}
                  onClick={() => {
                    setCelestialVoyageActive(false);
                    handleToggleVoyagerTracker();
                  }}
                  title="Live NASA/JPL Voyager 1 & 2 Interstellar Trajectories & Telemetry"
                  className={`flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                    displaySettings.showVoyagerTrajectories && !celestialVoyageActive
                      ? 'bg-amber-500/22 text-amber-100 border border-amber-400/65'
                      : 'text-amber-300 border border-transparent hover:text-amber-100 hover:bg-amber-500/15 hover:border-amber-500/40'
                  }`}
                >
                  <Rocket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Voyager 1 &amp; 2</span>
                </button>

                <button
                  type="button"
                  aria-pressed={celestialVoyageActive}
                  onClick={handleToggleCelestialVoyage}
                  title="Start a guided journey from Earth across the Milky Way and neighboring galaxies"
                  className={`flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                    celestialVoyageActive
                      ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/75'
                      : 'text-cyan-300 border border-transparent hover:text-cyan-100 hover:bg-cyan-500/15 hover:border-cyan-500/40'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>A Celestial Voyage</span>
                </button>

                <MoreSystemsDropdown
                  systems={moreSystems}
                  activeSystemId={activeSystem.id}
                  isActiveInMenu={isActiveInMoreMenu}
                  activeSystem={isActiveInMoreMenu ? activeSystem : null}
                  importedSystemIds={importedIdSet}
                  searchQuery={systemSearchQuery}
                  discoveryMode={discoveryMode}
                  discoveryMatchCounts={discoveryMatchCounts}
                  onSelectSystem={(sysId) => {
                    setCelestialVoyageActive(false);
                    handleSelectSystem(sysId);
                  }}
                />

                <button
                  type="button"
                  onClick={() => setExoplanetArchiveOpen(true)}
                  title="Search and import any confirmed planetary system from the live NASA Exoplanet Archive (TAP)"
                  className="flex items-center gap-1 px-1.5 xl:px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 border border-dashed border-cyan-500/45 text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/15 hover:border-cyan-400/70 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Archive</span>
                </button>
              </div>
            );
          })()}
        </nav>
      </header>

      {/* Navigation History Breadcrumb Bar (Directly Below Top Header) */}
      <div
        aria-hidden={zenMode}
        className={`pointer-events-none fixed top-[92px] min-[1420px]:top-[54px] left-3 right-3 sm:left-6 sm:right-6 z-20 flex items-center zen-hud-layer ${
          zenMode ? 'zen-hud-hidden zen-hud-offset-top' : 'zen-hud-visible'
        }`}
      >
        <NavigationBreadcrumbBar
          history={navigationHistory}
          onStepBack={handleHistoryBack}
          onStepForward={handleHistoryForward}
          onJumpToIndex={handleHistoryJumpToIndex}
          onClearHistory={handleClearNavigationHistory}
        />
      </div>

      {/* Orbital Telemetry Card (Top-Left, Collapsible) */}
      <div
        aria-hidden={zenMode}
        className={`pointer-events-none fixed top-[132px] min-[1420px]:top-[94px] left-3 sm:left-6 z-20 zen-hud-layer ${
          zenMode ? 'zen-hud-hidden zen-hud-offset-left' : 'zen-hud-visible'
        }`}
      >
        <TelemetryCard
          system={activeSystem}
          focusedBodyId={focusedBodyId}
          focusedMoonId={focusedMoonId}
          liveTelemetry={liveTelemetry}
          currentSimDays={displayDays}
          isPlaying={isPlaying}
          timeScaleDaysPerSec={timeScaleDaysPerSec}
          eclipseDilatedSpeed={eclipseDilatedSpeed}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSetSlowMoSpeed={handleSetSlowMoSpeed}
          lightTravelDelay={displaySettings.lightTravelDelay}
          lightDelayScale={displaySettings.lightDelayScale}
          onChangeLightDelayScale={(scale) =>
            handleUpdateDisplaySettings({ lightDelayScale: scale })
          }
          surfaceMaterialSource={displaySettings.surfaceMaterialSource}
          bodyMaterialOverrides={displaySettings.bodyMaterialOverrides}
          onSetBodyMaterialOverride={(bodyId, source) =>
            setDisplaySettings((prev) => {
              const nextOverrides = { ...prev.bodyMaterialOverrides };
              if (source === null) {
                delete nextOverrides[bodyId];
              } else {
                nextOverrides[bodyId] = source;
              }
              return {
                ...prev,
                bodyMaterialOverrides: nextOverrides,
                ...(source === 'albedo-map' ? { surfaceColorMode: 'true-color' } : {}),
              };
            })
          }
          onSelectBody={handleSelectBody}
          onSelectMoon={handleSelectMoon}
          onResetOverview={handleResetOverview}
          onOpenCompare={() => setComparisonOpen(true)}
          onOpenNotes={() => setNotesOpen(true)}
          onOpenExport={() => setExportModalOpen(true)}
          onOpenSurfaceViewer={() => setSurfaceViewerOpen(true)}
          onStartInteriorJourney={handleStartInteriorJourney}
          shareUrl={telemetryShareUrl}
          onOpenShareQr={handleOpenOrbitPathShareQr}
          usingHorizonsPositions={usingHorizonsPositions}
          horizonsRangeLabel={horizonsRangeLabel}
        />
      </div>

      {/* Fast Forward Event Active Time-Warp HUD */}
      {activeFastForward && !zenMode && (
        <FastForwardWarpHud
          activeFastForward={activeFastForward}
          progress={fastForwardHud.progress}
          remainingDays={fastForwardHud.remainingDays}
          instantaneousRateDaysPerSec={fastForwardHud.rate}
          onSnapNow={handleSnapFastForward}
          onCancel={handleCancelFastForward}
        />
      )}

      {/* Auto-Animate Orbital Transitions Floating Control Pill */}
      {autoAnimateTransitions &&
        !activeFastForward &&
        !celestialVoyageActive &&
        !zenMode &&
        autoTransitionSequence.length > 0 && (() => {
        const safeIdx = Math.min(autoTransitionIndex, autoTransitionSequence.length - 1);
        const activeWp = autoTransitionSequence[safeIdx];
        return (
          <div
            role="status"
            aria-label="Auto-Animate Orbital Transitions active"
            className="pointer-events-auto fixed top-[132px] min-[1420px]:top-[92px] left-1/2 -translate-x-1/2 z-20 max-w-[94vw] rounded-xl border border-indigo-400/55 bg-[#0a0f1c]/95 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-3 py-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeWp.swatchColor }}
                aria-hidden="true"
              />
              <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-300 whitespace-nowrap">
                Auto Orbit
              </span>
              <span className="font-mono-tabular text-[10.5px] text-slate-400 whitespace-nowrap">
                {safeIdx + 1}/{autoTransitionSequence.length}
              </span>
              <span className="text-xs font-semibold text-white whitespace-nowrap truncate max-w-[140px] sm:max-w-[200px]">
                {activeWp.label}
              </span>
              <span className="hidden md:inline text-[11px] text-slate-400 whitespace-nowrap truncate max-w-[220px]">
                · {activeWp.subtitle}
              </span>

              <div className="w-px h-4 bg-slate-800 mx-0.5 shrink-0" />

              <div
                role="group"
                aria-label="Transition dwell interval"
                className="hidden sm:flex items-center gap-0.5 rounded-md border border-slate-800 bg-[#070b14] p-0.5 shrink-0"
              >
                {AUTO_TRANSITION_DWELL_PRESETS_SEC.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setAutoTransitionDwellSec(sec);
                      setAutoTransitionProgress(0);
                    }}
                    aria-pressed={autoTransitionDwellSec === sec}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular transition-colors cursor-pointer ${
                      autoTransitionDwellSec === sec
                        ? 'bg-indigo-500/30 text-indigo-100'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleStepAutoTransition(-1)}
                title="Previous orbital waypoint"
                aria-label="Previous orbital waypoint"
                className="p-1 rounded-md border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleStepAutoTransition(1)}
                title="Next orbital waypoint"
                aria-label="Next orbital waypoint"
                className="p-1 rounded-md border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleToggleAutoAnimateTransitions(false)}
                title="Stop Auto-Animate Orbital Transitions"
                aria-label="Stop Auto-Animate Orbital Transitions"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-500/45 bg-rose-500/14 hover:bg-rose-500/24 text-[10.5px] font-medium text-rose-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <X className="w-3 h-3" />
                <span>Stop</span>
              </button>
            </div>
            <div className="h-[2px] w-full bg-slate-800/90">
              <div
                className="h-full bg-indigo-400 transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.round(autoTransitionProgress * 100)}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* Top-Right Telemetry Stack: Planetary Interior Cutaway, Bio-Signatures, Perturbations, L1–L5 Sparklines, Resonance Chains, Period Histogram, Star Cluster View, Discovery Mode, Parallax Measurement & Moon Phases */}
      {(() => {
        const focusedPlanetData =
          focusedBodyId && !focusedMoonId
            ? activeSystem.planets.find((p) => p.id === focusedBodyId) ?? null
            : null;
        const showPlanetInterior = !celestialVoyageActive && Boolean(focusedPlanetData);
        const showVoyagerPanel =
          !celestialVoyageActive &&
          displaySettings.showVoyagerTrajectories &&
          !displaySettings.galaxyView &&
          !displaySettings.starClusterView;
        const showGalaxyPanel = !celestialVoyageActive && displaySettings.galaxyView;
        const showBeltAsteroidCard =
          !celestialVoyageActive &&
          !displaySettings.galaxyView &&
          !displaySettings.starClusterView &&
          Boolean(selectedBeltAsteroid);
        const activeNasaCraftAsset =
          selectedNasaSpacecraftId && NASA_ORBITING_FLEET_IDS.includes(selectedNasaSpacecraftId)
            ? NASA_SPACECRAFT_ASSETS[selectedNasaSpacecraftId]
            : null;
        const showNasaCraftCard =
          !celestialVoyageActive &&
          !displaySettings.galaxyView &&
          !displaySettings.starClusterView &&
          activeSystem.id === 'solar' &&
          Boolean(activeNasaCraftAsset);
        const showLiveEclipseCard =
          liveEclipsePanelOpen &&
          !celestialVoyageActive &&
          !displaySettings.galaxyView &&
          !displaySettings.starClusterView;
        return (
          <div
            aria-hidden={zenMode}
            className={`pointer-events-none fixed top-[132px] min-[1420px]:top-[94px] right-3 sm:right-6 z-20 flex flex-col items-end gap-2.5 max-h-[calc(100dvh-240px)] min-[1420px]:max-h-[calc(100vh-268px)] overflow-y-auto overflow-x-hidden orrery-scroll zen-hud-layer ${
              zenMode ? 'zen-hud-hidden zen-hud-offset-right' : 'zen-hud-visible'
            }`}
          >
            <OverlayPresence show={celestialVoyageActive} direction="right" collapseOnExit>
              <CelestialVoyageOverlay
                currentStopIndex={voyageStopIndex}
                isAutoPlaying={voyageAutoPlaying}
                dwellProgress={voyageDwellProgress}
                onToggleAutoPlay={() => setVoyageAutoPlaying((p) => !p)}
                onPrevStop={handlePrevVoyageStop}
                onNextStop={handleNextVoyageStop}
                onSelectStop={handleSelectVoyageStop}
                onRestartFromEarth={handleRestartVoyageFromEarth}
                onOpenGlossaryTerm={(termId) => handleOpenGlossaryTerm(termId)}
                onExploreCurrentView={() => setCelestialVoyageActive(false)}
                onClose={() => setCelestialVoyageActive(false)}
              />
            </OverlayPresence>
            <OverlayPresence show={showPlanetInterior} direction="right" collapseOnExit>
              {focusedPlanetData ? (
                <PlanetInteriorOverlay
                  planet={focusedPlanetData}
                  showInterior={displaySettings.showPlanetInterior}
                  highlightedLayerId={effectiveHighlightedInteriorLayerId}
                  onHighlightLayer={setHighlightedInteriorLayerId}
                  onToggleInterior={() => {
                    if (displaySettings.showPlanetInterior) {
                      setInteriorJourneyStep(null);
                    }
                    handleToggleDisplaySetting('showPlanetInterior');
                  }}
                  journeyStep={interiorJourneyStep}
                  onStartJourney={handleStartInteriorJourney}
                  onChangeJourneyStep={(step) => {
                    setInteriorJourneyStep(step);
                    if (step !== null && !displaySettings.showPlanetInterior) {
                      handleUpdateDisplaySettings({ showPlanetInterior: true });
                    }
                  }}
                />
              ) : null}
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.showBiosignatures}
              direction="right"
              collapseOnExit
            >
              <BiosignatureOverlay
                system={activeSystem}
                systems={allStarSystems}
                focusedBodyId={focusedBodyId}
                onSelectBody={handleSelectBody}
                onJumpToPlanet={handleInspectFromModal}
                onClose={() => handleUpdateDisplaySettings({ showBiosignatures: false })}
              />
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.showPerturbationAnalysis}
              direction="right"
              collapseOnExit
            >
              <OrbitalPerturbationOverlay
                system={activeSystem}
                focusedBodyId={focusedBodyId}
                currentSimDays={displayDays}
                onSeekSimDays={handleSeekSimDays}
                onSelectBody={handleSelectBody}
                onClose={() => handleUpdateDisplaySettings({ showPerturbationAnalysis: false })}
              />
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.showLagrangeSparklines}
              direction="right"
              collapseOnExit
            >
              <LagrangePotentialSparklineOverlay
                system={activeSystem}
                focusedBodyId={focusedBodyId}
                currentSimDays={displayDays}
                lagrangePointsVisible={displaySettings.showLagrangePoints}
                activeLagrangeCrossings={activeLagrangeCrossings}
                crossingGlowIntensity={displaySettings.lagrangeCrossingGlowIntensity}
                onSeekSimDays={handleSeekSimDays}
                onSelectBody={handleSelectBody}
                onEnableLagrangePoints={() =>
                  handleUpdateDisplaySettings({ showLagrangePoints: true })
                }
                onOpenPotentialSurface={(pointId) => {
                  setLagrangePotentialPointId(pointId);
                  setScaleComparisonOpen(false);
                  setLagrangePotentialOpen(true);
                }}
                onClose={() => handleUpdateDisplaySettings({ showLagrangeSparklines: false })}
              />
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.showResonanceChains}
              direction="right"
              collapseOnExit
            >
              <ResonanceChainOverlay
                system={activeSystem}
                focusedBodyId={focusedBodyId}
                filterMode={resonanceChainFilterMode}
                selectedLinkId={selectedResonanceChainLinkId}
                hoveredLinkId={hoveredResonanceChainLinkId}
                onChangeFilterMode={setResonanceChainFilterMode}
                onSelectLink={setSelectedResonanceChainLinkId}
                onHoverLink={setHoveredResonanceChainLinkId}
                onSelectBody={handleSelectBody}
                onSelectSystem={handleSelectSystem}
                onClose={() => handleUpdateDisplaySettings({ showResonanceChains: false })}
              />
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.showPeriodHistogram}
              direction="right"
              collapseOnExit
            >
              <PeriodHistogramOverlay
                system={activeSystem}
                focusedBodyId={focusedBodyId}
                focusedMoonId={focusedMoonId}
                onSelectBody={handleSelectBody}
                onSelectMoon={handleSelectMoon}
                onClose={() => handleUpdateDisplaySettings({ showPeriodHistogram: false })}
              />
            </OverlayPresence>
            <OverlayPresence
              show={displaySettings.starClusterView}
              direction="right"
              collapseOnExit
            >
              <StarClusterPanel
                originSystemName={activeSystem.shortLabel}
                allNodes={starClusterNodes}
                filteredNodes={filteredStarClusterNodes}
                selectedStarId={selectedClusterStarId}
                filters={clusterFilters}
                layerOptions={clusterLayerOptions}
                onChangeFilters={setClusterFilters}
                onChangeLayerOptions={handleUpdateClusterLayerOptions}
                onSelectStar={setSelectedClusterStarId}
                onAimAtStar={handleAimAtClusterStar}
                onJumpToSystem={(sysId) => handleFastTravel(sysId, null)}
                onClose={() => handleUpdateDisplaySettings({ starClusterView: false })}
              />
            </OverlayPresence>
            <OverlayPresence show={showVoyagerPanel} direction="right" collapseOnExit>
              <VoyagerMissionPanel
                epochDate={currentEpochDate}
                activeSystemId={activeSystem.id}
                selectedVoyagerId={selectedVoyagerId}
                showHeliopause={displaySettings.showHeliopause}
                onSelectVoyager={setSelectedVoyagerId}
                onFocusVoyager={handleFocusVoyager}
                onToggleHeliopause={() => handleToggleDisplaySetting('showHeliopause')}
                onSwitchToSolarSystem={handleReturnToSolarSystem}
                onClose={() => handleUpdateDisplaySettings({ showVoyagerTrajectories: false })}
              />
            </OverlayPresence>
            <OverlayPresence show={showLiveEclipseCard} direction="right" collapseOnExit>
              <LiveEclipsePanel
                systemLabel={activeSystem.shortLabel}
                activeEclipses={activeEclipses}
                upcomingEvents={visibleUpcomingEvents}
                currentSimDays={displayDays}
                eclipseAutoSlow={eclipseAutoSlow}
                formatEpochDate={formatSimEpoch}
                onSelectActiveEclipse={handleSelectActiveEclipse}
                onJumpToEvent={handleJumpToEvent}
                onToggleEclipseAutoSlow={() => setEclipseAutoSlow((v) => !v)}
                onOpenTransitLog={() => setTransitLogOpen(true)}
                onClose={() => setLiveEclipsePanelOpen(false)}
              />
            </OverlayPresence>
            <OverlayPresence show={showNasaCraftCard} direction="right" collapseOnExit>
              {activeNasaCraftAsset ? (
                <NasaSpacecraftInspectorCard
                  asset={activeNasaCraftAsset}
                  onRecenter={() => setNasaSpacecraftFocusSignal((n) => n + 1)}
                  onFocusHost={() => {
                    const hostId = activeNasaCraftAsset.hostId;
                    setSelectedNasaSpacecraftId(null);
                    handleSelectBody(hostId);
                  }}
                  onClose={() => setSelectedNasaSpacecraftId(null)}
                />
              ) : null}
            </OverlayPresence>
            <OverlayPresence show={showBeltAsteroidCard} direction="right" collapseOnExit>
              {selectedBeltAsteroid ? (
                <BeltAsteroidInspectorCard
                  asteroid={selectedBeltAsteroid}
                  closeUp={beltAsteroidCloseUp}
                  onToggleCloseUp={handleToggleBeltAsteroidCloseUp}
                  onRecenter={handleRecenterBeltAsteroid}
                  onClose={() => handleSelectBeltAsteroid(null)}
                />
              ) : null}
            </OverlayPresence>
            <OverlayPresence show={showGalaxyPanel} direction="right" collapseOnExit>
              <GalaxyExplorerPanel
                scaleMode={galaxyScaleMode}
                onChangeScaleMode={handleChangeGalaxyScaleMode}
                allGalaxyNodes={allGalaxyNodes}
                filteredGalaxyNodes={filteredGalaxyNodes}
                selectedGalaxyId={selectedGalaxyId}
                enteredGalaxyId={enteredGalaxyId}
                selectedInteriorObjectId={selectedInteriorObjectId}
                interiorObjectDeepMode={interiorObjectDeepMode}
                selectedLandmarkId={selectedLandmarkId}
                selectedMilkyWayStructureId={selectedMilkyWayStructureId}
                selectedBlackHoleId={selectedBlackHoleId}
                allCosmicWebNodes={allCosmicWebNodes}
                filteredCosmicWebNodes={filteredCosmicWebNodes}
                selectedCosmicWebId={selectedCosmicWebId}
                cosmicWebFilters={cosmicWebFilters}
                filters={galaxyFilters}
                layerOptions={galaxyLayerOptions}
                onChangeFilters={setGalaxyFilters}
                onChangeCosmicWebFilters={setCosmicWebFilters}
                onChangeLayerOptions={handleUpdateGalaxyLayerOptions}
                onSelectGalaxy={handleSelectGalaxy}
                onEnterGalaxy={handleEnterGalaxy}
                onSelectInteriorObject={handleSelectInteriorObject}
                onToggleInteriorObjectDeepMode={handleToggleInteriorObjectDeepMode}
                onSelectLandmark={handleSelectLandmark}
                onSelectMilkyWayStructure={handleSelectMilkyWayStructure}
                onSelectBlackHole={handleSelectBlackHole}
                onSelectCosmicWeb={handleSelectCosmicWeb}
                onFlyToTarget={handleFlyToGalaxyTarget}
                onZoomOutOverview={handleZoomOutGalaxyOverview}
                galaxyCameraDistance={galaxyCameraDistance}
                onGalaxyZoomStep={handleGalaxyZoomStep}
                onGalaxyZoomSetDistance={handleGalaxyZoomSetDistance}
                galaxyScreenPos={galaxyScreenPos}
                galaxyPositionMode={galaxyPositionMode}
                onChangeGalaxyScreenPos={handleChangeGalaxyScreenPos}
                onToggleGalaxyPositionMode={handleToggleGalaxyPositionMode}
                onReturnToSolarSystem={handleReturnToSolarSystem}
                onJumpToSystem={handleSelectSystem}
                onOpenBeyondGalaxies={(shellId) => {
                  setBeyondGalaxiesInitialShellId(shellId);
                  setBeyondGalaxiesOpen(true);
                }}
                onClose={handleReturnToSolarSystem}
              />
            </OverlayPresence>
            <OverlayPresence show={discoveryMode} direction="right" collapseOnExit>
              <DiscoveryPanel
                catalog={discoveryCatalog}
                filters={discoveryFilters}
                activeSystemId={activeSystem.id}
                focusedBodyId={focusedBodyId}
                recentSearches={recentSearches}
                onChangeFilters={setDiscoveryFilters}
                onSelectSystem={handleSelectSystem}
                onSelectCandidate={(sysId, bodyId) => handleInspectFromModal(sysId, bodyId)}
                onSelectRecentSearch={handleSelectRecentSearch}
                onRemoveRecentSearch={handleRemoveRecentSearch}
                onClearRecentSearches={handleClearRecentSearches}
                onClose={() => setDiscoveryMode(false)}
              />
            </OverlayPresence>
            <OverlayPresence show={displaySettings.parallaxView} direction="right" collapseOnExit>
              <ParallaxPanel
                telemetry={parallaxTelemetry}
                focusedParallaxStarId={focusedParallaxStarId}
                onSelectParallaxStar={handleSelectParallaxStar}
                onHalfOrbitJump={handleHalfOrbitJump}
                onClose={() => {
                  setFocusedParallaxStarId(null);
                  handleUpdateDisplaySettings({ parallaxView: false });
                }}
              />
            </OverlayPresence>
            <OverlayPresence
              show={Boolean(focusedPlanetWithMoons)}
              direction="right"
              collapseOnExit
            >
              {focusedPlanetWithMoons ? (
                <MoonPhasesPanel
                  system={activeSystem}
                  planet={focusedPlanetWithMoons}
                  focusedMoonId={focusedMoonId}
                  simDays={displayDays}
                  isPlaying={isPlaying}
                  timeScaleDaysPerSec={timeScaleDaysPerSec}
                  activeEclipses={activeEclipses}
                  onSelectMoon={handleSelectMoon}
                  onSelectPlanet={(planetId) => handleSelectBody(planetId)}
                  onSetTimeScale={setTimeScaleDaysPerSec}
                />
              ) : null}
            </OverlayPresence>
          </div>
        );
      })()}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        aria-hidden={zenMode}
        className={`pointer-events-none fixed inset-0 z-30 zen-hud-layer ${
          zenMode ? 'zen-hud-hidden zen-hud-offset-bottom' : 'zen-hud-visible'
        }`}
      >
        <BottomControlDock
          system={activeSystem}
          systems={allStarSystems}
          focusedBodyId={focusedBodyId}
          onSelectBody={handleSelectBody}
          onFastTravel={handleFastTravel}
          fastTravelTransit={fastTravelTransit}
          onResetOverview={handleResetOverview}
          onFocusSun={handleFocusSun}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          timeScaleDaysPerSec={timeScaleDaysPerSec}
          effectiveTimeScale={effectiveTimeScaleState.speed}
          isTimeScaleTransitioning={effectiveTimeScaleState.isTransitioning}
          onChangeTimeScale={setTimeScaleDaysPerSec}
          onResetEpoch={handleResetEpoch}
          displaySettings={displaySettings}
          onToggleSetting={handleToggleDisplaySetting}
          onUpdateSettings={handleUpdateDisplaySettings}
          cameraViewMode={cameraViewMode}
          onChangeCameraViewMode={handleChangeCameraViewMode}
          orbitSnap={orbitSnap}
          onToggleOrbitSnap={() => setOrbitSnap((v) => !v)}
          autoAnimateTransitions={autoAnimateTransitions}
          onToggleAutoAnimateTransitions={() => handleToggleAutoAnimateTransitions()}
          eclipseAutoSlow={eclipseAutoSlow}
          onToggleEclipseAutoSlow={() => setEclipseAutoSlow((v) => !v)}
          eclipseDilatedSpeed={eclipseDilatedSpeed}
          discoveryMode={discoveryMode}
          discoveryMatchIds={activeDiscoveryMatchIds}
          dockCollapsed={dockCollapsed}
          onToggleDockCollapsed={() => setDockCollapsed((c) => !c)}
          webXrStatus={webXrStatus}
          onToggleVrMode={handleToggleVrMode}
          onToggleArMode={handleToggleArMode}
          onLaunchUsdzAr={handleLaunchUsdzAr}
          usdzExporting={usdzExporting}
          onDismissVrNotice={handleDismissVrNotice}
          onOpenXrGuide={() => setXrGuideOpen(true)}
          onCopyOrbitPathUrl={handleCopyOrbitPathUrl}
          onOpenOrbitPathShareQr={handleOpenOrbitPathShareQr}
          customBodiesOpen={customBodiesOpen}
          customBodiesCount={activeSystemCustomBodyCount}
          onToggleCustomBodies={() => {
            setCustomBodiesOpen((o) => !o);
          }}
          usingHorizonsPositions={usingHorizonsPositions}
          horizonsRangeLabel={horizonsRangeLabel}
        />
      </div>

      {/* Persistent Bottom Orbital Events Timeline Ticker */}
      <div
        aria-hidden={zenMode}
        className={`pointer-events-none fixed inset-0 z-40 zen-hud-layer ${
          zenMode ? 'zen-hud-hidden zen-hud-offset-bottom' : 'zen-hud-visible'
        }`}
      >
        <OrbitalEventTicker
          systemLabel={activeSystem.shortLabel}
          events={visibleUpcomingEvents}
          activeEclipses={activeEclipses}
          showLiveEclipseBadge={liveEclipsePanelOpen}
          focusedBodyId={focusedBodyId}
          currentSimDays={displayDays}
          isPlaying={isPlaying}
          observedTransitCount={
            observedTransitLog.filter((item) => item.systemId === activeSystem.id).length
          }
          fastForwardOpen={fastForwardOpen}
          fastForwardActive={Boolean(activeFastForward)}
          transitAlertSettings={transitAlertSettings}
          activeTransitAlertCount={transitAlerts.length}
          recentTransitAlerts={recentTransitAlerts}
          formatEpochDate={formatSimEpoch}
          onJumpToEvent={handleJumpToEvent}
          onSelectActiveEclipse={handleSelectActiveEclipse}
          onOpenTransitLog={() => setTransitLogOpen(true)}
          onToggleFastForwardPanel={() => setFastForwardOpen((o) => !o)}
          onUpdateTransitAlertSettings={handleUpdateTransitAlertSettings}
          onJumpToNextTransit={() => {
            const nextEv = findNextAlertableTransitEvent(
              visibleUpcomingEvents,
              simDaysRef.current,
              transitAlertSettings.includeSecondaryEclipses
            );
            if (nextEv) {
              if (!transitAlertSettings.enabled) {
                setTransitAlertSettings((prev) => ({ ...prev, enabled: true }));
              }
              handleJumpToEvent(nextEv);
            }
          }}
          onSelectTransitAlert={(alert) => {
            if (alert.moonId) {
              handleSelectMoon(alert.primaryBodyId, alert.moonId);
            } else {
              handleSelectBody(alert.primaryBodyId);
            }
          }}
        />
      </div>

      {/* Fast Forward Event Floating Planner Panel */}
      {!zenMode && (
        <FastForwardEventPanel
          isOpen={fastForwardOpen}
          systemName={activeSystem.shortLabel}
          events={visibleUpcomingEvents}
          currentSimDays={displayDays}
          focusedBodyId={focusedBodyId}
          category={fastForwardCategory}
          warpSpeedId={fastForwardWarpSpeed}
          autoFocusBody={fastForwardAutoFocus}
          activeFastForward={activeFastForward}
          formatEpochDate={formatSimEpoch}
          onChangeCategory={setFastForwardCategory}
          onChangeWarpSpeed={setFastForwardWarpSpeed}
          onToggleAutoFocusBody={() => setFastForwardAutoFocus((v) => !v)}
          onStartFastForward={handleStartFastForward}
          onJumpToEvent={handleJumpToEvent}
          onClose={() => setFastForwardOpen(false)}
        />
      )}

      {/* Custom Keplerian Asteroid & Comet Orbit Builder Drawer */}
      {!zenMode &&
        !displaySettings.galaxyView &&
        !displaySettings.starClusterView &&
        !displaySettings.parallaxView && (
          <CustomBodiesPanel
            isOpen={customBodiesOpen}
            system={activeSystem}
            currentSimDays={displayDays}
            bodies={customSmallBodies}
            selectedBodyId={selectedCustomBodyId}
            initialBodyType={customBodyInitialType}
            onAddBody={handleAddCustomBody}
            onUpdateBody={handleUpdateCustomBody}
            onDeleteBody={handleDeleteCustomBody}
            onToggleVisibility={handleToggleCustomBodyVisibility}
            onClearSystemBodies={handleClearSystemCustomBodies}
            onSelectAndFocusBody={(id) => handleSelectAndFocusCustomBody(id)}
            onDraftPreviewChange={setCustomBodyDraftPreview}
            onClose={() => {
              setCustomBodiesOpen(false);
              setCustomBodyDraftPreview(null);
            }}
          />
        )}

      {/* Live Doppler Shift H-alpha Spectrograph HUD Bar */}
      {displaySettings.showDopplerShift &&
        !displaySettings.galaxyView &&
        !displaySettings.starClusterView &&
        !zenMode &&
        !fastForwardOpen && (
          <DopplerSpectrographBar
            summary={dopplerSummary}
            starName={activeSystem.star.name}
            dockCollapsed={dockCollapsed}
            onClose={() => handleUpdateDisplaySettings({ showDopplerShift: false })}
          />
        )}

      {/* Unclipped Universal Search Results Dropdown */}
      {!zenMode &&
        searchDropdownOpen &&
        systemSearchQuery.trim().length > 0 &&
        searchDropdownRect && (
          <div
            ref={searchDropdownRef}
            id="celestial-search-results"
            role="listbox"
            aria-label="Search results"
            style={{
              left: `${searchDropdownRect.left}px`,
              top: `${searchDropdownRect.top}px`,
              width: `${searchDropdownRect.width}px`,
            }}
            className="fixed z-[80] rounded-xl border border-cyan-400/45 bg-[#080d1a] text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800/90 bg-[#060a14] text-[10px] text-slate-400">
              <span>
                {celestialSearchResults.length > 0
                  ? `${celestialSearchResults.length} match${celestialSearchResults.length === 1 ? '' : 'es'} · Enter to fly directly`
                  : 'No celestial objects found'}
              </span>
              <span className="font-mono-tabular text-slate-500">↑↓ · ↵</span>
            </div>
            {celestialSearchResults.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-400">
                Try searching for <span className="text-slate-200">Hubble</span>,{' '}
                <span className="text-slate-200">JWST</span>,{' '}
                <span className="text-slate-200">Mars</span>,{' '}
                <span className="text-slate-200">Europa</span>,{' '}
                <span className="text-slate-200">TRAPPIST-1</span>, or{' '}
                <span className="text-slate-200">Andromeda</span>.
              </div>
            ) : (
              <div className="max-h-[340px] overflow-y-auto orrery-scroll divide-y divide-slate-800/70">
                {celestialSearchResults.map((item, idx) => {
                  const isActive = idx === searchActiveIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCelestialSearchItem(item);
                      }}
                      onMouseEnter={() => setSearchActiveIndex(idx)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-cyan-500/18 text-white'
                          : 'hover:bg-slate-800/70 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25"
                          style={{ backgroundColor: item.colorHex }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-[10px] text-cyan-300 shrink-0">
                        {item.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

      {/* Bottom-Right Transit Orbit Alerts, Orbital Resonance & Lagrange Stability Stack */}
      <ResonanceNotificationPanel
        notifications={resonanceNotifications}
        lagrangeNotifications={lagrangeNotifications}
        lagrangeCrossingGlowIntensity={displaySettings.lagrangeCrossingGlowIntensity}
        transitAlerts={
          liveEclipsePanelOpen
            ? transitAlerts
            : transitAlerts.filter(
                (a) =>
                  a.kind !== 'solar-eclipse' &&
                  a.kind !== 'lunar-eclipse' &&
                  a.kind !== 'secondary-eclipse'
              )
        }
        dockCollapsed={dockCollapsed}
        zenMode={zenMode}
        onDismiss={handleDismissResonanceNotification}
        onFocusBody={handleSelectBody}
        onDismissLagrange={handleDismissLagrangeNotification}
        onFocusLagrangeNotification={(item) => {
          setDisplaySettings((prev) =>
            prev.showLagrangePath ? prev : { ...prev, showLagrangePath: true }
          );
          if (item.entityKind === 'moon' && item.parentPlanetId) {
            const moonId = item.entityId.includes(':')
              ? item.entityId.split(':')[1]
              : item.entityId;
            handleSelectMoon(item.parentPlanetId, moonId);
          } else if (item.entityKind === 'planet') {
            handleSelectBody(item.entityId);
          } else if (item.entityKind === 'asteroid' || item.entityKind === 'comet') {
            handleSelectAndFocusCustomBody(item.entityId);
          } else {
            handleSelectBody(item.secondaryBodyId);
          }
        }}
        onDismissTransitAlert={handleDismissTransitAlert}
        onFocusTransitAlert={(alert) => {
          if (alert.moonId) {
            handleSelectMoon(alert.primaryBodyId, alert.moonId);
          } else {
            handleSelectBody(alert.primaryBodyId);
          }
        }}
        onOpenTransitLightCurve={(alert) => {
          handleSelectBody(alert.primaryBodyId);
          setLightCurveOpen(true);
        }}
      />

      {/* D3 Planetary Scale Comparison Floating Overlay */}
      <div
        aria-hidden={zenMode}
        className={`pointer-events-none fixed inset-0 z-30 zen-hud-layer ${
          zenMode ? 'zen-hud-hidden zen-hud-offset-top' : 'zen-hud-visible'
        }`}
      >
        <ScaleComparisonOverlay
          isOpen={scaleComparisonOpen}
          activeSystemId={activeSystem.id}
          focusedBodyId={focusedBodyId}
          onInspectBody={handleInspectFromScaleOverlay}
          onClose={() => setScaleComparisonOpen(false)}
        />
        <LagrangePotentialOverlay
          isOpen={lagrangePotentialOpen}
          system={activeSystem}
          focusedBodyId={focusedBodyId}
          initialPointId={lagrangePotentialPointId}
          activeLagrangeCrossings={activeLagrangeCrossings}
          crossingGlowIntensity={displaySettings.lagrangeCrossingGlowIntensity}
          onChangeCrossingGlowIntensity={(value) =>
            handleUpdateDisplaySettings({ lagrangeCrossingGlowIntensity: value })
          }
          onInspectInOrrery={(bodyId, enableLagrangePath) => {
            if (enableLagrangePath) {
              setDisplaySettings((prev) =>
                prev.showLagrangePath ? prev : { ...prev, showLagrangePath: true }
              );
            }
            handleSelectBody(bodyId);
            setLagrangePotentialOpen(false);
          }}
          onClose={() => setLagrangePotentialOpen(false)}
        />
      </div>

      {/* Side-by-Side Planetary System Comparison Modal */}
      <SystemComparisonModal
        isOpen={comparisonOpen}
        initialSystemId={activeSystem.id}
        onClose={() => setComparisonOpen(false)}
        onInspectSystem={handleInspectFromModal}
      />

      {/* Planetary Visualization & Reference Notes Modal */}
      <SolarSystemNotesModal
        isOpen={notesOpen}
        activeSystem={activeSystem}
        focusedBodyId={focusedBodyId}
        briefingEnabled={briefingEnabled}
        onBriefingDisabled={() => setBriefingEnabled(false)}
        onClose={() => setNotesOpen(false)}
        onFocusBody={handleInspectFromModal}
        onFocusMoon={handleInspectMoonFromModal}
      />

      {/* Live Exoplanet Transit Photometry Light Curve Modal */}
      <LightCurveModal
        isOpen={lightCurveOpen}
        system={activeSystem}
        systems={allStarSystems}
        focusedBodyId={focusedBodyId}
        simDaysRef={simDaysRef}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onSeekSimDays={handleSeekSimDays}
        onSelectSystem={handleSelectSystem}
        onFocusBody={handleInspectFromModal}
        onClose={() => setLightCurveOpen(false)}
      />

      {/* Keplerian Orbital Paths & Telemetry JSON / PDF Export Modal */}
      <OrbitalExportModal
        isOpen={exportModalOpen}
        system={activeSystem}
        simDaysRef={simDaysRef}
        displayDays={displayDays}
        formattedEpoch={formattedEpoch}
        isPlaying={isPlaying}
        targetTimeScaleDaysPerSec={timeScaleDaysPerSec}
        effectiveTimeScaleDaysPerSec={effectiveTimeScaleState.speed}
        focusedBodyId={focusedBodyId}
        focusedMoonId={focusedMoonId}
        liveTelemetry={liveTelemetry}
        onCaptureViewportSnapshot={() => snapshotDataUrlRef.current?.() ?? null}
        transitEntries={observedTransitLog.filter((item) => item.systemId === activeSystem.id)}
        formatEpochDate={formatSimEpoch}
        onClose={() => setExportModalOpen(false)}
      />

      {/* Exoplanet Surface Viewer 3D Procedural Topography Modal */}
      <ExoplanetSurfaceModal
        isOpen={surfaceViewerOpen}
        system={activeSystem}
        systems={allStarSystems}
        focusedBodyId={focusedBodyId}
        cameraEasingCurve={displaySettings.cameraEasingCurve}
        cameraSpringStiffness={displaySettings.cameraSpringStiffness}
        cameraSpringDamping={displaySettings.cameraSpringDamping}
        onSelectPlanet={handleSelectPlanetInSurfaceViewer}
        onClose={() => setSurfaceViewerOpen(false)}
      />

      {/* Mass–Orbit Habitable Zone Clustering Chart Modal */}
      <HabitableZoneChartModal
        isOpen={hzChartOpen}
        activeSystemId={activeSystem.id}
        onClose={handleCloseHzChart}
        onInspectPlanet={handleInspectPlanetFromHzChart}
      />

      {/* Astronomy & Astrophysics Glossary Modal */}
      <GlossaryModal
        isOpen={glossaryOpen}
        initialTermId={glossaryInitialTermId}
        onClose={() => setGlossaryOpen(false)}
      />

      {/* Extra Dimensions & String Theory Verified Scientific Dossier Modal */}
      <ExtraDimensionsModal
        isOpen={extraDimensionsOpen}
        onClose={() => setExtraDimensionsOpen(false)}
        onOpenGlossaryTerm={(termId) => handleOpenGlossaryTerm(termId)}
        onLaunchStringTheoryView={() => setStringTheoryViewOpen(true)}
      />

      {/* Interactive 3D String Theory & Calabi–Yau Visualization */}
      <StringTheoryView
        isOpen={stringTheoryViewOpen}
        onClose={() => setStringTheoryViewOpen(false)}
        onOpenScientificDossier={() => {
          setStringTheoryViewOpen(false);
          setExtraDimensionsOpen(true);
        }}
      />

      {/* Beyond the Galaxies — Latest 2025–2026 Cosmology & Visual Frontier Modal */}
      <BeyondGalaxiesModal
        isOpen={beyondGalaxiesOpen}
        initialShellId={beyondGalaxiesInitialShellId}
        onClose={() => setBeyondGalaxiesOpen(false)}
      />

      {/* WebXR VR, AR & Apple visionOS Setup Guide Modal */}
      <XrSetupGuideModal
        isOpen={xrGuideOpen}
        webXrStatus={webXrStatus}
        isGalaxyView={displaySettings.galaxyView}
        usdzExporting={usdzExporting}
        onToggleVrMode={handleToggleVrMode}
        onToggleArMode={handleToggleArMode}
        onLaunchUsdzAr={handleLaunchUsdzAr}
        onClose={() => setXrGuideOpen(false)}
      />

      {/* Share View & Orbit Path via QR Code Modal */}
      <ShareQrModal
        isOpen={shareQrOpen}
        snapshot={shareViewSnapshot}
        formattedEpoch={formattedEpoch}
        initialIncludeOrbitPath={shareQrIncludeOrbitPath}
        onClose={() => setShareQrOpen(false)}
      />

      {/* Transit & Eclipse Event Log Modal */}
      <TransitEventLogModal
        isOpen={transitLogOpen}
        system={activeSystem}
        currentSimDays={displayDays}
        observedEntries={observedTransitLog}
        formatEpochDate={formatSimEpoch}
        onCaptureViewportSnapshot={() => snapshotDataUrlRef.current?.() ?? null}
        onJumpToEntry={handleJumpToTransitLogEntry}
        onClearObserved={handleClearObservedTransitLog}
        onClose={() => setTransitLogOpen(false)}
      />

      {/* Live NASA Exoplanet Archive TAP System Importer Modal */}
      <ExoplanetArchiveModal
        isOpen={exoplanetArchiveOpen}
        onClose={() => setExoplanetArchiveOpen(false)}
        existingSystemIds={existingSystemIds}
        importedSystems={importedSystems}
        onImportSystem={handleImportExoplanetSystem}
        onSelectSystem={(sysId) => {
          setCelestialVoyageActive(false);
          handleSelectSystem(sysId);
        }}
        onRemoveImportedSystem={handleRemoveImportedSystem}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {/* Picked Real HYG Background Star Details Card */}
      {!zenMode && (
        <StarDetailsCard
          star={selectedHygStar}
          onClose={() => setSelectedHygStar(null)}
        />
      )}

      {/* Calm Offline Notice Banner */}
      <OfflineBanner />
    </main>
  );
}
