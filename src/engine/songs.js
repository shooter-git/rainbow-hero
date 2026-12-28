// Music and background sounds made on the fly with Web Audio, for the "Around the World" levels:
// synthesized instruments (accordion, mandolin, banjo, fiddle, oud, steel drum, marimba, music box,
// fair organ, alphorn, harp, brass, pads...), a drum kit with world percussion, a step sequencer
// that can build up for bosses, and ambience beds (waves, wind, crowds, bubbles, farm, kitchen...).
//
// Song notation: each part is a string of space-separated 16th-note steps.
//   1..7   scale degree (in the song's mode)      '  up an octave   ,  down an octave
//   -      hold the previous note                 .  rest
//   [135]  a chord (degrees stacked)
// Drum parts use x (hit), o (soft hit) and . (rest).
import { claim } from './voices.js';

const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], hijaz: [0, 1, 4, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9, 12, 14],
};
const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---- Instruments: (ctx, out, t, f, dur, vel, noise) -> schedules sound ------------------------------
function env(ctx, g, t, a, peak, d, sustain, rel, end) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * sustain), t + a + d);
  g.gain.setValueAtTime(Math.max(0.0002, peak * sustain), end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
}
function osc(ctx, type, f, t, stop, dest, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  if (claim(o)) { o.connect(dest); o.start(t); o.stop(stop); }
  return o;
}
function vibrato(ctx, o, t, stop, rate = 5.5, cents = 12, delay = 0.12) {
  const l = ctx.createOscillator(), lg = ctx.createGain();
  if (!claim(l)) return;
  l.frequency.value = rate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(cents, t + delay + 0.1);
  l.connect(lg).connect(o.detune); l.start(t); l.stop(stop);
}
function filt(ctx, type, f, q, dest) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
function noiseSrc(ctx, noise, t, stop, dest) { const s = ctx.createBufferSource(); s.buffer = noise; if (claim(s)) { s.connect(dest); s.start(t, Math.random() * 0.8); s.stop(stop); } return s; }

const INST = {
  accordion(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const bp = filt(ctx, 'bandpass', 1500, 0.7, g); g.connect(out);
    const trem = ctx.createGain(); trem.connect(bp);
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 6.2; lg.gain.value = 0.25; l.connect(lg).connect(trem.gain); trem.gain.value = 0.8;
    const end = t + dur;
    if (claim(l)) { l.start(t); l.stop(end + 0.2); }
    osc(ctx, 'sawtooth', f, t, end + 0.2, trem, -9); osc(ctx, 'sawtooth', f, t, end + 0.2, trem, 9); osc(ctx, 'square', f * 2, t, end + 0.2, trem, 3);
    env(ctx, g, t, 0.04, 0.09 * v, 0.1, 0.85, 0.1, end);
  },
  mandolin(ctx, out, t, f, dur, v) {
    // Tremolo picking: quick repeated plucks for the whole note.
    const n = Math.max(1, Math.floor(dur / 0.07));
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.07, g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 3500, 1, g); g.connect(out);
      osc(ctx, 'triangle', f, tt, tt + 0.15, lp); osc(ctx, 'sawtooth', f * 2, tt, tt + 0.15, lp, 5);
      env(ctx, g, tt, 0.003, (i === 0 ? 0.12 : 0.07) * v, 0.1, 0.2, 0.03, tt + 0.08);
    }
  },
  banjo(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.connect(g); g.connect(out);
    lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.25);
    osc(ctx, 'sawtooth', f, t, t + 0.5, lp); osc(ctx, 'square', f * 2.01, t, t + 0.3, lp);
    env(ctx, g, t, 0.002, 0.13 * v, 0.18, 0.05, 0.12, t + Math.min(dur, 0.25));
  },
  fiddle(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 2600, 1.5, g); g.connect(out);
    const end = t + dur;
    const o = osc(ctx, 'sawtooth', f, t, end + 0.15, lp); vibrato(ctx, o, t, end + 0.15, 6, 14, 0.08);
    env(ctx, g, t, 0.06, 0.08 * v, 0.1, 0.85, 0.08, end);
  },
  oud(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 2200, 2, g); g.connect(out);
    const o = osc(ctx, 'triangle', f * 1.012, t, t + 0.9, lp); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    osc(ctx, 'sawtooth', f, t, t + 0.5, lp, 4);
    env(ctx, g, t, 0.003, 0.13 * v, 0.35, 0.15, 0.2, t + Math.min(dur, 0.5));
  },
  steeldrum(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); g.connect(out);
    osc(ctx, 'sine', f, t, t + 0.9, g); const g2 = ctx.createGain(); g2.gain.value = 0.45; g2.connect(g); osc(ctx, 'sine', f * 2, t, t + 0.6, g2);
    const g3 = ctx.createGain(); g3.gain.value = 0.2; g3.connect(g); osc(ctx, 'sine', f * 3.01, t, t + 0.4, g3);
    env(ctx, g, t, 0.004, 0.16 * v, 0.45, 0.1, 0.2, t + Math.min(dur, 0.4));
  },
  marimba(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); g.connect(out);
    osc(ctx, 'sine', f, t, t + 0.6, g); const g2 = ctx.createGain(); g2.gain.value = 0.18; g2.connect(g); osc(ctx, 'sine', f * 4, t, t + 0.15, g2);
    env(ctx, g, t, 0.003, 0.18 * v, 0.35, 0.05, 0.15, t + 0.2);
  },
  musicbox(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); g.connect(out);
    osc(ctx, 'sine', f * 2, t, t + 1.6, g); const g2 = ctx.createGain(); g2.gain.value = 0.3; g2.connect(g); osc(ctx, 'sine', f * 4.01, t, t + 0.8, g2);
    env(ctx, g, t, 0.002, 0.1 * v, 1.2, 0.05, 0.3, t + 0.3);
  },
  organ(ctx, out, t, f, dur, v) { // fairground calliope / band organ: soft pipes, not a buzzy square
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 2600, 0.5, g); g.connect(out); const end = t + dur;
    const o1 = osc(ctx, 'triangle', f, t, end + 0.08, lp); vibrato(ctx, o1, t, end + 0.08, 6, 14, 0.04);
    for (const [m, a] of [[2, 0.45], [3, 0.18], [4, 0.12]]) { const gg = ctx.createGain(); gg.gain.value = a; gg.connect(lp); osc(ctx, 'sine', f * m, t, end + 0.08, gg); }
    env(ctx, g, t, 0.015, 0.075 * v, 0.06, 0.85, 0.07, end);
  },
  chip(ctx, out, t, f, dur, v) { // a friendly video-game lead: a soft pulse with a little shimmer
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 3200, 0.7, g); g.connect(out); const end = t + dur;
    const o = osc(ctx, 'square', f, t, end + 0.05, lp, 0); vibrato(ctx, o, t, end + 0.05, 5.5, 8, 0.15);
    const g2 = ctx.createGain(); g2.gain.value = 0.6; g2.connect(lp); osc(ctx, 'triangle', f, t, end + 0.05, g2, 6);
    env(ctx, g, t, 0.006, 0.045 * v, 0.06, 0.7, 0.05, end);
  },
  brass(ctx, out, t, f, dur, v) { // warmer horns: a softer filter swell and a touch of vibrato
    const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.connect(g); g.connect(out);
    const end = t + dur;
    lp.frequency.setValueAtTime(450, t); lp.frequency.exponentialRampToValueAtTime(2000, t + 0.09); lp.frequency.exponentialRampToValueAtTime(1150, t + 0.35);
    const a = osc(ctx, 'sawtooth', f, t, end + 0.1, lp, -6), b = osc(ctx, 'sawtooth', f, t, end + 0.1, lp, 6);
    vibrato(ctx, a, t, end + 0.1, 5, 9, 0.2); vibrato(ctx, b, t, end + 0.1, 5.3, 9, 0.2);
    const gs = ctx.createGain(); gs.gain.value = 0.5; gs.connect(g); osc(ctx, 'sine', f, t, end + 0.1, gs);
    env(ctx, g, t, 0.035, 0.07 * v, 0.15, 0.7, 0.08, end);
  },
  alphorn(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 900, 1, g); g.connect(out); const end = t + dur;
    const o = osc(ctx, 'triangle', f, t, end + 0.3, lp); vibrato(ctx, o, t, end + 0.3, 4.5, 8, 0.3);
    osc(ctx, 'sine', f * 2, t, end + 0.3, lp);
    env(ctx, g, t, 0.18, 0.16 * v, 0.2, 0.8, 0.25, end);
  },
  flute(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); g.connect(out); const end = t + dur;
    const o = osc(ctx, 'sine', f, t, end + 0.15, g); vibrato(ctx, o, t, end + 0.15, 5, 10, 0.15);
    env(ctx, g, t, 0.06, 0.1 * v, 0.1, 0.85, 0.1, end);
  },
  harp(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 3000, 1, g); g.connect(out);
    osc(ctx, 'triangle', f, t, t + 1.4, lp); osc(ctx, 'sine', f * 2, t, t + 0.8, lp);
    env(ctx, g, t, 0.003, 0.1 * v, 1.0, 0.1, 0.3, t + 0.3);
  },
  pad(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 1300, 0.5, g); g.connect(out); const end = t + dur;
    for (const d of [-12, 0, 11]) osc(ctx, 'sawtooth', f, t, end + 0.6, lp, d);
    env(ctx, g, t, 0.35, 0.035 * v, 0.2, 0.9, 0.5, end);
  },
  bass(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 700, 1, g); g.connect(out);
    osc(ctx, 'triangle', f, t, t + dur + 0.1, lp); osc(ctx, 'sine', f / 2, t, t + dur + 0.1, lp);
    env(ctx, g, t, 0.005, 0.22 * v, 0.15, 0.55, 0.06, t + dur);
  },
  tuba(ctx, out, t, f, dur, v) {
    const g = ctx.createGain(); const lp = filt(ctx, 'lowpass', 500, 1, g); g.connect(out);
    osc(ctx, 'sawtooth', f, t, t + dur + 0.1, lp); osc(ctx, 'sine', f, t, t + dur + 0.1, lp);
    env(ctx, g, t, 0.02, 0.18 * v, 0.1, 0.6, 0.06, t + dur * 0.8);
  },
};

// ---- Drums --------------------------------------------------------------------------------------
const DRUMS = {
  kick(ctx, out, t, v) { const g = ctx.createGain(); g.connect(out); const o = osc(ctx, 'sine', 150, t, t + 0.35, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); env(ctx, g, t, 0.002, 0.5 * v, 0.2, 0.01, 0.05, t + 0.2); },
  snare(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t, t + 0.2, filt(ctx, 'bandpass', 1800, 0.8, g)); osc(ctx, 'triangle', 190, t, t + 0.1, g); env(ctx, g, t, 0.002, 0.22 * v, 0.12, 0.01, 0.03, t + 0.12); },
  brush(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t, t + 0.25, filt(ctx, 'highpass', 2500, 0.5, g)); env(ctx, g, t, 0.02, 0.06 * v, 0.15, 0.2, 0.05, t + 0.18); },
  hat(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t, t + 0.06, filt(ctx, 'highpass', 7500, 0.7, g)); env(ctx, g, t, 0.001, 0.07 * v, 0.04, 0.01, 0.01, t + 0.04); },
  clap(ctx, out, t, v, noise) { for (const d of [0, 0.012, 0.025]) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t + d, t + d + 0.1, filt(ctx, 'bandpass', 1200, 1, g)); env(ctx, g, t + d, 0.001, 0.12 * v, 0.06, 0.01, 0.02, t + d + 0.06); } },
  cowbell(ctx, out, t, v) { const g = ctx.createGain(); const bp = filt(ctx, 'bandpass', 900, 2, g); g.connect(out); osc(ctx, 'square', 545, t, t + 0.35, bp); osc(ctx, 'square', 815, t, t + 0.35, bp); env(ctx, g, t, 0.001, 0.12 * v, 0.25, 0.05, 0.05, t + 0.2); },
  tabla(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); const o = osc(ctx, 'sine', 330, t, t + 0.3, g); o.frequency.exponentialRampToValueAtTime(190, t + 0.18); noiseSrc(ctx, noise, t, t + 0.02, filt(ctx, 'highpass', 3000, 1, g)); env(ctx, g, t, 0.002, 0.25 * v, 0.2, 0.05, 0.05, t + 0.15); },
  darbuka(ctx, out, t, v) { const g = ctx.createGain(); g.connect(out); const o = osc(ctx, 'sine', 120, t, t + 0.3, g); o.frequency.exponentialRampToValueAtTime(70, t + 0.2); env(ctx, g, t, 0.002, 0.35 * v, 0.2, 0.02, 0.05, t + 0.2); },
  shaker(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t, t + 0.08, filt(ctx, 'highpass', 5000, 0.5, g)); env(ctx, g, t, 0.015, 0.05 * v, 0.04, 0.01, 0.02, t + 0.05); },
  wood(ctx, out, t, v) { const g = ctx.createGain(); g.connect(out); osc(ctx, 'sine', 950, t, t + 0.08, g); env(ctx, g, t, 0.001, 0.18 * v, 0.05, 0.01, 0.01, t + 0.04); },
  sleigh(ctx, out, t, v, noise) { const g = ctx.createGain(); g.connect(out); noiseSrc(ctx, noise, t, t + 0.2, filt(ctx, 'highpass', 8000, 0.5, g)); for (const f of [2600, 3300, 4100]) osc(ctx, 'sine', f + Math.random() * 80, t, t + 0.2, g); env(ctx, g, t, 0.003, 0.04 * v, 0.15, 0.05, 0.05, t + 0.12); },
  bell(ctx, out, t, v) { const g = ctx.createGain(); g.connect(out); for (const [m, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) { const gg = ctx.createGain(); gg.gain.value = a; gg.connect(g); osc(ctx, 'sine', 523 * m, t, t + 2, gg); } env(ctx, g, t, 0.002, 0.07 * v, 1.6, 0.01, 0.2, t + 0.5); },
  zap(ctx, out, t, v) { const g = ctx.createGain(); g.connect(out); const o = osc(ctx, 'square', 1800, t, t + 0.15, g); o.frequency.exponentialRampToValueAtTime(300, t + 0.12); env(ctx, g, t, 0.002, 0.05 * v, 0.1, 0.01, 0.02, t + 0.1); },
};

// ---- Songs ----------------------------------------------------------------------------------------
// steps: steps per bar (16 = 4/4, 12 = waltz). Parts loop at their own length.
export const SONGS = {
  // Pinball Palace: an arcade funk groove with brass stabs.
  pinball: { bpm: 128, root: 62, mode: 'mixolydian', steps: 16, parts: [
    { inst: 'chip', oct: 1, v: 0.9, seq: "5 . 5 . 7 . 1' . 7 . 5 . 4 . 5 - 5 . 5 . 7 . 1' . 2' . 1' . 7 - 5 . 4 . 4 . 6 . 7 . 6 . 4 . 2 . 4 - 3 . 2 . 1 . 3 . 5 . 4 . 3 . 2 - - -" },
    { inst: 'brass', oct: 0, v: 0.8, seq: ". . . . [135] . . . . . . . [135] . . . . . . . [461] . . . . . . . [572] . [572] ." },
    { inst: 'bass', oct: -2, v: 1, seq: "1 . 1' . 1 . 5, . 7, . 1 . 5, . 7, . 1 . 1' . 1 . 5, . 4, . 4 . 5, . 6, . 7, ." },
  ], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', clap: '............x...' }, hype: { hat: 'xxxxxxxxxxxxxxxx', zap: 'x.......x.......' } },

  // Saturn's Rings: slow, glowing space music.
  saturn: { bpm: 84, root: 60, mode: 'lydian', steps: 16, parts: [
    { inst: 'musicbox', oct: 1, v: 0.9, seq: "1 . 3 . 5 . 7 . 2' . 7 . 5 . 3 . 4 . 6 . 1' . 3' . 1' . 6 . 4 . 5 . 7 . 2' . 4' . 2' . 7 . 5 . 6 . 4 . 2 . 7, . 5, . 7, . 2 ." },
    { inst: 'pad', oct: 0, v: 1, seq: "[135] - - - - - - - - - - - - - - - [246] - - - - - - - - - - - - - - - [572] - - - - - - - - - - - - - - - [461] - - - - - - - - - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.7, seq: "1 - - - - - - - . . . . . . . . 2 - - - - - - - . . . . . . . . 5, - - - - - - - . . . . . . . . 4, - - - - - - - . . . . . . . ." },
  ], drums: { shaker: '....o.......o...' }, hype: { kick: 'x.......x.......', snare: '........x.......' } },

  // Great Barrier Reef: a sunny calypso on steel drums and marimba.
  reef: { bpm: 108, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'steeldrum', oct: 1, v: 1, seq: "3 . 5 . 6 5 . 3 . 5 . 1' . . 6 . 5 . 3 . 2 . 3 5 . 6 . 5 . . . . 4 . 6 . 1' 6 . 4 . 6 . 2' . . 1' . 7 . 5 . 4 . 3 . 2 . 1 . . . . ." },
    { inst: 'marimba', oct: 0, v: 0.8, seq: "1 5 1' 5 1 5 1' 5 4 1' 4' 1' 4 1' 4' 1' 5 2' 5' 2' 5 2' 5' 2' 1 5 1' 5 1 5 1' 5" },
    { inst: 'bass', oct: -2, v: 1, seq: "1 . . 1 . . 5, . 4, . . 4, . . 1 . 5, . . 5, . . 2 . 1 . . 1 . . 5, ." },
  ], drums: { kick: 'x..x..x.x..x..x.', shaker: 'x.xxx.xxx.xxx.xx', wood: '..x...x...x...x.' }, hype: { snare: '....x.......x...', clap: '............x...' } },

  // Venice at High Tide: a mandolin waltz with an accordion oom-pah-pah.
  venice: { bpm: 150, root: 62, mode: 'major', steps: 12, parts: [
    { inst: 'mandolin', oct: 1, v: 0.9, seq: "5 - - . 3 . 5 - - 1' - - 7 - - . 6 . 5 - - . . . 4 - - . 6 . 1' - - 3' - - 2' - - 1' . 7 . 1' - - . . ." },
    { inst: 'accordion', oct: 0, v: 0.8, seq: ". . . . [135] . . . [135] . . . . . . . [135] . . . [135] . . . . . . . [461] . . . [461] . . . . . . . [572] . . . [572] . . ." },
    { inst: 'tuba', oct: -2, v: 1, seq: "1 . . . . . . . . . . . 5, . . . . . . . . . . . 4, . . . . . . . . . . . 5, . . . . . . . . . . ." },
  ], drums: { bell: 'x...........' + '.'.repeat(36) }, hype: { wood: '....x...x...' } },

  // Antarctica: a twinkly music box with sleigh bells.
  polar: { bpm: 96, root: 64, mode: 'major', steps: 16, parts: [
    { inst: 'musicbox', oct: 1, v: 1, seq: "5 . 3 . 1 . 3 . 5 . 5 . 5 - - . 6 . 5 . 4 . 3 . 2 . 3 . 4 - - . 5 . 3 . 1 . 3 . 5 . 5 . 5 . 6 . 5 . 4 . 3 . 2 . 2 . 1 - - ." },
    { inst: 'harp', oct: 0, v: 0.7, seq: "1 3 5 1' 5 3 1 3 4 6 1' 4' 1' 6 4 6 5 7 2' 5' 2' 7 5 7 1 3 5 1' 5 3 1 3" },
    { inst: 'pad', oct: -1, v: 1, seq: "[135] - - - - - - - - - - - - - - - [461] - - - - - - - - - - - - - - - [572] - - - - - - - - - - - - - - - [135] - - - - - - - - - - - - - - -" },
  ], drums: { sleigh: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x...x...x...x...', sleigh: 'xxxxxxxxxxxxxxxx' } },

  // Upside-Down Sky Kingdom: a harp and flute daydream (it runs backwards when gravity flips).
  sky: { bpm: 100, root: 65, mode: 'lydian', steps: 16, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "1 - 3 - 5 - 7 - 1' - - - 7 - 5 - 6 - - - 4 - 2 - 3 - - - . . . . 5 - 7 - 2' - 4' - 3' - 2' - 1' - 7 - 1' - - - - - - - . . . . . . . ." },
    { inst: 'harp', oct: 0, v: 0.8, seq: "1 3 5 7 1' 7 5 3 2 4 6 1' 2' 1' 6 4 5 7 2' 4' 5' 4' 2' 7 4 6 1' 3' 4' 3' 1' 6" },
    { inst: 'pad', oct: -1, v: 1, seq: "[135] - - - - - - - - - - - - - - - [246] - - - - - - - - - - - - - - -" },
  ], drums: { shaker: '..o...o...o...o.' }, hype: { kick: 'x.......x.......', clap: '....x.......x...' } },

  // Giant's Kitchen: a jazzy cooking-show swing.
  kitchen: { bpm: 124, root: 57, mode: 'dorian', steps: 16, swing: 0.6, parts: [
    { inst: 'brass', oct: 1, v: 0.9, seq: "5 . 7 . 1' . . 7 . 5 . 4 . 3 . . 1 . 3 . 5 . 7 . 6 - - . . . . . 4 . 6 . 1' . . 6 . 4 . 3 . 2 . . 5 . 4 . 3 . 2 . 1 - - . . . . ." },
    { inst: 'organ', oct: 0, v: 0.6, seq: ". . [135] . . . [135] . . . [135] . . . [135] . . . [461] . . . [461] . . . [461] . . . [461] ." },
    { inst: 'bass', oct: -2, v: 1, seq: "1 . 3 . 5 . 6 . 7 . 6 . 5 . 3 . 4 . 6 . 1' . 6 . 4 . 3 . 2 . 7, ." },
  ], drums: { brush: 'x.x.x.x.x.x.x.x.', snare: '....o.......o...', hat: '..x...x...x...x.' }, hype: { kick: 'x..x....x..x....', snare: '....x.......x...' } },

  // Egyptian Desert: an oud melody over tabla and a drone.
  egypt: { bpm: 100, root: 62, mode: 'hijaz', steps: 16, parts: [
    { inst: 'oud', oct: 1, v: 1, seq: "1 . 2 . 3 . 2 . 1 . . . 5 . 4 3 2 . 3 . 4 . 3 . 2 . 1 . . . 5 . 6 . 7 . 1' . 7 . 6 . 5 . 4 . 3 . 4 . 3 . 2 . 1 . 2 . 1 . . . . ." },
    { inst: 'pad', oct: -1, v: 1, seq: "[15] - - - - - - - - - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.7, seq: "1 . . . . . 1 . . . 1 . . . . . 1 . . . . . 1 . . . 5, . 4, . . ." },
  ], drums: { darbuka: 'x.....x...x.....', tabla: '..x.x...x.x.x.x.', shaker: 'o.o.o.o.o.o.o.o.' }, hype: { tabla: 'x.xxx.xxx.xxx.xx', clap: '....x.......x...' } },

  // County Fair: bluegrass banjo rolls and a fiddle, with a woodblock clip-clop.
  farm: { bpm: 138, root: 67, mode: 'major', steps: 16, parts: [
    { inst: 'fiddle', oct: 1, v: 1, seq: "5 - 3 . 5 . 1' . 7 . 5 . 3 - - . 4 - 6 . 1' . 6 . 5 . 3 . 2 - - . 5 - 3 . 5 . 1' . 2' . 1' . 7 . 6 . 5 . 4 . 3 . 2 . 1 . 2 . 1 - - ." },
    { inst: 'banjo', oct: 0, v: 0.9, seq: "1 3 5 1' 3 5 1 3 1 3 5 1' 3 5 1 3 4 6 1' 4' 6 1' 4 6 5 7 2' 5' 7 2' 5 7" },
    { inst: 'bass', oct: -2, v: 1, seq: "1 . 5, . 1 . 5, . 4, . 1 . 4, . 1 . 5, . 2 . 5, . 2 . 1 . 5, . 1 . 5, ." },
  ], drums: { wood: 'x...x...x...x...', shaker: '..x...x...x...x.', cowbell: '................' }, hype: { kick: 'x...x...x...x...', snare: '....x.......x...' } },

  // Buc-ee's Christmas: a Texas-country Jingle Bells (the old public-domain carol): fiddle tune,
  // banjo rolls, an oom-pah tuba, a twinkly glockenspiel and sleigh bells all the way.
  bucees: { bpm: 132, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'fiddle', oct: 1, v: 1, seq: "3 - - - 3 - - - 3 - - - - - - - 3 - - - 3 - - - 3 - - - - - - - 3 - - - 5 - - - 1 - - - - - 2 - 3 - - - - - - - - - - - - - - - 4 - - - 4 - - - 4 - - - - - 4 - 4 - - - 3 - - - 3 - - - 3 - 3 - 3 - - - 2 - - - 2 - - - 3 - - - 2 - - - - - - - 5 - - - - - - - 3 - - - 3 - - - 3 - - - - - - - 3 - - - 3 - - - 3 - - - - - - - 3 - - - 5 - - - 1 - - - - - 2 - 3 - - - - - - - - - - - - - - - 4 - - - 4 - - - 4 - - - - - 4 - 4 - - - 3 - - - 3 - - - 3 - 3 - 5 - - - 5 - - - 4 - - - 2 - - - 1 - - - - - - - . - - - . - - -" },
    { inst: 'banjo', oct: 0, v: 0.5, seq: "1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 4, 6, 1 4 1 6, 4, 6, 4, 6, 1 4 1 6, 4, 6, 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 2 4 6 2' 6 4 2 4 2 4 6 2' 6 4 2 4 5, 7, 2 5 2 7, 5, 7, 5, 7, 2 5 2 7, 5, 7, 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 4, 6, 1 4 1 6, 4, 6, 4, 6, 1 4 1 6, 4, 6, 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 5, 7, 2 5 2 7, 5, 7, 5, 7, 2 5 2 7, 5, 7, 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3" },
    { inst: 'tuba', oct: -2, v: 0.8, seq: "1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 4, . . . . . . . 1 . . . . . . . 1 . . . . . . . 5, . . . . . . . 2 . . . . . . . 6, . . . . . . . 5, . . . . . . . 2 . . . . . . . 1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 1 . . . . . . . 5, . . . . . . . 4, . . . . . . . 1 . . . . . . . 1 . . . . . . . 5, . . . . . . . 5, . . . . . . . 2 . . . . . . . 1 . . . . . . . 5, . . . . . . ." },
    { inst: 'musicbox', oct: 1, v: 0.35, seq: ". . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [461] . . . . . . . [461] . . . . . . . [135] . . . . . . . [135] . . . . . . . [246] . . . . . . . [246] . . . . . . . [572] . . . . . . . [572] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [135] . . . . . . . [461] . . . . . . . [461] . . . . . . . [135] . . . . . . . [135] . . . . . . . [572] . . . . . . . [572] . . . . . . . [135] . . . . . . . [135] . . ." },
  ], drums: { kick: 'x.......x.......', wood: '....x.......x...', sleigh: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x...x...x...x...', snare: '....x.......x...', sleigh: 'xxxxxxxxxxxxxxxx' } },

  // Candy Cane Lane: the old Ukrainian New Year's carol "Shchedryk" (Mykola Leontovych, 1916): its
  // four turning notes on a music box, the bass stepping down, and brass and drums for the Grump.
  gingerbread: { bpm: 168, root: 55, mode: 'minor', steps: 12, parts: [
    { inst: 'musicbox', oct: 1, v: 0.9, seq: "3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 3 - - - 2 - 3 - 1 - - - 5 - - - 5 - 5 - 4 - 3 - 4 - - - 4 - 4 - 3 - 2 - 3 - - - 3 - 3 - 2 - 1 - 3 - - - 2 - 3 - 1 - - - 5 - - - 5 - 5 - 4 - 3 - 4 - - - 4 - 4 - 3 - 2 - 3 - - - 3 - 3 - 2 - 1 - 3 - - - 2 - 3 - 1 - - - 5, - 6, - 7, - 1 - 2 - 3 - 4 - - - 3 - - - 1 - - - 5, - 6, - 7, - 1 - 2 - 3 - 4 - - - 3 - - - 1 - - -" },
    { inst: 'marimba', oct: 0, v: 0.45, seq: ". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 1 . 5 . 1' . 5 . 3 . 5 . 7, . 5 . 7 . 5 . 3 . 5 . 6, . 3 . 6 . 3 . 1 . 3 . 5, . 3 . 5 . 3 . 1 . 3 . 1 . 5 . 1' . 5 . 3 . 5 . 7, . 5 . 7 . 5 . 3 . 5 . 6, . 3 . 6 . 3 . 1 . 3 . 5, . 3 . 5 . 3 . 1 . 3 . 1 . 5 . 1' . 5 . 3 . 5 . 7, . 5 . 7 . 5 . 3 . 5 . 6, . 3 . 6 . 3 . 1 . 3 . 5, . 3 . 5 . 3 . 1 . 3 . 5, . 2 . 5 . 2 . 7, . 2 . 1 . 3 . 5 . 3 . 1 . 5, . 5, . 2 . 5 . 2 . 7, . 2 . 1 . 3 . 5 . 3 . 1 . 5, ." },
    { inst: 'musicbox', oct: 2, v: 0.35, seq: ". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 1' - - - - - - - - - - - 7 - - - - - - - - - - - 6 - - - - - - - - - - - 5 - - - - - - - - - - - 1' - - - - - - - - - - - 7 - - - - - - - - - - - 6 - - - - - - - - - - - 5 - - - - - - - - - - - 1' - - - - - - - - - - - 7 - - - - - - - - - - - 6 - - - - - - - - - - - 5 - - - - - - - - - - - 5 - - - - - 5 - - - - - 1' - - - 5 - - - 1' - - - 5 - - - - - 5 - - - - - 1' - - - 5 - - - 1' - - -" },
    { inst: 'bass', oct: -1, v: 0.8, seq: "1 - - - - - - - - - - - 7, - - - - - - - - - - - 6, - - - - - - - - - - - 5, - - - - - - - - - - - 1 - - - - - - - - - - - 7, - - - - - - - - - - - 6, - - - - - - - - - - - 5, - - - - - - - - - - - 1 - - - - - - - 1 - - - 4, - - - - - - - 4, - - - 6, - - - - - - - 6, - - - 5, - - - - - - - 5, - - - 1 - - - - - - - 1 - - - 4, - - - - - - - 4, - - - 6, - - - - - - - 6, - - - 5, - - - - - - - 5, - - - 5, - - - 5, - - - 5, - - - 1 - - - 5, - - - 1 - - - 5, - - - 5, - - - 5, - - - 1 - - - 5, - - - 1 - - -" },
  ], drums: { sleigh: 'x...x...x...', wood: '......o...o.' }, hype: { kick: 'x...x...x...', snare: '....x...x.x.', sleigh: 'x.x.x.x.x.x.', clap: 'x...........' } },

  // Camera Carnival: the grand finale: a fairground organ and brass romp with a glockenspiel.
  carnival: { bpm: 136, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'organ', oct: 1, v: 0.8, seq: "1 . 3 . 5 . 1' . 7 . 5 . 6 . 5 . 4 . 6 . 1' . 6 . 5 . 3 . 4 . 3 . 2 . 4 . 7 . 2' . 1' . 7 . 6 . 5 . 1 . 3 . 5 . 1' . 5 . 3 . 1' - - - . . . ." },
    { inst: 'brass', oct: 0, v: 0.5, seq: ". . [135] . . . [135] . . . [135] . . . [135] . . . [461] . . . [461] . . . [461] . . . [461] . . . [572] . . . [572] . . . [572] . . . [572] . . . [135] . . . [135] . . . [135] . . . [135] ." },
    { inst: 'musicbox', oct: 1, v: 0.35, seq: "5 . . . 1' . . . 6 . . . 4 . . . 7 . . . 5 . . . 1' . . . 5 . . ." },
    { inst: 'tuba', oct: -2, v: 0.8, seq: "1 . . . 5, . . . 1 . . . 5, . . . 4, . . . 1 . . . 4, . . . 1 . . . 5, . . . 2 . . . 5, . . . 2 . . . 1 . . . 5, . . . 1 . . . 5, . . ." },
  ], drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' }, hype: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x..x....x.xx' } },

  // Starfall Observatory: a starry-night tune: a flute over a twinkling harp and soft pads, and it
  // builds up for the Prism Keeper.
  observatory: { bpm: 96, root: 65, mode: 'major', steps: 16, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "5 . . . 1' . . . 7 . 6 . 5 - - . 3 . . . 4 . . . 5 . 3 . 2 - - . 5 . . . 1' . . . 2' . 1' . 7 . 6 . 5 . . . 6 . . . 7 . 2' . 1' - - - . . . ." },
    { inst: 'harp', oct: 0, v: 0.5, seq: "1 3 5 1' 3' 1' 5 3 1 3 5 1' 3' 1' 5 3 4, 1 4 6 1' 6 4 1 5, 2 5 7 2' 7 5 2 1 3 5 1' 3' 1' 5 3 6, 1 3 6 1' 6 3 1 4, 1 4 6 1' 6 4 1 5, 2 5 7 2' 7 5 2" },
    { inst: 'pad', oct: 0, v: 0.6, seq: "[135] - - - - - - - - - - - - - - - [461] - - - - - - - [572] - - - - - - - [135] - - - - - - - [613] - - - - - - - [461] - - - - - - - [572] - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.7, seq: "1 - - - - - - - 1 - - - - - - - 4, - - - - - - - 5, - - - - - - - 1 - - - - - - - 6, - - - - - - - 4, - - - - - - - 5, - - - - - - -" },
  ], drums: { shaker: '..x...x...x...x.', zap: '..............x.' }, hype: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },

  // Crystal Cavern: a sparkly, slightly mysterious cave tune: a music box over rippling harp,
  // deep pads and a slow bass.
  crystal: { bpm: 100, root: 62, mode: 'dorian', steps: 16, parts: [
    { inst: 'musicbox', oct: 1, v: 0.9, seq: "5 . . . 3' . . . 2' . 1' . 7 . . . 6 . . . 1' . . . 5 - - - . . . . 5 . . . 3' . . . 4' . 3' . 2' . . . 1' . . . 7 . . . 1' - - - . . . ." },
    { inst: 'harp', oct: 0, v: 0.5, seq: "1 5 1' 3' 1' 5 1 5 1 5 1' 3' 1' 5 1 5 4, 1 4 6 4 1 4, 1 4, 1 4 6 4 1 4, 1 6, 3 6 1' 6 3 6, 3 6, 3 6 1' 6 3 6, 3 5, 2 5 7 5 2 5, 2 5, 2 5 7 5 2 5, 2" },
    { inst: 'pad', oct: 0, v: 0.6, seq: "[135] - - - - - - - - - - - - - - - [461] - - - - - - - - - - - - - - - [613] - - - - - - - - - - - - - - - [572] - - - - - - - - - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.7, seq: "1 - - - - - - - 1 - - - - - - - 4, - - - - - - - 4, - - - - - - - 6, - - - - - - - 6, - - - - - - - 5, - - - - - - - 5, - - - - - - -" },
  ], drums: { shaker: '..x...x...x...x.', wood: 'x.......x.......' }, hype: { kick: 'x...x...x...x...', hat: 'x.x.x.x.x.x.x.x.' } },

  // Clockwork Carnival: a fairground calliope waltz: oom-pah-pah on the tuba and organ, with a
  // music box twinkling and the clock ticking along.
  clockwork: { bpm: 156, root: 62, mode: 'major', steps: 12, parts: [
    { inst: 'organ', oct: 1, v: 0.9, seq: "1 - - - 3 - - - 5 - - - 1' - - - - - 7 - 6 - 5 - 4 - - - 6 - - - 1' - - - 5 - - - - - - - . . . . 5 - - - 4 - - - 3 - - - 2 - - - 4 - - - 7, - - - 1 - - - 3 - 5 - 1' - - - 1 - - - - - - - . . . ." },
    { inst: 'musicbox', oct: 0, v: 0.45, seq: ". . . . [135] . . . [135] . . . . . . . [135] . . . [135] . . . . . . . [461] . . . [461] . . . . . . . [135] . . . [135] . . . . . . . [135] . . . [135] . . . . . . . [572] . . . [572] . . . . . . . [572] . . . [572] . . . . . . . [135] . . . [135] . . ." },
    { inst: 'tuba', oct: -2, v: 0.8, seq: "1 . . . . . . . . . . . 1 . . . . . . . . . . . 4, . . . . . . . . . . . 1 . . . . . . . . . . . 1 . . . . . . . . . . . 5, . . . . . . . . . . . 5, . . . . . . . . . . . 1 . . . . . . . . . . ." },
  ], drums: { kick: 'x...........', wood: '....x...x...', bell: '............' }, hype: { kick: 'x...x...x...', snare: '....x...x...' } },

  // Parade of Pages: a marching band: brass tune, glockenspiel, oom-pah tuba and a snappy snare.
  parade: { bpm: 120, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'brass', oct: 1, v: 0.95, seq: "1 . 1 . 3 . 5 . 5 - 3 . 5 - - . 6 . 6 . 5 . 3 . 4 - 2 - - - . . 1 . 1 . 3 . 5 . 1' - 6 . 5 . 3 . 4 . 2 . 7, . 2 . 1 - - - . . . ." },
    { inst: 'musicbox', oct: 1, v: 0.35, seq: "5 . . . 5 . . . 6 . . . 5 . . . 4 . . . 4 . . . 2 . . . 5, . . . 5 . . . 5 . . . 1' . . . 5 . . . 4 . . . 7, . . . 1 . . . . . . ." },
    { inst: 'tuba', oct: -2, v: 0.8, seq: "1 . . . 5, . . . 1 . . . 5, . . . 4, . . . 1 . . . 5, . . . 1 . . . 1 . . . 5, . . . 1 . . . 4, . . . 5, . . . 2 . . . 1 . . . 5, . . ." },
  ], drums: { kick: 'x...x...x...x...', snare: '....x..x....x.xx', hat: '..x...x...x...x.' }, hype: { kick: 'x.x.x.x.x.x.x.x.', snare: 'x.x.x.x.x.x.xxxx' } },

  // Popsicle Peaks: a bouncy frosty tune: marimba with a twinkly music box, a skipping bass and
  // sleigh bells.
  popsicle: { bpm: 144, root: 64, mode: 'major', steps: 16, parts: [
    { inst: 'marimba', oct: 1, v: 1, seq: "5 . 3 . 5 . 1' . 7 . 5 . 6 - 5 . 4 . 2 . 4 . 7 . 6 . 4 . 5 - - . 5 . 3 . 5 . 1' . 2' . 1' . 7 . 6 . 5 . 4 . 2 . 7, . 1 - - - . . . ." },
    { inst: 'musicbox', oct: 1, v: 0.4, seq: ". . . . 1' . . . . . . . 5 . . . . . . . 2' . . . . . . . 7 . . . . . . . 1' . . . . . . . 3' . . . . . . . 2' . . . . . . . 1' . . ." },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . . 1 . . 5, . 1 . . 1 . . 5, . 5, . . 5, . . 2 . 5, . . 5, . . 7, . 1 . . 1 . . 5, . 4, . . 4, . . 1 . 5, . . 5, . . 2 . 1 . 5, . 1 - - ." },
  ], drums: { kick: 'x.......x.......', clap: '....x.......x...', sleigh: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x...x...x...x...', snare: '....x.......x...' } },

  // Butterfly Glasshouse: a light, airy greenhouse tune: a flute over rippling harp, a soft marimba
  // bass, shakers and wood blocks.
  glasshouse: { bpm: 108, root: 65, mode: 'pentatonic', steps: 16, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "3 . 5 . 6 - 5 . 3 . 2 . 1 - - . 2 . 3 . 5 . 3 . 2 - - - . . . . 5 . 6 . 7 . 6 . 5 . 3 . 5 - - . 6 . 5 . 3 . 2 . 1 - - - . . . ." },
    { inst: 'harp', oct: 0, v: 0.55, seq: "1 3 5 6 5 3 2 3 1 3 5 6 5 3 2 3 1 3 5 6 5 3 2 3 1 3 5 6 5 3 2 3 4, 1 3 5 3 1 4, 1 5, 2 4 6 4 2 5, 2" },
    { inst: 'marimba', oct: -1, v: 0.8, seq: "1 . . . 4, . . . 1 . . . 4, . . . 5, . . . 2 . . . 4, . . . 1 . . ." },
  ], drums: { shaker: '..x...x...x...x.', wood: 'x.......x.......' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },

  // Shoe Box Skyway: a jaunty delivery-day march: brass over strummed mandolin, an oom-pah tuba,
  // snare and shaker.
  shoebox: { bpm: 132, root: 62, mode: 'major', steps: 16, parts: [
    { inst: 'brass', oct: 1, v: 0.9, seq: "1 . 3 . 5 . 5 . 6 . 5 . 3 - 1 . 2 . 3 . 4 . 3 . 2 - - - . . . . 1 . 3 . 5 . 1' . 7 . 6 . 5 - 4 . 3 . 2 . 3 . 7, . 1 - - - . . . ." },
    { inst: 'mandolin', oct: 0, v: 0.45, seq: ". . [135] . . . [135] . . . [135] . . . [135] . . . [572] . . . [572] . . . [572] . . . [572] . . . [135] . . . [135] . . . [461] . . . [461] . . . [572] . . . [572] . . . [135] . . . [135] ." },
    { inst: 'tuba', oct: -2, v: 0.75, seq: "1 . . . 5, . . . 1 . . . 5, . . . 5, . . . 2 . . . 5, . . . 2 . . . 1 . . . 5, . . . 4, . . . 1 . . . 5, . . . 2 . . . 1 . . . 5, . . ." },
  ], drums: { kick: 'x.......x.......', snare: '....x.......x...', shaker: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },

  // Cosmic Crayon Core: a starry space adventure: a chiptune lead over music-box arpeggios, big
  // pads and a pulsing bass; it builds up for the Eraser Moon.
  cosmic: { bpm: 124, root: 57, mode: 'minor', steps: 16, parts: [
    { inst: 'chip', oct: 1, v: 0.85, seq: "1 . 5 . 1' . 7 . 6 - 5 . 3 - - . 4 . 5 . 6 . 7 . 1' - 7 - 5 - - . 1 . 5 . 1' . 3' . 2' - 1' . 7 - - . 6 . 7 . 1' . 5 . 1' - - - . . . ." },
    { inst: 'musicbox', oct: 0, v: 0.55, seq: "1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 4 6 1' 4' 1' 6 4 6 5 7 2' 5' 2' 7 5 7 1 3 5 1' 5 3 1 3 6, 1 3 6 3 1 6, 1 4 6 1' 4' 1' 6 4 6 5 7 2' 5' 2' 7 5 7" },
    { inst: 'pad', oct: 0, v: 0.7, seq: "[135] - - - - - - - - - - - - - - - [461] - - - - - - - [572] - - - - - - - [135] - - - - - - - [613] - - - - - - - [461] - - - - - - - [572] - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . 1 . 1 . 1 . 1 . 1 . 1 . 1 . 4, . 4, . 4, . 4, . 5, . 5, . 5, . 5, . 1 . 1 . 1 . 1 . 6, . 6, . 6, . 6, . 4, . 4, . 4, . 4, . 5, . 5, . 5, . 5, ." },
  ], drums: { kick: 'x.......x.......', hat: '..x...x...x...x.', zap: '..............x.' }, hype: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },

  // Jungle Crayon Rapids: a sunny jungle groove: marimba over steel-drum chords, a bouncy bass,
  // hand drums and shakers, with a flute calling like a bird now and then.
  jungle: { bpm: 118, root: 60, mode: 'mixolydian', steps: 16, parts: [
    { inst: 'marimba', oct: 1, v: 1, seq: "1 . 3 . 5 . 6 . 5 . 3 . 5 - - . 7 . 6 . 5 . 3 . 2 - - - . . . . 1 . 3 . 5 . 1' . 7 . 5 . 6 - 5 . 3 . 2 . 3 . 7, . 1 - - - . . . ." },
    { inst: 'steeldrum', oct: 0, v: 0.55, seq: ". . [135] . . . [135] . . . [135] . . . [135] . . . [572] . . . [572] . . . [572] . . . [572] . . . [135] . . . [135] . . . [461] . . . [461] . . . [572] . . . [572] . . . [135] . . . [135] ." },
    { inst: 'bass', oct: -2, v: 0.85, seq: "1 . . 1 5, . . . 1 . . 1 5, . . . 5, . . 5, 2 . . . 5, . . 5, 7, . . . 1 . . 1 5, . . . 4, . . 4, 1 . . . 5, . . 5, 2 . . . 1 . . 1 5, . . ." },
    { inst: 'flute', oct: 2, v: 0.35, seq: ". . . . . . . . . . . . . . . . . . . . . . . . . . . . 5 3 5 . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . 3 5 1' ." },
  ], drums: { darbuka: 'x..x..x...x.x...', shaker: 'x.x.x.x.x.x.x.x.', wood: '....x.......x...' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },

  // Haunted Marker Attic: a spooky-cute music-box waltz, with ticking clocks.
  attic: { bpm: 120, root: 62, mode: 'minor', steps: 12, parts: [
    { inst: 'musicbox', oct: 1, v: 1, seq: "5 - 3 - 1 - 7, - 2 - 4 - 3 - - - 2 - 1 - - - . . 5 - 6 - 5 - 4 - 3 - 2 - 7, - 1 - 2 - 3 - - - . . 6 - 5 - 4 - 3 - 4 - 5 - 1' - 7 - 6 - 5 - - - . . 4 - 3 - 2 - 5, - 7, - 2 - 1 - 3 - 2 - 1 - - - . ." },
    { inst: 'pad', oct: 0, v: 0.6, seq: "[135] - - - - - [572] - - - - - [572] - - - - - [135] - - - - - [135] - - - - - [461] - - - - - [572] - - - - - [135] - - - - - [613] - - - - - [135] - - - - - [461] - - - - - [572] - - - - - [461] - - - - - [572] - - - - - [572] - - - - - [135] - - - - -" },
    { inst: 'marimba', oct: -1, v: 0.8, seq: "1 . . . 5, . 5, . . . 2 . 5, . . . 2 . 1 . . . 5, . 1 . . . 5, . 4, . . . 1 . 5, . . . 2 . 1 . . . 5, . 6, . . . 3 . 1 . . . 5, . 4, . . . 1 . 5, . . . 2 . 4, . . . 1 . 5, . . . 2 . 5, . . . 2 . 1 . . . 5, ." },
  ], drums: { wood: 'x.....x.....', bell: '..........x.' }, hype: { kick: 'x.....x.....', brush: '...x.....x..' } },
  // Candy Comet: a sugar-rush bubblegum pop tune: a chiptune lead over music-box sparkles.
  candy: { bpm: 140, root: 64, mode: 'major', steps: 16, parts: [
    { inst: 'chip', oct: 1, v: 0.9, seq: "5 . 5 . 6 . 5 . 1' . 7 . 5 - - . 4 . 4 . 5 . 4 . 3 . 2 . 1 - - . 5 . 5 . 6 . 1' . 2' . 1' . 6 - - . 5 . 6 . 7 . 2' . 1' - - - . . . ." },
    { inst: 'musicbox', oct: 0, v: 0.6, seq: "1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 4 6 1' 4' 1' 6 4 6 1 3 5 1' 5 3 1 3 1 3 5 1' 5 3 1 3 4 6 1' 4' 1' 6 4 6 5, 7, 2 5 2 7, 5, 7, 1 3 5 1' 5 3 1 3" },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . 1' . 1 . 1' . 1 . 1' . 1 . 1' . 4, . 4 . 4, . 4 . 1 . 1' . 1 . 1' . 1 . 1' . 1 . 1' . 4, . 4 . 4, . 4 . 5, . 5 . 5, . 5 . 1 . 1' . 1 . 1' ." },
  ], drums: { kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.' }, hype: { kick: 'x.x.x.x.x.x.x.x.', zap: '...x.......x....' } },
  // Sketchbook Volcano: an adventure riff: brass over dark pads, a pounding bass and big drums.
  volcano: { bpm: 132, root: 52, mode: 'minor', steps: 16, parts: [
    { inst: 'brass', oct: 1, v: 0.9, seq: "1 . 1 . 3 . 1 . 4 . 3 . 1 - - . 1 . 1 . 5 . 4 . 3 - 2 - 1 - - . 6 . 5 . 4 . 3 . 5 . 4 . 3 . 2 . 1 . 3 . 5 . 7 . 1' - - - . . . ." },
    { inst: 'pad', oct: 0, v: 0.7, seq: "[135] - - - - - - - [461] - - - - - - - [135] - - - - - - - [572] - - - - - - - [613] - - - - - - - [724] - - - - - - - [135] - - - - - - - [135] - - - - - - -" },
    { inst: 'bass', oct: -1, v: 0.85, seq: "1 1 . 1 1 . 1 . 4, 4, . 4, 4, . 4, . 1 1 . 1 1 . 1 . 5, 5, . 5, 5, . 5, . 6, 6, . 6, 6, . 6, . 7, 7, . 7, 7, . 7, . 1 1 . 1 1 . 1 . 1 1 . 1 1 . 1 ." },
  ], drums: { kick: 'x..x..x.x..x..x.', darbuka: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x..x....x.xx' } },
  // Jellyfish Lagoon: a lazy island lullaby: a flute over a strummed mandolin and a soft bass.
  lagoon: { bpm: 96, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "3 . 5 . 6 . 5 . 3 - 2 . 1 - - . 2 . 3 . 5 . 6 . 5 - - - . . . . 6 . 1' . 6 . 5 . 3 . 5 . 2 - - . 1 . 2 . 3 . 2 . 1 - - - . . . ." },
    { inst: 'mandolin', oct: 0, v: 0.5, seq: ". . [135] . [135] . [135] . . . [135] . [135] . [135] . . . [572] . [572] . [572] . . . [135] . [135] . [135] . . . [461] . [461] . [461] . . . [135] . [135] . [135] . . . [572] . [572] . [572] . . . [135] . [135] . [135] ." },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . . 5, 1 . . . 1 . . 5, 1 . . . 5, . . 2 5, . . . 1 . . 5, 1 . . . 4, . . 1 4, . . . 1 . . 5, 1 . . . 5, . . 2 5, . . . 1 . . 5, 1 . . ." },
  ], drums: { kick: 'x.......x.......', shaker: 'x.x.x.x.x.x.x.x.', wood: '......x.......x.' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },
  // Scribble King's Castle: a storybook-castle tune: a flute over a harp, a tuba and a hand drum.
  castle: { bpm: 104, root: 62, mode: 'dorian', steps: 16, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "1 . 2 . 3 . 5 . 4 . 3 . 2 - 1 . 7, . 1 . 2 . 4 . 3 - - - . . 5, . 1 . 5 . 4 . 3 . 2 . 3 . 4 - 2 . 3 . 2 . 1 . 7, . 1 - - - . . . ." },
    { inst: 'harp', oct: 0, v: 0.6, seq: "1 5 1' 5 3 5 1' 5 1 5 1' 5 3 5 1' 5 7, 4 7 4 2 4 7 4 1 5 1' 5 3 5 1' 5 1 5 1' 5 3 5 1' 5 4 1' 4' 1' 6 1' 4' 1' 5, 2 5 2 7, 2 5 2 1 5 1' 5 3 5 1' 5" },
    { inst: 'tuba', oct: -2, v: 0.75, seq: "1 . . . 5, . . . 1 . . . 5, . . . 7,, . . . 4, . . . 1 . . . 5, . . . 1 . . . 5, . . . 4, . . . 1 . . . 5, . . . 2 . . . 1 . . . 5, . . ." },
  ], drums: { darbuka: 'x...x.x.x...x.x.', shaker: '..x...x...x...x.' }, hype: { kick: 'x...x...x...x...', snare: '..x...x...x...xx' } },
  // Neon Doodle City: a cool night-time jazz walk: muted brass, organ stabs, a walking bass.
  city: { bpm: 112, root: 55, mode: 'dorian', steps: 16, parts: [
    { inst: 'brass', oct: 1, v: 0.9, seq: "1 . 3 . 4 . 5 . 7 - 5 . 4 . 3 . 4 . 5 . 6 . 7 . 5 - - - . . . . 1' . 7 . 5 . 4 . 3 . 4 . 5 - 3 . 2 . 4 . 3 . 7, . 1 - - - . . . ." },
    { inst: 'organ', oct: 0, v: 0.5, seq: ". . [135] . . . [135] . . . [135] . . . [135] . . . [461] . . . [461] . . . [461] . . . [461] . . . [135] . . . [135] . . . [461] . . . [461] . . . [572] . . . [572] . . . [135] . . . [135] ." },
    { inst: 'bass', oct: -2, v: 0.9, seq: "1 . 3 . 5 . 6 . 1 . 3 . 5 . 6 . 4, . 6, . 1 . 2 . 4, . 6, . 1 . 2 . 1 . 3 . 5 . 6 . 4, . 6, . 1 . 2 . 5, . 7, . 2 . 4 . 1 . 3 . 5 . 6 ." },
  ], drums: { kick: 'x.......x.......', brush: '....x.......x...', hat: 'x.xx..xxx.xx..x.' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },
  // Notebook Storm: a stormy (but not scary) minor tune: plucky marimba, sweeping fiddle, a
  // pumping bass, thunder drums and the rain on the shaker.
  storm: { bpm: 126, root: 57, mode: 'minor', steps: 16, parts: [
    { inst: 'marimba', oct: 1, v: 1, seq: "1 . 1 . 3 . 5 . 4 . 3 . 2 - - . 1 . 1 . 3 . 6 . 5 - - - . . . . 6 . 5 . 4 . 3 . 4 . 3 . 2 . 7, . 1 . 3 . 5 . 3 . 1 - - - . . . ." },
    { inst: 'fiddle', oct: 0, v: 0.55, seq: "5 - - - 3 - - - 6 - - - 4 - - - 5 - - - 3 - - - 7, - - - 2 - - - 1' - - - 6 - - - 6 - - - 4 - - - 5 - - - 3 - - - 5 - - - 3 - - -" },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . 1 . 1 . 1 . 4, . 4, . 4, . 4, . 1 . 1 . 1 . 1 . 5, . 5, . 5, . 5, . 6, . 6, . 6, . 6, . 4, . 4, . 4, . 4, . 1 . 1 . 1 . 1 . 1 . 1 . 1 . 1 ." },
  ], drums: { kick: 'x.......x.x.....', snare: '....x.......x...', shaker: 'x.x.x.x.x.x.x.x.' }, hype: { kick: 'x...x...x...x...', clap: '....x.......x...' } },
  // Moon Playground: a floaty music-box tune in the dreamy lydian mode, over soft space pads.
  moon: { bpm: 100, root: 62, mode: 'lydian', steps: 16, parts: [
    { inst: 'musicbox', oct: 1, v: 1, seq: "1 . 5 . 3' . 2' . 1' - - - 7 . 5 . 6 . 4 . 2' . 1' . 7 - - - . . 5 . 3 . 5 . 7 . 2' . 1' - 7 - 6 - 5 . 4 . 6 . 2 . 4 . 5 - - - . . . ." },
    { inst: 'pad', oct: 0, v: 0.8, seq: "[135] - - - - - - - [135] - - - - - - - [246] - - - - - - - [572] - - - - - - - [135] - - - - - - - [246] - - - - - - - [246] - - - - - - - [572] - - - - - - -" },
    { inst: 'bass', oct: -2, v: 0.7, seq: "1 - - - 5, - - - 1 - - - 5, - - - 2 - - - 6, - - - 5, - - - 2 - - - 1 - - - 5, - - - 2 - - - 6, - - - 2 - - - 6, - - - 5, - - - 2 - - -" },
  ], drums: { kick: 'x.......x.......', shaker: '..x...x...x...x.', zap: '..............x.' }, hype: { kick: 'x...x...x...x...', hat: 'x.x.x.x.x.x.x.x.' } },
  // Crayon Canyon: a cowboy trot on banjo, with a fiddle and a walking bass and clip-clop.
  canyon: { bpm: 112, root: 57, mode: 'major', steps: 16, parts: [
    { inst: 'banjo', oct: 1, v: 1, seq: "5, . 1 . 3 . 5 . 5 - 3 . 1 - - . 2 . 3 . 4 . 2 . 3 - - - . . 5, . 1 . 3 . 5 . 1' . 6 - 5 . 3 - - . 2 . 5, . 7, . 2 . 1 - - - . . . ." },
    { inst: 'fiddle', oct: 0, v: 0.6, seq: "3 - - - 5 - - - 3 - - - 5 - - - 2 - - - 5 - - - 3 - - - 5 - - - 3 - - - 5 - - - 4 - - - 6 - - - 2 - - - 5 - - - 3 - - - 5 - - -" },
    { inst: 'bass', oct: -2, v: 0.85, seq: "1 . 5, . 1 . 5, . 1 . 5, . 1 . 5, . 5, . 2 . 5, . 2 . 1 . 5, . 1 . 5, . 1 . 5, . 1 . 5, . 4, . 1 . 4, . 1 . 5, . 2 . 5, . 2 . 1 . 5, . 1 . 5, ." },
  ], drums: { wood: 'x..x..x.x..x..x.', brush: '....x.......x...', kick: 'x.......x.......' }, hype: { kick: 'x...x...x...x...', hat: 'x.x.x.x.x.x.x.x.' } },
  // Backyard Breakout: a sunny skipping tune on marimba over a harp and a bouncy bass.
  backyard: { bpm: 116, root: 60, mode: 'major', steps: 16, parts: [
    { inst: 'marimba', oct: 1, v: 1, seq: "1 . 3 . 5 . 3 . 4 . 6 . 5 - - . 3 . 5 . 1' . 7 . 6 - 5 - - - . . 4 . 4 . 6 . 4 . 3 . 3 . 5 . 3 . 2 . 4 . 7, . 2 . 1 - - - . . . ." },
    { inst: 'harp', oct: 0, v: 0.55, seq: "1 5 1' 5 3 5 1' 5 4 1' 4' 1' 6 1' 4' 1' 1 5 1' 5 3 5 1' 5 4 1' 4' 1' 6 1' 4' 1' 4 1' 4' 1' 6 1' 4' 1' 1 5 1' 5 3 5 1' 5 5, 2 5 2 7, 2 5 2 1 5 1' 5 3 5 1' 5" },
    { inst: 'bass', oct: -2, v: 0.8, seq: "1 . . . 5, . . . 4, . . . 1 . . . 1 . . . 5, . . . 4, . . . 1 . . . 4, . . . 1 . . . 1 . . . 5, . . . 5, . . . 2 . . . 1 . . . 5, . . ." },
  ], drums: { kick: 'x.......x.......', clap: '....x.......x...', shaker: '..x...x...x...x.' }, hype: { kick: 'x...x...x...x...', hat: 'x.x.x.x.x.x.x.x.' } },
  // Swiss Alps: a gentle Ländler waltz: a flute tune over a harp oom-pah-pah and a soft tuba,
  // with an alphorn call at the top of the tune and sleigh bells.
  alps: { bpm: 138, root: 60, mode: 'major', steps: 12, parts: [
    { inst: 'flute', oct: 1, v: 1, seq: "5 - 3 - 5 - 1' - - - 7 - 6 - 5 - 4 - 3 - - - . . 4 - 2 - 4 - 7 - - - 6 - 5 - 4 - 2 - 1 - - - . . 5 - 5 - 6 - 5 - 3 - 1 - 4 - 4 - 6 - 5 - 2 - 7, - 1 - 3 - 5 - 1' - 6 - 4 - 5 - 2 - 3 - 1 - - - . ." },
    { inst: 'harp', oct: 0, v: 0.75, seq: ". . [135] . [135] . . . [135] . [135] . . . [461] . [461] . . . [135] . [135] . . . [572] . [572] . . . [572] . [572] . . . [572] . [572] . . . [135] . [135] . . . [135] . [135] . . . [135] . [135] . . . [461] . [461] . . . [572] . [572] . . . [135] . [135] . . . [461] . [461] . . . [572] . [572] . . . [135] . [135] ." },
    { inst: 'tuba', oct: -2, v: 0.7, seq: "1 . . . . . 1 . . . . . 4, . . . . . 1 . . . . . 5, . . . . . 5, . . . . . 5, . . . . . 1 . . . . . 1 . . . . . 1 . . . . . 4, . . . . . 5, . . . . . 1 . . . . . 4, . . . . . 5, . . . . . 1 . . . . ." },
    { inst: 'alphorn', oct: -1, v: 0.55, seq: "5 - - - - - 3 - - - - - 1 - - - - - - - - - - - . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . ." },
  ], drums: { kick: 'x.....x.....', sleigh: '..x.x...x.x.' }, hype: { shaker: 'x.x.x.x.x.x.', sleigh: 'x.x.x.x.x.x.' } },
};

function parseSeq(str) { return str.trim().split(/\s+/); }

// ---- Player -----------------------------------------------------------------------------------------
export class SongPlayer {
  constructor(audio) {
    this.audio = audio;
    this.song = null;
    this.intensity = 0;
    this.reverse = false;
  }

  get ctx() { return this.audio.ctx; }

  ensureOut() {
    if (this.out || !this.ctx) return;
    const ctx = this.ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(this.audio.musicBus);
    // A soft room reverb, so the instruments sound like they're played in a space rather than dry
    // and boxy (a made-up impulse: stereo noise fading away over two seconds).
    const sr = ctx.sampleRate, len = Math.floor(sr * 2.2), ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
    }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200;
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    const lowCut = ctx.createBiquadFilter(); lowCut.type = 'highpass'; lowCut.frequency.value = 280; // (bass and kick stay dry and tight)
    this.out.connect(lowCut).connect(verb).connect(tone).connect(wet).connect(this.audio.musicBus);
  }

  play(name) {
    const song = SONGS[name];
    if (!song || !this.ctx) { this.pending = name; return; }
    this.pending = null;
    if (this.name === name && this.timer) return;
    this.stop(0.6, true);
    this.ensureOut();
    this.name = name;
    this.song = { ...song, parts: song.parts.map((p) => ({ ...p, steps: parseSeq(p.seq) })) };
    this.step = 0;
    this.next = this.ctx.currentTime + 0.15;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(1, t + 1.2);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.schedule(), 30);
  }

  stop(fade = 0.8, keepOut = false) {
    if (!this.ctx || !this.timer) { this.name = null; return; }
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + fade);
    const old = this.timer;
    this.timer = null; this.name = null;
    setTimeout(() => clearInterval(old), keepOut ? 0 : fade * 1000);
    if (keepOut) clearInterval(old);
  }

  schedule() {
    const ctx = this.ctx, S = this.song;
    if (!ctx || !S || document.hidden) return;
    const stepDur = 60 / S.bpm / 4;
    // If we fell far behind (tab was asleep), skip ahead instead of a flood of notes.
    if (this.next < ctx.currentTime - 0.3) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.15) {
      const i = this.step;
      const swing = S.swing && i % 2 === 1 ? stepDur * (S.swing - 0.5) : 0;
      const t = this.next + swing;
      for (const p of S.parts) this.playPart(p, i, t, stepDur);
      const drums = { ...S.drums };
      if (this.intensity > 0) Object.assign(drums, S.hype || {});
      for (const [name, pat] of Object.entries(drums)) {
        const c = pat[i % pat.length];
        if (c === 'x' || c === 'o') DRUMS[name]?.(ctx, this.out, t, c === 'x' ? 1 : 0.5, this.audio.noise);
      }
      this.step++;
      this.next += stepDur;
    }
  }

  playPart(p, i, t, stepDur) {
    const n = p.steps.length;
    let k = i % n;
    if (this.reverse) k = n - 1 - k;
    const tok = p.steps[k];
    if (!tok || tok === '.' || tok === '-') return;
    // How long: count the holds that follow.
    let len = 1;
    while (len < n && p.steps[(k + (this.reverse ? -len : len) + n) % n] === '-') len++;
    const S = this.song, scale = MODES[S.mode] || MODES.major;
    const degs = tok.startsWith('[') ? tok.slice(1, -1).split('').map((c) => c) : [tok];
    for (const d of degs) {
      const m = /^([1-7])([',]*)$/.exec(d);
      if (!m) continue;
      const deg = +m[1] - 1;
      const octs = (m[2].match(/'/g) || []).length - (m[2].match(/,/g) || []).length;
      const semis = scale[deg % scale.length] + 12 * (octs + (p.oct || 0) + (this.intensity > 0 && p.inst !== 'bass' && p.inst !== 'pad' && p.inst !== 'tuba' && Math.random() < 0.15 ? 1 : 0));
      INST[p.inst]?.(this.ctx, this.out, t, freq(S.root + semis), len * stepDur * 0.95, (p.v || 1) * (tok.startsWith('[') ? 0.7 : 1), this.audio.noise);
    }
  }
}

// ---- Ambience beds ------------------------------------------------------------------------------------
// Each bed is random little events (gulls, cowbells, bubbles...), over a steady noise layer only
// where it stands for something you'd really hear (waves, wind, rain, lava, a cave's rumble);
// levels are for the long pink-noise buffer (audio.bedNoise).
const BEDS = {
  sea: { noise: ['lowpass', 500], level: 0.075, swell: 0.12, events: [['gull', 7]] },
  underwater: { noise: ['lowpass', 250], level: 0.064, swell: 0.08, events: [['bubbles', 1.5], ['whale', 18]] },
  arcade: { events: [['bleep', 1.2], ['bell', 5]] },
  space: { noise: ['lowpass', 220], level: 0.014, swell: 0.05, events: [['twinkle', 2.5]] },
  canal: { noise: ['lowpass', 700], level: 0.054, swell: 0.3, events: [['lap', 1.6], ['church', 22], ['coo', 9]] },
  polar: { noise: ['bandpass', 450], level: 0.128, swell: 0.2, events: [['crack', 9], ['squawk', 6]] },
  wind: { noise: ['bandpass', 1000], q: 3, gust: 0.35, level: 0.098, swell: 0.12, events: [['chirp', 5]] },
  kitchen: { events: [['sizzle', 11], ['clink', 6], ['tick', 1.2]] },
  desert: { noise: ['bandpass', 1300], q: 3, gust: 0.35, level: 0.094, swell: 0.12, events: [['hawk', 14]] },
  farm: { events: [['chirp', 2.5], ['moo', 16], ['rooster', 30], ['cluck', 8]] },
  alps: { noise: ['bandpass', 900], q: 3, gust: 0.3, level: 0.08, swell: 0.12, events: [['cowbellFar', 9], ['yodel', 30]] },
  attic: { events: [['creak', 8], ['whoo', 16], ['tick', 1]] },
  candy: { events: [['twinkle', 2.5], ['fizz', 8], ['chime', 14]] },
  volcano: { noise: ['lowpass', 180], level: 0.031, swell: 0.2, drone: [41, 41.6], events: [['blub', 1.8], ['hiss', 7]] },
  castle: { events: [['crackle', 2.2], ['fanfare', 34], ['chirp', 9]] },
  nightcity: { noise: ['lowpass', 350], level: 0.028, swell: 0.1, events: [['honk', 8], ['rumble', 18], ['chirp', 12]] },
  rainstorm: { noise: ['highpass', 1800], level: 0.17, swell: 0.3, events: [['thunder', 11], ['drip', 1.4]] },
  canyon: { noise: ['bandpass', 1100], q: 3, gust: 0.35, level: 0.087, swell: 0.12, events: [['hawk', 12], ['howl', 28]] },
  jungle: { events: [['tweet', 4], ['squawk', 11], ['monkey', 15], ['ribbit', 3.5], ['buzz', 9], ['drip', 2.5]] },
  cave: { noise: ['lowpass', 320], level: 0.02, swell: 0.15, drone: [55, 55.4], events: [['drip', 1.3], ['chime', 14], ['whoo', 22]] },
  bucees: { events: [['sleighbells', 6], ['register', 9], ['honk', 13], ['chime', 17], ['cheer', 21]] },
  gingerbread: { events: [['sleighbells', 5], ['chime', 8], ['twinkle', 3]] },
  carnival: { events: [['tick', 1], ['cheer', 13], ['whistle', 17], ['chime', 20]] },
  parade: { events: [['cheer', 7], ['whistle', 11], ['fanfare', 26]] },
  garden: { events: [['chirp', 2.2], ['tweet', 5], ['buzz', 9], ['chime', 12]] },
};

const EVENTS = {
  gull(a, t) { for (let i = 0; i < 3; i++) { const o = a.tone('sawtooth', 1300, 800, t + i * 0.18, 0.15, 0.015); } },
  bubbles(a, t) { for (let i = 0; i < 4; i++) a.tone('sine', 300 + Math.random() * 400, 1200, t + i * 0.07 + Math.random() * 0.05, 0.06, 0.03); },
  whale(a, t) { a.tone('sine', 180, 260, t, 1.4, 0.05); a.tone('sine', 260, 150, t + 1.4, 1.6, 0.04); },
  bleep(a, t) { a.tone('square', [880, 1320, 1760, 660][Math.floor(Math.random() * 4)], 0, t, 0.06, 0.012); },
  bell(a, t) { a.tone('sine', 1567, 0, t, 0.5, 0.02); a.tone('sine', 2093, 0, t + 0.05, 0.5, 0.015); },
  twinkle(a, t) { a.tone('sine', 2000 + Math.random() * 2000, 0, t, 0.4, 0.012); },
  lap(a, t) { a.noiseBurst(t, 0.35, 0.05, 'lowpass', 600, 250); },
  church(a, t) { for (let i = 0; i < 3; i++) { a.tone('sine', 392, 0, t + i * 1.2, 2.2, 0.035); a.tone('sine', 392 * 2.76, 0, t + i * 1.2, 1.2, 0.01); } },
  coo(a, t) { a.tone('sine', 420, 360, t, 0.25, 0.02); a.tone('sine', 400, 330, t + 0.35, 0.3, 0.02); },
  crack(a, t) { a.noiseBurst(t, 0.12, 0.12, 'highpass', 1500, 600); a.tone('square', 90, 50, t, 0.2, 0.03); },
  squawk(a, t) { a.tone('sawtooth', 700, 500, t, 0.12, 0.02); a.tone('sawtooth', 750, 520, t + 0.15, 0.12, 0.02); },
  chirp(a, t) { for (let i = 0; i < 3; i++) a.tone('sine', 2600 + Math.random() * 800, 3400, t + i * 0.1, 0.07, 0.015); },
  sizzle(a, t) { a.noiseBurst(t, 1.2, 0.03, 'highpass', 5000, 3000); },
  clink(a, t) { a.tone('sine', 2400, 0, t, 0.3, 0.02); a.tone('sine', 3700, 0, t, 0.2, 0.01); },
  hawk(a, t) { a.tone('sawtooth', 2200, 1400, t, 0.6, 0.012); },
  moo(a, t) { a.tone('sawtooth', 150, 115, t, 1.1, 0.04); },
  rooster(a, t) { [700, 900, 1100, 820].forEach((f, i) => a.tone('sawtooth', f, f * 0.9, t + i * 0.18, 0.2, 0.015)); },
  cluck(a, t) { for (let i = 0; i < 2; i++) a.tone('square', 650, 420, t + i * 0.12, 0.07, 0.015); },
  cowbellFar(a, t) { a.tone('square', 545, 0, t, 0.3, 0.012); a.tone('square', 815, 0, t, 0.3, 0.008); },
  creak(a, t) { a.tone('sawtooth', 140, 220, t, 0.5, 0.01); },
  whoo(a, t) { a.tone('sine', 380, 520, t, 0.9, 0.012); a.tone('sine', 520, 330, t + 0.9, 1.1, 0.01); },
  tick(a, t) { a.tone('sine', 2200, 0, t, 0.02, 0.006); },
  fizz(a, t) { for (let i = 0; i < 6; i++) a.noiseBurst(t + i * 0.05 + Math.random() * 0.05, 0.02, 0.03, 'highpass', 5000, 3000); },
  blub(a, t) { a.tone('sine', 140 + Math.random() * 80, 60, t, 0.18, 0.03); },
  hiss(a, t) { a.noiseBurst(t, 0.9, 0.04, 'highpass', 3000, 2000); },
  crackle(a, t) { for (let i = 0; i < 3; i++) a.noiseBurst(t + i * 0.07 + Math.random() * 0.1, 0.03, 0.03, 'highpass', 2500, 1500); },
  fanfare(a, t) { [392, 523, 659, 784].forEach((f, i) => a.tone('sawtooth', f, 0, t + i * 0.16, i === 3 ? 0.6 : 0.14, 0.01)); },
  honk(a, t) { a.tone('square', 420, 0, t, 0.14, 0.012); a.tone('square', 520, 0, t + 0.18, 0.2, 0.012); },
  rumble(a, t) { a.noiseBurst(t, 1.6, 0.06, 'lowpass', 200, 90); },
  thunder(a, t) { a.noiseBurst(t, 2.2, 0.12, 'lowpass', 300, 60); a.tone('sine', 55, 35, t, 1.8, 0.05); },
  drip(a, t) { a.tone('sine', 1400 + Math.random() * 900, 600, t, 0.08, 0.012); },
  howl(a, t) { a.tone('sine', 480, 900, t, 0.9, 0.012); a.tone('sine', 900, 620, t + 0.9, 1.1, 0.01); },
  tweet(a, t) { for (let i = 0; i < 2; i++) a.tone('sine', 3200, 2400, t + i * 0.16, 0.12, 0.014); a.tone('sine', 2600, 3600, t + 0.35, 0.18, 0.012); },
  buzz(a, t) { a.tone('sawtooth', 210, 230, t, 0.9, 0.006); },
  chime(a, t) { [1568, 1976, 2349, 1760].forEach((f, i) => a.tone('sine', f, 0, t + i * 0.25 + Math.random() * 0.1, 1.2, 0.01)); },
  sleighbells(a, t) { for (let i = 0; i < 6; i++) { const tt = t + i * 0.09; for (const f of [2600, 3350, 4150]) a.tone('sine', f + Math.random() * 120, 0, tt, 0.15, 0.006); } },
  register(a, t) { a.tone('sine', 1760, 0, t, 0.4, 0.012); a.tone('sine', 2217, 0, t + 0.12, 0.6, 0.012); },
  cheer(a, t) { a.noiseBurst(t, 1.3, 0.05, 'bandpass', 1400, 900); for (let i = 0; i < 3; i++) a.tone('sawtooth', 500 + Math.random() * 300, 700, t + Math.random() * 0.6, 0.2, 0.006); },
  whistle(a, t) { a.tone('sine', 2100, 2500, t, 0.2, 0.012); a.tone('sine', 2500, 2000, t + 0.28, 0.3, 0.012); },
  monkey(a, t) { for (let i = 0; i < 3; i++) a.tone('triangle', 420 + i * 60, 620 + i * 80, t + i * 0.16, 0.12, 0.02); a.tone('sawtooth', 900, 1400, t + 0.55, 0.22, 0.01); a.tone('sawtooth', 950, 1500, t + 0.8, 0.22, 0.01); },
  ribbit(a, t) { a.tone('square', 190, 120, t, 0.06, 0.012); a.tone('square', 210, 130, t + 0.09, 0.08, 0.012); },
  yodel(a, t) { [392, 523, 392, 659, 523, 784].forEach((f, i) => a.tone('triangle', f, 0, t + i * 0.22, 0.24, 0.025)); },
};

export class Ambience {
  constructor(audio) { this.audio = audio; this.name = null; }

  play(name) {
    const a = this.audio, ctx = a.ctx;
    if (!ctx) { this.pending = name; return; }
    if (this.name === name) return;
    this.stop();
    const B = BEDS[name];
    if (!B) return;
    this.name = name;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
    out.connect(a.ambBus || a.musicBus);
    const nodes = [];
    if (B.noise) {
      const src = ctx.createBufferSource(); src.buffer = a.bedNoise || a.noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = B.noise[0]; f.frequency.value = B.noise[1]; f.Q.value = B.q || 0.6;
      const g = ctx.createGain(); g.gain.value = B.level;
      if (claim(src)) { src.connect(f).connect(g).connect(out); src.start(0, Math.random() * 10); nodes.push(src); }
      if (B.swell) {
        // Waves/wind rise and fall.
        const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.13; lg.gain.value = B.level * B.swell * 4;
        if (claim(l)) { l.connect(lg).connect(g.gain); l.start(); nodes.push(l); }
      }
      if (B.gust) {
        // Wind: the whistle's pitch wanders up and down in slow, uneven gusts (a steady swell of
        // low noise sounds like waves on a beach instead).
        for (const [rate, k] of [[0.07, 1], [0.19, 0.4]]) {
          const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = rate; lg.gain.value = B.noise[1] * B.gust * k;
          if (claim(l)) { l.connect(lg).connect(f.frequency); l.start(); nodes.push(l); }
        }
      }
    }
    for (const fr of B.drone || []) { const o = ctx.createOscillator(); o.frequency.value = fr; const og = ctx.createGain(); og.gain.value = 0.03; if (claim(o)) { o.connect(og).connect(out); o.start(); nodes.push(o); } }
    const timers = (B.events || []).map(([ev, every]) => setInterval(() => {
      if (document.hidden || Math.random() > 0.6) return;
      const save = a.sfxBus; a.sfxBus = out; // route event sounds through the bed
      try { EVENTS[ev]?.(a, ctx.currentTime + Math.random() * 0.5); } finally { a.sfxBus = save; }
    }, every * 1000 * (0.7 + Math.random() * 0.6)));
    this.bed = { out, nodes, timers };
  }

  stop() {
    const b = this.bed, ctx = this.audio.ctx;
    this.name = null; this.pending = null;
    if (!b || !ctx) return;
    b.out.gain.cancelScheduledValues(ctx.currentTime);
    b.out.gain.setValueAtTime(b.out.gain.value, ctx.currentTime);
    b.out.gain.linearRampToValueAtTime(0, ctx.currentTime + 1);
    for (const t of b.timers) clearInterval(t);
    setTimeout(() => { for (const n of b.nodes) { try { n.stop(); } catch {} } b.out.disconnect(); }, 1200);
    this.bed = null;
  }
}
