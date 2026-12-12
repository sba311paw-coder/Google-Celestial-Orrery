import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Glasses,
  Info,
  Monitor,
  Scan,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  getXrPlatformLabel,
  WebXrStatusSnapshot,
  XrPlatformId,
} from '../three/webXrController';

type SetupGuidePlatformTab = 'apple-vision-os' | 'meta-quest' | 'google-xr' | 'pc-vr';

interface PlatformSetupSection {
  id: SetupGuidePlatformTab;
  title: string;
  subtitle: string;
  badgeText: string;
  hardwareRequirements: string[];
  browserSettings: Array<{
    step: string;
    detail: string;
    pathHint?: string;
  }>;
  controlsAndUsage: Array<{
    action: string;
    description: string;
  }>;
  troubleshootingNote: string;
}

const PLATFORM_SETUP_GUIDES: PlatformSetupSection[] = [
  {
    id: 'apple-vision-os',
    title: 'Apple Vision Pro',
    subtitle: 'Apple Vision Pro (visionOS 2+) · Safari WebXR VR & Spatial Quick Look',
    badgeText: 'VR + Quick Look .USDZ',
    hardwareRequirements: [
      'Apple Vision Pro running visionOS 2.0 or later (WebXR VR is enabled by default in Safari — no flags required).',
      'Built-in Safari browser over a secure HTTPS connection.',
      'Hands and eye tracking (no game controllers needed).',
    ],
    browserSettings: [
      {
        step: 'Open Celestial Orrery in Safari and Tap VR Mode',
        detail:
          'On visionOS 2+, WebXR immersive VR works out of the box in Safari. Tap VR Mode in the bottom dock and allow the immersive space prompt.',
      },
      {
        step: 'Optional: Allow Hand Tracking When Prompted',
        detail:
          'Allowing hand tracking enables smooth hand-based dragging and two-hand zooming. If you decline, gaze-pinch tapping and the floating in-headset Menu button still work normally.',
      },
      {
        step: 'Room Placement (AR): Use Quick Look (.USDZ)',
        detail:
          'Safari on Apple Vision Pro does not offer WebXR AR passthrough. To place a star system or galaxy map in your physical room, open the AR panel and tap Open Apple visionOS Quick Look (.USDZ).',
      },
    ],
    controlsAndUsage: [
      {
        action: 'Quick Pinch Tap (Select)',
        description:
          'Look at any planet, star, galaxy, or button on the floating 3D Menu and make a quick pinch (< 3 cm, < 400 ms) to focus or activate it. Handheld laser lines stay hidden for native eye tracking.',
      },
      {
        action: 'One-Hand Pinch & Drag (Move View)',
        description:
          'Pinch and move one hand to grab and pull the 3D view around you smoothly without needing a thumbstick.',
      },
      {
        action: 'Two-Hand Pinch (Zoom)',
        description:
          'Pinch with both hands and spread them apart or bring them together to zoom smoothly toward or away from the focused world.',
      },
      {
        action: 'Floating In-Headset Menu Button',
        description:
          'Tap the round "Menu" button floating low in front of you to switch star systems, change speed, pause/play, toggle labels, reset the view, or exit VR.',
      },
    ],
    troubleshootingNote:
      'For the steadiest 90 Hz framerate on Vision Pro, keep Headset Quality set to Smooth (the default). If AR Mode says passthrough is unavailable, use the Quick Look (.USDZ) button right below it.',
  },
  {
    id: 'meta-quest',
    title: 'Meta Quest',
    subtitle: 'Quest 3, Quest 3S, Quest Pro & Quest 2 · Horizon OS Browser',
    badgeText: 'VR + Passthrough AR',
    hardwareRequirements: [
      'Meta Quest 3 or Quest 3S (recommended for full-color passthrough AR), Meta Quest Pro, or Meta Quest 2.',
      'Updated Horizon OS with the built-in Meta Quest Browser (Chromium-based WebXR 1.0 engine).',
      'Touch controllers or Horizon OS Hand Tracking.',
    ],
    browserSettings: [
      {
        step: 'Open in Meta Quest Browser over HTTPS',
        detail:
          'Navigate directly to the Celestial Orrery HTTPS URL inside Meta Quest Browser—no PC tether or third-party app install is required.',
      },
      {
        step: 'Allow Spatial Data & Passthrough Permissions',
        detail:
          'Grant Spatial Data and Passthrough access when prompted so tabletop AR placement and surface hit-test reticles can detect your desk or floor.',
        pathHint: 'Quest Settings → Privacy & Safety → Device Permissions → Browser',
      },
      {
        step: 'Optional: Enable Hand Tracking',
        detail:
          'Turn on Hand and Body Tracking if you prefer controller-free pinch tapping, dragging, and two-hand scaling inside VR or passthrough AR.',
        pathHint: 'Quest Settings → Movement Tracking → Hand and Body Tracking',
      },
    ],
    controlsAndUsage: [
      {
        action: 'Quick Pinch or Trigger Tap',
        description:
          'Tap a planet, star, galaxy, or the floating 3D Menu button. In AR passthrough, tap while aiming at the cyan surface reticle to anchor the system onto a table or floor.',
      },
      {
        action: 'One-Hand Drag & Two-Hand Scale',
        description:
          'Pinch and move one hand to grab and pan the view (or slide the AR tabletop model). Pinch with both hands to scale the AR tabletop model or zoom in VR.',
      },
      {
        action: 'Floating In-Headset Menu Button',
        description:
          'Tap the round "Menu" button floating low in front of you to switch star systems, adjust speed, pause/play, toggle labels, reset view, or exit XR.',
      },
      {
        action: 'Controller Thumbsticks & Grip Reset',
        description:
          'Left thumbstick flies along your gaze, right thumbstick turns and lifts altitude, and grip/squeeze resets the view back to overview or tabletop center.',
      },
    ],
    troubleshootingNote:
      'If passthrough appears black in AR mode, verify that Passthrough is enabled in Horizon OS Quick Settings. Keep Headset Quality on Smooth for steady 72–90 Hz comfort.',
  },
  {
    id: 'google-xr',
    title: 'Android XR',
    subtitle: 'Samsung Galaxy XR & Android XR Headsets · Chrome WebXR',
    badgeText: 'VR + Passthrough AR',
    hardwareRequirements: [
      'Samsung Galaxy XR or any Android XR headset (also supports ARCore Android phones and tablets).',
      'Google Chrome (pre-installed on Android XR; WebXR VR, AR, hit-test, and hand tracking work out of the box).',
      'Secure HTTPS connection.',
    ],
    browserSettings: [
      {
        step: 'Open the Website in Chrome on Your Android XR Headset',
        detail:
          'Visit Celestial Orrery in Chrome over HTTPS and tap VR Mode or AR Mode in the bottom dock—no extra app install or browser flags needed.',
      },
      {
        step: 'Allow Camera, Hand Tracking & Spatial Permissions',
        detail:
          'Accept the Camera / Space and Hand Tracking prompts so passthrough AR, surface anchoring, and hand gestures activate. If hand tracking is declined, pinch tapping and the floating Menu button still work.',
        pathHint: 'Chrome → Site Settings → Camera & Virtual / Augmented Reality',
      },
      {
        step: 'Choose Physical Scale or Smooth Headset Quality',
        detail:
          'Pick Tabletop (0.85 m), Studio (1.50 m), or Room-Scale (3.50 m) in the AR popover, or resize live with two hands once inside AR.',
      },
    ],
    controlsAndUsage: [
      {
        action: 'Quick Pinch Tap (Select & Anchor)',
        description:
          'Pinch briefly (< 3 cm, < 400 ms) to inspect planets, stars, or galaxies, tap buttons on the floating 3D Menu, or anchor the AR model onto the cyan surface reticle.',
      },
      {
        action: 'One-Hand Pinch & Drag (Move)',
        description:
          'Pinch and move one hand to grab and pan through space in VR, or slide the placed tabletop orrery across your room in AR.',
      },
      {
        action: 'Two-Hand Pinch (Scale & Zoom)',
        description:
          'Pinch with both hands and spread or narrow them to resize the tabletop model in AR (0.25 m to 8 m) or zoom closer/farther in VR.',
      },
      {
        action: 'Floating In-Headset Menu Button',
        description:
          'Tap the round "Menu" button floating low in front of you to switch star systems, speed up or slow down time, pause/play, toggle labels, reset view, or exit.',
      },
    ],
    troubleshootingNote:
      'On Android phones without ARCore support, WebXR AR stays on Standby while full 3D touch-pinch exploration remains available in Chrome.',
  },
  {
    id: 'pc-vr',
    title: 'PC VR Headsets',
    subtitle: 'SteamVR, Valve Index, HTC Vive & Quest Link · Desktop Chrome / Edge',
    badgeText: 'OpenXR 6DoF VR',
    hardwareRequirements: [
      'OpenXR-compatible PC VR headset (Valve Index, HTC Vive / XR Elite, Bigscreen Beyond, or Meta Quest via Link / Air Link / Virtual Desktop).',
      'Dedicated WebGL2 GPU with updated graphics drivers and active OpenXR runtime (SteamVR, Meta Quest Link, or VDXR).',
      'Desktop Google Chrome or Microsoft Edge browser.',
    ],
    browserSettings: [
      {
        step: 'Set Your Active OpenXR Runtime',
        detail:
          'Before clicking VR in the bottom dock, confirm your headset software (SteamVR, Meta Quest Link, or Virtual Desktop) is running and registered as the active OpenXR runtime.',
        pathHint: 'SteamVR Settings → OpenXR → Set SteamVR as OpenXR Runtime',
      },
      {
        step: 'Enable Browser Graphics Acceleration',
        detail:
          'WebXR stereo rendering requires GPU acceleration to be active in Chrome or Edge.',
        pathHint: 'Chrome / Edge Settings → System → Use graphics acceleration when available',
      },
      {
        step: 'Use HTTPS or Localhost',
        detail:
          'WebXR APIs are restricted to secure contexts. Always load the app over https:// or http://localhost.',
      },
    ],
    controlsAndUsage: [
      {
        action: '6DoF Free Flight, Drag & Menu',
        description:
          'Use thumbsticks to fly freely, trigger-tap to focus bodies or tap the floating 3D Menu button, hold trigger and drag to grab-pan, and grip/squeeze to snap back to overview.',
      },
      {
        action: 'VR Office Environments',
        description:
          'Select Deep Space, Observatory Dome, Orbital Station, or Lunar Horizon in the VR Office menu (or press Shift+V) to frame the orrery inside a 360° spatial environment.',
      },
      {
        action: 'Headset Quality Mode (Smooth vs Full)',
        description:
          'Smooth mode (default) hides heavy analytical overlays and caps textures at 2048 px while presenting; switch to Full on high-end desktop GPUs if you want every overlay rendered in stereo.',
      },
    ],
    troubleshootingNote:
      'If the VR button reports no headset detected on Windows, restart Chrome/Edge after launching SteamVR or Quest Link so the browser re-enumerates the OpenXR runtime.',
  },
];

function resolveInitialTab(platform: XrPlatformId): SetupGuidePlatformTab {
  switch (platform) {
    case 'apple-vision-os':
      return 'apple-vision-os';
    case 'meta-quest':
      return 'meta-quest';
    case 'google-xr':
      return 'google-xr';
    default:
      return 'apple-vision-os';
  }
}

function renderPlatformIcon(id: SetupGuidePlatformTab) {
  switch (id) {
    case 'apple-vision-os':
      return <Glasses className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'meta-quest':
      return <Scan className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'google-xr':
      return <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'pc-vr':
      return <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}

interface XrSetupGuideModalProps {
  isOpen: boolean;
  webXrStatus: WebXrStatusSnapshot;
  isGalaxyView: boolean;
  usdzExporting?: boolean;
  onToggleVrMode: () => void;
  onToggleArMode: () => void;
  onLaunchUsdzAr: () => void;
  onClose: () => void;
}

export const XrSetupGuideModal: React.FC<XrSetupGuideModalProps> = ({
  isOpen,
  webXrStatus,
  isGalaxyView,
  usdzExporting = false,
  onToggleVrMode,
  onToggleArMode,
  onLaunchUsdzAr,
  onClose,
}) => {
  const [selectedTab, setSelectedTab] = useState<SetupGuidePlatformTab>(() =>
    resolveInitialTab(webXrStatus.platform)
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTab(resolveInitialTab(webXrStatus.platform));
  }, [isOpen, webXrStatus.platform]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeGuide =
    PLATFORM_SETUP_GUIDES.find((g) => g.id === selectedTab) ?? PLATFORM_SETUP_GUIDES[0];

  const isSecureContext =
    typeof window !== 'undefined' ? window.isSecureContext : true;

  const vrReadyLabel =
    webXrStatus.support === 'supported'
      ? 'Ready'
      : webXrStatus.support === 'checking'
        ? 'Checking'
        : webXrStatus.support === 'insecure-context'
          ? 'HTTPS Required'
          : 'Standby';

  const arReadyLabel =
    webXrStatus.arSupport === 'supported'
      ? 'Ready'
      : webXrStatus.arSupport === 'checking'
        ? 'Checking'
        : webXrStatus.arSupport === 'insecure-context'
          ? 'HTTPS Required'
          : 'Standby';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xr-setup-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[88dvh] max-h-[780px] flex flex-col rounded-xl border border-slate-700/90 bg-[#0a0f1c] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800/90 bg-[#070b14]">
          <div className="flex items-center gap-3 min-w-0">
            <Glasses className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="xr-setup-guide-title"
                className="font-display text-base sm:text-lg font-semibold text-white tracking-tight truncate"
              >
                WebXR VR, AR &amp; Apple visionOS Setup Guide
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Required hardware, browser settings, and spatial controls for headsets and visionOS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WebXR and Apple visionOS setup guide"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Environment Diagnostic Strip */}
        <div className="px-5 py-2.5 border-b border-slate-800/90 bg-[#080d18] flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs">
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-slate-300">
            <span>
              <span className="text-slate-500">Environment: </span>
              <span className="font-medium text-slate-100">
                {getXrPlatformLabel(webXrStatus.platform)}
              </span>
            </span>
            <span className="text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck
                className={`w-3.5 h-3.5 shrink-0 ${
                  isSecureContext ? 'text-emerald-400' : 'text-amber-400'
                }`}
                aria-hidden="true"
              />
              <span className={isSecureContext ? 'text-emerald-300' : 'text-amber-300'}>
                {isSecureContext ? 'HTTPS Secure Context' : 'HTTPS Required for WebXR'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-4 font-mono-tabular text-[11px]">
            <span>
              <span className="text-slate-500">VR: </span>
              <span
                className={
                  webXrStatus.support === 'supported'
                    ? 'text-emerald-300 font-medium'
                    : 'text-slate-300'
                }
              >
                {vrReadyLabel}
              </span>
            </span>
            <span>
              <span className="text-slate-500">AR: </span>
              <span
                className={
                  webXrStatus.arSupport === 'supported'
                    ? 'text-emerald-300 font-medium'
                    : 'text-slate-300'
                }
              >
                {arReadyLabel}
              </span>
            </span>
            <span>
              <span className="text-slate-500">Quick Look: </span>
              <span className="text-cyan-300 font-medium">.USDZ Ready</span>
            </span>
          </div>
        </div>

        {/* Main Split Console: Platform Selector + Detailed Guide */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[260px_1fr] divide-y md:divide-y-0 md:divide-x divide-slate-800/90">
          {/* Left Platform Navigation */}
          <nav
            aria-label="XR hardware platforms"
            className="bg-[#070b14] p-2.5 md:p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto orrery-scroll shrink-0"
          >
            {PLATFORM_SETUP_GUIDES.map((guide) => {
              const isSelected = selectedTab === guide.id;
              const isDetected =
                (guide.id === 'apple-vision-os' && webXrStatus.platform === 'apple-vision-os') ||
                (guide.id === 'meta-quest' && webXrStatus.platform === 'meta-quest') ||
                (guide.id === 'google-xr' && webXrStatus.platform === 'google-xr');

              return (
                <button
                  key={guide.id}
                  type="button"
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => setSelectedTab(guide.id)}
                  className={`flex items-start gap-2.5 text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer shrink-0 md:shrink md:w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                    isSelected
                      ? 'bg-cyan-500/14 border-cyan-400/55 text-white'
                      : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-800/55 hover:text-white'
                  }`}
                >
                  <span
                    className={`mt-0.5 ${isSelected ? 'text-cyan-300' : 'text-slate-400'}`}
                  >
                    {renderPlatformIcon(guide.id)}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-semibold leading-snug whitespace-nowrap">
                      {guide.title}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap md:whitespace-normal">
                      {isDetected ? 'Detected on this device' : guide.badgeText}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Right Detailed Instructions */}
          <div className="overflow-y-auto orrery-scroll p-5 sm:p-7">
            <article className="max-w-2xl space-y-6">
              {/* Platform Header */}
              <header className="space-y-1.5 border-b border-slate-800/90 pb-4">
                <div className="text-xs font-medium text-cyan-300">
                  {activeGuide.badgeText}
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight text-balance">
                  {activeGuide.title}
                </h3>
                <p className="text-sm text-slate-400">{activeGuide.subtitle}</p>
              </header>

              {/* 01. Required Hardware & Runtime */}
              <section className="space-y-2.5">
                <h4 className="text-sm font-semibold text-white">
                  01. Required Hardware &amp; Software
                </h4>
                <ul className="space-y-2 text-sm text-slate-300 leading-relaxed">
                  {activeGuide.hardwareRequirements.map((req) => (
                    <li key={req} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 02. Browser & System Settings */}
              <section className="space-y-3 border-t border-slate-800/80 pt-5">
                <h4 className="text-sm font-semibold text-white">
                  02. Browser &amp; Device Settings
                </h4>
                <ol className="space-y-3.5">
                  {activeGuide.browserSettings.map((item, idx) => (
                    <li key={item.step} className="space-y-1.5">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono-tabular text-xs font-semibold text-cyan-300 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-semibold text-slate-100">
                          {item.step}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed pl-6">
                        {item.detail}
                      </p>
                      {item.pathHint && (
                        <div className="pl-6">
                          <div className="font-mono-tabular text-xs text-cyan-200 bg-[#070b14] border border-slate-800 rounded-md px-3 py-1.5 inline-block max-w-full break-words">
                            {item.pathHint}
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </section>

              {/* 03. Controls & Spatial Navigation */}
              <section className="space-y-3 border-t border-slate-800/80 pt-5">
                <h4 className="text-sm font-semibold text-white">
                  03. Spatial Controls &amp; Usage
                </h4>
                <div className="divide-y divide-slate-800/80 border border-slate-800/90 rounded-lg bg-[#070b14]">
                  {activeGuide.controlsAndUsage.map((ctrl) => (
                    <div
                      key={ctrl.action}
                      className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-1 sm:gap-4 px-4 py-3 text-sm"
                    >
                      <div className="font-medium text-cyan-200">{ctrl.action}</div>
                      <div className="text-slate-300 leading-relaxed">{ctrl.description}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Troubleshooting Note */}
              <section className="border-t border-slate-800/80 pt-4">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>{activeGuide.troubleshootingNote}</p>
                </div>
              </section>
            </article>
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800/90 bg-[#070b14] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleVrMode();
              }}
              disabled={webXrStatus.isTransitioning}
              className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-violet-500/55 bg-violet-500/18 hover:bg-violet-500/28 text-xs font-medium text-violet-100 transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap"
            >
              <Glasses className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {webXrStatus.isPresenting && webXrStatus.activeMode === 'vr'
                  ? 'Exit VR Session'
                  : 'Launch WebXR VR'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleArMode();
              }}
              disabled={webXrStatus.isTransitioning}
              className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-emerald-500/55 bg-emerald-500/18 hover:bg-emerald-500/28 text-xs font-medium text-emerald-100 transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap"
            >
              <Scan className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {webXrStatus.isPresenting && webXrStatus.activeMode === 'ar'
                  ? 'Exit AR Passthrough'
                  : 'Launch WebXR AR'}
              </span>
            </button>

            <button
              type="button"
              onClick={onLaunchUsdzAr}
              disabled={usdzExporting}
              className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-cyan-500/45 bg-cyan-500/12 hover:bg-cyan-500/22 text-xs font-medium text-cyan-200 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-wait whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {usdzExporting
                  ? 'Packaging .USDZ...'
                  : isGalaxyView
                    ? 'Open Galaxy in visionOS (.USDZ)'
                    : 'Open visionOS Quick Look (.USDZ)'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
