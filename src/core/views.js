// Camera views and how the stick maps to the world in each one.
// Rule of thumb for every view: pushing the stick toward a direction on screen moves the
// hero toward that direction on screen. Tests in tests/views.test.mjs check this per view.

import { forwardOf, rightOf, clamp } from './math.js';

// control:
//   lane   - side scroller: left/right along the course, depth is locked
//   runner - over-the-shoulder chase: runs forward on its own, stick steers
//   camera - free movement relative to the camera (shoulder, top-down, diorama)
//   tank   - first person: up walks forward, left/right turns
//   fly    - on-rails flight: flies forward on its own, stick moves around the screen
export const VIEWS = {
  side:     { id: 'side',     name: 'Side Scroller',     control: 'lane',   speed: 7.5, icon: '↔' },
  chase:    { id: 'chase',    name: 'Chase Run',         control: 'runner', speed: 8.5, icon: '⇡' },
  shoulder: { id: 'shoulder', name: 'Over the Shoulder', control: 'camera', speed: 6.5, icon: '✥' },
  first:    { id: 'first',    name: 'First Person',      control: 'tank',   speed: 4.2, turnRate: 1.9, icon: '👓' },
  top:      { id: 'top',      name: 'Top Down',          control: 'camera', speed: 7,   icon: '⊕' },
  iso:      { id: 'iso',      name: 'Diorama',           control: 'camera', speed: 6.5, icon: '◇' },
  rail:     { id: 'rail',     name: 'Sky Ride',          control: 'fly',    speed: 10,  icon: '✈' },
  planet:   { id: 'planet',   name: 'Tiny Planets',      control: 'planet', speed: 6.4, icon: '🪐' },
};

export const VIEW_IDS = Object.keys(VIEWS);

// Which way the camera looks (yaw) for a view, given the zone's course direction and the hero.
export function cameraYaw(viewId, zoneYaw, heroHeading, orbit = 0) {
  switch (viewId) {
    case 'side': return zoneYaw + Math.PI / 2;
    case 'first': return heroHeading;
    case 'iso': return zoneYaw + Math.PI / 4 + orbit;
    case 'shoulder': return zoneYaw + orbit;
    default: return zoneYaw;
  }
}

// Turn stick input (x right, y up, each -1..1) into a world move for the view.
// Returns { x, z } (world move direction, length <= 1), `turn` (yaw rate -1..1, positive = left)
// and `rise` (-1..1, flying only).
export function stickToWorld(viewId, stick, camYaw) {
  const view = VIEWS[viewId] || VIEWS.side;
  const sx = clamp(stick.x, -1, 1);
  const sy = clamp(stick.y, -1, 1);
  const r = rightOf(camYaw);
  const f = forwardOf(camYaw);
  switch (view.control) {
    case 'lane':
      return { x: r.x * sx, z: r.z * sx, turn: 0, rise: 0 };
    case 'tank':
      return { x: f.x * sy, z: f.z * sy, turn: -sx, rise: 0 };
    case 'fly':
      return { x: r.x * sx, z: r.z * sx, turn: 0, rise: sy };
    default: {
      let x = r.x * sx + f.x * sy;
      let z = r.z * sx + f.z * sy;
      const m = Math.hypot(x, z);
      if (m > 1) { x /= m; z /= m; }
      return { x, z, turn: 0, rise: 0 };
    }
  }
}

// When the view changes while the stick is held, keep the held direction meaning what it
// meant before (so "holding right" doesn't suddenly become "strafe right") until the player
// lets go or clearly changes direction.
export class ControlLatch {
  constructor() { this.active = false; this.stick = { x: 0, y: 0 }; this.move = { x: 0, z: 0 }; }

  capture(stick, move) {
    const m = Math.hypot(stick.x, stick.y);
    if (m < 0.3) { this.active = false; return; }
    const mm = Math.hypot(move.x, move.z);
    // Nothing to remember when the held stick wasn't moving the hero (e.g. turning in first person).
    if (mm < 0.1) { this.active = false; return; }
    this.active = true;
    this.stick = { x: stick.x / m, y: stick.y / m };
    this.move = { x: move.x / mm, z: move.z / mm };
  }

  // Returns the latched world move, or null once the latch is released.
  apply(stick) {
    if (!this.active) return null;
    const m = Math.hypot(stick.x, stick.y);
    if (m < 0.25) { this.active = false; return null; }
    const dot = (stick.x * this.stick.x + stick.y * this.stick.y) / m;
    if (dot < 0.77) { this.active = false; return null; } // more than ~40 degrees away
    return { x: this.move.x * Math.min(1, m), z: this.move.z * Math.min(1, m), turn: 0, rise: 0 };
  }
}
