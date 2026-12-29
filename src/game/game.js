// The running game: hero movement for every camera view, view-zone switching, combat,
// pickups, checkpoints and the finish.
import { THREE, createRenderer } from '../engine/gfx.js';
import { CameraRig } from '../engine/cameraRig.js';
import { VIEWS, stickToWorld, ControlLatch } from '../core/views.js';
import { moveBody, floorHeight, gateBetween } from '../core/physics.js';
import { clamp, damp, dampAngle, forwardOf, rightOf, wrapAngle } from '../core/math.js';
import { HeroModel, FirstPersonHands } from './hero.js';
import { buildLevel, requiredModels } from './level.js';
import { loadModels, sceneryNear } from '../engine/models.js';
import { Enemies, Particles, touching } from './entities.js';
import { Arsenal } from './weapons.js';
import { GearController } from './gear.js';
import { PowerController } from './powers.js';
import { SuitMoves } from './suits.js';
import { WEAPONS, GEAR, POWERS, byId } from './catalog.js';
import { Mechanics } from './mechanics.js';
import { WorldFeatures } from './world.js';
import { WorldExtras } from './extras.js';
import { Planets } from './planets.js';
import { Arcade, POINTS } from './arcade.js';
import { Trail } from './trails.js';

const STEP = 1 / 120;
const GRAVITY = 32;
const JUMP_V = 12.4;
const COYOTE = 0.11;
const JUMP_BUFFER = 0.14;
const FLOAT_COYOTE = 0.9; // the same for updrafts: long enough for the whole bob up out of the top and back

export class Game {
  constructor({ canvas, input, audio, events }) {
    this.canvas = canvas;
    this.input = input;
    this.audio = audio;
    this.events = events; // { hud, view, toast, complete, gameover }
    this.renderer = createRenderer(canvas);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.08, 900);
    this.scene.add(this.camera);
    this.rig = new CameraRig(this.camera);
    this.latch = new ControlLatch();
    this.hands = new FirstPersonHands();
    this.camera.add(this.hands.root);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#88aa77', 1.2);
    this.sun = new THREE.DirectionalLight('#ffffff', 2.2);
    this.sun.castShadow = true;
    const sm = this.renderer.lowPower ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.particles = new Particles(this.scene);
    this.enemies = new Enemies(this.scene, audio, this.particles);
    this.enemies.game = this;
    this.arsenal = new Arsenal(this);
    this.suits = new SuitMoves(this);
    this.gear = new GearController(this);
    this.powers = new PowerController(this);
    this.loadout = { gear: 'trampoline', power: 'none', weapons: ['rainbow'], weapon: 'rainbow', maxHealth: 3 };
    this.mech = new Mechanics(this);
    this.world = new WorldFeatures(this);
    this.extras = new WorldExtras(this);
    this.planets = new Planets(this);
    this.arcade = new Arcade(this); // points, combos and the punch behind every hit
    this.trail = new Trail(this.scene);
    this.heroModel = new HeroModel();
    this.scene.add(this.heroModel.root, this.heroModel.blob);

    this.running = false;
    this.paused = false;
    this.acc = 0;
    this.last = 0;
    this.stepCount = 0;
    this.resize = this.resize.bind(this);
    // Phones report a rotation before the page has re-laid out, so besides these events the
    // size is also re-checked every frame (see syncSize).
    addEventListener('resize', this.resize);
    addEventListener('orientationchange', () => { this.resize(); setTimeout(this.resize, 250); setTimeout(this.resize, 700); });
    window.visualViewport?.addEventListener('resize', this.resize);
    if (window.ResizeObserver) new ResizeObserver(this.resize).observe(canvas);
    this.resize();
    this.frame = this.frame.bind(this);
  }

  resize() { this.sizeW = -1; this.syncSize(); }

  // Sharpest setting this screen gets: its own pixel density, capped so a frame never draws
  // more than about 1440p worth of pixels on a computer or 2.3 million on a phone.
  maxPixelRatio(w, h) {
    const budget = this.renderer.lowPower ? 2.3e6 : 3.7e6;
    return Math.max(0.75, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / Math.max(1, w * h))));
  }

  // Match the drawing buffer and camera to the canvas's real size (cheap when nothing changed).
  syncSize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    if (w === this.sizeW && h === this.sizeH && (window.devicePixelRatio || 1) === this.sizeDpr) return;
    this.sizeW = w; this.sizeH = h; this.sizeDpr = window.devicePixelRatio || 1;
    const cap = this.maxPixelRatio(w, h);
    const q = this.quality;
    const wasAtMax = !q || this.renderer.getPixelRatio() >= q.maxRatio - 0.01;
    if (q) { q.maxRatio = cap; q.minRatio = Math.min(1, cap); }
    this.renderer.setPixelRatio(wasAtMax ? cap : Math.min(cap, this.renderer.getPixelRatio()));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = h > w;
    this.camera.updateProjectionMatrix();
  }

  async load(levelData, opts = {}) {
    const id = this.loadId = (this.loadId || 0) + 1;
    this.loading = id; // the loop waits until the level is whole
    try { return await this.loadLevel(levelData, opts, id); }
    finally { if (this.loading === id) this.loading = 0; }
  }

  async loadLevel(levelData, { quiet = false }, id) {
    this.menuMode = false;
    this.quiet = quiet; // the title island shouldn't touch the HUD
    this.camera.clearViewOffset();
    await loadModels(requiredModels(levelData, this.loadout));
    if (id !== this.loadId) return false; // a newer load (e.g. the player picked a level) won
    // Building a level is a lot of work: it's done in a few steps, letting the page breathe in
    // between (on a slow phone, one long step would freeze it). A newer load may start meanwhile.
    const breathe = async () => { await new Promise((r) => setTimeout(r, 0)); return id === this.loadId; };
    const level = buildLevel(levelData);
    if (!(await breathe())) return false;
    if (this.level) this.scene.remove(this.level.group);
    this.enemies.clear();
    this.arsenal.clear();
    this.suits.clear();
    this.levelData = levelData;
    this.audio.songReverse?.(false);
    this.level = level;
    this.scene.add(level.group);
    const th = level.theme;
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.fogAbove = null; this.underwater = false;
    // Nothing past the fog can be seen, so don't draw it (a big saving looking down long roads).
    this.camera.far = th.fogFar + 40;
    this.camera.updateProjectionMatrix();
    level.sky.scale.setScalar((th.fogFar + 20) / 400);
    this.scene.background = new THREE.Color(th.sky[1]);
    this.hemi.color.set(th.ambient[0]); this.hemi.groundColor.set(th.ambient[1]); this.hemi.intensity = th.ambient[2];
    this.sun.color.set(th.sun); this.sun.intensity = th.sunIntensity;
    for (const s of levelData.enemies || []) this.enemies.spawn(s, level);
    if (!(await breathe())) return false;
    this.mech.build(level, levelData);
    this.world.build(level, levelData);
    if (!(await breathe())) return false;
    this.extras.build(level, levelData);
    this.planets.build(level, levelData);
    this.gravity = GRAVITY * (levelData.gravity || 1);
    if (!quiet) this.events.boss?.(null);

    const [sx, sy, sz] = levelData.spawn;
    this.hero = {
      x: sx, y: sy, z: sz, hw: 0.34, hd: 0.34, h: 1.7,
      vx: 0, vy: 0, vz: 0, yaw: 0, heading: 0, facing: 1,
      onGround: false, coyote: 0, jumpBuffer: 0, ground: null,
      health: 3, maxHealth: 3, hurt: 0, crayons: 0, sparkles: 0,
      fireCooldown: 0, firing: 0, respawn: { x: sx, y: sy, z: sz }, zone: null, dead: false, speed: 0, stepT: 0,
      stun: 0, shield: 0, invisible: false, time: 0,
    };
    this.applyLoadout(true);
    this.arcade.reset();
    this.trail.clear();
    this.freeze = 0; this.slow = null;
    this.loadedAt = performance.now();
    this.deaths = 0;
    this.finished = false;
    const zone = level.zoneAt(sx, sy + 0.8, sz);
    this.hero.zone = zone;
    const view = zone?.view || levelData.startView || 'side';
    this.rig.initialized = false;
    this.rig.setView(view, zone?.yaw || 0, true);
    this.hero.heading = zone?.yaw || 0;
    this.hero.yaw = view === 'side' ? (zone?.yaw || 0) : this.hero.heading;
    if (!quiet) this.events.view?.(VIEWS[view], true);
    this.rig.update(1 / 60, this.heroView(), level.solids);
    // Get the level's shaders ready one at a time, letting the page breathe in between. A shader is
    // made the first time it's used and the page waits until it is: on a weak device (or with no
    // graphics card) each takes a while, and all of them in the level's first frame would freeze
    // it. They're asked for one thing at a time, as the graphics card makes them in order.
    const made = new Set(), things = [];
    this.scene.traverse((o) => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) things.push(o); });
    for (const o of things) {
      for (const m of this.renderer.compile(o, this.camera, this.scene)) {
        const program = this.renderer.properties.get(m).currentProgram;
        if (!program || made.has(program)) continue;
        made.add(program);
        program.getUniforms();
        if (!(await breathe())) return false;
      }
    }
    this.emitHud();
    return true;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  stop() { this.running = false; }

  setPaused(p) {
    this.paused = p;
    this.input.releaseAll();
    this.last = performance.now();
  }

  // Title-screen mode: the hero waves on a little island while the camera drifts around.
  async showcase(levelData) {
    if (!(await this.load(levelData, { quiet: true }))) return false;
    this.menuMode = true;
    this.menuT = 0;
    this.start();
  }

  menuFrame(dt) {
    this.menuT += dt;
    const h = this.hero, t = this.menuT;
    this.level.update(dt);
    this.enemies.update(dt, this.level, { x: 99, y: 0, z: 99 });
    const a = t * 0.12 + 0.6;
    this.camera.position.set(h.x + Math.cos(a) * 12.5, 6.2 + Math.sin(t * 0.3) * 0.5, h.z + Math.sin(a) * 12.5);
    this.camera.lookAt(h.x, 1.6, h.z);
    this.camera.fov = 34;
    // Put the hero in the open part of the screen: left on wide screens, top on tall ones.
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight;
    if (w > hh * 1.15) this.camera.setViewOffset(w, hh, w * 0.21, 0, w, hh);
    else this.camera.setViewOffset(w, hh, 0, hh * 0.24, w, hh);
    this.camera.updateProjectionMatrix();
    const toCam = Math.atan2(-(this.camera.position.z - h.z), this.camera.position.x - h.x);
    this.heroModel.update(dt, { x: h.x, y: 0, z: h.z, yaw: toCam, speed: 0, onGround: true, vy: 0, hurt: 0, visible: true, floorY: 0, wave: true, preferFront: true }, this.camera);
    this.heroModel.updateOutfit(dt, { gearActive: false, flap: 0.3, covers: false, scale: 1, invisible: false, speed: 0 });
    this.particles.update(dt);
    this.placeSun(h.x, 0, h.z);
    this.level.sky.position.copy(this.camera.position);
    this.render();
  }

  // Keep phones smooth: lower the render resolution when frames are slow, raise it when there's room.
  // Only steps down after two slow stretches in a row, never below 1x, ignores the stutter
  // while a level warms up, and steps back up whenever frames keep pace with a 60 Hz screen.
  adaptQuality(frameMs) {
    const q = this.quality ||= { sum: 0, n: 0, slow: 0, crawl: 0, rescue: null, rescueMs: 0, rescueN: 0, restored: false, maxRatio: this.maxPixelRatio(this.sizeW, this.sizeH), minRatio: Math.min(1, this.maxPixelRatio(this.sizeW, this.sizeH)) };
    const settled = performance.now() - (this.loadedAt || 0) > 4000;
    // Far too slow to play (a very weak device, or a browser drawing without a graphics card):
    // half resolution without the sun's shadows, rather than waiting minutes for the gentle steps
    // below, which only look at playable frame rates. Only once the level has settled (its first
    // frames are slow anywhere while its shaders are made), after two whole seconds of it, and
    // back to how it was as soon as it's playable again (once: a device that can't keep it up stays).
    if (q.rescue) {
      q.rescueMs += frameMs; q.rescueN++;
      if (q.rescueN >= 90) {
        if (q.rescueMs / q.rescueN < 40 && !q.restored) {
          const { ratio, shadows, minRatio } = q.rescue;
          q.rescue = null; q.restored = true; q.minRatio = minRatio;
          this.sun.castShadow = shadows;
          this.renderer.setPixelRatio(ratio);
          this.renderer.setSize(this.sizeW, this.sizeH, false);
          return;
        }
        q.rescueMs = q.rescueN = 0;
      }
    } else if (settled && !document.hidden) {
      q.crawl = frameMs > 200 ? q.crawl + frameMs : 0;
      if (q.crawl > 2000) {
        q.rescue = { ratio: this.renderer.getPixelRatio(), shadows: this.sun.castShadow, minRatio: q.minRatio };
        q.rescueMs = q.rescueN = 0; q.crawl = 0; q.minRatio = 0.5;
        this.sun.castShadow = false;
        this.renderer.setPixelRatio(0.5);
        this.renderer.setSize(this.sizeW, this.sizeH, false);
        return;
      }
    }
    if (!settled || frameMs > 120) return;
    q.sum += frameMs; q.n++;
    if (q.n < 120) return;
    const avg = q.sum / q.n;
    q.sum = q.n = 0;
    const r = this.renderer.getPixelRatio();
    let next = r;
    q.slow = avg > 26 ? q.slow + 1 : 0;
    if (q.slow >= 2 && r > q.minRatio) { next = Math.max(q.minRatio, r - 0.25); q.slow = 0; }
    // Still too slow at the lowest resolution: drop the sun's shadows (the round blob shadows stay).
    else if (q.slow >= 2 && this.sun.castShadow) { this.sun.castShadow = false; q.slow = 0; }
    else if (avg < 19 && r < q.maxRatio) next = Math.min(q.maxRatio, r + 0.25);
    if (next !== r) { this.renderer.setPixelRatio(next); this.renderer.setSize(this.sizeW, this.sizeH, false); }
  }

  // Frame-rate meter (Settings → Show frame rate).
  measure(now) {
    const s = this.stats ||= { frames: 0, since: now };
    s.frames++;
    if (now - s.since < 500) return;
    const info = this.renderer.info.render;
    this.events.stats?.({
      fps: Math.round((s.frames * 1000) / (now - s.since)),
      width: Math.round(this.sizeW * this.renderer.getPixelRatio()), height: Math.round(this.sizeH * this.renderer.getPixelRatio()),
      scale: this.renderer.getPixelRatio(), calls: info.calls, triangles: info.triangles,
    });
    s.frames = 0; s.since = now;
  }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    this.syncSize();
    this.measure(now);
    // While a level is being built nothing moves, and the time it takes isn't a frame.
    if (this.loading) { this.last = now; return; }
    if (!document.hidden && this.last) this.adaptQuality(now - this.last);
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.menuMode) { this.menuFrame(dt); return; }
    if (this.paused) { this.render(); return; }
    this.input.update();
    if (this.input.consume('pause')) { this.events.pause?.(); return; }
    // Slow time a little while the camera swoops so there's a moment to adjust.
    if (this.rig.transitioning) dt *= 0.7;
    dt = this.slowTime(dt);
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 10) {
      this.step(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps >= 10) this.acc = 0;
    this.input.clearPresses();
    this.visuals(dt);
    this.render();
  }

  // A dramatic slow-motion moment (super moves): time runs at `scale` for `dur` real seconds.
  slowMo(dur, scale = 0.3) { this.slow = { t: dur, scale }; }
  slowTime(dt) {
    // (a hit holds the whole picture still for a blink: see arcade.js)
    if (this.freeze > 0) { this.freeze -= dt; return 0; }
    if (!this.slow || this.slow.t <= 0) return dt;
    this.slow.t -= dt;
    return dt * this.slow.scale;
  }

  // Run the game forward without waiting for real frames (used by automated checks).
  simulate(seconds, frameDt = 1 / 30, draw = true) {
    for (let t = 0; t < seconds; t += frameDt) {
      this.input.update();
      let dt = this.slowTime(frameDt * (this.rig.transitioning ? 0.7 : 1));
      this.acc += dt;
      while (this.acc >= STEP) { this.step(STEP); this.acc -= STEP; }
      this.input.clearPresses();
      this.visuals(frameDt);
    }
    if (draw) this.render();
  }

  heroView() {
    const h = this.hero;
    return { x: h.x, y: h.y, z: h.z, heading: h.heading, facing: h.facing, vy: h.vy, onGround: h.onGround, bob: h.onGround ? Math.sin(h.stepT * 2) * 0.04 * Math.min(1, h.speed / 3) : 0,
      planetUp: h.planetUp, planetHead: h.pHead };
  }

  // ---- Simulation --------------------------------------------------------------------------
  step(dt) {
    const h = this.hero, level = this.level, input = this.input;
    if (!h || this.finished || h.health <= 0) return;
    level.update(dt);
    this.extras.beforeHero(dt, h);
    const viewId = this.rig.view;
    const view = VIEWS[viewId];
    const zone = h.zone;
    const zy = zone?.yaw || 0;
    const f = forwardOf(zy), r = rightOf(zy);

    // Tiny planets: running round a little round world, or flying between them on a launch star.
    if (this.planets.step(dt, h, input)) {
      h.hurt = Math.max(0, h.hurt - dt);
      h.fireCooldown -= dt;
      if (h.onGround && h.speed > 1) h.stepT += dt * (3 + h.speed * 0.9);
      h.time += dt;
      this.time = h.time;
      this.powers.step(dt, h, false);
      this.enemies.update(dt, level, h);
      this.mech.update(dt, h);
      this.world.update(dt, h);
      this.arsenal.update(dt);
      this.suits.update(dt);
      this.extras.afterHero(dt, h);
      this.contacts();
      this.checkZone();
      return;
    }

    // Stick -> world, with the latch keeping held directions steady through view changes.
    const camYaw = this.rig.yaw;
    const stick = input.stick;
    const mapped = stickToWorld(viewId, stick, camYaw);
    let mv = this.latch.apply(stick) || mapped;
    // A held direction that can't happen in this view (sideways in a side scroller) lets go.
    if (mv !== mapped && view.control === 'lane' && Math.abs(mv.x * f.x + mv.z * f.z) < 0.5 * Math.hypot(mv.x, mv.z)) {
      this.latch.active = false;
      mv = mapped;
    }
    this.lastMapped = mapped;

    if (view.control === 'tank') {
      h.heading = wrapAngle(h.heading + (mv.turn * view.turnRate - input.look.x * 2.2) * dt);
    } else if ((viewId === 'shoulder' || viewId === 'iso') && !(this.rig.watchK > 0.01)) { // (a boss's camera turns by itself)
      this.rig.orbit = clamp(this.rig.orbit - input.look.x * 1.6 * dt, -1.3, 1.3);
    }

    const fx = this.world.effects(h);
    this.fieldGravity = fx.gravity;
    let tvx = 0, tvz = 0, tvy = null;
    const speed = view.speed * (view.control === 'fly' ? 1 : this.gear.speedMul() * this.powers.speedMul() * fx.speed);
    switch (view.control) {
      case 'runner': {
        const lat = mv.x * r.x + mv.z * r.z;
        const fwd = mv.x * f.x + mv.z * f.z;
        const s = speed * clamp(0.82 + 0.3 * fwd, 0.45, 1.12);
        tvx = f.x * s + r.x * lat * speed * 0.55;
        tvz = f.z * s + r.z * lat * speed * 0.55;
        break;
      }
      case 'fly': {
        const lat = mv.x * r.x + mv.z * r.z;
        tvx = f.x * speed + r.x * lat * 6.5;
        tvz = f.z * speed + r.z * lat * 6.5;
        tvy = mv.rise * 6;
        break;
      }
      default:
        tvx = mv.x * speed; tvz = mv.z * speed;
    }

    if (fx.push && view.control !== 'fly') { tvx += fx.push.x * fx.pushStrength; tvz += fx.push.z * fx.pushStrength; }
    // Belly-sliding down an icy slope: always heading downhill, steering a little sideways.
    h.sliding = !!fx.slide && view.control !== 'fly';
    if (h.sliding) {
      const along = tvx * fx.slide.x + tvz * fx.slide.z;
      const sx = tvx - fx.slide.x * along, sz = tvz - fx.slide.z * along;
      tvx = fx.slide.x * fx.slideSpeed + sx * 0.7; tvz = fx.slide.z * fx.slideSpeed + sz * 0.7;
    }
    // Swimming: slower, floaty, and you can steer on the way up and down.
    h.swimming = !!fx.swim && view.control !== 'fly';
    if (h.swimming) { tvx *= 0.8; tvz *= 0.8; }
    h.sinking = !!fx.sink;
    // Splashes around your legs while you wade.
    if (fx.wade && Math.hypot(h.vx, h.vz) > 1 && Math.random() < 0.3) this.particles.spawn(h.x + (Math.random() - 0.5) * 0.6, h.y + 0.2, h.z + (Math.random() - 0.5) * 0.6, '#ffffff', 0.25, 0.5, 0, 2.6, 0, 7);
    h.moveTarget = { x: tvx, z: tvz }; // gear like Super Flight steers toward where you're pushing
    // Jumped off something moving: steer relative to it (as if you were still moving with it).
    if (h.carryV) { tvx += h.carryV.x; tvz += h.carryV.z; }
    // Just flung by a catapult or plunger: the throw carries you; steering only nudges.
    if (h.flung > 0) { h.flung -= dt; if (h.onGround && h.vy <= 0) h.flung = 0; }
    const accel = (view.control === 'fly' ? 8 : h.swimming ? 14 : h.onGround ? 48 : h.flung > 0 ? 4 : 26) * fx.accel;
    h.vx = approach(h.vx, tvx, accel * dt);
    h.vz = approach(h.vz, tvz, accel * dt);

    // Facing.
    const tmag = Math.hypot(tvx, tvz);
    if (view.control === 'lane') {
      const along = tvx * f.x + tvz * f.z;
      if (Math.abs(along) > 0.3) h.facing = Math.sign(along);
      h.yaw = dampAngle(h.yaw, h.facing > 0 ? zy : zy + Math.PI, 16, dt);
    } else if (view.control === 'tank') {
      h.yaw = h.heading;
    } else if (view.control === 'fly') {
      h.yaw = dampAngle(h.yaw, zy, 6, dt);
    } else if (tmag > 0.5) {
      h.yaw = dampAngle(h.yaw, Math.atan2(-tvz, tvx), 12, dt);
    }
    if (view.control !== 'tank') h.heading = view.control === 'lane' ? zy : h.yaw;

    if (input.consume('power')) this.powers.activate();
    if (input.consume('weapon')) this.cycleWeapon(1);

    // Upside-down gravity (the Sky Kingdom's flip gates): falling up, standing on ceilings.
    // Passing through a gate turns gravity over.
    if (fx.flipgate && !h.inFlipGate) this.flipGravity(h);
    h.inFlipGate = !!fx.flipgate;
    const G = h.gravDir || 1;

    // Jumping.
    if (input.consume('jump') || (view.control === 'lane' && input.keyUpEdge)) h.jumpBuffer = JUMP_BUFFER;
    input.keyUpEdge = false;
    h.jumpBuffer -= dt;
    if (view.control === 'fly') {
      h.vy = damp(h.vy, tvy, 5, dt);
    } else {
      if (h.swimming && h.jumpBuffer > 0) {
        // A swim stroke: jump works anywhere in the water. Near the top it leaps out.
        const nearTop = fx.surface - (h.y + h.h) < 0.6;
        h.vy = nearTop ? JUMP_V * 0.9 : Math.max(h.vy, 6.5);
        h.onGround = false; h.jumpBuffer = 0; h.bounced = true;
        this.audio.play('swim');
        this.particles.burst(h.x, h.y + 0.6, h.z, 6, ['#ffffff', '#bfefff'], 2);
      } else if (h.jumpBuffer > 0 && (h.onGround || h.coyote > 0 || h.floating > 0)) {
        // (Bubbles, steam and other updrafts hold you up, so you can jump off them like off the
        // ground. Without this, a gap with bubbles in it was a trap: they catch you and keep you
        // bobbing, never on the ground, and never let you jump out. These jumps go their full
        // height even on a quick tap.)
        const floated = !h.onGround && h.coyote <= 0;
        // Jumping off something moving (a boat, a raft, a moving platform) keeps its speed, so a hop
        // on a gondola or over a pencil lands you back on board rather than behind it.
        if (h.onGround && h.ground?.delta) {
          const [dx, , dz] = h.ground.delta;
          if (Math.hypot(dx, dz) / dt > 2) { h.vx += dx / dt; h.vz += dz / dt; h.carryV = { x: dx / dt, z: dz / dt }; }
        }
        h.vy = JUMP_V * this.powers.jumpMul() * fx.jump * G;
        h.onGround = false; h.coyote = 0; h.jumpBuffer = 0; h.floating = 0;
        if (floated) h.bounced = true;
        this.audio.play('jump');
        this.particles.burst(h.x, h.y + 0.1, h.z, 5, ['#ffffff'], 2);
      }
      const grav = this.gravity * this.gear.gravityMul(h) * this.powers.gravityMul(h) * (this.fieldGravity || 1);
      h.vy -= grav * dt * G;
      // Letting go of Jump early makes a short hop, but bounces (springs, stomps, gear
      // launches) always go their full height.
      if (h.vy * G <= 0) h.bounced = false;
      if (h.vy * G > 0 && !input.held.jump && !h.bounced && !this.gear.active && this.gear.launchT <= 0 && !fx.lift) h.vy -= grav * 1.1 * dt * G;
      h.vy = G > 0 ? Math.max(h.vy, -30) : Math.min(h.vy, 30);
      if (h.swimming) {
        // In water: most of gravity cancelled, a gentle rise while Jump is held, gentle sinking otherwise.
        h.vy += grav * 0.82 * dt;
        // (It never slows a faster rise: that used to swallow the leap out at the top, so you couldn't
        // climb out onto a bank or back aboard a boat.)
        if (input.held.jump && h.vy < 4.5) h.vy = Math.min(h.vy + 9 * dt, 4.5);
        // Canals, ponds and sinks (not deep water you're meant to dive in): you float, head up,
        // swimming along the top.
        if (!fx.deep && h.y + 1.25 < fx.surface) h.vy = Math.min(h.vy + 16 * dt, 3);
        h.vy = clamp(h.vy, -3.2, JUMP_V * 0.9);
        if (Math.random() < 0.08) this.particles.spawn(h.x, h.y + 1.5, h.z, '#ffffff', 0.25, 1, 0, 1.5, 0);
      }
    }
    if (G > 0) this.gear.step(dt, h, input, view); // (gear is for the right way up)
    // Updrafts push up; pollen just stops you from falling fast.
    h.floating = fx.lift && view.control !== 'fly' ? FLOAT_COYOTE : Math.max(0, (h.floating || 0) - dt);
    if (fx.liftCap && view.control !== 'fly') {
      // (bounced: the pop out of the top goes its full height, whether or not Jump is held)
      if (fx.lift && h.vy < fx.liftCap) { h.vy = Math.min(fx.liftCap, h.vy + (this.gravity * fx.gravity + fx.lift) * dt); h.onGround = false; h.bounced = true; }
      else if (!fx.lift) h.vy = Math.max(h.vy, -3);
    }

    // Ride moving platforms.
    if (h.ground?.delta && h.onGround) {
      const [dx, dy, dz] = h.ground.delta;
      moveBody(h, dx, dy > 0 ? dy : 0, dz, level.solids);
      if (dy < 0) h.y += dy;
    }

    const wasGround = h.onGround;
    const fallSpeed = -h.vy * G;
    const res = moveBody(h, h.vx * dt, h.vy * dt, h.vz * dt, level.solids, G > 0);
    // Upside down, the ceiling is the floor (and the floor bumps your head).
    if (G < 0) { const f = res.ceiling; res.ceiling = res.ground; res.ground = f; }
    // Bouncy ground (clouds, jelly, hay): landing on it springs you back up.
    if (res.ground?.bouncy && h.vy * G <= 0 && fallSpeed > 2) {
      h.vy = Math.max(res.ground.bouncy, fallSpeed * 0.8) * G; h.bounced = true; h.onGround = false;
      this.audio.play('bounce', { volume: 0.6, pitch: 2 });
      this.heroModel.land(fallSpeed);
      this.particles.burst(h.x, h.y + 0.1, h.z, 6, ['#ffffff', '#fff1c9'], 3);
      res.ground = null;
    }
    if (res.ground && h.vy * G <= 0) {
      if (!wasGround && fallSpeed > 12) this.landedHard = true;
      if (!wasGround && fallSpeed > 6) {
        this.heroModel.land(fallSpeed);
        this.audio.play('land', { volume: Math.min(1, fallSpeed / 20) });
        this.particles.burst(h.x, h.y + 0.05, h.z, 6, ['#ffffff'], 2.5);
      }
      h.vy = 0; h.onGround = true; h.coyote = COYOTE; h.ground = res.ground; h.carryV = null;
    } else if (!res.stepped) {
      if (h.onGround) h.coyote = COYOTE;
      h.onGround = false; h.ground = null;
      h.coyote -= dt;
    }
    if (res.ceiling && h.vy * G > 0) h.vy = 0;
    if (res.hitX) h.vx = 0;
    if (res.hitZ) h.vz = 0;

    // Side view: keep the hero on the running lane.
    if (view.control === 'lane') {
      const lz = zone?.lane ?? 0;
      const off = (h.x * r.x + h.z * r.z) - lz;
      if (Math.abs(off) > 0.001) {
        const k = Math.min(1, 10 * dt);
        moveBody(h, -r.x * off * k, 0, -r.z * off * k, level.solids);
      }
      const pv = h.vx * r.x + h.vz * r.z;
      h.vx -= r.x * pv; h.vz -= r.z * pv;
    }
    // Flying: stay inside the sky-ride zone.
    if (view.control === 'fly' && zone) {
      h.y = clamp(h.y, zone.box.min[1] + 0.5, zone.box.max[1] - 2);
      const lat = h.x * r.x + h.z * r.z;
      const lo = Math.min(zone.box.min[0] * r.x + zone.box.min[2] * r.z, zone.box.max[0] * r.x + zone.box.max[2] * r.z);
      const hi = Math.max(zone.box.min[0] * r.x + zone.box.min[2] * r.z, zone.box.max[0] * r.x + zone.box.max[2] * r.z);
      const cl = clamp(lat, lo + 1, hi - 1);
      if (cl !== lat) { h.x += r.x * (cl - lat); h.z += r.z * (cl - lat); }
    }

    h.speed = Math.hypot(h.vx, h.vz);
    h.hurt = Math.max(0, h.hurt - dt);
    h.firing = Math.max(0, h.firing - dt);
    h.kicking = Math.max(0, (h.kicking || 0) - dt);
    h.fireCooldown -= dt;
    if (h.onGround && h.speed > 1) {
      h.stepT += dt * (3 + h.speed * 0.9);
      if (Math.floor(h.stepT / Math.PI) !== Math.floor((h.stepT - dt * (3 + h.speed * 0.9)) / Math.PI)) this.audio.play('step', { volume: 0.5 });
    }

    // Shooting.
    if ((input.held.fire || input.pressed('fire')) && h.fireCooldown <= 0) this.fire();
    input.consume('fire');

    h.time += dt;
    this.time = h.time;
    this.powers.step(dt, h, this.landedHard);
    this.landedHard = false;
    this.enemies.update(dt, level, h);
    this.mech.update(dt, h);
    this.world.update(dt, h);
    this.arsenal.update(dt);
    this.suits.update(dt);
    this.extras.afterHero(dt, h);
    this.contacts();
    this.checkZone();
    if (h.y < level.killY || (G < 0 && h.y > (this.levelData.skyKill ?? 80))) this.fall();
  }

  aimTarget(yaw, cone, range = 17) {
    const h = this.hero;
    const lane = VIEWS[this.rig.view].control === 'lane';
    let best = null, bestD = Infinity;
    for (const e of [...this.enemies.list, ...this.mech.aimables()]) {
      if (!e.alive) continue;
      const dx = e.x - h.x, dz = e.z - h.z, dy = e.y + (e.h || 1) / 2 - (h.y + 1);
      const d = Math.hypot(dx, dz);
      if (d > range || Math.abs(dy) > 6) continue;
      if (lane && Math.abs(dz * forwardOf(yaw).x - dx * forwardOf(yaw).z) > 1.8) continue;
      const a = Math.abs(wrapAngle(Math.atan2(-dz, dx) - yaw));
      // (Some bosses can be hit while running any which way, so you can dodge and still fight.)
      if (a > cone && !e.anyWay) continue;
      const score = d * (1 + a);
      if (score < bestD) { bestD = score; best = e; }
    }
    return best;
  }

  fire() {
    const h = this.hero;
    const first = this.rig.view === 'first';
    const yaw = first ? h.heading : h.yaw;
    const target = this.aimTarget(yaw, first ? 0.5 : 0.7);
    const f = target?.anyWay ? forwardOf(Math.atan2(-(target.z - h.z), target.x - h.x)) : forwardOf(yaw);
    const o = { x: h.x + f.x * 0.6, y: h.y + (first ? 1.2 : 1.05), z: h.z + f.z * 0.6 };
    // A power suit's attack replaces the throw while it's on.
    const powerCd = this.powers.attack(o, yaw, target);
    if (powerCd) { h.fireCooldown = powerCd; return; }
    const def = byId(WEAPONS, h.weapon, 'rainbow');
    if (def.kick) {
      // Sneaker Kick: a real kick with his own foot, landing at knee-to-hip height.
      this.arsenal.fire(def, { x: h.x + f.x * 0.3, y: h.y + 0.6, z: h.z + f.z * 0.3 }, yaw, null);
      h.fireCooldown = def.cooldown;
      h.kicking = 0.32;
      this.hands.kickLeg();
      return;
    }
    this.arsenal.fire(def, o, yaw, target);
    h.fireCooldown = def.cooldown;
    h.firing = 0.2;
    this.hands.fire();
  }

  // ---- Loadout ---------------------------------------------------------------------------
  // loadout: { gear, power, weapons: [ids], weapon, maxHealth }
  setLoadout(l) {
    this.loadout = { ...this.loadout, ...l };
    if (!this.hero) return;
    const names = [this.loadout.gear && `gear_${this.loadout.gear}`, this.loadout.power && this.loadout.power !== 'none' && `power_${this.loadout.power}`, this.loadout.weapon && `weapon_${this.loadout.weapon}`].filter(Boolean);
    if (this.loadout.power === 'bucees') names.push('buc_beaver'); // (the plush he throws, and the giant one in his super)
    loadModels(names).then(() => { if (this.hero) this.applyLoadout(); });
  }

  applyLoadout(fresh = false) {
    const h = this.hero, l = this.loadout;
    h.weapons = [...new Set(['rainbow', ...(l.weapons || [])])].filter((id) => WEAPONS.some((w) => w.id === id));
    h.weapon = h.weapons.includes(l.weapon) ? l.weapon : h.weapons[0];
    h.maxHealth = h.baseMax = l.maxHealth || 3;
    h.health = Math.min(Math.max(h.health, 1), h.maxHealth);
    if (fresh) h.health = h.maxHealth;
    this.trail.set(l.trail || null);
    this.gear.set(l.gear);
    this.powers.set(l.power);
    this.heroModel.setOutfit(this.gear.def, this.powers.def);
    this.heroModel.setHeldWeapon(h.weapon);
    this.hands.setWeapon(h.weapon);
    this.emitHud();
  }

  cycleWeapon(dir) {
    const h = this.hero;
    const i = h.weapons.indexOf(h.weapon);
    this.selectWeapon(h.weapons[(i + dir + h.weapons.length) % h.weapons.length]);
  }

  selectWeapon(id) {
    const h = this.hero;
    if (!h.weapons.includes(id)) return;
    h.weapon = id;
    this.loadout.weapon = id;
    this.heroModel.setHeldWeapon(id);
    this.hands.setWeapon(id);
    this.audio.play('tap');
    this.events.weapon?.(id);
    this.emitHud();
  }

  dropSparkles(e, stomped = false) {
    this.hero.sparkles += this.loadout.perks?.lucky ? 6 : 3;
    this.arcade.kill(e, stomped);
    this.audio.play('sparkle', { pitch: 5 });
    this.emitHud();
  }

  contacts() {
    const h = this.hero, level = this.level;
    // Enemies: stomp from above, otherwise get bumped.
    for (const e of this.enemies.list) {
      if (!e.alive || !touching(h, e, e.reach || 0)) continue;
      // Roped by the lasso (or otherwise tied up): can't hurt him while it's being hauled in.
      if ((e.harmlessUntil || 0) > this.time) continue;
      if (e.def.stompable && h.vy < -1 && h.y > e.y + e.h * 0.4) {
        const killed = this.enemies.hit(e, 2, null);
        if (killed) this.dropSparkles(e, true);
        this.arcade.stomp(e, killed);
        h.vy = this.input.held.jump ? 13 : 10.5;
        h.bounced = true;
        h.onGround = false;
        this.rig.shake(0.15);
      } else if (this.powers.active && this.powers.id === 'ninja') {
        // A ninja slices whatever runs into him instead of getting bumped.
        if (h.fireCooldown <= 0) this.fire();
      } else if (this.powers.burns()) {
        // Dragon fire, mech and smash bulk, phoenix flames: touching scribbles hurts them.
        if ((e.burnT || 0) <= 0) { e.burnT = 0.5; if (this.enemies.hit(e, 1, { x: e.x - h.x, z: e.z - h.z })) this.dropSparkles(e); }
      } else if (h.hurt <= 0 && !h.invisible) {
        const dx = h.x - e.x, dz = h.z - e.z, m = Math.hypot(dx, dz) || 1;
        this.hurt(1, { x: dx / m, z: dz / m });
      }
    }
    for (const e of this.enemies.list) if (e.burnT > 0) e.burnT -= STEP;
    // Toy pickups: new throwables, fuel and shields.
    for (const p of level.pickups || []) {
      if (p.taken || dist3(h.x, h.y + 0.9, h.z, p.x, p.y, p.z) > 1.5) continue;
      p.taken = true;
      p.mesh.visible = false;
      this.particles.burst(p.x, p.y, p.z, 20, ['#ffe14d', '#ffffff', '#7fe3f5'], 5);
      if (p.type === 'weapon') {
        if (!h.weapons.includes(p.value)) h.weapons.push(p.value);
        this.loadout.weapons = [...h.weapons];
        this.events.found?.(p.value);
        this.selectWeapon(p.value);
        this.audio.play('powerup');
        this.arcade.add(POINTS.toy, { at: p, grow: 1 });
        const w = byId(WEAPONS, p.value);
        this.events.toast?.(`New toy: ${w.icon} ${w.name}!`);
      } else if (p.type === 'fuel') { this.gear.fuel = 100; this.audio.play('heart'); this.events.toast?.('Gear fuel full!'); }
      else if (p.type === 'shield') { h.shield = 1; this.audio.play('powerup'); this.events.toast?.('Bubble shield!'); }
    }
    // Pickups.
    const hx = h.x, hy = h.y + 0.9, hz = h.z;
    const magnet = this.loadout.perks?.magnet ? 4.8 : this.rig.view === 'side' ? 0 : 2.4;
    for (const c of level.crayons) {
      if (c.taken) continue;
      if (dist3(hx, hy, hz, c.x, c.mesh.position.y, c.z) < 1.4) {
        c.taken = true;
        c.mesh.visible = false;
        h.crayons++;
        this.audio.play('crayon');
        this.arcade.add(POINTS.crayon, { at: { x: c.x, y: c.y + 1.2, z: c.z }, grow: 1, big: true, color: c.color });
        this.arcade.rumble(60, 0.6);
        this.particles.burst(c.x, c.y, c.z, 26, [c.color, '#ffffff', '#ffe14d'], 6);
        this.events.toast?.(`Crayon ${h.crayons} of ${level.crayons.length}!`);
        this.emitHud();
      }
    }
    for (const s of level.sparkles) {
      if (s.taken) continue;
      const d = dist3(hx, hy, hz, s.x, s.y, s.z);
      if (d < 1.15) {
        s.taken = true;
        h.sparkles++;
        this.arcade.star(s);
        this.particles.spawn(s.x, s.y, s.z, '#fff6b0', 0.9, 0.35);
        this.emitHud();
      } else if (d < magnet) {
        s.x = damp(s.x, hx, 6, STEP); s.y = damp(s.y, hy, 6, STEP); s.z = damp(s.z, hz, 6, STEP);
      }
    }
    for (const ht of level.hearts) {
      if (ht.taken || dist3(hx, hy, hz, ht.x, ht.y, ht.z) > 1.3) continue;
      if (h.health >= h.maxHealth) continue;
      ht.taken = true; ht.mesh.visible = false;
      h.health = Math.min(h.maxHealth, h.health + 1);
      this.audio.play('heart');
      this.emitHud();
    }
    for (const cp of level.checkpoints) {
      if (cp.on || Math.hypot(h.x - cp.x, h.z - cp.z) > 4.8 || Math.abs(h.y - cp.y) > 4) continue;
      // (not through a shut gate, or you'd come back on the far side of a boss you never beat)
      if (this.mech.gates.some((g) => !g.open && gateBetween(g.solid, h.x, h.z, cp.x, cp.z))) continue;
      level.checkpoints.forEach((c) => { if (c.index <= cp.index && !c.on) { c.on = true; c.flag.material = c.flag.material.clone(); c.flag.material.color.set('#ffe14d'); } });
      h.respawn = { x: cp.x, y: cp.y + 0.1, z: cp.z };
      this.audio.play('checkpoint');
      this.arcade.add(POINTS.checkpoint, { at: { x: cp.x, y: cp.y + 3, z: cp.z }, grow: 1 });
      this.particles.burst(cp.x, cp.y + 2.5, cp.z, 20, ['#ffe14d', '#ff6fae', '#4aa8ff']);
      this.events.toast?.('Checkpoint!');
    }
    if (level.exit && !this.finished && this.atDoor(h, level.exit)) this.finish();
  }

  // Home? In a chase he can't stop or turn round, so running (or bouncing) past beside the door
  // counts too: otherwise he'd run right by the house and off the end of the world.
  atDoor(h, e) {
    if (dist3(h.x, h.y, h.z, e.x, e.y, e.z) < e.r + 0.4) return true;
    if (VIEWS[h.zone?.view]?.control !== 'runner') return false;
    const f = forwardOf(h.zone.yaw), dx = h.x - e.x, dz = h.z - e.z, up = h.y - e.y;
    return Math.abs(dx * f.x + dz * f.z) < e.r && Math.abs(dx * f.z - dz * f.x) < 5 && up > -1 && up < 7;
  }

  checkZone() {
    const h = this.hero;
    const z = this.level.zoneAt(h.x, h.y + 0.8, h.z);
    if (!z || z === h.zone) return;
    const prevView = this.rig.view;
    h.zone = z;
    if (z.view === prevView && z.yaw === this.rig.zoneYaw) return;
    // Remember what the held stick meant in the old view.
    if (this.lastMapped) this.latch.capture(this.input.stick, this.lastMapped);
    if (z.view === 'first' || z.view === 'shoulder') h.heading = z.yaw;
    this.rig.setView(z.view, z.yaw);
    if (z.view === 'rail') { h.vy = Math.max(h.vy, 4); this.audio.play('bounce'); }
    this.audio.play('whoosh');
    this.events.view?.(VIEWS[z.view], false);
    this.events.music?.(z.view === 'rail' ? 'sky' : this.levelData.music);
  }

  hurt(amount, dir) {
    const h = this.hero;
    // Mid-dash (ninja slash, lance charge) the hero can't be hurt.
    if (h.hurt > 0 || h.guard > 0 || this.finished) return;
    // Riding something (a cable car, a mine cart, a gondola): it still hurts, but nothing
    // knocks you overboard.
    if (h.onGround && h.ground?.style === 'ride') dir = null;
    if (h.shield > 0) {
      // Shields (knight, mech, bubble pickup) pop instead of losing a heart.
      h.shield = 0; h.hurt = 1.2;
      this.audio.play('pop');
      this.particles.burst(h.x, h.y + 1, h.z, 24, ['#7fe3f5', '#ffffff'], 5);
      if (dir) { h.vx = dir.x * 7; h.vz = dir.z * 7; h.vy = 5; }
      this.emitHud();
      return;
    }
    h.health -= amount;
    h.hurt = 1.5;
    this.audio.play('hurt');
    this.rig.shake(0.35);
    this.arcade.hurt();
    if (dir) { h.vx = dir.x * 9; h.vz = dir.z * 9; h.vy = 7; }
    this.emitHud();
    if (h.health <= 0 && !this.powers.saves(h)) this.gameOver();
  }

  fall() {
    const h = this.hero;
    this.deaths++;
    h.health -= 1;
    this.arcade.hurt();
    this.audio.play(this.rig.view === 'rail' ? 'hurt' : 'splash');
    if (h.health <= 0) { h.health = 0; this.gameOver(); return; }
    this.respawnHero();
    this.emitHud();
  }

  // Turn gravity over (or back). Songs play backwards while you're upside down.
  flipGravity(h, dir = -(h.gravDir || 1)) {
    if ((h.gravDir || 1) === dir) return;
    h.gravDir = dir;
    h.onGround = false; h.ground = null; h.coyote = 0;
    h.vy = dir * -4; // a little push the new way
    this.audio.play('magic', { pitch: dir < 0 ? 4 : -2 });
    this.audio.songReverse?.(dir < 0);
    this.particles.burst(h.x, h.y + 0.85, h.z, 16, ['#ff8fc8', '#ffffff', '#7fe3f5'], 4);
  }

  respawnHero() {
    const h = this.hero;
    this.flipGravity(h, 1);
    h.planet = null; h.launch = null; h.planetUp = null; h.spin = 0; h.carryV = null;
    Object.assign(h, { x: h.respawn.x, y: h.respawn.y + 0.5, z: h.respawn.z, vx: 0, vy: 0, vz: 0, hurt: 1.5, onGround: false, floating: 0 });
    const z = this.level.zoneAt(h.x, h.y + 0.8, h.z);
    h.zone = z;
    if (z) {
      h.heading = z.yaw;
      h.yaw = z.yaw;
      // Cut straight to the flag. (Gliding back up from the pit he fell into would take the camera
      // through the inside of the ground, and the whole screen would go dark.)
      this.rig.snap();
      this.rig.setView(z.view, z.yaw);
      this.events.view?.(VIEWS[z.view], true);
    }
    this.latch.active = false;
    this.trail?.clear();
  }

  retry() {
    const h = this.hero;
    h.health = h.maxHealth;
    this.respawnHero();
    this.emitHud();
    this.setPaused(false);
  }

  gameOver() {
    this.hero.health = 0;
    this.emitHud();
    this.setPaused(true);
    this.events.gameover?.();
  }

  finish() {
    this.finished = true;
    const h = this.hero;
    this.level.exit.doorGlow.visible = true;
    this.audio.play('door');
    this.audio.jingle('win');
    this.particles.burst(h.x, h.y + 1.5, h.z, 60, ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'], 8);
    const crayons = h.crayons, totalCrayons = this.level.crayons.length;
    const tally = this.arcade.tally({ health: h.health, crayons, totalCrayons, deaths: this.deaths });
    setTimeout(() => this.events.complete?.({
      ...tally,
      crayons: h.crayons, totalCrayons: this.level.crayons.length,
      sparkles: h.sparkles, totalSparkles: this.level.sparkles.length, deaths: this.deaths,
    }), 1400);
  }

  emitHud() {
    if (this.quiet) return;
    const h = this.hero;
    this.events.hud?.({ health: h.health, maxHealth: h.maxHealth, crayons: h.crayons, totalCrayons: this.level.crayons.length, sparkles: h.sparkles,
      crayonColors: this.level.crayons.map((c) => (c.taken ? c.color : null)), shield: h.shield > 0,
      weapon: byId(WEAPONS, h.weapon, 'rainbow'), weapons: h.weapons });
  }

  // ---- Presentation ----------------------------------------------------------------------------
  visuals(dt) {
    const h = this.hero;
    if (!h) return;
    const boss = this.mech.boss;
    this.rig.wantZoom = boss?.awake && boss.alive && ['iso', 'shoulder', 'top'].includes(this.rig.view) ? 1.6 : 1;
    this.rig.watch = boss?.watch?.(h) || null;
    if (this.rig.watch) this.rig.watch.touch = this.input.lastDevice === 'touch';
    this.rig.update(dt, this.heroView(), this.level.solids);
    // (in a boss fight, scenery between the camera and the hero dissolves)
    sceneryNear.value = 0;
    if (this.rig.watchK > 0.01) {
      this.camera.updateMatrixWorld();
      const e = this.camera.matrixWorldInverse.elements, away = (x, y, z) => -(e[2] * x + e[6] * y + e[10] * z + e[14]), far = away(h.x, h.y + 0.8, h.z);
      sceneryNear.value = this.rig.watchK * Math.max(0, far - 5.5);
      for (const s of this.level.signs) s.visible = s.userData.arch.visible = this.rig.watchK < 0.4 || away(s.position.x, h.y, s.position.z) > far + 1;
    }
    const fp = this.rig.firstPerson > 0.5;
    this.underwaterCheck();
    const floorY = floorHeight(h.x, h.z, h.y + 0.1, this.level.solids);
    this.heroModel.update(dt, {
      x: h.x, y: h.y, z: h.z, yaw: h.yaw, speed: h.speed, onGround: h.onGround, vy: h.vy,
      hurt: h.hurt, visible: !fp, floorY, firing: h.firing, kicking: h.kicking,
      move: h.move, suit: this.powers.active ? this.powers.id : null, powerOn: this.powers.active,
      swingTo: this.gear.swing && this.gear.swing.shot >= 1 ? this.gear.swing : null,
      flying: (this.gear.def.id === 'flight' && this.gear.active && !h.onGround) || (this.gear.def.id === 'batwings' && this.gear.diving && !h.onGround),
      flyLean: ['shoulder', 'chase'].includes(this.rig.view) ? 0.8 : 1.15,
      swimming: h.swimming, sliding: h.sliding && h.onGround, sinking: h.sinking, upside: (h.gravDir || 1) < 0,
      planetUp: h.planetUp, planetFace: h.pFace, spin: h.spin,
      preferFront: ['iso', 'side'].includes(this.rig.view),
      fromAbove: this.rig.view === 'top' && !this.rig.transitioning,
    }, this.camera);
    this.suits.afterDraw();
    // The web line starts at the web shooter on his wrist (or the first-person hand).
    this.hands.swinging = !!this.gear.swing;
    this.hands.flying = this.gear.def.id === 'flight' && this.gear.active && !h.onGround;
    if (this.gear.def.id === 'web') {
      const hand = new THREE.Vector3();
      if (fp) { this.camera.updateMatrixWorld(); this.hands.right.getWorldPosition(hand); hand.y += 0.05; }
      else if (this.heroModel.webShooter) { this.heroModel.root.updateMatrixWorld(true); this.heroModel.webShooter.localToWorld(hand.set(0.115, -0.03, 0)); }
      else hand.set(h.x, h.y + 1.5, h.z);
      this.gear.drawWeb(hand, dt);
    } else if (this.gear.webMesh) this.gear.drawWeb(new THREE.Vector3(), dt);
    this.heroModel.updateOutfit(dt, {
      gearActive: this.gear.active, flap: this.gear.flap, covers: this.powers.covers, powerActive: this.powers.active,
      scale: this.powers.scale(), invisible: h.invisible, speed: h.speed,
    });
    this.hands.root.visible = fp;
    this.hands.setSuit(this.powers.active ? this.powers.id : null);
    this.events.meters?.(this.gear.hud(), this.powers.hud());
    if (fp) this.hands.update(dt, h.speed);
    this.particles.update(dt);
    this.arcade.update(dt);
    this.trail.update(dt, h, this.camera, fp || !!h.invisible);
    // Sun and shadows follow the hero.
    this.placeSun(h.x, h.y, h.z);
    this.level.sky.position.copy(this.camera.position);
    this.weather(dt);
  }

  // Rain, snow, embers and bubbles drift around the camera in worlds that have them.
  weather(dt) {
    const th = this.level.theme, c = this.camera.position, p = this.particles;
    const n = (rate) => Math.random() < rate * dt;
    // (never right in front of the lens, where one snowflake would fill the screen)
    const around = () => { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 13; return [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r]; };
    if (th.rain) for (let i = 0; i < 3; i++) if (n(30)) { const [x, z] = around(); p.spawn(x, c.y + 10, z, '#c9d8ff', 0.25, 1.2, -1, -16, 0); }
    if (th.snow && n(40)) { const [x, z] = around(); p.spawn(x, c.y + 8, z, '#ffffff', 0.35, 4, Math.sin(this.time || 0), -2, 0.3); }
    if (th.embers && n(25)) { const [x, z] = around(); p.spawn(x, c.y - 6, z, Math.random() < 0.5 ? '#ffa53a' : '#ff5e5e', 0.35, 3, 0, 3, 0); }
    if (th.bubbles && n(18)) { const [x, z] = around(); p.spawn(x, c.y - 6, z, '#e0fbff', 0.4, 3.5, 0, 2.2, 0); }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  // Underwater: when the camera dips below a water surface the world turns deep blue, light rays
  // shimmer on screen and the music goes muffled.
  underwaterCheck() {
    const c = this.camera.position, fog = this.scene.fog;
    // A little dead band, so a camera sitting right at the surface (or a tide lapping past it)
    // doesn't flick the underwater look on and off.
    const top = this.world.waterTop(c.x, c.z);
    const under = this.underwater ? c.y < top + 0.25 : c.y < top - 0.25;
    if (!this.fogAbove && fog) this.fogAbove = { color: fog.color.clone(), near: fog.near, far: fog.far };
    if (under === this.underwater) return;
    this.underwater = under;
    this.audio.setMuffle(under ? 1 : 0);
    this.events.underwater?.(under);
    if (!fog || !this.fogAbove) return;
    if (under) { fog.color.set(this.levelData.waterFog || '#1f78c8'); fog.near = 3; fog.far = Math.min(this.fogAbove.far, 70); }
    else { fog.color.copy(this.fogAbove.color); fog.near = this.fogAbove.near; fog.far = this.fogAbove.far; }
  }

  // Aim the sun (and its shadow box) at a point near the hero. The shadow box only ever moves in
  // whole shadow-pixel steps, seen from the sun, so shadow edges don't crawl and flicker as he
  // moves (most visible under the thin rainbow arches and around tree tops).
  placeSun(x, y, z) {
    const off = this.sunOffset ||= new THREE.Vector3(14, 30, 18);
    if (!this.sunBasis) {
      const d = off.clone().normalize().negate();
      const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, d).normalize();
      this.sunBasis = { right, up };
    }
    const { right, up } = this.sunBasis, cam = this.sun.shadow.camera;
    const texel = (cam.right - cam.left) / this.sun.shadow.mapSize.x;
    const p = new THREE.Vector3(x, y, z);
    const a = p.dot(right), b = p.dot(up);
    p.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).add(off);
  }
}

function approach(v, target, maxDelta) {
  if (v < target) return Math.min(target, v + maxDelta);
  return Math.max(target, v - maxDelta);
}

function dist3(ax, ay, az, bx, by, bz) { return Math.hypot(ax - bx, ay - by, az - bz); }
