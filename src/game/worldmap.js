// The world map: seven lands joined by roads. Most lands have two roads through them, so there's
// nearly always a choice of where to go next. A world opens when any world with a road to it is finished.

// Where each world sits in its land's picture (in % from the top left).
export const LANDS = [
  { id: 'home', name: 'Home Sweet Home', tint: ['#c9f2a5', '#7fd07a'], worlds: { backyard: [15, 53], canyon: [38, 29], moon: [38, 77], storm: [62, 29], city: [62, 77], castle: [85, 53] } },
  { id: 'sweets', name: 'Sea & Sweets', tint: ['#bdeeff', '#6fc8ee'], worlds: { lagoon: [15, 29], volcano: [18, 77], candy: [38, 29], attic: [62, 29], jungle: [55, 77], cosmic: [85, 53] } },
  { id: 'toybox', name: 'The Toy Box', tint: ['#ffe9a8', '#ffc861'], worlds: { shoebox: [15, 29], glasshouse: [30, 77], popsicle: [48, 29], parade: [83, 53] } },
  { id: 'night', name: 'Night Fair', tint: ['#d9ccff', '#a08be6'], worlds: { clockwork: [16, 29], crystal: [16, 77], observatory: [50, 53], carnival: [84, 53] } },
  { id: 'around', name: 'Around the World', tint: ['#ffe2bd', '#f6ae6c'], worlds: { pinball: [16, 29], reef: [16, 77], venice: [48, 29], egypt: [48, 77], farm: [84, 53] } },
  { id: 'far', name: 'Far, Far Away', tint: ['#e3f6ff', '#a5d8f3'], worlds: { alps: [16, 29], polar: [16, 77], kitchen: [48, 29], sky: [48, 77], saturn: [84, 53] } },
  { id: 'christmas', name: 'Christmas Corner', tint: ['#ffd9e0', '#f28d9d'], worlds: { bucees: [27, 53], gingerbread: [74, 53] } },
];

export const ROADS = [
  ['backyard', 'canyon'], ['backyard', 'moon'], ['canyon', 'storm'], ['moon', 'city'], ['storm', 'castle'], ['city', 'castle'],
  ['castle', 'lagoon'], ['castle', 'volcano'], ['lagoon', 'candy'], ['candy', 'attic'], ['attic', 'cosmic'], ['volcano', 'jungle'], ['jungle', 'cosmic'],
  ['cosmic', 'shoebox'], ['cosmic', 'glasshouse'], ['shoebox', 'popsicle'], ['popsicle', 'parade'], ['glasshouse', 'parade'],
  ['parade', 'clockwork'], ['parade', 'crystal'], ['clockwork', 'observatory'], ['crystal', 'observatory'], ['observatory', 'carnival'],
  ['carnival', 'pinball'], ['carnival', 'reef'], ['pinball', 'venice'], ['reef', 'egypt'], ['venice', 'farm'], ['egypt', 'farm'],
  ['farm', 'alps'], ['farm', 'polar'], ['alps', 'kitchen'], ['polar', 'sky'], ['kitchen', 'saturn'], ['sky', 'saturn'],
  ['saturn', 'bucees'],
];

export const START = 'backyard';
export const roadsTo = (id) => ROADS.filter((r) => r[1] === id).map((r) => r[0]);
export const roadsFrom = (id) => ROADS.filter((r) => r[0] === id).map((r) => r[1]);
export const landOf = (id) => LANDS.find((l) => id in l.worlds);

/** Can he go there? (`save`: best, opened, unlockAll, cheat.) */
export function isOpen(lv, save) {
  return !!(save.unlockAll || save.cheat || lv.id === START || lv.bonus || save.best[lv.id] || save.opened?.includes(lv.id) || roadsTo(lv.id).some((id) => save.best[id]));
}
export const finishedCount = (save, levels) => levels.filter((l) => save.best[l.id]).length;

/** What finishing this world opened: `before` is the save as it was. */
export const newlyOpen = (levels, before, after) => levels.filter((l) => isOpen(l, after) && !isOpen(l, before));

/** Saves from when worlds opened one after another: whatever was open stays open. */
export const openedBefore = (levels, best) => levels.filter((l, i) => i > 0 && best[levels[i - 1].id] && !best[l.id]).map((l) => l.id);

/**
 * Where to next? On from the world he's just finished, in order, passing any that aren't open yet;
 * then back to the first one he hasn't done. With no `from`: the world he was in the middle of, or on
 * from there. Null when he's been everywhere he can.
 */
export function nextWorld(levels, save, from = null) {
  const todo = (l) => l && !save.best[l.id] && isOpen(l, save);
  const at = levels.findIndex((l) => l.id === (from || save.last));
  if (!from && todo(levels[at])) return levels[at];
  return levels.slice(at + 1).find((l) => !l.bonus && todo(l)) || levels.find((l) => !l.bonus && todo(l)) || levels.find(todo) || null;
}
