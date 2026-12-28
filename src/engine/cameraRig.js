// One camera, many views. Each view computes where the camera wants to be; switching views
// swoops the camera from its old spot to the new one along a raised arc.
import { THREE } from './gfx.js';
import { forwardOf, rightOf, damp, easeInOut, clamp, wrapAngle } from '../core/math.js';
import { cameraYaw } from '../core/views.js';
import { rayCast } from '../core/physics.js';

const UP = new THREE.Vector3(0, 1, 0);
const TRANSITION = 1.15;

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.view = 'side';
    this.zoneYaw = 0;
    this.orbit = 0;
    this.t = 1;
    this.from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 45 };
    this.focus = new THREE.Vector3();
    this.lateral = 0;
    this.shakeAmt = 0;
    this.m = new THREE.Matrix4();
    this.targetPos = new THREE.Vector3();
    this.targetQuat = new THREE.Quaternion();
    this.look = new THREE.Vector3();
    this.smoothedPos = new THREE.Vector3();
    this.firstPerson = 0; // 0..1 how "inside the head" we are (hides the hero model)
    this.initialized = false;
  }

  get transitioning() { return this.t < 1; }
  get yaw() { return cameraYaw(this.view, this.zoneYaw, this.heading || 0, this.orbit); }

  // Jump straight to the hero next frame (after a teleport), without gliding across.
  snap() { this.initialized = false; }

  setView(view, zoneYaw, instant = false) {
    if (view === this.view && zoneYaw === this.zoneYaw && this.initialized) return;
    this.from.pos.copy(this.camera.position);
    this.from.quat.copy(this.camera.quaternion);
    this.from.fov = this.camera.fov;
    this.view = view;
    this.zoneYaw = zoneYaw;
    this.orbit = 0;
    this.t = instant || !this.initialized ? 1 : 0;
  }

  shake(amount) { this.shakeAmt = Math.max(this.shakeAmt, amount); }
  // A quick dramatic zoom in that eases back out (super moves).
  zoomPunch(amount = 1) { this.punch = Math.max(this.punch || 0, amount); }

  // hero: { x, y, z, heading, facing (+1/-1 along course in side view), vy, onGround }
  computeTarget(dt, hero, solids, snap) {
    const v = this.view;
    const zy = this.zoneYaw;
    const f = forwardOf(zy), r = rightOf(zy);
    const cy = cameraYaw(v, zy, hero.heading, this.orbit);
    const cf = forwardOf(cy);
    const fx = this.focus;
    const rate = snap ? 1000 : 1;
    // Tall phone screens see less side-to-side, so pull the camera back (and further during boss fights).
    const tall = clamp(1.5 / (this.camera.aspect || 1.5), 1, 2.1) * (this.zoomOut = damp(this.zoomOut || 1, this.wantZoom || 1, 1.5, dt));
    let fov = 45;
    let pos, look;
    this.camUp = null;

    if (v === 'planet' && hero.planetUp) {
      // Tiny planets: up above and behind him, with "up" turning as he runs round the planet
      // (smoothed, so a launch star's flight swings the view round gently).
      this.pUp = snap || !this.pUp ? hero.planetUp.clone() : this.pUp.lerp(hero.planetUp, 1 - Math.exp(-5 * dt)).normalize();
      const hd = hero.planetHead.clone().addScaledVector(this.pUp, -hero.planetHead.dot(this.pUp)).normalize();
      const k = Math.sqrt(tall);
      const hp = new THREE.Vector3(hero.x, hero.y, hero.z);
      pos = hp.clone().addScaledVector(this.pUp, 6.5 * k).addScaledVector(hd, -9.5 * k);
      look = hp.clone().addScaledVector(this.pUp, 1).addScaledVector(hd, 2.5);
      this.camUp = this.pUp;
      fov = 52;
    } else if (v === 'side') {
      const ahead = hero.facing * 1.6;
      const tx = hero.x + f.x * ahead, tz = hero.z + f.z * ahead;
      // Follow height gently; only chase fast when the hero leaves a comfortable window.
      const wantY = hero.y + 1.5;
      const gap = wantY - fx.y;
      const yRate = Math.abs(gap) > 2.2 ? 9 : hero.onGround ? 4 : 1.5;
      fx.set(damp(fx.x, tx, 5 * rate, dt), damp(fx.y, wantY, yRate * rate, dt), damp(fx.z, tz, 5 * rate, dt));
      const dist = 15.5 * tall;
      pos = new THREE.Vector3(fx.x - cf.x * dist, fx.y + 2.4 + (tall - 1) * 2, fx.z - cf.z * dist);
      look = new THREE.Vector3(fx.x, fx.y + 0.4, fx.z);
      fov = 40;
    } else if (v === 'first') {
      fx.set(hero.x, hero.y + 1.45 + (hero.bob || 0), hero.z);
      pos = fx.clone();
      look = new THREE.Vector3(fx.x + cf.x * 10, fx.y - 1.8, fx.z + cf.z * 10);
      fov = tall > 1.2 ? 88 : 72; // tall phone screens need a wider view to see around
    } else if (v === 'top') {
      fx.set(damp(fx.x, hero.x, 6 * rate, dt), damp(fx.y, hero.y, 3 * rate, dt), damp(fx.z, hero.z, 6 * rate, dt));
      pos = new THREE.Vector3(fx.x - cf.x * 4.5, fx.y + 13 * Math.sqrt(tall), fx.z - cf.z * 4.5);
      look = new THREE.Vector3(fx.x + cf.x * 1.5, fx.y, fx.z + cf.z * 1.5);
      fov = 42;
    } else if (v === 'iso') {
      fx.set(damp(fx.x, hero.x, 5 * rate, dt), damp(fx.y, hero.y + 0.8, 3 * rate, dt), damp(fx.z, hero.z, 5 * rate, dt));
      const k = Math.sqrt(tall);
      pos = new THREE.Vector3(fx.x - cf.x * 11.5 * k, fx.y + 10 * k, fx.z - cf.z * 11.5 * k);
      look = fx.clone();
      fov = 34;
      // A boss that asks for it (`watch`) gets a shot of his own: hero and boss always both in the
      // picture, the hero in front. It swings round gently as the hero runs round the boss.
      this.watchK = snap ? (this.watch ? 1 : 0) : damp(this.watchK || 0, this.watch ? 1 : 0, this.watch ? 2.2 : 1.4, dt);
      if (!this.watch) { if (this.watchK > 0.01) this.orbit = damp(this.orbit, 0, 1.4, dt); this.watched = this.watchK > 0.01 ? this.watched : null; }
      const w = this.watch || this.watched;
      if (w && this.watchK > 0.001) {
        const dx = w.x - hero.x, dz = w.z - hero.z, apart = Math.hypot(dx, dz), narrow = this.camera.aspect < 1;
        const off = wrapAngle(Math.atan2(-dz, dx) - cy), slack = narrow ? 0.2 : 0.5;
        if (this.watch && apart > 3.2 && Math.abs(off) > slack) this.orbit = wrapAngle(this.orbit + (off - Math.sign(off) * slack) * (snap ? 1 : 1 - Math.exp(-2.4 * dt)));
        this.watched = { ...w };
        const cr = rightOf(cy), wide = Math.abs(dx * cr.x + dz * cr.z) + (w.wide || 0), deep = Math.abs(dx * cf.x + dz * cf.z) + (w.wide || 0);
        const half = Math.tan((narrow ? 50 : 38) * Math.PI / 360);
        // How much of the screen's height is free (his health bar and the touch controls take some),
        // and how far below the middle that part is.
        const [free, low] = !w.touch ? [0.75, 0] : narrow ? [0.52, -0.02] : [0.68, 0.11];
        const need = clamp(Math.max((deep * 0.5 + w.h) / 2 / half / free, (wide / 2 + 3.4) / half / this.camera.aspect), 13, 38);
        this.watchD = snap || !this.watchD ? need : damp(this.watchD, need, 2.5, dt);
        const mid = new THREE.Vector3(hero.x + dx * 0.5, w.y + w.h * 0.3 + hero.y * 0.2, hero.z + dz * 0.5);
        mid.y += low * 2 * half * this.watchD;
        this.watchMid = snap || !this.watchMid ? mid : this.watchMid.lerp(mid, 1 - Math.exp(-5 * dt));
        const e = easeInOut(clamp(this.watchK * 1.02, 0, 1)), D = this.watchD;
        pos.lerp(new THREE.Vector3(this.watchMid.x - cf.x * D * 0.88, this.watchMid.y + D * 0.475, this.watchMid.z - cf.z * D * 0.88), e);
        look.lerp(this.watchMid, e);
        fov += ((narrow ? 50 : 38) - fov) * e;
      } else this.watchMid = null;
    } else {
      // chase, shoulder, rail: behind the hero looking down the course.
      const back = (v === 'rail' ? 7.5 : v === 'chase' ? 6.4 : 5.2) * Math.sqrt(tall);
      const height = v === 'rail' ? 2.2 : v === 'chase' ? 3.1 : 2.5;
      const side = v === 'shoulder' ? 0.9 : v === 'chase' ? 0.35 : 0;
      // Lateral offset of the hero from the course line, followed loosely so steering reads.
      const lat = (hero.x * r.x + hero.z * r.z);
      this.lateral = snap ? lat : damp(this.lateral, lat, v === 'rail' ? 3 : 6, dt);
      const along = hero.x * f.x + hero.z * f.z;
      const wantY = hero.y + (v === 'rail' ? 0.6 : 1.2);
      fx.set(hero.x, snap ? wantY : damp(fx.y, wantY, v === 'rail' ? 4 : hero.onGround ? 5 : 2.5, dt), hero.z);
      const baseX = f.x * along + r.x * this.lateral, baseZ = f.z * along + r.z * this.lateral;
      if (v === 'shoulder') {
        const cr = rightOf(cy);
        pos = new THREE.Vector3(hero.x - cf.x * back + cr.x * side, fx.y + height - 1.2, hero.z - cf.z * back + cr.z * side);
        look = new THREE.Vector3(hero.x + cf.x * 4 + cr.x * side * 0.6, fx.y + 0.2, hero.z + cf.z * 4 + cr.z * side * 0.6);
      } else {
        pos = new THREE.Vector3(baseX - f.x * back + r.x * side, fx.y + height - 1.2, baseZ - f.z * back + r.z * side);
        look = new THREE.Vector3(baseX + f.x * 6, fx.y, baseZ + f.z * 6);
      }
      fov = v === 'rail' ? 64 : 58;
      // Keep the camera out of walls, bridges and steps: look from the hero's head to the camera.
      // If something's in the way, first try rising over it (a bridge, a low ceiling ahead of a
      // step), and only then come in closer.
      const head = new THREE.Vector3(hero.x, fx.y + 0.3, hero.z);
      const clear = (p) => {
        const d = p.clone().sub(head), len = d.length();
        d.normalize();
        return { hit: rayCast(head.x, head.y, head.z, d.x, d.y, d.z, len + 0.3, solids), len, d };
      };
      let need = 0;
      if (clear(pos).hit < clear(pos).len + 0.3) {
        need = 4.2;
        for (const lift of [1.4, 2.8]) {
          const up = pos.clone(); up.y += lift;
          const c = clear(up);
          if (c.hit >= c.len + 0.3) { need = lift; break; }
        }
      }
      // (eased, so the camera glides up and back down rather than popping)
      this.camLift = snap ? need : damp(this.camLift || 0, need, need > (this.camLift || 0) ? 9 : 3, dt);
      pos.y += this.camLift;
      const c = clear(pos);
      if (c.hit < c.len + 0.3) pos.copy(head).addScaledVector(c.d, Math.max(0.9, c.hit - 0.35));
    }
    return { pos, look, fov };
  }

  update(dt, hero, solids) {
    this.heading = hero.heading;
    const snap = !this.initialized;
    const { pos, look, fov } = this.computeTarget(dt, hero, solids, snap);
    this.m.lookAt(pos, look, this.camUp || UP);
    this.targetQuat.setFromRotationMatrix(this.m);
    this.targetPos.copy(pos);

    const cam = this.camera;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / TRANSITION);
      const e = easeInOut(this.t);
      cam.position.lerpVectors(this.from.pos, this.targetPos, e);
      cam.position.y += Math.sin(Math.PI * e) * 2.8; // the swoop
      cam.quaternion.slerpQuaternions(this.from.quat, this.targetQuat, e);
      cam.fov = this.from.fov + (fov - this.from.fov) * e;
    } else {
      cam.position.copy(this.targetPos);
      cam.quaternion.copy(this.targetQuat);
      cam.fov = fov;
    }
    this.initialized = true;

    // How far inside the hero's head the camera is (hide the body near the end of the swoop).
    const fpTarget = this.view === 'first' ? (this.t > 0.7 ? 1 : 0) : 0;
    this.firstPerson = fpTarget;

    if (this.shakeAmt > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shakeAmt;
      cam.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt = damp(this.shakeAmt, 0, 10, dt);
    }
    if (this.punch > 0) { cam.fov *= 1 - Math.sin(Math.min(1, this.punch) * Math.PI * 0.5) * 0.2; this.punch = Math.max(0, this.punch - dt * 1.2); }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}

export { clamp };
