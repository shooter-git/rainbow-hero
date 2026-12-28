// Every enemy type: size, health, speed and behavior. Plain data so tests can read it.
// kind: walker (patrols the ground) or flyer (hovers, drifts toward the hero when close)
export const ENEMY_DEFS = {
  blob: { kind: 'walker', model: 'slime', hw: 0.5, h: 0.9, hd: 0.5, hp: 1, speed: 1.6, stompable: true, squishy: true },
  bigblob: { kind: 'walker', model: 'slime', hw: 0.8, h: 1.4, hd: 0.8, hp: 3, speed: 1.2, stompable: true, squishy: true, color: '#ff7a59', scale: 1.5 },
  bee: { kind: 'flyer', model: 'bee', hw: 0.45, h: 0.8, hd: 0.45, hp: 1, speed: 1.8, stompable: true, yOffset: 0.4 },
  crab: { kind: 'walker', model: 'crab', hw: 0.6, h: 0.8, hd: 0.6, hp: 2, speed: 2.4, stompable: true, scuttle: true },
  gear: { kind: 'walker', model: 'gearbot', hw: 0.55, h: 1.2, hd: 0.4, hp: 2, speed: 2.2, stompable: true, rolls: true },
  crystal: { kind: 'walker', model: 'crystal', hw: 0.45, h: 1.4, hd: 0.45, hp: 2, speed: 1.3, stompable: true, hops: true },
  jelly: { kind: 'flyer', model: 'jelly', hw: 0.5, h: 0.8, hd: 0.5, hp: 1, speed: 1.2, stompable: true, floaty: true },
  hopper: { kind: 'walker', ai: 'hopper', model: 'hopper', hw: 0.5, h: 0.9, hd: 0.5, hp: 1, speed: 2, stompable: true },
  plane: { kind: 'flyer', ai: 'patrol', model: 'plane', hw: 0.6, h: 0.5, hd: 0.5, hp: 1, speed: 3.5, stompable: true, range: 6 },
  turret: { kind: 'turret', model: 'turret', hw: 0.6, h: 1.1, hd: 0.6, hp: 3, speed: 0, stompable: true, shoots: { every: 2.4, speed: 7, color: '#ff6b5e' } },
  eraser: { kind: 'walker', ai: 'charger', model: 'eraser', hw: 0.6, h: 0.9, hd: 0.45, hp: 2, speed: 1.6, stompable: true },
  bat: { kind: 'flyer', ai: 'swoop', model: 'bat', hw: 0.5, h: 0.6, hd: 0.5, hp: 1, speed: 2.4, stompable: true },
  bomber: { kind: 'flyer', ai: 'bomber', model: 'bomber', hw: 0.7, h: 1.0, hd: 0.7, hp: 2, speed: 2.4, stompable: true, leash: 10 },
  ghost: { kind: 'flyer', ai: 'phase', model: 'ghost', hw: 0.55, h: 1.2, hd: 0.55, hp: 2, speed: 1.4, stompable: true },
  squid: { kind: 'flyer', model: 'squid', hw: 0.5, h: 1.0, hd: 0.5, hp: 2, speed: 1.3, stompable: true, floaty: true, shoots: { every: 3, speed: 6, color: '#5a3f8f' } },
  ember: { kind: 'walker', model: 'ember', hw: 0.45, h: 0.9, hd: 0.45, hp: 1, speed: 2.4, stompable: true, hops: true },
  taffy: { kind: 'walker', model: 'taffy', hw: 0.6, h: 0.9, hd: 0.6, hp: 2, speed: 1.2, stompable: true, squishy: true },
  vine: { kind: 'static', ai: 'snap', model: 'vine', hw: 0.5, h: 1.6, hd: 0.5, hp: 2, speed: 0, stompable: true },
  lace: { kind: 'walker', model: 'lace', hw: 0.5, h: 0.6, hd: 0.5, hp: 1, speed: 2, stompable: true, wiggle: true },
  snowman: { kind: 'static', model: 'snowman', hw: 0.6, h: 1.8, hd: 0.6, hp: 3, speed: 0, stompable: true, shoots: { every: 2.6, speed: 9, color: '#ffffff', arc: true } },
  crow: { kind: 'flyer', ai: 'swoop', model: 'crow', hw: 0.5, h: 0.6, hd: 0.5, hp: 1, speed: 2.6, stompable: true },
  moth: { kind: 'flyer', ai: 'erratic', model: 'moth', hw: 0.5, h: 0.6, hd: 0.5, hp: 1, speed: 2.6, stompable: true },
  roller: { kind: 'walker', ai: 'roller', model: 'roller', hw: 0.55, h: 1.1, hd: 0.55, hp: 2, speed: 1.5, stompable: true, range: 7 },
  shard: { kind: 'flyer', model: 'shard', hw: 0.45, h: 0.9, hd: 0.45, hp: 2, speed: 1.6, stompable: true, floaty: true, shoots: { every: 3.2, speed: 7, color: '#7fe3f5' } },
};
// Names from the classic game.
ENEMY_DEFS.slime = ENEMY_DEFS.blob;
ENEMY_DEFS.flyer = ENEMY_DEFS.plane;
