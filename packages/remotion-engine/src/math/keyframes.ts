import type { CameraKeyframe, EasingType } from "@depthforge/shared";

/**
 * Deterministic seeded PRNG (mulberry32) following GovinduSasanka/opus-motion-library
 * so every Remotion frame renders identically across distributed workers.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Motion Canvas-inspired easing curve library for camera rigs and depth parallax.
 */
export function applyEasing(t: number, easing: EasingType): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case "linear":
      return x;
    case "easeInOutCubic":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "easeOutBack": {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case "easeInOutExpo":
      if (x === 0) return 0;
      if (x === 1) return 1;
      return x < 0.5
        ? Math.pow(2, 20 * x - 10) / 2
        : (2 - Math.pow(2, -20 * x + 10)) / 2;
    case "easeOutElastic": {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case "spring":
      return 1 - Math.exp(-6.5 * x) * Math.cos(10 * x);
    default:
      return x;
  }
}

export interface EvaluatedCamera {
  x: number;
  y: number;
  z: number;
  tiltX: number;
  panY: number;
  rollZ: number;
  fov: number;
}

/**
 * Evaluates a camera rig across sorted Motion Canvas-style keyframes at normalized progress [0..1].
 */
export function evaluateCameraRig(
  keyframes: CameraKeyframe[],
  normalizedTime: number
): EvaluatedCamera {
  if (keyframes.length === 0) {
    return { x: 0, y: 0, z: 6, tiltX: 0, panY: 0, rollZ: 0, fov: 38 };
  }
  const sorted = [...keyframes].sort((a, b) => a.at - b.at);
  const t = clamp(normalizedTime, 0, 1);

  if (t <= sorted[0].at) {
    const k = sorted[0];
    return { x: k.x, y: k.y, z: k.z, tiltX: k.tiltX, panY: k.panY, rollZ: k.rollZ, fov: k.fov };
  }
  if (t >= sorted[sorted.length - 1].at) {
    const k = sorted[sorted.length - 1];
    return { x: k.x, y: k.y, z: k.z, tiltX: k.tiltX, panY: k.panY, rollZ: k.rollZ, fov: k.fov };
  }

  let prev = sorted[0];
  let next = sorted[1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (t >= sorted[i].at && t <= sorted[i + 1].at) {
      prev = sorted[i];
      next = sorted[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.at - prev.at);
  const eased = applyEasing((t - prev.at) / span, next.easing);

  return {
    x: lerp(prev.x, next.x, eased),
    y: lerp(prev.y, next.y, eased),
    z: lerp(prev.z, next.z, eased),
    tiltX: lerp(prev.tiltX, next.tiltX, eased),
    panY: lerp(prev.panY, next.panY, eased),
    rollZ: lerp(prev.rollZ, next.rollZ, eased),
    fov: lerp(prev.fov, next.fov, eased),
  };
}
