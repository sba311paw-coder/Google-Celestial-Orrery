import * as THREE from 'three';
import {
  bvColorIndexToRgb,
  HygStarCatalog,
  magnitudeToBrightness,
  magnitudeToPointSize,
} from '../data/hygStars';

/**
 * Radius of the HYG real star sphere in scene units.
 * Placed inside the ESO Milky Way sky sphere (450) and anchored to the active
 * viewer position so background stars stay at effective infinity without parallax.
 */
export const HYG_STAR_SKY_RADIUS = 435;

export interface BuiltHygStarSky {
  root: THREE.Group;
  setCatalog: (catalog: HygStarCatalog | null) => void;
  update: (
    anchorPos: THREE.Vector3,
    brightness: number,
    pixelRatio: number,
    visible: boolean,
    isXrPresenting?: boolean
  ) => void;
  isLoaded: () => boolean;
  getStarCount: () => number;
  dispose: () => void;
}

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;

  uniform float uPixelRatio;
  uniform float uSizeScale;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * uSizeScale, 1.0, 26.0);
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uBrightness;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p) * 2.0;
    if (r > 1.0) discard;

    // Crisp airy-like stellar core with gentle tinted optical halo
    float r2 = r * r;
    float core = exp(-r2 * 7.8);
    float halo = exp(-r2 * 2.5) * 0.42;
    float intensity = (core + halo) * vAlpha * uBrightness;

    vec3 finalColor = mix(vColor, vec3(1.0), core * 0.52);
    gl_FragColor = vec4(finalColor, clamp(intensity, 0.0, 1.0));
  }
`;

/**
 * Builds the single-draw-call real HYG star sky (`THREE.Points` + custom `ShaderMaterial`).
 * Calling `setCatalog(null)` or switching from `'all'` back to `'bright'` disposes the
 * previous GPU `BufferGeometry` immediately to free vertex memory.
 */
export function buildHygStarSky(): BuiltHygStarSky {
  const root = new THREE.Group();
  root.name = 'hyg-real-star-sky';
  root.visible = false;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: 1.0 },
      uSizeScale: { value: 1.0 },
      uBrightness: { value: 1.0 },
    },
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });

  let points: THREE.Points | null = null;
  let starCount = 0;

  const clearPoints = () => {
    if (points) {
      root.remove(points);
      points.geometry.dispose();
      points = null;
    }
    starCount = 0;
  };

  const setCatalog = (catalog: HygStarCatalog | null) => {
    clearPoints();
    if (!catalog || catalog.count === 0) {
      root.visible = false;
      return;
    }

    const n = catalog.count;
    const positions = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const colors = new Float32Array(n * 3);
    const alphas = new Float32Array(n);

    const dirs = catalog.directions;
    const mags = catalog.mag;
    const cis = catalog.ci;

    for (let i = 0; i < n; i += 1) {
      const i3 = i * 3;
      positions[i3] = dirs[i3] * HYG_STAR_SKY_RADIUS;
      positions[i3 + 1] = dirs[i3 + 1] * HYG_STAR_SKY_RADIUS;
      positions[i3 + 2] = dirs[i3 + 2] * HYG_STAR_SKY_RADIUS;

      const m = mags[i];
      sizes[i] = magnitudeToPointSize(m);
      alphas[i] = magnitudeToBrightness(m);

      const [r, g, b] = bvColorIndexToRgb(cis[i]);
      colors[i3] = r;
      colors[i3 + 1] = g;
      colors[i3 + 2] = b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(0, 0, 0),
      HYG_STAR_SKY_RADIUS + 1
    );

    const nextPoints = new THREE.Points(geometry, material);
    nextPoints.name = 'hyg-real-star-points';
    nextPoints.frustumCulled = false;
    nextPoints.renderOrder = -12;

    points = nextPoints;
    starCount = n;
    root.add(nextPoints);
  };

  const update = (
    anchorPos: THREE.Vector3,
    brightness: number,
    pixelRatio: number,
    visible: boolean,
    isXrPresenting = false
  ) => {
    const shouldShow = visible && points !== null && brightness > 0.005;
    root.visible = shouldShow;
    if (!shouldShow) return;

    root.position.copy(anchorPos);
    material.uniforms.uPixelRatio.value = Math.max(1, Math.min(2.5, pixelRatio));
    // Slightly crisper point sizing in stereo XR headsets so stars don't appear oversized
    material.uniforms.uSizeScale.value = isXrPresenting ? 0.85 : 1.0;
    material.uniforms.uBrightness.value = Math.max(0, Math.min(2.0, brightness));
  };

  const dispose = () => {
    clearPoints();
    material.dispose();
  };

  return {
    root,
    setCatalog,
    update,
    isLoaded: () => points !== null,
    getStarCount: () => starCount,
    dispose,
  };
}
