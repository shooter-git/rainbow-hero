// Where the game is running: on its own (a web page or the installed app), or inside All the Spaces
// as a creation on an object in someone's space.
//
// All the Spaces builds the game with Vite, which is the only place `import.meta.env` exists. On its
// own the game runs straight from these files, nothing here loads, and everything behaves exactly as
// it always has: saves in this browser's localStorage, the offline service worker, gamepads.
//
// Inside All the Spaces the game is in a sealed frame: no localStorage or service worker, saves go
// through the app (each person keeps their own), the app's small menu button sits in the top-left
// corner, and gamepads are read by the app and relayed.
import { voices } from './engine/voices.js';

export const inSpaces = !!import.meta.env;

let portal = null;

/** Connect to the app (inside All the Spaces only). Call once, before reading the save. */
export async function connectHost() {
  if (!inSpaces) return;
  const { connect } = await import('@allthespaces/portal');
  portal = await connect();
  // As many sounds at once as the device is meant to manage (src/engine/voices.js).
  voices.max = { low: 16, mid: 32, high: 64 }[portal.tier] ?? 16;
  const root = document.documentElement;
  root.classList.add('in-spaces');
  const fit = (v) => {
    // The screen's own notches and bars. (The app's menu button sits in the top-left corner,
    // which the HUD keeps clear: html.in-spaces in style.css.)
    const s = v.safeArea;
    root.style.setProperty('--safe-t', `${s.top}px`);
    root.style.setProperty('--safe-r', `${s.right}px`);
    root.style.setProperty('--safe-b', `${s.bottom}px`);
    root.style.setProperty('--safe-l', `${s.left}px`);
  };
  fit(portal.viewport);
  portal.onViewport(fit);
  portal.onExit(() => flush());
}

/** How capable the app says this device is ('low', 'mid' or 'high'), inside All the Spaces. */
export const hostTier = () => portal?.tier ?? null;

/** The app covering the game (chat open, the tab hidden), and uncovering it. */
export function onHostCover(covered, uncovered) {
  if (!portal) return;
  portal.on('pause', covered);
  portal.on('resume', uncovered);
}

/**
 * Inside All the Spaces: the app's sound (one audio context for everything), and where the game's
 * mix goes, so the app can fade it when it covers the game or someone leaves. Null on its own.
 */
export function hostAudio() {
  return portal && { context: portal.audio.context, output: portal.audio.bus('sfx') };
}

/** Read a saved string (null when there isn't one). */
export async function readSaved(key) {
  if (portal) return portal.storage.getItem(key);
  try { return localStorage.getItem(key); } catch { return null; }
}

// Inside All the Spaces a save is a request to the app, and there's a limit on how many a minute,
// so a burst of changes (dragging a volume slider) is saved once, a second after the last one.
const waiting = new Map();
let timer = 0;
/** Save a string: straight away on its own, a moment later inside All the Spaces. */
export function writeSaved(key, value) {
  if (!portal) { try { localStorage.setItem(key, value); } catch {} return; }
  waiting.set(key, value);
  clearTimeout(timer);
  timer = setTimeout(flush, 1000);
}
function flush() {
  clearTimeout(timer);
  const all = [...waiting];
  waiting.clear();
  return Promise.all(all.map(([k, v]) => portal.storage.setItem(k, v).catch((err) => console.warn('not saved', err))));
}

/** Tell the app the game looks right, which lifts its loading veil. Safe to call more than once. */
let readyTold = false;
export function hostReady() {
  if (!portal || readyTold) return;
  readyTold = true;
  portal.ready();
}

/**
 * The connected gamepads. Inside All the Spaces the frame can't read them: the app relays them
 * through the SDK (plain numbers), turned here into what the browser would give.
 */
export function gamepads() {
  if (portal) {
    return (portal.input.gamepads?.() ?? []).map((p) => ({
      connected: true,
      index: p.index,
      axes: p.axes,
      buttons: p.buttons.map((value) => ({ pressed: value > 0.5, value })),
    }));
  }
  try { return navigator.getGamepads?.() || []; } catch { return []; }
}
