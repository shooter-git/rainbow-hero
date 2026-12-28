// Everything the hero can carry: throwables, movement gear and power suits.
// Pure data (no three.js) so it can be tested in Node. Unlocks follow the classic game:
// "progress" is how many worlds have been cleared (worlds are in the classic order).

// Throwable behaviors (all optional):
//   speed, dmg, cooldown (s), count + spread (radians fan), gravity (arc), homing, pierce,
//   returns (boomerang), bounce, roll (along the ground), explode (radius), stun (s), freeze (s),
//   pull / lift (radius), beam (instant ray), chain (jumps), swarm (little homing shots),
//   meteor (drops from above the target), cloud / puddle (lingering area), split (on hit),
//   melee (short range swing), heal (on catching a returning shot), wobble, erase (cancels enemy shots),
//   ricochet (bounces off walls n times), knock (extra knockback), trap (sits where it lands and
//   springs on the first scribble to come near)
export const WEAPONS = [
  { id: 'rainbow', name: 'Rainbow Blaster', icon: '🌈', role: 'Fast straight shots', cooldown: 0.22, speed: 21, dmg: 1 },
  { id: 'crayon', name: 'Crayon Boomerang', icon: '🖍', role: 'Comes back and erases shots', cooldown: 0.45, speed: 17, dmg: 1, returns: true, pierce: true, erase: true },
  { id: 'bubble', name: 'Bubble Wand', icon: '🫧', role: 'Floating stun bubbles', cooldown: 0.38, speed: 7, dmg: 1, stun: 2.2, float: true, life: 2.4 },
  { id: 'star', name: 'Star Cannon', icon: '⭐', role: 'Heavy star burst', cooldown: 0.65, speed: 18, dmg: 2, explode: 2.2 },
  { id: 'confetti', name: 'Confetti Cannon', icon: '🎉', role: 'Wide party spread', cooldown: 0.52, speed: 17, dmg: 1, count: 5, spread: 0.5, life: 0.6 },
  { id: 'banana', name: 'Banana Bazooka', icon: '🍌', role: 'Arcing blast', cooldown: 0.72, speed: 13, dmg: 2, gravity: 16, lift: 0.5, explode: 2.6 },
  { id: 'rocket', name: 'Doodle Rocket', icon: '🚀', role: 'Guided explosion', cooldown: 0.76, speed: 13, dmg: 2, homing: 5, explode: 2.4 },
  { id: 'vortex', name: 'Rainbow Vortex', icon: '🌀', role: 'Pulls enemies in', cooldown: 0.98, speed: 7, dmg: 1, pull: 5, pierce: true, life: 2.2 },
  { id: 'chicken', name: 'Chicken Cannon', icon: '🐔', role: 'Bouncing chickens', cooldown: 0.68, speed: 11, dmg: 1, gravity: 20, lift: 0.35, bounce: 3, count: 2, spread: 0.25 },
  { id: 'lightning', name: 'Lightning Marker', icon: '⚡', role: 'Quick chain zap', cooldown: 0.54, dmg: 1, chain: 3, range: 13 },
  { id: 'ducks', name: 'Duck Swarm', icon: '🦆', role: 'A roaming flock', cooldown: 0.88, speed: 9, dmg: 1, swarm: 5, homing: 3.5, life: 2.2 },
  { id: 'unicorn', name: 'Unicorn Mega Beam', icon: '🦄', role: 'Long piercing beam', cooldown: 1.15, dmg: 3, beam: 22 },
  { id: 'meteor', name: 'Meteor Crayon', icon: '☄️', role: 'Falls from the sky', cooldown: 1.25, dmg: 3, meteor: true, explode: 3 },
  { id: 'tornado', name: 'Scribble Tornado', icon: '🌪️', role: 'Lifts enemies', cooldown: 1.05, speed: 6, dmg: 1, lift: 0, liftEnemies: 3.5, pierce: true, stun: 1.5, life: 2.2 },
  { id: 'disco', name: 'Disco Doom Ball', icon: '🪩', role: 'Pulsing stun', cooldown: 1.45, speed: 10, dmg: 2, explode: 3.5, stun: 2.5 },
  { id: 'firework', name: 'Firework Fountain', icon: '🎆', role: 'Explosive shower', cooldown: 0.86, speed: 14, dmg: 1, gravity: 14, lift: 0.8, split: 6, explode: 1.6 },
  { id: 'gumball', name: 'Gumball Gatling', icon: '🟣', role: 'Rapid little shots', cooldown: 0.12, speed: 22, dmg: 1, size: 0.7, wobble: 0.08 },
  { id: 'melon', name: 'Watermelon Splitter', icon: '🍉', role: 'Splits on impact', cooldown: 0.74, speed: 15, dmg: 2, split: 4 },
  { id: 'piano', name: 'Piano Barrage', icon: '🎹', role: 'Stunning notes', cooldown: 0.62, speed: 14, dmg: 1, count: 3, spread: 0.18, stun: 1.2 },
  { id: 'yoyo', name: 'Hyper Yo-Yo', icon: '🪀', role: 'Pulls enemies closer', cooldown: 0.48, speed: 18, dmg: 1, returns: true, drag: true },
  { id: 'paint', name: 'Paint Splat Lobber', icon: '🎨', role: 'Leaves a paint puddle', cooldown: 0.56, speed: 12, dmg: 1, gravity: 18, lift: 0.5, puddle: 2.2 },
  { id: 'sneaker', name: 'Sneaker Kick', icon: '👟', role: 'Close range kick', cooldown: 0.46, dmg: 2, melee: 2.4, kick: true },
  { id: 'plane', name: 'Paper Plane', icon: '✈️', role: 'Gliding paper shot', cooldown: 0.34, speed: 11, dmg: 1, glide: true, life: 2.2 },
  { id: 'pop', name: 'Popsicle Pop', icon: '🍭', role: 'Freezing treat', cooldown: 0.52, speed: 16, dmg: 1, freeze: 2.5 },
  { id: 'horseshoe', name: 'Lucky Horseshoe', icon: '🧲', role: 'Hunts a new target', cooldown: 0.64, speed: 14, dmg: 1, homing: 7, retarget: 3, life: 2.4 },
  { id: 'pizza', name: 'Pizza Cutter', icon: '🍕', role: 'Rolling cutter', cooldown: 0.7, speed: 12, dmg: 2, roll: true, pierce: true, life: 1.8 },
  { id: 'glitter', name: 'Glitter Bomb', icon: '✨', role: 'Stun cloud', cooldown: 0.78, speed: 12, dmg: 1, gravity: 14, lift: 0.5, cloud: 3, stun: 2 },
  { id: 'feather', name: 'Feather Fan', icon: '🪶', role: 'Piercing fan', cooldown: 0.3, speed: 19, dmg: 1, count: 3, spread: 0.3, pierce: true, life: 0.8 },
  { id: 'lollipop', name: 'Lollipop Lob', icon: '🍬', role: 'Comes back with a heal', cooldown: 0.56, speed: 15, dmg: 1, returns: true, heal: true },
  // New toys (not from the classic game).
  { id: 'frisbee', name: 'Rainbow Frisbee', icon: '🥏', role: 'Bounces off walls', cooldown: 0.5, speed: 17, dmg: 1, pierce: true, ricochet: 4, life: 2.2, size: 1.4, tilt: 0.45 },
  { id: 'waterballoon', name: 'Water Balloon', icon: '💧', role: 'Splash and a slippery puddle', cooldown: 0.6, speed: 13, dmg: 2, gravity: 16, lift: 0.45, explode: 1.8, puddle: 1.7, puddleColor: '#39a9ff', blastColors: ['#39a9ff', '#bfefff', '#ffffff'], burstSound: 'splash' },
  { id: 'beachball', name: 'Beach Ball', icon: '🏐', role: 'Big bouncy knockback', cooldown: 0.7, speed: 12, dmg: 1, gravity: 14, lift: 0.35, bounce: 6, ricochet: 3, pierce: true, knock: 3.5, size: 1.5, life: 3 },
  { id: 'train', name: 'Toy Train', icon: '🚂', role: 'Chugs along the ground', cooldown: 0.8, speed: 9, dmg: 2, roll: true, rollH: 0.02, pierce: true, life: 2.6, spin: false, size: 1.9, trail: { colors: ['#ffffff', '#d9dde4', '#b8bec8'], size: 0.5, rate: 0.45, rise: 1.5 } },
  { id: 'nuggets', name: 'Beaver Nuggets', icon: '🍿', role: 'A bag that bursts into crunchy nuggets', cooldown: 0.62, speed: 13, dmg: 2, gravity: 16, lift: 0.45, explode: 1.6, split: 7, splitAs: 'nugget', bounce: 1, blastColors: ['#ffd23f', '#d9922e', '#e8302a', '#ffffff'], burstSound: 'crunch', size: 1.2 },
  { id: 'jackbox', name: 'Jack-in-the-Box', icon: '🎁', role: 'A trap that springs up', cooldown: 0.9, speed: 10, dmg: 3, gravity: 18, lift: 0.4, trap: { radius: 2.6, life: 8 }, keep: ['jack', 'lid'], size: 2 },
];

// Movement gear. `use`: 'hold' (hold the Gear button, uses fuel while held) or 'tap' (each tap costs `cost` fuel).
export const GEAR = [
  { id: 'trampoline', name: 'Trampoline Pack', icon: '🤸', use: 'tap', cost: 34, tip: 'Tap Gear on the ground for a giant bounce' },
  { id: 'jetpack', name: 'Jet Pack', icon: '🚀', use: 'hold', rate: 36, tip: 'Hold Gear to fly up' },
  { id: 'shoes', name: 'Invisible Shoes', icon: '👟', use: 'hold', rate: 16, feet: true, tip: 'Hold Gear to vanish and run fast' },
  { id: 'balloon', name: 'Balloon Bundle', icon: '🎈', use: 'hold', rate: 22, tip: 'Hold Gear to float up gently' },
  { id: 'wings', name: 'Paper Wings', icon: '🪁', use: 'hold', rate: 18, tip: 'Hold Gear in the air to glide' },
  { id: 'pogo', name: 'Pogo Stick', icon: '🪃', use: 'tap', cost: 14, tip: 'Tap Gear to boing, even in the air' },
  { id: 'skates', name: 'Rocket Skates', icon: '🛼', use: 'hold', rate: 24, feet: true, tip: 'Hold Gear to zoom' },
  { id: 'copter', name: 'Copter Beanie', icon: '🚁', use: 'hold', rate: 24, tip: 'Hold Gear to hover upward' },
  { id: 'web', name: 'Web Swing', icon: '🕸️', use: 'tap', cost: 16, tip: 'Tap Gear to swing forward' },
  { id: 'soap', name: 'Soap Bubble', icon: '🫧', use: 'hold', rate: 20, tip: 'Hold Gear to ride a bubble' },
  { id: 'flight', name: 'Super Flight', icon: '🦸', use: 'hold', rate: 14, tip: 'Hold Gear to fly! Hold Jump to climb, C or the right stick to dive.' },
  { id: 'springs', name: 'Spring Shoes', icon: '👟', use: 'tap', cost: 18, feet: true, tip: 'Tap Gear on the ground to spring' },
  { id: 'moonboots', name: 'Moon Boots', icon: '🥾', use: 'tap', cost: 10, feet: true, tip: 'Floaty jumps; tap Gear for a moon hop' },
  { id: 'hover', name: 'Hover Sneakers', icon: '👟', use: 'hold', rate: 20, feet: true, tip: 'Hold Gear to hover' },
  { id: 'bunny', name: 'Bunny Slippers', icon: '🐰', use: 'tap', cost: 14, feet: true, tip: 'Tap Gear to leap, twice more in the air' },
  { id: 'dash', name: 'Rainbow Sneakers', icon: '🌈', use: 'tap', cost: 16, feet: true, tip: 'Tap Gear to dash' },
  { id: 'butterfly', name: 'Butterfly Wings', icon: '🦋', use: 'hold', rate: 26, tip: 'Hold Gear in the air to flutter up' },
  { id: 'angel', name: 'Angel Wings', icon: '🪽', use: 'hold', rate: 12, tip: 'Hold Gear to rise slowly' },
  { id: 'batwings', name: 'Bat Wings', icon: '🦇', use: 'hold', rate: 10, tip: 'Hold Gear to dive, let go to swoop up' },
  { id: 'fairy', name: 'Fairy Wings', icon: '🧚', use: 'hold', rate: 14, tip: 'Hold Gear to hover in place' },
  { id: 'dragonfly', name: 'Dragonfly Wings', icon: '🪲', use: 'hold', rate: 22, tip: 'Hold Gear to buzz forward' },
  { id: 'beavertail', name: 'Beaver Tail Bounce', icon: '🦫', use: 'tap', cost: 22, tip: 'Tap Gear to boing off your tail, again in the air to flap; land with a THWAP!' },
];

// Power suits: press Power; it lasts `time` seconds, then recharges until `cooldown` has passed.
// `covers` = this costume covers the hero's whole head while active (the original game's design).
export const POWERS = [
  { id: 'none', name: 'No Power', icon: '✨' },
  { id: 'ninja', name: 'Slicing Ninja', icon: '🥷', time: 14, cooldown: 18.5, covers: true, tip: 'Throw to slice!' },
  { id: 'mech', name: 'Robot Mech Suit', icon: '🤖', time: 18, cooldown: 23, covers: true, tip: 'Throw to fire the cannon. Big landings stomp!' },
  { id: 'wizard', name: 'Wizard Hat', icon: '🧙', time: 15, cooldown: 20, tip: 'Spark orbs circle you. Throw a magic bolt!' },
  { id: 'dragon', name: 'Dragon Suit', icon: '🐉', time: 14, cooldown: 19, tip: 'Throw to breathe fire!' },
  { id: 'pirate', name: 'Pirate Coat', icon: '🏴‍☠️', time: 13, cooldown: 18, tip: 'Throw for a cannonball broadside!' },
  { id: 'donut', name: 'Donut Crew', icon: '🍩', time: 14, cooldown: 19, tip: 'Throw donuts! You run faster.' },
  { id: 'super', name: 'Super Kid', icon: '🦸', time: 14, cooldown: 18, tip: 'Super jumps! Throw for eye beams.' },
  { id: 'smash', name: 'Smash Suit', icon: '💚', time: 13, cooldown: 19, tip: 'You get huge! Throw to pound the ground.' },
  { id: 'disco', name: 'Disco Crown', icon: '🪩', time: 14, cooldown: 19, tip: 'Throw a mirror-ball blast!' },
  { id: 'flock', name: 'Chicken Pal', icon: '🐔', time: 13, cooldown: 18, covers: true, tip: 'Throw a little flock!' },
  { id: 'knight', name: 'Knight Armor', icon: '🛡️', time: 14, cooldown: 19, covers: true, tip: 'Throw the lance! Your shield stops a hit.' },
  { id: 'chef', name: 'Chef Hat', icon: '👨‍🍳', time: 14, cooldown: 18, tip: 'A warm bite heals you. Throw soup!' },
  { id: 'snow', name: 'Snow Coat', icon: '❄️', time: 14, cooldown: 19, tip: 'Throw snowballs that freeze!' },
  { id: 'bee', name: 'Bee Suit', icon: '🐝', time: 13, cooldown: 18, tip: 'You float! Throw a stinger dash.' },
  { id: 'phoenix', name: 'Phoenix Cloak', icon: '🔥', time: 12, cooldown: 20, tip: 'Throw fire feathers! It can save you once.' },
  { id: 'boxer', name: 'Boxing Gloves', icon: '🥊', time: 13, cooldown: 17, tip: 'Throw rapid punches!' },
  // New suits (not from the classic game).
  { id: 'artist', name: 'Paint Pal', icon: '🖌️', time: 14, cooldown: 18, tip: 'Throw to paint a rainbow stroke!' },
  { id: 'cowboy', name: 'Cowboy', icon: '🤠', time: 14, cooldown: 18, tip: 'Throw your lasso to rope scribbles!' },
  { id: 'magician', name: 'Magician', icon: '🎩', time: 14, cooldown: 18, tip: 'Throw magic playing cards!' },
  { id: 'rocker', name: 'Rock Star', icon: '🎸', time: 14, cooldown: 18, tip: 'Throw to strum a sound wave!' },
  { id: 'shark', name: 'Shark Attack', icon: '🦈', time: 13, cooldown: 18, tip: 'Throw a fin that chomps! You swim fast.' },
  { id: 'bucees', name: "Buc-ee's Elf", icon: '🦫', time: 15, cooldown: 18, tip: 'Throw a bouncy plush Buc-ee! Every third throw is a tail slap.' },
];

export const byId = (list, id, fallback = list[0]?.id) => list.find((x) => x.id === id) || list.find((x) => x.id === fallback) || list[0];

export function unlockedGear(progress, cheat = false) {
  if (cheat) return GEAR.map((g) => g.id);
  const ids = ['trampoline', 'beavertail'];
  if (progress >= 1) ids.push('jetpack');
  if (progress >= 2) ids.push('shoes');
  if (progress >= 5) ids.push('balloon');
  if (progress >= 7) ids.push('wings');
  if (progress >= 11) ids.push('pogo', 'skates', 'copter', 'web', 'soap', 'flight');
  if (progress >= 12) ids.push('springs', 'moonboots', 'hover');
  if (progress >= 13) ids.push('bunny', 'dash', 'butterfly');
  if (progress >= 14) ids.push('angel', 'batwings', 'fairy', 'dragonfly');
  return ids;
}

export function unlockedPowers(progress, cheat = false) {
  if (cheat) return POWERS.map((p) => p.id);
  const ids = ['none', 'bucees'];
  if (progress >= 3) ids.push('ninja');
  if (progress >= 4) ids.push('mech');
  if (progress >= 6) ids.push('wizard');
  if (progress >= 8) ids.push('dragon');
  if (progress >= 10) ids.push('pirate');
  if (progress >= 11) ids.push('donut', 'super', 'smash', 'disco', 'flock');
  if (progress >= 12) ids.push('knight', 'chef');
  if (progress >= 13) ids.push('snow', 'bee');
  if (progress >= 14) ids.push('phoenix', 'boxer');
  if (progress >= 5) ids.push('artist');
  if (progress >= 7) ids.push('cowboy');
  if (progress >= 9) ids.push('magician');
  if (progress >= 12) ids.push('rocker');
  if (progress >= 15) ids.push('shark');
  return ids;
}

// Throwables handed out just for reaching a world (on top of the ones found as pickups).
export function startingWeapons(worldIndex) {
  const ids = ['rainbow', 'nuggets'];
  const add = [[1, 'crayon'], [2, 'bubble'], [4, 'star'], [5, 'ducks'], [6, 'firework'], [8, 'piano'], [10, 'paint'], [12, 'sneaker'], [13, 'feather'], [14, 'pop'], [15, 'pizza'],
    [3, 'frisbee'], [7, 'waterballoon'], [9, 'beachball'], [11, 'train'], [16, 'jackbox']];
  for (const [n, id] of add) if (worldIndex >= n) ids.push(id);
  return ids;
}
