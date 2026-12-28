// Inside All the Spaces the playing HUD folds down to what matters every second (hearts, crayons
// and pause), so the world gets the screen. Tapping the hearts or the ⋯ button shows the rest
// (the toy, stars, meters and camera view) and it folds back by itself a few seconds later; it
// also opens for a moment when something there changes (a new toy, a super move ready).
// On its own the game always shows everything, as it always has: none of this is set up.
import { inSpaces } from './host.js';

const OPEN_FOR = 4000;

export function foldingHud(hud) {
  if (!inSpaces) return { wake() {} };
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'hudFold';
  toggle.className = 'round-btn hud-fold';
  toggle.textContent = '⋯';
  hud.querySelector('.hud-right').insertBefore(toggle, hud.querySelector('#pauseBtn'));
  let timer = 0;
  const fold = () => {
    clearTimeout(timer);
    hud.classList.add('folded');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Show the toy, stars and meters');
  };
  const wake = () => {
    hud.classList.remove('folded');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Show less');
    clearTimeout(timer);
    timer = setTimeout(fold, OPEN_FOR);
  };
  toggle.addEventListener('click', () => (hud.classList.contains('folded') ? wake() : fold()));
  hud.querySelector('.hud-left .hud-row').addEventListener('click', wake);
  // Using what's open (picking a toy) keeps it open a little longer.
  hud.addEventListener('pointerdown', (e) => { if (!hud.classList.contains('folded') && e.target !== toggle) wake(); });
  fold();
  return { wake };
}
