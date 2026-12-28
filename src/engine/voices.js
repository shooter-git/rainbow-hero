// How many sounds may play at once. On its own the game has no limit, as it never had. Inside All the
// Spaces the app says how capable the device is (src/host.js), and phones allow 16: a new sound
// (or note, or wobble) that would go over is simply left out, which is hard to hear in a busy mix.
export const voices = { max: Infinity, live: 0 };

/** Whether a sound may start. If so, it counts until it ends. Call just before starting it. */
export function claim(src) {
  if (voices.max === Infinity) return true;
  if (voices.live >= voices.max) return false;
  voices.live++;
  src.addEventListener('ended', () => voices.live--, { once: true });
  return true;
}
