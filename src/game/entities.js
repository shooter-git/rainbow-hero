// Enemies, the hero's shots, and particle bursts.
import { THREE, toon, sparkleTexture, blobTexture, INK } from '../engine/gfx.js';
import { moveBody, floorHeight, overlaps, bodyBox } from '../core/physics.js';
import { damp } from '../core/math.js';
import { outlineGeometry } from './props.js';
import { makeMergedModel } from '../engine/models.js';

const outline = (() => {
  let m = null;
  return () => {
    if (m) return m;
    m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.04;'); };
    return m;
  };
})();

function inked(mesh) { mesh.add(new THREE.Mesh(outlineGeometry(mesh.geometry), outline())); mesh.castShadow = true; return mesh; }

function eyes(group, y, z, spread, size = 0.12) {
  const pupils = [];
  for (const s of [-1, 1]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), toon('#ffffff'));
    white.position.set(z, y, s * spread);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 10, 8), toon(INK));
    pupil.position.set(size * 0.6, 0, 0);
    white.add(pupil);
    group.add(white);
    pupils.push(pupil);
  }
  return pupils;
}

// ---- Enemy models (built facing +x) --------------------------------------------------------
const MODELS = {
  blob(color = '#b76ef0') {
    const g = new THREE.Group();
    const body = inked(new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), toon(color)));
    body.scale.set(1, 0.8, 1);
    body.position.y = 0.44;
    g.add(body);
    eyes(g, 0.62, 0.38, 0.18);
    return { group: g, body };
  },
  bee() {
    const g = new THREE.Group();
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#2a2f36' : '#ffc928'; x.fillRect(i * 16, 0, 16, 64); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const body = inked(new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 12), toon('#ffffff', { map: tex })));
    body.scale.set(1.25, 1, 1);
    body.rotation.z = Math.PI / 2;
    g.add(body);
    eyes(g, 0.12, 0.45, 0.17, 0.11);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshToonMaterial({ color: '#d9f3ff', transparent: true, opacity: 0.75 }));
      w.scale.set(0.6, 0.15, 1);
      w.position.set(-0.05, 0.4, s * 0.35);
      g.add(w);
      wings.push(w);
    }
    const sting = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 8), toon(INK));
    sting.rotation.z = Math.PI / 2; sting.position.x = -0.62;
    g.add(sting);
    return { group: g, body, wings };
  },
};

import { ENEMY_DEFS } from './enemies-data.js';

export { ENEMY_DEFS };
const DEFS = ENEMY_DEFS;
const KEEP_PARTS = ['wingL', 'wingR', 'clawGroupL', 'clawGroupR', 'armL', 'armR', 'legL', 'legR', 'head', 'barrel', 'bomb', 'seg0', 'seg1', 'seg2', 'seg3', 'seg4'];
export const enemyModels = (spawns) => [...new Set(spawns.map(([t, , , , o]) => (o?.model || ENEMY_DEFS[t]?.model)).filter(Boolean))];

function buildEnemy(type, def) {
  const obj = makeMergedModel(def.model, { tint: def.color, keep: KEEP_PARTS });
  if (obj) {
    const group = new THREE.Group();
    const inner = new THREE.Group();
    if (def.yOffset) obj.position.y = def.yOffset;
    if (def.rolls) { inner.position.y = 0.62; obj.position.y = -0.62; } // spin around the gear's middle
    inner.add(obj);
    group.add(inner);
    const find = (n) => obj.getObjectByName(n);
    const head = find('head');
    return {
      group, inner, head, headX: head?.position.x || 0, barrel: find('barrel'),
      wings: [find('wingL'), find('wingR')].filter(Boolean), body: find('body'),
      claws: [find('clawGroupL'), find('clawGroupR')].filter(Boolean),
      legs: [find('legL'), find('legR')].filter(Boolean), arms: [find('armL'), find('armR')].filter(Boolean),
      segs: [0, 1, 2, 3, 4].map((i) => find(`seg${i}`)).filter(Boolean),
    };
  }
  const m = MODELS[type === 'bee' || def.kind === 'flyer' ? 'bee' : 'blob'](def.color);
  const inner = new THREE.Group();
  inner.add(m.group);
  const group = new THREE.Group();
  group.add(inner);
  return { group, inner, wings: m.wings || [], body: m.body, claws: [], legs: [], arms: [], segs: [] };
}

export class Enemies {
  constructor(scene, audio, particles) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.list = [];
    this.shadowMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
  }

  clear() {
    for (const e of this.list) { this.scene.remove(e.group); this.scene.remove(e.shadow); if (e.stars) this.scene.remove(e.stars); if (e.ice) this.scene.remove(e.ice); }
    this.list = [];
  }

  // spawn: [type, x, y, z, opts]
  spawn([type, x, y, z, opts = {}], level) {
    const def = { ...DEFS[type], ...opts };
    const model = buildEnemy(type, def);
    const group = model.group;
    if (def.scale) group.scale.setScalar(def.scale);
    group.position.set(x, y, z);
    this.scene.add(group);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2 * (def.scale || 1), 1.2 * (def.scale || 1)), this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(shadow);
    const zone = level.zoneAt(x, y + 1, z);
    const e = {
      type, def, model, group, shadow, x, y, z, hw: def.hw, h: def.h, hd: def.hd,
      vx: 0, vy: 0, vz: 0, hp: def.hp, alive: true, dying: 0,
      home: { x, y, z }, t: Math.random() * 10, dir: opts.dir ?? (Math.random() < 0.5 ? 0 : Math.PI),
      lane: !zone || zone.view === 'side', hurtFlash: 0, squash: 1,
    };
    this.list.push(e);
    return e;
  }

  update(dt, level, hero) {
    // Far-away enemies aren't drawn (they'd be lost in the fog anyway) and don't think.
    const cam = this.game?.camera?.position;
    const drawDist = (level.theme?.fogFar || 180) * 0.6;
    for (const e of this.list) {
      if (cam && e.alive) {
        const d = Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z);
        const show = d < drawDist;
        e.group.visible = show;
        e.shadow.visible = show && e.shadow.visible;
        if (e.stars) e.stars.visible = show && e.stars.visible;
        if (!show && d > drawDist * 1.3 && !e.fromBoss) continue;
      }
      if (!e.alive) {
        if (e.stars) e.stars.visible = false;
        if (e.ice) e.ice.visible = false;
        if (e.fling) { this.flingAway(e, dt); continue; }
        e.dying += dt;
        const k = Math.max(0, 1 - e.dying * 4);
        e.group.scale.set((e.def.scale || 1) * (1 + (1 - k) * 0.6), (e.def.scale || 1) * k, (e.def.scale || 1) * (1 + (1 - k) * 0.6));
        e.shadow.visible = false;
        if (k <= 0) e.group.visible = false;
        continue;
      }
      e.t += dt;
      // Stunned or frozen: stand still (walkers still fall), with stars or an ice block.
      if (e.stun > 0) {
        e.stun -= dt;
        this.stunVisual(e, dt);
        if (e.def.kind === 'walker') {
          e.vy -= 30 * dt;
          const r = moveBody(e, 0, e.vy * dt, 0, level.solids);
          if (r.ground) e.vy = 0;
        }
        e.group.position.set(e.x, e.y, e.z);
        this.tumbling(e, dt);
        this.squashing(e, dt);
        if (e.y < level.killY) e.alive = false;
        continue;
      }
      this.stunVisual(e, dt);
      const slowK = e.slow > 0 ? 0.4 : 1;
      if (e.slow > 0) e.slow -= dt;
      const dxh = hero.x - e.x, dzh = hero.z - e.z, dyh = hero.y - e.y;
      const near = !hero.invisible && Math.hypot(dxh, dzh) < 9 && Math.abs(dyh) < 5;
      if (e.def.shoots && near) this.shoot(e, hero, dt);
      const ai = e.def.ai;
      if (e.def.kind === 'flyer') {
        let tx, ty, tz;
        const bob = Math.sin(e.t * (e.def.floaty ? 1.6 : 3)) * (e.def.floaty ? 0.6 : 0.3);
        if (ai === 'patrol') {
          // Paper planes glide back and forth along a line.
          tx = e.home.x + Math.sin(e.t * 0.5) * (e.def.range || 5); tz = e.home.z; ty = e.home.y + Math.sin(e.t * 1.3) * 0.8;
        } else if (ai === 'swoop' && near && (e.swoopT = (e.swoopT || 0) + dt) % 3.2 > 2.2) {
          // Bats hang back, then dive at the hero.
          tx = hero.x; tz = hero.z; ty = hero.y + 0.8;
        } else if (ai === 'erratic') {
          tx = e.home.x + Math.sin(e.t * 1.7) * 3 + Math.sin(e.t * 4.1) * 0.8; tz = e.home.z + Math.cos(e.t * 1.3) * (e.lane ? 0 : 3); ty = e.home.y + Math.sin(e.t * 2.9) * 1.2;
        } else if (ai === 'bomber') {
          // Bombers cruise high and drop a bomb when they're over the hero.
          tx = near ? hero.x : e.home.x + Math.sin(e.t * 0.4) * 5; tz = e.lane ? e.home.z : near ? hero.z : e.home.z; ty = e.home.y;
          e.bombT = (e.bombT || 1) - dt;
          if (near && e.bombT <= 0 && Math.abs(hero.x - e.x) < 1.5 && Math.abs(hero.z - e.z) < 1.5) {
            e.bombT = 2.4;
            this.game?.mech.fireHostile(e.x, e.y - 0.4, e.z, 0, -1, 0, 4, '#2a2f36', { gravity: 12, model: 'bomb', explode: 2 });
          }
        } else {
          tx = near ? hero.x : e.home.x + Math.sin(e.t * 0.7) * 2.5;
          tz = e.lane ? e.home.z : near ? hero.z : e.home.z + Math.cos(e.t * 0.6) * 2.5;
          ty = (near ? hero.y + 1.2 : e.home.y) + bob;
        }
        const sp = e.def.speed * slowK * (ai === 'swoop' && near ? 2.2 : 1);
        e.vx = damp(e.vx, Math.sign(tx - e.x) * Math.min(sp, Math.abs(tx - e.x) * 2), 3, dt);
        e.vz = damp(e.vz, Math.sign(tz - e.z) * Math.min(sp, Math.abs(tz - e.z) * 2), 3, dt);
        e.vy = damp(e.vy, (ty - e.y) * 2, 4, dt);
        // Keep flyers on a leash so they don't chase forever.
        if (Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.def.leash || 7)) { e.vx = (e.home.x - e.x) * 0.8; e.vz = (e.home.z - e.z) * 0.8; }
        if (ai === 'phase') { e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.model.inner.visible = Math.sin(e.t * 2) > -0.7 || Math.floor(e.t * 12) % 2 === 0; }
        else moveBody(e, e.vx * dt, e.vy * dt, e.vz * dt, level.solids, false);
        if (Math.abs(e.vx) + Math.abs(e.vz) > 0.1) e.dir = Math.atan2(-e.vz, e.vx);
        for (const [i, w] of e.model.wings.entries()) w.rotation.x = (i ? -1 : 1) * (0.35 + Math.sin(e.t * (ai === 'erratic' ? 18 : 40)) * 0.5);
        if (e.def.floaty) { const s = 1 + Math.sin(e.t * 3.2) * 0.08; e.model.inner.scale.set(1 / s, s, 1 / s); }
      } else if (e.def.kind === 'turret' || e.def.kind === 'static') {
        // Stays put and turns to face the hero; vines lunge their head.
        e.vy -= 30 * dt;
        const r = moveBody(e, 0, e.vy * dt, 0, level.solids);
        if (r.ground) e.vy = 0;
        if (near) e.dir = Math.atan2(-dzh, dxh);
        if (ai === 'snap') {
          const d = Math.hypot(dxh, dzh);
          const lunge = near && d < 3 ? Math.max(0, Math.sin(e.t * 6)) : 0;
          if (e.model.head) e.model.head.position.x = e.model.headX + lunge * 0.9;
          e.reach = lunge * 1.1;
        }
        if (e.def.kind === 'turret' && e.model.barrel) e.model.barrel.rotation.z = Math.max(0, (e.recoil = Math.max(0, (e.recoil || 0) - dt))) * -2;
      } else {
        // Walkers patrol and turn around at edges and walls.
        let sp = e.def.speed * slowK;
        if (ai === 'charger' && near && Math.abs(Math.atan2(-dzh, dxh) - e.dir) < 0.6) { sp *= 2.6; e.charging = true; } else e.charging = false;
        if (ai === 'roller' && near) { e.dir = Math.atan2(-dzh, dxh); sp *= 2.4; }
        if (ai === 'hopper' && near) e.dir = Math.atan2(-dzh, dxh);
        const fx = Math.cos(e.dir), fz = -Math.sin(e.dir);
        const airborne = e.vy > 0.5;
        e.vx = fx * sp * (ai === 'hopper' ? (airborne ? 2.2 : 0) : 1); e.vz = e.lane ? 0 : fz * sp * (ai === 'hopper' ? (airborne ? 2.2 : 0) : 1);
        e.vy -= 30 * dt;
        const ahead = floorHeight(e.x + fx * (e.hw + 0.3), e.lane ? e.z : e.z + fz * (e.hd + 0.3), e.y + 0.5, level.solids);
        const r = moveBody(e, e.vx * dt, e.vy * dt, e.vz * dt, level.solids);
        if (r.ground) { e.vy = 0; if (e.squash < 1) e.squash = damp(e.squash, 1, 8, dt); }
        const onGround = !!r.ground;
        if (onGround && ai !== 'roller' && (ahead < e.y - 0.6 || r.hitX || r.hitZ || Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.def.range || 5))) {
          e.dir = e.lane ? (Math.cos(e.dir) > 0 ? Math.PI : 0) : e.dir + Math.PI * (0.6 + Math.random() * 0.8);
          if (Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.def.range || 5)) e.dir = Math.atan2(-(e.home.z - e.z), e.home.x - e.x);
        }
        if (ai === 'roller' && onGround && (ahead < e.y - 0.6 || Math.hypot(e.x - e.home.x, e.z - e.home.z) > (e.def.range || 7))) e.dir = Math.atan2(-(e.home.z - e.z), e.home.x - e.x);
        // Hops: hoppers leap toward the hero, others bounce now and then.
        if (ai === 'hopper') {
          if (onGround && (e.hopT = (e.hopT || 0) + dt) > 1.1) { e.hopT = 0; e.vy = 9; this.audio.play('bounce', { volume: 0.25, pitch: 4 }); }
        } else {
          const hopEvery = e.def.hops ? 1.3 : 2.1;
          if (onGround && Math.sin(e.t * hopEvery) > (e.def.hops ? 0.97 : 0.995)) { e.vy = e.def.hops ? 8 : 6; this.audio.play('bounce', { volume: 0.25 }); }
        }
        if (e.def.squishy || e.def.hops) {
          const s = 1 + Math.sin(e.t * 8) * 0.06;
          e.model.inner.scale.set(1 / s, s, 1 / s);
        }
        if (e.def.rolls || ai === 'roller') e.model.inner.rotation.z -= (sp / 0.6) * dt;
        if (e.def.scuttle) e.model.inner.position.y = Math.abs(Math.sin(e.t * 14)) * 0.05;
        if (e.def.wiggle) e.model.segs.forEach((sg, i) => { sg.position.z = (sg.userData.z0 ??= sg.position.z) + Math.sin(e.t * 8 - i * 0.9) * 0.12; });
        for (const [i, c] of e.model.claws.entries()) c.rotation.x = Math.sin(e.t * 5 + i) * 0.3;
        for (const [i, l] of e.model.legs.entries()) l.rotation.z = airborne ? -0.8 : Math.sin(e.t * 10 + i * Math.PI) * 0.2;
        for (const [i, a] of e.model.arms.entries()) a.rotation.x = Math.sin(e.t * 3 + i) * 0.3;
      }
      if (e.lane) e.z = damp(e.z, e.home.z, 5, dt);
      e.group.position.set(e.x, e.y, e.z);
      e.group.rotation.y = damp(e.group.rotation.y, e.dir, 8, dt);
      this.tumbling(e, dt);
      this.squashing(e, dt);
      const fy = floorHeight(e.x, e.z, e.y + 0.1, level.solids);
      e.shadow.visible = Number.isFinite(fy);
      if (e.shadow.visible) e.shadow.position.set(e.x, fy + 0.03, e.z);
      if (e.y < level.killY) { e.alive = false; }
    }
  }

  // Turrets, squids, shards and snowmen fire slow, easy-to-see shots at the hero.
  shoot(e, hero, dt) {
    const s = e.def.shoots;
    e.shotT = (e.shotT ?? s.every * (0.5 + Math.random() * 0.5)) - dt;
    if (e.shotT > 0 || !this.game) return;
    e.shotT = s.every;
    const oy = e.y + e.h * 0.7 * (e.def.scale || 1);
    let dx = hero.x - e.x, dy = hero.y + 1 - oy, dz = e.lane ? 0 : hero.z - e.z;
    const m = Math.hypot(dx, dy, dz) || 1;
    dx /= m; dy /= m; dz /= m;
    if (s.arc) dy = Math.max(dy, 0) + 0.55;
    this.game.mech.fireHostile(e.x + dx * 0.8, oy, e.z + dz * 0.8, dx, dy, dz, s.speed, s.color, { gravity: s.arc ? 11 : 0, size: s.arc ? 1.2 : 1 });
    e.recoil = 0.25;
  }

  // Spinning stars while stunned; a see-through ice block while frozen.
  stunVisual(e, dt) {
    const stunned = e.stun > 0;
    if (stunned && !e.stars) {
      e.stars = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#ffe14d', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        s.scale.setScalar(0.45);
        e.stars.add(s);
      }
      this.scene.add(e.stars);
    }
    if (e.stars) {
      e.stars.visible = stunned && !(e.frozen > 0);
      const top = e.y + e.h * (e.def.scale || 1) + 0.3;
      e.stars.children.forEach((s, i) => { const a = e.t * 5 + i * 2.1; s.position.set(e.x + Math.cos(a) * 0.5, top, e.z + Math.sin(a) * 0.5); });
    }
    if (e.frozen > 0) {
      e.frozen -= dt;
      if (!e.ice) {
        e.ice = new THREE.Mesh(new THREE.BoxGeometry(e.hw * 2.4, e.h * 1.15, e.hd * 2.4), new THREE.MeshToonMaterial({ color: '#bff3ff', transparent: true, opacity: 0.55, depthWrite: false }));
        this.scene.add(e.ice);
      }
      e.ice.visible = true;
      e.ice.position.set(e.x, e.y + e.h * 0.55, e.z);
      e.ice.scale.setScalar(e.def.scale || 1);
    } else if (e.ice) e.ice.visible = false;
  }

  // Knocked head over heels by a super move: spin in the air for a moment, then straighten up.
  tumbling(e, dt) {
    if (e.tumble > 0) {
      e.tumble -= dt;
      e.group.rotation.x += e.spin[0] * dt; e.group.rotation.z += e.spin[1] * dt;
    } else if (e.group.rotation.x || e.group.rotation.z) {
      e.group.rotation.x = damp(e.group.rotation.x, Math.round(e.group.rotation.x / (Math.PI * 2)) * Math.PI * 2, 10, dt);
      e.group.rotation.z = damp(e.group.rotation.z, Math.round(e.group.rotation.z / (Math.PI * 2)) * Math.PI * 2, 10, dt);
    }
  }

  // Squashed flat by a hit, then springing back like rubber.
  squashing(e, dt) {
    if (!(e.squash > 0)) return;
    e.squash = Math.max(0, e.squash - dt * 5);
    const s = e.def.scale || 1, q = Math.sin(e.squash * Math.PI) * (e.squash > 0.5 ? 1 : -0.4);
    e.group.scale.set(s * (1 + 0.3 * q), s * (1 - 0.35 * q), s * (1 + 0.3 * q));
    if (!e.squash) e.group.scale.setScalar(s);
  }

  // Beaten by a super move (or knocked out by a suit's attack): sent flying, spinning, then it pops into a burst of confetti.
  flingAway(e, dt) {
    const F = e.fling;
    e.dying += dt;
    F.vy -= 22 * dt;
    e.x += F.vx * dt; e.y += F.vy * dt; e.z += F.vz * dt;
    e.group.position.set(e.x, e.y, e.z);
    e.group.rotation.x += F.spin[0] * dt; e.group.rotation.z += F.spin[1] * dt; e.group.rotation.y += F.spin[2] * dt;
    e.shadow.visible = false;
    if (e.dying > 0.75 && e.group.visible) {
      e.group.visible = false;
      this.particles.burst(e.x, e.y + e.h * 0.5, e.z, 34, ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0', '#ffffff'], 8);
      this.audio.play('pop', { volume: 0.8, pitch: 4 + Math.random() * 6 });
    }
  }

  hit(e, dmg, from) {
    if (!e.alive) return false;
    e.hp -= dmg;
    if (e.hp <= 0) {
      e.alive = false;
      this.audio.play('pop');
      this.particles.burst(e.x, e.y + e.h * 0.5, e.z, 22, ['#ff5e5e', '#ffd23f', '#5cc65a', '#4aa8ff', '#b76ef0']);
      this.game?.suits?.onHit?.(e, true, from);
      this.game?.arcade?.onHit(e, true, from);
      return true;
    }
    this.audio.play('squish', { volume: 0.7 });
    if (from) { e.vx += from.x * 4; e.vz += from.z * 4; }
    this.game?.suits?.onHit?.(e, false, from);
    this.game?.arcade?.onHit(e, false, from);
    return false;
  }

  alive() { return this.list.filter((e) => e.alive); }
}

export function touching(a, b, pad = 0) {
  const ab = bodyBox(a), bb = bodyBox(b);
  ab.min[0] -= pad; ab.min[2] -= pad; ab.max[0] += pad; ab.max[2] += pad;
  return overlaps(ab, bb);
}

// ---- Shots -----------------------------------------------------------------------------------
const SHOT_COLORS = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];

export class Shots {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.list = [];
    this.geo = new THREE.SphereGeometry(0.22, 12, 10);
    this.n = 0;
  }

  fire(x, y, z, dx, dy, dz, speed = 20) {
    const color = SHOT_COLORS[this.n++ % SHOT_COLORS.length];
    const mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.setScalar(1.2);
    mesh.add(glow);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.list.push({ mesh, x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, life: 1.1, color, hw: 0.2, hd: 0.2, h: 0.4 });
  }

  update(dt, level, enemies, onHit, extraHit) {
    for (const s of this.list) {
      s.life -= dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);
      if (Math.random() < 0.7) this.particles.spawn(s.x, s.y, s.z, s.color, 0.3, 0.5);
      const sb = { min: [s.x - 0.2, s.y - 0.2, s.z - 0.2], max: [s.x + 0.2, s.y + 0.2, s.z + 0.2] };
      if (extraHit?.(s)) s.life = 0;
      if (s.life > 0 && level.solids.some((b) => !b.oneWay && !b.disabled && overlaps(sb, b))) { s.life = 0; this.particles.burst(s.x, s.y, s.z, 6, [s.color]); }
      for (const e of enemies.list) {
        if (!e.alive || s.life <= 0) continue;
        if (overlaps(sb, { min: [e.x - e.hw - 0.15, e.y, e.z - e.hd - 0.15], max: [e.x + e.hw + 0.15, e.y + e.h, e.z + e.hd + 0.15] })) {
          s.life = 0;
          const m = Math.hypot(s.vx, s.vz) || 1;
          onHit(e, { x: s.vx / m, z: s.vz / m });
        }
      }
    }
    for (const s of this.list) if (s.life <= 0) this.scene.remove(s.mesh);
    this.list = this.list.filter((s) => s.life > 0);
  }

  clear() { for (const s of this.list) this.scene.remove(s.mesh); this.list = []; }
}

// ---- Particles: pooled additive sprites ---------------------------------------------------
export class Particles {
  constructor(scene, max = 260) {
    this.scene = scene;
    this.pool = [];
    this.live = [];
    const tex = sparkleTexture();
    for (let i = 0; i < max; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.visible = false;
      scene.add(s);
      this.pool.push(s);
    }
  }

  spawn(x, y, z, color, size = 0.4, life = 0.7, vx = 0, vy = 0, vz = 0, gravity = 0) {
    const s = this.pool.pop();
    if (!s) return;
    s.visible = true;
    s.position.set(x, y, z);
    s.material.color.set(color);
    s.material.opacity = 1;
    s.scale.setScalar(size);
    this.live.push({ s, vx, vy, vz, life, max: life, size, gravity });
  }

  burst(x, y, z, n, colors, speed = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
      const v = speed * (0.4 + Math.random() * 0.6);
      this.spawn(x, y, z, colors[i % colors.length], 0.35 + Math.random() * 0.35, 0.5 + Math.random() * 0.4,
        Math.cos(a) * Math.cos(b) * v, Math.abs(Math.sin(b)) * v + 2, Math.sin(a) * Math.cos(b) * v, 14);
    }
  }

  update(dt) {
    for (const p of this.live) {
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      p.s.material.opacity = k;
      p.s.scale.setScalar(p.size * (0.5 + k * 0.5));
      if (p.life <= 0) { p.s.visible = false; this.pool.push(p.s); }
    }
    this.live = this.live.filter((p) => p.life > 0);
  }
}
