// Shared math helpers: easing, seeded randomness, smooth noise, interpolation of keyed tracks.
import * as THREE from "three";

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const ease = {
  linear: (t) => t,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  inSine: (t) => 1 - Math.cos((t * Math.PI) / 2),
  outSine: (t) => Math.sin((t * Math.PI) / 2),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inCubic: (t) => t * t * t,
  inQuad: (t) => t * t,
  inQuart: (t) => t ** 4,
  inQuint: (t) => t ** 5,
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t, s = 1.6) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  inOutBack: (t, s = 1.4) => { const c = s * 1.525; return t < 0.5 ? (Math.pow(2 * t, 2) * ((c + 1) * 2 * t - c)) / 2 : (Math.pow(2 * t - 2, 2) * ((c + 1) * (t * 2 - 2) + c) + 2) / 2; },
  outElastic: (t) => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};
// unknown names throw (a typo used to fall back to inOutCubic silently and broke whip timing in BENCH_022)
export const getEase = (name) => { if (!ease[name]) throw new Error(`Unknown ease "${name}". Known: ${Object.keys(ease).join(", ")}`); return ease[name]; };

// Mulberry32 seeded PRNG so worlds are reproducible from a seed.
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  return f;
}

// 1D value noise for organic micro-motion (deterministic in time).
const perm = Array.from({ length: 512 }, (_, i) => { const r = rng(1337 + (i % 256)); return r(); });
export function noise1(x, seed = 0) {
  const xi = Math.floor(x), xf = x - xi;
  const a = perm[(xi + seed * 31) & 255], b = perm[(xi + 1 + seed * 31) & 255];
  const u = xf * xf * (3 - 2 * xf);
  return (a + (b - a) * u) * 2 - 1;
}
export const fbm1 = (x, seed = 0) => noise1(x, seed) * 0.6 + noise1(x * 2.13, seed + 7) * 0.3 + noise1(x * 4.37, seed + 13) * 0.1;

// Envelope for a timed action: 0 before start, eases to 1 over `inDur`, holds, eases out over `outDur`.
export function envelope(t, start, end, inDur = 0.25, outDur = 0.3, inEase = ease.inOutCubic, outEase = ease.inOutCubic) {
  if (t <= start || t >= end) return 0;
  const a = clamp((t - start) / Math.max(1e-3, inDur));
  const b = clamp((end - t) / Math.max(1e-3, outDur));
  return Math.min(inEase(a), outEase(b));
}

// Sample a keyed track [{t, v}] where v is a number, array or object of numbers.
export function sampleTrack(keys, t, easeName = "inOutCubic") {
  if (!keys || !keys.length) return undefined;
  if (t <= keys[0].t) return keys[0].v;
  if (t >= keys[keys.length - 1].t) return keys[keys.length - 1].v;
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t < t) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const u = getEase(k1.ease || easeName)(clamp((t - k0.t) / Math.max(1e-4, k1.t - k0.t)));
  return mix(k0.v, k1.v, u);
}
export function mix(a, b, u) {
  if (typeof a === "number") return lerp(a, b, u);
  if (Array.isArray(a)) return a.map((x, i) => lerp(x, b[i], u));
  const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, u); return o;
}

export const v3 = (a) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const deg = (d) => (d * Math.PI) / 180;
