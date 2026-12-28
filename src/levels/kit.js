// Building blocks for level data. Units are meters; the course runs along +x and the side
// camera looks in from +z. Every piece is an axis-aligned box: [x0, y0, z0, x1, y1, z1].

export const ground = (x0, x1, z0 = -3, z1 = 3, top = 0, style = 'grass') => ({ b: [x0, top - 5, z0, x1, top, z1], style });
export const ledge = (x0, x1, y, z0 = -1.6, z1 = 1.6) => ({ b: [x0, y - 0.45, z0, x1, y, z1], style: 'cloud', oneWay: true });
export const block = (x0, y0, z0, x1, y1, z1, style = 'wood') => ({ b: [x0, y0, z0, x1, y1, z1], style });
export const pillar = (x, z, half, top, style = 'stone', bottom = -5) => ({ b: [x - half, bottom, z - half, x + half, top, z + half], style });
export const wall = (x0, z0, x1, z1, h = 3.2, style = 'cardboard', y0 = 0) => ({ b: [x0, y0, z0, x1, y0 + h, z1], style, noScatter: true });
// Low guard rails along both edges of a road so steering can't tip you off the side. An
// invisible wall above each rail stops hops (and knockbacks) from carrying you over it.
export const rails = (x0, x1, z0, z1, style = 'rail', h = 0.7) => [
  { b: [x0, 0, z0, x1, h, z0 + 0.3], style, noScatter: true },
  { b: [x0, 0, z1 - 0.3, x1, h, z1], style, noScatter: true },
  { b: [x0, h, z0, x1, h + 4, z0 + 0.3], invisible: true },
  { b: [x0, h, z1 - 0.3, x1, h + 4, z1], invisible: true },
];
// A fence ring around a rectangle (for 3D areas), with optional openings: [[side, from, to]].
export const pen = (x0, z0, x1, z1, h = 0.8, style = 'rail', gaps = []) => {
  const out = [];
  const edge = (side, a0, a1, mk) => {
    const cuts = gaps.filter((g) => g[0] === side).sort((a, b) => a[1] - b[1]);
    let a = a0;
    for (const [, g0, g1] of cuts) { if (g0 > a) out.push(mk(a, g0)); a = Math.max(a, g1); }
    if (a < a1) out.push(mk(a, a1));
  };
  edge('n', x0, x1, (a, b) => ({ b: [a, 0, z0, b, h, z0 + 0.3], style, noScatter: true }));
  edge('s', x0, x1, (a, b) => ({ b: [a, 0, z1 - 0.3, b, h, z1], style, noScatter: true }));
  edge('w', z0, z1, (a, b) => ({ b: [x0, 0, a, x0 + 0.3, h, b], style, noScatter: true }));
  edge('e', z0, z1, (a, b) => ({ b: [x1 - 0.3, 0, a, x1, h, b], style, noScatter: true }));
  return out;
};
// A ramp: ground that slopes from height y0 at x0 up (or down) to y1 at x1 across z0..z1.
// rampZ slopes along z instead (y0 at z0, y1 at z1), across x0..x1.
export const ramp = (x0, x1, z0, z1, y0, y1, style = 'grass', bottom = null) =>
  ({ ramp: { axis: 'x', a0: x0, a1: x1, c0: z0, c1: z1, y0, y1, bottom: bottom ?? Math.min(y0, y1) - 5 }, style });
export const rampZ = (z0, z1, x0, x1, y0, y1, style = 'grass', bottom = null) =>
  ({ ramp: { axis: 'z', a0: z0, a1: z1, c0: x0, c1: x1, y0, y1, bottom: bottom ?? Math.min(y0, y1) - 5 }, style });
// The collision boxes for a ramp: thin steps no taller than a stair, so he walks (and slides)
// smoothly. Returns [x0, y0, z0, x1, y1, z1] arrays.
export function rampSlices(R) {
  const len = R.a1 - R.a0, n = Math.max(1, Math.ceil(Math.abs(R.y1 - R.y0) / 0.2));
  const out = [];
  for (let i = 0; i < n; i++) {
    const a0 = R.a0 + (len * i) / n, a1 = R.a0 + (len * (i + 1)) / n, top = R.y0 + (R.y1 - R.y0) * (i + 0.5) / n;
    out.push(R.axis === 'x' ? [a0, R.bottom, R.c0, a1, top, R.c1] : [R.c0, R.bottom, a0, R.c1, top, a1]);
  }
  return out;
}
// A platform that slides back and forth along an axis.
export const mover = (x0, y, z0, x1, z1, axis, range, speed = 1.3, style = 'wood', phase = 0) =>
  ({ b: [x0, y - 0.45, z0, x1, y, z1], style, move: { axis, range, speed, phase } });
// Stairs rising along +x.
export const stairs = (x0, z0, z1, steps, run = 2, rise = 1.1, style = 'wood') =>
  Array.from({ length: steps }, (_, i) => block(x0 + i * run, 0, z0, x0 + (i + 1) * run, rise * (i + 1), z1, style));
