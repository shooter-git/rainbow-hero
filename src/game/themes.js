// Per-world palettes. Surface styles: each platform style has a top ("cap") and a body color.
export const THEMES = {
  meadow: {
    sky: ['#5fb8ff', '#c9f0ff', '#e8fbff'],
    fog: '#cdefff', fogNear: 45, fogFar: 170,
    sun: '#fff4d6', sunIntensity: 2.3, ambient: ['#dff4ff', '#7fbf7a', 1.3],
    water: '#4aa8e8',
    styles: {
      grass: { cap: '#5cc65a', body: '#c98a57' },
      stone: { cap: '#b5b0d6', body: '#8f89b3' },
      wood: { cap: '#f2a65a', body: '#d98a45' },
      cloud: { cap: '#ffffff', body: '#eef4ff' },
      hedge: { cap: '#4db35a', body: '#3d9a4c' },
      cardboard: { cap: '#e6c290', body: '#d4a86e' },
      candy: { cap: '#ff8fc8', body: '#ffd1e8' },
      rail: { cap: '#ff6fae', body: '#fff4fa' },
      path: { cap: '#f4d58d', body: '#c98a57' },
    },
    scatter: ['tree', 'bush', 'flower', 'flower', 'tulip', 'rock', 'mushroom'],
  },
  canyon: {
    sky: ['#ff9e6b', '#ffe1b3', '#ffeccc'],
    fog: '#ffe3c2', fogNear: 45, fogFar: 180,
    sun: '#fff0d0', sunIntensity: 2.4, ambient: ['#ffe9d6', '#c98a57', 1.25],
    water: '#3fb4c9',
    styles: {
      grass: { cap: '#f2c46d', body: '#d9825b' },
      stone: { cap: '#e59866', body: '#b8653f' },
      wood: { cap: '#c98a4b', body: '#a0663a' },
      cloud: { cap: '#fff6e6', body: '#ffe9cf' },
      hedge: { cap: '#e59866', body: '#c46f4a' },
      cardboard: { cap: '#e6c290', body: '#d4a86e' },
      rail: { cap: '#8a5a3a', body: '#c98a4b' },
      path: { cap: '#f7d9a0', body: '#d9825b' },
      candy: { cap: '#ff8fc8', body: '#ffd1e8' },
    },
    scatter: ['cactus', 'cactus', 'rock', 'barrel', 'tumbleweed', 'rock'],
    scatterDensity: 0.7,
  },
  city: {
    sky: ['#1a1446', '#5b3c8f', '#2a1e5c'],
    stars: 500,
    fog: '#4a3a8a', fogNear: 45, fogFar: 170,
    sun: '#e6dcff', sunIntensity: 2.0, ambient: ['#b3a6ff', '#5a4a9e', 1.9],
    scatterDensity: 0.3,
    water: '#2a3a8f',
    styles: {
      grass: { cap: '#6a70c8', body: '#3b3d7a' },
      stone: { cap: '#ff6fae', body: '#a04a8e' },
      wood: { cap: '#53e4df', body: '#2d8f9a' },
      cloud: { cap: '#ffe98a', body: '#e0c050' },
      hedge: { cap: '#8f7fff', body: '#5a4bc0' },
      cardboard: { cap: '#ff8fc8', body: '#8d80e8' },
      rail: { cap: '#ffe14d', body: '#3b3d7a' },
      path: { cap: '#8e93e0', body: '#3b3d7a' },
      candy: { cap: '#ff8fc8', body: '#ffd1e8' },
    },
    scatter: ['streetlamp', 'trafficCone', 'trafficCone', 'bush'],
  },
  space: {
    sky: ['#0d0b2e', '#3a2f7a', '#1c1650'],
    stars: 1400,
    fog: '#2a2366', fogNear: 55, fogFar: 220,
    sun: '#e8e0ff', sunIntensity: 1.9, ambient: ['#b8a8ff', '#4a3f8f', 1.35],
    water: '#3b2f86',
    styles: {
      grass: { cap: '#d3dcf7', body: '#7c86b8' },
      stone: { cap: '#7fe3f5', body: '#5a8cf0' },
      wood: { cap: '#ffc94d', body: '#c98a2b' },
      cloud: { cap: '#fffbe6', body: '#e8dcff' },
      hedge: { cap: '#a78bff', body: '#6f5acf' },
      cardboard: { cap: '#9d98c9', body: '#6f6a9a' },
      rail: { cap: '#ffe14d', body: '#6f6a9a' },
      path: { cap: '#e6ecff', body: '#7c86b8' },
      candy: { cap: '#ff8fc8', body: '#ffd1e8' },
    },
    scatter: ['crystals', 'moonRock', 'moonRock', 'crystals'],
  },
};

// Worlds from the classic game. `styles` only needs the surfaces a world uses; missing ones fall
// back to the meadow palette.
const W = (sky, fog, sun, ambient, water, styles, scatter, more = {}) => ({
  sky, fog, fogNear: 45, fogFar: 180, sun, sunIntensity: 2.2, ambient, water, styles, scatter, ...more,
});

Object.assign(THEMES, {
  moon: W(['#1b1a4a', '#56509a', '#2a2566'], '#4c4690', '#eeeaff', ['#c9c2ff', '#6a63a8', 1.6], '#2f2a70', {
    grass: { cap: '#e3e0f5', body: '#8f8ab8' }, stone: { cap: '#c9c2ff', body: '#7f79b0' }, cloud: { cap: '#fffbe6', body: '#e8dcff' },
    wood: { cap: '#ffc94d', body: '#c98a2b' }, path: { cap: '#f0eeff', body: '#8f8ab8' }, rail: { cap: '#ffe14d', body: '#8f8ab8' },
  }, ['moonRock', 'moonRock', 'crystals'], { stars: 1200, sunIntensity: 1.9 }),
  storm: W(['#5b6c8f', '#b8c4dc', '#9aa8c4'], '#aab6cf', '#f4f6ff', ['#dfe6ff', '#6f7f9f', 1.5], '#3d4f7a', {
    grass: { cap: '#fdfbf2', body: '#c9d3e8' }, stone: { cap: '#8fa1c9', body: '#5f6f96' }, cloud: { cap: '#ffffff', body: '#dfe6f5' },
    wood: { cap: '#4a6fd6', body: '#2f4fa6' }, path: { cap: '#f5f7ff', body: '#c9d3e8' }, rail: { cap: '#e8453c', body: '#c9d3e8' },
  }, ['rock', 'bush'], { rain: true, sunIntensity: 1.6 }),
  castle: W(['#6d5ba8', '#d8c8ff', '#b8a8e8'], '#cbbdf0', '#fff0d8', ['#efe6ff', '#8a7fb0', 1.4], '#4a58a8', {
    grass: { cap: '#9d9ab8', body: '#6f6c8f' }, stone: { cap: '#c9c6de', body: '#8f8cab' }, cloud: { cap: '#ffffff', body: '#eef4ff' },
    wood: { cap: '#b8733a', body: '#8a5a3a' }, hedge: { cap: '#5a4bc0', body: '#40358f' }, cardboard: { cap: '#c9c6de', body: '#8f8cab' },
    path: { cap: '#e0dcf0', body: '#6f6c8f' }, rail: { cap: '#ffd23f', body: '#6f6c8f' },
  }, ['castleTower', 'banner', 'torch', 'rock']),
  ocean: W(['#3fb8e8', '#bff3ff', '#8fe0f5'], '#a8ecff', '#ffffff', ['#e0fbff', '#4fb8c8', 1.4], '#2f9fd8', {
    grass: { cap: '#f7e3b0', body: '#e0b87a' }, stone: { cap: '#7fe3d8', body: '#3fb4a8' }, cloud: { cap: '#ffffff', body: '#e8fbff' },
    wood: { cap: '#c98a4b', body: '#8a5a3a' }, path: { cap: '#fff0c9', body: '#e0b87a' }, rail: { cap: '#ff8fc8', body: '#fff4fa' },
  }, ['coral', 'seaweed', 'shell', 'rock'], { bubbles: true }),
  volcano: W(['#5a2a3a', '#ff9a6b', '#ffcf9a'], '#ffb38a', '#fff0d0', ['#ffd6c0', '#8a3a2a', 1.4], '#ff6a1a', {
    grass: { cap: '#6a5a5f', body: '#3f3438' }, stone: { cap: '#8a7a7f', body: '#4f4448' }, cloud: { cap: '#ffe0c9', body: '#ffc9a8' },
    wood: { cap: '#8a5a3a', body: '#5a3a2a' }, path: { cap: '#9a8a8f', body: '#3f3438' }, rail: { cap: '#ffb400', body: '#3f3438' },
  }, ['volcanoRock', 'charredTree', 'volcanoRock'], { embers: true, lavaSea: true }),
  candy: W(['#ff9ee6', '#ffe0f5', '#ffd1ec'], '#ffe0f5', '#fffaf0', ['#fff0fa', '#ff9ed0', 1.4], '#b8f0ff', {
    grass: { cap: '#ff8fc8', body: '#fff0f8' }, stone: { cap: '#8fe0ff', body: '#5ac0ea' }, cloud: { cap: '#ffffff', body: '#fff0f8' },
    wood: { cap: '#8a5a3a', body: '#6a3f2a' }, candy: { cap: '#ff8fc8', body: '#ffd1e8' }, path: { cap: '#fff4a8', body: '#ffd1e8' },
    rail: { cap: '#ff4f7b', body: '#ffffff' },
  }, ['lollipopTree', 'candyCane', 'gumdrop', 'cupcake'], { stars: 300 }),
  haunted: W(['#2a1f3f', '#6a5a8f', '#3f3060'], '#5a4a7f', '#e6d8ff', ['#b8a8e8', '#4a3a6a', 1.6], '#2a2244', {
    grass: { cap: '#8a6f5a', body: '#5a4638' }, stone: { cap: '#8f8aab', body: '#5f5a7a' }, cloud: { cap: '#e8dcff', body: '#c9b8f0' },
    wood: { cap: '#a0784f', body: '#6a4a30' }, cardboard: { cap: '#b8946a', body: '#8a6a48' }, path: { cap: '#9a7f68', body: '#5a4638' },
    rail: { cap: '#ffe14d', body: '#5a4638' },
  }, ['atticLamp', 'trunk', 'rockingChair', 'cobweb'], { stars: 200, sunIntensity: 1.7 }),
  jungle: W(['#3fae8f', '#c9f5d8', '#9fe0b8'], '#b8f0cf', '#fffbe0', ['#e6ffe8', '#3f8f5a', 1.4], '#3fb4a8', {
    grass: { cap: '#3fb45a', body: '#8a5a3a' }, stone: { cap: '#8fb89f', body: '#5f8a6f' }, cloud: { cap: '#ffffff', body: '#e8fff0' },
    wood: { cap: '#c98a4b', body: '#8a5a3a' }, hedge: { cap: '#2f9e4f', body: '#1f7a3a' }, path: { cap: '#d9c08a', body: '#8a5a3a' },
    rail: { cap: '#ffd23f', body: '#8a5a3a' }, temple: { cap: '#c2b793', body: '#948b6f' }, sand: { cap: '#f2dca0', body: '#c9a86a' },
  }, ['palm', 'fern', 'bigLeaf', 'bush']),
  cosmos: W(['#0a0820', '#40287a', '#1a1040'], '#2a1a5a', '#f0e0ff', ['#d0b8ff', '#40306a', 1.5], '#1a1450', {
    grass: { cap: '#ff8fc8', body: '#7a4ab8' }, stone: { cap: '#7fe3f5', body: '#4a6ad0' }, cloud: { cap: '#fffbe6', body: '#e8dcff' },
    wood: { cap: '#ffc94d', body: '#c98a2b' }, path: { cap: '#ffe98a', body: '#7a4ab8' }, rail: { cap: '#ffe14d', body: '#7a4ab8' },
  }, ['crystals', 'moonRock'], { stars: 1800, sunIntensity: 1.8 }),
  shoebox: W(['#7fc8ff', '#e0f3ff', '#c9e8ff'], '#d8efff', '#fffaf0', ['#fff8f0', '#c8a878', 1.35], '#6fb8e8', {
    grass: { cap: '#e6c290', body: '#c49a62' }, stone: { cap: '#f2f2f2', body: '#c9c9c9' }, cloud: { cap: '#ffffff', body: '#f0f0f0' },
    wood: { cap: '#e8453c', body: '#b8302a' }, cardboard: { cap: '#e6c290', body: '#c49a62' }, path: { cap: '#fff4dd', body: '#c49a62' },
    rail: { cap: '#2f7fe0', body: '#ffffff' },
  }, ['shoebox', 'sneaker', 'spool']),
  garden: W(['#8fe0c9', '#e8fff5', '#c9f5e0'], '#dcfff0', '#fffbe8', ['#f0fff6', '#6fbf8a', 1.4], '#6fd0c0', {
    grass: { cap: '#6fd86a', body: '#b8845a' }, stone: { cap: '#dff5ff', body: '#a8d8e8' }, cloud: { cap: '#ffffff', body: '#f0fff8' },
    wood: { cap: '#e8a860', body: '#b8784a' }, hedge: { cap: '#4db35a', body: '#3d9a4c' }, path: { cap: '#f4e0b0', body: '#b8845a' },
    rail: { cap: '#ff8fc8', body: '#ffffff' },
  }, ['bigFlower', 'pottedPlant', 'flower', 'tulip', 'butterfly', 'wateringCan'], { glasshouse: true }),
  ice: W(['#8fc8ff', '#eaf6ff', '#d0ecff'], '#e0f2ff', '#ffffff', ['#f0f8ff', '#8fb8d8', 1.45], '#8fd8ff', {
    grass: { cap: '#ffffff', body: '#b8d8f0' }, stone: { cap: '#bff3ff', body: '#7fc8e8' }, cloud: { cap: '#ffffff', body: '#eaf6ff' },
    wood: { cap: '#ff8fc8', body: '#e0609a' }, path: { cap: '#f5fbff', body: '#b8d8f0' }, rail: { cap: '#e8453c', body: '#ffffff' },
  }, ['snowyPine', 'iceCrystal', 'igloo', 'snowyPine'], { snow: true }),
  parade: W(['#5fb8ff', '#fff0c9', '#ffe0a8'], '#fff0d0', '#fffaf0', ['#fff8f0', '#e0a860', 1.4], '#5fb8ff', {
    grass: { cap: '#ff6b5e', body: '#ffd1a8' }, stone: { cap: '#ffd23f', body: '#e0a82a' }, cloud: { cap: '#ffffff', body: '#fff4e8' },
    wood: { cap: '#2f7fe0', body: '#1f5fb0' }, path: { cap: '#fff4dd', body: '#ffd1a8' }, candy: { cap: '#ff8fc8', body: '#ffd1e8' },
    rail: { cap: '#62d66b', body: '#ffffff' },
  }, ['balloon', 'paradeDrum', 'flagPole', 'balloon']),
  clockwork: W(['#c98a4b', '#ffe8c0', '#f5d8a0'], '#f5e0b8', '#fff4e0', ['#fff4e0', '#a8784a', 1.4], '#4a8ac8', {
    grass: { cap: '#c9a36b', body: '#8a6a48' }, stone: { cap: '#e0c890', body: '#b8984a' }, cloud: { cap: '#fff8e8', body: '#f0e0c0' },
    wood: { cap: '#b8733a', body: '#8a5a3a' }, path: { cap: '#f0dcb0', body: '#8a6a48' }, rail: { cap: '#ffd23f', body: '#8a6a48' },
  }, ['bigGear', 'clockTower', 'lamp'], {}),
  crystal: W(['#2a2f6a', '#6a78c8', '#3a4090'], '#4a5aa0', '#e0f0ff', ['#b8d0ff', '#3a4a8a', 1.55], '#3a4aa8', {
    grass: { cap: '#8f9ad8', body: '#4a5098' }, stone: { cap: '#7fe3f5', body: '#4a8cd0' }, cloud: { cap: '#e8f8ff', body: '#c9e8ff' },
    wood: { cap: '#a78bff', body: '#6f5acf' }, path: { cap: '#b8c0f0', body: '#4a5098' }, rail: { cap: '#ffe14d', body: '#4a5098' },
  }, ['crystals', 'caveMushroom', 'stalagmite', 'crystals'], { stars: 400, sunIntensity: 1.8 }),
});

// Around the World.
Object.assign(THEMES, {
  pinball: W(['#1a0b3a', '#6a2a9a', '#2a1060'], '#3a1a6a', '#fff0ff', ['#ffd8ff', '#4a2a8a', 1.6], '#2a1a5a', {
    grass: { cap: '#2f5fd0', body: '#1f3f9a' }, stone: { cap: '#ff4f9a', body: '#b82a6a' }, wood: { cap: '#ffe14d', body: '#e0a82a' },
    cloud: { cap: '#ffffff', body: '#e8dcff' }, rail: { cap: '#ff4f9a', body: '#ffffff' }, path: { cap: '#7fe3f5', body: '#2f5fd0' },
    hedge: { cap: '#62d66b', body: '#3f9a4f' }, cardboard: { cap: '#b76ef0', body: '#7a3ab8' },
  }, ['neonStar'], { stars: 900, sunIntensity: 1.7, scatterDensity: 0.2 }),
  saturn: W(['#05041a', '#1f1650', '#0d0a30'], '#1a1448', '#fff4e0', ['#e0d8ff', '#3a2f6a', 1.6], '#1a1450', {
    grass: { cap: '#f2d59a', body: '#c9a36b' }, stone: { cap: '#b5c9ff', body: '#7a8ad8' }, cloud: { cap: '#fffbe6', body: '#e8dcff' },
    wood: { cap: '#ffc94d', body: '#c98a2b' }, path: { cap: '#f0e8ff', body: '#9d98c9' }, rail: { cap: '#ffe14d', body: '#6f6a9a' },
  }, ['crystals', 'moonRock'], { stars: 2200, sunIntensity: 1.9, fogNear: 80, fogFar: 320 }),
  reef: W(['#0f5fa8', '#39a9e8', '#1f7fc8'], '#2f8fd8', '#e8fbff', ['#c9f5ff', '#1f6fa8', 1.6], '#1f78c8', {
    grass: { cap: '#f2dca0', body: '#d9b87a' }, stone: { cap: '#ff9ec8', body: '#d86a9a' }, cloud: { cap: '#ffffff', body: '#e8fbff' },
    wood: { cap: '#8a5a36', body: '#5a3a22' }, path: { cap: '#fff0c9', body: '#d9b87a' }, rail: { cap: '#ffe14d', body: '#fff4fa' },
    hedge: { cap: '#62d6a0', body: '#3f9a7a' },
  }, ['coral', 'seaweed', 'shell', 'coral', 'seaweed'], { bubbles: true, fogNear: 25, fogFar: 110, sunIntensity: 1.6 }),
  venice: W(['#ff9a6b', '#ffe0b8', '#ffd0a0'], '#ffe3c2', '#fff0d0', ['#fff0e0', '#c98a6a', 1.4], '#3fb4a8', {
    grass: { cap: '#e8c89a', body: '#c9a06b' }, stone: { cap: '#f4e8d8', body: '#c9b8a0' }, wood: { cap: '#8a5a36', body: '#5a3a22' },
    cloud: { cap: '#ffffff', body: '#fff4e8' }, path: { cap: '#f2e2c9', body: '#c9a06b' }, rail: { cap: '#ffffff', body: '#e8d8c0' },
    brick: { cap: '#e8736a', body: '#c9553a' },
  }, ['venicePole'], { scatterDensity: 0.15 }),
  // A polar night, so the southern lights glow.
  // Buc-ee's Christmas: a snowy Texas evening, the sky going orange at the horizon, in Buc-ee red
  // and yellow.
  bucees: W(['#26306e', '#ff9e7a', '#ffd0a0'], '#f3c2a8', '#ffe8cc', ['#ffe8d6', '#6a5a8f', 1.45], '#3a5a9a', {
    grass: { cap: '#f4f7fb', body: '#c9d4e2' }, path: { cap: '#4b505c', body: '#2f333b' }, stone: { cap: '#e3262a', body: '#a01c1f' },
    wood: { cap: '#ffd23f', body: '#c9a12a' }, cloud: { cap: '#ffffff', body: '#eef2f8' }, rail: { cap: '#e3262a', body: '#ffffff' },
    candy: { cap: '#ffffff', body: '#e3262a' },
  }, ['snowyPine', 'snowyPine', 'pine'], { snow: true, stars: 500, scatterDensity: 0.45, sunIntensity: 1.9 }),
  // Candy Cane Lane: Christmas night, icing on gingerbread.
  gingerbread: W(['#141a4e', '#5a4fa8', '#33307a'], '#5a5aa8', '#fff0dc', ['#dfe2ff', '#6a5fa8', 1.7], '#26306e', {
    grass: { cap: '#dde3fb', body: '#b5733c' }, path: { cap: '#e9d3f2', body: '#b5733c' }, stone: { cap: '#ff5a6a', body: '#ffffff' },
    candy: { cap: '#ffffff', body: '#ff5a6a' }, wood: { cap: '#ffffff', body: '#c9824a' }, cloud: { cap: '#ffffff', body: '#e4e9ff' },
    rail: { cap: '#ffffff', body: '#ff5a6a' },
  }, ['snowyPine', 'gumdrop', 'candyCane'], { snow: true, stars: 900, scatterDensity: 0.35, sunIntensity: 1.9, fogNear: 60, fogFar: 210 }),
  polar: W(['#070f33', '#23407f', '#16295e'], '#3a5a9a', '#dfe8ff', ['#cfe0ff', '#3f548f', 1.55], '#1f3f8a', {
    grass: { cap: '#ffffff', body: '#c9e4f5' }, stone: { cap: '#bff3ff', body: '#7fc8e8' }, cloud: { cap: '#ffffff', body: '#eaf6ff' },
    wood: { cap: '#e8453c', body: '#b8302a' }, path: { cap: '#f5fbff', body: '#c9e4f5' }, rail: { cap: '#ff8fc8', body: '#ffffff' },
  }, ['iceCrystal', 'igloo', 'iceberg'], { snow: true, stars: 900, scatterDensity: 0.4, sunIntensity: 1.7, fogNear: 60, fogFar: 220 }),
  skyworld: W(['#ffb8e0', '#fff0fa', '#ffe0f0'], '#ffe8f5', '#fffaf0', ['#fff4fa', '#e0a8d8', 1.45], '#b8e8ff', {
    grass: { cap: '#ffffff', body: '#f0e8ff' }, stone: { cap: '#ffd8f0', body: '#e8a8d0' }, cloud: { cap: '#ffffff', body: '#f4f0ff' },
    wood: { cap: '#ffe14d', body: '#e0a82a' }, path: { cap: '#fff4a8', body: '#f0e8ff' }, rail: { cap: '#b76ef0', body: '#ffffff' },
    candy: { cap: '#ff8fc8', body: '#ffd1e8' },
  }, ['balloon'], { stars: 200, scatterDensity: 0.1 }),
  kitchen: W(['#ffe8c0', '#fff8e8', '#fff0d0'], '#fff4e0', '#fffaf0', ['#fffaf0', '#d8b890', 1.35], '#ffffff', {
    grass: { cap: '#f0e6d8', body: '#c9b8a0' }, stone: { cap: '#ffffff', body: '#dfe6ee' }, wood: { cap: '#e0a860', body: '#b8784a' },
    cloud: { cap: '#ffffff', body: '#f5f5f5' }, path: { cap: '#fff4dd', body: '#c9b8a0' }, rail: { cap: '#4aa8ff', body: '#ffffff' },
    candy: { cap: '#ff8fc8', body: '#ffd1e8' }, cardboard: { cap: '#e6c290', body: '#c49a62' },
  }, ['apple'], { scatterDensity: 0.05, fogNear: 60, fogFar: 200 }),
  desert: W(['#ff9a4b', '#ffe0a0', '#ffd08a'], '#ffe6b0', '#fff4d0', ['#fff0d0', '#d8a060', 1.35], '#ecc98a', { // (the 'water' is open desert)
    grass: { cap: '#f2d08a', body: '#d9a45f' }, stone: { cap: '#e8c27a', body: '#c49a54' }, wood: { cap: '#8a5a36', body: '#5a3a22' },
    cloud: { cap: '#fff6e6', body: '#ffe9cf' }, path: { cap: '#f7e0b0', body: '#d9a45f' }, rail: { cap: '#3b6fd0', body: '#e8c27a' },
    hedge: { cap: '#e8c27a', body: '#c49a54' },
  }, ['palm', 'urn', 'rock', 'cactus'], { scatterDensity: 0.45 }),
  farm: W(['#6fc0ff', '#e0f5ff', '#c9ecff'], '#e0f5ff', '#fffaf0', ['#f5fff0', '#8fbf6a', 1.4], '#7fcf5f', { // (the 'water' is meadow)
    grass: { cap: '#6fd86a', body: '#b8845a' }, stone: { cap: '#c9c2b0', body: '#9a9280' }, wood: { cap: '#e8453c', body: '#b8302a' },
    cloud: { cap: '#ffffff', body: '#eef4ff' }, hedge: { cap: '#5cc65a', body: '#3d9a4c' }, path: { cap: '#e8c89a', body: '#b8845a' },
    rail: { cap: '#ffffff', body: '#e8e0d0' }, cardboard: { cap: '#f2c46d', body: '#d9a24a' },
  }, ['sunflower', 'pumpkin', 'haybale', 'flower', 'bush'], { scatterDensity: 0.7 }),
  alps: W(['#3f8fe8', '#dff2ff', '#b8e0ff'], '#e0f2ff', '#ffffff', ['#f5faff', '#8fb0c8', 1.45], '#86cf62', { // (the 'water' is alpine meadow)
    grass: { cap: '#6fd86a', body: '#9a8a78' }, stone: { cap: '#c9c9d6', body: '#8f8fa0' }, wood: { cap: '#b0703a', body: '#7a4a26' },
    cloud: { cap: '#ffffff', body: '#eef4ff' }, path: { cap: '#e8dcc0', body: '#9a8a78' }, rail: { cap: '#ff3b3b', body: '#ffffff' },
    ice: { cap: '#ffffff', body: '#c9e4f5' },
  }, ['snowyPine', 'pine', 'rock', 'flower'], { scatterDensity: 0.55 }),
});
