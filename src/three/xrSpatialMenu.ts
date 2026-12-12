import * as THREE from 'three';

export type XrMenuActionId =
  | 'toggle-menu'
  | 'prev-system'
  | 'next-system'
  | 'slower'
  | 'toggle-play'
  | 'faster'
  | 'toggle-labels'
  | 'reset-view'
  | 'exit';

export interface XrSpatialMenuState {
  isPlaying: boolean;
  showLabels: boolean;
  systemName: string;
  speedLabel: string;
}

export interface BuiltXrSpatialMenu {
  root: THREE.Group;
  getInteractiveMeshes: () => THREE.Object3D[];
  resolveActionFromHit: (obj: THREE.Object3D | null | undefined) => XrMenuActionId | null;
  isOpen: () => boolean;
  setOpen: (open: boolean) => void;
  toggleOpen: () => boolean;
  syncState: (state: XrSpatialMenuState) => void;
  flashAction: (action: XrMenuActionId) => void;
  updateFollowPose: (xrCamera: THREE.Camera, xrRig: THREE.Group, dt: number) => void;
  resetFollowPose: () => void;
  dispose: () => void;
}

interface ButtonSpec {
  action: Exclude<XrMenuActionId, 'toggle-menu'>;
  col: number;
  row: number;
  accentHex: string;
  danger?: boolean;
}

const PANEL_BUTTON_SPECS: readonly ButtonSpec[] = [
  { action: 'prev-system', col: 0, row: 0, accentHex: '#38bdf8' },
  { action: 'next-system', col: 1, row: 0, accentHex: '#38bdf8' },
  { action: 'slower', col: 2, row: 0, accentHex: '#a78bfa' },
  { action: 'toggle-play', col: 3, row: 0, accentHex: '#34d399' },
  { action: 'faster', col: 0, row: 1, accentHex: '#a78bfa' },
  { action: 'toggle-labels', col: 1, row: 1, accentHex: '#fbbf24' },
  { action: 'reset-view', col: 2, row: 1, accentHex: '#22d3ee' },
  { action: 'exit', col: 3, row: 1, accentHex: '#fb7185', danger: true },
];

function getButtonLabel(
  action: Exclude<XrMenuActionId, 'toggle-menu'>,
  state: XrSpatialMenuState
): { primary: string; secondary?: string } {
  switch (action) {
    case 'prev-system':
      return { primary: 'Prev', secondary: 'System' };
    case 'next-system':
      return { primary: 'Next', secondary: 'System' };
    case 'slower':
      return { primary: 'Slower', secondary: '0.5×' };
    case 'toggle-play':
      return state.isPlaying
        ? { primary: 'Pause', secondary: 'Orbit' }
        : { primary: 'Play', secondary: 'Orbit' };
    case 'faster':
      return { primary: 'Faster', secondary: '2×' };
    case 'toggle-labels':
      return {
        primary: 'Labels',
        secondary: state.showLabels ? 'On' : 'Off',
      };
    case 'reset-view':
      return { primary: 'Reset', secondary: 'View' };
    case 'exit':
      return { primary: 'Exit', secondary: 'XR' };
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function createCanvasSurface(
  width: number,
  height: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function paintToggleButtonCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  open: boolean,
  flashed: boolean
): void {
  ctx.clearRect(0, 0, w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = Math.min(w, h) * 0.45;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = flashed
    ? 'rgba(34, 211, 238, 0.92)'
    : open
      ? 'rgba(14, 116, 144, 0.92)'
      : 'rgba(10, 15, 28, 0.90)';
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = open || flashed ? '#67e8f9' : 'rgba(56, 189, 248, 0.85)';
  ctx.stroke();

  ctx.fillStyle = flashed ? '#06101b' : '#f8fafc';
  ctx.font = '700 44px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(open ? 'Close' : 'Menu', cx, cy + 2);
  ctx.restore();
}

function paintHeaderCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: XrSpatialMenuState
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  drawRoundedRectPath(ctx, 8, 8, w - 16, h - 16, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 34px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const title =
    state.systemName.length > 26
      ? `${state.systemName.slice(0, 25)}…`
      : state.systemName;
  ctx.fillText(title, 30, h * 0.5 + 1);

  ctx.fillStyle = '#67e8f9';
  ctx.font = '600 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  const statusText = `${state.isPlaying ? state.speedLabel : 'Paused'}`;
  ctx.fillText(statusText, w - 30, h * 0.5 + 1);
  ctx.restore();
}

function paintActionButtonCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primary: string,
  secondary: string | undefined,
  accentHex: string,
  danger: boolean,
  flashed: boolean
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  drawRoundedRectPath(ctx, 8, 8, w - 16, h - 16, 22);
  if (flashed) {
    ctx.fillStyle = accentHex;
  } else if (danger) {
    ctx.fillStyle = 'rgba(136, 19, 55, 0.88)';
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  }
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = flashed ? '#ffffff' : accentHex;
  ctx.stroke();

  ctx.fillStyle = flashed ? '#06101b' : '#f8fafc';
  ctx.font = '700 40px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(primary, w * 0.5, secondary ? h * 0.4 : h * 0.5);

  if (secondary) {
    ctx.fillStyle = flashed ? '#0f172a' : accentHex;
    ctx.font = '600 28px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(secondary, w * 0.5, h * 0.72);
  }
  ctx.restore();
}

/**
 * Pure Three.js + CanvasTexture floating 3D spatial menu for WebXR VR and AR headsets.
 * Attach `root` as a child of `xrRig` so all dimensions and follow distances stay in
 * physical meters across both VR (1:1 scale) and AR (inverse-scaled tabletop rig).
 */
export function buildXrSpatialMenu(): BuiltXrSpatialMenu {
  const root = new THREE.Group();
  root.name = 'xr-spatial-menu';
  root.visible = false;

  const anchorGroup = new THREE.Group();
  anchorGroup.name = 'xr-spatial-menu-anchor';
  root.add(anchorGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  let menuOpen = false;
  let hasInitializedPose = false;
  let state: XrSpatialMenuState = {
    isPlaying: true,
    showLabels: true,
    systemName: 'Solar System',
    speedLabel: '5 d/s',
  };

  let flashedAction: XrMenuActionId | null = null;
  let flashRemainingSec = 0;

  // 1. Floating round "Menu" button positioned low in front of the user
  const toggleSurface = createCanvasSurface(256, 256);
  let toggleTexture: THREE.CanvasTexture | null = null;
  if (toggleSurface) {
    paintToggleButtonCanvas(toggleSurface.ctx, 256, 256, false, false);
    toggleTexture = new THREE.CanvasTexture(toggleSurface.canvas);
    toggleTexture.colorSpace = THREE.SRGBColorSpace;
    toggleTexture.needsUpdate = true;
    textures.push(toggleTexture);
  }

  const toggleGeo = new THREE.CircleGeometry(0.068, 40);
  geometries.push(toggleGeo);
  const toggleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: toggleTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  materials.push(toggleMat);

  const toggleMesh = new THREE.Mesh(toggleGeo, toggleMat);
  toggleMesh.name = 'xr-menu-toggle-button';
  toggleMesh.position.set(0, -0.175, 0.04);
  toggleMesh.renderOrder = 220;
  toggleMesh.userData.xrMenuAction = 'toggle-menu' satisfies XrMenuActionId;
  anchorGroup.add(toggleMesh);

  // 2. Collapsible main panel (~0.48 m wide x 0.27 m tall, ~0.70 m in front of viewer)
  const panelGroup = new THREE.Group();
  panelGroup.name = 'xr-menu-panel';
  panelGroup.visible = false;
  panelGroup.position.set(0, 0.03, 0);
  anchorGroup.add(panelGroup);

  // Panel backdrop (also intercepts clicks so taps on gaps inside the panel don't hit planets behind it)
  const panelBgGeo = new THREE.PlaneGeometry(0.50, 0.285);
  geometries.push(panelBgGeo);
  const panelBgMat = new THREE.MeshBasicMaterial({
    color: 0x060b16,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  materials.push(panelBgMat);
  const panelBgMesh = new THREE.Mesh(panelBgGeo, panelBgMat);
  panelBgMesh.name = 'xr-menu-panel-backdrop';
  panelBgMesh.position.set(0, 0, -0.002);
  panelBgMesh.renderOrder = 215;
  panelGroup.add(panelBgMesh);

  // Subtle cyan border frame around panel
  const borderEdges = new THREE.EdgesGeometry(panelBgGeo);
  geometries.push(borderEdges);
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  materials.push(borderMat);
  const borderLines = new THREE.LineSegments(borderEdges, borderMat);
  borderLines.position.set(0, 0, -0.001);
  borderLines.renderOrder = 216;
  panelGroup.add(borderLines);

  // Panel header strip (system name + live speed)
  const headerSurface = createCanvasSurface(768, 96);
  let headerTexture: THREE.CanvasTexture | null = null;
  if (headerSurface) {
    paintHeaderCanvas(headerSurface.ctx, 768, 96, state);
    headerTexture = new THREE.CanvasTexture(headerSurface.canvas);
    headerTexture.colorSpace = THREE.SRGBColorSpace;
    headerTexture.needsUpdate = true;
    textures.push(headerTexture);
  }
  const headerGeo = new THREE.PlaneGeometry(0.468, 0.056);
  geometries.push(headerGeo);
  const headerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: headerTexture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  materials.push(headerMat);
  const headerMesh = new THREE.Mesh(headerGeo, headerMat);
  headerMesh.position.set(0, 0.102, 0.001);
  headerMesh.renderOrder = 218;
  panelGroup.add(headerMesh);

  // 8 interactive action buttons in a 4x2 grid
  interface BuiltButtonEntry {
    spec: ButtonSpec;
    mesh: THREE.Mesh;
    surface: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null;
    texture: THREE.CanvasTexture | null;
  }

  const buttonEntries: BuiltButtonEntry[] = [];
  const btnW = 0.111;
  const btnH = 0.088;
  const gapX = 0.009;
  const gapY = 0.012;
  const gridWidth = 4 * btnW + 3 * gapX;
  const startX = -gridWidth * 0.5 + btnW * 0.5;
  const row0Y = 0.018;
  const row1Y = row0Y - btnH - gapY;

  const btnGeo = new THREE.PlaneGeometry(btnW, btnH);
  geometries.push(btnGeo);

  for (const spec of PANEL_BUTTON_SPECS) {
    const surface = createCanvasSurface(256, 200);
    let tex: THREE.CanvasTexture | null = null;
    if (surface) {
      const lbl = getButtonLabel(spec.action, state);
      paintActionButtonCanvas(
        surface.ctx,
        256,
        200,
        lbl.primary,
        lbl.secondary,
        spec.accentHex,
        Boolean(spec.danger),
        false
      );
      tex = new THREE.CanvasTexture(surface.canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      textures.push(tex);
    }

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(btnGeo, mat);
    mesh.name = `xr-menu-btn-${spec.action}`;
    const x = startX + spec.col * (btnW + gapX);
    const y = spec.row === 0 ? row0Y : row1Y;
    mesh.position.set(x, y, 0.003);
    mesh.renderOrder = 220;
    mesh.userData.xrMenuAction = spec.action satisfies XrMenuActionId;
    panelGroup.add(mesh);

    buttonEntries.push({ spec, mesh, surface, texture: tex });
  }

  const redrawToggleButton = () => {
    if (!toggleSurface || !toggleTexture) return;
    paintToggleButtonCanvas(
      toggleSurface.ctx,
      256,
      256,
      menuOpen,
      flashedAction === 'toggle-menu'
    );
    toggleTexture.needsUpdate = true;
  };

  const redrawHeader = () => {
    if (!headerSurface || !headerTexture) return;
    paintHeaderCanvas(headerSurface.ctx, 768, 96, state);
    headerTexture.needsUpdate = true;
  };

  const redrawActionButton = (entry: BuiltButtonEntry) => {
    if (!entry.surface || !entry.texture) return;
    const lbl = getButtonLabel(entry.spec.action, state);
    paintActionButtonCanvas(
      entry.surface.ctx,
      256,
      200,
      lbl.primary,
      lbl.secondary,
      entry.spec.accentHex,
      Boolean(entry.spec.danger),
      flashedAction === entry.spec.action
    );
    entry.texture.needsUpdate = true;
  };

  const redrawAllButtons = () => {
    redrawToggleButton();
    redrawHeader();
    for (const entry of buttonEntries) {
      redrawActionButton(entry);
    }
  };

  const setOpen = (open: boolean) => {
    if (menuOpen === open) return;
    menuOpen = open;
    panelGroup.visible = menuOpen;
    redrawToggleButton();
  };

  const toggleOpen = (): boolean => {
    setOpen(!menuOpen);
    return menuOpen;
  };

  const syncState = (next: XrSpatialMenuState) => {
    const changed =
      next.isPlaying !== state.isPlaying ||
      next.showLabels !== state.showLabels ||
      next.systemName !== state.systemName ||
      next.speedLabel !== state.speedLabel;
    if (!changed) return;
    state = { ...next };
    redrawHeader();
    for (const entry of buttonEntries) {
      if (entry.spec.action === 'toggle-play' || entry.spec.action === 'toggle-labels') {
        redrawActionButton(entry);
      }
    }
  };

  const flashAction = (action: XrMenuActionId) => {
    flashedAction = action;
    flashRemainingSec = 0.16;
    redrawAllButtons();
  };

  const getInteractiveMeshes = (): THREE.Object3D[] => {
    if (!root.visible) return [];
    if (!menuOpen) return [toggleMesh];
    return [toggleMesh, ...buttonEntries.map((b) => b.mesh), panelBgMesh];
  };

  const resolveActionFromHit = (
    obj: THREE.Object3D | null | undefined
  ): XrMenuActionId | null => {
    let cur: THREE.Object3D | null | undefined = obj;
    while (cur) {
      const action = cur.userData?.xrMenuAction as XrMenuActionId | undefined;
      if (action) return action;
      cur = cur.parent;
    }
    return null;
  };

  // Scratch vectors for zero-GC lazy head-follow damping in XR rig local space (physical meters)
  const _camWorldPos = new THREE.Vector3();
  const _camWorldQuat = new THREE.Quaternion();
  const _rigInvMat = new THREE.Matrix4();
  const _rigWorldQuat = new THREE.Quaternion();
  const _rigInvQuat = new THREE.Quaternion();
  const _camLocalPos = new THREE.Vector3();
  const _camLocalQuat = new THREE.Quaternion();
  const _forward = new THREE.Vector3();
  const _targetPos = new THREE.Vector3();
  const _targetQuat = new THREE.Quaternion();
  const _lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  const updateFollowPose = (xrCamera: THREE.Camera, xrRig: THREE.Group, dt: number) => {
    if (!root.visible) return;

    if (flashRemainingSec > 0) {
      flashRemainingSec -= dt;
      if (flashRemainingSec <= 0) {
        flashRemainingSec = 0;
        flashedAction = null;
        redrawAllButtons();
      }
    }

    xrRig.updateMatrixWorld(true);
    xrCamera.updateMatrixWorld(true);

    // Convert XR camera world pose into xrRig local space (guaranteed physical meters in both VR and AR)
    xrCamera.getWorldPosition(_camWorldPos);
    xrCamera.getWorldQuaternion(_camWorldQuat);
    _rigInvMat.copy(xrRig.matrixWorld).invert();
    _camLocalPos.copy(_camWorldPos).applyMatrix4(_rigInvMat);
    xrRig.getWorldQuaternion(_rigWorldQuat);
    _rigInvQuat.copy(_rigWorldQuat).invert();
    _camLocalQuat.copy(_rigInvQuat).multiply(_camWorldQuat);

    // Project gaze forward onto the horizontal XZ plane so the menu stays upright and easy to read
    _forward.set(0, 0, -1).applyQuaternion(_camLocalQuat);
    _forward.y = 0;
    if (_forward.lengthSq() < 1e-4) {
      _forward.set(0, 0, -1);
    } else {
      _forward.normalize();
    }

    // Place menu ~0.70 m ahead of the user and ~0.12 m below eye level
    const followDistMeters = 0.7;
    const verticalOffsetMeters = -0.12;
    _targetPos.set(
      _camLocalPos.x + _forward.x * followDistMeters,
      _camLocalPos.y + verticalOffsetMeters,
      _camLocalPos.z + _forward.z * followDistMeters
    );

    const yawToUser = Math.atan2(-_forward.x, -_forward.z);
    // Slight upward tilt (~10 deg) so looking slightly down at the menu feels natural
    _lookEuler.set(-0.14, yawToUser, 0, 'YXZ');
    _targetQuat.setFromEuler(_lookEuler);

    if (!hasInitializedPose) {
      anchorGroup.position.copy(_targetPos);
      anchorGroup.quaternion.copy(_targetQuat);
      hasInitializedPose = true;
      return;
    }

    // Lazy head follow: slightly slower while panel is open so buttons feel rock-steady when pinching
    const clampedDt = Math.min(0.1, Math.max(0.001, dt));
    const posLambda = menuOpen ? 2.4 : 4.2;
    const rotLambda = menuOpen ? 3.2 : 5.0;
    anchorGroup.position.x = THREE.MathUtils.damp(
      anchorGroup.position.x,
      _targetPos.x,
      posLambda,
      clampedDt
    );
    anchorGroup.position.y = THREE.MathUtils.damp(
      anchorGroup.position.y,
      _targetPos.y,
      posLambda,
      clampedDt
    );
    anchorGroup.position.z = THREE.MathUtils.damp(
      anchorGroup.position.z,
      _targetPos.z,
      posLambda,
      clampedDt
    );

    const rotAlpha = 1 - Math.exp(-rotLambda * clampedDt);
    anchorGroup.quaternion.slerp(_targetQuat, rotAlpha);
  };

  const resetFollowPose = () => {
    hasInitializedPose = false;
  };

  const dispose = () => {
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    for (const tex of textures) tex.dispose();
    geometries.length = 0;
    materials.length = 0;
    textures.length = 0;
  };

  return {
    root,
    getInteractiveMeshes,
    resolveActionFromHit,
    isOpen: () => menuOpen,
    setOpen,
    toggleOpen,
    syncState,
    flashAction,
    updateFollowPose,
    resetFollowPose,
    dispose,
  };
}
