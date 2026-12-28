// Being an app: full screen, installing to the home screen, and picking up new versions.
//
// Phones and tablets go full screen by themselves when a world starts (that needs a tap, and the
// tap on the world card is one). iPhones have no full screen for web pages, so there the way to
// fill the screen is the Home Screen app: the Install button shows how to add it.
const $ = (s) => document.querySelector(s);
const root = document.documentElement;

// Opened from its own icon? (Read once, at the start: a page that has gone full screen also
// matches "display-mode: fullscreen".)
export const installed = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const requestFull = root.requestFullscreen || root.webkitRequestFullscreen;
const exitFull = document.exitFullscreen || document.webkitExitFullscreen;
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const canFull = !installed && !!requestFull && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);

function goFull() {
  // (Refused without a tap or key press, e.g. from a gamepad button: then nothing changes.)
  try { return Promise.resolve(requestFull.call(root, { navigationUI: 'hide' })).catch(() => {}); } catch { return Promise.resolve(); }
}
function toggleFull() { if (isFull()) exitFull.call(document); else goFull(); }

/** A world was tapped: fill the screen on phones and tablets. If they leave it, don't insist. */
let leftFull = false;
export function playFull() {
  if (canFull && !isFull() && !leftFull && matchMedia('(pointer: coarse)').matches) goFull();
}

/** Wire up the full-screen and install buttons. */
export function setupApp({ audio, show }) {
  const buttons = [...document.querySelectorAll('.full-btn')];
  const label = () => {
    for (const b of buttons) { b.hidden = !canFull; b.textContent = isFull() ? '⛶ Exit full screen' : '⛶ Full screen'; }
  };
  for (const b of buttons) b.addEventListener('click', () => { audio.play('tap'); toggleFull(); });
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(type, () => { leftFull = !isFull(); label(); });
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && canFull && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull();
  });
  label();

  const install = $('#installBtn');
  let offer = null; // the browser's own install prompt, when it has one
  install.hidden = installed || !iOS;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; install.hidden = false; });
  addEventListener('appinstalled', () => { offer = null; install.hidden = true; });
  install.addEventListener('click', async () => {
    audio.play('tap');
    if (!offer) { show('installScreen'); return; }
    offer.prompt();
    const { outcome } = await offer.userChoice;
    offer = null; // (each prompt can only be used once)
    if (outcome === 'accepted') install.hidden = true;
  });
  $('#installDone').addEventListener('click', () => { audio.play('tap'); show('titleScreen'); });
}

/**
 * Offline play and updates (sw.js). A new version is fetched whole in the background, then the page
 * reloads into it, but only on the title screen: never in the middle of a world.
 * Call the returned function on arriving at the title screen.
 */
export function setupUpdates(onTitle) {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return () => {};
  const sw = navigator.serviceWorker;
  let ready = false;
  let reg = null;
  const hadVersion = !!sw.controller; // (the very first visit isn't an update)
  const swap = () => { if (ready && onTitle()) { ready = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (hadVersion) { ready = true; swap(); } });
  addEventListener('load', async () => { reg = await sw.register('sw.js').catch(() => null); });
  return () => { swap(); reg?.update().catch(() => {}); };
}
