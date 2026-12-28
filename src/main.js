// Boot: menus, settings, HUD, and wiring the game to input and audio.
import { Input } from './engine/input.js';
import { Audio } from './engine/audio.js';
import { LEVELS, MUSIC } from './levels/index.js';
import { fileUrl } from './files.js';
import MENU_ISLAND from './levels/menu.js';
import { WEAPONS, GEAR, POWERS, byId, unlockedGear, unlockedPowers, startingWeapons } from './game/catalog.js';
import { isOpen, newlyOpen, nextWorld, openedBefore, finishedCount } from './game/worldmap.js';
import { MEDALS, medalFor, medalOf, medalPay, medalSvg, nudge, record, clock } from './game/medals.js';
import { createMap } from './map.js';
import { SHOP, shopItem, shopAction, perksFor } from './game/shop.js';
import { inSpaces, connectHost, hostTier, readSaved, writeSaved, hostReady, onHostCover, gamepads } from './host.js';
import { foldingHud } from './hud-fold.js';
import { setupApp, setupUpdates, playFull } from './app.js';

// Inside All the Spaces, connect to the app before anything else (src/host.js); on its own, nothing.
await connectHost();

const $ = (s) => document.querySelector(s);
// Pictures of gear and toys drawn from their 3D models (loaded on demand; emoji until ready).
// Inside All the Spaces on a low-powered device the emoji stay: drawing a picture makes the page
// wait for the graphics card to finish everything before it, which there can take seconds.
let thumbs = null;
const thumbsReady = inSpaces && hostTier() === 'low' ? new Promise(() => {}) : import('./engine/thumbs.js').then((m) => (thumbs = m));
const thumb = (el, model) => { if (el && model) thumbsReady.then((m) => m.applyThumb(el, model)); };
// Emoji + picture in one step, with no flash of the emoji when the picture is already made.
const setIcon = (el, emoji, model) => {
  if (thumbs) thumbs.setIcon(el, emoji, model);
  else { el.textContent = emoji; thumb(el, model); }
};
const gearModel = (id) => (id === 'soap' ? null : `gear_${id}`);
const SAVE_KEY = 'rainbowHero3d';


async function loadSave() {
  try {
    const old = JSON.parse((await readSaved(SAVE_KEY)) || '{}');
    // (Anyone who played before there was a star shop starts with the stars they'd already found.)
    if (old.jar === undefined) old.jar = Object.values(old.best || {}).reduce((n, b) => n + (b.sparkles || 0), 0);
    // (Worlds used to open strictly one after another: whatever was open then stays open.)
    if (old.opened === undefined) old.opened = openedBefore(LEVELS, old.best || {});
    return Object.assign(defaults(), old);
  } catch { return defaults(); }
}
function defaults() {
  return { music: 80, sfx: 90, showTouch: false, unlockAll: false, cheat: false, best: {}, gear: 'trampoline', power: 'none', weapon: 'rainbow', weapons: [], cheatWeapon: 'rainbow', jar: 0, owned: [], trail: null, rumble: true, opened: [], last: null };
}
const save = await loadSave();
const writeSave = () => writeSaved(SAVE_KEY, JSON.stringify(save));

const input = new Input();
const audio = new Audio({ music: save.music / 100, sfx: save.sfx / 100 });
let game = null;
let currentLevel = null;
let inLevel = false;
let screenBeforeSettings = 'titleScreen';
let atTitle = () => {}; // a chance to move to a new version of the game (src/app.js)

// ---- Screens ----------------------------------------------------------------------------------
const padPrev = {}; // gamepad buttons held last frame (menus act on fresh presses only)
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  padPrev.a = padPrev.b = true; // the press that opened this screen shouldn't also click in it
}
function hideScreens() { document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active')); }

// ---- Audio unlock on first touch/key ---------------------------------------------------------
const unlock = () => {
  audio.unlock();
  if (!game?.running) audio.playMusic(music('menu'));
};
const manifest = audio.loadManifest();
// Recorded track if we have one, otherwise the fallback loop.
const music = (name) => audio.track(name, MUSIC[name] || MUSIC.menu);
addEventListener('pointerdown', unlock, { capture: true });
addEventListener('keydown', unlock, { capture: true });

// ---- Loadout: gear, power and toys ---------------------------------------------------------------
const WORLDS = LEVELS;
// How many worlds are finished, whichever they are: that's what unlocks gear, powers and toys.
const progress = () => finishedCount(save, WORLDS);
const gearChoices = () => unlockedGear(progress(), save.cheat);
const powerChoices = () => unlockedPowers(progress(), save.cheat);
function weaponChoices(levelIndex = progress()) {
  if (save.cheat) return WEAPONS.map((w) => w.id);
  return [...new Set([...startingWeapons(Math.max(levelIndex, progress())), ...save.weapons])];
}
function loadoutFor(lv) {
  const idx = Math.max(0, WORLDS.indexOf(lv));
  const weapons = weaponChoices(idx);
  const gears = gearChoices(), powers = powerChoices();
  return {
    gear: gears.includes(save.gear) ? save.gear : gears[0],
    power: powers.includes(save.power) ? save.power : 'none',
    weapons,
    weapon: save.cheat ? save.cheatWeapon : weapons.includes(save.weapon) ? save.weapon : 'rainbow',
    maxHealth: save.cheat ? 5 : 3 + perksFor(save.owned).hearts,
    perks: perksFor(owned()),
    trail: owned().includes(save.trail) ? save.trail : null,
  };
}
// (Cheat mode lends out everything in the star shop.)
const owned = () => (save.cheat ? SHOP.map((s) => s.id) : save.owned);

// How many worlds it takes to unlock each item (for the lock labels).
function unlockWorld(kind, id) {
  for (let p = 0; p <= WORLDS.length; p++) {
    const list = kind === 'gear' ? unlockedGear(p) : unlockedPowers(p);
    if (list.includes(id)) return p;
  }
  return WORLDS.length;
}
const afterWorlds = (n) => (n === 0 ? 'Start' : `Finish ${n} world${n === 1 ? '' : 's'}`);
function toyWhere(id) {
  for (let i = 0; i < WORLDS.length; i++) {
    if (startingWeapons(i).includes(id)) return afterWorlds(i);
    if ((WORLDS[i].pickups || []).some((p) => p[0] === 'weapon' && p[1] === id)) return `Find in ${WORLDS[i].name}`;
  }
  return 'Cheat mode';
}

function renderLoadout() {
  const gears = gearChoices(), powers = powerChoices(), toys = weaponChoices();
  const cur = loadoutFor(WORLDS[0]);
  const selToy = save.cheat ? save.cheatWeapon : (toys.includes(save.weapon) ? save.weapon : 'rainbow');
  const grid = (el, list, have, selected, kind, where) => {
    el.innerHTML = '';
    for (const item of list) {
      const open = have.includes(item.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tile${open ? '' : ' locked'}${item.id === selected ? ' on' : ''}`;
      b.disabled = !open;
      b.innerHTML = `<span>${item.icon}</span>${item.name}${open ? '' : `<small>${where(item)}</small>`}`;
      if (kind === 'gear') thumb(b.querySelector('span'), gearModel(item.id));
      if (kind === 'toy') thumb(b.querySelector('span'), `weapon_${item.id}`);
      b.title = item.tip || item.role || '';
      b.addEventListener('click', () => {
        if (kind === 'toy') { if (save.cheat) save.cheatWeapon = item.id; else save.weapon = item.id; }
        else save[kind] = item.id;
        writeSave(); audio.play('tap'); renderLoadout();
      });
      el.append(b);
    }
  };
  grid($('#gearGrid'), GEAR, gears, cur.gear, 'gear', (g) => afterWorlds(unlockWorld('gear', g.id)));
  grid($('#powerGrid'), POWERS, powers, cur.power, 'power', (p) => afterWorlds(unlockWorld('power', p.id)));
  grid($('#toyGrid'), WEAPONS, toys, selToy, 'toy', (w) => toyWhere(w.id));
  const g = byId(GEAR, cur.gear), p = byId(POWERS, cur.power), w = byId(WEAPONS, selToy);
  $('#gearPicked').textContent = `${g.icon} ${g.name} — ${g.tip}`;
  $('#powerPicked').textContent = p.id === 'none' ? 'No power suit' : `${p.icon} ${p.name} — ${p.tip}`;
  $('#toyPicked').textContent = `${w.icon} ${w.name} — ${w.role}`;
  $('#loadoutNote').textContent = save.cheat
    ? 'Cheat mode is on: everything is unlocked.'
    : `Unlocked: ${gears.length}/${GEAR.length} gear, ${powers.length - 1}/${POWERS.length - 1} powers, ${toys.length}/${WEAPONS.length} toys. Finish worlds and find toys to unlock the rest, or turn on Cheat mode in Settings.`;
  // The title-screen hero tries on the outfit and holds the toy.
  if (game?.menuMode) game.setLoadout({ gear: g.id, power: p.id, weapon: w.id, weapons: toys });
}
$('#loadoutBtn').addEventListener('click', () => { audio.play('tap'); renderLoadout(); show('loadoutScreen'); });
$('#loadoutDone').addEventListener('click', () => { audio.play('tap'); show('titleScreen'); });

// ---- Star shop: spend the stars collected in the worlds ------------------------------------------
let banked = 0; // how many of this world's stars are already in the jar
function bankStars() {
  const won = Math.max(0, (game?.hero?.sparkles || 0) - banked);
  if (!won || save.cheat || !inLevel) return 0;
  banked += won;
  save.jar += won;
  writeSave();
  showJar();
  return won;
}
function showJar() { document.querySelectorAll('.jar-count').forEach((el) => { el.textContent = save.jar.toLocaleString('en-US'); }); }
let shopFrom = 'titleScreen';
function openShop(from) {
  shopFrom = from;
  audio.play('tap');
  $('#shopTip').textContent = save.cheat ? 'Cheat mode is on: try anything you like.' : 'Every star you collect goes in your jar.';
  renderShop();
  show('shopScreen');
}
function renderShop() {
  showJar();
  const have = { ...save, owned: owned() };
  for (const [kind, el] of [['trail', $('#trailGrid')], ['perk', $('#perkGrid')]]) {
    el.innerHTML = '';
    for (const item of SHOP.filter((s) => s.kind === kind)) {
      const act = shopAction(item, have), b = document.createElement('button');
      b.type = 'button';
      b.className = `tile${act === 'takeoff' ? ' on' : ''}${act === 'poor' || act === 'locked' ? ' poor' : ''}${act === 'have' ? ' have' : ''}`;
      b.dataset.item = item.id;
      const label = { buy: `★ ${item.cost}`, poor: `★ ${item.cost}`, locked: `★ ${item.cost}`, wear: 'Wear it', takeoff: 'Wearing', have: 'Yours!' }[act];
      b.innerHTML = `<span>${item.icon}</span>${item.name}<small class="price">${label}</small>`;
      b.title = item.tip;
      b.addEventListener('click', () => shopTap(item, act));
      el.append(b);
    }
  }
}
function shopTap(item, act) {
  const tip = $('#shopTip');
  if (act === 'buy') {
    save.jar -= item.cost;
    save.owned.push(item.id);
    if (item.kind === 'trail') save.trail = item.id;
    tip.textContent = `${item.icon} ${item.name} is yours! ${item.tip}.`;
    audio.play('powerup');
  } else if (act === 'wear') { save.trail = item.id; tip.textContent = `${item.icon} ${item.tip}.`; audio.play('crayon'); }
  else if (act === 'takeoff') { save.trail = null; tip.textContent = 'Trail taken off.'; audio.play('tap'); }
  else if (act === 'have') { tip.textContent = `${item.icon} ${item.tip}.`; audio.play('tap'); return; }
  else {
    tip.textContent = act === 'locked' ? `${item.tip}. Get the ${shopItem(item.needs).name} first!` : `${item.icon} ${item.tip}. ${item.cost - save.jar} more ★ to go!`;
    audio.play('boop', { volume: 0.6 });
    return;
  }
  writeSave();
  renderShop();
  const again = document.querySelector(`#shopScreen [data-item="${item.id}"]`);
  again?.focus({ preventScroll: true });
  if (act === 'buy') again?.classList.add('bought');
}
$('#shopBtn').addEventListener('click', () => openShop('titleScreen'));
$('#completeShopBtn').addEventListener('click', () => openShop('completeScreen'));
$('#shopDone').addEventListener('click', () => { audio.play('tap'); show(shopFrom); });

// In-game toy picker.
function openWeaponPicker() {
  if (!game?.hero) return;
  game.setPaused(true);
  const grid = $('#weaponGrid');
  grid.innerHTML = '';
  for (const id of game.hero.weapons) {
    const w = byId(WEAPONS, id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `toy${id === game.hero.weapon ? ' on' : ''}`;
    b.innerHTML = `<span>${w.icon}</span>${w.name}`;
    thumb(b.querySelector('span'), `weapon_${id}`);
    b.title = w.role;
    b.addEventListener('click', () => { game.selectWeapon(id); hideScreens(); game.setPaused(false); });
    grid.append(b);
  }
  show('weaponScreen');
}
$('#weaponChip').addEventListener('click', () => { audio.play('tap'); openWeaponPicker(); });
$('#weaponDone').addEventListener('click', () => { hideScreens(); game.setPaused(false); });

// ---- Title: carry on, the boss, and the map ------------------------------------------------------
function renderLevels() {
  showJar();
  const list = $('#levelList'), next = nextWorld(LEVELS, save), sum = map.summary(save);
  const row = (cls, { icon, art, title, text, side = '', ribbon }, go) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `level-card ${cls}`;
    b.innerHTML = `<span class="icon"></span><span><h3></h3><p></p></span><span class="best">${side}</span>`;
    b.querySelector('.icon').textContent = icon;
    if (art) { const img = new Image(); img.src = fileUrl(art); img.alt = ''; img.draggable = false; b.querySelector('.icon').replaceChildren(img); }
    b.querySelector('h3').textContent = title;
    b.querySelector('p').textContent = text;
    if (ribbon) b.dataset.ribbon = ribbon;
    b.addEventListener('click', go);
    return b;
  };
  const world = (lv, cls, title, ribbon) => row(cls, { icon: lv.icon || '🌈', art: lv.art, title, text: lv.intro, side: save.best[lv.id] ? medalSvg(medalOf(save.best[lv.id])) : '', ribbon }, () => { playFull(); audio.play('tap'); startLevel(lv); });
  const cards = [];
  // The big one: the next world to do. (All done? Then the one with the most to win.)
  const lv = next || [...LEVELS].sort((a, b) => medalOf(save.best[a.id]) - medalOf(save.best[b.id]))[0];
  cards.push(world(lv, 'go', `${sum.finished ? 'Play' : 'Start'}: ${lv.name}`));
  for (const b of LEVELS) if (b.bonus && b !== lv) cards.push(world(b, 'bonus', b.name, save.best[b.id] ? 'BOSS' : b.bonus));
  const open = LEVELS.filter((l) => !save.best[l.id] && isOpen(l, save)).length;
  cards.push(row('to-map', { icon: '🗺️', title: 'World map', text: `${sum.finished} of ${sum.total} worlds finished${open ? `, ${open} more open` : ''}`, side: '<span class="go-on">▶</span>' }, () => { audio.play('tap'); openMap(); }));
  list.replaceChildren(...cards);
}

// ---- World map -----------------------------------------------------------------------------------
const map = createMap({
  el: $('#mapLands'), card: $('#mapCard'), levels: LEVELS,
  onTap: () => audio.play('tap', { volume: 0.6 }),
  onPlay: (lv) => { playFull(); audio.play('tap'); startLevel(lv); },
});
function openMap(at) {
  const sum = map.summary(save);
  map.render(save, nextWorld(LEVELS, save), at);
  $('#mapSummary').innerHTML = `<span>🏁 ${sum.finished}/${sum.total}</span>${sum.won.map((n, i) => (n ? `<span>${medalSvg(i)}${n}</span>` : '')).join('')}`;
  show('mapScreen');
  map.reveal(input.lastDevice !== 'touch');
}
$('#mapBack').addEventListener('click', () => { audio.play('tap'); show('titleScreen'); });

async function ensureGame() {
  if (!game) {
    const { Game } = await import('./game/game.js');
    game ||= new Game({ canvas: $('#game'), input, audio, events });
    game.arcade.rumbleOn = save.rumble !== false;
  }
  return game;
}

// Live 3D island behind the title card (loads after the menu is already usable).
async function showTitleScene() {
  try {
    await ensureGame();
    if (inLevel) return;
    game.setLoadout(loadoutFor(WORLDS[0]));
    await game.showcase(MENU_ISLAND);
    if (!inLevel) await goLiveTitle();
  } catch (err) { console.warn('title scene unavailable', err); }
  revealTitle();
}

// Starting up, the menu stays hidden until it's in its final form (html.booted), then fades in
// once: no half-built card that then grows, and no jump when the 3D island arrives behind it.
const titleAssets = Promise.all([document.fonts?.ready, $('.title-hero')?.decode?.()].map((p) => Promise.resolve(p).catch(() => {})));
let titleShown = false;
async function revealTitle() {
  if (titleShown) return;
  await titleAssets;
  titleShown = true;
  document.documentElement.classList.add('booted');
  hostReady();
}
async function goLiveTitle() {
  // Fade the sky (and the plain menu, if the island took so long it's already up) away to the
  // island behind it, then bring the menu in.
  const s = $('#titleScreen');
  if (!titleShown) await titleAssets;
  s.classList.add('fading');
  await new Promise((r) => setTimeout(r, 270));
  if (!inLevel) document.body.classList.add('live-title');
  s.classList.remove('fading');
  revealTitle();
}
// Slow phones: never keep the menu waiting on the island for more than a few seconds.
setTimeout(revealTitle, 4500);

// (Every way of starting a world comes through here: its stars start again from nothing.)
async function loadWorld() {
  bankStars();
  stopTally();
  // On a world he's finished before, a clock shows the medal still to be won.
  $('#clockChip').hidden = !save.best[currentLevel.id];
  await game.load(currentLevel);
  banked = 0;
}

async function startLevel(lv) {
  bankStars();
  currentLevel = lv;
  if (!save.cheat) { save.last = lv.id; writeSave(); }
  show('loadingScreen');
  document.body.classList.remove('live-title');
  inLevel = true;
  await new Promise((r) => setTimeout(r, 30));
  await ensureGame();
  game.setLoadout(loadoutFor(lv));
  await loadWorld();
  hideScreens();
  $('#hud').hidden = false;
  updateTouchVisibility();
  await manifest;
  // Around-the-World levels play their own made-on-the-fly music and background sounds.
  // The music waits a moment, so the drop-in jingle plays on its own first.
  audio.stopSong(); audio.stopMusic?.();
  setTimeout(() => {
    if (!inLevel || currentLevel !== lv) return;
    if (audio.hasSong(lv.song)) audio.playSong(lv.song); else audio.playMusic(music(lv.music));
  }, 2500);
  audio.ambience(lv.ambience || null);
  audio.jingle('start', 0.9);
  toast(lv.name, 1800);
  game.setPaused(false);
  game.start();
  // Draw every owned toy's picture now, so switching toys never flashes the emoji.
  thumbsReady.then((m) => m.warm([...game.hero.weapons.map((w) => `weapon_${w}`), gearModel(game.gear.def.id)].filter(Boolean)));
}

function leaveLevel(to = 'titleScreen') {
  bankStars();
  stopTally();
  game?.stop();
  inLevel = false;
  $('#hud').hidden = true;
  $('#touch').hidden = true;
  $('#glasses').classList.remove('on');
  $('#bossBar').hidden = true;
  document.body.className = '';
  renderLevels();
  if (to === 'mapScreen') openMap(nextWorld(LEVELS, save, currentLevel.id) || currentLevel); else show('titleScreen');
  audio.stopSong(); audio.ambience(null); audio.setMuffle(0);
  $('#waterFx').classList.remove('on');
  audio.playMusic(music('menu'));
  showTitleScene();
  atTitle();
}

// ---- HUD --------------------------------------------------------------------------------------------
const hudFold = foldingHud($('#hud'));
let superWasReady = false;
let toastTimer = 0;
// On a keyboard or gamepad, tips name the actual key: "Throw to slice!" -> "Throw (X) to slice!".
const BUTTON_KEYS = {
  keyboard: { Throw: 'X', Jump: 'Space', Gear: 'J', Power: 'E' },
  gamepad: { Throw: 'X', Jump: 'A', Gear: 'B', Power: 'Y' },
};
function withKeys(msg) {
  const keys = BUTTON_KEYS[input.lastDevice];
  if (!keys) return msg;
  return msg.replace(/(^|[.!?…]\s+|Press |Hold |Tap )(Throw|Jump|Gear|Power)\b/g, (m, pre, b) => `${pre}${b} (${keys[b]})`);
}
function toast(msg, ms = 1500) {
  const t = $('#toast');
  t.textContent = withKeys(msg);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

let hintTimer = 0;
function hint(msg, ms = 3200) {
  const h = $('#hint');
  h.textContent = msg;
  h.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.classList.remove('show'), ms);
}

const HINTS = {
  lane: { touch: 'Slide ◀ ▶ to run · tap Jump', keyboard: '← → run · Space jump · X throw', gamepad: 'Stick ◀ ▶ run · A jump · X throw' },
  runner: { touch: 'Steer ◀ ▶ · push ▲ to go faster', keyboard: '← → steer · ↑ faster · Space jump', gamepad: 'Stick ◀ ▶ steer · ▲ faster · A jump' },
  camera: { touch: 'Push the stick where you want to go', keyboard: 'Arrows/WASD go that way on screen', gamepad: 'Stick goes that way on screen' },
  tank: { touch: '▲ walk · ◀ ▶ turn · Throw at the bees!', keyboard: '↑ walk · ← → turn · X throw', gamepad: 'Stick ▲ walk · ◀ ▶ turn · X throw' },
  fly: { touch: 'Fly ▲ ▼ ◀ ▶ through the stars', keyboard: 'Arrows fly around the screen', gamepad: 'Stick flies around the screen' },
  planet: { touch: 'Run all the way round the planet! Stars launch you', keyboard: 'Arrows run round the planet · Space jump', gamepad: 'Stick runs round the planet · A jump' },
};

const ARROWS = {
  lane: [['◀', 16, 50], ['▶', 84, 50]],
  runner: [['◀', 16, 50], ['▶', 84, 50], ['▲', 50, 15]],
  camera: [['◀', 16, 50], ['▶', 84, 50], ['▲', 50, 15], ['▼', 50, 85]],
  fly: [['◀', 16, 50], ['▶', 84, 50], ['▲', 50, 15], ['▼', 50, 85]],
  planet: [['◀', 16, 50], ['▶', 84, 50], ['▲', 50, 15], ['▼', 50, 85]],
  tank: [['↺', 16, 50], ['↻', 84, 50], ['▲', 50, 15], ['▼', 50, 85]],
};

let currentControl = 'lane';
function showHintFor(control) {
  const set = HINTS[control];
  if (set) hint(set[input.lastDevice] || set.keyboard);
}

const events = {
  hud(s) {
    const hearts = $('#hearts');
    hearts.innerHTML = '';
    for (let i = 0; i < s.maxHealth; i++) {
      const h = document.createElement('span');
      h.textContent = '❤️';
      if (i >= s.health) h.className = 'empty';
      hearts.append(h);
    }
    const slots = $('#crayonSlots');
    if (slots.childElementCount !== s.totalCrayons) {
      slots.innerHTML = '';
      for (let i = 0; i < s.totalCrayons; i++) { const c = document.createElement('i'); c.className = 'crayon-slot'; slots.append(c); }
    }
    [...slots.children].forEach((c, i) => {
      const got = s.crayonColors[i];
      c.classList.toggle('got', !!got);
      c.style.setProperty('--c', got || '#cfd3da');
    });
    $('#sparkleCount').textContent = s.sparkles;
    $('#hearts').classList.toggle('shielded', !!s.shield);
    if (s.weapon && $('#weaponChip').dataset.weapon !== s.weapon.id) {
      $('#weaponChip').dataset.weapon = s.weapon.id;
      $('#weaponName').textContent = s.weapon.name;
      setIcon($('#weaponIcon'), s.weapon.icon, `weapon_${s.weapon.id}`);
      setIcon($('#btnFireIcon'), s.weapon.icon, `weapon_${s.weapon.id}`);
      hudFold.wake();
    }
  },
  view(view, quiet) {
    currentControl = view.control;
    document.body.className = `view-${view.id}${touchOn ? ' touch-on' : ''}`;
    $('#viewIcon').textContent = view.icon;
    $('#viewName').textContent = view.name;
    const badge = $('#viewBadge');
    badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop');
    $('#glasses').classList.toggle('on', view.id === 'first');
    $('#stickArrows').innerHTML = (ARROWS[view.control] || []).map(([a, x, y]) => `<b style="left:${x}%;top:${y}%">${a}</b>`).join('');
    if (!quiet) {
      toast(view.name + '!', 1500);
      const f = $('#flash'); f.style.background = ''; f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
    }
    showHintFor(view.control);
  },
  toast: (m) => toast(m, 1300),
  // A super move's name bursting onto the screen in big comic letters.
  superTitle(text, color = '#ffe14d') {
    const el = $('#superBanner');
    el.style.setProperty('--tint', color);
    el.querySelector('b').textContent = text;
    el.classList.remove('on');
    void el.offsetWidth; // (restart the animation)
    el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1400);
  },
  // A quick coloured flash over the screen (super moves).
  flash(color = '#ffffff') {
    const f = $('#flash');
    f.style.background = color;
    f.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  },
  pause: () => pause(),
  complete(stats) {
    const id = currentLevel.id, prev = save.best[id], earned = !save.cheat;
    const run = { ...stats, stars: 1 + (stats.crayons >= Math.ceil(stats.totalCrayons / 2) ? 1 : 0) + (stats.crayons === stats.totalCrayons ? 1 : 0), medal: medalFor(id, stats.seconds) };
    const before = { ...save, best: { ...save.best } };
    // (Cheat mode shows the medal too, but nothing is kept.)
    run.pays = earned ? medalPay(medalOf(prev), run.medal) : 0;
    run.newMedal = earned && run.medal > medalOf(prev);
    run.newTime = earned && !!prev?.time && stats.seconds < prev.time;
    run.newBest = earned && !!prev?.score && stats.total > prev.score;
    if (earned) { save.best[id] = record(prev, run); save.jar += run.pays; writeSave(); showJar(); }
    bankStars();
    const opened = newlyOpen(LEVELS, before, save), next = nextWorld(LEVELS, save, id);
    startTally(run, prev, opened);
    game.setPaused(true);
    $('#nextBtn').textContent = next ? `Next: ${next.name}` : 'Play again';
    $('#nextBtn').dataset.next = next ? String(LEVELS.indexOf(next)) : '';
    $('#againBtn').hidden = !next;
    show('completeScreen');
  },
  // The clock (only on worlds he's finished before): the time, and the best medal it can still win.
  second(s) {
    const chip = $('#clockChip');
    if (chip.hidden) return;
    $('#clockText').textContent = clock(s);
    const m = String(medalFor(currentLevel.id, s));
    if (chip.dataset.medal === m) return;
    const slipped = chip.dataset.medal && +m < +chip.dataset.medal && s > 0;
    chip.dataset.medal = m;
    $('#clockMedal').innerHTML = medalSvg(+m);
    if (slipped) { chip.classList.remove('slip'); void chip.offsetWidth; chip.classList.add('slip'); hudFold.wake(); }
  },
  gameover() { show('gameOverScreen'); },
  // Points, the combo and its clock (src/game/arcade.js).
  score(s) {
    $('#scoreText').textContent = s.score.toLocaleString('en-US');
    const chip = $('#scoreChip'), badge = $('#multBadge');
    chip.classList.toggle('combo', s.combo > 0);
    chip.style.setProperty('--tint', s.color || '#2a2f36');
    badge.hidden = s.x < 2;
    badge.textContent = `×${s.x}`;
    $('#comboFill').style.width = `${s.left * 100}%`;
  },
  // Points floating up from where they were won.
  points(text, x, y, big, color) {
    const box = $('#points');
    if (box.childElementCount > 9) box.firstElementChild.remove();
    const el = document.createElement('b');
    el.textContent = text;
    el.className = big ? 'big' : '';
    el.style.cssText = `left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--tint:${color || '#ffffff'}`;
    el.addEventListener('animationend', () => el.remove());
    box.append(el);
  },
  comboUp(r) {
    const el = $('#comboPop'), chip = $('#multBadge');
    el.style.setProperty('--tint', r.color);
    el.querySelector('b').textContent = `×${r.x}`;
    el.querySelector('span').textContent = r.word;
    for (const e of [el, chip]) { e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
    hudFold.wake();
  },
  stats(s) {
    if (!save.showFps) return;
    const m = $('#fpsMeter');
    m.hidden = false;
    m.textContent = `${s.fps} fps · ${s.width}×${s.height} (${s.scale.toFixed(2)}x) · ${s.calls} draws · ${Math.round(s.triangles / 1000)}k tris`;
  },
  found(id) { if (!save.cheat && !save.weapons.includes(id)) { save.weapons.push(id); writeSave(); } },
  weapon(id) { if (save.cheat) save.cheatWeapon = id; else save.weapon = id; writeSave(); },
  meters(gear, power) {
    if (power.superReady && !superWasReady) hudFold.wake();
    superWasReady = !!power.superReady;
    if (!touchOn) {
      const gw = `${Math.round(gear.fuel * 100)}%`;
      const gf = $('#gearMeterFill');
      if (gf.style.width !== gw) gf.style.width = gw;
      if ($('#gearMeterIcon').dataset.gear !== gear.id) { const el = $('#gearMeterIcon'); el.dataset.gear = gear.id; setIcon(el, gear.icon, gearModel(gear.id)); }
      const pm = $('#powerMeter');
      pm.classList.toggle('none', power.id === 'none');
      pm.classList.toggle('hot', power.active);
      $('#powerMeterIcon').textContent = power.icon;
      $('#powerMeterFill').style.width = `${Math.round((power.active ? power.left : power.charge) * 100)}%`;
      $('#powerMeterText').textContent = power.superReady ? `SUPER! ${BUTTON_KEYS[input.lastDevice]?.Power || ''}` : power.active || power.charge < 1 ? `${power.seconds}s` : '';
      pm.classList.toggle('super', !!power.superReady);
    }
    const gb = $('#btnGear'), pb = $('#btnPower');
    const gp = Math.round(gear.fuel * 40) / 40;
    if (gb.dataset.p !== String(gp)) { gb.dataset.p = gp; gb.style.setProperty('--p', gp); }
    if (gb.dataset.gear !== gear.id) { gb.dataset.gear = gear.id; setIcon($('#btnGearIcon'), gear.icon, gearModel(gear.id)); }
    const pp = Math.round((power.active ? power.left : power.charge) * 40) / 40;
    const state = `${power.id}:${power.active}:${pp}:${power.seconds}:${power.superReady}`;
    if (pb.dataset.state !== state) {
      pb.dataset.state = state;
      pb.style.setProperty('--p', pp);
      pb.classList.toggle('none', power.id === 'none');
      pb.classList.toggle('on', power.active);
      pb.classList.toggle('low', power.active && power.seconds <= 3);
      pb.classList.toggle('super', !!power.superReady);
      $('#btnPowerIcon').textContent = power.icon;
      $('#btnPowerLabel').textContent = power.superReady ? 'SUPER!' : power.active || power.charge < 1 ? `${power.seconds}s` : 'Power';
    }
  },
  underwater(on) {
    $('#waterFx').classList.toggle('on', on);
    // Diving in switches the background sounds to a bubbly underwater bed.
    if (currentLevel?.ambience) audio.ambience(on ? (currentLevel.underwaterAmbience || 'underwater') : currentLevel.ambience);
  },
  music(name) {
    // In a level with its own song, a boss makes the song build up instead of switching tracks.
    if (currentLevel && audio.hasSong(currentLevel.song)) { audio.songHype(name === 'boss'); return; }
    if (audio.tracks?.[name]) audio.playMusic(music(name), { fade: 1.5 });
  },
  boss(b) {
    const bar = $('#bossBar');
    bar.hidden = !b;
    if (!b) return;
    $('#bossName').textContent = b.name;
    $('#bossFill').style.width = `${(100 * b.hp) / b.max}%`;
    bar.dataset.phase = b.phase || 0;
  },
};

// ---- The finish screen: stars stamped on, a medal dropping in, and the points counting up -------------
let tallyRun = 0;
function stopTally() { tallyRun++; $('#points').replaceChildren(); $('#comboPop').classList.remove('on'); $('#confetti').replaceChildren(); }
async function startTally(run, prev, opened) {
  stopTally();
  const turn = tallyRun, box = $('#tally'), total = $('#totalScore'), best = $('#newBest'), id = currentLevel.id;
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => (quick ? null : new Promise((r) => setTimeout(r, ms)));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const sound = (name, opts) => { if (!quick) audio.play(name, opts); };

  // Everything has its place from the start, so nothing jumps about as it fills in.
  box.innerHTML = ''; best.hidden = true; total.textContent = '0';
  const stars = $('#stars');
  stars.innerHTML = '<span>★</span>'.repeat(3);
  stars.setAttribute('aria-label', `${run.stars} of 3 stars: ${run.crayons} of ${run.totalCrayons} crayons`);
  const medal = $('#medal');
  medal.className = 'medal-won';
  medal.innerHTML = `${medalSvg(run.medal)}<b></b>`;
  medal.querySelector('b').textContent = run.newMedal ? `${MEDALS[run.medal].name}! +${run.pays}★` : MEDALS[run.medal].name;
  const line = $('#timeLine');
  line.className = 'time-line';
  line.innerHTML = `<b>⏱ ${clock(run.seconds)}</b> <span></span>`;
  line.querySelector('span').textContent = run.newTime ? `Your best time! It was ${clock(prev.time)}.` : nudge(id, run.seconds);
  const news = $('#opened');
  news.hidden = !opened.length;
  news.className = 'opened';
  news.textContent = opened.length ? `New on the map: ${opened.map((l) => `${l.icon || ''} ${l.name}`).join(' and ')}` : '';
  const rows = run.parts.map(([name, n]) => {
    const row = document.createElement('div'); row.innerHTML = '<span></span><b></b>';
    row.children[0].textContent = name; row.children[1].textContent = `+${fmt(n)}`;
    box.append(row);
    return { row, n };
  });
  const over = () => turn !== tallyRun;

  await wait(350);
  for (let i = 0; i < run.stars; i++) {
    if (over()) return;
    stars.children[i].className = 'on';
    sound('chime', { pitch: [0, 4, 7][i], volume: 0.7 });
    await wait(260);
  }
  await wait(120);
  if (over()) return;
  medal.classList.add('in'); line.classList.add('in');
  sound(run.newMedal ? 'powerup' : 'crayon');
  if (run.newMedal && !quick) confetti(run.medal);
  await wait(420);
  let sum = 0;
  for (const [i, { row, n }] of rows.entries()) {
    if (over()) return;
    row.classList.add('in');
    const from = sum; sum += n;
    if (quick) continue;
    audio.play('chime', { pitch: [0, 4, 7, 12, 16][i] || 0, volume: 0.6 });
    for (let k = 1; k <= 12; k++) { if (over()) return; total.textContent = fmt(from + (n * k) / 12); await wait(22); }
    await wait(70);
  }
  if (over()) return;
  total.textContent = fmt(sum);
  if (run.newBest) { best.hidden = false; sound('powerup'); }
  news.classList.add('in');
}
// Paper confetti for a new medal, more of it for a better one.
function confetti(medal) {
  const box = $('#confetti'), colors = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'], bits = [];
  for (let i = 0; i < 18 + medal * 10; i++) {
    const b = document.createElement('i'), r = Math.random;
    b.style.cssText = `left:${(r() * 100).toFixed(1)}%;--c:${colors[i % 6]};--dx:${((r() - 0.5) * 30).toFixed(1)}vw;--spin:${Math.round(360 + r() * 900)}deg;animation-duration:${(1.6 + r() * 1.4).toFixed(2)}s;animation-delay:${(r() * 0.35).toFixed(2)}s`;
    b.addEventListener('animationend', () => b.remove());
    bits.push(b);
  }
  box.replaceChildren(...bits);
}

// ---- Pause / menus ---------------------------------------------------------------------------------
function pause() {
  if (!game?.running) return;
  game.setPaused(true);
  show('pauseScreen');
}
function resume() {
  hideScreens();
  game.setPaused(false);
}
$('#pauseBtn').addEventListener('click', () => { audio.play('tap'); pause(); });
$('#resumeBtn').addEventListener('click', () => { audio.play('tap'); resume(); });
$('#restartBtn').addEventListener('click', async () => { audio.play('tap'); await loadWorld(); hideScreens(); game.setPaused(false); });
$('#quitBtn').addEventListener('click', () => { audio.play('tap'); leaveLevel(); });
$('#nextBtn').addEventListener('click', async (e) => {
  audio.play('tap');
  const n = e.currentTarget.dataset.next;
  if (n) { await startLevel(LEVELS[+n]); return; }
  await playAgain();
});
async function playAgain() {
  game.setLoadout(loadoutFor(currentLevel)); // (something new from the star shop?)
  await loadWorld(); hideScreens(); game.setPaused(false);
}
$('#againBtn').addEventListener('click', () => { audio.play('tap'); playAgain(); });
$('#menuBtn').addEventListener('click', () => { audio.play('tap'); leaveLevel('mapScreen'); });
$('#retryBtn').addEventListener('click', () => { audio.play('tap'); hideScreens(); game.retry(); });
$('#goMenuBtn').addEventListener('click', () => { audio.play('tap'); leaveLevel(); });
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && ($('#pauseScreen').classList.contains('active') || $('#weaponScreen').classList.contains('active'))) resume();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Inside All the Spaces: the app covering the game (chat, a notice) pauses it and its sound.
onHostCover(() => { pause(); audio.ctx?.suspend(); }, () => audio.ctx?.resume());

// Settings
function openSettings(from) {
  screenBeforeSettings = from;
  $('#musicVol').value = save.music;
  $('#sfxVol').value = save.sfx;
  $('#showTouch').checked = !!save.showTouch;
  $('#rumble').checked = save.rumble !== false;
  $('#unlockAll').checked = !!save.unlockAll;
  $('#cheatMode').checked = !!save.cheat;
  $('#showFps').checked = !!save.showFps;
  show('settingsScreen');
}
$('#settingsBtn').addEventListener('click', () => openSettings('titleScreen'));
$('#pauseSettingsBtn').addEventListener('click', () => openSettings('pauseScreen'));
$('#settingsDone').addEventListener('click', () => { audio.play('tap'); show(screenBeforeSettings); });
$('#musicVol').addEventListener('input', (e) => { save.music = +e.target.value; audio.settings.music = save.music / 100; audio.applyVolumes(); writeSave(); });
$('#sfxVol').addEventListener('input', (e) => { save.sfx = +e.target.value; audio.settings.sfx = save.sfx / 100; audio.applyVolumes(); audio.play('sparkle'); writeSave(); });
$('#showTouch').addEventListener('change', (e) => { save.showTouch = e.target.checked; writeSave(); updateTouchVisibility(); });
$('#rumble').addEventListener('change', (e) => { save.rumble = e.target.checked; writeSave(); if (game) { game.arcade.rumbleOn = save.rumble; game.arcade.rumble(60, 0.7); } });
$('#unlockAll').addEventListener('change', (e) => { save.unlockAll = e.target.checked; writeSave(); renderLevels(); });
$('#showFps').addEventListener('change', (e) => { save.showFps = e.target.checked; writeSave(); $('#fpsMeter').hidden = !save.showFps; });
$('#cheatMode').addEventListener('change', (e) => {
  save.cheat = e.target.checked;
  writeSave();
  renderLevels();
  // Switching during a level restarts it with the new rules (like the classic game).
  if (inLevel && currentLevel) startLevel(currentLevel);
});

// ---- Touch controls ------------------------------------------------------------------------------------
let touchOn = false;
function updateTouchVisibility() {
  const coarse = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  touchOn = !!(save.showTouch || coarse || input.lastDevice === 'touch');
  $('#touch').hidden = !touchOn || !inLevel;
  document.body.classList.toggle('touch-on', touchOn);
}
input.bindTouch({
  zone: $('#stickZone'), base: $('#stickBase'), knob: $('#stickKnob'), lookZone: $('#lookZone'),
  buttons: { jump: $('#btnJump'), fire: $('#btnFire'), gear: $('#btnGear'), power: $('#btnPower') },
});
input.onDevice = (d) => { updateTouchVisibility(); if (game?.running) showHintFor(currentControl); };
addEventListener('touchstart', () => { if (input.lastDevice !== 'touch') input.setDevice('touch'); }, { passive: true });

// Menus with a gamepad or arrow keys: move the highlight, A/Enter presses, B/Escape goes back.
function menuButtons() {
  const active = document.querySelector('.screen.active');
  return active ? [...active.querySelectorAll('button:not([disabled]), a[href], input')].filter((b) => b.offsetParent) : [];
}
function moveFocus(dir) {
  const list = menuButtons();
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const next = list[(i < 0 ? 0 : i + dir + list.length) % list.length];
  next.focus({ preventDefault: false });
  next.scrollIntoView?.({ block: 'nearest' });
  audio.play('tap', { volume: 0.4 });
}
function menuBack() {
  const id = document.querySelector('.screen.active')?.id;
  if (id === 'pauseScreen' || id === 'weaponScreen') resume();
  else if (id === 'loadoutScreen' || id === 'installScreen' || id === 'mapScreen') show('titleScreen');
  else if (id === 'settingsScreen') $('#settingsDone').click();
  else if (id === 'shopScreen') $('#shopDone').click();
}
// On the map the arrows go from place to place; everywhere else they step through the buttons.
function steer(dx, dy) {
  if ($('#mapScreen').classList.contains('active')) { if (map.go(dx, dy)) audio.play('tap', { volume: 0.4 }); return; }
  moveFocus(dx + dy);
}
const ARROW_KEYS = { ArrowDown: [0, 1], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0] };
addEventListener('keydown', (e) => {
  const on = document.querySelector('.screen.active');
  if (!on) return;
  if (on.id === 'mapScreen') {
    if (e.code === 'Escape') { menuBack(); return; }
    // (Enter on a place plays it: the first press only picked it.)
    if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement?.classList.contains('place')) { e.preventDefault(); if (!e.repeat) $('#mapCard .big-btn:not([hidden])')?.click(); return; }
  }
  const way = ARROW_KEYS[e.code];
  if (way && e.target?.type !== 'range') { e.preventDefault(); steer(...way); }
});
function pollMenuPad() {
  requestAnimationFrame(pollMenuPad);
  const p = [...gamepads()].find((x) => x?.connected);
  if (!p || !document.querySelector('.screen.active')) return;
  const edge = (name, down) => { const hit = down && !padPrev[name]; padPrev[name] = down; return hit; };
  const x = p.axes[0] || 0, y = p.axes[1] || 0, onMap = $('#mapScreen').classList.contains('active');
  if (edge('down', p.buttons[13]?.pressed || y > 0.6)) steer(0, 1);
  if (edge('up', p.buttons[12]?.pressed || y < -0.6)) steer(0, -1);
  if (edge('right', p.buttons[15]?.pressed || x > 0.6) && onMap) steer(1, 0);
  if (edge('left', p.buttons[14]?.pressed || x < -0.6) && onMap) steer(-1, 0);
  if (edge('a', p.buttons[0]?.pressed || p.buttons[9]?.pressed)) {
    unlock();
    const f = document.activeElement;
    const target = onMap && f?.id !== 'mapBack' ? $('#mapCard .big-btn:not([hidden])') : menuButtons().includes(f) ? f : menuButtons().find((b) => b.classList.contains('big-btn') || b.classList.contains('level-card'));
    if (target?.type === 'checkbox') target.click(); else target?.click();
  }
  if (edge('b', p.buttons[1]?.pressed)) menuBack();
}
requestAnimationFrame(pollMenuPad);

renderLevels();
(window.requestIdleCallback || setTimeout)(() => showTitleScene());

// On its own the game is an installable app that works offline. (Inside All the Spaces it's part of
// the app's page, which can't serve a web app manifest, so the link is only added here.)
if (!inSpaces) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));
  setupApp({ audio, show });
  atTitle = setupUpdates(() => $('#titleScreen').classList.contains('active'));
}

// Debug hooks for automated checks.
window.__rh = { get game() { return game; }, startLevel: (i = 0) => startLevel(LEVELS[i]), input };
