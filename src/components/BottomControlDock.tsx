import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  FlaskConical,
  Gauge,
  GitCommitHorizontal,
  Glasses,
  Link2,
  Lock,
  Navigation,
  Orbit,
  Palette,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Scan,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  buildFastTravelDestinations,
  buildFastTravelSystemDestinations,
  FastTravelTransitState,
  filterFastTravelDestinations,
  formatFastTravelDistanceAU,
  formatFastTravelPeriod,
} from '../data/fastTravel';
import {
  CAMERA_EASING_PRESETS,
  computeCriticalSpringDamping,
  computeSpringDerivedMetrics,
  getCameraEasingPreset,
  MAX_CAMERA_SPRING_DAMPING,
  MAX_CAMERA_SPRING_STIFFNESS,
  MIN_CAMERA_SPRING_DAMPING,
  MIN_CAMERA_SPRING_STIFFNESS,
  resolveCameraSpringParams,
  sampleCameraEasingSparkline,
} from '../data/cameraEasing';
import { formatLightYears } from '../data/starClusterCatalog';
import { HabitabilityTier } from '../data/habitability';
import {
  clearSystemOrbitColors,
  countCustomizedOrbitsInSystem,
  generateHighContrastSystemOrbitColors,
  hasCustomOrbitColor,
  ORBIT_COLOR_SWATCHES,
  ORBIT_TRAIL_FADE_PRESETS,
  resolveOrbitColorHex,
} from '../data/orbitAppearance';
import {
  computeSpectralStarGlowPalette,
  DEFAULT_STAR_GLOW_INTENSITY,
  MAX_STAR_GLOW_INTENSITY,
  MIN_STAR_GLOW_INTENSITY,
} from '../data/starGlow';
import {
  DEFAULT_LAGRANGE_GLOW_INTENSITY,
  MAX_LAGRANGE_GLOW_INTENSITY,
  MIN_LAGRANGE_GLOW_INTENSITY,
} from '../data/lagrangeNotifications';
import {
  DEFAULT_AMBIENT_LIGHT_INTENSITY,
  DEFAULT_DIRECTIONAL_SUNLIGHT_INTENSITY,
  LIGHTING_ENVIRONMENT_PRESETS,
  MAX_AMBIENT_LIGHT_INTENSITY,
  MAX_DIRECTIONAL_SUNLIGHT_INTENSITY,
  MIN_AMBIENT_LIGHT_INTENSITY,
  MIN_DIRECTIONAL_SUNLIGHT_INTENSITY,
} from '../data/lightingEnvironment';
import { computeLuminosityClassOpticalProfile } from '../data/stellarBloomOptics';
import { StarSystemData } from '../data/systems';
import {
  formatTimeScale,
  sliderToSpeed,
  speedToSlider,
} from '../data/timeScaleEasing';
import {
  AR_SCALE_PRESETS,
  getArScalePreset,
  getXrPlatformLabel,
  WebXrStatusSnapshot,
} from '../three/webXrController';
import {
  getVrEnvironmentPreset,
  VR_ENVIRONMENT_PRESETS,
  VrEnvironmentId,
} from '../data/vrEnvironments';
import {
  buildActivePlanetOrbitColorTooltipSpec,
  buildBodyColorTooltipSpec,
  buildLightingPresetTooltipSpec,
  buildOrbitSwatchTooltipSpec,
  buildStarGlowTooltipSpec,
  OVERLAY_COLOR_TOOLTIPS,
} from '../data/colorTooltips';
import {
  buildSystemOrbitSpeedPresets,
  findMatchingOrbitSpeedPreset,
  INLINE_ORBIT_SPEED_PRESETS,
  ORBIT_SPEED_PRESETS,
  OrbitSpeedPreset,
} from '../data/orbitSpeedPresets';
import {
  BooleanDisplaySettingKey,
  OrreryDisplaySettings,
} from '../types/displaySettings';
import { ColorTooltip } from './ColorTooltip';
import { CameraViewMode } from './OrreryViewport';

interface BottomControlDockProps {
  system: StarSystemData;
  systems: StarSystemData[];
  focusedBodyId: string | null;
  onSelectBody: (bodyId: string | null) => void;
  onFastTravel: (systemId: string, planetId: string | null) => void;
  fastTravelTransit: FastTravelTransitState | null;
  onResetOverview: () => void;
  onFocusSun?: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  timeScaleDaysPerSec: number;
  effectiveTimeScale?: number;
  isTimeScaleTransitioning?: boolean;
  onChangeTimeScale: (val: number) => void;
  onResetEpoch: () => void;
  displaySettings: OrreryDisplaySettings;
  onToggleSetting: (key: BooleanDisplaySettingKey) => void;
  onUpdateSettings: (patch: Partial<OrreryDisplaySettings>) => void;
  cameraViewMode: CameraViewMode;
  onChangeCameraViewMode: (mode: CameraViewMode) => void;
  orbitSnap?: boolean;
  onToggleOrbitSnap?: () => void;
  autoAnimateTransitions?: boolean;
  onToggleAutoAnimateTransitions?: () => void;
  eclipseAutoSlow?: boolean;
  onToggleEclipseAutoSlow?: () => void;
  eclipseDilatedSpeed?: number | null;
  discoveryMode?: boolean;
  discoveryMatchIds?: Record<string, HabitabilityTier>;
  dockCollapsed: boolean;
  onToggleDockCollapsed: () => void;
  webXrStatus: WebXrStatusSnapshot;
  onToggleVrMode: () => void;
  onToggleArMode: () => void;
  onLaunchUsdzAr: () => void;
  usdzExporting?: boolean;
  onDismissVrNotice: () => void;
  onOpenXrGuide?: () => void;
  onCopyOrbitPathUrl?: () => Promise<boolean>;
  onOpenOrbitPathShareQr?: () => void;
  customBodiesOpen?: boolean;
  customBodiesCount?: number;
  onToggleCustomBodies?: () => void;
  usingHorizonsPositions?: boolean;
  horizonsRangeLabel?: string;
}

const CAMERA_VIEW_MODES: Array<{ id: CameraViewMode; label: string }> = [
  { id: 'top-down', label: 'Top-Down' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'system-follow', label: 'System Follow' },
];

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  system,
  systems,
  focusedBodyId,
  onSelectBody,
  onFastTravel,
  fastTravelTransit,
  onResetOverview,
  onFocusSun,
  isPlaying,
  onTogglePlay,
  timeScaleDaysPerSec,
  effectiveTimeScale,
  isTimeScaleTransitioning = false,
  onChangeTimeScale,
  onResetEpoch,
  displaySettings,
  onToggleSetting,
  onUpdateSettings,
  cameraViewMode,
  onChangeCameraViewMode,
  orbitSnap = false,
  onToggleOrbitSnap,
  autoAnimateTransitions = false,
  onToggleAutoAnimateTransitions,
  eclipseAutoSlow = true,
  onToggleEclipseAutoSlow,
  eclipseDilatedSpeed = null,
  discoveryMode = false,
  discoveryMatchIds,
  dockCollapsed,
  onToggleDockCollapsed,
  webXrStatus,
  onToggleVrMode,
  onToggleArMode,
  onLaunchUsdzAr,
  usdzExporting = false,
  onDismissVrNotice,
  onOpenXrGuide,
  onCopyOrbitPathUrl,
  onOpenOrbitPathShareQr,
  customBodiesOpen = false,
  customBodiesCount = 0,
  onToggleCustomBodies,
  usingHorizonsPositions = false,
  horizonsRangeLabel = '2026-01-01 – 2029-01-01',
}) => {
  const [fastTravelOpen, setFastTravelOpen] = useState(false);
  const [fastTravelScope, setFastTravelScope] = useState<'current' | 'all'>('current');
  const [fastTravelQuery, setFastTravelQuery] = useState('');
  const fastTravelPopoverRef = useRef<HTMLDivElement | null>(null);
  const fastTravelBtnRef = useRef<HTMLButtonElement | null>(null);

  const [orbitColorsOpen, setOrbitColorsOpen] = useState(false);
  const [orbitPathCopied, setOrbitPathCopied] = useState(false);
  const orbitPathCopyTimerRef = useRef<number | null>(null);
  const orbitColorsPopoverRef = useRef<HTMLDivElement | null>(null);
  const orbitColorsBtnRef = useRef<HTMLButtonElement | null>(null);

  const [vrEnvOpen, setVrEnvOpen] = useState(false);
  const vrEnvPopoverRef = useRef<HTMLDivElement | null>(null);
  const vrEnvBtnRef = useRef<HTMLButtonElement | null>(null);

  const [arHubOpen, setArHubOpen] = useState(false);
  const arHubPopoverRef = useRef<HTMLDivElement | null>(null);
  const arHubBtnRef = useRef<HTMLButtonElement | null>(null);

  const [speedPresetsOpen, setSpeedPresetsOpen] = useState(false);
  const speedPresetsPopoverRef = useRef<HTMLDivElement | null>(null);
  const speedPresetsBtnRef = useRef<HTMLButtonElement | null>(null);

  const [lightingFineTuneOpen, setLightingFineTuneOpen] = useState(false);
  const lightingFineTunePopoverRef = useRef<HTMLDivElement | null>(null);
  const lightingFineTuneBtnRef = useRef<HTMLButtonElement | null>(null);

  const [cameraSpringOpen, setCameraSpringOpen] = useState(false);
  const cameraSpringPopoverRef = useRef<HTMLDivElement | null>(null);
  const cameraSpringBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (dockCollapsed) {
      setFastTravelOpen(false);
      setOrbitColorsOpen(false);
      setVrEnvOpen(false);
      setArHubOpen(false);
      setSpeedPresetsOpen(false);
      setLightingFineTuneOpen(false);
      setCameraSpringOpen(false);
    }
  }, [dockCollapsed]);

  useEffect(() => {
    if (!cameraSpringOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !cameraSpringPopoverRef.current?.contains(target) &&
        !cameraSpringBtnRef.current?.contains(target)
      ) {
        setCameraSpringOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setCameraSpringOpen(false);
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
  }, [cameraSpringOpen]);

  useEffect(() => {
    if (!lightingFineTuneOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !lightingFineTunePopoverRef.current?.contains(target) &&
        !lightingFineTuneBtnRef.current?.contains(target)
      ) {
        setLightingFineTuneOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightingFineTuneOpen(false);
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
  }, [lightingFineTuneOpen]);

  useEffect(() => {
    if (!speedPresetsOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !speedPresetsPopoverRef.current?.contains(target) &&
        !speedPresetsBtnRef.current?.contains(target)
      ) {
        setSpeedPresetsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSpeedPresetsOpen(false);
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
  }, [speedPresetsOpen]);

  useEffect(() => {
    if (!arHubOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !arHubPopoverRef.current?.contains(target) &&
        !arHubBtnRef.current?.contains(target)
      ) {
        setArHubOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setArHubOpen(false);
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
  }, [arHubOpen]);

  useEffect(() => {
    if (!vrEnvOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !vrEnvPopoverRef.current?.contains(target) &&
        !vrEnvBtnRef.current?.contains(target)
      ) {
        setVrEnvOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setVrEnvOpen(false);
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
  }, [vrEnvOpen]);

  useEffect(() => {
    if (!fastTravelOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !fastTravelPopoverRef.current?.contains(target) &&
        !fastTravelBtnRef.current?.contains(target)
      ) {
        setFastTravelOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setFastTravelOpen(false);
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
  }, [fastTravelOpen]);

  useEffect(() => {
    if (!orbitColorsOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !orbitColorsPopoverRef.current?.contains(target) &&
        !orbitColorsBtnRef.current?.contains(target)
      ) {
        setOrbitColorsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOrbitColorsOpen(false);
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
  }, [orbitColorsOpen]);

  const fastTravelDestinations = useMemo(
    () => buildFastTravelDestinations(systems, system.id, fastTravelScope),
    [systems, system.id, fastTravelScope]
  );

  const fastTravelSystems = useMemo(
    () => buildFastTravelSystemDestinations(systems, system.id),
    [systems, system.id]
  );

  const visibleFastTravelSystems = useMemo(() => {
    const q = fastTravelQuery.trim().toLowerCase();
    if (!q) return fastTravelSystems;
    return fastTravelSystems.filter((sysDest) =>
      `${sysDest.systemName} ${sysDest.systemShortLabel} ${sysDest.spectralOrClass}`
        .toLowerCase()
        .includes(q)
    );
  }, [fastTravelSystems, fastTravelQuery]);

  const visibleFastTravelDestinations = useMemo(
    () => filterFastTravelDestinations(fastTravelDestinations, fastTravelQuery),
    [fastTravelDestinations, fastTravelQuery]
  );
  const {
    showOrbits,
    showCircularOrbits,
    showTrails,
    fadeOrbit,
    trailFadeStrength,
    trailLengthFraction,
    depthFadeTrails,
    orbitColors,
    showLabels,
    showHabitableZone,
    showOrreryDial,
    showEclipticGrid,
    showGravityWell,
    showLagrangePoints,
    showSunEarthLagrange,
    showL4L5Labels,
    showLagrangeContours,
    showLagrangePath,
    showLagrangeSparklines,
    lagrangeCrossingGlowIntensity,
    showHaloOrbits,
    showHillSphere,
    showStabilityHeatmap,
    showHeliopause,
    showVoyagerTrajectories,
    showSolarEjecta,
    showGravityAssist,
    showDopplerShift,
    parallaxView,
    sunIntensity,
    ambientLightIntensity,
    directionalSunlightIntensity,
    starGlowIntensity,
    showBloomLensFlares,
    lightingEnvironment,
    ambientLightEnabled,
    dynamicLighting,
    showVelocityVectors,
    showAllVelocityVectors,
    showTidalForces,
    showRings,
    showConstellations,
    showCelestialSphere,
    showResonances,
    showResonanceMap,
    showResonanceChains,
    showPeriodHistogram,
    showPerturbationAnalysis,
    showBiosignatures,
    showCollisionProximity,
    showSpectralClasses,
    showRotation,
    starClusterView,
    galaxyView,
    lightTravelDelay,
    lightDelayScale,
    surfaceColorMode,
    surfaceMaterialSource,
    showPlanetInterior,
    vrEnvironment,
    vrEnvironmentDesktopPreview,
    arScalePreset,
    arHitTestPlacement,
    cameraEasingCurve,
    cameraSpringStiffness,
    cameraSpringDamping,
    showTrajectoryParticles,
    skyBackgroundMode,
    starsMode,
    headsetQuality,
  } = displaySettings;

  const activeEasingPreset = getCameraEasingPreset(cameraEasingCurve);
  const isCameraSpringCustomized =
    cameraSpringStiffness !== null || cameraSpringDamping !== null;
  const effectiveCameraSpring = useMemo(
    () =>
      resolveCameraSpringParams(
        cameraEasingCurve,
        cameraSpringStiffness,
        cameraSpringDamping
      ),
    [cameraEasingCurve, cameraSpringStiffness, cameraSpringDamping]
  );
  const activeEasingSpringMetrics = useMemo(
    () => computeSpringDerivedMetrics(effectiveCameraSpring),
    [effectiveCameraSpring]
  );
  const activeEasingSparklinePath = useMemo(() => {
    const samples = sampleCameraEasingSparkline(
      cameraEasingCurve,
      30,
      isCameraSpringCustomized ? effectiveCameraSpring : null
    );
    return samples
      .map((y, idx) => {
        const px = 2 + (idx / (samples.length - 1)) * 44;
        // Target y=1 sits at py=5 so subtle underdamped spring overshoot (y > 1) renders cleanly inside the 20px box
        const py = Math.max(1.5, Math.min(18.5, 18 - y * 13));
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
  }, [cameraEasingCurve, isCameraSpringCustomized, effectiveCameraSpring]);

  const springPreviewCurvePath = useMemo(() => {
    const samples = sampleCameraEasingSparkline(
      cameraEasingCurve,
      44,
      effectiveCameraSpring
    );
    return samples
      .map((y, idx) => {
        const px = 4 + (idx / (samples.length - 1)) * 152;
        // Target y=1 sits at py=12 inside a 48px-tall preview so underdamped overshoot shows clearly
        const py = Math.max(2, Math.min(45, 44 - y * 32));
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
  }, [cameraEasingCurve, effectiveCameraSpring]);

  const springRegimeMeta = useMemo(() => {
    if (activeEasingSpringMetrics.regime === 'underdamped') {
      return {
        label: 'Underdamped',
        badgeClass: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
      };
    }
    if (activeEasingSpringMetrics.regime === 'overdamped') {
      return {
        label: 'Overdamped',
        badgeClass: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
      };
    }
    return {
      label: 'Critically Damped',
      badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
    };
  }, [activeEasingSpringMetrics.regime]);

  const activeVrEnvPreset = getVrEnvironmentPreset(vrEnvironment);
  const activeArScalePreset = getArScalePreset(arScalePreset);
  const isVrActive = webXrStatus.isPresenting && webXrStatus.activeMode === 'vr';
  const isArActive = webXrStatus.isPresenting && webXrStatus.activeMode === 'ar';

  const direction = timeScaleDaysPerSec < 0 ? -1 : 1;
  const absSpeed = Math.abs(timeScaleDaysPerSec);
  const sliderVal = speedToSlider(absSpeed);

  const handleFlipDirection = () => {
    onChangeTimeScale(-timeScaleDaysPerSec);
  };

  const bodies = [system.star, ...system.planets];
  const activeStarGlow = useMemo(
    () => computeSpectralStarGlowPalette(system.star.spectralOrClass, system.starTempK),
    [system.star.spectralOrClass, system.starTempK]
  );
  const activeStarOptics = useMemo(
    () =>
      computeLuminosityClassOpticalProfile(
        system.star.spectralOrClass,
        system.starLuminositySolar
      ),
    [system.star.spectralOrClass, system.starLuminositySolar]
  );

  const systemSyncedSpeedPresets = useMemo(
    () => buildSystemOrbitSpeedPresets(system, focusedBodyId),
    [system, focusedBodyId]
  );

  const allSpeedPresets = useMemo(
    () => [...ORBIT_SPEED_PRESETS, ...systemSyncedSpeedPresets],
    [systemSyncedSpeedPresets]
  );

  const activeSpeedPreset = useMemo(
    () => findMatchingOrbitSpeedPreset(absSpeed, allSpeedPresets),
    [absSpeed, allSpeedPresets]
  );

  const starGlowTooltipSpec = useMemo(
    () => buildStarGlowTooltipSpec(system.star.name, system.starTempK, activeStarGlow),
    [system.star.name, system.starTempK, activeStarGlow]
  );

  const customizedOrbitCount = useMemo(
    () => countCustomizedOrbitsInSystem(system, orbitColors),
    [system, orbitColors]
  );

  const handleSetPlanetOrbitColor = (planetId: string, hex: string) => {
    onUpdateSettings({
      orbitColors: {
        ...orbitColors,
        [planetId]: hex.toLowerCase(),
      },
    });
  };

  const handleResetPlanetOrbitColor = (planetId: string) => {
    const next = { ...orbitColors };
    delete next[planetId];
    onUpdateSettings({ orbitColors: next });
  };

  const handleAutoContrastOrbitColors = () => {
    onUpdateSettings({
      orbitColors: generateHighContrastSystemOrbitColors(system, orbitColors),
    });
  };

  const handleResetSystemOrbitColors = () => {
    onUpdateSettings({
      orbitColors: clearSystemOrbitColors(system, orbitColors),
    });
  };

  const isLightingCustomized =
    Math.abs(ambientLightIntensity - DEFAULT_AMBIENT_LIGHT_INTENSITY) > 0.01 ||
    Math.abs(directionalSunlightIntensity - DEFAULT_DIRECTIONAL_SUNLIGHT_INTENSITY) > 0.01 ||
    !ambientLightEnabled;

  return (
    <div className="pointer-events-none fixed bottom-9 left-1/2 -translate-x-1/2 z-30 w-[min(1260px,calc(100vw-0.75rem))] sm:w-[min(1260px,96vw)] hud-mount-bottom">
      {/* Camera Spring Physics Popover (unclipped above the dock) */}
      {cameraSpringOpen && !dockCollapsed && (
        <div className="flex justify-center sm:justify-end mb-2 px-0.5">
          <div
            ref={cameraSpringPopoverRef}
            role="dialog"
            aria-label="Camera spring physics controls"
            className="pointer-events-auto w-[min(372px,calc(100vw-1.5rem))] rounded-xl border border-emerald-400/45 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90 bg-[#070b14]">
              <div className="flex items-center gap-2 min-w-0">
                <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold text-white truncate">
                    Camera Spring Physics
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    Tune focus transition stiffness &amp; deceleration damping
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      cameraSpringStiffness: null,
                      cameraSpringDamping: null,
                    })
                  }
                  title="Reset spring stiffness and damping to preset defaults"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700/90 bg-slate-900/90 text-[10px] font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCameraSpringOpen(false)}
                  aria-label="Close camera spring physics panel"
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-3.5 space-y-3">
              {/* Live Response Curve & Spring Telemetry */}
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-800/90 bg-[#060913]">
                <svg
                  width="160"
                  height="48"
                  viewBox="0 0 160 48"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <line
                    x1="4"
                    y1="12"
                    x2="156"
                    y2="12"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1="4"
                    y1="44"
                    x2="156"
                    y2="44"
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth="1"
                  />
                  <path
                    d={springPreviewCurvePath}
                    fill="none"
                    stroke={activeEasingPreset.accentHex}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="min-w-0 flex-1 space-y-1">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded border text-[9.5px] font-medium ${springRegimeMeta.badgeClass}`}
                  >
                    {springRegimeMeta.label}
                  </span>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono-tabular text-[10px]">
                    <span className="text-slate-400">
                      ζ{' '}
                      <strong className="text-slate-100 font-medium">
                        {activeEasingSpringMetrics.dampingRatio.toFixed(2)}
                      </strong>
                    </span>
                    <span className="text-slate-400">
                      ω₀{' '}
                      <strong className="text-slate-100 font-medium">
                        {activeEasingSpringMetrics.omega0.toFixed(1)}
                      </strong>
                    </span>
                    <span className="text-slate-400 col-span-2">
                      Settle{' '}
                      <strong className="text-emerald-300 font-medium">
                        {activeEasingSpringMetrics.settlingTimeSec.toFixed(2)}s
                      </strong>
                      {activeEasingSpringMetrics.peakOvershoot > 0.004 && (
                        <span className="text-sky-300">
                          {' '}
                          · +{(activeEasingSpringMetrics.peakOvershoot * 100).toFixed(1)}%
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Stiffness (k) Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="camera-spring-stiffness-slider"
                    className="font-medium text-slate-200"
                  >
                    Spring Stiffness (k)
                  </label>
                  <span className="font-mono-tabular text-xs font-medium text-emerald-300">
                    {Math.round(effectiveCameraSpring.stiffness)}
                  </span>
                </div>
                <input
                  id="camera-spring-stiffness-slider"
                  type="range"
                  min={MIN_CAMERA_SPRING_STIFFNESS}
                  max={MAX_CAMERA_SPRING_STIFFNESS}
                  step={1}
                  value={Math.round(effectiveCameraSpring.stiffness)}
                  aria-label="Camera spring stiffness"
                  onChange={(e) => {
                    const nextK = Number(e.target.value);
                    onUpdateSettings({
                      cameraSpringStiffness: nextK,
                      cameraSpringDamping:
                        cameraSpringDamping ??
                        Math.round(effectiveCameraSpring.damping * 10) / 10,
                    });
                  }}
                  className="orrery-slider w-full"
                />
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Gentle orbital float</span>
                  <span>Snappy focus lock</span>
                </div>
              </div>

              {/* Damping (c) Slider */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="camera-spring-damping-slider"
                    className="font-medium text-slate-200"
                  >
                    Deceleration Damping (c)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-tabular text-xs font-medium text-cyan-300">
                      {effectiveCameraSpring.damping.toFixed(1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const criticalC =
                          Math.round(
                            computeCriticalSpringDamping(
                              effectiveCameraSpring.stiffness,
                              effectiveCameraSpring.mass
                            ) * 10
                          ) / 10;
                        onUpdateSettings({
                          cameraSpringStiffness: Math.round(effectiveCameraSpring.stiffness),
                          cameraSpringDamping: criticalC,
                        });
                      }}
                      title="Set damping to exact critical damping (ζ = 1.00) for fastest zero-overshoot deceleration"
                      className="px-1.5 py-0.5 rounded border border-emerald-400/45 bg-emerald-500/15 text-[9.5px] font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                    >
                      Critical ζ=1
                    </button>
                  </div>
                </div>
                <input
                  id="camera-spring-damping-slider"
                  type="range"
                  min={MIN_CAMERA_SPRING_DAMPING}
                  max={MAX_CAMERA_SPRING_DAMPING}
                  step={0.2}
                  value={Number(effectiveCameraSpring.damping.toFixed(1))}
                  aria-label="Camera spring damping"
                  onChange={(e) => {
                    const nextC = Number(e.target.value);
                    onUpdateSettings({
                      cameraSpringStiffness:
                        cameraSpringStiffness ?? Math.round(effectiveCameraSpring.stiffness),
                      cameraSpringDamping: nextC,
                    });
                  }}
                  className="orrery-slider w-full"
                />
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Elastic cushion (overshoot)</span>
                  <span>Viscous glide (no bounce)</span>
                </div>
              </div>

              {/* Curve Presets + Trajectory Particles */}
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Easing Curve Preset
                  </span>
                  <button
                    type="button"
                    aria-pressed={showTrajectoryParticles}
                    onClick={() => onToggleSetting('showTrajectoryParticles')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium transition-colors cursor-pointer ${
                      showTrajectoryParticles
                        ? 'border-sky-400/55 bg-sky-500/18 text-sky-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Particles: {showTrajectoryParticles ? 'On' : 'Off'}</span>
                  </button>
                </div>
                <div
                  role="group"
                  aria-label="Camera spring presets"
                  className="grid grid-cols-3 gap-1"
                >
                  {CAMERA_EASING_PRESETS.map((preset) => {
                    const active = preset.id === cameraEasingCurve && !isCameraSpringCustomized;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateSettings({
                            cameraEasingCurve: preset.id,
                            cameraSpringStiffness: null,
                            cameraSpringDamping: null,
                          })
                        }
                        title={`${preset.label}: ${preset.description}`}
                        className={`px-1.5 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer truncate border ${
                          active
                            ? 'bg-emerald-500/20 text-white border-emerald-400/60'
                            : 'bg-[#070b14] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        {preset.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lighting Fine-Tune Popover (unclipped above the dock) */}
      {lightingFineTuneOpen && !dockCollapsed && (
        <div className="flex justify-center sm:justify-start mb-2 px-0.5">
          <div
            ref={lightingFineTunePopoverRef}
            role="dialog"
            aria-label="Scene lighting fine-tuning controls"
            className="pointer-events-auto w-[min(368px,calc(100vw-1.5rem))] rounded-xl border border-amber-400/45 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90 bg-[#070b14]">
              <div className="flex items-center gap-2 min-w-0">
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold text-white truncate">
                    Lighting Fine-Tune
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    Calibrate ambient fill &amp; directional sunlight intensity
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ambientLightIntensity: DEFAULT_AMBIENT_LIGHT_INTENSITY,
                      directionalSunlightIntensity: DEFAULT_DIRECTIONAL_SUNLIGHT_INTENSITY,
                      sunIntensity: 1.0,
                      ambientLightEnabled: true,
                    })
                  }
                  title="Reset ambient lighting and directional sunlight to 100%"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700/90 bg-slate-900/90 text-[10px] font-medium text-slate-300 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightingFineTuneOpen(false)}
                  aria-label="Close lighting fine-tune panel"
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-3.5 space-y-3.5">
              {/* Ambient Lighting Intensity */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="ambient-lighting-intensity-slider"
                    className="font-medium text-slate-200"
                  >
                    Ambient Lighting
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-medium text-cyan-300">
                      {ambientLightEnabled ? `${Math.round(ambientLightIntensity * 100)}%` : 'Muted'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ambientLightEnabled}
                      onClick={() => onToggleSetting('ambientLightEnabled')}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-medium transition-colors cursor-pointer ${
                        ambientLightEnabled
                          ? 'border-cyan-400/55 bg-cyan-500/18 text-cyan-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ambientLightEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
                <input
                  id="ambient-lighting-intensity-slider"
                  type="range"
                  min={MIN_AMBIENT_LIGHT_INTENSITY}
                  max={MAX_AMBIENT_LIGHT_INTENSITY}
                  step={0.05}
                  value={ambientLightEnabled ? ambientLightIntensity : 0}
                  aria-label="Ambient lighting intensity"
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    onUpdateSettings({
                      ambientLightIntensity: nextVal,
                      ambientLightEnabled: nextVal > 0,
                    });
                  }}
                  className="orrery-slider w-full"
                />
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Deep vacuum night sides</span>
                  <span>Bright observatory fill</span>
                </div>
              </div>

              {/* Directional Sunlight Intensity */}
              <div className="space-y-1.5 pt-2.5 border-t border-slate-800/80">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="directional-sunlight-intensity-slider"
                    className="font-medium text-slate-200"
                  >
                    Directional Sunlight
                  </label>
                  <span className="font-mono-tabular text-xs font-medium text-amber-300">
                    {Math.round(directionalSunlightIntensity * 100)}%
                  </span>
                </div>
                <input
                  id="directional-sunlight-intensity-slider"
                  type="range"
                  min={MIN_DIRECTIONAL_SUNLIGHT_INTENSITY}
                  max={MAX_DIRECTIONAL_SUNLIGHT_INTENSITY}
                  step={0.05}
                  value={directionalSunlightIntensity}
                  aria-label="Directional sunlight intensity"
                  onChange={(e) =>
                    onUpdateSettings({ directionalSunlightIntensity: Number(e.target.value) })
                  }
                  className="orrery-slider w-full"
                />
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Soft diffuse rays</span>
                  <span>Crisp high-key solar beam</span>
                </div>
              </div>

              {/* Quick Environment Preset Selector & Shadows */}
              <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Environment Base
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dynamicLighting}
                    onClick={() => onToggleSetting('dynamicLighting')}
                    className={`px-2 py-0.5 rounded border text-[10px] font-medium transition-colors cursor-pointer ${
                      dynamicLighting
                        ? 'border-amber-400/55 bg-amber-500/18 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Dynamic Shadows: {dynamicLighting ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {LIGHTING_ENVIRONMENT_PRESETS.map((preset) => {
                    const active = lightingEnvironment === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ lightingEnvironment: preset.id })}
                        className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer truncate ${
                          active
                            ? preset.activeButtonClass
                            : 'border border-slate-800 bg-[#070b14] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fast Travel Destination Picker Popover (unclipped above the dock) */}
      {fastTravelOpen && !dockCollapsed && (
        <div className="flex justify-start mb-2 px-0.5">
          <div
            ref={fastTravelPopoverRef}
            role="dialog"
            aria-label="Fast Travel destination selector"
            className="pointer-events-auto w-[min(368px,calc(100vw-1.5rem))] rounded-xl border border-sky-400/50 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90">
              <div className="flex items-center gap-2 min-w-0">
                <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold text-white truncate">
                    Fast Travel
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    Select a planet to animate camera &amp; center frame
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFastTravelOpen(false)}
                aria-label="Close Fast Travel menu"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Scope Toggle + Quick Filter */}
            <div className="px-3 py-2 space-y-2 border-b border-slate-800/80 bg-[#070b14]">
              <div
                role="group"
                aria-label="Fast Travel destination scope"
                className="flex items-center gap-1 p-0.5 rounded-lg border border-slate-800 bg-[#0a0f1c]"
              >
                <button
                  type="button"
                  aria-pressed={fastTravelScope === 'current'}
                  onClick={() => setFastTravelScope('current')}
                  className={`flex-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    fastTravelScope === 'current'
                      ? 'bg-sky-500/20 text-sky-100 border border-sky-400/55'
                      : 'text-slate-400 border border-transparent hover:text-slate-200'
                  }`}
                >
                  {system.shortLabel} ({system.planets.length})
                </button>
                <button
                  type="button"
                  aria-pressed={fastTravelScope === 'all'}
                  onClick={() => setFastTravelScope('all')}
                  className={`flex-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    fastTravelScope === 'all'
                      ? 'bg-sky-500/20 text-sky-100 border border-sky-400/55'
                      : 'text-slate-400 border border-transparent hover:text-slate-200'
                  }`}
                >
                  All Systems ({systems.reduce((sum, s) => sum + s.planets.length, 0)})
                </button>
              </div>

              {fastTravelScope === 'all' && (
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={fastTravelQuery}
                    onChange={(e) => setFastTravelQuery(e.target.value)}
                    placeholder="Filter planet or star system..."
                    aria-label="Filter destination planets"
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-800 bg-[#0a0f1c] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/65"
                  />
                  {fastTravelQuery && (
                    <button
                      type="button"
                      onClick={() => setFastTravelQuery('')}
                      aria-label="Clear planet filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Camera Trajectory Easing Curve & Particle Effects */}
              <div className="pt-1.5 border-t border-slate-800/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <svg
                      width="48"
                      height="20"
                      viewBox="0 0 48 20"
                      aria-hidden="true"
                      className="shrink-0 rounded border border-slate-800/90 bg-[#050811]"
                    >
                      <line
                        x1="2"
                        y1="5"
                        x2="46"
                        y2="5"
                        stroke="rgba(148,163,184,0.18)"
                        strokeWidth="0.8"
                        strokeDasharray="1.5 2"
                      />
                      <line
                        x1="2"
                        y1="18"
                        x2="46"
                        y2="5"
                        stroke="rgba(148,163,184,0.22)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                      <path
                        d={activeEasingSparklinePath}
                        fill="none"
                        stroke={activeEasingPreset.accentHex}
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] font-medium text-slate-200 truncate">
                          Easing · {isCameraSpringCustomized ? 'Custom Spring' : activeEasingPreset.label}
                        </span>
                        {effectiveCameraSpring.usePhysicsIntegrator && (
                          <span className="font-mono-tabular text-[9px] text-emerald-300/90 shrink-0">
                            ζ {activeEasingSpringMetrics.dampingRatio.toFixed(2)} · k{' '}
                            {Math.round(effectiveCameraSpring.stiffness)}
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-slate-500 truncate">
                        {isCameraSpringCustomized
                          ? `k ${Math.round(effectiveCameraSpring.stiffness)} · c ${effectiveCameraSpring.damping.toFixed(1)} · ${springRegimeMeta.label}`
                          : activeEasingPreset.description}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setFastTravelOpen(false);
                        setCameraSpringOpen(true);
                      }}
                      title="Open spring stiffness and damping sliders"
                      className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                        isCameraSpringCustomized
                          ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-100'
                          : 'border-slate-800 bg-[#0a0f1c] text-slate-300 hover:text-white hover:border-slate-600'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Tune</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={showTrajectoryParticles}
                      onClick={() => onToggleSetting('showTrajectoryParticles')}
                      title="Toggle camera trajectory stardust & velocity filaments during flights"
                      className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                        showTrajectoryParticles
                          ? 'border-sky-400/55 bg-sky-500/18 text-sky-100'
                          : 'border-slate-800 bg-[#0a0f1c] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{showTrajectoryParticles ? 'On' : 'Off'}</span>
                    </button>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Camera transition easing curve"
                  className="grid grid-cols-3 gap-1"
                >
                  {CAMERA_EASING_PRESETS.map((preset) => {
                    const active = preset.id === cameraEasingCurve && !isCameraSpringCustomized;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateSettings({
                            cameraEasingCurve: preset.id,
                            cameraSpringStiffness: null,
                            cameraSpringDamping: null,
                          })
                        }
                        title={`${preset.label}: ${preset.description}`}
                        className={`px-1.5 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer truncate border ${
                          active
                            ? 'bg-sky-500/20 text-white border-sky-400/60'
                            : 'bg-[#0a0f1c] text-slate-400 border-slate-800/90 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        {preset.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Destination List (Star Systems + Planets) */}
            <div className="max-h-[260px] sm:max-h-[300px] overflow-y-auto orrery-scroll divide-y divide-slate-800/70">
              {fastTravelScope === 'all' && visibleFastTravelSystems.length > 0 && (
                <div className="px-3 py-2 bg-[#070c16]/90 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    <span>Star Systems · Interstellar Jump</span>
                    <span className="font-mono-tabular text-slate-500">
                      {visibleFastTravelSystems.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {visibleFastTravelSystems.map((sysDest) => (
                      <button
                        key={sysDest.systemId}
                        type="button"
                        onClick={() => {
                          setFastTravelOpen(false);
                          setFastTravelQuery('');
                          onFastTravel(sysDest.systemId, null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer group ${
                          sysDest.isActiveSystem
                            ? 'border-sky-400/45 bg-sky-500/12 text-white'
                            : 'border-slate-800/90 bg-[#0b1222] hover:border-sky-400/50 hover:bg-sky-500/12 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25"
                            style={{ backgroundColor: sysDest.starColorHex }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold text-white truncate">
                                {sysDest.systemName}
                              </span>
                              {sysDest.isActiveSystem && (
                                <span className="font-mono-tabular text-[9px] text-sky-300 shrink-0">
                                  Current
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {sysDest.spectralOrClass} · {sysDest.planetCount} planets
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono-tabular">
                          <span className="text-[11px] font-medium text-sky-300">
                            {sysDest.isActiveSystem
                              ? 'Overview'
                              : formatLightYears(sysDest.distanceFromActiveLy)}
                          </span>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-slate-600 group-hover:text-sky-300 transition-colors"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {visibleFastTravelDestinations.length === 0 ? (
                visibleFastTravelSystems.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-400">
                    No destination systems or planets match "{fastTravelQuery}".
                  </div>
                ) : null
              ) : (
                visibleFastTravelDestinations.map((dest) => {
                  const isCurrentFocus =
                    dest.systemId === system.id && focusedBodyId === dest.planetId;
                  return (
                    <button
                      key={dest.key}
                      type="button"
                      onClick={() => {
                        setFastTravelOpen(false);
                        setFastTravelQuery('');
                        onFastTravel(dest.systemId, dest.planetId);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2 text-left transition-colors cursor-pointer group ${
                        isCurrentFocus
                          ? 'bg-sky-500/15 text-white'
                          : 'hover:bg-slate-800/65 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/20"
                          style={{ backgroundColor: dest.swatchColor }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-white truncate">
                              {dest.planetName}
                            </span>
                            {dest.isHabitableZone && (
                              <span className="font-mono-tabular text-[9px] font-semibold text-emerald-300 shrink-0">
                                HZ
                              </span>
                            )}
                            {isCurrentFocus && (
                              <span className="font-mono-tabular text-[9px] text-sky-300 shrink-0">
                                Focused
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {fastTravelScope === 'all' && (
                              <span className="text-slate-300 font-medium">
                                {dest.systemShortLabel} ·{' '}
                              </span>
                            )}
                            <span>{dest.planetType}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right font-mono-tabular">
                          <div className="text-[11px] font-medium text-sky-300">
                            {formatFastTravelDistanceAU(dest.semiMajorAxisAU)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatFastTravelPeriod(dest.orbitalPeriodDays)}
                          </div>
                        </div>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-slate-600 group-hover:text-sky-300 transition-colors shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Planetary Orbital Path Color Picker Popover (unclipped above the dock) */}
      {orbitColorsOpen && !dockCollapsed && (
        <div className="flex justify-end mb-2 px-0.5">
          <div
            ref={orbitColorsPopoverRef}
            role="dialog"
            aria-label="Planetary orbital path color customization"
            className="pointer-events-auto w-[min(430px,calc(100vw-1.5rem))] rounded-xl border border-cyan-400/45 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold text-white truncate">
                    Orbital Path Colors
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    {system.shortLabel} · Customize orbit ellipses &amp; swept trails
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOrbitColorsOpen(false)}
                aria-label="Close orbital path color picker"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick System Actions */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-800/80 bg-slate-900/50">
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {customizedOrbitCount > 0
                  ? `${customizedOrbitCount} of ${system.planets.length} customized`
                  : `${system.planets.length} planetary orbits`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoContrastOrbitColors}
                  title="Assign distinct high-contrast orbit colors to every planet in this system"
                  className="flex items-center gap-1 px-2 py-1 rounded-md border border-cyan-500/40 bg-cyan-500/12 hover:bg-cyan-500/22 text-[10px] font-medium text-cyan-200 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>Auto-Contrast</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetSystemOrbitColors}
                  disabled={customizedOrbitCount === 0}
                  title="Reset all orbit colors in this system to default"
                  className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-medium transition-colors ${
                    customizedOrbitCount > 0
                      ? 'border-slate-700 bg-slate-900/90 text-slate-200 hover:text-white hover:border-slate-600 cursor-pointer'
                      : 'border-slate-800/70 bg-slate-900/40 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Per-Planet Color Controls */}
            <div className="max-h-[256px] overflow-y-auto orrery-scroll divide-y divide-slate-800/70">
              {system.planets.map((planet) => {
                const activeHex = resolveOrbitColorHex(planet, orbitColors);
                const isCustom = hasCustomOrbitColor(planet, orbitColors);
                const activeColorTooltip = buildActivePlanetOrbitColorTooltipSpec(
                  planet,
                  activeHex,
                  isCustom
                );
                return (
                  <div
                    key={planet.id}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2 hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ColorTooltip spec={activeColorTooltip} placement="top" delayMs={80}>
                        <label
                          className="relative w-6 h-6 rounded-md border border-slate-600/80 overflow-hidden shrink-0 cursor-pointer ring-1 ring-white/10 hover:ring-cyan-400/60 transition-shadow"
                          style={{ backgroundColor: activeHex }}
                        >
                          <input
                            type="color"
                            value={activeHex}
                            aria-label={`${planet.name} orbital path color`}
                            onChange={(e) => handleSetPlanetOrbitColor(planet.id, e.target.value)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </label>
                      </ColorTooltip>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-medium text-slate-100 truncate">
                            {planet.name}
                          </span>
                          {planet.inHabitableZone && (
                            <span className="font-mono-tabular text-[9px] font-semibold text-emerald-300 shrink-0">
                              HZ
                            </span>
                          )}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-slate-400 uppercase">
                          {activeHex}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ORBIT_COLOR_SWATCHES.slice(0, 8).map((swatch) => {
                        const selected = activeHex === swatch.hex;
                        const swatchTooltip = buildOrbitSwatchTooltipSpec(
                          swatch,
                          planet.name,
                          selected
                        );
                        return (
                          <ColorTooltip
                            key={swatch.hex}
                            spec={swatchTooltip}
                            placement="top"
                            delayMs={70}
                          >
                            <button
                              type="button"
                              onClick={() => handleSetPlanetOrbitColor(planet.id, swatch.hex)}
                              aria-label={`Set ${planet.name} orbit color to ${swatch.label} (${swatch.hex})`}
                              className={`w-4 h-4 rounded-sm transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                selected
                                  ? 'ring-2 ring-white scale-110'
                                  : 'ring-1 ring-white/15 hover:scale-110'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          </ColorTooltip>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleResetPlanetOrbitColor(planet.id)}
                        disabled={!isCustom}
                        aria-label={`Reset ${planet.name} orbit color to default`}
                        title={isCustom ? 'Reset to default color' : 'Using default color'}
                        className={`ml-1 p-1 rounded border transition-colors ${
                          isCustom
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer'
                            : 'border-transparent text-slate-700 cursor-default'
                        }`}
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer: Orbit Trail Fading, Depth Fade & Share Orbit Path */}
            <div className="divide-y divide-slate-800/80 border-t border-slate-800/90 bg-slate-950/70">
              <div className="px-3.5 py-2.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-200">
                        Orbit Trail Fading
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-16 rounded-full bg-slate-900 overflow-hidden flex items-center justify-end"
                      >
                        <span
                          className="h-full rounded-full block"
                          style={{
                            width: `${Math.round(trailLengthFraction * 100)}%`,
                            background: fadeOrbit
                              ? `linear-gradient(90deg, rgba(56,189,248,${(1 - trailFadeStrength) * 0.25}) 0%, rgba(56,189,248,0.95) 100%)`
                              : 'rgba(148,163,184,0.45)',
                          }}
                        />
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">
                      Taper older swept trail &amp; orbit segments smoothly (Shift+O)
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={fadeOrbit}
                    onClick={() => onToggleSetting('fadeOrbit')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
                      fadeOrbit
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {fadeOrbit ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Trail Fading Presets */}
                <div className="grid grid-cols-4 gap-1" role="group" aria-label="Orbit trail fading presets">
                  {ORBIT_TRAIL_FADE_PRESETS.map((preset) => {
                    const isActive =
                      fadeOrbit === preset.fadeOrbit &&
                      Math.abs(trailFadeStrength - preset.fadeStrength) < 0.04 &&
                      Math.abs(trailLengthFraction - preset.lengthFraction) < 0.04;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isActive}
                        title={preset.description}
                        onClick={() =>
                          onUpdateSettings({
                            showTrails: true,
                            fadeOrbit: preset.fadeOrbit,
                            trailFadeStrength: preset.fadeStrength,
                            trailLengthFraction: preset.lengthFraction,
                          })
                        }
                        className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'border-cyan-400/65 bg-cyan-500/20 text-cyan-100'
                            : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Fade Decay & Trail Length Sliders */}
                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <label htmlFor="orbit-trail-fade-strength" className="text-slate-400">
                        Fade Decay
                      </label>
                      <span className="font-mono-tabular text-cyan-300">
                        {Math.round(trailFadeStrength * 100)}%
                      </span>
                    </div>
                    <input
                      id="orbit-trail-fade-strength"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(trailFadeStrength * 100)}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value) / 100;
                        onUpdateSettings({
                          showTrails: true,
                          fadeOrbit: nextVal > 0.02,
                          trailFadeStrength: nextVal,
                        });
                      }}
                      className="w-full h-1 accent-cyan-400 bg-slate-800 rounded cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <label htmlFor="orbit-trail-length-fraction" className="text-slate-400">
                        Trail Length
                      </label>
                      <span className="font-mono-tabular text-cyan-300">
                        {Math.round(trailLengthFraction * 100)}%
                      </span>
                    </div>
                    <input
                      id="orbit-trail-length-fraction"
                      type="range"
                      min={25}
                      max={100}
                      step={1}
                      value={Math.round(trailLengthFraction * 100)}
                      onChange={(e) => {
                        onUpdateSettings({
                          showTrails: true,
                          trailLengthFraction: Number(e.target.value) / 100,
                        });
                      }}
                      className="w-full h-1 accent-cyan-400 bg-slate-800 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-200">Depth Fade</span>
                    <span
                      aria-hidden="true"
                      className="h-1 w-14 rounded-full"
                      style={{
                        background: depthFadeTrails
                          ? 'linear-gradient(90deg, rgba(14,165,233,0.95) 0%, rgba(14,165,233,0.16) 100%)'
                          : 'rgba(148,163,184,0.35)',
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    Attenuate distant 3D trail &amp; orbit portions by camera depth (Shift+D)
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={depthFadeTrails}
                  onClick={() => onToggleSetting('depthFadeTrails')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
                    depthFadeTrails
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {depthFadeTrails ? 'On' : 'Off'}
                </button>
              </div>

              {(onCopyOrbitPathUrl || onOpenOrbitPathShareQr) && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#070c18]">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-cyan-200">Share Orbit Path</div>
                    <p className="text-[10px] text-slate-400 truncate">
                      Copy deep-link with epoch, visual layers &amp; orbit colors
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onCopyOrbitPathUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await onCopyOrbitPathUrl();
                          if (ok) {
                            setOrbitPathCopied(true);
                            if (orbitPathCopyTimerRef.current !== null) {
                              window.clearTimeout(orbitPathCopyTimerRef.current);
                            }
                            orbitPathCopyTimerRef.current = window.setTimeout(
                              () => setOrbitPathCopied(false),
                              2200
                            );
                          }
                        }}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                          orbitPathCopied
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-cyan-500/18 border-cyan-400/55 text-cyan-100 hover:bg-cyan-500/28'
                        }`}
                      >
                        {orbitPathCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    )}
                    {onOpenOrbitPathShareQr && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrbitColorsOpen(false);
                          onOpenOrbitPathShareQr();
                        }}
                        title="Share Orbit Path via QR Code & JSON"
                        aria-label="Share Orbit Path via QR Code"
                        className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-700 bg-slate-900 text-slate-200 hover:text-white hover:border-cyan-400/50 transition-colors cursor-pointer"
                      >
                        <QrCode className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                        <span>QR</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Orbit Speed Presets Popover (unclipped above the dock) */}
      {speedPresetsOpen && !dockCollapsed && (
        <div className="flex justify-start mb-2 px-0.5">
          <div
            ref={speedPresetsPopoverRef}
            role="dialog"
            aria-label="Orbit speed presets"
            className="pointer-events-auto w-[min(420px,calc(100vw-1.5rem))] rounded-xl border border-cyan-400/50 bg-[#0a0f1c]/98 text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90 bg-[#070b14]">
              <div className="flex items-center gap-2 min-w-0">
                <Gauge className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold text-white truncate">
                    Orbit Speed Presets
                  </h3>
                  <p className="text-[10px] text-slate-400 truncate">
                    {system.shortLabel} · Curated &amp; period-synced orbital rates
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleFlipDirection}
                  aria-label="Toggle orbital direction forward or reverse"
                  className={`px-2 py-1 rounded-md text-[10px] font-mono-tabular border transition-colors cursor-pointer ${
                    direction < 0
                      ? 'bg-amber-500/18 border-amber-400/55 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {direction < 0 ? 'Reverse' : 'Forward'}
                </button>
                <button
                  type="button"
                  onClick={() => setSpeedPresetsOpen(false)}
                  aria-label="Close orbit speed presets"
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-[320px] overflow-y-auto orrery-scroll p-3 space-y-3">
              {/* System-Synchronized Orbit Loops */}
              {systemSyncedSpeedPresets.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-medium text-cyan-300">
                    System-Synced Orbits
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {systemSyncedSpeedPresets.map((preset) => {
                      const isSelected = activeSpeedPreset?.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            onChangeTimeScale(preset.daysPerSec * direction);
                            setSpeedPresetsOpen(false);
                          }}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-800 bg-[#070b14] text-slate-200 hover:border-cyan-500/45 hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-semibold truncate">
                              {preset.label}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-cyan-300 shrink-0">
                              {preset.cadenceLabel}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {preset.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Grouped Standard Orbital Speed Presets */}
              {(
                [
                  { id: 'precision', title: 'Precision & Eclipses' },
                  { id: 'planetary', title: 'Inner & Planetary Orbits' },
                  { id: 'deep-time', title: 'Outer Giants & Deep Time' },
                ] as Array<{ id: OrbitSpeedPreset['group']; title: string }>
              ).map((group) => {
                const items = ORBIT_SPEED_PRESETS.filter((p) => p.group === group.id);
                return (
                  <div key={group.id} className="space-y-1.5">
                    <div className="text-[10.5px] font-medium text-slate-400">{group.title}</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {items.map((preset) => {
                        const isSelected = activeSpeedPreset?.id === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isSelected}
                            title={`${preset.label} — ${preset.description}`}
                            onClick={() => {
                              onChangeTimeScale(preset.daysPerSec * direction);
                              setSpeedPresetsOpen(false);
                            }}
                            className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-cyan-400/70 bg-cyan-500/20 text-white'
                                : 'border-slate-800 bg-[#070b14] text-slate-200 hover:border-slate-600 hover:bg-slate-900'
                            }`}
                          >
                            <div className="text-[11px] font-semibold truncate">
                              {preset.label}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-cyan-300/90 mt-0.5">
                              {preset.cadenceLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Fast Travel Camera Transit Indicator */}
      {fastTravelTransit && !fastTravelOpen && (
        <div className="flex justify-center mb-1.5 px-2">
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-lg border border-sky-400/50 bg-[#0a0f1c]/95 text-xs text-slate-100 shadow-lg hud-status-pill-enter"
          >
            <Navigation className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: fastTravelTransit.swatchColor }}
            />
            <span className="font-medium whitespace-nowrap">
              {fastTravelTransit.isInterstellar && fastTravelTransit.fromSystemShortLabel
                ? `Interstellar transit: ${fastTravelTransit.fromSystemShortLabel} → ${fastTravelTransit.planetName}`
                : `Fast traveling to ${fastTravelTransit.planetName}`}
            </span>
            <span className="hidden sm:inline text-[11px] text-slate-400 font-mono-tabular">
              {fastTravelTransit.isInterstellar &&
              typeof fastTravelTransit.distanceLy === 'number' &&
              fastTravelTransit.distanceLy > 0
                ? `· ${formatLightYears(fastTravelTransit.distanceLy)}`
                : `· ${fastTravelTransit.systemShortLabel}`}
              {fastTravelTransit.easingLabel ? ` · ${fastTravelTransit.easingLabel}` : ''}
            </span>
          </div>
        </div>
      )}

      {(webXrStatus.errorMessage || webXrStatus.noticeMessage) && (
        <div className="flex justify-center mb-1.5 px-2">
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-2 max-w-xl px-3 py-1.5 rounded-lg border border-violet-500/45 bg-[#0a0f1c]/95 text-xs text-slate-200 shadow-lg"
          >
            <Glasses className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
            <span className="leading-snug">
              {webXrStatus.errorMessage ?? webXrStatus.noticeMessage}
            </span>
            {onOpenXrGuide && (
              <button
                type="button"
                onClick={() => {
                  onDismissVrNotice();
                  onOpenXrGuide();
                }}
                className="px-2 py-1 rounded-md border border-cyan-500/45 bg-cyan-500/12 hover:bg-cyan-500/22 text-[11px] font-medium text-cyan-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Setup Guide
              </button>
            )}
            <button
              type="button"
              onClick={onDismissVrNotice}
              aria-label="Dismiss XR status message"
              className="p-0.5 rounded text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden">
      <div
        className={`pb-1.5 sm:pb-2 hud-dock-spring ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
      {/* Collapse / Expand Tab */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleDockCollapsed}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 border-slate-800/90 bg-[#0a0f1c]/95 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap hud-btn-interactive"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main Dock Container */}
      <div className="pointer-events-auto rounded-xl border border-slate-800/90 bg-[#0a0f1c]/95 px-2.5 sm:px-3.5 py-2 sm:py-2.5 shadow-2xl space-y-2 max-h-[44dvh] sm:max-h-[52dvh] lg:max-h-none overflow-y-auto lg:overflow-visible orrery-scroll hud-shimmer-panel">
        {/* Row 1: Body Quick-Focus Strip + Camera View Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto orrery-scroll pb-0.5 w-full sm:w-auto sm:flex-1 min-w-0">
            <button
              type="button"
              onClick={onResetOverview}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                focusedBodyId === null
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                  : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onFocusSun) {
                  onFocusSun();
                } else {
                  onSelectBody(system.star.id);
                }
              }}
              title="Focus camera directly on the Sun (Sol)"
              aria-label="Focus camera on the Sun"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                system.id === 'solar' &&
                focusedBodyId === 'sol' &&
                !displaySettings.galaxyView &&
                !displaySettings.starClusterView
                  ? 'bg-amber-500/22 text-amber-100 border border-amber-400/65'
                  : 'bg-amber-500/10 text-amber-200 border border-amber-500/35 hover:bg-amber-500/20 hover:border-amber-400/55'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>Focus Sun</span>
            </button>

            <button
              ref={fastTravelBtnRef}
              type="button"
              aria-expanded={fastTravelOpen}
              aria-haspopup="dialog"
              onClick={() => {
                setOrbitColorsOpen(false);
                setCameraSpringOpen(false);
                setFastTravelOpen((open) => !open);
              }}
              title="Fast Travel to a destination planet with smooth centered camera transition"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                fastTravelOpen || fastTravelTransit
                  ? 'bg-sky-500/22 text-sky-100 border border-sky-400/60'
                  : 'bg-sky-500/10 text-sky-200 border border-sky-500/35 hover:bg-sky-500/20 hover:border-sky-400/55'
              }`}
            >
              <Navigation className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              <span>{fastTravelTransit ? 'Traveling...' : 'Fast Travel'}</span>
            </button>

            <div className="w-px h-4 bg-slate-800 shrink-0 mx-0.5" />

            {bodies.map((body) => {
              const active = focusedBodyId === body.id;
              const matchTier = discoveryMode ? discoveryMatchIds?.[body.id] : undefined;
              const isDimmed = discoveryMode && body.kind !== 'star' && !matchTier && !active;
              const orbitHex =
                body.kind === 'star'
                  ? body.swatchColor
                  : resolveOrbitColorHex(body, orbitColors);
              const bodyTooltipSpec = buildBodyColorTooltipSpec(
                body,
                orbitHex,
                body.kind === 'star' ? system.starTempK : undefined
              );
              const bodyBtnClass = active
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60'
                : matchTier === 'earth-like'
                  ? 'bg-emerald-500/15 text-emerald-100 border border-emerald-400/60 hover:bg-emerald-500/25'
                  : matchTier === 'hz-exomoon'
                    ? 'bg-sky-500/15 text-sky-100 border border-sky-400/55 hover:bg-sky-500/25'
                    : matchTier === 'hz-edge'
                      ? 'bg-amber-500/15 text-amber-100 border border-amber-400/55 hover:bg-amber-500/25'
                      : isDimmed
                        ? 'bg-slate-900/50 text-slate-400 border border-slate-800/70 opacity-45 hover:opacity-90 hover:text-white'
                        : 'bg-slate-900/70 text-slate-300 border border-slate-800/80 hover:border-slate-700 hover:text-white';
              return (
                <ColorTooltip key={body.id} spec={bodyTooltipSpec} placement="top" delayMs={140}>
                  <button
                    type="button"
                    onClick={() => onSelectBody(body.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${bodyBtnClass}`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: body.swatchColor }}
                    />
                    <span>{body.name.replace('TRAPPIST-1 ', 'T1-').replace('Kepler-186 ', 'K186-').replace('55 Cancri ', '55 Cnc ')}</span>
                    {matchTier && (
                      <span
                        className={`font-mono-tabular text-[10px] ${
                          matchTier === 'earth-like'
                            ? 'text-emerald-300'
                            : matchTier === 'hz-exomoon'
                              ? 'text-sky-300'
                              : 'text-amber-300'
                        }`}
                      >
                        HZ
                      </span>
                    )}
                  </button>
                </ColorTooltip>
              );
            })}
          </div>

          <div className="hidden sm:block w-px h-5 bg-slate-800 shrink-0" />

          {/* Camera Perspective Selector + Immersive WebXR VR Mode Toggle */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto shrink-0 flex-wrap sm:flex-nowrap">
            <div
              role="group"
              aria-label="Camera perspective"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              {CAMERA_VIEW_MODES.map((mode) => {
                const active = cameraViewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onChangeCameraViewMode(mode.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            <button
              ref={cameraSpringBtnRef}
              type="button"
              aria-expanded={cameraSpringOpen}
              aria-haspopup="dialog"
              onClick={() => {
                setFastTravelOpen(false);
                setOrbitColorsOpen(false);
                setLightingFineTuneOpen(false);
                setCameraSpringOpen((open) => !open);
              }}
              title="Adjust camera transition spring stiffness and deceleration damping"
              className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                cameraSpringOpen || isCameraSpringCustomized
                  ? 'bg-emerald-500/20 border-emerald-400/65 text-emerald-200'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
              <span className="hidden md:inline">Spring</span>
              {isCameraSpringCustomized && (
                <span className="font-mono-tabular text-[10px] text-emerald-300">
                  ζ{activeEasingSpringMetrics.dampingRatio.toFixed(1)}
                </span>
              )}
            </button>

            {onToggleOrbitSnap && (
              <button
                type="button"
                onClick={onToggleOrbitSnap}
                aria-pressed={orbitSnap}
                title="Lock camera distance relative to focused body's semi-major axis (Shift+M)"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  orbitSnap
                    ? 'bg-cyan-500/20 border-cyan-400/65 text-cyan-200'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span className="hidden md:inline">Orbit Snap</span>
                <span className="md:hidden">Snap</span>
              </button>
            )}

            {onToggleAutoAnimateTransitions && (
              <button
                type="button"
                onClick={onToggleAutoAnimateTransitions}
                aria-pressed={autoAnimateTransitions}
                title="Auto-animate smooth orbital camera transitions across every body in this system"
                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  autoAnimateTransitions
                    ? 'bg-indigo-500/25 border-indigo-400/70 text-indigo-100'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                {autoAnimateTransitions ? (
                  <Pause className="w-3 h-3 text-indigo-300" />
                ) : (
                  <Sparkles className="w-3 h-3 text-cyan-300" />
                )}
                <span className="hidden md:inline">Auto Orbit</span>
                <span className="md:hidden">Auto</span>
              </button>
            )}

            {eclipseDilatedSpeed !== null && isPlaying && (
              <span
                title="Playback automatically slowed for live eclipse viewing"
                className="px-2 py-1 rounded-lg border border-amber-400/50 bg-amber-500/15 text-[10.5px] font-mono-tabular text-amber-200 whitespace-nowrap shrink-0"
              >
                Eclipse {Math.abs(eclipseDilatedSpeed).toFixed(2)} d/s
              </span>
            )}

            <button
              type="button"
              onClick={onToggleVrMode}
              disabled={webXrStatus.isTransitioning}
              aria-pressed={isVrActive}
              title={
                isVrActive
                  ? `Exit immersive WebXR VR view of ${system.name}`
                  : webXrStatus.support === 'supported'
                    ? `Enter immersive WebXR VR view of ${system.name}`
                    : 'Toggle immersive WebXR VR mode (requires WebXR headset)'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                isVrActive
                  ? 'bg-violet-500/25 border-violet-400/70 text-violet-100'
                  : webXrStatus.support === 'supported'
                    ? 'bg-violet-500/12 border-violet-500/45 text-violet-200 hover:bg-violet-500/22 hover:border-violet-400/60'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <Glasses
                className={`w-3.5 h-3.5 shrink-0 ${
                  isVrActive
                    ? 'text-violet-200'
                    : webXrStatus.support === 'supported'
                      ? 'text-violet-300'
                      : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>{webXrStatus.isTransitioning && isVrActive ? 'VR...' : 'VR Mode'}</span>
              {!(webXrStatus.isTransitioning && isVrActive) && (
                <span
                  className={`font-mono-tabular ${
                    isVrActive
                      ? 'text-violet-200'
                      : webXrStatus.support === 'supported'
                        ? 'text-violet-300'
                        : 'text-slate-500'
                  }`}
                >
                  {isVrActive ? 'On' : 'Off'}
                </span>
              )}
            </button>

            {/* Augmented Reality Passthrough Mode (Google Android XR, Meta Quest, Apple visionOS) */}
            <button
              type="button"
              onClick={onToggleArMode}
              disabled={webXrStatus.isTransitioning}
              aria-pressed={isArActive}
              title={
                isArActive
                  ? `Exit Augmented Reality passthrough view of ${system.name}`
                  : webXrStatus.arSupport === 'supported'
                    ? `Place ${system.name} in your room via WebXR AR Passthrough (Google XR · Meta Quest · Apple visionOS)`
                    : 'Enter Augmented Reality passthrough (Google Android XR, Meta Quest, Apple visionOS)'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                isArActive
                  ? 'bg-emerald-500/25 border-emerald-400/75 text-emerald-100'
                  : webXrStatus.arSupport === 'supported'
                    ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-200 hover:bg-emerald-500/22 hover:border-emerald-400/60'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <Scan
                className={`w-3.5 h-3.5 shrink-0 ${
                  isArActive
                    ? 'text-emerald-200'
                    : webXrStatus.arSupport === 'supported'
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>{webXrStatus.isTransitioning && isArActive ? 'AR...' : 'AR Mode'}</span>
              {!(webXrStatus.isTransitioning && isArActive) && (
                <span
                  className={`font-mono-tabular ${
                    isArActive
                      ? 'text-emerald-200'
                      : webXrStatus.arSupport === 'supported'
                        ? 'text-emerald-300'
                        : 'text-slate-500'
                  }`}
                >
                  {isArActive ? 'On' : 'Off'}
                </span>
              )}
            </button>

            {/* Augmented Reality Spatial Hub & Platform Settings */}
            <div className="relative shrink-0">
              <button
                ref={arHubBtnRef}
                type="button"
                onClick={() => {
                  setFastTravelOpen(false);
                  setOrbitColorsOpen(false);
                  setVrEnvOpen(false);
                  setArHubOpen((o) => !o);
                }}
                aria-expanded={arHubOpen}
                aria-haspopup="dialog"
                title={`Augmented Reality Spatial settings — Google Android XR, Meta Quest & Apple visionOS (${activeArScalePreset.label})`}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  isArActive || arHubOpen
                    ? 'bg-emerald-500/18 border-emerald-400/60 text-emerald-100'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <Box className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>AR Spatial</span>
                <ChevronUp
                  className={`w-3 h-3 text-slate-400 transition-transform ${
                    arHubOpen ? '' : 'rotate-180'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {arHubOpen && (
                <div
                  ref={arHubPopoverRef}
                  role="dialog"
                  aria-label="Augmented Reality Spatial Platforms and Tabletop Settings"
                  className="absolute bottom-full right-0 mb-2.5 z-40 w-[340px] sm:w-[396px] max-w-[92vw] rounded-xl border border-slate-800 bg-[#0a0f1c] text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
                >
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90">
                    <div className="min-w-0">
                      <h3 className="font-display text-xs font-semibold text-white">
                        Spatial AR Passthrough
                      </h3>
                      <p className="text-[10px] text-slate-400 truncate">
                        Detected: {getXrPlatformLabel(webXrStatus.platform)}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[10px] text-emerald-300 shrink-0">
                      {isArActive
                        ? webXrStatus.arSurfacePlaced
                          ? 'Anchored'
                          : 'Passthrough Live'
                        : webXrStatus.arSupport === 'supported'
                          ? 'WebXR Ready'
                          : 'Standby'}
                    </span>
                  </div>

                  {/* Supported XR Platforms */}
                  <div className="px-3.5 py-2.5 border-b border-slate-800/80 space-y-2">
                    <div className="text-[10px] font-medium text-slate-400">
                      Spatial Platform Support
                    </div>
                    <div className="divide-y divide-slate-800/70 text-[10.5px]">
                      <div className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-100">Google Android XR</div>
                          <div className="text-[9.5px] text-slate-400">
                            WebXR Passthrough · Hit-Test Anchors · Hand Tracking
                          </div>
                        </div>
                        <span
                          className={`font-mono-tabular text-[10px] shrink-0 ${
                            webXrStatus.platform === 'google-xr'
                              ? 'text-emerald-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {webXrStatus.platform === 'google-xr' ? 'Detected' : 'Ready'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-100">Meta Quest</div>
                          <div className="text-[9.5px] text-slate-400">
                            Full-Color Passthrough · Plane Detection · Controllers
                          </div>
                        </div>
                        <span
                          className={`font-mono-tabular text-[10px] shrink-0 ${
                            webXrStatus.platform === 'meta-quest'
                              ? 'text-emerald-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {webXrStatus.platform === 'meta-quest' ? 'Detected' : 'Ready'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-100">Apple visionOS</div>
                          <div className="text-[9.5px] text-slate-400">
                            WebXR Gaze-Pinch + Native Quick Look (.USDZ)
                          </div>
                        </div>
                        <span
                          className={`font-mono-tabular text-[10px] shrink-0 ${
                            webXrStatus.platform === 'apple-vision-os'
                              ? 'text-emerald-300'
                              : 'text-cyan-300'
                          }`}
                        >
                          {webXrStatus.platform === 'apple-vision-os'
                            ? 'Detected'
                            : 'XR + USDZ'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Physical Tabletop Scale Presets */}
                  <div className="px-3.5 py-2.5 border-b border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-medium text-slate-300">Physical Orrery Scale</span>
                      <span className="font-mono-tabular text-emerald-300">
                        {activeArScalePreset.diameterMeters.toFixed(2)} m
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {AR_SCALE_PRESETS.map((preset) => {
                        const active = arScalePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => onUpdateSettings({ arScalePreset: preset.id })}
                            aria-pressed={active}
                            className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100'
                                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                            }`}
                          >
                            {preset.id === 'tabletop'
                              ? 'Tabletop'
                              : preset.id === 'studio'
                                ? 'Studio'
                                : 'Room-Scale'}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[9.5px] text-slate-400 leading-snug">
                      {activeArScalePreset.description}
                    </p>
                  </div>

                  {/* Headset Quality Mode (Smooth default vs Full) */}
                  <div className="px-3.5 py-2 border-b border-slate-800/80 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-200">
                        Headset Quality
                      </div>
                      <div className="text-[9.5px] text-slate-400">
                        Smooth hides heavy overlays &amp; caps textures at 2048 px in VR/AR
                      </div>
                    </div>
                    <div
                      role="group"
                      aria-label="Headset quality mode"
                      className="flex items-center gap-1 shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ headsetQuality: 'smooth' })}
                        aria-pressed={headsetQuality === 'smooth'}
                        className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                          headsetQuality === 'smooth'
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Smooth
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ headsetQuality: 'full' })}
                        aria-pressed={headsetQuality === 'full'}
                        className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                          headsetQuality === 'full'
                            ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Full
                      </button>
                    </div>
                  </div>

                  {/* Surface Hit-Test Placement Toggle */}
                  <div className="px-3.5 py-2 border-b border-slate-800/80 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-200">
                        Surface Hit-Test Reticle
                      </div>
                      <div className="text-[9.5px] text-slate-400">
                        Tap or pinch detected tabletop/floor planes to anchor system
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSetting('arHitTestPlacement')}
                      aria-pressed={arHitTestPlacement}
                      className={`px-2.5 py-1 rounded-md border text-[10px] font-mono-tabular font-medium shrink-0 transition-colors cursor-pointer ${
                        arHitTestPlacement
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {arHitTestPlacement ? 'On' : 'Off'}
                    </button>
                  </div>

                  {/* Actions: Enter WebXR AR & Launch Apple visionOS USDZ Quick Look */}
                  <div className="p-3 bg-[#070b14]/80 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setArHubOpen(false);
                        onToggleArMode();
                      }}
                      disabled={webXrStatus.isTransitioning}
                      className={`w-full min-h-[38px] flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                        isArActive
                          ? 'bg-rose-500/18 border-rose-400/60 text-rose-100 hover:bg-rose-500/25'
                          : 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100 hover:bg-emerald-500/30'
                      }`}
                    >
                      <Scan className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isArActive
                          ? 'Exit AR Passthrough Session'
                          : displaySettings.galaxyView
                            ? 'Enter WebXR AR (Galaxy Map)'
                            : `Enter WebXR AR (${system.shortLabel})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={onLaunchUsdzAr}
                      disabled={usdzExporting}
                      title="Export and open an Apple visionOS / iOS Spatial AR Quick Look (.usdz) package of the active star system or galaxy map"
                      className="w-full min-h-[36px] flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/18 text-[11px] font-medium text-cyan-200 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {usdzExporting
                          ? 'Packaging Apple visionOS .USDZ...'
                          : displaySettings.galaxyView
                            ? 'Open Galaxy Map in visionOS (.USDZ)'
                            : 'Open Apple visionOS Quick Look (.USDZ)'}
                      </span>
                    </button>

                    {onOpenXrGuide && (
                      <button
                        type="button"
                        onClick={() => {
                          setArHubOpen(false);
                          onOpenXrGuide();
                        }}
                        className="w-full min-h-[34px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:border-slate-700 hover:text-white text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
                      >
                        <Glasses className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
                        <span>VR, AR &amp; visionOS Setup Guide</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* VR Celestial Office Background Environment Selector */}
            <div className="relative shrink-0">
              <button
                ref={vrEnvBtnRef}
                type="button"
                onClick={() => {
                  setFastTravelOpen(false);
                  setOrbitColorsOpen(false);
                  setArHubOpen(false);
                  setVrEnvOpen((o) => !o);
                }}
                aria-expanded={vrEnvOpen}
                aria-haspopup="dialog"
                title={`Choose VR Celestial Office background environment (${activeVrEnvPreset.name} · Shift+V to cycle)`}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  vrEnvironment !== 'deep-space' || vrEnvOpen
                    ? 'bg-violet-500/18 border-violet-400/60 text-violet-100'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: activeVrEnvPreset.accentHex }}
                  aria-hidden="true"
                />
                <span>VR Office</span>
                <span className="hidden md:inline font-mono-tabular text-[10px] text-violet-200/90">
                  {activeVrEnvPreset.shortLabel}
                </span>
                <ChevronUp
                  className={`w-3 h-3 text-slate-400 transition-transform ${
                    vrEnvOpen ? '' : 'rotate-180'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {vrEnvOpen && (
                <div
                  ref={vrEnvPopoverRef}
                  role="dialog"
                  aria-label="VR Celestial Office background environments"
                  className="absolute bottom-full right-0 mb-2.5 z-40 w-[332px] sm:w-[388px] max-w-[92vw] rounded-xl border border-slate-800 bg-[#0a0f1c] text-slate-100 shadow-2xl overflow-hidden hud-popover-up-enter"
                >
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90">
                    <div className="min-w-0">
                      <h3 className="font-display text-xs font-semibold text-white">
                        VR Celestial Office
                      </h3>
                      <p className="text-[10px] text-slate-400 truncate">
                        360° high-resolution background environments
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSetting('vrEnvironmentDesktopPreview')}
                      aria-pressed={vrEnvironmentDesktopPreview}
                      title="Preview the selected Celestial Office environment in desktop 3D view (always active in VR)"
                      className={`px-2 py-1 rounded-md text-[10px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        vrEnvironmentDesktopPreview
                          ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {vrEnvironmentDesktopPreview ? '3D Preview: On' : 'VR Headset Only'}
                    </button>
                  </div>

                  <div className="p-3 grid grid-cols-2 gap-2.5">
                    {VR_ENVIRONMENT_PRESETS.map((preset) => {
                      const isActive = vrEnvironment === preset.id;
                      const handleSelectPreset = (id: VrEnvironmentId) => {
                        onUpdateSettings({
                          vrEnvironment: id,
                          ...(id !== 'deep-space' && !vrEnvironmentDesktopPreview
                            ? { vrEnvironmentDesktopPreview: true }
                            : {}),
                        });
                      };
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectPreset(preset.id)}
                          aria-pressed={isActive}
                          className={`group text-left rounded-lg border overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                            isActive
                              ? 'border-violet-400/80 bg-violet-500/12'
                              : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/90'
                          }`}
                        >
                          <div
                            className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-800/80"
                            style={{ background: preset.fallbackGradientCss }}
                          >
                            {preset.textureUrl ? (
                              <img
                                src={preset.textureUrl}
                                alt={`${preset.name} panoramic environment preview`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-tabular text-sky-300/80">
                                360° Starfield
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[#070b14]/90 to-transparent" />
                            <span className="absolute bottom-1 left-1.5 text-[9px] font-mono-tabular text-slate-300">
                              {preset.category}
                            </span>
                            {isActive && (
                              <span className="absolute top-1.5 right-1.5 text-[9px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded bg-[#070b14]/85 text-violet-200 border border-violet-400/60">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="px-2.5 py-2 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[11px] font-semibold truncate ${
                                  isActive ? 'text-violet-100' : 'text-slate-200'
                                }`}
                              >
                                {preset.name}
                              </span>
                            </div>
                            <p className="text-[9.5px] leading-snug text-slate-400 line-clamp-2">
                              {preset.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="px-3.5 py-2 border-t border-slate-800/80 bg-[#070b14]/70 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>Applied automatically in WebXR VR</span>
                    <span className="font-mono-tabular text-slate-500">Shift+V cycle</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Time-Scale Playback & Layer Visibility Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1.5 border-t border-slate-800/80">
          {/* Playback & Speed Group */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause simulation (Space)' : 'Play simulation (Space)'}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-medium transition-colors shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={handleFlipDirection}
              title="Reverse time direction (R)"
              className={`px-2 py-1 rounded-md text-[11px] font-mono-tabular border transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                direction < 0
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {direction < 0 ? 'REV' : 'FWD'}
            </button>

            <div className="flex items-center gap-2">
              <div className="relative flex flex-col justify-center w-24 sm:w-32">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={sliderVal}
                  aria-label="Simulation time scale"
                  onChange={(e) => {
                    const nextMag = sliderToSpeed(Number(e.target.value));
                    onChangeTimeScale(nextMag * direction);
                  }}
                  className="orrery-slider w-full"
                />
                {isTimeScaleTransitioning && typeof effectiveTimeScale === 'number' && (() => {
                  const easedAbs = Math.abs(effectiveTimeScale);
                  const easedPct = easedAbs < 0.05 ? 0 : speedToSlider(easedAbs);
                  const targetPct = isPlaying ? sliderVal : 0;
                  const barLeft = Math.min(easedPct, targetPct);
                  const barWidth = Math.max(1.5, Math.abs(targetPct - easedPct));
                  return (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-1.5 left-0 right-0 h-[2px] rounded-full bg-slate-800/90 overflow-hidden"
                    >
                      <div
                        className="absolute inset-y-0 rounded-full bg-cyan-400/80"
                        style={{ left: `${barLeft}%`, width: `${barWidth}%` }}
                      />
                    </div>
                  );
                })()}
              </div>
              {(() => {
                const liveSpeed =
                  isTimeScaleTransitioning && typeof effectiveTimeScale === 'number'
                    ? effectiveTimeScale
                    : timeScaleDaysPerSec;
                const liveAbs = Math.abs(liveSpeed);
                const readoutLabel =
                  isPlaying || (isTimeScaleTransitioning && liveAbs > 0.01)
                    ? formatTimeScale(liveSpeed)
                    : 'Paused';
                return (
                  <span
                    title={
                      isTimeScaleTransitioning
                        ? `Easing time scale toward ${isPlaying ? formatTimeScale(timeScaleDaysPerSec) : 'Paused'}`
                        : `Simulation speed: ${isPlaying ? formatTimeScale(timeScaleDaysPerSec) : 'Paused'}`
                    }
                    className={`font-mono-tabular text-xs font-medium w-[68px] text-right whitespace-nowrap transition-colors ${
                      isTimeScaleTransitioning
                        ? 'text-sky-200'
                        : isPlaying && absSpeed > 500
                          ? 'text-fuchsia-300'
                          : 'text-cyan-300'
                    }`}
                  >
                    {readoutLabel}
                  </span>
                );
              })()}
            </div>

            <div
              role="group"
              aria-label="Quick orbit speed presets"
              className="hidden md:flex items-center gap-0.5 pl-1"
            >
              {INLINE_ORBIT_SPEED_PRESETS.map((preset) => {
                const isSelected = activeSpeedPreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    title={`${preset.label} (${preset.cadenceLabel}) — ${preset.description}`}
                    onClick={() => onChangeTimeScale(preset.daysPerSec * direction)}
                    className={`px-2 py-1 rounded text-[11px] font-mono-tabular border transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-100'
                        : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              ref={speedPresetsBtnRef}
              type="button"
              aria-expanded={speedPresetsOpen}
              aria-haspopup="dialog"
              onClick={() => {
                setFastTravelOpen(false);
                setOrbitColorsOpen(false);
                setVrEnvOpen(false);
                setArHubOpen(false);
                setSpeedPresetsOpen((o) => !o);
              }}
              title="Open Orbit Speed Presets (Real-Time, Slow-Mo, Daily, Weekly, Monthly, Yearly & Period-Synced)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                speedPresetsOpen
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                  : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:border-slate-700'
              }`}
            >
              <Gauge className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Speed Presets</span>
            </button>

            <button
              type="button"
              onClick={onResetEpoch}
              title="Reset orbital epoch (0)"
              className="p-1.5 rounded-md border border-slate-800 bg-slate-900/90 text-slate-400 hover:text-white hover:border-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <span
              title={
                usingHorizonsPositions
                  ? `Precomputed NASA/JPL Horizons ephemeris table (${horizonsRangeLabel})`
                  : system.id === 'solar'
                    ? `Keplerian orbit model (Horizons table covers ${horizonsRangeLabel})`
                    : 'Keplerian orbit model for exoplanet system'
              }
              className={`hidden xl:inline-flex items-center px-2 py-0.5 rounded border text-[10.5px] whitespace-nowrap shrink-0 ${
                usingHorizonsPositions
                  ? 'border-teal-500/35 bg-teal-950/35 text-teal-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400'
              }`}
            >
              {usingHorizonsPositions ? 'Positions: NASA JPL Horizons' : 'Positions: orbit model'}
            </span>
          </div>

          {/* Layer Visibility Toggles */}
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto sm:overflow-visible orrery-scroll w-full sm:w-auto pb-0.5 sm:pb-0">
            {(
              [
                { label: 'Orbits', shortcut: 'O', active: showOrbits, key: 'showOrbits' },
                { label: 'Trails', shortcut: 'T', active: showTrails, key: 'showTrails' },
                { label: 'Fade Orbit', shortcut: 'Shift+O', active: fadeOrbit, key: 'fadeOrbit' },
                { label: 'Depth Fade', shortcut: 'Shift+D', active: depthFadeTrails, key: 'depthFadeTrails' },
                { label: 'Labels', shortcut: 'L', active: showLabels, key: 'showLabels' },
                { label: 'HZ Band', shortcut: 'Z', active: showHabitableZone, key: 'showHabitableZone' },
                { label: 'Dial', shortcut: 'D', active: showOrreryDial, key: 'showOrreryDial' },
                { label: 'Ecliptic Grid', shortcut: 'E', active: showEclipticGrid, key: 'showEclipticGrid' },
              ] as Array<{
                label: string;
                shortcut: string;
                active: boolean;
                key: BooleanDisplaySettingKey;
              }>
            ).map((item) => {
              const btn = (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={item.active}
                  onClick={() => onToggleSetting(item.key)}
                  title={
                    item.key === 'showHabitableZone'
                      ? undefined
                      : item.key === 'fadeOrbit'
                        ? 'Gradually reduce opacity of older orbital path & trail segments (Shift+O)'
                        : item.key === 'depthFadeTrails'
                          ? 'Apply camera-distance depth opacity decay to orbit trails and paths (Shift+D)'
                          : `Toggle ${item.label} (${item.shortcut})`
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    item.active
                      ? item.key === 'fadeOrbit' || item.key === 'depthFadeTrails'
                        ? 'bg-cyan-500/18 border-cyan-400/55 text-cyan-200'
                        : 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-slate-900/60 border-slate-800/80 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
              return item.key === 'showHabitableZone' ? (
                <ColorTooltip
                  key={item.label}
                  spec={OVERLAY_COLOR_TOOLTIPS['habitable-zone']}
                  placement="top"
                >
                  {btn}
                </ColorTooltip>
              ) : (
                btn
              );
            })}

            <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['ideal-circle']} placement="top">
              <button
                type="button"
                aria-pressed={showCircularOrbits}
                onClick={() => onToggleSetting('showCircularOrbits')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  showCircularOrbits
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <svg
                  viewBox="0 0 16 16"
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="8"
                    cy="8"
                    r="5.5"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeDasharray="2.2 1.8"
                    strokeOpacity="0.85"
                  />
                  <ellipse
                    cx="6.8"
                    cy="8"
                    rx="6.1"
                    ry="4.3"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <circle cx="8" cy="8" r="1.2" fill="currentColor" />
                </svg>
                <span>Ideal Circle</span>
                <span
                  className={`font-mono-tabular ${
                    showCircularOrbits ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {showCircularOrbits ? 'On' : 'Off'}
                </span>
              </button>
            </ColorTooltip>

            <button
              ref={orbitColorsBtnRef}
              type="button"
              aria-expanded={orbitColorsOpen}
              aria-haspopup="dialog"
              onClick={() => {
                setFastTravelOpen(false);
                setOrbitColorsOpen((open) => !open);
              }}
              title="Customize planetary orbital path and trail colors"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                orbitColorsOpen || customizedOrbitCount > 0
                  ? 'bg-cyan-500/18 border-cyan-400/55 text-cyan-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Palette className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Orbit Colors</span>
              {customizedOrbitCount > 0 && (
                <span className="font-mono-tabular text-[10px] text-cyan-300">
                  · {customizedOrbitCount}
                </span>
              )}
            </button>

            {onToggleCustomBodies && (
              <button
                type="button"
                aria-expanded={customBodiesOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setFastTravelOpen(false);
                  setOrbitColorsOpen(false);
                  onToggleCustomBodies();
                }}
                title="Input Keplerian elements for custom asteroids or comets"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  customBodiesOpen || customBodiesCount > 0
                    ? 'bg-cyan-500/18 border-cyan-400/55 text-cyan-200'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Orbit className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Custom Orbits</span>
                {customBodiesCount > 0 && (
                  <span className="font-mono-tabular text-[10px] text-cyan-300">
                    · {customBodiesCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Row 3: Global Scene Lighting, Surface Albedo Mapping & Analytical Overlays */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 pt-1.5 border-t border-slate-800/80">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible orrery-scroll w-full sm:w-auto min-w-0 pb-0.5 sm:pb-0">
            <label
              htmlFor="sun-intensity-slider"
              className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap shrink-0"
            >
              <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Sun</span>
              <input
                id="sun-intensity-slider"
                type="range"
                min={0}
                max={2.5}
                step={0.05}
                value={sunIntensity}
                aria-label="Sun light intensity"
                onChange={(e) => onUpdateSettings({ sunIntensity: Number(e.target.value) })}
                className="orrery-slider w-14 sm:w-16"
              />
              <span className="font-mono-tabular text-xs font-medium text-amber-300 w-9 text-right whitespace-nowrap">
                {Math.round(sunIntensity * 100)}%
              </span>
            </label>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <label
              htmlFor="star-glow-intensity-slider"
              className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap shrink-0"
            >
              <ColorTooltip spec={starGlowTooltipSpec} placement="top" delayMs={80}>
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20 cursor-help"
                  style={{
                    background: `radial-gradient(circle at 42% 42%, ${activeStarGlow.coreHex} 0%, ${activeStarGlow.innerGlowHex} 52%, ${activeStarGlow.outerGlowHex} 100%)`,
                    opacity: Math.max(0.32, Math.min(1, 0.35 + starGlowIntensity * 0.45)),
                    boxShadow:
                      starGlowIntensity > 0.05
                        ? `0 0 ${Math.round(3 + starGlowIntensity * 4)}px ${activeStarGlow.innerGlowHex}`
                        : 'none',
                  }}
                />
              </ColorTooltip>
              <span>Star Glow</span>
              <input
                id="star-glow-intensity-slider"
                type="range"
                min={MIN_STAR_GLOW_INTENSITY}
                max={MAX_STAR_GLOW_INTENSITY}
                step={0.05}
                value={starGlowIntensity}
                aria-label="Star glow intensity"
                onChange={(e) => onUpdateSettings({ starGlowIntensity: Number(e.target.value) })}
                className="orrery-slider w-14 sm:w-16"
              />
              <button
                type="button"
                onDoubleClick={() =>
                  onUpdateSettings({ starGlowIntensity: DEFAULT_STAR_GLOW_INTENSITY })
                }
                title="Double-click to reset star glow to 100%"
                className="font-mono-tabular text-xs font-medium w-9 text-right whitespace-nowrap cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 rounded"
                style={{ color: activeStarGlow.innerGlowHex }}
              >
                {Math.round(starGlowIntensity * 100)}%
              </button>
              <span className="hidden md:inline font-mono-tabular text-[10px] text-slate-400 whitespace-nowrap">
                {activeStarGlow.mkCode}
              </span>
            </label>

            <button
              type="button"
              onClick={() => onToggleSetting('showBloomLensFlares')}
              aria-pressed={showBloomLensFlares}
              title={`Toggle HDR post-processing bloom & dynamic camera-angle lens flares · ${activeStarOptics.shortLabel} (Shift+B)`}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showBloomLensFlares
                  ? 'bg-amber-500/15 text-amber-200 border border-amber-400/40'
                  : 'bg-[#070b14] text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Bloom &amp; Flares</span>
              <span className="hidden lg:inline font-mono-tabular text-[10px] opacity-80">
                {activeStarOptics.luminosityClass}
              </span>
            </button>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                Lighting Environment
              </span>
              <div
                role="group"
                aria-label="Lighting environment presets"
                className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
              >
                {LIGHTING_ENVIRONMENT_PRESETS.map((preset) => {
                  const isActive = lightingEnvironment === preset.id;
                  return (
                    <ColorTooltip
                      key={preset.id}
                      spec={buildLightingPresetTooltipSpec(preset)}
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ lightingEnvironment: preset.id })}
                        aria-pressed={isActive}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                          isActive
                            ? preset.activeButtonClass
                            : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${preset.swatchColors[0]} 0%, ${preset.swatchColors[0]} 48%, ${preset.swatchColors[1]} 52%, ${preset.swatchColors[1]} 100%)`,
                          }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    </ColorTooltip>
                  );
                })}
              </div>
              <button
                ref={lightingFineTuneBtnRef}
                type="button"
                aria-expanded={lightingFineTuneOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setFastTravelOpen(false);
                  setOrbitColorsOpen(false);
                  setVrEnvOpen(false);
                  setArHubOpen(false);
                  setSpeedPresetsOpen(false);
                  setCameraSpringOpen(false);
                  setLightingFineTuneOpen((o) => !o);
                }}
                title="Fine-tune ambient lighting and directional sunlight intensity"
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  lightingFineTuneOpen || isLightingCustomized
                    ? 'bg-amber-500/18 text-amber-100 border-amber-400/55'
                    : 'bg-[#070b14] text-slate-300 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                <span>Fine-Tune</span>
                {isLightingCustomized && (
                  <span className="font-mono-tabular text-[10px] text-amber-300">
                    · {Math.round(ambientLightIntensity * 100)}/{Math.round(directionalSunlightIntensity * 100)}
                  </span>
                )}
              </button>
            </div>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div
              role="group"
              aria-label="Planetary surface color mode"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['surface-true-color']} placement="top">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ surfaceColorMode: 'true-color' })}
                  aria-pressed={surfaceColorMode === 'true-color'}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                    surfaceColorMode === 'true-color'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  True Surface Color
                </button>
              </ColorTooltip>
              <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['surface-false-albedo']} placement="top">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ surfaceColorMode: 'false-albedo' })}
                  aria-pressed={surfaceColorMode === 'false-albedo'}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                    surfaceColorMode === 'false-albedo'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/55'
                      : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  False Color Albedo Mapping
                </button>
              </ColorTooltip>
            </div>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div
              role="group"
              aria-label="Planetary surface material source"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    surfaceMaterialSource: 'procedural',
                    ...(surfaceColorMode === 'false-albedo' ? { surfaceColorMode: 'true-color' } : {}),
                  })
                }
                aria-pressed={surfaceMaterialSource === 'procedural'}
                title="Use real-time procedural planetary surface textures (Shift+M)"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  surfaceMaterialSource === 'procedural'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Procedural
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    surfaceMaterialSource: 'albedo-map',
                    surfaceColorMode: 'true-color',
                  })
                }
                aria-pressed={surfaceMaterialSource === 'albedo-map'}
                title="Switch major Solar System planets and moons to real-world planetary albedo maps (Shift+M)"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  surfaceMaterialSource === 'albedo-map'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Real Albedo Maps
              </button>
            </div>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div
              role="group"
              aria-label="Sky background mode"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              <span className="px-1.5 text-[10px] font-medium text-slate-500 whitespace-nowrap select-none">
                Sky:
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ skyBackgroundMode: 'real-photo' })}
                aria-pressed={skyBackgroundMode === 'real-photo'}
                title="Real ESO Milky Way all-sky panorama (Credit: ESO/S. Brunier, CC BY 4.0)"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 ${
                  skyBackgroundMode === 'real-photo'
                    ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Real photo
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ skyBackgroundMode: 'simple-stars' })}
                aria-pressed={skyBackgroundMode === 'simple-stars'}
                title="Lightweight procedural starfield backdrop"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 ${
                  skyBackgroundMode === 'simple-stars'
                    ? 'bg-slate-700/50 text-slate-100 border border-slate-500/60'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Simple stars
              </button>
            </div>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div
              role="group"
              aria-label="Real stars catalogue density"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              <span className="px-1.5 text-[10px] font-medium text-slate-500 whitespace-nowrap select-none">
                Stars:
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ starsMode: 'off' })}
                aria-pressed={starsMode === 'off'}
                title="Hide background stars"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 ${
                  starsMode === 'off'
                    ? 'bg-slate-700/50 text-slate-100 border border-slate-500/60'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Off
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ starsMode: 'bright' })}
                aria-pressed={starsMode === 'bright'}
                title="Real naked-eye stars from HYG v4.4 (magnitude ≤ 6.5, ~8,900 stars)"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 ${
                  starsMode === 'bright'
                    ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Bright
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ starsMode: 'all' })}
                aria-pressed={starsMode === 'all'}
                title="Full HYG v4.4 catalogue (~120,000 real stars; capped at Bright in headset Smooth mode)"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  starsMode === 'all'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                All
              </button>
            </div>

            <div className="hidden sm:block w-px h-3.5 bg-slate-800 shrink-0" />

            <div
              role="group"
              aria-label="Headset quality setting"
              className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-800 bg-[#070b14] shrink-0"
            >
              <span className="px-1.5 text-[10px] font-medium text-slate-500 whitespace-nowrap select-none">
                Headset:
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ headsetQuality: 'smooth' })}
                aria-pressed={headsetQuality === 'smooth'}
                title="Smooth headset mode: hides heavy optional overlays and caps planet & sky textures to 2048 px while in VR/AR"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  headsetQuality === 'smooth'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Smooth
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ headsetQuality: 'full' })}
                aria-pressed={headsetQuality === 'full'}
                title="Full headset mode: keeps all overlays and full desktop texture resolution in VR/AR"
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  headsetQuality === 'full'
                    ? 'bg-violet-500/20 text-violet-200 border border-violet-400/55'
                    : 'text-slate-400 border border-transparent hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                Full
              </button>
            </div>
          </div>

          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto sm:overflow-visible orrery-scroll w-full sm:w-auto min-w-0 pb-0.5 sm:pb-0">
            <button
              type="button"
              onClick={() => onToggleSetting('showGravityWell')}
              aria-pressed={showGravityWell}
              title="Toggle 3D spacetime curvature gravity wells around massive bodies (F)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                showGravityWell
                  ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Gravity Well</span>
              <span
                className={`font-mono-tabular ${
                  showGravityWell ? 'text-violet-300' : 'text-slate-500'
                }`}
              >
                {showGravityWell ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showHillSphere')}
              aria-pressed={showHillSphere}
              title="Toggle Hill sphere, Roche lobe & SOI boundaries; hover any body to measure capacity & radii (K)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showHillSphere
                  ? 'bg-indigo-500/20 border-indigo-400/55 text-indigo-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Hill Sphere</span>
              <span
                className={`font-mono-tabular ${
                  showHillSphere ? 'text-indigo-300' : 'text-slate-500'
                }`}
              >
                {showHillSphere ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showStabilityHeatmap')}
              aria-pressed={showStabilityHeatmap}
              title="Toggle Hill sphere gravitational stability heatmap gradient (cool blue stable basin to pulsed-red Roche limit) (,)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                showStabilityHeatmap
                  ? showHillSphere
                    ? 'bg-sky-500/18 border-sky-400/60 text-sky-100'
                    : 'bg-sky-500/8 border-sky-500/35 text-sky-300/80'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-1.5 rounded-sm shrink-0"
                style={{
                  background: 'linear-gradient(90deg, #2563eb 0%, #38bdf8 45%, #ef4444 100%)',
                }}
              />
              <span>Stability Heatmap</span>
              <span
                className={`font-mono-tabular ${
                  showStabilityHeatmap
                    ? showHillSphere
                      ? 'text-sky-300'
                      : 'text-sky-400/70'
                    : 'text-slate-500'
                }`}
              >
                {showStabilityHeatmap ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showHeliopause')}
              aria-pressed={showHeliopause}
              title="Toggle heliopause & termination shock spherical boundary (B)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showHeliopause
                  ? 'bg-sky-500/15 border-sky-400/55 text-sky-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Heliopause</span>
              <span
                className={`font-mono-tabular ${
                  showHeliopause ? 'text-sky-300' : 'text-slate-500'
                }`}
              >
                {showHeliopause ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showVoyagerTrajectories')}
              aria-pressed={showVoyagerTrajectories}
              title="Toggle NASA/JPL Voyager 1 & Voyager 2 live interstellar travel trajectories (Public Domain)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showVoyagerTrajectories
                  ? 'bg-amber-500/18 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Voyager 1 &amp; 2</span>
              <span
                className={`font-mono-tabular ${
                  showVoyagerTrajectories ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {showVoyagerTrajectories ? 'On' : 'Off'}
              </span>
            </button>

            <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['solar-ejecta']} placement="top">
              <button
                type="button"
                onClick={() => onToggleSetting('showSolarEjecta')}
                aria-pressed={showSolarEjecta}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60 ${
                  showSolarEjecta
                    ? 'bg-orange-500/18 border-orange-400/60 text-orange-200'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Solar Ejecta</span>
                <span
                  className={`font-mono-tabular ${
                    showSolarEjecta ? 'text-orange-300' : 'text-slate-500'
                  }`}
                >
                  {showSolarEjecta ? 'On' : 'Off'}
                </span>
              </button>
            </ColorTooltip>

            <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['gravity-assist']} placement="top">
              <button
                type="button"
                onClick={() => onToggleSetting('showGravityAssist')}
                aria-pressed={showGravityAssist}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                  showGravityAssist
                    ? 'bg-emerald-500/16 border-emerald-400/55 text-emerald-200'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Gravity Assist</span>
                <span
                  className={`font-mono-tabular ${
                    showGravityAssist ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {showGravityAssist ? 'On' : 'Off'}
                </span>
              </button>
            </ColorTooltip>

            <ColorTooltip spec={OVERLAY_COLOR_TOOLTIPS['doppler-shift']} placement="top">
              <button
                type="button"
                onClick={() => onToggleSetting('showDopplerShift')}
                aria-pressed={showDopplerShift}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                  showDopplerShift
                    ? 'bg-sky-500/18 border-sky-400/60 text-sky-100'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Doppler Shift</span>
                <span
                  className={`font-mono-tabular ${
                    showDopplerShift ? 'text-sky-300' : 'text-slate-500'
                  }`}
                >
                  {showDopplerShift ? 'On' : 'Off'}
                </span>
              </button>
            </ColorTooltip>

            <button
              type="button"
              onClick={() => onToggleSetting('showLagrangePoints')}
              aria-pressed={showLagrangePoints}
              title="Toggle L1–L5 Lagrange gravitational stability points (G)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showLagrangePoints
                  ? 'bg-emerald-500/15 border-emerald-400/55 text-emerald-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>L1–L5 Points</span>
              <span
                className={`font-mono-tabular ${
                  showLagrangePoints ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showLagrangePoints ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showSunEarthLagrange')}
              aria-pressed={showSunEarthLagrange}
              title="Overlay Sun–Earth L1–L5 gravity-balanced Lagrange point marker icons in the Solar System (Shift+G)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/60 ${
                showSunEarthLagrange
                  ? 'bg-teal-500/20 border-teal-300/60 text-teal-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Sun–Earth L1–L5</span>
              <span
                className={`font-mono-tabular ${
                  showSunEarthLagrange ? 'text-teal-300' : 'text-slate-500'
                }`}
              >
                {showSunEarthLagrange ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showL4L5Labels')}
              aria-pressed={showL4L5Labels}
              title="Independently toggle persistent camera-facing L4 & L5 Trojan labels"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showL4L5Labels
                  ? showLagrangePoints
                    ? 'bg-emerald-500/15 border-emerald-400/55 text-emerald-200'
                    : 'bg-emerald-500/8 border-emerald-500/30 text-emerald-300/75'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>L4/L5 Labels</span>
              <span
                className={`font-mono-tabular ${
                  showL4L5Labels
                    ? showLagrangePoints
                      ? 'text-emerald-300'
                      : 'text-emerald-400/70'
                    : 'text-slate-500'
                }`}
              >
                {showL4L5Labels ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showLagrangeContours')}
              aria-pressed={showLagrangeContours}
              title="Toggle dynamic L1–L5 Lagrange stability contour plots around gas giants & host star (J)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
                showLagrangeContours
                  ? 'bg-teal-500/20 border-teal-400/60 text-teal-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>L1–L5 Contours</span>
              <span
                className={`font-mono-tabular ${
                  showLagrangeContours ? 'text-teal-300' : 'text-slate-500'
                }`}
              >
                {showLagrangeContours ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showLagrangePath')}
              aria-pressed={showLagrangePath}
              title="Toggle Lagrange Point Path mission trajectory & stability regions around primary and secondary bodies (Shift+J)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showLagrangePath
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Lagrange Path</span>
              <span
                className={`font-mono-tabular ${
                  showLagrangePath ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showLagrangePath ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showHaloOrbits')}
              aria-pressed={showHaloOrbits}
              title="Toggle 3D Northern & Southern Halo Orbit families around L1, L2, and L3 for any selected system (Shift+H)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showHaloOrbits
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Halo Orbits</span>
              <span
                className={`font-mono-tabular ${
                  showHaloOrbits ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {showHaloOrbits ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showLagrangeSparklines')}
              aria-pressed={showLagrangeSparklines}
              title="Toggle L1–L5 potential 100-orbit sparkline evolution & planetary correlation overlay (Shift+K)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showLagrangeSparklines
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>L1–L5 Sparklines</span>
              <span
                className={`font-mono-tabular ${
                  showLagrangeSparklines ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {showLagrangeSparklines ? 'On' : 'Off'}
              </span>
            </button>

            <label
              htmlFor="lagrange-crossing-glow-slider"
              className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-800/80 bg-slate-900/60 text-[11px] text-slate-300 whitespace-nowrap shrink-0"
              title="Adjust glow intensity of Lagrange potential threshold crossing indicators (3D viewport & HUD)"
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-amber-300/70"
                style={{
                  background:
                    'radial-gradient(circle, rgba(254, 240, 138, 0.95) 0%, rgba(251, 191, 36, 0.85) 55%, rgba(56, 189, 248, 0.5) 100%)',
                  opacity: Math.max(0.35, Math.min(1, 0.35 + lagrangeCrossingGlowIntensity * 0.4)),
                  boxShadow: `0 0 ${Math.round(3 + lagrangeCrossingGlowIntensity * 5)}px rgba(251, 191, 36, ${Math.min(0.95, 0.32 + lagrangeCrossingGlowIntensity * 0.32)})`,
                }}
              />
              <span>Crossing Glow</span>
              <input
                id="lagrange-crossing-glow-slider"
                type="range"
                min={MIN_LAGRANGE_GLOW_INTENSITY}
                max={MAX_LAGRANGE_GLOW_INTENSITY}
                step={0.05}
                value={lagrangeCrossingGlowIntensity}
                aria-label="Lagrange crossing glow intensity"
                onChange={(e) =>
                  onUpdateSettings({ lagrangeCrossingGlowIntensity: Number(e.target.value) })
                }
                className="orrery-slider w-14 sm:w-16"
              />
              <button
                type="button"
                onDoubleClick={() =>
                  onUpdateSettings({
                    lagrangeCrossingGlowIntensity: DEFAULT_LAGRANGE_GLOW_INTENSITY,
                  })
                }
                title="Double-click to reset Lagrange crossing glow intensity to 100%"
                className="font-mono-tabular text-[11px] font-medium text-amber-300 w-9 text-right whitespace-nowrap cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 rounded"
              >
                {Math.round(lagrangeCrossingGlowIntensity * 100)}%
              </button>
            </label>

            <button
              type="button"
              onClick={() => onToggleSetting('parallaxView')}
              aria-pressed={parallaxView}
              title="Toggle stellar parallax displacement visualization (P)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                parallaxView
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Parallax View</span>
              <span
                className={`font-mono-tabular ${
                  parallaxView ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {parallaxView ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showVelocityVectors')}
              aria-pressed={showVelocityVectors}
              title="Toggle visible velocity vector arrow & trailing lines for the focused planetary body (W)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showVelocityVectors
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Velocity Vectors</span>
              <span
                className={`font-mono-tabular ${
                  showVelocityVectors ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showVelocityVectors ? 'On' : 'Off'}
              </span>
            </button>

            {onToggleEclipseAutoSlow && (
              <button
                type="button"
                onClick={onToggleEclipseAutoSlow}
                aria-pressed={eclipseAutoSlow}
                title="Automatically slow playback during live solar or lunar eclipses on the focused planet"
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  eclipseAutoSlow
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Eclipse Slow-Mo</span>
                <span
                  className={`font-mono-tabular ${
                    eclipseAutoSlow ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {eclipseAutoSlow ? 'On' : 'Off'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleSetting('showAllVelocityVectors')}
              aria-pressed={showAllVelocityVectors}
              title="Toggle 3D velocity vectors showing direction and relative speed for all orbiting bodies (Shift+W)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
                showAllVelocityVectors
                  ? 'bg-teal-500/20 border-teal-400/60 text-teal-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>All Velocity Vectors</span>
              <span
                className={`font-mono-tabular ${
                  showAllVelocityVectors ? 'text-teal-300' : 'text-slate-500'
                }`}
              >
                {showAllVelocityVectors ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showTidalForces')}
              aria-pressed={showTidalForces}
              title="Overlay real-time 3D tidal force vector lines from the primary star & nearby moons on the focused planet (Shift+T)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/60 ${
                showTidalForces
                  ? 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Tidal Forces</span>
              <span
                className={`font-mono-tabular ${
                  showTidalForces ? 'text-fuchsia-300' : 'text-slate-500'
                }`}
              >
                {showTidalForces ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('dynamicLighting')}
              aria-pressed={dynamicLighting}
              title="Toggle ray-traced planetary, ring & moon eclipse shadows (Y)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                dynamicLighting
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Dynamic Lighting</span>
              <span
                className={`font-mono-tabular ${
                  dynamicLighting ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {dynamicLighting ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('ambientLightEnabled')}
              aria-pressed={ambientLightEnabled}
              title="Toggle ambient starlight fill on planet night sides (A)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                ambientLightEnabled
                  ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Ambient Starlight</span>
              <span
                className={`font-mono-tabular ${
                  ambientLightEnabled ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {ambientLightEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showRings')}
              aria-pressed={showRings}
              title="Toggle procedural 3D ring systems for gas & ice giants (I)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showRings
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Show Rings</span>
              <span
                className={`font-mono-tabular ${
                  showRings ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {showRings ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showConstellations')}
              aria-pressed={showConstellations}
              title="Toggle full-sky constellation names, asterism lines, and major stars for night sky orientation (U)"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                showConstellations
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                className="w-3.5 h-3.5 shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2.5 11.5L6.5 6.5L10.5 9L13.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity="0.85"
                />
                <circle cx="2.5" cy="11.5" r="1.4" fill="currentColor" />
                <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" />
                <circle cx="10.5" cy="9" r="1.3" fill="currentColor" />
                <circle cx="13.5" cy="3.5" r="1.6" fill="currentColor" />
              </svg>
              <span>Constellations &amp; Stars</span>
              <span
                className={`font-mono-tabular ${
                  showConstellations ? 'text-sky-300' : 'text-slate-500'
                }`}
              >
                {showConstellations ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showCelestialSphere')}
              aria-pressed={showCelestialSphere}
              title="Toggle 3D celestial sphere RA/Dec graticule & Galactic Plane frame (Shift+A)"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showCelestialSphere
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                className="w-3.5 h-3.5 shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="6"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeOpacity="0.9"
                />
                <ellipse
                  cx="8"
                  cy="8"
                  rx="6"
                  ry="2.3"
                  stroke="currentColor"
                  strokeWidth="1.1"
                  strokeOpacity="0.85"
                />
                <ellipse
                  cx="8"
                  cy="8"
                  rx="2.6"
                  ry="6"
                  stroke="currentColor"
                  strokeWidth="1.1"
                  strokeOpacity="0.7"
                />
                <path
                  d="M3.2 4.2L12.8 11.8"
                  stroke="#f59e0b"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
              <span>Celestial Sphere</span>
              <span
                className={`font-mono-tabular ${
                  showCelestialSphere ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {showCelestialSphere ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showResonances')}
              aria-pressed={showResonances}
              title="Toggle orbital resonance synchronization beams & conjunction indicators (X)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showResonances
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Resonances</span>
              <span
                className={`font-mono-tabular ${
                  showResonances ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {showResonances ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showResonanceMap')}
              aria-pressed={showResonanceMap}
              title="Overlay a color-coded 3D visual map of stable orbital resonance arcs (2:1, 3:2, etc.) across coupled planets (Shift+X)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showResonanceMap
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Resonance Map</span>
              <span
                className={`font-mono-tabular ${
                  showResonanceMap ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showResonanceMap ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showResonanceChains')}
              aria-pressed={showResonanceChains}
              title="Highlight orbital resonance chains (2:1, 3:2, 4:3) as animated dashed lines connecting coupled planets with interactive stability inspection (Shift+R)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showResonanceChains
                  ? 'bg-emerald-500/22 border-emerald-400/70 text-emerald-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitCommitHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Resonance Chains</span>
              <span
                className={`font-mono-tabular ${
                  showResonanceChains ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showResonanceChains ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showPeriodHistogram')}
              aria-pressed={showPeriodHistogram}
              title="Toggle orbital Period Histogram overlay to visualize relative periods & harmonic ratios across the system (Shift+P)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showPeriodHistogram
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Period Histogram</span>
              <span
                className={`font-mono-tabular ${
                  showPeriodHistogram ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showPeriodHistogram ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showPerturbationAnalysis')}
              aria-pressed={showPerturbationAnalysis}
              title="Visualize real-time N-body, stellar J2 oblateness, and 1PN relativistic orbital perturbations vs. pure Keplerian motion (Shift+N)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showPerturbationAnalysis
                  ? 'bg-cyan-500/20 border-cyan-400/65 text-cyan-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Perturbations (N-Body)</span>
              <span
                className={`font-mono-tabular ${
                  showPerturbationAnalysis ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {showPerturbationAnalysis ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showBiosignatures')}
              aria-pressed={showBiosignatures}
              title="Visualize potential exoplanet atmospheric bio-signature indicators (CH₄/O₂ ratios, thermodynamic disequilibrium & transmission spectra) from habitability metadata (Shift+Z)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                showBiosignatures
                  ? 'bg-emerald-500/20 border-emerald-400/65 text-emerald-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <FlaskConical className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Bio-Signatures</span>
              <span
                className={`font-mono-tabular ${
                  showBiosignatures ? 'text-emerald-300' : 'text-slate-500'
                }`}
              >
                {showBiosignatures ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showPlanetInterior')}
              aria-pressed={showPlanetInterior}
              title="Automatically open a 3D cutaway interior cross-section showing core, mantle, and crust layers when visiting any selected planet (Shift+Q)"
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                showPlanetInterior
                  ? 'bg-amber-500/20 border-amber-400/65 text-amber-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Planet Interior</span>
              <span
                className={`font-mono-tabular ${
                  showPlanetInterior ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {showPlanetInterior ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showCollisionProximity')}
              aria-pressed={showCollisionProximity}
              title="Draw color-coded 3D distance markers between bodies entering dynamically calculated close-approach & gravitational instability thresholds (Shift+C)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                showCollisionProximity
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Collision Proximity</span>
              <span
                className={`font-mono-tabular ${
                  showCollisionProximity ? 'text-rose-300' : 'text-slate-500'
                }`}
              >
                {showCollisionProximity ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showSpectralClasses')}
              aria-pressed={showSpectralClasses}
              title="Toggle color-coded spectral classification halos around stars (Q)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400/60 ${
                showSpectralClasses
                  ? 'bg-yellow-500/20 border-yellow-400/60 text-yellow-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Show Spectral Classes</span>
              <span
                className={`font-mono-tabular ${
                  showSpectralClasses ? 'text-yellow-300' : 'text-slate-500'
                }`}
              >
                {showSpectralClasses ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('showRotation')}
              aria-pressed={showRotation}
              title="Toggle 3D sidereal rotation & day/night terminator cycle visualizer (;)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                showRotation
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Show Rotation</span>
              <span
                className={`font-mono-tabular ${
                  showRotation ? 'text-cyan-300' : 'text-slate-500'
                }`}
              >
                {showRotation ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('starClusterView')}
              aria-pressed={starClusterView}
              title="Toggle Star Cluster View navigational neighboring-stars background layer (\)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 ${
                starClusterView
                  ? 'bg-indigo-500/22 border-indigo-400/60 text-indigo-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Star Cluster</span>
              <span
                className={`font-mono-tabular ${
                  starClusterView ? 'text-indigo-300' : 'text-slate-500'
                }`}
              >
                {starClusterView ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('galaxyView')}
              aria-pressed={galaxyView}
              title="Expand to 3D Milky Way Galaxy & Local Group Neighboring Galaxies (Shift+\)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                galaxyView
                  ? 'bg-violet-500/24 border-violet-400/65 text-violet-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Galaxy &amp; Local Group</span>
              <span
                className={`font-mono-tabular ${
                  galaxyView ? 'text-violet-300' : 'text-slate-500'
                }`}
              >
                {galaxyView ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSetting('lightTravelDelay')}
              aria-pressed={lightTravelDelay}
              title="Simulate finite light-travel delay from the host star, shifting planetary positions to their apparent observer locations (.)"
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                lightTravelDelay
                  ? 'bg-amber-500/20 border-amber-400/65 text-amber-100'
                  : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Light Delay</span>
              <span
                className={`font-mono-tabular ${
                  lightTravelDelay ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                {lightTravelDelay ? 'On' : 'Off'}
              </span>
            </button>

            {lightTravelDelay && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    lightDelayScale: lightDelayScale === 'visual' ? 'exact' : 'visual',
                  })
                }
                title={
                  lightDelayScale === 'visual'
                    ? 'Currently exaggerating light delay (c/1500) so orbital lag is clearly visible. Click to switch to exact 1c speed of light.'
                    : 'Currently simulating exact 1c speed of light. Click to switch to exaggerated visual scale (c/1500).'
                }
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono-tabular font-medium border border-amber-400/45 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
              >
                <span>{lightDelayScale === 'visual' ? 'c/1500' : '1c Exact'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
      </div>
      </div>
    </div>
  );
};
