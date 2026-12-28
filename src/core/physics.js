// Box-world physics for the hero and enemies. Everything solid is an axis-aligned box.
// Bodies stand on their feet: (x, y, z) is the bottom-center, hw/hd are half width/depth, h is height.

const EPS = 1e-4;
export const STEP_HEIGHT = 0.36;

export function box(x0, y0, z0, x1, y1, z1, extra = {}) {
  return {
    min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
    max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
    ...extra,
  };
}

export function bodyBox(b) {
  return { min: [b.x - b.hw, b.y, b.z - b.hd], max: [b.x + b.hw, b.y + b.h, b.z + b.hd] };
}

export function overlaps(a, b) {
  return a.min[0] < b.max[0] - EPS && a.max[0] > b.min[0] + EPS &&
         a.min[1] < b.max[1] - EPS && a.max[1] > b.min[1] + EPS &&
         a.min[2] < b.max[2] - EPS && a.max[2] > b.min[2] + EPS;
}

export function pointInBox(x, y, z, b) {
  return x >= b.min[0] && x <= b.max[0] && y >= b.min[1] && y <= b.max[1] && z >= b.min[2] && z <= b.max[2];
}

function blocks(solid, b, axis, dir, prevFeet) {
  if (solid.disabled) return false;
  if (!solid.oneWay) return true;
  // One-way platforms only stop things falling onto them from above.
  return axis === 1 && dir < 0 && prevFeet >= solid.max[1] - 0.02;
}

function sweepAxis(b, axis, delta, solids, result) {
  if (!delta) return;
  const prevFeet = b.y;
  if (axis === 0) b.x += delta; else if (axis === 1) b.y += delta; else b.z += delta;
  const dir = Math.sign(delta);
  const bb = bodyBox(b);
  for (const s of solids) {
    if (!overlaps(bb, s) || !blocks(s, b, axis, dir, prevFeet)) continue;
    if (axis === 1) {
      if (dir < 0) { b.y = s.max[1]; result.ground = s; } else { b.y = s.min[1] - b.h; result.ceiling = s; }
    } else {
      // Small ledges: step up instead of stopping.
      const rise = s.max[1] - b.y;
      if (!s.oneWay && rise > 0 && rise <= STEP_HEIGHT && result.canStep && !hitsAny({ ...b, y: s.max[1] + EPS }, solids)) {
        b.y = s.max[1] + EPS; result.stepped = true; result.ground = s;
        refresh(bb, b);
        continue;
      }
      const half = axis === 0 ? b.hw : b.hd;
      const v = dir > 0 ? s.min[axis] - half - EPS : s.max[axis] + half + EPS;
      if (axis === 0) b.x = v; else b.z = v;
      if (axis === 0) result.hitX = s; else result.hitZ = s;
    }
    refresh(bb, b);
  }
}

function refresh(bb, b) {
  bb.min[0] = b.x - b.hw; bb.max[0] = b.x + b.hw;
  bb.min[1] = b.y; bb.max[1] = b.y + b.h;
  bb.min[2] = b.z - b.hd; bb.max[2] = b.z + b.hd;
}

export function hitsAny(b, solids) {
  const bb = bodyBox(b);
  return solids.some((s) => !s.disabled && !s.oneWay && overlaps(bb, s));
}

// Move a body by (dx, dy, dz) against solid boxes. Horizontal first so running into a wall
// never pops you on top of it, then vertical.
export function moveBody(b, dx, dy, dz, solids, canStep = true) {
  const result = { ground: null, ceiling: null, hitX: null, hitZ: null, stepped: false, canStep: canStep && dy <= 0.05 };
  // Split big moves so fast things can't tunnel through thin platforms.
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.25));
  for (let i = 0; i < steps; i++) {
    sweepAxis(b, 0, dx / steps, solids, result);
    sweepAxis(b, 2, dz / steps, solids, result);
    sweepAxis(b, 1, dy / steps, solids, result);
  }
  return result;
}

// Is there ground right under the body (used for coyote time and edge checks)?
export function groundBelow(b, solids, reach = 0.08) {
  const probe = { min: [b.x - b.hw + 0.02, b.y - reach, b.z - b.hd + 0.02], max: [b.x + b.hw - 0.02, b.y + 0.01, b.z + b.hd - 0.02] };
  for (const s of solids) {
    if (s.disabled) continue;
    if (overlaps(probe, s) && s.max[1] <= b.y + 0.02) return s;
  }
  return null;
}

// Is this gate (a box: { min, max }) between two spots, looking down from above?
export function gateBetween(box, ax, az, bx, bz) {
  const cx = (box.min[0] + box.max[0]) / 2, cz = (box.min[2] + box.max[2]) / 2;
  if (Math.hypot(ax - cx, az - cz) > 20) return false;
  return box.max[0] - box.min[0] < box.max[2] - box.min[2] ? (ax - cx) * (bx - cx) < 0 : (az - cz) * (bz - cz) < 0;
}

// Highest solid top under (x, z) at or below y — used for shadows and enemy edge sensing.
export function floorHeight(x, z, y, solids) {
  let best = -Infinity;
  for (const s of solids) {
    if (s.disabled) continue;
    if (x >= s.min[0] && x <= s.max[0] && z >= s.min[2] && z <= s.max[2] && s.max[1] <= y + 0.05 && s.max[1] > best) best = s.max[1];
  }
  return best;
}

// Distance along a ray (unit dir) to the first solid it hits, or maxDist. Used to keep
// 3D cameras from going through walls.
export function rayCast(ox, oy, oz, dx, dy, dz, maxDist, solids, skipOneWay = true) {
  let best = maxDist;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  for (const s of solids) {
    if (s.disabled || (skipOneWay && s.oneWay) || s.noCamera) continue;
    let t0 = 0, t1 = best, hit = true;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < s.min[a] || o[a] > s.max[a]) { hit = false; break; }
        continue;
      }
      let ta = (s.min[a] - o[a]) / d[a], tb = (s.max[a] - o[a]) / d[a];
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) { hit = false; break; }
    }
    if (hit && t0 > 0 && t0 < best) best = t0;
  }
  return best;
}
