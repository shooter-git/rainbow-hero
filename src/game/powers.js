// Power suits from the classic game. Press Power to switch one on for a while; while it's on,
// Throw uses the suit's own attack. Ninja, Mech, Chicken Pal and Knight cover the whole head
// while active (the original game's design); every other suit keeps the face showing.
import { POWERS, byId } from './catalog.js';
import { forwardOf } from '../core/math.js';
import { SUPER_NAMES } from './suits.js';

export class PowerController {
  constructor(game) {
    this.game = game;
    this.def = POWERS[0];
    this.reset();
  }

  reset() {
    this.active = false;
    this.timer = 0;       // seconds left while active
    this.recharge = 0;    // seconds until it can be used again
    this.phoenixUsed = false;
    this.orbT = 0;
  }

  set(id) { this.def = byId(POWERS, id, 'none'); this.reset(); }

  get id() { return this.def.id; }
  get covers() { return this.active && !!this.def.covers; }

  activate() {
    const g = this.game, h = g.hero, id = this.def.id;
    if (id === 'none') { g.events.toast?.('Pick a power suit on the title screen!'); return; }
    if (this.active) {
      // Pressing Power again while the suit is on: its super move, once per use.
      if (!this.superUsed && g.suits.superMove(id)) { this.superUsed = true; g.emitHud(); }
      return;
    }
    if (this.recharge > 0) { g.events.toast?.(`Power recharging… ${Math.ceil(this.recharge)}s`); return; }
    this.active = true;
    this.superUsed = false;
    this.timer = this.def.time;
    this.recharge = this.def.cooldown;
    h.baseMax ??= h.maxHealth;
    const f = forwardOf(h.yaw);
    switch (id) {
      case 'mech': h.maxHealth = Math.max(h.maxHealth, 6); h.health = Math.max(h.health, 6); h.shield = 1; break;
      case 'smash': h.maxHealth = 8; h.health = 8; break;
      case 'knight': h.maxHealth = Math.max(h.maxHealth, 4); h.health = Math.min(h.maxHealth, h.health + 1); h.shield = 1; break;
      case 'chef': h.health = Math.min(h.maxHealth, h.health + 1); break;
      case 'super': case 'phoenix': h.vy = 12; h.onGround = false; break;
      case 'bee': h.vy = Math.max(h.vy, 5); h.onGround = false; break;
      case 'ninja': case 'pirate': case 'donut': case 'boxer': case 'shark': h.vx += f.x * 8; h.vz += f.z * 8; break;
      default: break;
    }
    h.hurt = Math.max(h.hurt, 0.6);
    g.audio.play('powerup');
    g.particles.burst(h.x, h.y + 1, h.z, 30, ['#ffe14d', '#ffffff', '#ff6fae', '#7fe3f5'], 6);
    g.events.toast?.(`${this.def.name.toUpperCase()}! ${this.def.tip}`);
    const sup = SUPER_NAMES[id];
    if (sup) g.suits.later(2.4, () => { if (this.active && !this.superUsed) g.events.toast?.(`Press Power again for ${sup.toUpperCase()}!`); });
    g.emitHud();
  }

  end() {
    const h = this.game.hero;
    this.active = false;
    const base = h.baseMax ?? 3;
    h.maxHealth = base;
    h.health = Math.min(h.health, h.maxHealth);
    h.shield = 0;
    this.game.emitHud();
  }

  // Movement tweaks while active.
  speedMul() {
    if (!this.active) return 1;
    return { ninja: 1.35, donut: 1.25, boxer: 1.15, shark: 1.25, bucees: 1.15, mech: 0.85, smash: 0.9 }[this.def.id] || 1;
  }
  jumpMul() { return this.active && (this.def.id === 'super' || this.def.id === 'smash') ? 1.25 : 1; }
  gravityMul(h) { return this.active && this.def.id === 'bee' && !h.onGround ? 0.48 : 1; }
  scale() { return this.active ? ({ mech: 1.2, smash: 1.35 }[this.def.id] || 1) : 1; }
  // Touching enemies hurts them instead of the hero (dragon fire, mech/smash bulk, phoenix flames).
  burns() { return this.active && ['dragon', 'smash', 'mech', 'phoenix'].includes(this.def.id); }

  // Replace the throw while active with the suit's own move (see suits.js). Returns the
  // cooldown used, or 0 if no power attack.
  attack(o, yaw, target) {
    if (!this.active) return 0;
    return this.game.suits.attack(this.def.id, o, yaw, target);
  }

  // Per-step upkeep: timers, wizard orbs, mech landing stomps.
  step(dt, h, landedHard) {
    const g = this.game;
    if (this.recharge > 0) this.recharge = Math.max(0, this.recharge - dt);
    if (!this.active) return;
    this.timer -= dt;
    if (this.timer <= 0) { this.end(); return; }
    if (this.def.id === 'wizard') {
      this.orbT += dt;
      for (let i = 0; i < 3; i++) {
        const a = this.orbT * 3 + (i / 3) * Math.PI * 2;
        const ox = h.x + Math.cos(a) * 1.4, oz = h.z + Math.sin(a) * 1.4, oy = h.y + 1;
          for (const e of g.enemies.list) {
          if (e.alive && (e.orbHit || 0) <= 0 && Math.hypot(e.x - ox, e.z - oz) < 0.7 + e.hw && Math.abs(e.y + e.h / 2 - oy) < 1.2) {
            e.orbHit = 0.6;
            if (g.enemies.hit(e, 1, { x: 0, z: 0 })) g.dropSparkles(e);
          }
        }
      }
      for (const e of g.enemies.list) if (e.orbHit > 0) e.orbHit -= dt;
    }
    if (this.def.id === 'dragon' || this.def.id === 'phoenix') {
      if (Math.random() < 0.3) g.particles.spawn(h.x + (Math.random() - 0.5), h.y + 0.5 + Math.random(), h.z + (Math.random() - 0.5), Math.random() < 0.5 ? '#ffa53a' : '#ff5e5e', 0.4, 0.4, 0, 1.5, 0);
    }
    // Heavy landings stomp (the Smash ground pound makes its own bigger one).
    if ((this.def.id === 'mech' || this.def.id === 'smash') && landedHard && !g.suits.pound) {
      g.suits.impact(h.x, h.y, h.z, 2.8, 2, false);
    }
  }

  // Phoenix cloak: catch the hero once instead of losing the last heart.
  saves(h) {
    if (this.def.id !== 'phoenix' || this.phoenixUsed) return false;
    this.phoenixUsed = true;
    h.health = 2;
    h.hurt = 2;
    h.vy = 14;
    this.game.audio.play('powerup');
    this.game.particles.burst(h.x, h.y + 1, h.z, 50, ['#ffa53a', '#ffe14d', '#ff5e5e'], 8);
    this.game.events.toast?.('The phoenix saved you!');
    return true;
  }

  hud() {
    const d = this.def;
    return {
      id: d.id, icon: d.icon, name: d.name,
      active: this.active,
      superReady: this.active && !this.superUsed && !!SUPER_NAMES[d.id],
      left: this.active ? this.timer / d.time : 0,
      charge: d.id === 'none' ? 0 : this.active ? 1 : 1 - this.recharge / (d.cooldown || 1),
      seconds: this.active ? Math.ceil(this.timer) : Math.ceil(this.recharge),
    };
  }
}
