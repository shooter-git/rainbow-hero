// World systems for the "Around the World" levels: things to ride, pinball parts, launch pads,
// sunbeam mirrors, rolling pinballs, a chasing avalanche and animal critters.
//
// Level data (all optional):
//   rides:     [{ path: [[x,y,z]...], speed, size: [w, d], model, loop: true | 'pingpong' | false,
//                 start: 'auto' | 'step', wait, bob, sink, track: 'rails' | 'cable' | 'none', returns,
//                 oneWay (a train: it never heads back with you; it goes back empty once you've left) }]
//   bumpers:   [{ x, y, z, r, power }]
//   flippers:  [{ x, y, z, yaw, len, every }]           yaw = the way it flings you
//   launchers: [{ x, y, z, w, d, power, fwd, yaw, every, trigger: 'step', model }]
//   mirrors:   { mirrors: [{ x, y, z, state }], beams: [{ from: [x,y,z], dir, target: [x,y,z], gate }], color }  (a sunbeam, or a moonbeam)
//   pinballs:  [{ arena: [x0, z0, x1, z1], y, count, r, speed, until, color, emissive, doneText }]   until = gate id that stops them
//   chasers:   [{ trigger, from, to, speed, y, z0, z1, colors, shout }]  (an avalanche or a lava flow rolling along +x)
//   critters:  [{ model, x, y, z, anim, scale, yaw, path, speed }]   anim 'path' follows path (loops;
//                 belly: true slides along lying down)
//   decals:    [{ x, y, z, shape: 'circle'|'arrow'|'star'|'ring', size, color, yaw, blink }]  glowing floor paint
//   fireworks: [{ x, y, z, every, spread }]          bursts of colour in the night sky
//   aurora:    true | { colors: [...] }                  the southern lights rippling across the sky
//   signs:     [{ x, y, z, w, h, yaw, text, sub, bg, fg, border, lights }]   big painted boards (yaw 0 faces +z; -PI/2 faces -x)
//   falls:     [{ x, z, w, top, bottom, yaw, color }]   a waterfall pouring down (yaw 0 faces +z; PI/2 faces +x)
//   roads:     [{ b: [x0,y0,z0,x1,y1,z1], color }]   a crayon road drawn in by a giant crayon just ahead of
//                 you (an eraser chaser with erases: true rubs it out again behind you)
//   portals:   [{ a: [x,y,z], b: [x,y,z], color }]   a pair of swirling portals: step in one, pop out of the other
//   hoops:     [{ x, y, z, r, yaw, color }]            glowing rings to fly through (yaw 0: fly through along x)
//   laces:     [{ a: [x,y,z], b: [x,y,z], sag, color, r }]   a giant shoelace strung between two points
//                 (just the look: the level adds the steps you walk on)
//   blooms:    [{ x, y, z, r, color, base }]   a closed flower bud on a stalk: shoot it and it bursts into a
//                 big flower to stand on (y = the top of the open flower; base = where the stalk starts)
//   glasswall: { x0, x1, z, y0, y1 }   the greenhouse's tall glass back wall, with white window frames
//   pops:      [{ x, z, base, top, w, d, color, melt }]   a giant ice pop stuck stick-down in the snow (stand on
//                 its top); melt: true ones melt away under you and freeze back again
//   softserve: [{ x, y, z, r, h, colors }]   a giant soft-serve ice cream swirl in a waffle cone (just the look)
//   popups:    [{ b: [x0,y0,z0,x1,y1,z1], color, near }]   pop-up-book scenery: it springs up out of the
//                 page when you come near (within `near` metres) and you can stand on it
//   wheels:    [{ x, y, z, r, color }]   a Ferris wheel's frame (its gondolas are rides going round a circle)
//   carousels: [{ x, y, z, r, top }]      a carousel's platter, centre and canopy ring (its horses are rides)
//   drips:     [{ x, y, z, len }]   a stalactite hanging from the cave roof at y: walk under it and it shakes,
//                 then drops (it grows back a little later)
//   chimes:    { keys: [{ x, z, w, d, top, color, note }], tune: [key indices], gate, show: [x, y, z] }
//                 a crystal xylophone: each key rings a note when you land on it; hop the tune the music
//                 crystal (at show) plays and the gate opens
//   constellations: [{ stars: [[x,y,z]...], color }]   touch a star and a line of starlight draws itself
//                 to the next one: walk along it (the first star is always there to jump to)
//   orreries:  [{ x, y, z, armY, sun: { y, r }, planets: [{ orbit, size, speed, deck, color, ring }] }]
//                 a giant orrery: planets on brass arms going round the sun (stand on the planets)
//   photos:    [{ x, y, z, yaw }]   a photo spot: a giant camera on a tripod looking at a star on the
//                 ground; step on the star and it takes your picture (yaw = where the camera stands)
//   bridges:   [{ xs: [plank x...], y0, sag, z, depth, posts: [x0, x1], ropeY, ropeZ, collapse }]   a rope
//                 bridge: the planks dip under your feet and the bridge sways; with collapse, it gives
//                 way once you're halfway and the planks drop away behind you (they come back later)
//   lights:    [{ a: [x,y,z], b: [x,y,z], sag, n }]   a string of twinkling Christmas lights
//   spinners:  [{ x, y, z, r, h, axis: 'y'|'z', speed, colors }]   a giant spinning car-wash brush
//   rides with swing: { pivot: [x,y,z], len, amp, period, phase, yaw, tree }  a vine swing (a pendulum, not a path)
import { THREE, toon, withOutline, sparkleTexture, markerTexture, INK } from '../engine/gfx.js';
import { makeMergedModel, hasModel } from '../engine/models.js';
import { RoundedBoxGeometry } from '../../vendor/three.min.js';
import { box, overlaps, bodyBox, floorHeight } from '../core/physics.js';
import { forwardOf, clamp, damp } from '../core/math.js';

const RAINBOW = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
const inked = (m, t = 0.03) => { withOutline(m, t); m.castShadow = true; return m; };
const mesh = (geo, color, opts) => new THREE.Mesh(geo, toon(color, opts));
// Shared geometry, made once (bulbs, brush strips).
const geoCache = new Map();
const cached = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };
const fwd3 = (yaw) => { const f = forwardOf(yaw); return new THREE.Vector3(f.x, 0, f.z); };

// ---- Ride models (built in code, cartoon style) ---------------------------------------------------
function rideModel(kind, w, d, color) {
  const g = new THREE.Group();
  g.userData.color = color;
  const add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); g.add(m); return m; };
  switch (kind) {
    case 'gondola': {
      // A long black boat with curled ends and a red cushion; the deck is the top.
      const hull = inked(mesh(new THREE.BoxGeometry(w, 0.45, d * 0.8), '#2a2833'));
      add(hull, 0, -0.22, 0);
      for (const s of [-1, 1]) {
        const curl = inked(mesh(new THREE.TorusGeometry(0.35, 0.09, 6, 12, Math.PI), '#2a2833'));
        curl.rotation.y = Math.PI / 2; add(curl, s * (w / 2 + 0.05), 0.05, 0).rotation.z = s > 0 ? 0 : Math.PI;
      }
      add(inked(mesh(new THREE.BoxGeometry(w * 0.3, 0.15, d * 0.6), '#e8453c')), -w * 0.2, 0.08, 0);
      const ferro = inked(mesh(new THREE.BoxGeometry(0.08, 0.6, 0.35), '#ffc72c'));
      add(ferro, w / 2 + 0.1, 0.35, 0);
      break;
    }
    case 'raft': {
      for (let i = 0; i < 5; i++) {
        const log = inked(mesh(new THREE.CylinderGeometry(0.2, 0.2, w, 8), i % 2 ? '#b0703a' : '#9a5b2c'));
        log.rotation.z = Math.PI / 2;
        add(log, 0, -0.2, -d / 2 + (i + 0.5) * d / 5);
      }
      const mast = inked(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), '#7a4a26'));
      add(mast, -w * 0.3, 0.9, 0);
      const flag = mesh(new THREE.PlaneGeometry(0.8, 0.5), '#ff5e5e', { side: THREE.DoubleSide });
      add(flag, -w * 0.3 + 0.42, 1.55, 0);
      break;
    }
    case 'minecart': {
      const body = inked(mesh(new THREE.BoxGeometry(w, 0.8, d), '#8a93a6'));
      add(body, 0, -0.1, 0);
      add(inked(mesh(new THREE.BoxGeometry(w + 0.1, 0.1, d + 0.1), '#ffc72c')), 0, 0.3, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wheel = inked(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), '#3a3f4a'));
        wheel.rotation.x = Math.PI / 2; add(wheel, sx * w * 0.32, -0.55, sz * (d / 2 + 0.05));
      }
      break;
    }
    case 'cablecar': {
      // A red cabin with windows hanging from the cable; the floor is the platform.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.2, d), '#e8453c')), 0, -0.1, 0);
      for (const [x, z, sx, sz] of [[-w / 2, 0, 0.12, d], [w / 2, 0, 0.12, d]]) add(inked(mesh(new THREE.BoxGeometry(sx, 1.0, sz), '#e8453c')), x, 0.5, z);
      add(inked(mesh(new THREE.BoxGeometry(w + 0.2, 0.2, d + 0.2), '#ffffff')), 0, 2.5, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(inked(mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), '#e8453c')), sx * (w / 2 - 0.05), 1.7, sz * (d / 2 - 0.05));
      add(inked(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), '#3a3f4a')), 0, 3.2, 0);
      add(inked(mesh(new THREE.TorusGeometry(0.25, 0.06, 6, 14), '#3a3f4a')), 0, 3.8, 0).rotation.x = Math.PI / 2;
      break;
    }
    case 'tractor': {
      add(inked(mesh(new THREE.BoxGeometry(w, 0.5, d), '#e8453c')), 0, -0.25, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.35, 1.0, d * 0.8), '#e8453c')), -w * 0.2, 0.5, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.3, 0.1, d * 0.9), '#ffffff')), -w * 0.2, 1.05, 0);
      add(inked(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 8), '#3a3f4a')), w * 0.3, 0.5, 0.3);
      for (const [x, r] of [[-w * 0.3, 0.75], [w * 0.35, 0.45]]) for (const s of [-1, 1]) {
        const wh = inked(mesh(new THREE.CylinderGeometry(r, r, 0.35, 14), '#2a2833'));
        wh.rotation.x = Math.PI / 2; add(wh, x, -0.5 + r - 0.75, s * (d / 2 + 0.15));
        const hub = mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.37, 10), '#ffc72c'); hub.rotation.x = Math.PI / 2;
        add(hub, x, -0.5 + r - 0.75, s * (d / 2 + 0.15));
      }
      break;
    }
    case 'turtle': {
      const shell = inked(mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#3f9a54'));
      shell.scale.set(w / 2, 0.55, d / 2); add(shell, 0, -0.5, 0);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const sp = mesh(new THREE.CircleGeometry(0.25, 6), '#6cc26a'); sp.rotation.x = -Math.PI / 2; add(sp, Math.cos(a) * w * 0.22, 0.02, Math.sin(a) * d * 0.22); }
      add(inked(mesh(new THREE.SphereGeometry(0.35, 12, 8), '#8fcf7a')), w / 2 + 0.25, -0.35, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const fl = inked(mesh(new THREE.SphereGeometry(0.3, 8, 6), '#8fcf7a')); fl.scale.set(1.4, 0.3, 0.7); fl.userData.flip = sx * sz; add(fl, sx * w * 0.3, -0.45, sz * d * 0.5); }
      for (const s of [-1, 1]) add(mesh(new THREE.SphereGeometry(0.06, 6, 4), INK), w / 2 + 0.5, -0.25, s * 0.15);
      break;
    }
    case 'floe': {
      const ice = inked(mesh(new THREE.CylinderGeometry(w / 2, w / 2 + 0.2, 0.6, 7), '#eaf7ff'));
      ice.scale.z = d / w; add(ice, 0, -0.3, 0);
      break;
    }
    case 'cheerio': {
      const o = inked(mesh(new THREE.TorusGeometry(w * 0.34, w * 0.16, 10, 20), '#e3b35f'));
      o.rotation.x = Math.PI / 2; add(o, 0, -0.15, 0);
      break;
    }
    case 'lily': {
      const pad = inked(mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.1, 18, 1, false, 0.3, Math.PI * 2 - 0.6), '#4db35a'));
      add(pad, 0, -0.05, 0);
      const fl = inked(mesh(new THREE.SphereGeometry(0.25, 8, 6), '#ff8cc6')); add(fl, w * 0.25, 0.15, 0);
      break;
    }
    case 'toytrain': {
      // A wind-up toy train engine: red boiler, blue cab, a funnel and big yellow wheels.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.3, d), '#3a3f4a')), 0, -0.15, 0);
      const boiler = inked(mesh(new THREE.CylinderGeometry(d * 0.36, d * 0.36, w * 0.55, 14), '#ff5e5e'));
      boiler.rotation.z = Math.PI / 2; add(boiler, w * 0.18, d * 0.36, 0);
      add(inked(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.6, 10), '#2a2833')), w * 0.35, d * 0.36 + 0.55, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.3, 1.1, d * 0.95), '#4aa8ff')), -w * 0.32, 0.55, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.36, 0.12, d * 1.05), '#ffe14d')), -w * 0.32, 1.15, 0);
      for (const sx of [-0.32, 0, 0.32]) for (const sz of [-1, 1]) {
        const wh = inked(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12), '#ffe14d'));
        wh.rotation.x = Math.PI / 2; add(wh, sx * w, -0.3, sz * (d / 2 + 0.07));
      }
      add(inked(mesh(new THREE.ConeGeometry(0.3, 0.4, 8), '#ffe14d')), w / 2 + 0.1, 0, 0).rotation.z = -Math.PI / 2;
      break;
    }
    case 'rockraft': {
      // A raft of cooled lava rock: dark and craggy, with glowing orange cracks.
      const slab = inked(mesh(new THREE.CylinderGeometry(w / 2, w / 2 + 0.2, 0.7, 7), '#3f3438'));
      slab.scale.z = d / w; add(slab, 0, -0.35, 0);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.6;
        const crack = mesh(new THREE.BoxGeometry(w * 0.5, 0.03, 0.12), '#ff8a1c', { emissive: '#ff6a1a', emissiveIntensity: 1 });
        add(crack, Math.cos(a) * w * 0.12, 0.01, Math.sin(a) * d * 0.15).rotation.y = a;
      }
      break;
    }
    case 'jellyfish': {
      // A glowing jellyfish: a soft pink dome to bounce on, frilly tentacles drifting below.
      const dome = inked(mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#ff8fc8', { emissive: '#ff5ec8', emissiveIntensity: 0.35 }));
      dome.scale.set(w / 2, 0.8, d / 2); add(dome, 0, -0.8, 0);
      add(mesh(new THREE.CircleGeometry(1, 18), '#ffd1e8', { side: THREE.DoubleSide }), 0, -0.8, 0).rotation.x = Math.PI / 2;
      g.children[g.children.length - 1].scale.set(w / 2, d / 2, 1);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = Math.min(w, d) * 0.3;
        const t = mesh(new THREE.CylinderGeometry(0.05, 0.02, 1.6, 5), '#ffb3de', { emissive: '#ff8fc8', emissiveIntensity: 0.4 });
        add(t, Math.cos(a) * r, -1.6, Math.sin(a) * r).userData.flip = (i % 2 ? 1 : -1) * 0.3;
      }
      for (const [x, z] of [[0.3, 0.2], [-0.3, -0.25], [0, 0.4]]) add(mesh(new THREE.SphereGeometry(0.12, 8, 6), '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), x * w / 2, 0.02, z * d / 2);
      break;
    }
    case 'manta': {
      // A manta ray: a wide diamond body you ride on, dark blue on top with pale spots, a thin tail.
      const s = new THREE.Shape();
      s.moveTo(w / 2, 0); s.quadraticCurveTo(0, d * 0.25, -w * 0.25, d / 2); s.quadraticCurveTo(-w * 0.3, 0, -w * 0.25, -d / 2); s.quadraticCurveTo(0, -d * 0.25, w / 2, 0);
      const body = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
      body.rotateX(Math.PI / 2); body.translate(0, 0, 0);
      add(inked(mesh(body, '#2f4f9a')), 0, 0, 0);
      for (const [x, z] of [[0.1, 0.25], [0.1, -0.25], [-0.1, 0.35], [-0.1, -0.35]]) add(mesh(new THREE.CircleGeometry(0.18, 10), '#bfefff'), x * w, 0.02, z * d).rotation.x = -Math.PI / 2;
      for (const sz of [-1, 1]) add(inked(mesh(new THREE.ConeGeometry(0.18, 0.6, 6), '#2f4f9a')), w / 2 - 0.1, 0.05, sz * 0.35).rotation.z = -Math.PI / 2;
      add(inked(mesh(new THREE.CylinderGeometry(0.06, 0.02, w * 0.8, 5), '#2f4f9a')), -w * 0.55, -0.1, 0).rotation.z = Math.PI / 2;
      break;
    }
    case 'subway': {
      // A subway carriage: silver sides with a red stripe and a row of windows, a roof, open ends,
      // grab poles, and seats along the sides. You ride standing inside on its floor.
      const H = 2.7, silver = '#d5dbe6', glass = '#1f2a4a';
      add(inked(mesh(new THREE.BoxGeometry(w, 0.25, d), '#8a93a6')), 0, -0.13, 0);
      for (const s of [-1, 1]) {
        const z = s * (d / 2 - 0.06);
        add(inked(mesh(new THREE.BoxGeometry(w, 0.9, 0.12), silver)), 0, 0.45, z);
        add(mesh(new THREE.BoxGeometry(w, 0.18, 0.13), '#ff4f7b'), 0, 0.75, z);
        for (let i = 0; i < 5; i++) {
          const x = -w / 2 + (i + 0.5) * w / 5;
          add(mesh(new THREE.BoxGeometry(w / 5 - 0.5, 1.2, 0.1), glass, { emissive: '#3a4a8a', emissiveIntensity: 0.4 }), x, 1.5, z);
          add(inked(mesh(new THREE.BoxGeometry(0.25, 1.2, 0.12), silver)), x - w / 10 + 0.12, 1.5, z);
        }
        add(inked(mesh(new THREE.BoxGeometry(w, 0.6, 0.12), silver)), 0, 2.4, z);
        add(inked(mesh(new THREE.BoxGeometry(w * 0.8, 0.4, 0.5), '#5a6fd6')), 0, 0.2, s * (d / 2 - 0.4)); // seats
      }
      add(inked(mesh(new THREE.BoxGeometry(w + 0.1, 0.15, d + 0.1), silver)), 0, H, 0);
      for (const x of [-w / 4, w / 4]) add(mesh(new THREE.CylinderGeometry(0.04, 0.04, H, 6), '#ffe14d'), x, H / 2, 0);
      add(mesh(new THREE.BoxGeometry(w * 0.9, 0.05, 0.3), '#fff6d0', { emissive: '#fff6d0', emissiveIntensity: 1 }), 0, H - 0.1, 0);
      break;
    }
    case 'paperboat': {
      // A folded paper boat: a white hull with pointed ends, and the folded middle standing up.
      const s = new THREE.Shape();
      s.moveTo(-w / 2 - 0.35, 0); s.lineTo(w / 2 + 0.35, 0); s.lineTo(w / 2 - 0.35, -0.55); s.lineTo(-w / 2 + 0.35, -0.55); s.closePath();
      const hull = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
      hull.translate(0, 0, -d / 2);
      add(inked(mesh(hull, '#fbfbf2')), 0, 0, 0);
      add(mesh(new THREE.BoxGeometry(w * 0.95, 0.03, d * 0.95), '#e8eef6'), 0, 0.01, 0);
      const t = new THREE.Shape(); t.moveTo(-w * 0.35, 0); t.lineTo(w * 0.35, 0); t.lineTo(0, 1.3); t.closePath();
      const tent = inked(mesh(new THREE.ShapeGeometry(t), '#fbfbf2', { side: THREE.DoubleSide }));
      add(tent, 0, 0, -d * 0.35);
      for (let i = 0; i < 3; i++) add(mesh(new THREE.BoxGeometry(w * 0.9, 0.02, 0.02), '#8fb8e8'), 0, 0.03, -d * 0.2 + i * d * 0.2);
      break;
    }
    case 'rover': {
      // A moon buggy: a silver deck on six fat wheels, a radio dish and a flag on the back.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.35, d), '#d5dbe6')), 0, -0.18, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.9, 0.12, d * 0.9), '#ffc94d')), 0, 0.0, 0);
      for (const sx of [-0.36, 0, 0.36]) for (const sz of [-1, 1]) {
        const wh = inked(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 12), '#3a3f4a'));
        wh.rotation.x = Math.PI / 2; add(wh, sx * w, -0.55, sz * (d / 2 + 0.12));
      }
      add(inked(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), '#8a93a6')), -w * 0.42, 0.7, -d * 0.35);
      const dish = inked(mesh(new THREE.ConeGeometry(0.45, 0.25, 12, 1, true), '#ffffff', { side: THREE.DoubleSide }));
      dish.rotation.x = Math.PI; add(dish, -w * 0.42, 1.45, -d * 0.35).rotation.z = 0.6;
      add(inked(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), '#ffffff')), -w * 0.45, 0.8, d * 0.35);
      add(mesh(new THREE.PlaneGeometry(0.6, 0.4), '#ff5e5e', { side: THREE.DoubleSide }), -w * 0.45 + 0.3, 1.4, d * 0.35);
      break;
    }
    case 'zipline': {
      // A wooden seat hanging from a pulley on the cable by two ropes.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.14, d), '#f2a65a')), 0, -0.07, 0);
      for (const s of [-1, 1]) {
        const rope = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.7, 5), '#c98a57');
        add(rope, 0, 1.85, s * d * 0.4).rotation.x = s * 0.1;
      }
      add(inked(mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 12), '#ff5e5e')), 0, 3.8, 0);
      break;
    }
    case 'cloud': {
      for (let i = 0; i < 5; i++) { const p = inked(mesh(new THREE.SphereGeometry(0.7, 12, 8), '#ffffff')); p.scale.set(1, 0.6, 1); add(p, (i - 2) * w * 0.2, -0.25, (i % 2 - 0.5) * d * 0.3); }
      break;
    }
    case 'log': {
      // A hollowed-out log canoe: bark outside, pale wood inside, you stand on the floor inside.
      const R = d / 2;
      const shell = inked(mesh(new THREE.CylinderGeometry(R, R, w, 14, 1, true, Math.PI / 2, Math.PI), '#8a5a36', { side: THREE.DoubleSide }));
      shell.rotation.z = Math.PI / 2; add(shell, 0, R - 0.05, 0);
      const inner = mesh(new THREE.CylinderGeometry(R - 0.08, R - 0.08, w - 0.1, 14, 1, true, Math.PI / 2, Math.PI), '#e0b27a', { side: THREE.BackSide });
      inner.rotation.z = Math.PI / 2; add(inner, 0, R - 0.05, 0);
      for (const s of [-1, 1]) {
        const cap = inked(mesh(new THREE.CircleGeometry(R, 14, Math.PI, Math.PI), '#b0703a', { side: THREE.DoubleSide }));
        cap.rotation.y = Math.PI / 2; add(cap, s * w / 2, R - 0.05, 0);
        const ring = mesh(new THREE.TorusGeometry(R * 0.55, 0.03, 4, 12, Math.PI), '#7a4a26'); ring.rotation.y = Math.PI / 2; ring.rotation.x = Math.PI; add(ring, s * (w / 2 + 0.01), R - 0.05, 0);
      }
      add(mesh(new THREE.BoxGeometry(w - 0.3, 0.06, d * 0.7), '#c98a57'), 0, -0.03, 0);
      break;
    }
    case 'butterfly': {
      // A giant friendly butterfly: you ride on its back while its wings flap.
      const body = inked(mesh(new THREE.CapsuleGeometry(0.38, 2.4, 6, 12), '#4b2f7a'), 0.04);
      body.rotation.z = Math.PI / 2; add(body, 0, -0.38, 0);
      add(inked(mesh(new THREE.SphereGeometry(0.5, 14, 10), '#4b2f7a'), 0.04), 1.7, -0.2, 0);
      for (const s of [-1, 1]) {
        add(mesh(new THREE.SphereGeometry(0.16, 10, 8), '#ffffff'), 2.05, -0.05, s * 0.22);
        add(mesh(new THREE.SphereGeometry(0.09, 8, 6), INK), 2.16, -0.05, s * 0.24);
        const ant = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.9, 0.2, s * 0.15), new THREE.Vector3(2.3, 1.2, s * 0.3), new THREE.Vector3(2.8, 1.3, s * 0.6)), 8, 0.035, 5), toon(INK));
        g.add(ant);
        add(mesh(new THREE.SphereGeometry(0.12, 8, 6), '#ffe14d'), 2.8, 1.3, s * 0.6);
      }
      const wings = [];
      for (const s of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.userData.side = s;
        pivot.position.set(0, -0.2, s * 0.3);
        for (const [fx, len, wid, col, spot] of [[0.35, 3.6, 2.6, '#ff8fc8', '#ffe14d'], [-0.9, 2.6, 1.9, '#7fe3f5', '#b76ef0']]) {
          const sh = new THREE.Shape();
          sh.moveTo(0, 0);
          sh.bezierCurveTo(wid * 0.9, len * 0.2, wid * 0.9, len * 0.95, wid * 0.1, len);
          sh.bezierCurveTo(-wid * 0.5, len * 0.9, -wid * 0.3, len * 0.3, 0, 0);
          const wg = new THREE.ShapeGeometry(sh, 12);
          wg.rotateX(-Math.PI / 2); // lying flat, reaching out along -z
          if (s > 0) wg.rotateX(Math.PI); // (mirrored by turning it over, so it isn't inside out)
          const wing = inked(new THREE.Mesh(wg, toon(col, { side: THREE.DoubleSide })), 0.04);
          wing.position.x = fx;
          if (fx < 0) wing.rotation.y = s * -0.5;
          else wing.rotation.y = s * 0.25;
          pivot.add(wing);
          const dot = new THREE.Mesh(new THREE.CircleGeometry(wid * 0.22, 14), toon(spot, { side: THREE.DoubleSide }));
          dot.rotation.x = -Math.PI / 2; dot.position.set(fx + wid * 0.25 * (fx > 0 ? 1 : -0.6), 0.02, s * len * 0.6);
          pivot.add(dot);
        }
        g.add(pivot);
        wings.push(pivot);
      }
      g.userData.wings = wings;
      break;
    }
    case 'sled': {
      // A wooden toboggan with a curled-up front, red runners and a rope.
      for (let i = 0; i < 5; i++) add(inked(mesh(new THREE.BoxGeometry(w * 0.85, 0.08, d / 5 - 0.04), i % 2 ? '#e0a860' : '#c98a4b'), 0.02), -w * 0.05, -0.04, -d / 2 + (i + 0.5) * d / 5);
      const curl = inked(mesh(new THREE.CylinderGeometry(0.45, 0.45, d, 12, 1, true, 0, Math.PI), '#c98a4b', { side: THREE.DoubleSide }), 0.02);
      curl.rotation.x = Math.PI / 2; curl.rotation.y = Math.PI / 2; add(curl, w * 0.38, 0.37, 0);
      for (const s of [-1, 1]) {
        add(inked(mesh(new THREE.BoxGeometry(w, 0.1, 0.1), '#e8453c'), 0.02), 0, -0.3, s * d * 0.4);
        for (const x of [-w * 0.3, w * 0.2]) add(mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), '#e8453c'), x, -0.17, s * d * 0.4);
      }
      break;
    }
    case 'float': {
      // A parade float: a flatbed with a scalloped skirt, bunting, and a big storybook at the back.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.3, d), '#fff4dd'), 0.03), 0, -0.15, 0);
      add(inked(mesh(new THREE.BoxGeometry(w + 0.1, 1.1, d + 0.1), g.userData.color || '#ff6b5e'), 0.03), 0, -0.85, 0);
      for (let i = 0; i < Math.floor(w / 0.7); i++) for (const s of [-1, 1]) {
        const sc = mesh(new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI), i % 2 ? '#ffd23f' : '#ffffff');
        sc.position.set(-w / 2 + 0.35 + i * 0.7, -1.35, s * (d / 2 + 0.06)); sc.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(sc);
      }
      for (const s of [-1, 1]) for (const x of [-w * 0.32, w * 0.32]) { const wh = inked(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 14), '#2a2f36'), 0.02); wh.rotation.x = Math.PI / 2; add(wh, x, -1.45, s * (d / 2 - 0.1)); }
      break;
    }
    case 'balloon': {
      // A giant parade balloon on a string: bounce on the top of it.
      const R = d / 2;
      const ball = inked(mesh(new THREE.SphereGeometry(R, 20, 14), '#ff8fc8', { emissive: '#ff8fc8', emissiveIntensity: 0.15 }), 0.05);
      ball.scale.y = 0.9; add(ball, 0, -R * 0.9, 0);
      g.userData.ball = ball;
      add(mesh(new THREE.SphereGeometry(R * 0.2, 10, 8), '#ffffff'), R * 0.35, -R * 0.45, R * 0.45);
      add(inked(mesh(new THREE.ConeGeometry(0.25, 0.4, 8), '#ff8fc8'), 0.02), 0, -R * 1.8 - 0.1, 0).rotation.x = Math.PI;
      const str = mesh(new THREE.CylinderGeometry(0.03, 0.03, 4, 4), '#ffffff'); add(str, 0, -R * 1.8 - 2.2, 0);
      break;
    }
    case 'truck': {
      // A red pickup truck (you ride standing in the back): bed walls, cab with windows, big
      // wheels, a yellow stripe and a little Christmas wreath on the grille.
      const red = g.userData.color || '#e3262a';
      add(inked(mesh(new THREE.BoxGeometry(w, 0.5, d), red), 0.03), 0, -0.25, 0); // (the bed floor is the deck you stand on)
      for (const s of [-1, 1]) add(inked(mesh(new THREE.BoxGeometry(w * 0.55, 0.45, 0.12), red), 0.02), -w * 0.22, 0.2, s * (d / 2 - 0.06));
      add(inked(mesh(new THREE.BoxGeometry(0.12, 0.45, d), red), 0.02), -w / 2 + 0.06, 0.2, 0);
      add(inked(mesh(new THREE.BoxGeometry(w * 0.32, 1.05, d * 0.94), red), 0.03), w * 0.2, 0.32, 0);
      for (const s of [-1, 1]) add(mesh(new THREE.PlaneGeometry(w * 0.22, 0.45), '#bfe6ff', { side: THREE.DoubleSide }), w * 0.2, 0.5, s * (d * 0.47 + 0.01));
      add(mesh(new THREE.PlaneGeometry(d * 0.8, 0.45), '#bfe6ff', { side: THREE.DoubleSide }), w * 0.36 + 0.01, 0.5, 0).rotation.y = Math.PI / 2;
      add(inked(mesh(new THREE.BoxGeometry(w * 0.2, 0.5, d * 0.94), red), 0.03), w * 0.42, -0.1, 0);
      for (const s of [-1, 1]) add(mesh(new THREE.BoxGeometry(w, 0.08, 0.02), '#ffd23f'), 0, -0.4, s * (d / 2 + 0.01));
      const wreath = inked(mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 14), '#2f9a4a'), 0.02); wreath.rotation.y = Math.PI / 2; add(wreath, w / 2 + 0.03, -0.1, 0);
      add(mesh(new THREE.SphereGeometry(0.05, 6, 4), '#e3262a'), w / 2 + 0.06, -0.24, 0);
      for (const x of [-w * 0.3, w * 0.3]) for (const s of [-1, 1]) { const wh = inked(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), '#2a2f36'), 0.02); wh.rotation.x = Math.PI / 2; add(wh, x, -0.72, s * (d / 2 - 0.05)); const hub = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10), '#c9d1dd'); hub.rotation.x = Math.PI / 2; add(hub, x, -0.72, s * (d / 2 - 0.05)); }
      break;
    }
    case 'cabin': {
      // A Ferris-wheel gondola: a floor with little railings and a striped roof on posts.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.2, d), '#b8733a'), 0.03), 0, -0.1, 0);
      for (const s of [-1, 1]) add(inked(mesh(new THREE.BoxGeometry(0.12, 0.7, d), g.userData.color || '#ff6b5e'), 0.02), s * w / 2, 0.35, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), '#ffd23f'), sx * (w / 2 - 0.1), 1.15, sz * (d / 2 - 0.1));
      const roof = inked(mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 0.7, 4), '#ff6b5e', { flatShading: true }), 0.03);
      roof.rotation.y = Math.PI / 4; add(roof, 0, 2.6, 0);
      add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), '#8a6a48'), 0, 3.3, 0);
      break;
    }
    case 'coaster': {
      // A roller-coaster car: a red tub with a gold stripe and a lap bar.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.25, d), '#2a2f36'), 0.03), 0, -0.2, 0);
      for (const s of [-1, 1]) add(inked(mesh(new THREE.BoxGeometry(w, 0.8, 0.15), '#e8453c'), 0.03), 0, 0.3, s * d / 2);
      add(inked(mesh(new THREE.BoxGeometry(0.15, 0.8, d), '#e8453c'), 0.03), -w / 2, 0.3, 0);
      const nose = inked(mesh(new THREE.CylinderGeometry(d / 2, d / 2, 0.6, 12, 1, false, 0, Math.PI), '#e8453c'), 0.03);
      nose.rotation.x = Math.PI / 2; nose.rotation.z = -Math.PI / 2; add(nose, w / 2, 0.1, 0);
      for (const s of [-1, 1]) add(mesh(new THREE.BoxGeometry(w, 0.08, 0.17), '#ffd23f'), 0, 0.5, s * d / 2);
      for (const x of [-w * 0.3, w * 0.3]) for (const s of [-1, 1]) { const wh = inked(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), '#8a93a6'), 0.02); wh.rotation.x = Math.PI / 2; add(wh, x, -0.45, s * d * 0.42); }
      break;
    }
    case 'horse': {
      // A carousel horse on its twisty gold pole (you ride on its back).
      const col = g.userData.color || '#ffffff';
      const body = inked(mesh(new THREE.CapsuleGeometry(0.45, 1.1, 6, 12), col), 0.04); body.rotation.z = Math.PI / 2; add(body, 0, -0.45, 0);
      const neck = inked(mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 8), col), 0.03); neck.rotation.z = -0.6; add(neck, 0.75, 0.05, 0);
      const head = inked(mesh(new THREE.CapsuleGeometry(0.2, 0.45, 4, 8), col), 0.03); head.rotation.z = 1.1; add(head, 1.05, 0.35, 0);
      for (const s of [-1, 1]) { add(mesh(new THREE.SphereGeometry(0.06, 6, 4), INK), 1.18, 0.45, s * 0.13); add(inked(mesh(new THREE.ConeGeometry(0.07, 0.2, 5), col), 0.02), 0.95, 0.62, s * 0.1); }
      const mane = inked(mesh(new THREE.BoxGeometry(0.7, 0.18, 0.12), '#ff8fc8'), 0.02); mane.rotation.z = -0.6; add(mane, 0.6, 0.3, 0);
      const saddle = inked(mesh(new THREE.BoxGeometry(0.7, 0.1, 0.95), '#2f7fe0'), 0.02); add(saddle, -0.05, 0.0, 0);
      for (const [x, a] of [[0.45, 0.5], [0.35, -0.4], [-0.4, 0.4], [-0.5, -0.5]]) { const leg = inked(mesh(new THREE.CapsuleGeometry(0.1, 0.55, 3, 6), col), 0.02); leg.rotation.z = a; add(leg, x, -0.95, 0); }
      const tail = inked(mesh(new THREE.ConeGeometry(0.15, 0.7, 6), '#ff8fc8'), 0.02); tail.rotation.z = 2.4; add(tail, -0.85, -0.3, 0);
      const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), '#ffd23f'); add(pole, 0, 1.2, 0);
      break;
    }
    case 'pendulum': {
      // The bob of a giant clock pendulum, with a flat brass step on top to stand on.
      add(inked(mesh(new THREE.BoxGeometry(w, 0.2, d), '#e0c890'), 0.03), 0, -0.1, 0);
      const bob = inked(mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.35, 24), '#ffd23f', { emissive: '#b8984a', emissiveIntensity: 0.2 }), 0.04);
      bob.rotation.x = Math.PI / 2; add(bob, 0, -1.2, 0);
      add(mesh(new THREE.CircleGeometry(0.55, 18), '#fff4e0'), 0, -1.2, 0.19);
      break;
    }
    case 'orb': {
      // A planet on an orrery arm: you stand on the little flat cap on its top.
      const R = w / 2;
      const ball = inked(mesh(new THREE.SphereGeometry(R, 20, 14), g.userData.color || '#4aa8ff', { emissive: g.userData.color || '#4aa8ff', emissiveIntensity: 0.15 }), 0.05);
      add(ball, 0, -R * 0.9, 0);
      for (const [lat, c] of [[0.2, '#ffffff'], [-0.35, '#ffffff']]) { const band = mesh(new THREE.TorusGeometry(R * Math.cos(lat) * 1.005, R * 0.06, 6, 24), c); band.rotation.x = Math.PI / 2; band.position.y = -R * 0.9 + R * Math.sin(lat); g.add(band); }
      add(inked(mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.6, 0.12, 18), '#ffd23f'), 0.02), 0, -0.06, 0);
      break;
    }
    case 'parcel': {
      // A cardboard parcel: brown tape across the top and a shipping label.
      const h = 0.9;
      add(inked(mesh(new THREE.BoxGeometry(w, h, d), '#d9a766')), 0, -h / 2, 0);
      add(mesh(new THREE.BoxGeometry(w + 0.02, 0.02, 0.28), '#b07a3c'), 0, 0.005, 0);
      add(mesh(new THREE.BoxGeometry(w + 0.02, h * 0.98, 0.28), '#b07a3c'), 0, -h / 2, 0);
      const label = mesh(new THREE.PlaneGeometry(w * 0.35, h * 0.35), '#ffffff'); label.position.set(-w * 0.2, -h * 0.45, d / 2 + 0.01); g.add(label);
      const stripe = mesh(new THREE.PlaneGeometry(w * 0.25, 0.05), '#e8453c'); stripe.position.set(-w * 0.2, -h * 0.4, d / 2 + 0.02); g.add(stripe);
      break;
    }
    case 'vine': {
      // A plank seat hanging on two leafy vines (the vines are drawn by the swing).
      add(inked(mesh(new THREE.BoxGeometry(w, 0.16, d), '#b0703a')), 0, -0.08, 0);
      for (const s of [-1, 1]) add(inked(mesh(new THREE.SphereGeometry(0.2, 8, 6), '#3fbf5f')), s * w * 0.35, 0.02, s * d * 0.45).scale.set(1.4, 0.5, 1);
      break;
    }
    default: {
      // A model made in Blender (a crocodile), or a plain plank.
      if (hasModel(kind)) { g.add(makeMergedModel(kind)); break; }
      add(inked(mesh(new THREE.BoxGeometry(w, 0.4, d), '#f2a65a')), 0, -0.2, 0);
    }
  }
  return g;
}

// ---- The systems ------------------------------------------------------------------------------------
export class WorldExtras {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.reset();
  }

  reset() { this.fireworks = []; this.rides = []; this.bumpers = []; this.flippers = []; this.launchers = []; this.mirror = null; this.pinballs = []; this.chasers = []; this.critters = []; this.decals = []; this.signs = []; this.aurora = []; this.falls = []; this.roads = []; this.portals = []; this.hoops = []; this.laces = []; this.blooms = []; this.pops = []; this.popups = []; this.wheels = []; this.carousels = []; this.drips = []; this.chimes = null; this.constellations = []; this.orreries = []; this.photos = []; this.bridges = []; this.lightStrings = []; this.spinners = []; this.painter = null; this.t = 0; }

  clear() { this.game.scene.remove(this.group); this.group = new THREE.Group(); this.reset(); }

  build(level, data) {
    this.clear();
    this.level = level;
    this.game.scene.add(this.group);
    for (const r of data.rides || []) this.rides.push(this.makeRide(r));
    for (const b of data.bumpers || []) this.bumpers.push(this.makeBumper(b));
    for (const f of data.flippers || []) this.flippers.push(this.makeFlipper(f));
    for (const l of data.launchers || []) this.launchers.push(this.makeLauncher(l));
    if (data.mirrors) this.mirror = this.makeMirrors(data.mirrors);
    for (const p of data.pinballs || []) this.pinballs.push(this.makePinballs(p));
    for (const c of data.chasers || []) this.chasers.push(this.makeChaser(c));
    for (const c of data.critters || []) this.critters.push(this.makeCritter(c));
    for (const d of data.decals || []) this.decals.push(this.makeDecal(d));
    for (const s of data.signs || []) this.signs.push(this.makeSign(s));
    for (const f of data.falls || []) this.falls.push(this.makeFall(f));
    for (const r of data.roads || []) this.roads.push(this.makeRoad(r));
    if (this.roads.length) this.makePainter();
    for (const q of data.portals || []) this.portals.push(this.makePortal(q));
    for (const q of data.hoops || []) this.hoops.push(this.makeHoop(q));
    for (const q of data.laces || []) this.makeLace(q);
    for (const q of data.blooms || []) this.blooms.push(this.makeBloom(q));
    if (data.glasswall) this.makeGlassWall(data.glasswall);
    for (const q of data.pops || []) this.pops.push(this.makePop(q));
    for (const q of data.softserve || []) this.makeSoftServe(q);
    for (const q of data.popups || []) this.popups.push(this.makePopup(q));
    for (const q of data.wheels || []) this.makeWheel(q);
    for (const q of data.carousels || []) this.carousels.push(this.makeCarousel(q));
    for (const q of data.drips || []) this.drips.push(this.makeDrip(q));
    if (data.chimes) this.chimes = this.makeChimes(data.chimes);
    for (const q of data.constellations || []) this.constellations.push(this.makeConstellation(q));
    for (const q of data.orreries || []) this.orreries.push(this.makeOrrery(q));
    for (const q of data.photos || []) this.photos.push(this.makePhoto(q));
    for (const q of data.bridges || []) this.bridges.push(this.makeBridge(q));
    for (const q of data.lights || []) this.lightStrings.push(this.makeLights(q));
    for (const q of data.spinners || []) this.spinners.push(this.makeSpinner(q));
    if (data.aurora) this.makeAurora(data, data.aurora === true ? {} : data.aurora);
    this.fireworks = (data.fireworks || []).map((f) => ({ ...f, timer: Math.random() * (f.every || 1.5) }));
  }

  // ---- Waterfalls: a sheet of falling water with foam and mist at the bottom ---------------------
  makeFall(f) {
    const w = f.w || 4, h = f.top - f.bottom;
    if (!this.fallCanvas) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#8fd3ff'; g.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 22; i++) {
        g.strokeStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.6})`;
        g.lineWidth = 1 + Math.random() * 3;
        const x = Math.random() * 64, y = Math.random() * 128, L = 20 + Math.random() * 50;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 2, y + L / 3, x - 2, y + L * 2 / 3, x, y + L); g.stroke();
        g.beginPath(); g.moveTo(x, y - 128); g.bezierCurveTo(x + 2, y - 128 + L / 3, x - 2, y - 128 + L * 2 / 3, x, y - 128 + L); g.stroke();
      }
      this.fallCanvas = c;
    }
    const tex = new THREE.CanvasTexture(this.fallCanvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, w / 2.5), Math.max(1, h / 5));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: f.color || '#ffffff', transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide }));
    sheet.renderOrder = 3;
    const g = new THREE.Group();
    sheet.position.y = h / 2;
    g.add(sheet);
    // A roll of foam where it lands, and a lip of white water where it pours over.
    for (const [y, r] of [[0.1, 0.45], [h - 0.05, 0.18]]) {
      const foam = inked(mesh(new THREE.CapsuleGeometry(r, w - r * 2, 4, 8), '#ffffff'), 0.02);
      foam.rotation.z = Math.PI / 2; foam.position.set(0, y, 0.05);
      g.add(foam);
    }
    g.position.set(f.x, f.bottom, f.z);
    g.rotation.y = f.yaw || 0;
    this.group.add(g);
    return { ...f, w, h, g, tex, speed: f.speed || 1.6 };
  }

  updateFalls(dt, h) {
    for (const f of this.falls) {
      f.tex.offset.y += dt * f.speed * f.tex.repeat.y / Math.max(1, f.h / 5) * 0.5;
      if (Math.hypot(h.x - f.x, h.z - f.z) > 70 || Math.random() > 0.5) continue;
      // (the width runs along (cos yaw, -sin yaw); it faces (sin yaw, cos yaw))
      const cy = Math.cos(f.yaw || 0), sy = Math.sin(f.yaw || 0), k = (Math.random() - 0.5) * f.w;
      this.game.particles.spawn(f.x + cy * k + sy * 0.5, f.bottom + 0.3, f.z - sy * k + cy * 0.5, '#ffffff', 0.7, 0.6, 0, 3, 0);
    }
  }

  // ---- The crayon road: drawn in just ahead of you by a giant crayon ------------------------------
  makeRoad(r) {
    const [x0, y0, z0, x1, y1, z1] = r.b, w = x1 - x0;
    const tex = markerTexture(r.color || '#ff5e5e', Math.floor(x0 * 7) % 97 + 3, { density: 1.2 }).clone();
    tex.needsUpdate = true; tex.repeat.set(w / 4, (z1 - z0) / 4);
    const m = inked(new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, z1 - z0), toon('#ffffff', { map: tex, emissive: r.color || '#ff5e5e', emissiveIntensity: 0.25 })), 0.04);
    m.geometry.translate(w / 2, 0, 0); // grows from its left end as it's drawn
    m.position.set(x0, (y0 + y1) / 2, (z0 + z1) / 2);
    m.visible = false;
    this.group.add(m);
    const solid = box(x0, y0, z0, x1, y1, z1, { style: 'road' });
    solid.disabled = true;
    this.level.solids.push(solid);
    return { ...r, x0, x1, top: y1, zc: (z0 + z1) / 2, w, m, solid, state: 'hidden', k: 0 };
  }

  // The giant crayon that does the drawing.
  makePainter() {
    const g = new THREE.Group();
    const c = hasModel('weapon_crayon') ? makeMergedModel('weapon_crayon') : inked(mesh(new THREE.CylinderGeometry(0.15, 0.15, 1, 8), '#ff5e5e'));
    c.rotation.set(0, 0, -Math.PI / 2 - 0.7); // point down onto the road, leaning back
    c.scale.setScalar(4);
    g.add(c);
    const first = this.roads[0];
    g.position.set(first.x0, first.top + 1.5, first.zc);
    this.group.add(g);
    this.painter = { g, target: g.position.clone(), color: first.color };
  }

  updateRoads(dt, h) {
    const eraser = this.chasers.find((c) => c.erases);
    for (const r of this.roads) {
      if (r.state === 'hidden' && h.x > r.x0 - (r.ahead || 9) && h.x < r.x1 + 4) {
        r.state = 'drawing'; r.k = 0; r.m.visible = true; r.m.scale.set(0.001, 1, 1); r.solid.disabled = false;
        this.game.audio.play('sparkle', { volume: 0.5, pitch: -3 });
      }
      if (r.state === 'drawing') {
        r.k = Math.min(1, r.k + dt / 0.45);
        r.m.scale.set(Math.max(0.001, r.k), 1, 1);
        this.painter.target.set(r.x0 + r.w * r.k, r.top + 1.2, r.zc);
        this.painter.color = r.color;
        if (Math.random() < 0.7) this.game.particles.spawn(r.x0 + r.w * r.k, r.top + 0.2, r.zc + (Math.random() - 0.5) * 2, r.color || '#ffffff', 0.4, 0.5, 0, 2, 0);
        if (r.k >= 1) r.state = 'drawn';
      }
      // Rubbed out by the eraser as it passes the far end.
      if (eraser?.on && (r.state === 'drawn' || r.state === 'drawing') && eraser.x - 1 > r.x1) {
        r.state = 'erasing'; r.k = 1; r.solid.disabled = true;
        this.game.audio.play('whoosh', { volume: 0.4 });
        for (let i = 0; i < 10; i++) this.game.particles.spawn(r.x0 + Math.random() * r.w, r.top, r.zc + (Math.random() - 0.5) * 2, i % 2 ? '#ff9fc0' : '#ffd6e4', 0.5, 0.8, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, 0, 6);
      }
      if (r.state === 'erasing') {
        r.k = Math.max(0, r.k - dt / 0.35);
        r.m.scale.set(1, Math.max(0.001, r.k), 1);
        if (r.k <= 0) { r.state = 'erased'; r.m.visible = false; }
      }
      // The eraser went home (you went back past where it started): the road can be drawn again.
      if (r.state === 'erased' && !eraser?.on) { r.state = 'hidden'; r.m.scale.set(1, 1, 1); }
    }
    const P = this.painter;
    P.g.position.x = damp(P.g.position.x, P.target.x, 9, dt);
    P.g.position.y = damp(P.g.position.y, P.target.y + Math.sin(this.t * 3) * 0.15, 6, dt);
    P.g.position.z = damp(P.g.position.z, P.target.z, 6, dt);
    P.g.rotation.x = Math.sin(this.t * 14) * 0.06; // scribble scribble
  }

  // ---- Portals: step into one, pop out of its partner --------------------------------------------
  makePortal(q) {
    const col = q.color || '#b76ef0';
    const disc = (p) => {
      const g = new THREE.Group();
      const tex = markerTexture(col, 9).clone(); tex.needsUpdate = true;
      const base = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), toon('#ffffff', { map: tex, emissive: col, emissiveIntensity: 0.6 }));
      base.rotation.x = -Math.PI / 2;
      const swirl = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const arm = new THREE.Mesh(new THREE.RingGeometry(0.25 + i * 0.26, 0.36 + i * 0.26, 24, 1, i * 2.1, Math.PI * 1.2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        arm.rotation.x = -Math.PI / 2; arm.position.y = 0.02;
        swirl.add(arm);
      }
      const rim = inked(mesh(new THREE.TorusGeometry(1.15, 0.12, 8, 28), col, { emissive: col, emissiveIntensity: 0.4 }), 0.03);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.06;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }));
      glow.scale.setScalar(3.2); glow.position.y = 0.6;
      g.add(base, swirl, rim, glow);
      g.position.set(p[0], p[1] + 0.03, p[2]);
      this.group.add(g);
      return { g, swirl, p: new THREE.Vector3(...p) };
    };
    return { ...q, col, ends: [disc(q.a), disc(q.b)], armed: true };
  }

  updatePortals(dt, h) {
    for (const q of this.portals) for (const e of q.ends) e.swirl.rotation.y += dt * 3;
    // (you have to step off the pad you arrived on before a portal takes you anywhere again)
    const on = (e) => Math.hypot(h.x - e.p.x, h.z - e.p.z) < 0.85 && Math.abs(h.y - e.p.y) < 1;
    if (this.portalCool > 0) { this.portalCool -= dt; return; }
    for (const q of this.portals) {
      const i = q.ends.findIndex(on);
      if (i < 0) continue;
      if (this.justPorted === q.ends[i]) return;
      const to = q.ends[1 - i];
      this.game.particles.burst(h.x, h.y + 0.8, h.z, 20, [q.col, '#ffffff'], 5);
      h.x = to.p.x; h.z = to.p.z; h.y = to.p.y + 0.05; h.vx = h.vz = 0; h.vy = 0;
      this.game.particles.burst(h.x, h.y + 0.8, h.z, 24, [q.col, '#ffffff'], 6);
      this.game.audio.play('powerup', { volume: 0.6 });
      this.justPorted = to; this.portalCool = 0.3;
      this.game.rig.snap?.();
      return;
    }
    if (this.justPorted && !on(this.justPorted)) this.justPorted = null;
  }

  // ---- Stalactites that drop when you walk underneath ---------------------------------------------
  makeDrip(q) {
    const len = q.len || 2.2;
    const g = new THREE.Group();
    const cone = inked(mesh(new THREE.ConeGeometry(0.45, len, 7), '#8f9ad8', { flatShading: true }), 0.04);
    cone.rotation.x = Math.PI; cone.position.y = -len / 2;
    const tip = mesh(new THREE.ConeGeometry(0.18, 0.6, 6), '#7fe3f5', { emissive: '#7fe3f5', emissiveIntensity: 0.4 }); tip.rotation.x = Math.PI; tip.position.y = -len + 0.2;
    g.add(cone, tip);
    g.position.set(q.x, q.y, q.z);
    this.group.add(g);
    return { ...q, len, g, state: 'hanging', t: 0, y: q.y, top: q.y, vy: 0, k: 1 };
  }

  updateDrips(dt, h) {
    for (const d of this.drips) {
      if (d.state === 'hanging') {
        if (Math.abs(h.x - d.x) < 2.2 && Math.abs(h.z - d.z) < 2.2 && h.y < d.top) { d.state = 'shaking'; d.t = 0.75; this.game.audio.play('flip', { volume: 0.4, pitch: -8 }); }
      } else if (d.state === 'shaking') {
        d.t -= dt; d.g.position.x = d.x + Math.sin(this.t * 60) * 0.06;
        if (Math.random() < 0.3) this.game.particles.spawn(d.x, d.top - 0.2, d.z, '#b8c0f0', 0.2, 0.5, 0, -1, 0, 9);
        if (d.t <= 0) { d.state = 'falling'; d.vy = 0; d.g.position.x = d.x; }
      } else if (d.state === 'falling') {
        d.vy -= 30 * dt; d.y += d.vy * dt;
        d.g.position.y = d.y;
        const tipY = d.y - d.len;
        if (h.hurt <= 0 && Math.abs(h.x - d.x) < 0.7 && Math.abs(h.z - d.z) < 0.7 && tipY < h.y + h.h && d.y > h.y) this.game.hurt(1, { x: Math.sign(h.x - d.x) || 1, z: 0 });
        const f = floorHeight(d.x, d.z, d.top - d.len, this.level.solids);
        if (tipY <= (Number.isFinite(f) ? f : -30)) {
          d.state = 'gone'; d.t = 3.5; d.g.visible = false;
          this.game.particles.burst(d.x, tipY + 0.3, d.z, 16, ['#8f9ad8', '#7fe3f5', '#ffffff'], 5);
          const near = this.nearVolume(d.x, d.z, h); if (near > 0.01) this.game.audio.play('stomp', { volume: near * 0.7 });
        }
      } else if (d.state === 'gone') {
        d.t -= dt;
        if (d.t <= 0) { d.state = 'regrow'; d.k = 0; d.y = d.top; d.g.position.y = d.top; d.g.visible = true; }
      } else if (d.state === 'regrow') {
        d.k = Math.min(1, d.k + dt);
        d.g.scale.set(1, Math.max(0.05, d.k), 1);
        if (d.k >= 1) d.state = 'hanging';
      }
    }
  }

  // ---- The crystal xylophone: hop the tune the music crystal plays ---------------------------------
  makeChimes(q) {
    const keys = q.keys.map((k, i) => {
      const col = k.color || RAINBOW[i % RAINBOW.length];
      const g = new THREE.Group();
      g.position.set(k.x, 0, k.z);
      const slab = inked(mesh(new THREE.BoxGeometry(k.w || 2.4, k.top, k.d || 2.4), col, { emissive: col, emissiveIntensity: 0.25 }), 0.04);
      slab.position.y = k.top / 2; g.add(slab);
      for (let j = 0; j < 4; j++) { const sp = inked(mesh(new THREE.ConeGeometry(0.2, 0.8, 5), col, { emissive: col, emissiveIntensity: 0.3 }), 0.02); sp.position.set((j % 2 ? 1 : -1) * ((k.w || 2.4) / 2 - 0.25), k.top + 0.1, (j < 2 ? 1 : -1) * ((k.d || 2.4) / 2 - 0.25)); sp.rotation.set((j < 2 ? 0.4 : -0.4), 0, (j % 2 ? -0.4 : 0.4)); g.add(sp); }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
      glow.scale.setScalar(5); glow.position.y = k.top + 0.8; g.add(glow);
      this.group.add(g);
      const solid = box(k.x - (k.w || 2.4) / 2, 0, k.z - (k.d || 2.4) / 2, k.x + (k.w || 2.4) / 2, k.top, k.z + (k.d || 2.4) / 2, { style: 'chime' });
      this.level.solids.push(solid);
      return { ...k, g, slab, glow, solid, flash: 0, col };
    });
    // The music crystal that plays the tune.
    const show = new THREE.Group();
    const big = inked(mesh(new THREE.OctahedronGeometry(1.2, 0), '#ffffff', { emissive: '#bff3ff', emissiveIntensity: 0.5 }), 0.05);
    big.scale.y = 1.8; show.add(big);
    show.position.set(...q.show);
    this.group.add(show);
    return { ...q, keys, show, big, progress: 0, playT: 2, playIdx: -1, done: false, was: null };
  }

  ringKey(C, i, v = 1) {
    const k = C.keys[i];
    k.flash = 1;
    this.game.audio.play('chime', { pitch: k.note, volume: v });
  }

  updateChimes(dt, h) {
    const C = this.chimes;
    C.big.rotation.y += dt * 0.8;
    for (const k of C.keys) { k.flash = Math.max(0, k.flash - dt * 1.6); k.glow.material.opacity = k.flash; k.slab.material.emissiveIntensity = 0.25 + k.flash * 0.6; }
    if (C.done) return;
    // Landing on a key rings it; the right keys in the right order open the gate.
    const on = C.keys.findIndex((k) => h.onGround && h.ground === k.solid);
    if (on >= 0 && on !== C.was) {
      this.ringKey(C, on);
      if (on === C.tune[C.progress]) {
        C.progress++;
        this.game.particles.burst(C.keys[on].x, C.keys[on].top + 0.5, C.keys[on].z, 10, [C.keys[on].col, '#ffffff'], 4);
        if (C.progress >= C.tune.length) {
          C.done = true;
          this.game.mech.openGate(C.gate);
          this.game.audio.play('win');
          this.game.events.toast?.('You played the crystal tune! The door is open!');
        }
      } else {
        C.progress = on === C.tune[0] ? 1 : 0;
        if (!C.progress) { this.game.audio.play('boop', { volume: 0.5 }); C.playT = 1.5; C.playIdx = -1; }
      }
    }
    C.was = on;
    // The music crystal plays the tune now and then (while you're nearby and not halfway through it).
    const near = Math.hypot(h.x - C.show[0], h.z - C.show[2]) < 22;
    if (!near || C.progress > 0) return;
    C.playT -= dt;
    if (C.playT <= 0) {
      C.playIdx++;
      if (C.playIdx < C.tune.length) { this.ringKey(C, C.tune[C.playIdx], 0.7); C.big.scale.set(1.2, 1.9, 1.2); C.playT = 0.65; }
      else { C.playIdx = -1; C.playT = 5; }
    }
    C.big.scale.lerp(new THREE.Vector3(1, 1.8, 1), 0.1);
  }

  // ---- Constellations: touch a star and starlight draws a walkway to the next one ------------------
  makeConstellation(q) {
    const col = q.color || '#bff3ff';
    const stars = q.stars.map((p, i) => {
      const g = new THREE.Group();
      g.position.set(...p);
      const sh = new THREE.Shape();
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + Math.PI / 2, r = k % 2 ? 0.28 : 0.7; if (k) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }); geo.center();
      const star = inked(new THREE.Mesh(geo, toon('#fff4c0', { emissive: '#ffe14d', emissiveIntensity: 0.3 })), 0.03);
      star.position.y = 1.1;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35 }));
      glow.scale.setScalar(2.4); glow.position.y = 1.1;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.2, 16), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 }));
      pad.position.y = -0.1;
      g.add(star, glow, pad);
      this.group.add(g);
      const solid = box(p[0] - 0.75, p[1] - 0.3, p[2] - 0.75, p[0] + 0.75, p[1], p[2] + 0.75, { style: 'star' });
      solid.disabled = i > 0; pad.visible = i === 0;
      this.level.solids.push(solid);
      return { p: new THREE.Vector3(...p), g, star, glow, pad, solid, lit: false };
    });
    // The walkways between them: a glowing beam, and thin steps along it to walk on.
    const lines = [];
    for (let i = 1; i < stars.length; i++) {
      const a = stars[i - 1].p, b = stars[i].p, len = a.distanceTo(b);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 1.2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 }));
      beam.geometry.translate(0.5, -0.11, 0);
      beam.position.copy(a);
      beam.rotation.order = 'YZX';
      beam.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
      beam.rotation.z = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
      beam.scale.x = 0.001; beam.visible = false;
      this.group.add(beam);
      const steps = [], n = Math.max(1, Math.ceil(len / 0.5));
      for (let k = 0; k < n; k++) {
        const c = a.clone().lerp(b, (k + 0.5) / n), half = len / n / 2 + 0.05;
        const st = box(c.x - Math.max(half * Math.abs((b.x - a.x) / len), 0.6), c.y - 0.3, c.z - Math.max(half * Math.abs((b.z - a.z) / len), 0.6), c.x + Math.max(half * Math.abs((b.x - a.x) / len), 0.6), c.y, c.z + Math.max(half * Math.abs((b.z - a.z) / len), 0.6), { style: 'star' });
        st.disabled = true;
        this.level.solids.push(st);
        steps.push(st);
      }
      lines.push({ beam, steps, len, k: 0, on: false });
    }
    return { ...q, col, stars, lines };
  }

  updateConstellations(dt, h) {
    for (const C of this.constellations) {
      C.stars.forEach((s, i) => {
        s.star.rotation.y += dt * (s.lit ? 3 : 1);
        const reachable = i === 0 || C.lines[i - 1].on;
        if (!s.lit && reachable && Math.hypot(h.x - s.p.x, h.z - s.p.z) < 1.3 && Math.abs(h.y - s.p.y) < 1.6) {
          s.lit = true;
          s.glow.material.opacity = 0.9; s.glow.scale.setScalar(3.4);
          s.star.material.emissiveIntensity = 0.9;
          this.game.audio.play('chime', { pitch: [0, 4, 7, 12, 16, 19, 24][i % 7] });
          this.game.particles.burst(s.p.x, s.p.y + 1.1, s.p.z, 18, ['#fff4c0', C.col, '#ffffff'], 5);
          if (C.lines[i]) { C.lines[i].on = true; C.lines[i].beam.visible = true; for (const st of C.lines[i].steps) st.disabled = false; C.stars[i + 1].solid.disabled = false; C.stars[i + 1].pad.visible = true; }
          else this.game.events.toast?.('You drew the whole constellation!');
        }
      });
      for (const L of C.lines) if (L.on && L.k < 1) { L.k = Math.min(1, L.k + dt * 14 / L.len); L.beam.scale.x = L.len * L.k; }
    }
  }

  // ---- A giant orrery: planets on brass arms going round the sun ----------------------------------
  makeOrrery(q) {
    const col = '#d8b25a';
    const g = new THREE.Group();
    g.position.set(q.x, 0, q.z);
    const hub = inked(mesh(new THREE.CylinderGeometry(0.9, 0.9, 1, 12), col), 0.04); hub.position.y = q.armY; g.add(hub);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(q.sun.r, 24, 16), toon('#ffd23f', { emissive: '#ffa53a', emissiveIntensity: 0.9 }));
    withOutline(sun, 0.05); sun.position.y = q.sun.y; g.add(sun);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#ffd23f', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 }));
    glow.scale.setScalar(q.sun.r * 5); glow.position.y = q.sun.y; g.add(glow);
    this.group.add(g);
    const planets = q.planets.map((pl, i) => {
      const path = Array.from({ length: 49 }, (_, k) => { const a = (pl.start || i * 2.1) + k / 48 * Math.PI * 2; return [q.x + Math.cos(a) * pl.orbit, pl.deck, q.z - Math.sin(a) * pl.orbit]; });
      const ride = this.makeRide({ path, size: [pl.size * 2, pl.size * 2], model: 'orb', color: pl.color, speed: pl.speed, loop: true, face: false });
      this.rides.push(ride);
      const arm = inked(mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), col), 0.02);
      this.group.add(arm);
      const post = inked(mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6), col), 0.02);
      this.group.add(post);
      return { ride, arm, post, pl };
    });
    return { ...q, planets, sun };
  }

  updateOrrery(o) {
    for (const P of o.planets) {
      const m = P.ride.model.position, R = P.pl.size, ball = new THREE.Vector3(m.x, m.y - R * 1.9, m.z);
      // An arm out from the hub at armY, then a post up to the underneath of the planet.
      const a = new THREE.Vector3(o.x, o.armY, o.z), b = new THREE.Vector3(m.x, o.armY, m.z);
      P.arm.position.copy(a).add(b).multiplyScalar(0.5); P.arm.scale.y = a.distanceTo(b);
      P.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      const top = Math.min(ball.y, m.y - R * 1.7);
      P.post.position.set(m.x, (o.armY + top) / 2, m.z); P.post.scale.y = Math.max(0.01, top - o.armY);
    }
  }

  // ---- Rope bridges: wobbly planks that dip as you step, and (some) collapse behind you ------------
  makeBridge(q) {
    const depth = q.depth || 1.8, W = 1.3, z = q.z || 0, [x0, x1] = q.posts;
    const planks = q.xs.map((x, i) => {
      const g = new THREE.Group();
      const board = inked(mesh(new THREE.BoxGeometry(W, 0.25, depth), i % 2 ? '#c98a4b' : '#b8783e'), 0.03);
      board.position.y = -0.125;
      g.add(board);
      for (const zz of [-depth * 0.3, depth * 0.3]) { const line = mesh(new THREE.BoxGeometry(W * 0.9, 0.02, 0.05), '#8a5a36'); line.position.set(0, 0.005, zz); g.add(line); }
      for (const zz of [-depth / 2 + 0.12, depth / 2 - 0.12]) { const nail = mesh(new THREE.SphereGeometry(0.05, 6, 4), '#5a3a22'); nail.position.set(0, 0.01, zz); g.add(nail); }
      g.position.set(x, q.y0, z);
      this.group.add(g);
      return { x, y: q.y0, g, state: 'up', t: 0, vy: 0, spin: 0, dropY: 0 };
    });
    // The floor you walk on: thin slices following the bridge's curve (so it's smooth to walk up
    // and down, however much it sags), each belonging to the nearest plank.
    // (wider than the hero, like a ramp's steps, so stepping up one never bumps into the next)
    const slices = [], ns = Math.round((x1 - x0) / 0.75), sw = (x1 - x0) / ns;
    for (let k = 0; k < ns; k++) {
      const x = x0 + k * sw, cx = x + sw / 2, owner = planks.reduce((bi, p, i) => (Math.abs(p.x - cx) < Math.abs(planks[bi].x - cx) ? i : bi), 0);
      const solid = box(x, q.y0 - 0.25, z - depth / 2, x + sw, q.y0, z + depth / 2, { style: 'wood' });
      this.level.solids.push(solid);
      slices.push({ x0: x, cx, owner, solid });
    }
    // The two handrail ropes: a chain of short rope pieces from post to post, above each plank.
    const ropes = [-1, 1].map(() => Array.from({ length: planks.length + 1 }, () => { const c = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 5), '#8a5a36'); this.group.add(c); return c; }));
    return { ...q, planks, slices, ropes, state: 'idle', t: 0, front: 0, W, dipAt: 0, dipK: 0 };
  }

  // The height of the bridge's walkway at x: the sag, and the dip under your feet.
  bridgeY(B, x) {
    const [x0, x1] = B.posts, u = clamp((x - x0) / (x1 - x0), 0, 1), sagK = Math.sin(u * Math.PI);
    return B.y0 - sagK * B.sag - B.dipK * 0.28 * sagK * Math.max(0, 1 - Math.abs(x - B.dipAt) / 3)
      + Math.sin(this.t * 2.6 + x * 0.7) * 0.025 * sagK;
  }

  updateBridge(B, dt, h) {
    const P = B.planks, z = B.z || 0, x0 = B.posts[0], x1 = B.posts[1];
    const onBridge = h.x > x0 - 0.3 && h.x < x1 + 0.3 && Math.abs(h.z - z) < 1.5 && h.y > B.y0 - B.sag - 2 && h.y < B.y0 + 3;
    // The dip follows your feet (and springs back when you step off).
    B.dipK = damp(B.dipK, onBridge && h.onGround ? 1 : 0, 8, dt);
    if (onBridge) B.dipAt = h.x;
    // Collapse: once you're past halfway, it creaks, snaps, and the planks drop from behind you.
    if (B.collapse && B.state === 'idle' && onBridge && h.onGround && h.x > (x0 + x1) / 2) {
      B.state = 'snap'; B.t = 0.55;
      this.game.audio.play('flip', { volume: 0.9, pitch: -10 });
      this.game.rig.shake(0.25);
      this.game.events.toast?.('CRACK! The bridge is falling! RUN!');
      this.game.particles.burst(x0, B.ropeY, z, 14, ['#c98a4b', '#fff4dd'], 4);
    }
    if (B.state === 'snap') { B.t -= dt; if (B.t <= 0) { B.state = 'falling'; B.front = x0 - 0.5; } }
    if (B.state === 'falling') {
      B.front += dt * 4.2;
      for (const p of P) if (p.state === 'up' && p.x + B.W / 2 < B.front) { p.state = 'shake'; p.t = 0.15; }
      if (P.every((p) => p.state === 'gone')) { B.state = 'down'; B.t = 3; }
    }
    // Back again a little while after it's all gone (once you're off it).
    // (standing on the cliff by a post doesn't count as being on it)
    const overGap = h.x > x0 + 0.5 && h.x < x1 - 0.5;
    if (B.state === 'down' && !overGap) {
      B.t -= dt;
      if (B.t <= 0) {
        B.state = 'idle';
        for (const p of P) { p.state = 'grow'; p.t = 0; p.vy = 0; p.g.rotation.set(0, 0, 0); p.g.visible = true; this.game.particles.burst(p.x, this.bridgeY(B, p.x), z, 6, ['#ffffff', '#ffe14d'], 3); }
        this.game.audio.play('sparkle', { volume: 0.5 });
      }
    }
    // Each plank rides the walkway (tilted along it), or shakes and falls.
    P.forEach((p, i) => {
      if (p.state === 'shake') {
        p.t -= dt;
        if (p.t <= 0) { p.state = 'drop'; p.vy = 0; p.spin = (Math.random() - 0.5) * 6; this.game.audio.play('whoosh', { volume: 0.3, pitch: -4 + i }); this.game.particles.burst(p.x, p.y, z, 6, ['#c98a4b', '#8a5a36'], 3); }
      } else if (p.state === 'drop') {
        p.vy -= 26 * dt; p.y += p.vy * dt;
        p.g.rotation.z += p.spin * dt; p.g.rotation.x += p.spin * 0.6 * dt;
        if (p.y < B.y0 - 25) { p.state = 'gone'; p.g.visible = false; }
      } else if (p.state === 'grow') {
        p.t = Math.min(1, p.t + dt * 3);
        p.g.scale.setScalar(Math.max(0.01, p.t));
        if (p.t >= 1) p.state = 'up';
      }
      if (p.state === 'up' || p.state === 'shake' || p.state === 'grow') {
        p.y = this.bridgeY(B, p.x);
        const slope = (this.bridgeY(B, p.x + 0.3) - this.bridgeY(B, p.x - 0.3)) / 0.6;
        p.g.rotation.z = Math.atan(slope) + (p.state === 'shake' ? Math.sin(this.t * 60) * 0.08 : 0);
        p.g.rotation.x = Math.sin(this.t * 2.6 + i * 0.7) * (onBridge ? 0.03 : 0.012);
      }
      p.g.position.y = p.y;
    });
    // The walkway slices: on the curve, carrying you down and up with it; gone where their plank fell.
    for (const sl of B.slices) {
      const S = sl.solid, top = this.bridgeY(B, sl.cx), dy = top - S.max[1];
      const st = P[sl.owner].state;
      S.disabled = st === 'drop' || st === 'gone' || (st === 'grow' && P[sl.owner].t < 0.6);
      S.max[1] = top; S.min[1] = top - 0.25; S.delta = [0, dy, 0]; // (the game carries you with it)
    }
    // The ropes: from post to post, through a point above each plank; over a fallen plank they
    // hang down loose, snapped.
    for (const [k, rope] of B.ropes.entries()) {
      const rz = z + (k ? B.ropeZ : -B.ropeZ);
      const pts = [[x0, B.ropeY], ...P.map((p) => [p.x, p.state === 'drop' || p.state === 'gone' ? Math.max(p.y + 0.9, B.y0 - B.sag - 3) : p.y + 0.9]), [x1, B.ropeY]];
      rope.forEach((c, i) => {
        const a = new THREE.Vector3(pts[i][0], pts[i][1], rz), b = new THREE.Vector3(pts[i + 1][0], pts[i + 1][1], rz);
        c.visible = !(B.state === 'down' && i > 0 && i < rope.length - 1);
        c.position.copy(a).add(b).multiplyScalar(0.5);
        c.scale.y = a.distanceTo(b);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
      });
    }
  }

  // ---- Christmas lights: a sagging wire hung with coloured bulbs that twinkle ---------------------
  makeLights(q) {
    const A = new THREE.Vector3(...q.a), Bv = new THREE.Vector3(...q.b), mid = A.clone().lerp(Bv, 0.5);
    mid.y -= (q.sag ?? 0.8) * 2;
    const curve = new THREE.QuadraticBezierCurve3(A, mid, Bv);
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.025, 4, false), toon('#2a3a2a')));
    const n = q.n || Math.round(A.distanceTo(Bv) / 0.9), cols = ['#ff3b3b', '#ffd23f', '#3fd06a', '#4aa8ff', '#ff8fc8'];
    const bulbs = [];
    for (let i = 1; i < n; i++) {
      const p = curve.getPoint(i / n), c = cols[i % cols.length];
      const b = new THREE.Mesh(cached('bulb', () => { const g = new THREE.SphereGeometry(0.09, 8, 6); g.scale(1, 1.4, 1); return g; }), new THREE.MeshBasicMaterial({ color: c }));
      b.position.copy(p); b.position.y -= 0.1; b.userData.c = c;
      this.group.add(b); bulbs.push(b);
    }
    return { bulbs, phase: Math.random() * 6 };
  }

  // ---- A giant car-wash brush: a fat spinning roll of rainbow strips -----------------------------
  makeSpinner(q) {
    const r = q.r || 1, h = q.h || 3, cols = q.colors || ['#ff5e5e', '#ffd23f', '#4aa8ff', '#62d66b', '#ff8fc8', '#b76ef0'];
    const g = new THREE.Group();
    const core = inked(mesh(new THREE.CylinderGeometry(0.12, 0.12, h + 0.3, 8), '#8a93a6'), 0.02); g.add(core);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2, strip = mesh(cached('brushStrip', () => new THREE.BoxGeometry(0.12, 1, 0.5)), cols[i % cols.length]);
      strip.scale.y = h; strip.position.set(Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6); strip.rotation.y = -a;
      g.add(strip);
    }
    const holder = new THREE.Group();
    holder.add(g);
    if (q.axis === 'z') { holder.rotation.x = Math.PI / 2; holder.position.set(q.x, q.y, q.z); }
    else holder.position.set(q.x, q.y + h / 2, q.z);
    this.group.add(holder);
    return { ...q, r, h, g, axis: q.axis === 'z' ? 'y' : 'y' };
  }

  // ---- Photo spots: say cheese! ------------------------------------------------------------------
  makePhoto(q) {
    const y = q.y || 0;
    const star = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.1, 5), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide }));
    star.rotation.x = -Math.PI / 2; star.position.set(q.x, y + 0.03, q.z);
    this.group.add(star);
    // The camera: a boxy body, a big lens pointing at the star and a flash bulb, on a tripod.
    const fw = fwd3(q.yaw || 0), at = new THREE.Vector3(q.x, y, q.z).addScaledVector(fw, 4.5);
    const cam = new THREE.Group(); cam.position.set(at.x, y + 2.1, at.z);
    cam.rotation.y = (q.yaw || 0) + Math.PI; // (it looks back at the star)
    cam.add(inked(mesh(new THREE.BoxGeometry(1.2, 0.9, 1.6), '#2a2f36'), 0.04));
    const lens = inked(mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.7, 18), '#8a93a6'), 0.03); lens.rotation.z = Math.PI / 2; lens.position.x = 0.9; cam.add(lens);
    const glass = mesh(new THREE.CircleGeometry(0.36, 18), '#4aa8ff', { emissive: '#4aa8ff', emissiveIntensity: 0.4 }); glass.rotation.y = Math.PI / 2; glass.position.x = 1.26; cam.add(glass);
    const bulb = mesh(new THREE.BoxGeometry(0.3, 0.35, 0.6), '#fff4c0', { emissive: '#fff4c0', emissiveIntensity: 0.2 }); bulb.position.set(0.1, 0.65, 0); cam.add(bulb);
    for (const s of [-1, 1]) { const knob = mesh(new THREE.BoxGeometry(0.25, 0.1, 0.3), '#e8453c'); knob.position.set(-0.3, 0.5, s * 0.5); cam.add(knob); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, leg = inked(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), '#b8733a'), 0.02); leg.position.set(at.x + Math.cos(a) * 0.35, y + 1.05, at.z + Math.sin(a) * 0.35); leg.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); this.group.add(leg); }
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    flash.scale.setScalar(6); flash.position.set(0.1, 0.65, 0); cam.add(flash);
    this.group.add(cam);
    return { ...q, y, star, cam, flash, taken: false, pop: 0 };
  }

  updatePhotos(dt, h) {
    for (const p of this.photos) {
      p.pop = Math.max(0, p.pop - dt * 2);
      p.flash.material.opacity = p.pop;
      p.star.rotation.z += dt * (p.taken ? 0.4 : 1.5);
      if (p.taken || !h.onGround || Math.hypot(h.x - p.x, h.z - p.z) > 1.1 || Math.abs(h.y - p.y) > 0.5) continue;
      p.taken = true; p.pop = 1;
      p.star.material.color.set('#62d66b');
      this.game.audio.play('shutter');
      this.game.particles.burst(h.x, h.y + 1.2, h.z, 30, ['#ffffff', '#fff4c0', '#ffd23f'], 6);
      const n = this.photos.filter((x) => x.taken).length;
      this.game.events.toast?.(n === this.photos.length ? 'Say cheese! 📸 Every photo taken!' : `Say cheese! 📸 Photo ${n} of ${this.photos.length}`);
    }
  }

  // ---- A Ferris wheel: the frame turns with its gondolas (the gondolas are rides) ------------------
  makeWheel(q) {
    const { x, y, z, r } = q, col = q.color || '#ff6b5e';
    const f = floorHeight(x, z, y - 1, this.level.solids), base = Number.isFinite(f) ? f : 0;
    const spin = new THREE.Group();
    spin.position.set(x, y, z - 1.4);
    for (const dz of [-0.35, 0.35]) {
      const rim = inked(mesh(new THREE.TorusGeometry(r, 0.14, 8, 48), col), 0.03); rim.position.z = dz; spin.add(rim);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, sp = mesh(new THREE.CylinderGeometry(0.06, 0.06, r, 5), '#fff4e0');
        sp.position.set(Math.cos(a) * r / 2, Math.sin(a) * r / 2, dz); sp.rotation.z = a - Math.PI / 2; spin.add(sp);
      }
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, bulb = mesh(new THREE.SphereGeometry(0.12, 6, 4), i % 2 ? '#ffe14d' : '#ffffff', { emissive: '#ffe14d', emissiveIntensity: 0.6 }); bulb.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.5); spin.add(bulb); }
    const hub = inked(mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 16), '#ffd23f'), 0.04); hub.rotation.x = Math.PI / 2; spin.add(hub);
    this.group.add(spin);
    // The A-frame legs, behind, down to the ground.
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(x, y, z - 2.2), b = new THREE.Vector3(x + s * r * 0.55, base, z - 2.2), len = a.distanceTo(b);
      const leg = inked(mesh(new THREE.CylinderGeometry(0.2, 0.28, len, 8), '#8a6a48'), 0.03);
      leg.position.copy(a).add(b).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
      this.group.add(leg);
    }
    const axle = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 8), '#8a6a48'); axle.rotation.x = Math.PI / 2; axle.position.set(x, y, z - 1.8); this.group.add(axle);
    this.wheels.push({ spin, omega: q.omega || 0 });
  }

  // ---- A carousel: platter, centre column and a canopy ring (the horses are rides) -----------------
  makeCarousel(q) {
    const { x, y, z, r } = q, R = r + 2.5, H = q.top || 6;
    const plat = inked(mesh(new THREE.CylinderGeometry(R, R + 0.2, 0.4, 32), '#b8733a'), 0.04); plat.position.set(x, y + 0.2, z); this.group.add(plat);
    const ring = mesh(new THREE.RingGeometry(R - 0.8, R - 0.2, 32), '#ffd23f'); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.41, z); this.group.add(ring);
    const col = inked(mesh(new THREE.CylinderGeometry(1.2, 1.2, H, 16), '#ff8fc8'), 0.04); col.position.set(x, y + H / 2, z); this.group.add(col);
    for (let i = 0; i < 6; i++) { const m = mesh(new THREE.PlaneGeometry(0.7, H * 0.6), '#fff4e0', { side: THREE.DoubleSide }); const a = i / 6 * Math.PI * 2; m.position.set(x + Math.cos(a) * 1.21, y + H / 2, z + Math.sin(a) * 1.21); m.rotation.y = -a + Math.PI / 2; this.group.add(m); }
    const top = new THREE.Group(); top.position.set(x, y + H, z);
    const band = inked(mesh(new THREE.TorusGeometry(R - 0.3, 0.25, 8, 40), '#e8453c'), 0.03); band.rotation.x = Math.PI / 2; top.add(band);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, sc = inked(mesh(new THREE.SphereGeometry(0.45, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? '#ffffff' : '#e8453c'), 0.02); sc.rotation.x = Math.PI; sc.position.set(Math.cos(a) * (R - 0.3), -0.15, Math.sin(a) * (R - 0.3)); top.add(sc); }
    const spire = inked(mesh(new THREE.ConeGeometry(1.4, 2.2, 12), '#e8453c'), 0.04); spire.position.y = 1.6; top.add(spire);
    const flag = mesh(new THREE.PlaneGeometry(0.8, 0.5), '#ffd23f', { side: THREE.DoubleSide }); flag.position.set(0.4, 3.1, 0); top.add(flag);
    this.group.add(top);
    return { top, omega: q.omega || 0 };
  }

  // ---- Pop-up book scenery: springs up out of the page as you come near --------------------------
  makePopup(q) {
    const [x0, y0, z0, x1, y1, z1] = q.b, H = y1 - y0;
    const tex = markerTexture(q.color || '#ffd23f', Math.floor(x0 * 3 + z0) % 61 + 5, { density: 1.1 }).clone(); tex.needsUpdate = true;
    const geo = new THREE.BoxGeometry(x1 - x0, H, z1 - z0); geo.translate(0, H / 2, 0);
    const W = x1 - x0, D = z1 - z0, shape = q.shape || 'castle';
    const m = new THREE.Group();
    const body = inked(new THREE.Mesh(geo, toon('#ffffff', { map: tex })), 0.04);
    m.add(body);
    if (shape === 'tree') { // a trunk with a big round paper crown (just scenery: you can't stand on it)
      body.scale.set(0.3, 0.6, 0.3);
      const crown = inked(mesh(new THREE.IcosahedronGeometry(Math.max(W, D) * 0.75, 1), q.color || '#62d66b', { flatShading: true }), 0.04);
      crown.position.y = H * 0.75; m.add(crown);
    } else {
      // Windows and a door drawn on the front and sides.
      const win = toon('#2f4a8a');
      for (const [fx, fz, rot, span] of [[0, D / 2 + 0.01, 0, W], [0, -D / 2 - 0.01, Math.PI, W], [W / 2 + 0.01, 0, Math.PI / 2, D], [-W / 2 - 0.01, 0, -Math.PI / 2, D]]) {
        for (let i = 0; i < Math.max(1, Math.floor(span / 1.2)); i++) for (let j = 0; j < Math.max(1, Math.floor(H / 1.3)); j++) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), win);
          const u = -span / 2 + (i + 0.5) * span / Math.max(1, Math.floor(span / 1.2));
          pane.position.set(fx + (rot === 0 || rot === Math.PI ? u : 0), 0.8 + j * 1.3, fz + (rot === 0 || rot === Math.PI ? 0 : u));
          pane.rotation.y = rot;
          if (pane.position.y < H - 0.3) m.add(pane);
        }
      }
      if (shape === 'castle') for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // battlements on the corners
        const mer = inked(mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), q.color || '#ffd23f'), 0.03);
        mer.position.set(sx * (W / 2 - 0.22), H + 0.22, sz * (D / 2 - 0.22)); m.add(mer);
      }
      if (shape === 'house') { // a pointy paper roof
        const roof = inked(mesh(new THREE.ConeGeometry(Math.max(W, D) * 0.75, 1.4, 4), '#e8453c', { flatShading: true }), 0.04);
        roof.rotation.y = Math.PI / 4; roof.position.y = H + 0.7; m.add(roof);
      }
    }
    m.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2);
    m.scale.y = 0.001; m.visible = false;
    this.group.add(m);
    const solid = box(x0, y0, z0, x1, y1, z1, { style: 'popup' });
    solid.disabled = true;
    if (shape === 'tree') { solid.min[0] = solid.max[0] = -1e6; } // (scenery only)
    this.level.solids.push(solid);
    return { ...q, m, solid, up: false, k: 0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, top: y1, H };
  }

  updatePopups(dt, h) {
    for (const p of this.popups) {
      if (!p.up && Math.hypot(h.x - p.cx, h.z - p.cz) < (p.near || 7)) {
        // (not while he's standing right where it would pop up)
        const inside = h.x + h.hw > p.b[0] && h.x - h.hw < p.b[3] && h.z + h.hd > p.b[2] && h.z - h.hd < p.b[5] && h.y < p.top && h.y + h.h > p.b[1];
        if (!inside) {
          p.up = true; p.m.visible = true; p.solid.disabled = false;
          this.game.audio.play('flip', { volume: 0.5, pitch: 3 });
          this.game.particles.burst(p.cx, p.top, p.cz, 10, [p.color || '#ffd23f', '#ffffff'], 4);
        }
      }
      if (p.up && p.k < 1) {
        p.k = Math.min(1, p.k + dt / 0.35);
        p.m.scale.y = Math.max(0.001, p.k + Math.sin(p.k * Math.PI) * 0.2);
      }
    }
  }

  // ---- Giant ice pops: stand on the top; the striped ones melt under you -------------------------
  makePop(q) {
    const w = q.w || 2.4, d = q.d || 1.6, stick = 1.2, H = q.top - q.base - stick;
    const g = new THREE.Group();
    g.position.set(q.x, q.base, q.z);
    const st = inked(mesh(new THREE.BoxGeometry(w * 0.3, stick + 0.4, d * 0.3), '#e8c48a'), 0.03);
    st.position.y = (stick + 0.4) / 2;
    g.add(st);
    const body = new THREE.Group(); // grows up from its bottom, so it melts down toward the stick
    body.position.y = stick;
    const geo = new RoundedBoxGeometry(w, H, d, 3, Math.min(0.45, w * 0.2));
    geo.translate(0, H / 2, 0);
    const pop = inked(new THREE.Mesh(geo, toon(q.color || '#ff5e5e', { emissive: q.color || '#ff5e5e', emissiveIntensity: 0.12 })), 0.04);
    body.add(pop);
    if (q.melt) for (let i = 0; i < 3; i++) { // white stripes: these ones melt
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, H * 0.07, d + 0.04), toon('#ffffff'));
      band.position.y = H * (0.25 + i * 0.25);
      body.add(band);
    }
    const bite = new THREE.Mesh(new THREE.SphereGeometry(w * 0.22, 10, 8), toon('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.2 }));
    bite.scale.y = 0.4; bite.position.set(w * 0.2, H - 0.02, 0);
    body.add(bite); // a frosty shine on top
    g.add(body);
    this.group.add(g);
    const solid = box(q.x - w / 2, q.base + stick, q.z - d / 2, q.x + w / 2, q.top, q.z + d / 2, { style: 'pop' });
    this.level.solids.push(solid);
    return { ...q, w, d, H, stick, g, body, solid, state: 'frozen', k: 1, t: 0 };
  }

  updatePops(dt, h) {
    for (const p of this.pops) {
      if (!p.melt) continue;
      const on = h.onGround && h.ground === p.solid;
      if (p.state === 'frozen' && on) { p.state = 'wobble'; p.t = 0.5; }
      if (p.state === 'wobble') {
        p.t -= dt; p.body.rotation.z = Math.sin(this.t * 40) * 0.03;
        if (p.t <= 0) { p.state = 'melting'; p.body.rotation.z = 0; this.game.audio.play('whoosh', { volume: 0.3, pitch: -6 }); }
      }
      if (p.state === 'melting') {
        p.k = Math.max(0, p.k - dt / 1.1);
        if (Math.random() < 0.5) this.game.particles.spawn(p.x + (Math.random() - 0.5) * p.w, p.base + p.stick + p.H * p.k, p.z + (Math.random() - 0.5) * p.d, p.color || '#ff5e5e', 0.35, 0.8, 0, -2, 0, 9);
        if (p.k <= 0.08) { p.state = 'gone'; p.t = 3; p.solid.disabled = true; p.body.visible = false; }
      }
      if (p.state === 'gone') {
        p.t -= dt;
        // (it only freezes back once you're out of the way)
        const inside = Math.abs(h.x - p.x) < p.w / 2 + h.hw && Math.abs(h.z - p.z) < p.d / 2 + h.hd && h.y < p.top && h.y + h.h > p.base + p.stick;
        if (p.t <= 0 && !inside) { p.state = 'refreezing'; p.body.visible = true; }
      }
      if (p.state === 'refreezing') {
        p.k = Math.min(1, p.k + dt / 0.7);
        if (p.k > 0.6) p.solid.disabled = false;
        if (p.k >= 1) { p.state = 'frozen'; this.game.particles.burst(p.x, p.top, p.z, 8, ['#ffffff', '#bff3ff'], 3); }
      }
      p.body.scale.y = Math.max(0.02, p.k);
      p.solid.max[1] = p.base + p.stick + p.H * Math.max(p.k, 0.02);
    }
  }

  // ---- A giant soft-serve ice cream: a waffle cone with a swirl of ice cream on top -------------
  makeSoftServe(q) {
    const r = q.r || 5, cols = q.colors || ['#fff4e0', '#ff9fc0'];
    const g = new THREE.Group();
    g.position.set(q.x, q.y, q.z);
    const coneH = q.cone ?? r * 1.6;
    const cone = inked(mesh(new THREE.ConeGeometry(r, coneH, 18, 1, true), '#e0a860', { side: THREE.DoubleSide }), 0.05);
    cone.rotation.x = Math.PI; cone.position.y = coneH / 2;
    g.add(cone);
    for (let i = 0; i < 6; i++) { // the waffle pattern
      const line = mesh(new THREE.TorusGeometry(r * (0.2 + i * 0.14), 0.06, 4, 24), '#b8784a');
      line.rotation.x = Math.PI / 2; line.position.y = coneH * (0.2 + i * 0.14);
      g.add(line);
    }
    let y = coneH;
    for (let i = 0; i < 5; i++) { // the swirl, narrowing to a curl on top
      const rr = r * (1.05 - i * 0.19), tube = rr * 0.42;
      const ring = inked(mesh(new THREE.TorusGeometry(rr - tube * 0.6, tube, 10, 28), cols[i % cols.length]), 0.05);
      ring.rotation.x = Math.PI / 2; ring.position.y = y + tube * 0.6;
      g.add(ring);
      y += tube * 1.25;
    }
    const tip = inked(mesh(new THREE.ConeGeometry(r * 0.22, r * 0.5, 12), cols[0]), 0.04);
    tip.position.y = y + r * 0.15; tip.rotation.z = 0.4;
    g.add(tip);
    const cherry = inked(mesh(new THREE.SphereGeometry(r * 0.14, 12, 10), '#e8453c'), 0.03); cherry.position.set(r * 0.25, y + r * 0.05, 0);
    g.add(cherry);
    for (let i = 0; i < 24; i++) { // sprinkles
      const a = Math.random() * Math.PI * 2, yy = coneH + Math.random() * (y - coneH), rr = r * (1 - (yy - coneH) / (y - coneH + 0.01) * 0.75);
      const sp = mesh(new THREE.CapsuleGeometry(0.06 * r / 5, 0.25 * r / 5, 2, 4), RAINBOW[i % RAINBOW.length]);
      sp.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr); sp.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      g.add(sp);
    }
    this.group.add(g);
  }

  // ---- The greenhouse's glass back wall -----------------------------------------------------------
  makeGlassWall(q) {
    const { x0, x1, z, y0 = -5, y1 = 18 } = q, W = x1 - x0, H = y1 - y0;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.35, depthWrite: false }));
    pane.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    this.group.add(pane);
    const frame = toon('#ffffff');
    const bars = [];
    for (let x = x0; x <= x1 + 0.01; x += 4) { const b = new THREE.BoxGeometry(0.22, H, 0.22); b.translate(x, (y0 + y1) / 2, z + 0.12); bars.push(b); }
    for (let y = y0 + 3; y <= y1; y += 3.5) { const b = new THREE.BoxGeometry(W, 0.18, 0.2); b.translate((x0 + x1) / 2, y, z + 0.12); bars.push(b); }
    // (one mesh for all the frames)
    const pos = [], idx = [];
    for (const b of bars) { const o = pos.length / 3; pos.push(...b.attributes.position.array); idx.push(...Array.from(b.index.array, (i) => i + o)); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    this.group.add(new THREE.Mesh(geo, frame));
  }

  // ---- Flower buds: shoot one and it bursts into a big flower you can stand on -------------------
  makeBloom(q) {
    const r = q.r || 1.4, col = q.color || '#ff8fc8';
    const base = q.base ?? (() => { const f = floorHeight(q.x, q.z, q.y - 0.5, this.level.solids); return Number.isFinite(f) ? f : q.y - 6; })();
    const g = new THREE.Group();
    g.position.set(q.x, q.y, q.z);
    const stalk = inked(mesh(new THREE.CylinderGeometry(0.12, 0.16, q.y - base, 6), '#4db35a'), 0.03);
    stalk.position.y = -(q.y - base) / 2 - 0.3;
    g.add(stalk);
    const bud = new THREE.Group();
    const b = inked(mesh(new THREE.SphereGeometry(0.45, 12, 10), col), 0.04); b.scale.set(0.8, 1.3, 0.8); b.position.y = 0.3;
    bud.add(b);
    for (let i = 0; i < 4; i++) { const sep = inked(mesh(new THREE.ConeGeometry(0.18, 0.6, 5), '#4db35a'), 0.02); sep.position.set(Math.cos(i * 1.57) * 0.28, 0.05, Math.sin(i * 1.57) * 0.28); sep.rotation.set(Math.sin(i * 1.57) * 0.6, 0, -Math.cos(i * 1.57) * 0.6); bud.add(sep); }
    g.add(bud);
    const open = new THREE.Group();
    const pad = inked(mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.6, 0.35, 16), col), 0.04); pad.position.y = -0.18;
    open.add(pad);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, pet = inked(mesh(new THREE.SphereGeometry(r * 0.42, 10, 6), col), 0.03);
      pet.scale.set(1.2, 0.25, 0.8); pet.position.set(Math.cos(a) * r * 0.78, -0.12, Math.sin(a) * r * 0.78); pet.rotation.y = -a;
      open.add(pet);
    }
    const eye = mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.32, 0.08, 14), '#ffe14d'); eye.position.y = 0.01;
    open.add(eye);
    open.visible = false;
    g.add(open);
    this.group.add(g);
    const solid = box(q.x - r * 0.85, q.y - 0.45, q.z - r * 0.85, q.x + r * 0.85, q.y, q.z + r * 0.85, { style: 'bloom' });
    solid.disabled = true;
    this.level.solids.push(solid);
    return { ...q, r, col, g, bud, open, solid, isOpen: false, k: 0 };
  }

  bloomHit(s) {
    for (const b of this.blooms) {
      if (b.isOpen || Math.hypot(s.x - b.x, s.y - (b.y + 0.35), s.z - b.z) > 1.2 + (s.radius || 0)) continue;
      b.isOpen = true; b.solid.disabled = false; b.bud.visible = false; b.open.visible = true; b.k = 0;
      this.game.particles.burst(b.x, b.y + 0.3, b.z, 26, [b.col, '#ffe14d', '#ffffff'], 6);
      this.game.audio.play('powerup', { volume: 0.6 });
      if (!this.bloomTold) { this.bloomTold = true; this.game.events.toast?.('It bloomed! Hop on!'); }
      return true;
    }
    return false;
  }

  updateBlooms(dt) {
    for (const b of this.blooms) {
      if (!b.isOpen) { b.bud.rotation.z = Math.sin(this.t * 2 + b.x) * 0.08; continue; }
      if (b.k < 1) { b.k = Math.min(1, b.k + dt / 0.45); const e = 1 + Math.sin(b.k * Math.PI) * 0.25; b.open.scale.set(b.k * e, 1, b.k * e); }
    }
  }

  // ---- Giant shoelaces: a fat lace sagging between two points, with plastic tips at the ends ------
  makeLace(q) {
    const A = new THREE.Vector3(...q.a), Bv = new THREE.Vector3(...q.b), r = q.r || 0.22;
    const mid = A.clone().lerp(Bv, 0.5); mid.y -= (q.sag || 1) * 2; // (a quadratic's middle sits half as low as its control point)
    const curve = new THREE.QuadraticBezierCurve3(A, mid, Bv);
    const tex = markerTexture(q.color || '#ffffff', 7, { density: 1.2 }).clone(); tex.needsUpdate = true;
    const tube = inked(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, r, 8, false), toon('#ffffff', { map: tex })), 0.03);
    this.group.add(tube);
    for (const [P, Q] of [[A, curve.getPoint(0.03)], [Bv, curve.getPoint(0.97)]]) {
      const tip = inked(mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.9, 8), q.tip || '#3a3f4a'), 0.03);
      tip.position.copy(P).addScaledVector(P.clone().sub(Q).normalize(), 0.3);
      tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.clone().sub(Q).normalize());
      this.group.add(tip);
    }
  }

  // ---- Hoops: glowing rings to fly through ------------------------------------------------------
  makeHoop(q) {
    const col = q.color || '#ffe14d', r = q.r || 2.4;
    const ring = inked(mesh(new THREE.TorusGeometry(r, 0.18, 8, 32), col, { emissive: col, emissiveIntensity: 0.5 }), 0.03);
    ring.position.set(q.x, q.y, q.z);
    ring.rotation.y = (q.yaw || 0) + Math.PI / 2; // (a torus faces +z; turned to face along x)
    this.group.add(ring);
    return { ...q, r, ring, col, hit: false, side: null };
  }

  updateHoops(dt, h) {
    for (const q of this.hoops) {
      q.ring.rotation.z += dt * (q.hit ? 4 : 0.6);
      const fw = forwardOf(q.yaw || 0);
      const d = (h.x - q.x) * fw.x + (h.z - q.z) * fw.z; // which side of the ring he's on
      const side = Math.sign(d);
      if (q.side !== null && side !== q.side && !q.hit) {
        const cy = h.y + h.h * 0.5, off = Math.hypot(h.x - q.x - fw.x * d, cy - q.y, h.z - q.z - fw.z * d);
        if (off < q.r) {
          q.hit = true;
          q.ring.material = q.ring.material.clone(); q.ring.material.emissiveIntensity = 1;
          this.game.particles.burst(q.x, q.y, q.z, 30, [q.col, '#ffffff', '#ff8fc8'], 6);
          this.game.audio.play('sparkle', { pitch: 4 });
          this.game.events.toast?.(this.hoops.every((x) => x.hit) ? 'Every hoop! Wow!' : 'Whoosh!');
        }
      }
      q.side = side;
    }
  }

  // ---- The southern (or northern) lights: glowing curtains rippling high in the sky --------------
  makeAurora(data, o) {
    const cols = o.colors || ['#5cffb0', '#7fe3f5', '#c98bff'];
    const cx = data.center?.[0] ?? 100, W = (data.span || 300) + 260;
    // Curtains along the far side of the level, and a couple ahead (for the views looking along it).
    const spots = [...cols.map((col, i) => ({ col, i, x: cx, z: -130 - i * 18, yaw: 0, w: W })),
      ...cols.slice(0, 2).map((col, i) => ({ col, i, x: cx + W / 2 - 40 + i * 18, z: 0, yaw: -Math.PI / 2, w: 260 }))];
    spots.forEach(({ col, i, x, z, yaw, w }) => {
      const c = document.createElement('canvas');
      c.width = 4; c.height = 128;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.18, col); gr.addColorStop(0.45, col + '99'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
      const tex = new THREE.CanvasTexture(c);
      const geo = new THREE.PlaneGeometry(w, 34 - i * 5, 90, 1);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75 - i * 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.position.set(x, 30 + i * 6, z);
      m.rotation.y = yaw;
      m.renderOrder = -1;
      this.group.add(m);
      this.aurora.push({ m, base: geo.attributes.position.array.slice(), i });
    });
  }

  updateAurora() {
    const t = this.t;
    for (const a of this.aurora) {
      const p = a.m.geometry.attributes.position, b = a.base;
      for (let v = 0; v < p.count; v++) {
        const x = b[v * 3], top = b[v * 3 + 1] > 0;
        p.array[v * 3 + 2] = Math.sin(x * 0.025 + t * 0.35 + a.i * 2) * 14 + Math.sin(x * 0.07 - t * 0.5) * 4;
        p.array[v * 3 + 1] = b[v * 3 + 1] + (top ? Math.sin(x * 0.05 + t * 0.7 + a.i) * 4 : 0);
      }
      p.needsUpdate = true;
      a.m.material.opacity = (0.95 - a.i * 0.15) * (0.75 + 0.25 * Math.sin(t * 0.6 + a.i * 1.7));
    }
  }

  // ---- Glowing floor paint (pinball lights, painted arrows, hopscotch...) ---------------------------
  makeDecal(d) {
    const s = d.size || 1;
    let geo;
    if (d.shape === 'arrow') {
      const sh = new THREE.Shape();
      sh.moveTo(-0.5, -0.18); sh.lineTo(0.1, -0.18); sh.lineTo(0.1, -0.45); sh.lineTo(0.6, 0); sh.lineTo(0.1, 0.45); sh.lineTo(0.1, 0.18); sh.lineTo(-0.5, 0.18);
      geo = new THREE.ShapeGeometry(sh);
    } else if (d.shape === 'star') {
      const sh = new THREE.Shape();
      for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 0.22 : 0.5; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      geo = new THREE.ShapeGeometry(sh);
    } else if (d.shape === 'ring') geo = new THREE.RingGeometry(0.36, 0.5, 28);
    else geo = new THREE.CircleGeometry(0.5, 24);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: d.color || '#ffe14d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    const ink = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    ink.scale.setScalar(1.18);
    const g = new THREE.Group();
    g.add(ink, m);
    g.position.set(d.x, d.y + 0.03, d.z);
    g.rotation.y = d.yaw || 0;
    g.scale.setScalar(s);
    this.group.add(g);
    return { ...d, g, m, phase: d.phase ?? Math.random() * 6 };
  }

  // ---- Big painted signs (a pinball backglass, shop signs, fair banners) ------------------------------
  makeSign(s) {
    const w = s.w || 8, h = s.h || 4;
    const c = document.createElement('canvas');
    c.width = 1024; c.height = Math.round(1024 * h / w);
    const g = c.getContext('2d');
    const W = c.width, H = c.height;
    const bg = g.createLinearGradient(0, 0, 0, H);
    (s.bg || ['#2a1060', '#6a2a9a']).forEach((col, i, a) => bg.addColorStop(i / Math.max(1, a.length - 1), col));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.lineWidth = 18; g.strokeStyle = s.border || '#ffe14d'; g.strokeRect(12, 12, W - 24, H - 24);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = Math.round(H * (s.sub ? 0.34 : 0.45));
    const font = (px) => `700 ${px}px Fredoka, "Arial Rounded MT Bold", sans-serif`;
    g.font = font(size);
    while (g.measureText(s.text).width > W * 0.88 && size > 20) g.font = font(size -= 6);
    g.lineWidth = size * 0.16; g.strokeStyle = '#2a2f36'; g.strokeText(s.text, W / 2, H * (s.sub ? 0.42 : 0.52));
    // Rainbow letters.
    const cols = s.fg ? [s.fg] : RAINBOW;
    const tw = g.measureText(s.text).width;
    let x = W / 2 - tw / 2;
    g.textAlign = 'left';
    [...s.text].forEach((ch, i) => { g.fillStyle = cols[i % cols.length]; g.fillText(ch, x, H * (s.sub ? 0.42 : 0.52)); x += g.measureText(ch).width; });
    if (s.sub) {
      g.textAlign = 'center'; g.font = font(Math.round(H * 0.16));
      g.lineWidth = 8; g.strokeStyle = '#2a2f36'; g.strokeText(s.sub, W / 2, H * 0.78);
      g.fillStyle = '#ffffff'; g.fillText(s.sub, W / 2, H * 0.78);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), [toon('#2a2f36'), toon('#2a2f36'), toon('#2a2f36'), toon('#2a2f36'), new THREE.MeshBasicMaterial({ map: tex }), toon('#2a2f36')]);
    withOutline(board, 0.05);
    const grp = new THREE.Group();
    grp.add(board);
    // Chasing bulbs round the edge.
    const bulbs = [];
    if (s.lights !== false) {
      const n = Math.round((w + h) * 2 / 0.7);
      for (let i = 0; i < n; i++) {
        const t = i / n * 2 * (w + h);
        const px = t < w ? -w / 2 + t : t < w + h ? w / 2 : t < 2 * w + h ? w / 2 - (t - w - h) : -w / 2;
        const py = t < w ? h / 2 : t < w + h ? h / 2 - (t - w) : t < 2 * w + h ? -h / 2 : -h / 2 + (t - 2 * w - h);
        const b = new THREE.Mesh(this.bulbGeo ||= new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
        b.position.set(px, py, 0.2);
        grp.add(b); bulbs.push(b);
      }
    }
    // Raised signs stand on two posts.
    if (s.lift) for (const lx of [-w * 0.35, w * 0.35]) {
      const leg = inked(mesh(new THREE.BoxGeometry(0.3, s.lift, 0.3), '#3a3f4a'));
      leg.position.set(lx, -h / 2 - s.lift / 2, -0.1);
      grp.add(leg);
    }
    grp.position.set(s.x, s.y + h / 2 + (s.lift || 0), s.z);
    grp.rotation.y = s.yaw || 0;
    this.group.add(grp);
    return { ...s, grp, bulbs };
  }

  // ---- Rides: platforms that travel along a path, carrying whoever stands on them -------------------
  makeRide(r) {
    const [w, d] = r.size || [3, 2];
    const path = r.path.map((p) => new THREE.Vector3(...p));
    const lens = [0];
    for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
    const total = lens[lens.length - 1];
    const solid = box(path[0].x - w / 2, path[0].y - 0.4, path[0].z - d / 2, path[0].x + w / 2, path[0].y, path[0].z + d / 2, { style: 'ride', bouncy: r.bouncy || 0, oneWay: !!r.through });
    this.level.solids.push(solid);
    const model = rideModel(r.model || 'plain', w, d, r.color);
    if (r.color) model.traverse((m) => { if (m.isMesh && m.material?.color && ['#ff6b5e', '#ff8fc8'].includes('#' + m.material.color.getHexString())) { m.material = m.material.clone(); m.material.color.set(r.color); m.material.emissive?.set?.(r.color); } });
    if (r.scale) model.scale.setScalar(r.scale);
    // (a model shifted so the part you stand in sits on the ride's deck: the inside of a giant sneaker)
    if (r.offset) for (const c of model.children) c.position.add(new THREE.Vector3(...r.offset).divideScalar(r.scale || 1));
    model.position.copy(path[0]);
    this.group.add(model);
    // Tracks: rails on sleepers along the path, or a cable overhead.
    if (r.track === 'rails' || r.track === 'cable') {
      const railMat = toon(r.track === 'cable' ? '#3a3f4a' : '#8a93a6');
      for (let i = 1; i < path.length; i++) {
        if (r.noTrack?.includes(i)) continue; // (a broken bit of track to jump over)
        const a = path[i - 1], b = path[i], len = a.distanceTo(b), dir = b.clone().sub(a).normalize();
        const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        const offs = r.track === 'cable' ? [[0, 3.8]] : [[-d * 0.42, -0.62], [d * 0.42, -0.62]];
        for (const [so, yo] of offs) {
          const c = new THREE.Mesh(new THREE.CylinderGeometry(r.track === 'cable' ? 0.04 : 0.06, r.track === 'cable' ? 0.04 : 0.06, len, 5), railMat);
          c.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(side, so);
          c.position.y += yo;
          c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          this.group.add(c);
        }
        if (r.track === 'rails') for (let t = 0.4; t < len; t += 0.9) {
          const sl = mesh(new THREE.BoxGeometry(0.25, 0.08, d * 1.05), '#7a4a26');
          sl.position.copy(a).addScaledVector(dir, t); sl.position.y -= 0.68;
          sl.rotation.y = Math.atan2(-dir.z, dir.x);
          this.group.add(sl);
        }
      }
      if (r.track === 'cable') this.cableSupports(path, railMat, r.cableStyle);
      if (r.supports) for (let i = 0; i < path.length; i++) { // posts holding the track up
        if (r.noTrack?.includes(i) && r.noTrack?.includes(i + 1)) continue;
        const p = path[i], f = floorHeight(p.x, p.z, p.y - 0.8, this.level.solids), base = Number.isFinite(f) ? f : p.y - 12;
        if (p.y - 0.8 - base < 0.3) continue;
        const post = inked(mesh(new THREE.CylinderGeometry(0.12, 0.16, p.y - 0.8 - base, 6), r.supports === true ? '#b8984a' : r.supports), 0.02);
        post.position.set(p.x, (p.y - 0.8 + base) / 2, p.z);
        this.group.add(post);
      }
    }
    if (r.swing) this.swingSupports(r, model);
    if (r.coaster && r.coaster.top === undefined) r.coaster.top = Math.max(...path.map((p) => p.y));
    const auto = (r.start || 'auto') === 'auto';
    return { ...r, model_kind: r.model, w, d, path, lens, total, solid, model, s: r.s0 || 0, dir: 1, moving: auto, wait: 0, idle: 0, sinkNow: 0, yaw: 0, prev: path[0].clone() };
  }

  // A cable car's cable needs holding up: a station at each end (posts, a roof and the big wheel
  // the cable turns round) and lattice pylons along the way, all standing on the ground below.
  cableSupports(path, cableMat, style) {
    const CH = 3.8, steel = '#8a93a6', red = '#e8453c';
    const floorAt = (p) => { const f = floorHeight(p.x, p.z, p.y - 0.5, this.level.solids); return Number.isFinite(f) ? f : p.y - 8; };
    const post = (x0, y0, z0, x1, y1, z1, r = 0.14, color = steel) => {
      const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), len = a.distanceTo(b);
      const m = inked(mesh(new THREE.CylinderGeometry(r, r, len, 6), color));
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.group.add(m);
    };
    const n = path.length - 1;
    if (style === 'zip') {
      // A zipline: just a wooden pole at each end holding the cable.
      for (const [i, j] of [[0, 1], [n, n - 1]]) {
        const p = path[i], dir = p.clone().sub(path[j]).setY(0).normalize(), c = p.clone().addScaledVector(dir, 0.9);
        post(c.x, floorAt(c), c.z, c.x, p.y + CH + 0.5, c.z, 0.16, '#b0703a');
        post(p.x, p.y + CH, p.z, c.x, p.y + CH, c.z, 0.04, '#3a3f4a');
      }
      return;
    }
    for (const [i, out] of [[0, -1], [n, 1]]) {
      const p = path[i], q = path[i === 0 ? 1 : n - 1];
      const dir = p.clone().sub(q).setY(0).normalize(); // outward, away from the ride
      const c = p.clone().addScaledVector(dir, 1.6), top = p.y + CH;
      const base = floorAt(c);
      for (const sz of [-1.9, 1.9]) for (const sx of [-0.9, 0.9]) post(c.x + dir.x * sx, base, c.z + sz, c.x + dir.x * sx, top + 0.9, c.z + sz * 0.8);
      const roof = inked(mesh(new THREE.BoxGeometry(2.8, 0.35, 4.6), red));
      roof.position.set(c.x, top + 1.05, c.z); roof.rotation.y = Math.atan2(-dir.z, dir.x);
      this.group.add(roof);
      const wheel = inked(mesh(new THREE.TorusGeometry(0.75, 0.12, 6, 16), '#3a3f4a'));
      wheel.position.set(c.x, top, c.z); wheel.rotation.x = Math.PI / 2;
      this.group.add(wheel);
      post(p.x, top, p.z, c.x - dir.x * 0.75, top, c.z - dir.z * 0.75, 0.04, '#3a3f4a'); // the cable runs into the wheel
    }
    // Pylons along the way, about every 16 m.
    for (let i = 1; i <= n; i++) {
      const a = path[i - 1], b = path[i], len = a.distanceTo(b);
      const k = Math.floor(len / 16);
      for (let j = 1; j <= k; j++) {
        const q = a.clone().lerp(b, j / (k + 1)), top = q.y + CH + 0.35, base = floorAt(q);
        if (top - base < 3) continue;
        for (const sz of [-1, 1]) post(q.x - 0.4, base, q.z + sz * 2, q.x, top, q.z + sz * 0.7, 0.13, red);
        for (const sz of [-1, 1]) post(q.x + 0.4, base, q.z + sz * 2, q.x, top, q.z + sz * 0.7, 0.13, red);
        post(q.x, top, q.z - 0.9, q.x, top, q.z + 0.9, 0.16, '#3a3f4a');
        for (let h = base + 3; h < top - 1; h += 3) post(q.x, h, q.z - 1.9 + (h - base) / (top - base) * 1.2, q.x, h, q.z + 1.9 - (h - base) / (top - base) * 1.2, 0.07, red);
      }
    }
  }

  // A vine swing: two vines from a branch overhead down to the seat, and the jungle tree the
  // branch grows from (standing behind, on whatever is below it).
  swingSupports(r, model) {
    const S = r.swing, P = new THREE.Vector3(...S.pivot), d = r.size?.[1] || 1.2;
    const side = fwd3((S.yaw || 0) + Math.PI / 2);
    r.vines = [-1, 1].map((k) => {
      const v = inked(mesh(new THREE.CylinderGeometry(S.ropeR || 0.06, S.ropeR || 0.06, 1, 5), S.rope || '#3f9a4a'), 0.02);
      v.userData.off = k * d * 0.42;
      this.group.add(v);
      return v;
    });
    if (S.tree === false) {
      // (a clock's pendulum hangs from a brass gear, not a jungle tree)
      const hub = inked(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 16), '#b8984a'), 0.04);
      hub.rotation.x = Math.PI / 2; hub.position.copy(P); hub.position.z -= 0.4;
      for (let i = 0; i < 10; i++) { const tooth = mesh(new THREE.BoxGeometry(0.35, 0.35, 0.5), '#b8984a'); const a = i / 10 * Math.PI * 2; tooth.position.set(P.x + Math.cos(a) * 1.0, P.y + Math.sin(a) * 1.0, P.z - 0.4); tooth.rotation.z = a; this.group.add(tooth); }
      this.group.add(hub);
      return;
    }
    const back = S.tree ?? 3.6;
    const T = P.clone().addScaledVector(side, back);
    const fl = floorHeight(T.x, T.z, P.y, this.level.solids), base = Number.isFinite(fl) ? fl : P.y - S.len - 4;
    const trunk = inked(mesh(new THREE.CylinderGeometry(0.45, 0.7, P.y + 2 - base, 8), '#8a5a36'));
    trunk.position.set(T.x, (P.y + 2 + base) / 2, T.z);
    const branch = inked(mesh(new THREE.CylinderGeometry(0.22, 0.32, Math.abs(back) + 1.4, 6), '#8a5a36'));
    branch.position.copy(P).addScaledVector(side, back / 2 - 0.2); branch.position.y += 0.1;
    branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side.clone().setY(0).normalize());
    this.group.add(trunk, branch);
    for (let i = 0; i < 5; i++) {
      const leaf = inked(mesh(new THREE.SphereGeometry(1.4, 9, 7), i % 2 ? '#3fbf5f' : '#2f9a4f'));
      leaf.scale.set(1, 0.65, 1);
      leaf.position.set(T.x + Math.cos(i * 1.3) * 1.3, P.y + 2 + (i % 3) * 0.5, T.z + Math.sin(i * 1.3) * 1.3);
      this.group.add(leaf);
    }
  }

  rideAt(ride, s) {
    const { path, lens } = ride;
    let i = 1;
    while (i < lens.length - 1 && lens[i] < s) i++;
    const k = clamp((s - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]), 0, 1);
    return { p: path[i - 1].clone().lerp(path[i], k), dir: path[i].clone().sub(path[i - 1]).normalize() };
  }

  updateRides(dt, h) {
    const t = this.t;
    for (const r of this.rides) {
      const onIt = h.onGround && h.ground === r.solid;
      // (it sets off when you step aboard, not while you're still standing on it after arriving)
      if (!r.moving && r.start === 'step' && onIt && !r.wasOn && !(r.oneWay && r.s >= r.total)) { r.moving = true; r.dir = r.s >= r.total ? -1 : 1; this.game.audio.play('door', { volume: 0.5 }); }
      if (r.moving) {
        if (r.wait > 0) r.wait -= dt;
        else {
          let v = r.speed || 2;
          if (r.coaster) {
            // A roller coaster: pulled slowly up the lift hill, then it runs on gravity (fast at the
            // bottoms of the dips, slow over the tops of the hills).
            const C = r.coaster, y = this.rideAt(r, r.s).p.y;
            v = r.s < C.lift ? C.chain : clamp(Math.sqrt(C.chain * C.chain + 2 * (C.g || 18) * Math.max(0, C.top - y)), C.min || 4, C.max || 15);
          }
          r.s += r.dir * v * dt;
          if (r.s >= r.total || r.s <= 0) {
            r.s = clamp(r.s, 0, r.total);
            if (r.loop === true) r.s = r.s >= r.total ? 0 : r.s;
            else if (r.loop === 'pingpong' || r.start !== 'step') { r.dir *= -1; r.wait = r.pause ?? 1.2; }
            else { r.moving = false; }
          }
        }
      } else if (r.start === 'step' && r.returns && r.s > 0 && !onIt) {
        // Nobody aboard at the far end: come back for the next rider after a while.
        // (only once you've walked away from it, not just been knocked about on board)
        const far = Math.hypot(h.x - (r.solid.min[0] + r.solid.max[0]) / 2, h.z - (r.solid.min[2] + r.solid.max[2]) / 2) > r.w / 2 + 3;
        if (far) r.idle += dt; else r.idle = 0;
        if (r.idle > (r.returns === true ? 3 : r.returns)) { r.moving = true; r.dir = -1; r.idle = 0; r.loop = 'once-back'; }
      }
      if (r.loop === 'once-back' && r.s <= 0) { r.moving = false; r.loop = false; r.dir = 1; }
      if (onIt) r.idle = 0;
      r.wasOn = onIt;
      let { p, dir } = r.swing ? {} : this.rideAt(r, r.s);
      if (r.swing) {
        // Swinging back and forth on its vines like a pendulum.
        const S = r.swing, w = Math.PI * 2 / (S.period || 3.4), a = w * t + (S.phase || 0);
        const th = S.amp * Math.sin(a), fw = fwd3(S.yaw || 0);
        p = new THREE.Vector3(...S.pivot).addScaledVector(fw, Math.sin(th) * S.len);
        p.y -= Math.cos(th) * S.len;
        dir = fw;
        r.model.rotation.z = th * 0.6;
      }
      // Bobbing on water; sinking a little under a rider (ice floes, lily pads).
      r.sinkNow = damp(r.sinkNow, onIt ? (r.sink || 0) : 0, 5, dt);
      const tide = r.tide ? this.game.world.tideY?.(r.tide) ?? 0 : 0;
      p.y += Math.sin(t * 1.7 + r.path[0].x) * (r.bob || 0) - r.sinkNow + tide;
      const dx = p.x - r.prev.x, dy = p.y - r.prev.y, dz = p.z - r.prev.z;
      // A giant sneaker stomping down at the bottom of each hop.
      if (r.stomp && r.lastDy < -0.01 && dy >= -0.001 && r.moving) {
        const near = this.nearVolume(p.x, p.z, h);
        if (near > 0.01) { this.game.audio.play('stomp', { volume: near }); this.game.rig.shake(0.15 * near); }
        this.game.particles.burst(p.x, p.y - (r.stomp === true ? 3 : r.stomp), p.z, 16, ['#ffffff', '#e6c290'], 5);
      }
      r.lastDy = dy;
      r.prev.copy(p);
      r.solid.min[0] = p.x - r.w / 2; r.solid.max[0] = p.x + r.w / 2;
      r.solid.min[2] = p.z - r.d / 2; r.solid.max[2] = p.z + r.d / 2;
      r.solid.min[1] = p.y - 0.4; r.solid.max[1] = p.y;
      r.solid.delta = [dx, dy, dz];
      // A boat rising on the tide can come up into a rider's feet faster than the ride carries
      // them; lift them back onto the deck so they stay aboard.
      const S = r.solid;
      if (h.vy <= 0.5 && h.y < S.max[1] && h.y > S.max[1] - 0.45 && h.x + h.hw > S.min[0] && h.x - h.hw < S.max[0] && h.z + h.hd > S.min[2] && h.z - h.hd < S.max[2]) {
        h.y = S.max[1]; h.vy = Math.min(h.vy, 0); h.onGround = true; h.ground = S;
      }
      // A roller coaster's lap bar: going over the top of a hill (or down a drop) faster than you'd
      // fall, you stay in your seat (unless you jump out).
      if (r.stick) {
        if (onIt) r.riding = true;
        else if (r.riding) {
          const inside = h.x + h.hw > S.min[0] - 0.3 && h.x - h.hw < S.max[0] + 0.3 && h.z + h.hd > S.min[2] - 0.3 && h.z - h.hd < S.max[2] + 0.3;
          if (h.vy < 4 && inside && h.y > S.max[1] - 1.5 && h.y < S.max[1] + 2.5) {
            h.y = S.max[1]; h.vy = 0; h.onGround = true; h.ground = S; // (the ride carries him from here)
          } else r.riding = false;
        }
      }
      r.model.position.copy(p);
      if (r.vines) {
        const side = fwd3((r.swing.yaw || 0) + Math.PI / 2);
        for (const v of r.vines) {
          const top = new THREE.Vector3(...r.swing.pivot).addScaledVector(side, v.userData.off), bot = p.clone().addScaledVector(side, v.userData.off);
          v.position.copy(top).add(bot).multiplyScalar(0.5);
          v.scale.y = top.distanceTo(bot);
          v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.sub(bot).normalize());
        }
      }
      if (Math.hypot(dir.x, dir.z) > 0.1 && r.face !== false) r.yaw = Math.atan2(-dir.z * r.dir, dir.x * r.dir);
      r.model.rotation.y = damp(r.model.rotation.y, r.yaw, 4, dt);
      if (r.sink) r.model.rotation.z = r.sinkNow * 0.25 * Math.sin(t * 2);
      // (a log tips its nose down going over a drop)
      if (r.pitch) r.model.rotation.z = damp(r.model.rotation.z, r.moving ? clamp(Math.asin(clamp(dir.y, -1, 1)), -0.6, 0.6) : 0, 6, dt);
      // Butterfly wings flap (slowly while it waits for you).
      if (r.model.userData.wings) for (const wp of r.model.userData.wings) wp.rotation.x = wp.userData.side * (0.15 + Math.sin(t * (r.moving ? 7 : 2.5)) * (r.moving ? 0.55 : 0.3));
      // Turtle flippers paddle.
      for (const c of r.model.children) if (c.userData.flip) c.rotation.y = Math.sin(t * 4) * 0.5 * c.userData.flip;
      if (r.moving && r.model_kind === 'minecart' && Math.random() < 0.3) this.game.particles.spawn(p.x, p.y - 0.5, p.z, '#ffe14d', 0.2, 0.2);
    }
  }

  // ---- Pinball bumpers --------------------------------------------------------------------------
  makeBumper(b) {
    const r = b.r || 0.9;
    const g = new THREE.Group();
    const base = inked(mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.9, 20), '#ffffff'));
    base.position.y = 0.45;
    const ring = inked(mesh(new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.22, 20), b.color || '#ff4f9a'));
    ring.position.y = 0.55;
    const cap = inked(mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.8, 0.35, 20), b.color || '#ff4f9a', { emissive: b.color || '#ff4f9a', emissiveIntensity: 0.2 }));
    cap.position.y = 1.05;
    const star = mesh(new THREE.CircleGeometry(r * 0.5, 5), '#ffe14d', { emissive: '#ffe14d', emissiveIntensity: 0.4 });
    star.rotation.x = -Math.PI / 2; star.position.y = 1.235;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: b.color || '#ff4f9a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    glow.scale.setScalar(r * 4); glow.position.y = 0.8;
    g.add(base, ring, cap, star, glow);
    g.position.set(b.x, b.y, b.z);
    this.group.add(g);
    const solid = box(b.x - r * 0.7, b.y, b.z - r * 0.7, b.x + r * 0.7, b.y + 1.2, b.z + r * 0.7, { style: 'bumper' });
    this.level.solids.push(solid);
    return { ...b, r, g, cap, ring, glow, flash: 0, power: b.power || 13 };
  }

  kick(bmp, body, isHero) {
    const dx = body.x - bmp.x, dz = body.z - bmp.z, m = Math.hypot(dx, dz) || 1;
    if (bmp.up && isHero) {
      // Pop-up bumpers (in a side-scroller lane): boing him up and over, keeping his direction.
      body.vy = bmp.power; body.onGround = false; body.bounced = true;
      body.vx = (Math.sign(body.vx) || 1) * Math.max(Math.abs(body.vx), 5);
    } else {
      body.vx = dx / m * bmp.power; body.vz = dz / m * bmp.power;
      if (isHero) { body.vy = Math.max(body.vy, 5); body.onGround = false; body.bounced = true; }
    }
    bmp.flash = 1;
    this.game.audio.play('bumper', { pitch: (Math.random() * 4) | 0 });
    this.game.particles.burst(bmp.x + dx / m * bmp.r, bmp.y + 0.9, bmp.z + dz / m * bmp.r, 8, [bmp.color || '#ff4f9a', '#ffffff', '#ffe14d'], 4);
    this.score(isHero ? 100 : 50, bmp.x, bmp.y + 2, bmp.z);
  }

  score(n, x, y, z) {
    this.points = (this.points || 0) + n;
    if (Math.random() < 0.35) this.game.suits.word(`+${n}`, x, y, z, '#ff4f9a');
  }

  // ---- Flippers: paddles that flick whoever's on them up a ramp -----------------------------------
  makeFlipper(f) {
    const len = f.len || 3.4, w = 1.2;
    const pivot = new THREE.Group();
    pivot.position.set(f.x, f.y, f.z);
    pivot.rotation.y = f.yaw || 0;
    const paddle = inked(mesh(new THREE.BoxGeometry(len, 0.35, w), '#ffffff'));
    paddle.position.set(len / 2, 0.18, 0);
    const stripe = mesh(new THREE.BoxGeometry(len * 0.9, 0.37, 0.25), f.color || '#ff4f9a');
    stripe.position.set(len / 2, 0.18, 0);
    const hub = inked(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 14), f.color || '#ff4f9a'));
    hub.position.y = 0.25;
    const arm = new THREE.Group();
    arm.add(paddle, stripe);
    pivot.add(arm, hub);
    this.group.add(pivot);
    const fw = forwardOf(f.yaw || 0);
    const cx = f.x + fw.x * len / 2, cz = f.z + fw.z * len / 2;
    const hx = Math.abs(fw.x) * len / 2 + Math.abs(fw.z) * w / 2, hz = Math.abs(fw.z) * len / 2 + Math.abs(fw.x) * w / 2;
    const solid = box(cx - hx, f.y, cz - hz, cx + hx, f.y + 0.35, cz + hz, { style: 'flipper' });
    this.level.solids.push(solid);
    return { ...f, len, pivot, arm, solid, flip: 0, cool: 0, timer: f.every || 0 };
  }

  updateFlippers(dt, h) {
    for (const f of this.flippers) {
      f.cool -= dt;
      if (f.every) f.timer -= dt;
      const standing = h.onGround && h.ground === f.solid;
      const fire = f.cool <= 0 && ((f.every && f.timer <= 0) || (!f.every && standing));
      if (fire) {
        f.flip = 1; f.cool = 0.9; f.timer = f.every || 0;
        const vol = this.nearVolume(f.x, f.z, h);
        if (vol > 0.01) this.game.audio.play('flip', { volume: vol });
        if (standing || (Math.abs(h.x - (f.solid.min[0] + f.solid.max[0]) / 2) < 2 && h.y - f.y < 1.5 && overlaps({ min: [h.x - 0.4, h.y - 0.2, h.z - 0.4], max: [h.x + 0.4, h.y + 1, h.z + 0.4] }, f.solid))) {
          const fw = forwardOf(f.launchYaw ?? f.yaw ?? 0);
          h.vx = fw.x * (f.fwd || 11); h.vz = fw.z * (f.fwd || 11); h.vy = f.power || 15; h.onGround = false; h.bounced = true;
          this.game.particles.burst(h.x, h.y + 0.3, h.z, 12, ['#ffffff', f.color || '#ff4f9a'], 5);
          this.game.rig.shake(0.12);
        }
      }
      f.flip = Math.max(0, f.flip - dt * 3.5);
      f.arm.rotation.z = Math.sin(Math.min(1, f.flip) * Math.PI) * 0.6;
    }
  }

  // How loud something going off at (x, z) is for the hero: full up close, fading out by 30 m.
  nearVolume(x, z, h) { return clamp(1 - (Math.hypot(h.x - x, h.z - z) - 8) / 22, 0, 1); }

  // ---- Launch pads: toasters, spoon catapults, geysers, trampolines -------------------------------
  makeLauncher(l) {
    const w = l.w || 1.6, d = l.d || 1.6;
    const g = new THREE.Group();
    const kind = l.model || 'pad';
    let top;
    if (kind === 'toaster') {
      const bodyM = inked(mesh(new THREE.BoxGeometry(w + 0.6, 1.4, d + 0.6), '#d5dbe6'));
      bodyM.position.y = 0.7; g.add(bodyM);
      for (const s of [-1, 1]) { const slot = mesh(new THREE.BoxGeometry(w * 0.9, 0.05, 0.25), INK); slot.position.set(0, 1.405, s * d * 0.25); g.add(slot); }
      const lever = inked(mesh(new THREE.BoxGeometry(0.2, 0.15, 0.4), INK)); lever.position.set(w / 2 + 0.35, 1.0, 0); g.add(lever);
      top = new THREE.Group();
      for (const s of [-1, 1]) { const toast = inked(mesh(new THREE.BoxGeometry(w * 0.8, 1.0, 0.3), '#e3a652')); toast.position.set(0, 0, s * d * 0.25); top.add(toast); }
      top.position.y = 1.0; g.add(top);
    } else if (kind === 'jackbox') {
      // A jack-in-the-box: a painted box with a crank; out pops a clown on a spring.
      const box = inked(mesh(new THREE.BoxGeometry(w + 0.2, 1.1, d + 0.2), '#ff5e5e'));
      box.position.y = 0.55; g.add(box);
      for (const [c, y] of [['#ffe14d', 0.25], ['#4aa8ff', 0.85]]) { const band = mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), c); band.position.y = y; g.add(band); }
      const crank = inked(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), '#ffe14d')); crank.rotation.z = Math.PI / 2; crank.position.set(0, 0.6, d / 2 + 0.35); g.add(crank);
      top = new THREE.Group();
      const spring = mesh(new THREE.CylinderGeometry(0.25, 0.25, 1, 8, 1, true), '#c9d1dd', { side: THREE.DoubleSide }); spring.position.y = -0.5; top.add(spring);
      const head = inked(mesh(new THREE.SphereGeometry(0.45, 14, 10), '#fff4e0')); head.position.y = 0.1; top.add(head);
      const nose = mesh(new THREE.SphereGeometry(0.12, 8, 6), '#ff5e5e'); nose.position.set(0.42, 0.1, 0); top.add(nose);
      const hat = inked(mesh(new THREE.ConeGeometry(0.3, 0.6, 10), '#b76ef0')); hat.position.y = 0.7; top.add(hat);
      top.position.y = 1.1; g.add(top);
    } else if (kind === 'mushroom') {
      // A giant glowing cave mushroom: bounce on its cap.
      const H = l.h || 2, col = l.color || '#b76ef0';
      const stalk = inked(mesh(new THREE.CylinderGeometry(w * 0.16, w * 0.22, H, 10), '#e8f0ff'), 0.03); stalk.position.y = H / 2; g.add(stalk);
      top = new THREE.Group(); top.position.y = H;
      const cap = inked(mesh(new THREE.SphereGeometry(w * 0.55, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), col, { emissive: col, emissiveIntensity: 0.45 }), 0.04);
      cap.scale.y = 0.55; cap.position.y = -0.2; top.add(cap);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, sp = mesh(new THREE.SphereGeometry(w * 0.07, 8, 6), '#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.4 }); sp.position.set(Math.cos(a) * w * 0.3, 0.02 + Math.sin(i) * 0.03, Math.sin(a) * w * 0.3); sp.scale.y = 0.4; top.add(sp); }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5 }));
      glow.scale.setScalar(w * 1.8); glow.position.y = 0.1; top.add(glow);
      g.add(top);
    } else if (kind === 'cuckoo') {
      // A cuckoo clock: a little wooden house with a clock face; the bird pops out and flings you up.
      const house = inked(mesh(new THREE.BoxGeometry(w + 0.4, 2.2, d + 0.4), '#8a5a3a'));
      house.position.y = 1.1; g.add(house);
      const roof = inked(mesh(new THREE.ConeGeometry((w + 0.8) * 0.75, 1, 4), '#b8733a', { flatShading: true }), 0.03);
      roof.rotation.y = Math.PI / 4; roof.position.y = 2.7; g.add(roof);
      const face = mesh(new THREE.CircleGeometry(0.45, 16), '#fff4e0'); face.position.set(0, 1.5, d / 2 + 0.21); g.add(face);
      for (const [len, a] of [[0.3, 0.6], [0.38, -1.4]]) { const hand = mesh(new THREE.BoxGeometry(0.05, len, 0.02), INK); hand.position.set(Math.sin(a) * len / 2, 1.5 + Math.cos(a) * len / 2, d / 2 + 0.23); hand.rotation.z = -a; g.add(hand); }
      top = new THREE.Group();
      const bird = inked(mesh(new THREE.SphereGeometry(0.28, 10, 8), '#ffd23f'), 0.03); top.add(bird);
      const beak = mesh(new THREE.ConeGeometry(0.08, 0.2, 6), '#ff6b5e'); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.05, 0.3); top.add(beak);
      top.position.set(0, 1.9, d / 2 - 0.2); g.add(top);
      const pad = inked(mesh(new THREE.BoxGeometry(w, 0.1, d), '#b8733a'), 0.02); pad.position.y = 2.25; g.add(pad);
    } else if (kind === 'drum') {
      // A big marching-band bass drum lying on its side: bounce on the drumhead.
      const shell = inked(mesh(new THREE.CylinderGeometry(w * 0.55, w * 0.55, 1.2, 20), l.color || '#e8453c'));
      shell.position.y = 0.6; g.add(shell);
      for (const y of [0.08, 1.12]) { const hoop = inked(mesh(new THREE.CylinderGeometry(w * 0.58, w * 0.58, 0.16, 20), '#ffd23f'), 0.02); hoop.position.y = y; g.add(hoop); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rope = mesh(new THREE.BoxGeometry(0.05, 1.0, 0.05), '#ffffff'); rope.position.set(Math.cos(a) * w * 0.555, 0.6, Math.sin(a) * w * 0.555); rope.rotation.z = (i % 2 ? 0.5 : -0.5); rope.rotation.y = -a; g.add(rope); }
      top = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.52, 0.04, 20), toon('#fffaf0'));
      top.position.y = 1.2; g.add(top);
      const star = mesh(new THREE.CircleGeometry(w * 0.22, 5), '#2f7fe0'); star.rotation.x = -Math.PI / 2; star.position.y = 1.23; g.add(star);
    } else if (kind === 'spoon') {
      const handle = inked(mesh(new THREE.BoxGeometry(3, 0.15, 0.35), '#d5dbe6')); handle.position.set(-1.5, 0.1, 0);
      const bowl = inked(mesh(new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#e8eef6')); bowl.scale.y = 0.35; bowl.position.set(0, 0.3, 0);
      top = new THREE.Group(); top.add(handle, bowl);
      const fulcrum = inked(mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.4, 10), '#8a93a6')); fulcrum.position.set(-1.2, -0.1, 0);
      g.add(fulcrum, top);
    } else if (kind === 'geyser') {
      const rim = inked(mesh(new THREE.TorusGeometry(w * 0.45, 0.15, 6, 16), '#b5b0d6')); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; g.add(rim);
      top = new THREE.Group(); g.add(top);
    } else {
      const pad = inked(mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.55, 0.3, 18), l.color || '#ff4f9a')); pad.position.y = 0.15; g.add(pad);
      top = pad;
    }
    g.position.set(l.x, l.y, l.z);
    g.rotation.y = l.yaw || 0;
    this.group.add(g);
    const padTop = kind === 'toaster' ? 1.4 : kind === 'jackbox' ? 1.1 : kind === 'drum' ? 1.2 : kind === 'cuckoo' ? 2.3 : kind === 'mushroom' ? (l.h || 2) + 0.1 : kind === 'spoon' ? 0.35 : 0.3;
    const solid = box(l.x - w / 2, l.y, l.z - d / 2, l.x + w / 2, l.y + padTop, l.z + d / 2, { style: 'launcher' });
    this.level.solids.push(solid);
    return { ...l, w, d, kind, g, top, solid, timer: l.every ? (l.offset || 0) + l.every : 0, pop: 0, armed: 0, padTop };
  }

  updateLaunchers(dt, h) {
    for (const l of this.launchers) {
      const on = h.onGround && h.ground === l.solid;
      let fire = false;
      if (l.every) { l.timer -= dt; if (l.timer <= 0) { l.timer = l.every; fire = true; } }
      else if (l.armed <= 0) {
        // Stepping on it, or dropping onto it from just above, sets it off.
        const above = h.y - (l.y + l.padTop);
        const skim = Math.abs(h.x - l.x) < l.w / 2 + 0.3 && Math.abs(h.z - l.z) < l.d / 2 + 0.3 && above > -0.2 && above < 0.9 && h.vy <= 0;
        if (on || skim) l.armed = l.delay ?? 0.06;
      }
      if (l.armed > 0) { l.armed -= dt; if (l.armed <= 0) fire = true; }
      // Toasters warn: they tick and glow before they pop.
      if (l.kind === 'toaster' && l.every && l.timer < 0.8) l.g.children[0].material.emissive?.set?.('#ff6a1a');
      if (fire) {
        l.pop = 1;
        const onNow = h.onGround && h.ground === l.solid;
        // Anyone standing on it, or just over it (a running hero is only on a pad for a moment).
        const over = Math.abs(h.x - l.x) < l.w / 2 + 0.6 && Math.abs(h.z - l.z) < l.d / 2 + 0.6 && h.y - (l.y + l.padTop) > -0.2 && h.y - (l.y + l.padTop) < (l.kind === 'geyser' ? 2 : 1.2);
        if (onNow || over) {
          const fw = forwardOf(l.launchYaw ?? l.yaw ?? 0);
          h.vy = l.power || 17; h.vx = fw.x * (l.fwd || 0); h.vz = fw.z * (l.fwd || 0);
          if (l.fwd) h.flung = 1.6; // keep flying where it threw you, even without holding a direction
          h.onGround = false; h.bounced = true;
          this.game.rig.shake(0.1);
        }
        const snd = { toaster: 'toast', spoon: 'flip', geyser: 'splash', drum: 'stomp', cuckoo: 'cuckoo', mushroom: 'bounce' }[l.kind] || 'bounce';
        // (ones on a timer are only heard nearby, fading with distance)
        const vol = this.nearVolume(l.x, l.z, h) * 0.8;
        if (vol > 0.01) this.game.audio.play(snd, { volume: vol });
        const cols = l.kind === 'geyser' ? ['#ffffff', '#bfefff'] : l.kind === 'toaster' ? ['#e3a652', '#ffffff'] : ['#ffffff', l.color || '#ff4f9a'];
        this.game.particles.burst(l.x, l.y + l.padTop + 0.3, l.z, 14, cols, 5);
      }
      l.pop = Math.max(0, l.pop - dt * 2.5);
      if (l.kind === 'toaster') l.top.position.y = 1.0 + Math.sin(Math.min(1, l.pop) * Math.PI) * 1.8;
      else if (l.kind === 'jackbox') { const k = Math.sin(Math.min(1, l.pop) * Math.PI); l.top.position.y = 1.1 + k * 2.2; l.top.children[0].scale.y = 0.2 + k * 1.3; }
      else if (l.kind === 'spoon') l.top.rotation.z = Math.sin(Math.min(1, l.pop) * Math.PI) * 0.9;
      else if (l.kind === 'drum') l.top.position.y = 1.2 - Math.sin(Math.min(1, l.pop) * Math.PI) * 0.12;
      else if (l.kind === 'mushroom') { const k = Math.sin(Math.min(1, l.pop) * Math.PI); l.top.scale.set(1 + k * 0.25, 1 - k * 0.35, 1 + k * 0.25); }
      else if (l.kind === 'cuckoo') l.top.position.z = l.d / 2 - 0.2 + Math.sin(Math.min(1, l.pop) * Math.PI) * 0.9;
      else if (l.kind === 'geyser') {
        if (l.pop > 0) for (let i = 0; i < 3; i++) this.game.particles.spawn(l.x + (Math.random() - 0.5) * l.w * 0.6, l.y + 0.3 + Math.random() * 4 * l.pop, l.z + (Math.random() - 0.5) * l.w * 0.6, Math.random() < 0.5 ? '#ffffff' : '#bfefff', 0.6, 0.5, 0, 6, 0);
        else if (l.every && l.timer < 0.9 && Math.random() < 0.4) this.game.particles.spawn(l.x, l.y + 0.2, l.z, '#ffffff', 0.4, 0.4, 0, 2, 0);
      } else l.top.scale.y = 1 - Math.sin(Math.min(1, l.pop) * Math.PI) * 0.3;
    }
  }

  // ---- Sunbeam mirrors: turn the mirrors to bounce the beam onto the target ------------------------
  makeMirrors(m) {
    const mirrors = m.mirrors.map((mi) => {
      const g = new THREE.Group();
      const base = inked(mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.8, 12), '#d9b36a'));
      base.position.y = 0.4;
      const frame = new THREE.Group();
      const glass = inked(mesh(new THREE.BoxGeometry(1.5, 1.3, 0.12), '#bfefff', { emissive: '#bfefff', emissiveIntensity: 0.3 }));
      const rim = inked(mesh(new THREE.BoxGeometry(1.65, 1.45, 0.08), '#ffc72c'));
      rim.position.z = -0.06;
      frame.add(rim, glass);
      frame.position.y = 1.55;
      g.add(base, frame);
      g.position.set(mi.x, mi.y, mi.z);
      this.group.add(g);
      const solid = box(mi.x - 0.6, mi.y, mi.z - 0.6, mi.x + 0.6, mi.y + 2.2, mi.z + 0.6, { style: 'mirror' });
      this.level.solids.push(solid);
      return { ...mi, g, frame, state: mi.state || 0, turn: 0, solid, touch: 0 };
    });
    const beams = m.beams.map((b) => {
      const src = new THREE.Group();
      const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#fff2a0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      sun.scale.setScalar(3);
      src.add(sun);
      src.position.set(...b.from);
      const tgt = new THREE.Group();
      const disc = inked(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 6), '#ffc72c', { emissive: '#ff8a1c', emissiveIntensity: 0.1 }));
      disc.rotation.x = Math.PI / 2;
      const eye = mesh(new THREE.CircleGeometry(0.35, 12), '#4aa8ff'); eye.position.z = 0.11;
      tgt.add(disc, eye);
      tgt.position.set(...b.target);
      this.group.add(src, tgt);
      return { ...b, src, tgt, disc, segs: [], lit: false };
    });
    return { mirrors, beams, color: m.color, beamName: m.beamName };
  }

  // Beam directions: 0 = +x, 1 = +z, 2 = -x, 3 = -z. Mirror state 0 ('/' seen from above) swaps
  // +x <-> +z and -x <-> -z; state 1 ('\') swaps +x <-> -z and -x <-> +z.
  traceBeam(b) {
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let [x, y, z] = b.from, dir = b.dir;
    const pts = [[x, y, z]];
    let hitTarget = false;
    const used = new Set();
    for (let bounce = 0; bounce < 10; bounce++) {
      const [dx, dz] = D[dir];
      let best = 60, hit = null;
      for (const m of this.mirror.mirrors) {
        if (used.has(m) && bounce > 0 && m === [...used].pop()) continue;
        const t = (m.x - x) * dx + (m.z - z) * dz;
        const off = Math.abs((m.x - x) * dz - (m.z - z) * dx);
        if (t > 0.3 && off < 0.6 && t < best) { best = t; hit = m; }
      }
      const tt = (b.target[0] - x) * dx + (b.target[2] - z) * dz;
      const toff = Math.abs((b.target[0] - x) * dz - (b.target[2] - z) * dx);
      if (tt > 0.3 && toff < 0.9 && tt < best) { pts.push([b.target[0], y, b.target[2]]); hitTarget = true; break; }
      // Stop at walls.
      const solids = this.level.solids.filter((s) => s.style !== 'mirror' && !s.disabled && !s.oneWay && s.style !== 'ride');
      for (let s = 0.5; s < best; s += 0.4) {
        const px = x + dx * s, pz = z + dz * s;
        if (solids.some((q) => px > q.min[0] && px < q.max[0] && pz > q.min[2] && pz < q.max[2] && y > q.min[1] && y < q.max[1])) { best = s; hit = null; break; }
      }
      x += dx * best; z += dz * best;
      pts.push([x, y, z]);
      if (!hit) break;
      used.add(hit);
      const a = hit.state % 2 === 0 ? [1, 0, 3, 2] : [3, 2, 1, 0];
      dir = a[dir];
    }
    return { pts, hitTarget };
  }

  updateMirrors(dt, h) {
    const M = this.mirror;
    if (!M) return;
    // Bump a mirror (walk into it) to turn it a quarter.
    for (const m of M.mirrors) {
      m.touch -= dt;
      const near = Math.hypot(h.x - m.x, h.z - m.z) < 1.25 && Math.abs(h.y - m.y) < 1.5;
      if (near && m.touch <= 0) this.turnMirror(m);
      if (near) m.touch = Math.max(m.touch, 0.6);
      m.turn = damp(m.turn, (m.state % 2) * Math.PI / 2 + Math.PI / 4, 8, dt);
      m.frame.rotation.y = -m.turn;
    }
    for (const b of M.beams) {
      const { pts, hitTarget } = this.traceBeam(b);
      for (const s of b.segs) this.group.remove(s);
      b.segs = [];
      for (let i = 1; i < pts.length; i++) {
        const a = new THREE.Vector3(...pts[i - 1]), c = new THREE.Vector3(...pts[i]), len = a.distanceTo(c);
        if (len < 0.01) continue;
        // Golden, not additive, so it still shows up against pale sand.
        const beam = new THREE.Mesh(this.beamGeo ||= (() => { const g = new THREE.CylinderGeometry(0.17, 0.17, 1, 8, 1, true); g.translate(0, 0.5, 0); return g; })(),
          this.beamMat ||= new THREE.MeshBasicMaterial({ color: this.mirror.color || '#ffb400', transparent: true, opacity: 0.9, depthWrite: false }));
        beam.position.copy(a);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize());
        beam.scale.set(1 + Math.sin(this.t * 20) * 0.15, len, 1 + Math.sin(this.t * 20) * 0.15);
        this.group.add(beam);
        b.segs.push(beam);
      }
      if (Math.random() < 0.5) { const e = pts[pts.length - 1]; this.game.particles.spawn(e[0], e[1], e[2], '#fff2a0', 0.5, 0.3); }
      if (hitTarget && !b.lit) {
        b.lit = true;
        b.disc.material = b.disc.material.clone(); b.disc.material.emissiveIntensity = 0.9;
        this.game.audio.play('gate');
        this.game.particles.burst(...b.target, 30, ['#fff2a0', '#ffc72c', '#ffffff'], 6);
        this.game.events.toast?.(`The ${this.mirror.beamName || 'sunbeam'} opened the door!`);
        if (b.gate) this.game.mech.openGate(b.gate);
      }
      b.tgt.rotation.z += dt * (b.lit ? 3 : 0.3);
    }
  }

  turnMirror(m) {
    m.state = (m.state + 1) % 2;
    m.touch = 0.6;
    this.game.audio.play('tap', { pitch: 5 });
    this.game.particles.burst(m.x, m.y + 1.6, m.z, 6, ['#bfefff', '#ffffff'], 3);
  }

  // Shots turn mirrors too.
  shotHits(s) {
    if (this.blooms.length && this.bloomHit(s)) return true;
    if (!this.mirror) return false;
    for (const m of this.mirror.mirrors) {
      if (Math.hypot(s.x - m.x, s.z - m.z) < 1 && s.y > m.y && s.y < m.y + 2.4 && m.touch <= 0) { this.turnMirror(m); return true; }
    }
    return false;
  }

  // ---- Giant pinballs rolling round the table -------------------------------------------------------
  makePinballs(p) {
    const balls = [];
    const [x0, z0, x1, z1] = p.arena;
    for (let i = 0; i < (p.count || 3); i++) {
      const r = p.r || 0.9;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshToonMaterial({ color: p.color || '#dfe6ee', emissive: p.emissive || '#6a7390', emissiveIntensity: 0.25 }));
      withOutline(m, 0.03); m.castShadow = true;
      const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      shine.position.set(r * 0.4, r * 0.5, r * 0.3); m.add(shine);
      const a = Math.random() * Math.PI * 2;
      const b = { m, r, x: x0 + (x1 - x0) * (0.25 + 0.5 * Math.random()), z: z0 + (z1 - z0) * (0.25 + 0.5 * Math.random()), vx: Math.cos(a) * (p.speed || 7), vz: Math.sin(a) * (p.speed || 7), hitT: 0 };
      m.position.set(b.x, p.y + r, b.z);
      this.group.add(m);
      balls.push(b);
    }
    return { ...p, balls, done: false };
  }

  updatePinballs(dt, h) {
    for (const P of this.pinballs) {
      if (P.done) continue;
      if (P.until && this.game.mech.gates.find((g) => g.id === P.until)?.open) {
        P.done = true;
        for (const b of P.balls) { this.game.particles.burst(b.x, P.y + b.r, b.z, 20, RAINBOW, 6); this.group.remove(b.m); }
        this.game.audio.play('win');
        this.game.events.toast?.(P.doneText || 'JACKPOT! The pinballs drained away!');
        continue;
      }
      const [x0, z0, x1, z1] = P.arena;
      for (const b of P.balls) {
        const sp = P.speed || 7;
        b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.x < x0 + b.r) { b.x = x0 + b.r; b.vx = Math.abs(b.vx); }
        if (b.x > x1 - b.r) { b.x = x1 - b.r; b.vx = -Math.abs(b.vx); }
        if (b.z < z0 + b.r) { b.z = z0 + b.r; b.vz = Math.abs(b.vz); }
        if (b.z > z1 - b.r) { b.z = z1 - b.r; b.vz = -Math.abs(b.vz); }
        for (const bm of this.bumpers) {
          const dx = b.x - bm.x, dz = b.z - bm.z, d = Math.hypot(dx, dz);
          if (d < b.r + bm.r) { b.x = bm.x + dx / d * (b.r + bm.r); b.z = bm.z + dz / d * (b.r + bm.r); b.vx = dx / d * sp * 1.4; b.vz = dz / d * sp * 1.4; bm.flash = 1; this.game.audio.play('bumper', { volume: 0.4, pitch: 7 }); }
        }
        // Solid blocks on the table bounce them too.
        for (const s of this.level.solids) {
          if (s.disabled || s.style === 'bumper' || s.style === 'ride' || s.max[1] < P.y + 0.3 || s.min[1] > P.y + b.r * 2) continue;
          if (b.x + b.r > s.min[0] && b.x - b.r < s.max[0] && b.z + b.r > s.min[2] && b.z - b.r < s.max[2]) {
            const pen = [b.x + b.r - s.min[0], s.max[0] - (b.x - b.r), b.z + b.r - s.min[2], s.max[2] - (b.z - b.r)];
            const k = pen.indexOf(Math.min(...pen));
            if (k === 0) { b.x -= pen[0]; b.vx = -Math.abs(b.vx); } else if (k === 1) { b.x += pen[1]; b.vx = Math.abs(b.vx); } else if (k === 2) { b.z -= pen[2]; b.vz = -Math.abs(b.vz); } else { b.z += pen[3]; b.vz = Math.abs(b.vz); }
          }
        }
        const v = Math.hypot(b.vx, b.vz);
        const want = damp(v, sp, 0.6, dt);
        b.vx *= want / v; b.vz *= want / v;
        b.m.position.set(b.x, P.y + b.r, b.z);
        b.m.rotation.z -= b.vx * dt / b.r; b.m.rotation.x += b.vz * dt / b.r;
        b.hitT -= dt;
        // Rolling into the hero knocks him flying (and stings).
        if (b.hitT <= 0 && Math.hypot(h.x - b.x, h.z - b.z) < b.r + 0.4 && h.y < P.y + b.r * 2) {
          b.hitT = 0.8;
          const dx = h.x - b.x, dz = h.z - b.z, d = Math.hypot(dx, dz) || 1;
          this.game.hurt(1, { x: dx / d, z: dz / d });
          this.game.audio.play('bumper', { pitch: -5 });
        }
        // They squash scribbles too.
        for (const e of this.game.enemies.list) if (e.alive && Math.hypot(e.x - b.x, e.z - b.z) < b.r + e.hw) { if (this.game.enemies.hit(e, 3, { x: b.vx / v, z: b.vz / v })) this.game.dropSparkles(e); }
      }
    }
  }

  // ---- The avalanche: a rolling wall of snow that chases the hero down the mountain ----------------
  makeChaser(c) {
    const g = new THREE.Group();
    if (c.model && c.model !== 'boulder' && hasModel(c.model)) {
      // A giant one of something (the Eraser Moon's eraser, scrubbing along after you).
      const big = makeMergedModel(c.model);
      big.scale.setScalar(c.scale || 4);
      g.add(big);
      g.visible = false;
      this.group.add(g);
      return { ...c, g, big, reach: c.reach ?? 1.6, x: c.from, on: false, done: false, fy: c.y || 0 };
    }
    if (c.model === 'boulder') {
      // A giant carved stone ball rolling after you (the temple's trap!).
      const r = c.r || 2.4;
      const ball = inked(mesh(new THREE.IcosahedronGeometry(r, 2), '#a9a28a', { flatShading: true }), 0.06);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, b = Math.acos(1 - 2 * ((i + 0.5) / 9));
        const n = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
        const chip = mesh(new THREE.CircleGeometry(r * (0.16 + (i % 3) * 0.05), 7), i % 3 ? '#8f8872' : '#5fae4f', { side: THREE.DoubleSide });
        chip.position.copy(n).multiplyScalar(r * 1.005);
        chip.lookAt(n.clone().multiplyScalar(r * 2));
        ball.add(chip);
      }
      ball.position.y = r;
      g.add(ball);
      g.visible = false;
      this.group.add(g);
      return { ...c, g, ball, r, reach: c.reach ?? r * 0.8, x: c.from, on: false, done: false, fy: c.y || 0 };
    }
    // (colors: a lava flow instead of snow)
    const cols = c.colors || ['#ffffff', '#dff2ff'];
    const mats = cols.map((col) => toon(col, c.colors ? { emissive: col, emissiveIntensity: 0.5 } : undefined));
    const w = (c.z1 - c.z0);
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + Math.random() * 1.1, 1), mats[i % mats.length]);
      withOutline(s, 0.04);
      s.position.set(-Math.random() * 3, Math.random() * 3.5, c.z0 + Math.random() * w);
      s.userData.spin = (Math.random() - 0.5) * 4;
      g.add(s);
    }
    g.visible = false;
    this.group.add(g);
    return { ...c, g, x: c.from, on: false, done: false };
  }

  updateChasers(dt, h) {
    for (const c of this.chasers) {
      if (c.done) continue;
      if (!c.on) { if (h.x > c.trigger) { c.on = true; c.x = c.from; c.g.visible = true; this.game.audio.play('roar', { pitch: -8 }); this.game.events.toast?.(c.shout || 'AVALANCHE! RUN!'); } else continue; }
      // It speeds up to keep close if the hero pulls far ahead, so it always feels close.
      const gap = h.x - c.x;
      // Back at a checkpoint behind where it started: it waits to come down again. Back at one it
      // has already rolled past: it comes down again from behind.
      if (h.x < c.trigger - 2) { c.on = false; c.g.visible = false; continue; }
      if (gap < -3) { c.x = Math.min(c.from, h.x - 14); continue; }
      const sp = (c.speed || 7.5) * (gap > (c.keep || 14) ? 1.4 : gap < 5 ? 0.85 : 1);
      c.x += sp * dt;
      const fy = floorHeight(c.x + 1, (c.z0 + c.z1) / 2, c.ball ? (c.y || 0) + 2 : c.big ? c.fy + 4 : 200, this.level.solids);
      if (c.big) {
        // (it keeps its height over gaps where the road's been rubbed out)
        if (Number.isFinite(fy) && fy > c.fy - 3) c.fy = damp(c.fy, fy, 6, dt);
        c.g.position.set(c.x, c.fy + Math.abs(Math.sin(this.t * 9)) * 0.25, (c.z0 + c.z1) / 2);
        c.big.rotation.z = Math.sin(this.t * 9) * 0.12; // scrub scrub
      } else if (c.ball) {
        c.fy = damp(c.fy, Number.isFinite(fy) ? fy : c.y, 10, dt);
        c.g.position.set(c.x, c.fy, (c.z0 + c.z1) / 2);
        c.ball.rotation.z -= sp * dt / c.r;
      } else {
        c.g.position.set(c.x, Number.isFinite(fy) ? fy : c.y, 0);
        for (const s of c.g.children) { s.rotation.z -= s.userData.spin * dt; s.rotation.x += dt; }
      }
      if (Math.random() < (c.ball ? 0.4 : 0.8)) this.game.particles.spawn(c.x + (c.ball ? -c.r * 0.3 : Math.random()), c.g.position.y + (c.ball ? 0.2 : Math.random() * 4), c.z0 + Math.random() * (c.z1 - c.z0), c.colors ? c.colors[Math.floor(Math.random() * c.colors.length)] : '#ffffff', 0.8, 0.8, 3, 2, 0);
      if (gap < 10) this.game.rig.shake(0.05 * (1 - gap / 10));
      if (gap < (c.reach || 0.8) && gap > -3 && h.hurt <= 0) { this.game.hurt(1, { x: 1, z: 0 }); h.vx = 12; h.vy = 9; h.onGround = false; }
      if (c.x > c.to) { c.done = true; c.g.visible = false; if (c.ball) { this.game.particles.burst(c.x, c.fy + c.r, c.g.position.z, 30, c.colors || ['#a9a28a', '#ffffff'], 7); this.game.rig.shake(0.3); this.game.audio.play('stomp'); } this.game.events.toast?.(c.phew || 'Phew! You outran the avalanche!'); this.game.audio.play('checkpoint'); }
      this.game.audio.duck?.(0.85, 0.1);
      if ((this.rumbleT = (this.rumbleT || 0) - dt) <= 0) { this.rumbleT = 0.5; this.game.audio.play('stomp', { volume: 0.25 * clamp(1 - gap / 25, 0.1, 1) }); }
    }
  }

  // ---- Critters: animals that make the place feel alive --------------------------------------------
  makeCritter(c) {
    const model = hasModel(c.model) ? makeMergedModel(c.model) : null;
    const g = new THREE.Group();
    if (model) g.add(model);
    else g.add(inked(mesh(new THREE.SphereGeometry(0.4, 10, 8), '#ffffff')));
    // A windmill gets its blades, turning in the breeze.
    let blades = null;
    if (c.model === 'windmill' && hasModel('windmill_blades')) {
      blades = makeMergedModel('windmill_blades');
      blades.position.set(0.4, 6.2, 0);
      g.add(blades);
    }
    g.scale.setScalar(c.scale || 1);
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = c.yaw || 0;
    this.group.add(g);
    // A path to follow: its points and lengths.
    let route = null;
    if (c.anim === 'path' && c.path?.length > 1) {
      const pts = c.path.map((p) => new THREE.Vector3(...p));
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
      route = { pts, lens, total: lens[lens.length - 1] };
    }
    return { ...c, g, blades, route, phase: Math.random() * 6, home: new THREE.Vector3(c.x, c.y, c.z) };
  }

  updateCritters(dt) {
    const t = this.t;
    for (const c of this.critters) {
      const g = c.g, ph = t * (c.speed || 1) + c.phase;
      if (c.blades) c.blades.rotation.x += dt * 2.2 * (c.speed || 1);
      switch (c.anim) {
        case 'waddle': g.rotation.z = Math.sin(ph * 6) * 0.15; g.position.y = c.y + Math.abs(Math.sin(ph * 6)) * 0.08; break;
        case 'hop': g.position.y = c.y + Math.abs(Math.sin(ph * 3)) * 0.6; break;
        case 'bob': g.position.y = c.y + Math.sin(ph * 1.5) * 0.3; g.rotation.z = Math.sin(ph) * 0.08; break;
        case 'graze': g.rotation.x = Math.max(0, Math.sin(ph * 0.7)) * 0.35; break;
        case 'swim': case 'fly': case 'circle': {
          const R = c.radius || 6;
          const a = ph * (c.anim === 'swim' ? 0.35 : 0.5);
          g.position.set(c.home.x + Math.cos(a) * R, c.home.y + Math.sin(ph * 1.3) * (c.anim === 'fly' ? 0.8 : 0.4), c.home.z + Math.sin(a) * R * (c.flat ?? 1));
          g.rotation.y = -a - Math.PI / 2 * Math.sign(c.speed || 1);
          if (c.anim === 'fly') g.rotation.z = Math.sin(ph * 8) * 0.12;
          break;
        }
        case 'breach': { // whales rising out of the water now and then
          const k = (ph * 0.3) % (Math.PI * 2);
          g.position.y = c.y + Math.max(-2, Math.sin(k) * 3) ;
          g.rotation.z = Math.cos(k) * 0.6;
          if (Math.sin(k) > 0.95 && Math.random() < 0.3) this.game.particles.spawn(g.position.x, c.y + 0.5, g.position.z, '#ffffff', 1, 0.6, 0, 4, 0);
          break;
        }
        case 'spin': g.rotation.y += dt * (c.speed || 1); break;
        case 'path': {
          if (!c.route) break;
          const { pts, lens, total } = c.route;
          const d = (t * (c.speed || 3) + c.phase * 3) % total;
          let i = 1;
          while (i < lens.length - 1 && lens[i] < d) i++;
          const k = (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
          g.position.lerpVectors(pts[i - 1], pts[i], k);
          g.rotation.y = Math.atan2(-(pts[i].z - pts[i - 1].z), pts[i].x - pts[i - 1].x);
          if (c.belly) { g.rotation.z = -1.35; g.position.y += 0.3; } else g.rotation.z = Math.sin(ph * 6) * 0.15;
          break;
        }
        default: break;
      }
    }
  }

  // ---- Per step -------------------------------------------------------------------------------
  // Before the hero moves: rides, flippers and pads.
  beforeHero(dt, h) {
    this.t += dt;
    this.updateRides(dt, h);
    this.updateFlippers(dt, h);
    this.updateLaunchers(dt, h);
    for (const b of this.bridges) this.updateBridge(b, dt, h);
  }

  // After the hero moves: bumpers, mirrors, pinballs, the avalanche.
  afterHero(dt, h) {
    for (const b of this.bumpers) {
      b.flash = Math.max(0, b.flash - dt * 4);
      b.glow.material.opacity = b.flash;
      b.cap.scale.setScalar(1 + b.flash * 0.15);
      if (Math.hypot(h.x - b.x, h.z - b.z) < b.r + 0.55 && h.y < b.y + 1.3 && h.y + h.h > b.y && b.flash < 0.6) this.kick(b, h, true);
      for (const e of this.game.enemies.list) if (e.alive && Math.hypot(e.x - b.x, e.z - b.z) < b.r + e.hw + 0.1 && b.flash < 0.5) { this.kick(b, e, false); if (this.game.enemies.hit(e, 1, null)) this.game.dropSparkles(e); }
    }
    this.updateMirrors(dt, h);
    this.updatePinballs(dt, h);
    this.updateChasers(dt, h);
    this.updateCritters(dt);
    if (this.falls.length) this.updateFalls(dt, h);
    if (this.roads.length) this.updateRoads(dt, h);
    if (this.portals.length) this.updatePortals(dt, h);
    if (this.hoops.length) this.updateHoops(dt, h);
    if (this.blooms.length) this.updateBlooms(dt);
    if (this.pops.length) this.updatePops(dt, h);
    if (this.popups.length) this.updatePopups(dt, h);
    for (const w of this.wheels) w.spin.rotation.z = this.t * w.omega;
    for (const c of this.carousels) c.top.rotation.y = this.t * c.omega;
    if (this.drips.length) this.updateDrips(dt, h);
    if (this.chimes) this.updateChimes(dt, h);
    if (this.constellations.length) this.updateConstellations(dt, h);
    for (const o of this.orreries) this.updateOrrery(o);
    if (this.photos.length) this.updatePhotos(dt, h);
    for (const L of this.lightStrings) L.bulbs.forEach((b, i) => { const on = Math.sin(this.t * 3 + i * 1.7 + L.phase) > -0.3; b.material.color.set(on ? b.userData.c : '#3a3a48'); });
    for (const sp of this.spinners) {
      sp.g.rotation[sp.axis === 'z' ? 'z' : 'y'] += dt * (sp.speed || 4);
      if (Math.random() < 0.25 && Math.hypot(h.x - sp.x, h.z - sp.z) < 40) this.game.particles.spawn(sp.x + (Math.random() - 0.5) * sp.r * 2, sp.y + Math.random() * sp.h, sp.z + (Math.random() - 0.5) * sp.r * 2, Math.random() < 0.6 ? '#ffffff' : '#bfe6ff', 0.35, 0.9, (Math.random() - 0.5), -1, (Math.random() - 0.5));
    }
    if (this.aurora.length) this.updateAurora();
    for (const f of this.fireworks) {
      f.timer -= dt;
      if (f.timer > 0) continue;
      f.timer = (f.every || 1.5) * (0.6 + Math.random() * 0.8);
      const s = f.spread || 8, x = f.x + (Math.random() - 0.5) * s, y = f.y + Math.random() * 4, z = f.z + (Math.random() - 0.5) * s;
      const set = [['#ff5e5e', '#ffe14d'], ['#62d66b', '#ffffff'], ['#4aa8ff', '#b76ef0'], ['#ff8fc8', '#ffe14d']][Math.floor(Math.random() * 4)];
      this.game.particles.burst(x, y, z, 36, [...set, '#ffffff'], 9);
      if (Math.hypot(h.x - x, h.z - z) < 50) this.game.audio.play('pop', { volume: 0.35, pitch: -4 + Math.random() * 8 });
    }
    for (const d of this.decals) {
      if (!d.blink) continue;
      const on = Math.sin(this.t * (d.blink === true ? 4 : d.blink) + d.phase) > -0.2;
      d.m.material.opacity = on ? 1 : 0.35;
    }
    for (const s of this.signs) s.bulbs.forEach((b, i) => b.material.color.set((i + Math.floor(this.t * 8)) % 3 === 0 ? '#ffffff' : (i % 2 ? '#ffe14d' : '#ff4f9a')));
  }
}
