// Movement gear from the classic game, now in 3D. The Gear button (or J / Shift / gamepad B)
// either works while held (jet pack, balloons, wings...) using fuel, or on a tap (trampoline,
// pogo, springs, bunny hops, dash, web swing). Fuel refills while standing on the ground.
import { GEAR, byId } from './catalog.js';
import { forwardOf, clamp, damp } from '../core/math.js';
import { THREE, INK } from '../engine/gfx.js';

export const FUEL_MAX = 100;

export class GearController {
  constructor(game) {
    this.game = game;
    this.def = GEAR[0];
    this.reset();
  }

  reset() {
    this.fuel = FUEL_MAX;
    this.active = false;     // hold gear currently working
    this.flap = 0;           // 0..1 wing / prop intensity for the visuals
    this.launchT = 0;        // trampoline / spring crouch before launch
    this.launchV = 0;
    this.airHops = 0;
    this.dashT = 0;
    this.swing = null;       // web swing: { x, y, z anchor, L rope, v velocity, t, shot 0..1 }
    this.webFade = 0;
    this.diving = false;
    this.batV = { x: 0, z: 0 };
    this.batT = 0;
    this.invisible = false;
  }

  set(id) { this.def = byId(GEAR, id, 'trampoline'); this.reset(); }

  // Multipliers the hero controller reads before moving.
  speedMul() {
    const id = this.def.id;
    if (id === 'shoes' && this.invisible) return 1.35;
    if (id === 'skates' && this.active) return 1.8;
    if (id === 'dragonfly' && this.active) return 1.45;
    if (id === 'dash') return 1.08;
    return 1;
  }

  gravityMul(h) {
    const id = this.def.id;
    if (id === 'moonboots') return 0.62;
    if (id === 'fairy' && this.active && !h.onGround) return 0;
    return 1;
  }

  spend(n) {
    if (this.fuel < n) return false;
    this.fuel -= n;
    return true;
  }

  // Called every physics step after gravity/jump, before the hero moves.
  step(dt, h, input, view) {
    const g = this.game, id = this.def.id;
    const fly = view.control === 'fly';
    const held = input.held.gear && !fly && h.stun <= 0;
    const tapped = input.consume('gear') && !fly;
    const f = forwardOf(h.yaw);
    const wasFlying = this.active && id === 'flight';
    this.active = false;

    if (this.def.use === 'hold' && held && this.fuel > 0) {
      const burn = (rate) => { this.fuel = Math.max(0, this.fuel - rate * dt); this.active = true; };
      // Upward push on top of cancelling gravity, up to a top speed.
      const G = g.gravity || 32;
      const lift = (accel, cap) => { if (h.vy < cap) h.vy = Math.min(cap, h.vy + (G + accel) * dt); this.leave(h); };
      switch (id) {
        case 'jetpack':
          lift(18, 9); burn(this.def.rate);
          g.particles.spawn(h.x - f.x * 0.45, h.y + 0.5, h.z - f.z * 0.45, Math.random() < 0.5 ? '#ffa53a' : '#ffe14d', 0.5, 0.35, 0, -4, 0);
          if (Math.random() < 0.05) g.audio.play('step', { volume: 0.6, pitch: -12 });
          break;
        case 'shoes': this.invisible = true; burn(this.def.rate); break;
        case 'balloon': lift(8, 4.5); burn(this.def.rate); break;
        case 'wings':
          if (!h.onGround) { h.vy = Math.max(h.vy, -2.2); h.vx += f.x * 6 * dt; h.vz += f.z * 6 * dt; burn(this.def.rate); }
          break;
        case 'skates': burn(this.def.rate); if (Math.random() < 0.4) g.particles.spawn(h.x - f.x * 0.4, h.y + 0.15, h.z - f.z * 0.4, '#ffa53a', 0.4, 0.3); break;
        case 'copter': lift(12, 5.2); h.vx += f.x * 2 * dt; h.vz += f.z * 2 * dt; burn(this.def.rate); break;
        case 'soap': h.vy = damp(h.vy, 2.6, 4, dt); this.leave(h); burn(this.def.rate); break;
        case 'flight': this.superFly(dt, h, input, view, f, G); burn(this.def.rate); break;
        case 'hover': h.vy = damp(h.vy, h.onGround ? 7 : -0.8, 8, dt); burn(this.def.rate);
          if (Math.random() < 0.4) g.particles.spawn(h.x, h.y - 0.05, h.z, '#7fe3f5', 0.5, 0.3); break;
        case 'butterfly': if (!h.onGround) { lift(30, 6.2); burn(this.def.rate); } break;
        case 'angel': lift(6, 4); burn(this.def.rate); break;
        case 'batwings': this.batHold(dt, h, f); burn(this.def.rate); break;
        case 'fairy': if (!h.onGround) { h.vy = damp(h.vy, 0, 10, dt); burn(this.def.rate); } break;
        case 'dragonfly': h.vy = Math.max(h.vy, 1.2); burn(this.def.rate); break;
        default: break;
      }
    }
    if (wasFlying && !this.active) this.flyOn = false;
    if (id === 'flight' && !this.active) this.flyOn = false;
    // Bat wings: letting go after a dive swoops back up, carrying the dive's speed; with the
    // button up, spread wings glide him down gently.
    if (id === 'batwings' && !(held && this.fuel > 0)) {
      if (this.diving) {
        this.diving = false;
        if (!h.onGround) {
          const sp = Math.hypot(this.batV.x, this.batV.z);
          h.vy = Math.max(h.vy, 9 + sp * 0.35);
          h.vx = this.batV.x; h.vz = this.batV.z;
          this.flapBoost = 1;
          g.audio.play('whoosh', { volume: 0.6, pitch: 3 });
          g.particles.burst(h.x, h.y + 1, h.z, 12, ['#b76ef0', '#2a2f36', '#ffffff'], 4);
        }
      }
      this.batT = 0;
      if (!h.onGround && h.vy < -3.5) h.vy = damp(h.vy, -3.5, 6, dt);
    }
    if (id === 'shoes' && !(held && this.fuel > 0)) this.invisible = false;

    if (this.def.use === 'tap' && tapped) {
      const cost = this.def.cost;
      switch (id) {
        case 'trampoline':
          if (h.onGround && this.launchT <= 0 && this.spend(cost)) { this.launchT = 0.16; this.launchV = 19; g.audio.play('bounce', { volume: 0.6 }); }
          break;
        case 'springs':
          if (h.onGround && this.launchT <= 0 && this.spend(cost)) { this.launchT = 0.12; this.launchV = 21; g.audio.play('bounce', { volume: 0.6 }); }
          break;
        case 'pogo':
          if (h.vy >= -3 && this.spend(cost)) { h.vy = h.onGround ? 15 : 13; this.leave(h); g.audio.play('bounce'); }
          break;
        case 'moonboots':
          if (this.spend(cost)) { h.vy = Math.max(h.vy, 10); this.leave(h); g.audio.play('jump', { pitch: 5 }); }
          break;
        case 'bunny':
          if ((h.onGround || this.airHops > 0) && this.spend(cost)) {
            if (h.onGround) this.airHops = 2; else this.airHops--;
            h.vy = h.onGround ? 14.5 : 12.5; this.leave(h);
            g.audio.play('jump', { pitch: 7 });
            g.particles.burst(h.x, h.y + 0.1, h.z, 10, ['#ff9ee6', '#ffffff'], 3);
          }
          break;
        case 'dash':
          if (this.dashT <= 0 && this.spend(cost)) { this.dashT = 0.28; g.audio.play('whoosh', { volume: 0.7 }); }
          break;
        case 'beavertail':
          // Boing off the tail; once more in the air for a flappy hop. Landing goes THWAP!
          if (h.onGround && this.launchT <= 0 && this.spend(cost)) {
            this.launchT = 0.1; this.launchV = 20.5; this.tailJump = true; this.airFlaps = 1;
            g.audio.play('tailslap', { volume: 0.8 });
            this.flapBoost = 1;
          } else if (!h.onGround && this.airFlaps > 0 && this.spend(Math.round(cost * 0.6))) {
            this.airFlaps--; this.tailJump = true;
            h.vy = Math.max(h.vy, 11.5); this.leave(h);
            this.flapBoost = 1;
            g.audio.play('tailflap', { volume: 0.8 });
            g.particles.burst(h.x - f.x * 0.4, h.y + 0.5, h.z - f.z * 0.4, 12, ['#9a6234', '#f6dfb4', '#ffffff'], 4);
          }
          break;
        case 'web':
          // Tap to shoot a web and swing; tap again to let go.
          if (this.swing) { if (this.swing.t > 0.15) this.releaseWeb(h); }
          else if (this.spend(cost)) this.shootWeb(h, f);
          break;
        default: break;
      }
    }
    // Crouch-then-launch for the trampoline pack and spring shoes.
    if (this.launchT > 0) {
      this.launchT -= dt;
      if (this.launchT <= 0) {
        h.vy = this.launchV; this.leave(h);
        g.audio.play('jump');
        g.particles.burst(h.x, h.y + 0.1, h.z, 14, ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff'], 4);
      }
    }
    if (id === 'beavertail') {
      if (!h.onGround) this.tailAir = true;
      else if (this.tailAir) { this.tailAir = false; if (this.tailJump) { this.tailJump = false; this.thwap(h); } }
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      h.vx = f.x * 16; h.vz = f.z * 16;
      if (!h.onGround) h.vy = Math.max(h.vy, 0);
      g.particles.spawn(h.x, h.y + 0.9, h.z, ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'][Math.floor(Math.random() * 6)], 0.7, 0.5);
    }
    if (this.swing) this.swingStep(dt, h);

    // Refill on the ground.
    if (h.onGround && !this.active) this.fuel = Math.min(FUEL_MAX, this.fuel + 32 * dt);
    this.flapBoost = Math.max(0, (this.flapBoost || 0) - dt * 2.5);
    // Bat wings tuck in for a dive and beat hard on take-off and swoops.
    const flapTo = id === 'batwings' ? (this.diving ? 0.05 : Math.max(this.flapBoost, h.onGround ? 0 : 0.35)) : this.active ? 1 : 0;
    this.flap = damp(this.flap, Math.max(flapTo, this.flapBoost), 10, dt);
    h.invisible = this.invisible;
  }

  // ---- Super Flight: take off and really fly --------------------------------------------------
  // Hold Gear: blast off, then fly fast toward where you're pushing (straight ahead if nothing),
  // holding altitude. Hold Jump (or push up in the side scroller) to climb; C / Ctrl, the
  // gamepad's right stick pulled down, or pushing down in the side scroller dives.
  superFly(dt, h, input, view, f, G) {
    const g = this.game;
    if (!this.flyOn) {
      this.flyOn = true;
      this.flyT = 0;
      this.flyV = { x: h.vx, z: h.vz }; // flight keeps its own speed (normal air steering would slow it)
      if (h.onGround) { h.vy = 10; g.audio.play('whoosh', { volume: 0.8 }); g.particles.burst(h.x, h.y + 0.1, h.z, 16, ['#ffffff', '#dfe6ee', '#ff3b3b'], 5); g.rig.shake(0.1); }
    }
    this.flyT += dt;
    this.leave(h);
    // Where to: the stick direction, or on ahead.
    const t = h.moveTarget || { x: 0, z: 0 }, tm = Math.hypot(t.x, t.z);
    const dx = tm > 0.5 ? t.x / tm : f.x, dz = tm > 0.5 ? t.z / tm : f.z;
    const SPEED = 13;
    this.flyV.x = damp(this.flyV.x, dx * SPEED, 4, dt);
    this.flyV.z = damp(this.flyV.z, dz * SPEED, 4, dt);
    h.vx = this.flyV.x; h.vz = this.flyV.z;
    // Up and down: gravity is switched off while flying.
    const lane = view.control === 'lane', sy = input.stick?.y || 0;
    const climb = input.held.jump || (lane && sy > 0.4), dive = input.held.down || (lane && sy < -0.4);
    const vyTarget = climb ? 8 : dive ? -8 : this.flyT < 0.45 ? 6 : 0.4;
    h.vy += G * dt;
    h.vy = damp(h.vy, vyTarget, 6, dt);
    // A rush of wind past him.
    if (Math.random() < 0.5) g.particles.spawn(h.x - dx * 0.6 + (Math.random() - 0.5) * 0.6, h.y + 0.6 + Math.random() * 0.9, h.z - dz * 0.6 + (Math.random() - 0.5) * 0.6, '#ffffff', 0.35, 0.3, -dx * 6, 0, -dz * 6);
  }

  // ---- Bat wings: launch, dive, swoop ------------------------------------------------------------
  // Holding Gear: from the ground a big wing-flap launch; in the air (once past the top of the
  // jump) a head-first dive that builds speed forward and down.
  batHold(dt, h, f) {
    const g = this.game;
    this.batT = (this.batT || 0) + dt;
    if (h.onGround && this.diving) { this.diving = false; this.batT = 0; } // landed mid-dive
    if (h.onGround && !this.diving) {
      h.vy = 12; this.leave(h);
      this.flapBoost = 1;
      g.audio.play('jump', { pitch: -3 });
      g.particles.burst(h.x, h.y + 0.2, h.z, 12, ['#b76ef0', '#ffffff'], 4);
      return;
    }
    if (!this.diving && (h.vy > 0 && this.batT < 0.5)) return; // still rising from the launch
    if (!this.diving) { this.diving = true; this.batV = { x: h.vx, z: h.vz }; g.audio.play('whoosh', { volume: 0.35, pitch: -4 }); }
    const t = h.moveTarget || { x: 0, z: 0 }, tm = Math.hypot(t.x, t.z);
    const dx = tm > 0.5 ? t.x / tm : f.x, dz = tm > 0.5 ? t.z / tm : f.z;
    this.batV.x = damp(this.batV.x, dx * 15, 3, dt);
    this.batV.z = damp(this.batV.z, dz * 15, 3, dt);
    h.vx = this.batV.x; h.vz = this.batV.z;
    h.vy = Math.max(h.vy - 18 * dt, -12);
    this.leave(h);
    if (Math.random() < 0.4) g.particles.spawn(h.x - dx * 0.5, h.y + 0.8, h.z - dz * 0.5, '#d9c7ff', 0.3, 0.3, -dx * 5, 2, -dz * 5);
  }

  // ---- Web swing (like a certain friendly neighbourhood hero) ----------------------------------
  // The web flies forward and up from the wrist cuff and sticks to the first platform, ledge or
  // wall it meets (or up into the sky when there's nothing), then he swings on it like a pendulum.
  shootWeb(h, f) {
    const g = this.game, solids = g.level.solids;
    const hand = { x: h.x + f.x * 0.3, y: h.y + 1.5, z: h.z + f.z * 0.3 };
    // Fan out from low to steep; stick to whatever's hit closest to a nice swinging angle.
    let anchor = null, best = Infinity;
    for (let el = 0.45; el <= 1.35; el += 0.1) {
      const c = Math.cos(el), sn = Math.sin(el), dx = f.x * c, dz = f.z * c;
      for (let t = 2.5; t <= 14; t += 0.25) {
        const x = hand.x + dx * t, y = hand.y + sn * t, z = hand.z + dz * t;
        if (solids.some((b) => !b.disabled && x > b.min[0] && x < b.max[0] && y > b.min[1] && y < b.max[1] && z > b.min[2] && z < b.max[2])) {
          const score = Math.abs(el - 0.9);
          if (score < best) { best = score; anchor = { x: x - dx * 0.1, y: y - sn * 0.1, z: z - dz * 0.1 }; }
          break;
        }
      }
    }
    const stuck = !!anchor;
    anchor ||= { x: hand.x + f.x * 6, y: hand.y + 7, z: hand.z + f.z * 6 };
    const L = Math.hypot(anchor.x - h.x, anchor.y - (h.y + 1.2), anchor.z - h.z);
    this.swing = { ...anchor, L: L * 0.92, t: 0, shot: 0, f, stuck, v: { x: h.vx + f.x * 4, y: Math.max(h.vy, 3), z: h.vz + f.z * 4 } };
    this.webFade = 0;
    g.audio.play('whoosh', { volume: 0.5, pitch: 6 });
  }

  swingStep(dt, h) {
    const s = this.swing, g = this.game;
    s.t += dt;
    s.shot = Math.min(1, s.shot + dt / 0.1);
    if (s.shot < 1) { h.vy = Math.max(h.vy, 0); return; } // the web is still flying out
    if (!s.hit) { s.hit = true; g.audio.play('tap', { volume: 0.7, pitch: -5 }); g.particles.burst(s.x, s.y, s.z, 10, ['#ffffff', '#dfe6ee'], 3); }
    // Pendulum: gravity, a forward pump, the rope reeling in a little, and the rope never
    // stretching (any speed outward along the web is taken away).
    const grav = g.gravity * (g.fieldGravity || 1);
    const v = s.v;
    v.y -= grav * dt;
    v.x += s.f.x * 9 * dt; v.z += s.f.z * 9 * dt;
    s.L = Math.max(1.8, s.L - 2.5 * dt);
    const px = h.x + v.x * dt, py = h.y + 1.2 + v.y * dt, pz = h.z + v.z * dt;
    const dx = s.x - px, dy = s.y - py, dz = s.z - pz, d = Math.hypot(dx, dy, dz) || 1;
    if (d > s.L) {
      const ux = dx / d, uy = dy / d, uz = dz / d;
      const vr = v.x * ux + v.y * uy + v.z * uz;
      if (vr < 0) { v.x -= vr * ux; v.y -= vr * uy; v.z -= vr * uz; }
      const pull = (d - s.L) / dt * 0.5;
      v.x += ux * pull; v.y += uy * pull; v.z += uz * pull;
    }
    const sp = Math.hypot(v.x, v.y, v.z);
    if (sp > 18) { v.x *= 18 / sp; v.y *= 18 / sp; v.z *= 18 / sp; }
    h.vx = v.x; h.vy = v.y; h.vz = v.z;
    this.leave(h);
    // Let go after a full swing, on landing, or once he's swung up past the anchor.
    const past = (h.x - s.x) * s.f.x + (h.z - s.z) * s.f.z > 0.5 && v.y < 2;
    if (s.t > 1.15 || (h.onGround && s.t > 0.3) || past) this.releaseWeb(h);
  }

  releaseWeb(h) {
    if (!this.swing) return;
    h.vy = Math.max(h.vy, 4); // a little hop off the end of the swing
    this.leave(h);
    this.webFade = 1;
    this.lastWeb = this.swing;
    this.swing = null;
  }

  // The web line from his wrist to the anchor, and a splat where it sticks. hand: world position
  // of the web shooter this frame.
  drawWeb(hand, dt) {
    const g = this.game;
    if (!this.webMesh) {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
      geo.translate(0, 0.5, 0);
      const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
      const ink = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK, transparent: true, side: THREE.BackSide }));
      ink.scale.set(1.55, 1, 1.55);
      line.add(ink);
      const splat = new THREE.Sprite(new THREE.SpriteMaterial({ map: webTexture(), transparent: true, depthWrite: false }));
      splat.scale.setScalar(1.1);
      this.webMesh = { line, ink, splat };
      g.scene.add(line, splat);
    }
    const { line, ink, splat } = this.webMesh;
    const s = this.swing || (this.webFade > 0 ? this.lastWeb : null);
    if (!this.swing) this.webFade = Math.max(0, this.webFade - dt * 5);
    const show = !!s && this.def.id === 'web';
    line.visible = splat.visible = show;
    if (!show) return;
    const k = this.swing ? s.shot : 1;
    const tip = new THREE.Vector3(hand.x + (s.x - hand.x) * k, hand.y + (s.y - hand.y) * k, hand.z + (s.z - hand.z) * k);
    const dir = tip.clone().sub(hand), len = dir.length() || 0.01;
    line.position.copy(hand);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    // Thinner in first person, where the web is right by the camera.
    const w = (g.rig.firstPerson > 0.5 ? 0.008 : 0.03) * (this.swing ? 1 : this.webFade);
    line.scale.set(w, len, w);
    line.material.opacity = ink.material.opacity = this.swing ? 1 : this.webFade;
    splat.position.copy(tip);
    splat.visible = k >= 1;
    splat.material.opacity = this.swing ? 1 : this.webFade;
  }

  // Landing from a tail bounce: a THWAP! that knocks the scribbles nearby silly.
  thwap(h) {
    const g = this.game, R = 3.4;
    g.audio.play('tailslap', { volume: 1, pitch: -3 });
    g.rig.shake(0.25);
    g.particles.burst(h.x, h.y + 0.15, h.z, 22, ['#9a6234', '#f6dfb4', '#ffffff', '#ffd23f'], 6);
    g.suits?.ring?.(h.x, h.y + 0.08, h.z, R, '#ffd23f', 0.35);
    let n = 0;
    for (const e of g.enemies.list) {
      if (!e.alive || Math.hypot(e.x - h.x, e.z - h.z) > R || Math.abs(e.y - h.y) > 2.5) continue;
      e.stun = Math.max(e.stun || 0, 1.6);
      if (e.def?.kind !== 'flyer') e.vy = 7;
      const d = Math.hypot(e.x - h.x, e.z - h.z) || 1;
      if (g.enemies.hit(e, 1, { x: (e.x - h.x) / d * 1.5, z: (e.z - h.z) / d * 1.5 })) g.dropSparkles(e);
      n++;
    }
    if (n && g.suits?.word) { const s = g.suits.wordT; g.suits.wordT = 0; g.suits.word('THWAP!', h.x, h.y + 2.4, h.z, '#9a6234'); g.suits.wordT = s; }
  }

  leave(h) { h.onGround = false; h.ground = null; h.coyote = 0; h.jumpBuffer = 0; h.bounced = true; }

  // What the Gear button should show: fuel (0..1) and whether a tap would work now.
  hud() { return { id: this.def.id, fuel: clamp(this.fuel / FUEL_MAX, 0, 1), icon: this.def.icon, name: this.def.name, active: this.active }; }
}

// A little white cobweb for where the web sticks.
let webTex = null;
function webTexture() {
  if (webTex) return webTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  x.lineCap = 'round';
  for (const [w, col] of [[7, '#2a2f36'], [3.5, '#ffffff']]) {
    x.strokeStyle = col; x.lineWidth = w;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); x.stroke(); }
    for (const r of [16, 32, 48]) {
      x.beginPath();
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2, px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) x.quadraticCurveTo(Math.cos(a - Math.PI / 8) * r * 0.8, Math.sin(a - Math.PI / 8) * r * 0.8, px, py); else x.moveTo(px, py); }
      x.stroke();
    }
  }
  webTex = new THREE.CanvasTexture(c);
  webTex.colorSpace = THREE.SRGBColorSpace;
  return webTex;
}
