// Web Audio: looping music with crossfades, and sound effects that play recorded files when
// available (with a little random pitch so repeats don't sound robotic) or fall back to
// synthesized versions.
//
// Music streams from <audio> elements (two "decks" that crossfade) routed into Web Audio,
// instead of decoding whole tracks into memory: a decoded 90-second track is ~30 MB, and a
// phone that collects several of them can start glitching. A watchdog restarts the music if
// it ever stops moving (e.g. after the phone interrupts audio).

// A tiny silent WAV used to "unlock" the audio elements during the first tap (needed on iPhone).
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

import { SongPlayer, Ambience, SONGS } from './songs.js';
import { fileUrl } from '../files.js';
import { claim } from './voices.js';
import { hostAudio } from '../host.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Audio {
  constructor(settings) {
    this.settings = settings; // { sfx: 0..1, music: 0..1 }
    this.ctx = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.files = {}; // sfx name -> [urls]
    this.music = null; // the deck that's playing: { el, gain, url }
    this.decks = [];
    this.wantMusic = null;
    this.lastPlay = new Map();
    this.songs = new SongPlayer(this);
    this.amb = new Ambience(this);
  }

  // ---- Made-on-the-fly music and ambience (Around the World levels) ----------------------------
  hasSong(name) { return !!SONGS[name]; }
  playSong(name) {
    this.wantSong = name;
    this.stopMusic(0.8);
    this.wantMusic = null;
    this.songs.intensity = 0;
    this.songs.play(name);
  }
  stopSong(fade = 0.8) { this.wantSong = null; this.songs.stop(fade); }
  songHype(on) { this.songs.intensity = on ? 1 : 0; }
  songReverse(on) { this.songs.reverse = !!on; }
  ambience(name) { this.wantAmb = name; if (name) this.amb.play(name); else this.amb.stop(); }
  // Underwater: music and background sounds go muffled.
  setMuffle(k) {
    if (!this.muffle) return;
    const f = 20000 * Math.pow(350 / 20000, k);
    this.muffle.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.12);
  }

  makeDeck() {
    const el = new window.Audio();
    el.loop = true;
    el.preload = 'auto';
    el.src = SILENCE;
    el.play().then(() => el.pause()).catch(() => {});
    const node = this.ctx.createMediaElementSource(el);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(this.musicBus);
    const deck = { el, gain, url: null, lastTime: 0, stuck: 0 };
    // If this browser/server can't stream a track, fall back to decoding it (one track at a time).
    el.addEventListener('error', () => { if (deck.url && !this.noStream) { this.noStream = true; const u = deck.url; deck.url = null; this.music = null; this.playMusic(u); } });
    return deck;
  }

  // Fallback music player: decode the track, keep only the current one in memory.
  async playDecoded(url, { fade, volume }) {
    const t = this.ctx.currentTime;
    const old = this.music;
    if (old?.src) { old.gain.gain.setTargetAtTime(0, t, fade / 3); setTimeout(() => { try { old.src.stop(); } catch {} }, fade * 1500); }
    this.music = url ? { url, decoded: true } : null;
    for (const [u] of this.buffers) if (u !== url && u.includes('/music/') && !/\/(win|start)\./.test(u)) { this.buffers.delete(u); this.loading.delete(u); }
    if (!url) return;
    const buf = await this.load(url);
    if (!buf || this.music?.url !== url) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    if (/\.mp3$/.test(url) && buf.duration > 2) { src.loopStart = 0.026; src.loopEnd = buf.duration - 0.026; }
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, this.ctx.currentTime, fade / 3);
    if (!claim(src)) return;
    src.connect(gain).connect(this.musicBus);
    src.start();
    Object.assign(this.music, { src, gain, volume });
  }

  // Keep music honest: if the playing track stops moving for a couple of seconds while the
  // page is visible, restart it from where it was.
  watchdog() {
    const d = this.music;
    if (!d?.url || d.decoded || document.hidden || !this.ctx || this.ctx.state !== 'running') return;
    const t = d.el.currentTime;
    if (d.el.paused || Math.abs(t - d.lastTime) < 0.05) d.stuck++; else d.stuck = 0;
    d.lastTime = t;
    if (d.stuck >= 2) {
      d.stuck = 0;
      const at = d.el.currentTime;
      d.el.src = fileUrl(d.url);
      d.el.currentTime = at || 0;
      d.el.play().catch(() => {});
    }
  }

  // Pause everything while the page is hidden; start again cleanly when it's back.
  onVisibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      for (const d of this.decks) d.el.pause();
      this.ctx.suspend?.();
    } else {
      this.ctx.resume?.();
      if (this.music?.el && this.music.url) this.music.el.play().catch(() => {});
    }
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const host = hostAudio();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!host && !AC) return;
    this.ctx = host?.context || new AC();
    this.master = this.ctx.createGain();
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 3;
    this.master.connect(this.comp).connect(host?.output || this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.muffle = this.ctx.createBiquadFilter();
    this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000;
    this.musicBus.connect(this.muffle).connect(this.master);
    this.ambBus = this.ctx.createGain();
    this.ambBus.connect(this.muffle);
    this.ambBus.gain.value = 1;
    this.noise = this.makeNoise();
    this.bedNoise = this.makeBedNoise();
    this.decks = [this.makeDeck(), this.makeDeck()];
    this.applyVolumes();
    this.preload(Object.values(this.files).flat());
    document.addEventListener('visibilitychange', () => this.onVisibility());
    // iPhones "interrupt" audio for calls, alarms and other apps; restart music when it's back.
    this.ctx.onstatechange = () => { if (this.ctx.state === 'running' && this.music?.el && this.music.url && !document.hidden) this.music.el.play().catch(() => {}); };
    setInterval(() => this.watchdog(), 1000);
    if (this.wantMusic) this.playMusic(this.wantMusic);
    if (this.wantSong) this.songs.play(this.wantSong);
    if (this.wantAmb) this.amb.play(this.wantAmb);
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.9, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.55, t, 0.05);
  }

  registerFiles(map) { Object.assign(this.files, map); }

  // Read assets/audio/audio-sources.json and register every recorded sound and music track in it
  // ("sfx/jump-1" -> sound "jump", "music/meadow" -> track "meadow"), in the format this browser plays.
  async loadManifest(url = 'assets/audio/audio-sources.json') {
    const probe = document.createElement('audio');
    this.ext = probe.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    try {
      const data = await (await fetch(fileUrl(url))).json();
      const sfx = {};
      this.tracks = {};
      for (const f of data.files || []) {
        const m = /^(sfx|music)\/([a-z0-9_]+?)(?:-(\d+))?$/i.exec(f.file || '');
        if (!m) continue;
        const path = `assets/audio/${m[1]}/${m[2]}${m[3] ? `-${m[3]}` : ''}.${this.ext}`;
        if (m[1] === 'sfx') (sfx[m[2]] ||= []).push(path);
        else this.tracks[m[2]] = path;
      }
      this.registerFiles(sfx);
      if (this.ctx) this.preload(Object.values(sfx).flat());
      return this.tracks;
    } catch { this.tracks = {}; return {}; }
  }

  track(name, fallback) { return this.tracks?.[name] || fallback; }

  async load(url) {
    if (this.buffers.has(url)) return this.buffers.get(url);
    if (this.loading.has(url)) return this.loading.get(url);
    const p = fetch(fileUrl(url)).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
      .then((buf) => { this.buffers.set(url, buf); return buf; })
      .catch(() => { this.buffers.set(url, null); return null; });
    this.loading.set(url, p);
    return p;
  }

  preload(urls) { if (this.ctx) urls.forEach((u) => this.load(u)); }

  // Background noise (wind, waves, rain): 12 seconds of soft, slightly darker "pink" noise, so the
  // loop is far too long to hear repeating (a short loop sounds like a rhythmic whoosh).
  makeBedNoise() {
    const sr = this.ctx.sampleRate, len = sr * 12, b = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.16; b6 = w * 0.115926;
      }
      // Cross-fade the end into the start so the loop point is seamless.
      const fade = sr * 0.5;
      for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
    }
    return b;
  }

  makeNoise() {
    const len = this.ctx.sampleRate * 1.5;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // ---- Music -------------------------------------------------------------------------
  playMusic(url, { fade = 1.2, volume = 1 } = {}) {
    this.wantMusic = url;
    if (!this.ctx) return;
    if (this.noStream) { if (this.music?.url !== url) this.playDecoded(url, { fade, volume }); return; }
    if (this.music?.url === url) {
      if (url && this.music.el.paused && !document.hidden) this.music.el.play().catch(() => {});
      return;
    }
    const t = this.ctx.currentTime;
    const old = this.music;
    if (old?.url && old.el) {
      old.gain.gain.cancelScheduledValues(t);
      old.gain.gain.setTargetAtTime(0, t, fade / 3);
      const token = (old.fadeToken = (old.fadeToken || 0) + 1);
      // Once faded out, stop the old deck (unless it's been picked up again for a new track).
      setTimeout(() => { if (old.fadeToken === token && old !== this.music) old.el.pause(); }, fade * 1500);
      old.url = null;
    }
    if (!url) { this.music = null; return; }
    // Use whichever deck isn't fading out the old track.
    const deck = this.decks.find((d) => d !== old) || this.decks[0];
    deck.fadeToken = (deck.fadeToken || 0) + 1; // cancel any pending stop on this deck
    deck.url = url;
    deck.el.src = fileUrl(url);
    deck.el.currentTime = 0;
    deck.stuck = 0; deck.lastTime = 0;
    deck.gain.gain.cancelScheduledValues(t);
    deck.gain.gain.setValueAtTime(0, t);
    deck.gain.gain.setTargetAtTime(volume, t, fade / 3);
    deck.volume = volume;
    this.music = deck;
    if (!document.hidden) deck.el.play().catch(() => {});
  }

  stopMusic(fade = 0.8) { this.playMusic(null, { fade }); }

  // A one-shot music sting (level start, victory). Falls back to the synthesized sound.
  async jingle(name, volume = 1) {
    if (!this.ctx) return;
    const url = this.tracks?.[name];
    const buf = url ? await this.load(url) : null;
    if (!buf) { this.play(name, { volume }); return; }
    this.duck(0.15, buf.duration + 0.2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = volume;
    if (!claim(src)) return;
    src.connect(g).connect(this.musicBus);
    src.start();
  }

  // Duck music briefly (e.g. under a jingle).
  duck(amount = 0.35, time = 1.2) {
    if (!this.ctx || !this.music?.gain) return;
    const g = this.music.gain.gain, t = this.ctx.currentTime, v = this.music.volume ?? 1;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(amount * v, t, 0.05);
    g.setTargetAtTime(v, t + time, 0.4);
  }

  // ---- Sound effects -----------------------------------------------------------------
  play(name, { volume = 1, pitch = 0, at = null } = {}) {
    if (!this.ctx || this.settings.sfx <= 0) return;
    const now = this.ctx.currentTime;
    // Don't stack the same sound many times in one instant.
    const last = this.lastPlay.get(name) || 0;
    if (now - last < 0.03) return;
    this.lastPlay.set(name, now);
    const urls = this.files[name];
    if (urls?.length) {
      const url = urls[Math.floor(Math.random() * urls.length)];
      const buf = this.buffers.get(url);
      if (buf) {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = Math.pow(2, (pitch + (Math.random() - 0.5) * 1.2) / 12);
        const g = this.ctx.createGain(); g.gain.value = volume;
        if (claim(src)) { src.connect(g).connect(this.sfxBus); src.start(); }
        return;
      }
      this.load(url);
    }
    const fn = SYNTH[name];
    if (fn) fn(this, now, volume, pitch);
  }

  tone(type, f0, f1, t, dur, vol, dest = this.sfxBus, attack = 0.005) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (claim(o)) { o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02); }
    return o;
  }

  noiseBurst(t, dur, vol, type = 'lowpass', f0 = 800, f1 = f0, q = 1) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (!claim(s)) return;
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
}

const SYNTH = {
  jump(a, t, v, p) {
    const k = Math.pow(2, p / 12);
    a.tone('sine', 280 * k, 720 * k, t, 0.16, 0.22 * v);
    a.tone('triangle', 560 * k, 1200 * k, t, 0.1, 0.06 * v);
  },
  doubleJump(a, t, v) { a.tone('sine', 420, 1100, t, 0.18, 0.2 * v); a.tone('triangle', 840, 1700, t + 0.03, 0.14, 0.07 * v); },
  land(a, t, v) { a.noiseBurst(t, 0.09, 0.22 * v, 'lowpass', 500, 180); a.tone('sine', 120, 60, t, 0.08, 0.14 * v); },
  crayon(a, t, v) {
    [0, 4, 7, 12].forEach((n, i) => {
      a.tone('sine', NOTE(76 + n), 0, t + i * 0.06, 0.35, 0.16 * v);
      a.tone('triangle', NOTE(88 + n), 0, t + i * 0.06, 0.18, 0.04 * v);
    });
  },
  sparkle(a, t, v, p) {
    const n = PENTA[Math.floor(Math.random() * 6)] + (p || 0);
    a.tone('sine', NOTE(84 + n), 0, t, 0.22, 0.09 * v);
    a.tone('sine', NOTE(96 + n), 0, t + 0.02, 0.12, 0.03 * v);
  },
  shoot(a, t, v) {
    a.tone('square', 980, 320, t, 0.12, 0.06 * v);
    a.tone('sine', 1400, 500, t, 0.1, 0.1 * v);
    a.noiseBurst(t, 0.06, 0.05 * v, 'highpass', 3000);
  },
  pop(a, t, v) { a.tone('sine', 900, 180, t, 0.12, 0.25 * v); a.noiseBurst(t, 0.08, 0.15 * v, 'bandpass', 1800, 600, 2); },
  squish(a, t, v) { a.tone('sine', 380, 90, t, 0.18, 0.28 * v); a.noiseBurst(t, 0.12, 0.1 * v, 'lowpass', 1200, 300); },
  hurt(a, t, v) { a.tone('sawtooth', 420, 140, t, 0.3, 0.12 * v); a.tone('square', 300, 110, t + 0.05, 0.25, 0.05 * v); },
  whoosh(a, t, v) {
    a.noiseBurst(t, 1.0, 0.18 * v, 'bandpass', 300, 2600, 1.4);
    [0, 4, 7, 11, 14].forEach((n, i) => a.tone('sine', NOTE(79 + n), 0, t + 0.25 + i * 0.07, 0.5, 0.05 * v));
  },
  checkpoint(a, t, v) { [0, 4, 7, 12, 16].forEach((n, i) => a.tone('triangle', NOTE(72 + n), 0, t + i * 0.08, 0.3, 0.12 * v)); },
  win(a, t, v) {
    [[0, 0], [4, 0.12], [7, 0.24], [12, 0.36], [7, 0.52], [12, 0.64], [16, 0.76]].forEach(([n, d]) => {
      a.tone('triangle', NOTE(72 + n), 0, t + d, 0.4, 0.14 * v);
      a.tone('sine', NOTE(60 + n), 0, t + d, 0.4, 0.08 * v);
    });
  },
  enemyShoot(a, t, v) { a.tone('square', 300, 520, t, 0.12, 0.05 * v); },
  bounce(a, t, v) { a.tone('sine', 200, 600, t, 0.22, 0.22 * v); a.tone('sine', 400, 1200, t + 0.02, 0.18, 0.06 * v); },
  gate(a, t, v) { [0, 7, 12].forEach((n, i) => a.tone('sine', NOTE(84 + n), 0, t + i * 0.05, 0.6, 0.06 * v)); },
  tap(a, t, v) { a.tone('sine', 880, 660, t, 0.06, 0.12 * v); },
  step(a, t, v) { a.noiseBurst(t, 0.04, 0.05 * v, 'bandpass', 900 + Math.random() * 500, 600, 1.5); },
  heart(a, t, v) { [0, 7, 12, 19].forEach((n, i) => a.tone('sine', NOTE(69 + n), 0, t + i * 0.07, 0.3, 0.12 * v)); },
  start(a, t, v) { [0, 4, 7, 12].forEach((n, i) => a.tone('triangle', NOTE(67 + n), 0, t + i * 0.09, 0.35, 0.12 * v)); },
  roar(a, t, v) { a.tone('sawtooth', 110, 70, t, 0.7, 0.14 * v); a.tone('square', 160, 90, t + 0.05, 0.6, 0.06 * v); a.noiseBurst(t, 0.6, 0.12 * v, 'lowpass', 600, 200); },
  bosshit(a, t, v) { a.tone('square', 520, 260, t, 0.12, 0.1 * v); a.tone('sine', 1300, 900, t, 0.1, 0.08 * v); },
  powerup(a, t, v) { [0, 4, 7, 11, 14, 19].forEach((n, i) => a.tone('sine', NOTE(72 + n), 0, t + i * 0.04, 0.25, 0.08 * v)); },
  splash(a, t, v) { a.noiseBurst(t, 0.5, 0.25 * v, 'lowpass', 1800, 300); a.tone('sine', 300, 120, t, 0.3, 0.1 * v); },
  back(a, t, v) { a.tone('sine', 660, 440, t, 0.08, 0.12 * v); },
  bumper(a, t, v, p) {
    const k = Math.pow(2, (p || 0) / 12);
    a.tone('sine', 1320 * k, 0, t, 0.35, 0.14 * v); a.tone('sine', 1980 * k, 0, t, 0.25, 0.07 * v); a.tone('square', 660 * k, 330 * k, t, 0.08, 0.05 * v);
  },
  flip(a, t, v) { a.noiseBurst(t, 0.06, 0.25 * v, 'bandpass', 900, 500, 2); a.tone('square', 220, 90, t, 0.08, 0.1 * v); },
  swim(a, t, v) { for (let i = 0; i < 3; i++) a.tone('sine', 350 + i * 180, 900 + i * 200, t + i * 0.04, 0.08, 0.06 * v); a.noiseBurst(t, 0.2, 0.05 * v, 'lowpass', 900, 300); },
  toast(a, t, v) { a.tone('square', 180, 900, t, 0.12, 0.08 * v); a.tone('sine', 2093, 0, t + 0.05, 0.6, 0.08 * v); },
  door(a, t, v) { a.tone('triangle', 200, 400, t, 0.3, 0.12 * v); a.noiseBurst(t, 0.25, 0.08 * v, 'lowpass', 800, 300); },
  // Power suit moves.
  slash(a, t, v, p) {
    const k = Math.pow(2, (p || 0) / 12);
    a.noiseBurst(t, 0.16, 0.22 * v, 'bandpass', 5200 * k, 1400 * k, 2.5);
    a.tone('sine', 1900 * k, 700 * k, t, 0.12, 0.05 * v);
    a.tone('triangle', 3200 * k, 2600 * k, t + 0.04, 0.2, 0.025 * v); // a little blade ring
  },
  cannon(a, t, v, p) {
    const k = Math.pow(2, (p || 0) / 12);
    a.tone('square', 220 * k, 60 * k, t, 0.22, 0.12 * v);
    a.tone('sine', 1400 * k, 300 * k, t, 0.18, 0.08 * v);
    a.noiseBurst(t, 0.2, 0.14 * v, 'lowpass', 2400, 300);
  },
  magic(a, t, v) {
    [0, 4, 7, 11, 14, 19].forEach((n, i) => a.tone('sine', NOTE(79 + n), 0, t + i * 0.035, 0.3, 0.06 * v));
    a.noiseBurst(t, 0.3, 0.04 * v, 'highpass', 6000);
  },
  flame(a, t, v) { a.noiseBurst(t, 0.28, 0.16 * v, 'lowpass', 1400, 500, 0.8); a.tone('sawtooth', 90, 70, t, 0.2, 0.03 * v); },
  boom(a, t, v) { a.tone('sine', 140, 40, t, 0.45, 0.3 * v); a.noiseBurst(t, 0.5, 0.25 * v, 'lowpass', 1200, 150); },
  laser(a, t, v) {
    a.tone('sawtooth', 1800, 900, t, 0.22, 0.05 * v);
    a.tone('square', 1210, 610, t, 0.22, 0.035 * v);
    a.tone('sine', 2400, 1600, t, 0.2, 0.05 * v);
  },
  // Buc-ee's elf: a plush toy's squeak, a big wet beaver-tail SLAP, a flappy whap, crunchy
  // Beaver Nuggets, and a jingle of sleigh bells.
  squeak(a, t, v, p) { const k = Math.pow(2, (p || 0) / 12); a.tone('sine', 900 * k, 1500 * k, t, 0.07, 0.16 * v); a.tone('sine', 1500 * k, 1100 * k, t + 0.07, 0.09, 0.13 * v); },
  tailslap(a, t, v, p) { const k = Math.pow(2, (p || 0) / 12); a.noiseBurst(t, 0.09, 0.45 * v, 'bandpass', 1800 * k, 700 * k, 1.2); a.tone('sine', 140 * k, 55 * k, t, 0.22, 0.3 * v); a.noiseBurst(t + 0.02, 0.18, 0.12 * v, 'lowpass', 600, 200); },
  tailflap(a, t, v) { for (let i = 0; i < 3; i++) a.noiseBurst(t + i * 0.07, 0.05, 0.22 * v, 'bandpass', 1200 - i * 200, 600, 1.5); a.tone('triangle', 300, 520, t, 0.18, 0.08 * v); },
  crunch(a, t, v, p) { for (let i = 0; i < 5; i++) a.noiseBurst(t + i * 0.025 + Math.random() * 0.015, 0.03, 0.22 * v, 'bandpass', 2500 + Math.random() * 1500, 1800, 2); a.tone('square', 220, 120, t, 0.05, 0.03 * v); },
  jingle(a, t, v, p) { const k = Math.pow(2, (p || 0) / 12); for (let i = 0; i < 9; i++) { const tt = t + i * 0.055 + Math.random() * 0.02; for (const f of [2600, 3350, 4150]) a.tone('sine', (f + Math.random() * 120) * k, 0, tt, 0.18, 0.03 * v); a.noiseBurst(tt, 0.05, 0.05 * v, 'highpass', 7000, 6000); } },
  bell(a, t, v) { for (let i = 0; i < 2; i++) { a.tone('sine', 1320, 0, t + i * 0.28, 0.7, 0.18 * v); a.tone('sine', 3560, 0, t + i * 0.28, 0.35, 0.05 * v); } },
  shutter(a, t, v) { a.noiseBurst(t, 0.04, 0.25 * v, 'highpass', 3000, 2000); a.noiseBurst(t + 0.09, 0.05, 0.2 * v, 'highpass', 2500, 1500); a.tone('sine', 1800, 900, t + 0.12, 0.25, 0.05 * v); },
  chime(a, t, v, p) { const f = 523.25 * Math.pow(2, (p || 0) / 12); a.tone('sine', f, 0, t, 0.9, 0.2 * v); a.tone('sine', f * 2.01, 0, t, 0.45, 0.06 * v); a.tone('triangle', f * 3, 0, t, 0.2, 0.025 * v); },
  boop(a, t, v) { a.tone('square', 180, 120, t, 0.25, 0.08 * v); },
  cuckoo(a, t, v) { a.tone('sine', 988, 980, t, 0.2, 0.2 * v); a.tone('sine', 784, 776, t + 0.24, 0.32, 0.2 * v); },
  stomp(a, t, v) { a.tone('sine', 110, 32, t, 0.5, 0.35 * v); a.noiseBurst(t, 0.45, 0.28 * v, 'lowpass', 900, 120); a.tone('square', 70, 40, t, 0.15, 0.06 * v); },
  disco(a, t, v) {
    [0, 4, 7, 12, 7, 4, 12, 16].forEach((n, i) => a.tone('square', NOTE(72 + n), 0, t + i * 0.06, 0.12, 0.035 * v));
    a.tone('sine', NOTE(48), NOTE(48), t, 0.4, 0.12 * v);
  },
  cluck(a, t, v) {
    for (let i = 0; i < 3; i++) { a.tone('square', 720 - i * 60, 420, t + i * 0.09, 0.07, 0.05 * v); a.noiseBurst(t + i * 0.09, 0.04, 0.05 * v, 'bandpass', 1500, 900, 3); }
  },
  charge(a, t, v) { [0, 4, 7, 12].forEach((n, i) => a.tone('square', NOTE(67 + n), 0, t + i * 0.05, 0.1, 0.04 * v)); },
  freeze(a, t, v) { [0, 7, 12, 19].forEach((n, i) => a.tone('sine', NOTE(88 + n), 0, t + i * 0.025, 0.25, 0.05 * v)); a.noiseBurst(t, 0.2, 0.06 * v, 'highpass', 5000); },
  buzz(a, t, v) { const o = a.tone('sawtooth', 190, 240, t, 0.3, 0.06 * v); o.detune?.setValueAtTime(0, t); a.tone('square', 200, 250, t, 0.3, 0.03 * v); },
  punch(a, t, v, p) {
    const k = Math.pow(2, (p || 0) / 12);
    a.noiseBurst(t, 0.08, 0.3 * v, 'lowpass', 1600 * k, 400, 1);
    a.tone('sine', 200 * k, 70 * k, t, 0.12, 0.25 * v);
  },
};
