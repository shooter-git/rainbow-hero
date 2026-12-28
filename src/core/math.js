// Small math helpers shared by game logic. No three.js here so tests can import it in Node.

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Frame-rate independent exponential smoothing: move `a` toward `b`, `rate` ~ 1/seconds.
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export function dampAngle(a, b, rate, dt) {
  return a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));
}

// Yaw convention for the whole game: yaw 0 faces +x (down the level), yaw PI/2 faces -z
// (into the screen of the side camera). Three.js objects built facing +x use rotation.y = yaw.
export const forwardOf = (yaw) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
export const rightOf = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
export const yawOf = (x, z) => Math.atan2(-z, x);

export function len2(x, y) { return Math.hypot(x, y); }
