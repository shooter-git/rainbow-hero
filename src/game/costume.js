// Costume pieces drawn round the head drawing itself (not part of a 3D suit model), so they always
// line up with it exactly: same billboard, same turn, same mirroring. They only ever frame the
// drawing; the face (glasses, eyes, smile, tongue) is always left showing. The drawing itself is
// never changed.
//
// Units are the head card's own: it's HEAD_SIZE (1.02) across, centred on the origin, x to the
// viewer's right, y up, +z toward the camera. The face outline in the drawing is roughly an ellipse
// centred at (-0.025, -0.005), 0.355 across and 0.39 tall; the glasses reach out to x = +-0.36.
import { THREE, withOutline } from '../engine/gfx.js';

const FACE = { x: -0.025, y: -0.005 };
// The opening the face shows through (just outside the glasses and the face outline).
const OPEN = { rx: 0.4, ry: 0.44 };
// The hood frames the face from low on one cheek, over the top, to low on the other; the chin
// (and the tongue) is left open.
const A0 = -0.95, A1 = Math.PI + 0.95;

const flat = (color) => new THREE.MeshBasicMaterial({ color, fog: true });

// An extruded 2D shape, a hair in front of the drawing, with an ink outline like the drawing's.
function piece(shape, color, z, outline = 0.012) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 18 });
  const m = new THREE.Mesh(geo, flat(color));
  m.position.z = z;
  m.renderOrder = 3;
  if (outline) withOutline(m, outline);
  return m;
}

const ellipse = (cx, cy, rx, ry) => { const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, 0); return s; };
const circle = (cx, cy, r) => ellipse(cx, cy, r, r);

// A band round the face from angle a0 to a1, between two ellipses; `bumps` scallops its outer edge
// (a fluffy trim).
function arcBand(c, rIn, rOut, a0, a1, bumps = 0, bumpH = 0) {
  const s = new THREE.Shape(), n = 64;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, k = bumps ? Math.abs(Math.sin((i / n) * Math.PI * bumps)) * bumpH : 0;
    const x = c.x + Math.cos(a) * (rOut.rx + k), y = c.y + Math.sin(a) * (rOut.ry + k);
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + (a1 - a0) * i / n;
    s.lineTo(c.x + Math.cos(a) * rIn.rx, c.y + Math.sin(a) * rIn.ry);
  }
  return s;
}

// The Buc-ee's Christmas elf hood: { front, back } groups to add to the head card.
export function makeBuceesHood() {
  const brown = '#9a6234', cream = '#f6dfb4', green = '#3fb04a', white = '#fbf7ee', ink = '#23272e';
  // ---- From the front: green hood, fluffy white trim round the face, Buc-ee's face on top.
  const front = new THREE.Group();
  front.add(piece(arcBand(FACE, { rx: OPEN.rx + 0.06, ry: OPEN.ry + 0.06 }, { rx: 0.555, ry: 0.6 }, A0, A1), green, 0.004));
  front.add(piece(arcBand(FACE, OPEN, { rx: OPEN.rx + 0.075, ry: OPEN.ry + 0.075 }, A0 - 0.05, A1 + 0.05, 13, 0.03), white, 0.014));
  // Ears, then the beaver's head sitting on top of the hood.
  for (const s of [-1, 1]) {
    front.add(piece(circle(FACE.x + s * 0.205, 0.76, 0.07), brown, 0.02));
    front.add(piece(circle(FACE.x + s * 0.205, 0.765, 0.038), cream, 0.034, 0));
  }
  front.add(piece(ellipse(FACE.x, 0.6, 0.25, 0.16), brown, 0.026));
  for (const s of [-1, 1]) {
    front.add(piece(ellipse(FACE.x + s * 0.095, 0.64, 0.06, 0.07), '#ffffff', 0.04, 0.008));
    front.add(piece(circle(FACE.x + s * 0.085, 0.625, 0.03), ink, 0.054, 0));
    front.add(piece(circle(FACE.x + s * 0.075, 0.645, 0.01), '#ffffff', 0.066, 0));
  }
  front.add(piece(ellipse(FACE.x, 0.5, 0.13, 0.075), cream, 0.04));
  front.add(piece(ellipse(FACE.x, 0.53, 0.045, 0.03), ink, 0.054, 0));
  // Two buck teeth peeking out under the muzzle.
  for (const s of [-1, 1]) {
    const t = new THREE.Shape();
    const x0 = FACE.x + s * 0.004, x1 = FACE.x + s * 0.034;
    t.moveTo(x0, 0.45); t.lineTo(x1, 0.45); t.lineTo(x1, 0.405); t.quadraticCurveTo((x0 + x1) / 2, 0.395, x0, 0.405); t.lineTo(x0, 0.45);
    front.add(piece(t, '#ffffff', 0.036, 0.006));
  }
  // ---- From behind: the green hood covers the back of his head, with the fluffy trim round its
  // edge, the ears, and the elf point curling down to a white pompom.
  const back = new THREE.Group();
  // (no bigger than the head itself, so it doesn't block the view from behind)
  back.add(piece(ellipse(0, 0.0, 0.5, 0.52), white, 0.004));
  back.add(piece(ellipse(0, 0.02, 0.45, 0.48), green, 0.014));
  for (const s of [-1, 1]) {
    back.add(piece(circle(s * 0.2, 0.52, 0.065), brown, 0.008));
  }
  const tip = new THREE.Shape();
  tip.moveTo(-0.1, 0.34);
  tip.bezierCurveTo(-0.26, 0.28, -0.4, 0.02, -0.45, -0.3);
  tip.lineTo(-0.38, -0.29);
  tip.bezierCurveTo(-0.3, 0.0, -0.18, 0.15, 0.06, 0.24);
  tip.lineTo(-0.1, 0.34);
  back.add(piece(tip, '#34973f', 0.026, 0.01));
  back.add(piece(circle(-0.43, -0.36, 0.075), white, 0.04));
  back.visible = false;
  return { front, back };
}
