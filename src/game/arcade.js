// The arcade side of the game: points, combos and the punch behind every hit.
//
// Everything good he does scores. Do the next good thing before the combo clock runs out and the
// combo grows, and the bigger the combo, the more everything's worth (up to x8). Getting hurt halves
// it (it's a game for small children: they never lose it all). Hits freeze the picture for a blink,
// shake, buzz the phone or gamepad, and knock scribbles head over heels.
import { THREE } from '../engine/gfx.js';
import { gamepads } from '../host.js';

export const POINTS = { star: 10, scribble: 100, stomp: 150, crayon: 500, checkpoint: 200, toy: 250, bossHit: 20, bonk: 500, phase: 1000, boss: 5000 };
export const BONUS = { crayons: 2000, noHit: 3000, heart: 250 };
// How long a combo needs to be for each multiplier, and what it's called on the way up.
export const LADDER = [
  { at: 0, x: 1 }, { at: 2, x: 2, word: 'NICE!', color: '#62d66b' }, { at: 5, x: 3, word: 'GREAT!', color: '#4aa8ff' },
  { at: 9, x: 4, word: 'SUPER!', color: '#b76ef0' }, { at: 14, x: 5, word: 'AMAZING!', color: '#ff6fae' },
  { at: 20, x: 6, word: 'WOW!', color: '#ffa53a' }, { at: 28, x: 8, word: 'RAINBOW POWER!', color: '#ff5e5e' },
];
export const rungFor = (combo) => LADDER.filter((r) => combo >= r.at).pop();
export const timeBonus = (seconds) => Math.max(0, Math.round(300 - seconds)) * 10;
const CLOCK = 4.5; // seconds to keep a combo going
const SCALE = [0, 2, 4, 5, 7, 9, 11]; // stars collected in a row climb a major scale
const STOMPS = [null, null, 'DOUBLE!', 'TRIPLE!', 'QUADRUPLE!', 'BOING KING!'];
const RAINBOW = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
const v = new THREE.Vector3();
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Arcade {
  constructor(game) { this.game = game; this.rumbleOn = true; this.reset(); }

  reset() {
    Object.assign(this, { score: 0, combo: 0, clock: 0, best: 0, time: 0, noHit: true, chain: 0, starRun: 0, starT: 0, stomps: 0, stopT: 0, sent: '', second: -1 });
  }

  get rung() { return rungFor(this.combo); }
  get clockMax() { return CLOCK * (this.game.loadout.perks?.clock ? 1.6 : 1); }

  // ---- Points ------------------------------------------------------------------------------
  // `at` ({ x, y, z }) floats the points up from where they were won; `grow` adds to the combo.
  add(points, { at = null, grow = 0, big = false, color = null } = {}) {
    if (this.game.quiet || this.game.finished) return;
    const before = this.rung;
    this.combo += grow;
    this.best = Math.max(this.best, this.combo);
    this.clock = this.clockMax;
    const rung = this.rung, won = points * rung.x;
    this.score += won;
    if (at) this.popup(`+${won.toLocaleString('en-US')}`, at, big, color || rung.color);
    if (rung !== before && rung.x > before.x) {
      this.game.events.comboUp?.(rung);
      for (const [i, n] of [0, 4, 7, 12].entries()) this.later(i * 0.055, () => this.game.audio.play('chime', { pitch: n + rung.x, volume: 0.55 }));
      this.rumble(30, 0.4);
    }
  }
  later(t, fn) { (this.queue ||= []).push({ t, fn }); }

  // Points in the page's own text, over the picture: sharp, and it costs the 3D nothing.
  popup(text, at, big, color) {
    const cam = this.game.camera;
    v.set(at.x, at.y, at.z).project(cam);
    if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.92) return;
    this.game.events.points?.(text, (v.x + 1) / 2, (1 - v.y) / 2, big, color);
  }

  star(s) {
    // A run of stars plays up the scale; every fifth one in a row grows the combo.
    this.starRun = this.starT > 0 ? this.starRun + 1 : 0;
    this.starT = 1.3;
    const n = Math.min(this.starRun, 14);
    this.game.audio.play('sparkle', { pitch: SCALE[n % 7] + 12 * Math.floor(n / 7) - 3 });
    this.add(POINTS.star, { grow: this.starRun % 5 === 4 ? 1 : 0, at: this.starRun % 5 === 4 ? s : null });
  }
  kill(e, stomped = false) {
    if (stomped) return;
    this.add(POINTS.scribble * Math.max(1, e.def?.hp || 1), { at: { x: e.x, y: e.y + (e.h || 1) + 0.4, z: e.z }, grow: 1 });
    this.rumble(25, 0.35);
  }
  // Bouncing from one scribble to the next without landing is worth more every time.
  stomp(e, beaten) {
    const g = this.game, n = ++this.stomps, at = { x: e.x, y: e.y + (e.h || 1) + 0.5, z: e.z };
    this.stop(0.05);
    this.rumble(35, 0.5);
    this.impact(e.x, e.y + (e.h || 1), e.z, n > 1 ? 1.5 : 1.1);
    this.add(POINTS.stomp * n, { at, grow: beaten || n > 1 ? 1 : 0, big: n > 1 });
    g.audio.play('bounce', { pitch: Math.min(10, (n - 1) * 3) });
    if (n < 2) return;
    g.suits.wordT = 0;
    g.suits.word(STOMPS[Math.min(n, STOMPS.length - 1)], e.x, e.y + 2.6, e.z, RAINBOW[n % 6]);
    if (n >= 3) { g.hero.sparkles += 5; g.particles.burst(e.x, e.y + 1, e.z, 24, RAINBOW, 7); g.emitHud(); }
  }
  hurt() {
    this.noHit = false;
    if (this.combo > 1) this.game.audio.play('boop', { pitch: -2, volume: 0.7 });
    this.combo = Math.floor(this.combo / 2);
    this.starRun = 0;
    this.stop(0.07);
    this.rumble(90, 0.8);
  }

  // ---- Bosses ------------------------------------------------------------------------------
  bossHit(b, bonk, dizzy) {
    const at = { x: b.x, y: b.py + b.height * 0.8 * (b.slump || 1), z: b.z };
    if (bonk) {
      this.stop(dizzy ? 0.13 : 0.06);
      this.game.rig.zoomPunch(dizzy ? 0.7 : 0.3);
      this.rumble(dizzy ? 120 : 50, 1);
      this.impact(b.x, b.py + b.height * 0.5 * (b.slump || 1), b.z, dizzy ? 2.6 : 1.6);
      this.add(dizzy ? POINTS.bonk : POINTS.stomp, { at: { ...at, y: at.y + 1.6 }, grow: dizzy ? 2 : 1, big: true });
    } else { this.add(POINTS.bossHit); this.rumble(12, 0.2); }
  }
  bossPhase(b) { this.stop(0.18); this.rumble(200, 1); this.add(POINTS.phase, { at: { x: b.x, y: b.py + b.height, z: b.z }, grow: 1, big: true }); }
  bossBeaten(b) { this.stop(0.22); this.rumble(350, 1); this.add(POINTS.boss, { at: { x: b.x, y: b.py + b.height * 0.6, z: b.z }, grow: 3, big: true }); }

  // ---- Punch -------------------------------------------------------------------------------
  // The whole picture holds still for a blink. (Not too often, or a fast toy would make it stutter,
  // and not at all for anyone who has asked their device for less movement.)
  stop(seconds) {
    if (calm || this.stopT > 0) return;
    this.stopT = seconds + 0.2;
    this.game.freeze = Math.max(this.game.freeze || 0, seconds);
  }
  rumble(ms, strength = 0.5) {
    if (!this.rumbleOn || this.game.quiet) return;
    const device = this.game.input.lastDevice;
    if (device === 'gamepad') {
      for (const p of gamepads()) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.7 })?.catch?.(() => {});
    } else if (device === 'touch') { try { navigator.vibrate?.(ms); } catch { /* (not allowed here) */ } }
  }
  impact(x, y, z, size) {
    const s = this.game.suits, near = Math.min(1, (this.game.camera.position.distanceTo(v.set(x, y, z)) - 2) / 5);
    if (near < 0.15) return;
    s.star(x, y, z, size * near, '#ffe14d');
    s.ring(x, y, z, size * near, '#ffffff', 0.2);
  }
  // An ordinary throw lands on a scribble. (A suit's attacks bring their own fireworks.)
  onHit(e, ko, from) {
    const g = this.game;
    if (g.suits.juiceT > 0 || g.suits.superT > 0) return;
    e.squash = 1;
    if (!ko) return;
    this.stop(0.045);
    g.rig.shake(0.12);
    this.impact(e.x, e.y + e.h * 0.6, e.z, 1.4);
    if (!from) return; // (stomped flat)
    const side = g.rig.view === 'side', m = Math.hypot(from.x, from.z);
    const d = m > 0.01 ? { x: from.x / m, z: from.z / m } : { x: 1, z: 0 }, push = 4 + Math.random() * 3;
    e.fling = { vx: d.x * push, vy: 7 + Math.random() * 3, vz: side ? 0 : d.z * push, spin: [(Math.random() - 0.5) * 14, (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 6), (Math.random() - 0.5) * 14] };
  }

  // ---- Every frame (in game time: a frozen picture stops this clock too) -----------------------------------
  update(dt) {
    const g = this.game, h = g.hero;
    if (g.quiet || !h || g.finished) return;
    this.time += dt;
    const second = Math.max(0, Math.floor(this.time));
    if (second !== this.second) { this.second = second; g.events.second?.(second); }
    this.stopT = Math.max(0, this.stopT - dt);
    this.starT = Math.max(0, this.starT - dt);
    if (h.onGround) this.stomps = 0;
    if (this.queue?.length) { for (const q of this.queue) if ((q.t -= dt) <= 0) q.fn(); this.queue = this.queue.filter((q) => q.t > 0); }
    // The clock waits while the camera swoops, and runs slower in a boss fight.
    if (this.combo > 0 && !g.rig.transitioning) {
      this.clock -= dt * (g.mech.boss?.awake && g.mech.boss.alive ? 0.5 : 1);
      if (this.clock <= 0) { this.combo = 0; this.clock = 0; }
    }
    const x = this.rung.x, left = this.combo > 0 ? Math.round((this.clock / this.clockMax) * 50) / 50 : 0, key = `${this.score}/${x}/${left}`;
    if (key !== this.sent) { this.sent = key; g.events.score?.({ score: this.score, x, left, combo: this.combo, color: this.rung.color }); }
  }

  // What the finish screen counts up.
  tally(stats) {
    const parts = [['Points', this.score], ['Time bonus', timeBonus(this.time)], ['Hearts left', Math.max(0, stats.health) * BONUS.heart]];
    if (stats.crayons === stats.totalCrayons) parts.push(['All the crayons!', BONUS.crayons]);
    if (this.noHit && !stats.deaths) parts.push(['Not one bump!', BONUS.noHit]);
    return { parts, total: parts.reduce((a, [, n]) => a + n, 0), combo: this.best, seconds: Math.max(0, Math.floor(this.time)), noHit: this.noHit && !stats.deaths };
  }
}
