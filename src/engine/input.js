// Keyboard, gamepad and touch all feed one input state:
//   stick {x, y}  (x right, y up, -1..1)  - movement; meaning depends on the camera view
//   look  {x, y}                          - right stick / right-side drag (first person turning)
//   held + pressed buttons: jump, fire, power, weapon, pause
import { clamp } from '../core/math.js';
import { gamepads } from '../host.js';

const BUTTONS = ['jump', 'fire', 'gear', 'power', 'weapon', 'pause', 'down'];

const KEYMAP = {
  Space: 'jump', KeyX: 'fire', KeyK: 'fire', KeyJ: 'gear', ShiftLeft: 'gear', ShiftRight: 'gear', KeyE: 'power', KeyQ: 'weapon', Escape: 'pause', KeyP: 'pause',
  KeyC: 'down', ControlLeft: 'down', ControlRight: 'down', // fly down (Super Flight)
};
const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
};

// Standard gamepad layout.
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const PAD_BUTTONS = { jump: [PAD.A], fire: [PAD.X, PAD.RT], gear: [PAD.B], power: [PAD.Y, PAD.LT], weapon: [PAD.RB, PAD.LB], pause: [PAD.START] };

function deadzone(v, dz = 0.2) {
  const a = Math.abs(v);
  return a < dz ? 0 : Math.sign(v) * (a - dz) / (1 - dz);
}

export class Input {
  constructor() {
    this.stick = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.held = Object.fromEntries(BUTTONS.map((b) => [b, false]));
    this.pressedSet = new Set();
    this.keys = new Set();
    this.src = { key: {}, pad: {}, touch: {} };
    this.touchStick = { x: 0, y: 0 };
    this.touchLook = { x: 0, y: 0 };
    this.padStick = { x: 0, y: 0 };
    this.padLook = { x: 0, y: 0 };
    this.keyUpEdge = false;
    this.lastDevice = matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.enabled = true;
    this.onDevice = null;

    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (MOVE_KEYS[e.code] || KEYMAP[e.code]) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const b = KEYMAP[e.code];
      if (b) this.press('key', b, true);
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keyUpEdge = true;
      this.setDevice('keyboard');
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const b = KEYMAP[e.code];
      if (b) this.press('key', b, false);
    });
    addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
  }

  setDevice(d) {
    if (d !== this.lastDevice) { this.lastDevice = d; this.onDevice?.(d); }
  }

  press(source, button, down) {
    const was = this.src[source][button];
    this.src[source][button] = down;
    if (down && !was) this.pressedSet.add(button);
  }

  releaseAll() {
    this.keys.clear();
    for (const s of Object.values(this.src)) for (const k of Object.keys(s)) s[k] = false;
    this.touchStick.x = this.touchStick.y = 0;
    this.touchLook.x = this.touchLook.y = 0;
    this.pressedSet.clear();
    this.touchUi?.reset();
  }

  // Returns true once per press.
  consume(button) {
    if (!this.pressedSet.has(button)) return false;
    this.pressedSet.delete(button);
    return true;
  }

  pressed(button) { return this.pressedSet.has(button); }

  clearPresses() { this.pressedSet.clear(); this.keyUpEdge = false; }

  pollPad() {
    const pads = gamepads();
    const p = [...pads].find((x) => x && x.connected);
    if (!p) { this.padStick.x = this.padStick.y = 0; this.padLook.x = this.padLook.y = 0; for (const b of BUTTONS) this.src.pad[b] = false; return; }
    const btn = (i) => !!p.buttons[i]?.pressed;
    let x = deadzone(p.axes[0] || 0), y = -deadzone(p.axes[1] || 0);
    if (btn(PAD.LEFT)) x = -1; if (btn(PAD.RIGHT)) x = 1;
    if (btn(PAD.UP)) y = 1; if (btn(PAD.DOWN)) y = -1;
    this.padStick.x = x; this.padStick.y = y;
    this.padLook.x = deadzone(p.axes[2] || 0); this.padLook.y = -deadzone(p.axes[3] || 0);
    let any = Math.abs(x) + Math.abs(y) > 0.3;
    for (const [b, list] of Object.entries(PAD_BUTTONS)) {
      const down = list.some(btn);
      if (down) any = true;
      this.press('pad', b, down);
    }
    // Right stick pulled down: fly down (Super Flight). The right stick only turns the camera
    // sideways, so down is free.
    this.press('pad', 'down', (p.axes[3] || 0) > 0.6);
    if (any) this.setDevice('gamepad');
  }

  update() {
    this.pollPad();
    let kx = 0, ky = 0;
    for (const code of this.keys) { const m = MOVE_KEYS[code]; if (m) { kx += m[0]; ky += m[1]; } }
    kx = clamp(kx, -1, 1); ky = clamp(ky, -1, 1);
    if (kx && ky) { kx *= Math.SQRT1_2; ky *= Math.SQRT1_2; }
    // Use whichever device is pushed hardest.
    const cands = [{ x: kx, y: ky }, this.padStick, this.touchStick];
    let best = cands[0], bm = Math.hypot(kx, ky);
    for (const c of cands) { const m = Math.hypot(c.x, c.y); if (m > bm) { best = c; bm = m; } }
    this.stick.x = best.x; this.stick.y = best.y;
    this.look.x = Math.abs(this.touchLook.x) > Math.abs(this.padLook.x) ? this.touchLook.x : this.padLook.x;
    this.look.y = Math.abs(this.touchLook.y) > Math.abs(this.padLook.y) ? this.touchLook.y : this.padLook.y;
    this.touchLook.x *= 0.5; this.touchLook.y *= 0.5; // drags are impulses
    for (const b of BUTTONS) this.held[b] = !!(this.src.key[b] || this.src.pad[b] || this.src.touch[b]);
  }

  // ---- Touch -------------------------------------------------------------------------
  // Floating joystick: touch anywhere in the left zone; the stick appears under your thumb.
  bindTouch({ zone, base, knob, lookZone, buttons }) {
    const R = 56;
    let stickId = null, cx = 0, cy = 0;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    const end = () => {
      stickId = null;
      this.touchStick.x = this.touchStick.y = 0;
      base.classList.remove('active');
      setKnob(0, 0);
      // Back to its home corner (the CSS position), so it's never left stranded where the thumb
      // last was, which after turning the phone could be anywhere, even under the buttons.
      base.style.left = base.style.top = '';
    };
    // Turning the phone moves everything: let go of the stick and send it home.
    addEventListener('orientationchange', end);
    addEventListener('resize', () => { if (stickId === null) base.style.left = base.style.top = ''; });
    zone.addEventListener('pointerdown', (e) => {
      if (stickId !== null) return;
      e.preventDefault();
      stickId = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      const r = zone.getBoundingClientRect();
      cx = e.clientX; cy = e.clientY;
      base.style.left = `${cx - r.left}px`;
      base.style.top = `${cy - r.top}px`;
      base.classList.add('active');
      this.setDevice('touch');
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const m = Math.hypot(dx, dy);
      if (m > R) { dx *= R / m; dy *= R / m; }
      setKnob(dx, dy);
      this.touchStick.x = deadzone(dx / R, 0.12);
      this.touchStick.y = deadzone(-dy / R, 0.12);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, (e) => { if (e.pointerId === stickId) end(); });

    if (lookZone) {
      let lookId = null, lx = 0, ly = 0;
      lookZone.addEventListener('pointerdown', (e) => {
        if (e.target !== lookZone) return;
        lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
        lookZone.setPointerCapture?.(e.pointerId);
      });
      lookZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== lookId) return;
        this.touchLook.x += (e.clientX - lx) / 40; this.touchLook.y += -(e.clientY - ly) / 40;
        lx = e.clientX; ly = e.clientY;
      });
      for (const ev of ['pointerup', 'pointercancel']) lookZone.addEventListener(ev, (e) => { if (e.pointerId === lookId) lookId = null; });
    }

    const releasers = [];
    for (const [name, el] of Object.entries(buttons)) {
      if (!el) continue;
      const ids = new Set();
      releasers.push(() => { if (ids.size) { ids.clear(); el.classList.remove('active'); this.press('touch', name, false); } });
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        ids.add(e.pointerId);
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('active');
        this.press('touch', name, true);
        this.setDevice('touch');
        navigator.vibrate?.(8);
      };
      const up = (e) => {
        if (!ids.delete(e.pointerId)) return;
        if (!ids.size) { el.classList.remove('active'); this.press('touch', name, false); }
      };
      el.addEventListener('pointerdown', down);
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    // iPhone: pressing and holding would otherwise pop up the text magnifier (and could start a
    // selection) over the stick and buttons. Cancelling the touch's default stops that; the game
    // still gets the pointer events it reads.
    for (const el of [zone, lookZone, ...Object.values(buttons)]) el?.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.touchUi = { reset: () => { end(); for (const r of releasers) r(); for (const el of Object.values(buttons)) el?.classList.remove('active'); } };
    // Safety net: iPhones sometimes never send the "lifted" event for a finger (a system swipe,
    // or a second finger landing on another button, can swallow it), leaving the stick pushed
    // or a button held. Whenever no finger at all is on the screen, let go of everything.
    const allUp = (e) => { if (!e.touches || e.touches.length === 0) this.touchUi.reset(); };
    for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, allUp, { capture: true, passive: true });
  }
}
