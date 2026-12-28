// The hero: a 3D rainbow-shirt body wearing the original drawing as its head.
// The head is the hand-drawn picture on a flat card. It is never redrawn or reshaped: the card
// always turns to face the camera, showing the front drawing, or the back-of-head drawing when
// the hero is facing away from the camera.
import { makeBuceesHood } from './costume.js';
import { THREE, toon, withOutline, rainbowShirtTexture, loadTexture, blobTexture, INK } from '../engine/gfx.js';
import { RoundedBoxGeometry } from '../../vendor/three.min.js';
import { damp, clamp } from '../core/math.js';
import { makeMergedModel, hasModel } from '../engine/models.js';
import { makeKatana, makeArmCannon } from './suits.js';

const MOVING_PARTS = ['wingL', 'wingR', 'prop', 'flameL', 'flameR', 'balloons', 'cape', 'cloak', 'parrot', 'hood', 'helmet', 'wand', 'lance', 'ladle', 'tail', 'ring', 'fistL', 'fistR', 'gloveL', 'gloveR', 'spring', 'brush', 'palette', 'lasso', 'guitar', 'bootL', 'bootR'];
// Costume pieces held in a hand ride on that arm (left = arms[0], right = arms[1]).
const HAND_PARTS = { gloveL: 0, fistL: 0, gloveR: 1, fistR: 1, wand: 1, lance: 1, ladle: 1, brush: 1, palette: 0, lasso: 1 };
// Costume footwear rides on that leg (left = legs[0], right = legs[1]) in place of the sneakers.
const FOOT_PARTS = { bootL: 0, bootR: 1 };
const HEAD_COVERS = ['hood', 'helmet'];

const HEAD_FRONT = 'assets/hero-head.png';
const HEAD_BACK = 'assets/hero-head-back.png';
const HEAD_SIZE = 1.02;
const NECK_Y = 1.5;
const easeOut = (p) => 1 - (1 - p) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const snap = (p, at) => easeOut(clamp(p / at, 0, 1));

function limb(length, radius, color = INK) {
  const g = new THREE.CapsuleGeometry(radius, length, 4, 8);
  g.translate(0, -length / 2, 0); // pivot at the top end
  const m = new THREE.Mesh(g, toon(color));
  m.castShadow = true;
  return m;
}

export class HeroModel {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'hero';
    this.body = new THREE.Group();
    this.root.add(this.body);

    // Torso: rainbow shirt.
    const torsoGeo = new THREE.CapsuleGeometry(0.27, 0.32, 6, 16);
    const torso = new THREE.Mesh(torsoGeo, toon(0xffffff, { map: rainbowShirtTexture() }));
    torso.position.y = 0.84;
    torso.scale.set(1, 1, 1.12);
    torso.castShadow = true;
    withOutline(torso, 0.03);
    this.body.add(torso);
    this.torso = torso;

    // Legs and sneakers.
    this.legs = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(0, 0.52, side * 0.13);
      const leg = limb(0.34, 0.055);
      hip.add(leg);
      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.14, 0.17, 3, 0.05), toon(0xe8453c));
      shoe.name = 'shoe';
      shoe.position.set(0.06, -0.44, 0);
      shoe.castShadow = true;
      withOutline(shoe, 0.022);
      const sole = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.05, 0.18, 2, 0.02), toon(0xffffff));
      sole.name = 'sole';
      sole.position.set(0.06, -0.52, 0);
      hip.add(shoe, sole);
      this.body.add(hip);
      this.legs.push(hip);
    }

    // Stick arms with mitten hands, like the drawing's marker arms.
    this.arms = [];
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(0, 1.07, side * 0.3);
      shoulder.rotation.x = -side * 0.35; // hang slightly out from the body, not into it
      const arm = limb(0.36, 0.05);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), toon(INK));
      hand.position.y = -0.46;
      hand.castShadow = true;
      shoulder.add(arm, hand);
      this.body.add(shoulder);
      this.arms.push(shoulder);
    }
    // The toy he's holding sits in the right hand.
    this.grip = new THREE.Group();
    this.grip.position.set(0.04, -0.5, 0.02);
    this.arms[1].add(this.grip);
    this.heldId = null;

    // Head card.
    this.front = loadTexture(HEAD_FRONT);
    this.back = loadTexture(HEAD_BACK);
    this.headMat = new THREE.MeshBasicMaterial({ map: this.front, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, fog: true });
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(HEAD_SIZE, HEAD_SIZE), this.headMat);
    this.head.name = 'hero-head';
    this.head.renderOrder = 2;
    this.headPivot = new THREE.Group();
    this.headPivot.add(this.head);
    this.root.add(this.headPivot);
    this.showingBack = false;
    this.flip = 1; // 1 = settled, <1 while flipping between front and back
    // Like the 2D game, the drawing turns to look the way he's heading on screen (mirrored when
    // he faces right), so his eyes and tongue point where he's going. The picture itself is
    // never changed, only shown mirrored. turnK eases from one side to the other.
    this.lookRight = true;
    this.turnK = -1;
    // Hats, antennae, earmuffs and crowns from the power suits. They stand upright on the head
    // but turn with the drawing (front with the face, back with the back of the head), so a
    // pair of antennae never lines up into one from the side.
    this.headGear = new THREE.Group();
    this.root.add(this.headGear);

    // Shadow caster for the head (the card itself faces the camera, so cast from a disc).
    const headShadow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    headShadow.position.y = NECK_Y;
    headShadow.castShadow = true;
    this.root.add(headShadow);

    // Blob shadow on the floor for judging jumps.
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.renderOrder = 1;

    this.runPhase = 0;
    this.squash = 1;
    this.tmpQ = new THREE.Quaternion();
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
  }

  land(impact) { this.squash = clamp(1 - impact * 0.03, 0.72, 0.95); }

  setHeldWeapon(id) {
    if (id === this.heldId) return;
    this.heldId = id;
    if (this.held) this.grip.remove(this.held);
    // The Sneaker Kick uses his own foot, so there's nothing to hold.
    this.held = id !== 'sneaker' && hasModel(`weapon_${id}`) ? makeMergedModel(`weapon_${id}`, { keep: id === 'jackbox' ? ['jack'] : [] }) : null;
    // The jack-in-the-box's clown stays packed inside until it springs.
    const jack = this.held?.getObjectByName('jack');
    if (jack) jack.visible = false;
    if (this.held) { this.held.scale.setScalar(0.75); this.grip.add(this.held); }
  }

  // ---- Gear and power costumes (Blender models attached to the body) ------------------------
  setOutfit(gear, power) {
    const key = `${gear?.id}:${power?.id}`;
    if (key === this.outfitKey) return;
    this.outfitKey = key;
    this.gearId = gear?.id;
    // Standing on a pogo stick or skates raises the hero a little.
    this.gearLift = { pogo: 0.5, skates: 0.13, hover: 0.06 }[gear?.id] || 0;
    for (const o of this.outfit || []) o.parent?.remove(o);
    this.headGear.clear();
    this.outfit = [];
    this.parts = {};
    this.handPieces = [];
    // Shoes: one copy per foot, replacing the red sneakers.
    const feet = gear?.feet && hasModel(`gear_${gear.id}`);
    for (const hip of this.legs) {
      for (const n of ['shoe', 'sole']) { const m = hip.getObjectByName(n); if (m) m.visible = !feet; }
      if (feet) {
        const s = makeMergedModel(`gear_${gear.id}`, { keep: ['spring'] });
        s.position.set(0.03, -0.52, 0);
        hip.add(s);
        this.outfit.push(s);
        this.collectParts(s);
      }
    }
    const attach = (name) => {
      if (!hasModel(name)) return;
      const m = makeMergedModel(name, { keep: MOVING_PARTS, head: true });
      const hg = m.getObjectByName('headGear');
      if (hg) { hg.position.set(0, 0, 0); this.headGear.add(hg); }
      this.body.add(m);
      this.outfit.push(m);
      this.collectParts(m);
    };
    if (gear?.id === 'web' && hasModel('gear_web')) {
      // The web-shooter cuff is modelled around a hand, so it goes on the right wrist.
      const cuff = makeMergedModel('gear_web');
      const wrist = new THREE.Group();
      wrist.position.set(0, -0.46, 0);
      wrist.add(cuff);
      this.arms[1].add(wrist);
      this.outfit.push(wrist);
      this.webShooter = wrist;
    } else this.webShooter = null;
    if (gear && !gear.feet && gear.id !== 'soap' && gear.id !== 'web') attach(`gear_${gear.id}`);
    this.bootsOn = null;
    if (power && power.id !== 'none') attach(`power_${power.id}`);
    // The Buc-ee's elf hood is drawn round the head drawing itself, so it always lines up with it.
    this.hood = null;
    if (power?.id === 'bucees') {
      this.hood = makeBuceesHood();
      this.head.add(this.hood.front, this.hood.back);
      this.hood.front.visible = !this.showingBack; this.hood.back.visible = this.showingBack;
      this.outfit.push(this.hood.front, this.hood.back);
    }
    // Costume boots replace the red sneakers, unless movement gear is already on his feet
    // (skates, spring shoes...), which wins.
    if (this.parts.bootL?.length) {
      for (const n of ['bootL', 'bootR']) for (const b of this.parts[n]) b.parent.visible = !feet;
      if (!feet) for (const hip of this.legs) for (const n of ['shoe', 'sole']) { const m = hip.getObjectByName(n); if (m) m.visible = false; }
    }
    // Suit props built in code: the ninja's katana and the mech's arm cannon (shown while on).
    this.suitProp = null;
    if (power?.id === 'ninja') {
      const hand = new THREE.Group();
      hand.position.set(0, -0.46, 0);
      const k = makeKatana();
      k.scale.setScalar(0.85);
      k.rotation.z = -Math.PI / 2 - 0.15; // blade out past the knuckles, along the swing
      hand.add(k);
      this.arms[1].add(hand);
      this.outfit.push(hand);
      this.suitProp = hand;
    } else if (power?.id === 'mech') {
      const c = makeArmCannon();
      this.arms[1].add(c);
      this.outfit.push(c);
      this.suitProp = c;
    }
    // Soap bubble: a see-through ball around the hero while riding it.
    if (gear?.id === 'soap') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16), new THREE.MeshToonMaterial({ color: '#bfefff', transparent: true, opacity: 0.35, depthWrite: false }));
      b.position.y = 1.1;
      b.visible = false;
      this.root.add(b);
      this.outfit.push(b);
      this.parts.bubble = [b];
    }
  }

  collectParts(obj) {
    const found = [];
    obj.traverse((o) => { if (MOVING_PARTS.includes(o.name)) { (this.parts[o.name] ||= []).push(o); found.push(o); } });
    // Move hand-held pieces (gloves, fists, lance, wand, ladle) onto the hand so they follow
    // the arm instead of floating where the hand was when standing still.
    for (const o of found) {
      if (!(o.name in HAND_PARTS)) continue;
      const hand = new THREE.Group();
      hand.name = `${o.name}-hand`;
      hand.position.set(0, -0.46, 0);
      o.position.set(0, 0, 0);
      hand.add(o);
      // Gloves and fists are worn on the hand (cuff at the wrist, fist beyond it), so they turn
      // with the arm; held tools (lance, wand, ladle) instead stay pointing forward.
      hand.userData.worn = /^(glove|fist)/.test(o.name);
      this.arms[HAND_PARTS[o.name]].add(hand);
      this.handPieces.push(hand);
      this.outfit.push(hand);
    }
    // Boots go on the feet, swinging with the legs.
    for (const o of found) {
      if (!(o.name in FOOT_PARTS)) continue;
      const foot = new THREE.Group();
      foot.position.set(0.06, -0.44, 0); // where the sneaker sits on the leg
      o.position.set(0, 0, 0);
      foot.add(o);
      this.legs[FOOT_PARTS[o.name]].add(foot);
      this.outfit.push(foot);
      this.bootsOn = foot;
    }
    // Full-head hoods and helmets (Ninja, Mech, Chicken Pal, Knight) stand in for the drawing, so
    // they turn to face the camera just like it does: their face shows from every side.
    for (const o of found) {
      if (!HEAD_COVERS.includes(o.name)) continue;
      o.position.set(0, 0, 0);
      this.headGear.add(o);
    }
  }

  // o: { gearActive, flap, powerActive, covers, scale, invisible, speed }
  updateOutfit(dt, o) {
    const t = performance.now() / 1000;
    const p = this.parts || {};
    // Suit moves can briefly rev the wings / donut ring (spinBoost) or flare the phoenix cloak.
    this.spinBoost = Math.max(0, (this.spinBoost || 0) - dt * 2);
    this.flare = Math.max(0, (this.flare || 0) - dt * 2.5);
    const flap = Math.max(o.flap, this.spinBoost);
    const flapA = 0.25 + flap * (0.35 + Math.sin(t * 22) * 0.45) + (1 - flap) * Math.sin(t * 2.5) * 0.08;
    for (const w of p.wingL || []) w.rotation.x = flapA;
    for (const w of p.wingR || []) w.rotation.x = -flapA;
    for (const pr of p.prop || []) pr.rotation.z += dt * (4 + flap * 30);
    for (const f of [...(p.flameL || []), ...(p.flameR || [])]) { f.visible = o.gearActive; f.scale.setScalar(o.gearActive ? 0.8 + Math.random() * 0.6 : 0.01); }
    for (const b of p.balloons || []) { b.rotation.x = Math.sin(t * 1.3) * 0.08; b.rotation.y = Math.sin(t * 0.9) * 0.1; }
    // Capes swing back as he runs. While flying (body leaned flat) the cape instead lies along
    // his back and flaps, so it streams out behind him from the side and stays below his head
    // from behind, never sticking up past the drawing.
    const fk = this.flyK || 0;
    for (const c of [...(p.cape || []), ...(p.cloak || [])]) {
      const run = -Math.min(0.9, o.speed * 0.08) - this.flare * 0.6;
      const fly = -0.1 + Math.sin(t * 14) * 0.06;
      c.rotation.z = run * (1 - fk) + fly * fk + Math.sin(t * 6) * 0.05;
    }
    for (const c of p.cloak || []) c.scale.setScalar(1 + this.flare * 0.35);
    for (const pa of p.parrot || []) { pa.userData.y0 ??= pa.position.y; pa.position.y = pa.userData.y0 + Math.abs(Math.sin(t * 3)) * 0.05; }
    for (const r of p.ring || []) r.rotation.y += dt * (2 + this.spinBoost * 18);
    // Tails swish (faster when running); the guitar bounces when strummed.
    for (const tl of p.tail || []) tl.rotation.y = Math.sin(t * (3 + o.speed)) * (0.25 + Math.min(0.2, o.speed * 0.03));
    // A beaver tail slaps: flicks up when he boings off it, or swings round in a tail slap.
    this.tailSlap = Math.max(0, (this.tailSlap || 0) - dt * 3);
    for (const tl of p.tail || []) { tl.rotation.z = -o.flap * 0.9 * (this.gearId === 'beavertail' ? 1 : 0) - Math.sin(this.tailSlap * Math.PI) * 1.1; if (this.tailSlap > 0) tl.rotation.y += Math.sin(this.tailSlap * Math.PI * 2) * 0.8; }
    this.strum = Math.max(0, (this.strum || 0) - dt * 3);
    for (const gt of p.guitar || []) gt.rotation.x = Math.sin(t * 30) * 0.06 * this.strum;
    for (const s of p.spring || []) s.scale.y = 1 + Math.sin(t * 12) * 0.08 * o.flap;
    if (this.suitProp) this.suitProp.visible = o.powerActive;
    for (const b of p.bubble || []) { b.visible = o.gearActive; b.scale.setScalar(1 + Math.sin(t * 4) * 0.03); }
    // Full-head costumes (Ninja, Mech, Chicken Pal, Knight) only while the power is on.
    for (const n of HEAD_COVERS) for (const c of p[n] || []) c.visible = o.covers;
    this.headCovered = o.covers && HEAD_COVERS.some((n) => p[n]?.length);
    this.root.scale.setScalar(damp(this.root.scale.x, o.scale || 1, 6, dt));
    // Invisible shoes: the hero flickers like a ghost.
    this.ghost = o.invisible;
  }

  // Power suit move animations (see suits.js). Arms: rotation.z swings a hand forward/up
  // (1.57 = pointing straight ahead, 3.1 = straight up); rotation.x lifts it out to the side
  // (negative for the right arm). Body: rotation.y twists, rotation.z leans (+ = back).
  pose(m) {
    const p = clamp(m.t / m.dur, 0, 1), env = Math.sin(p * Math.PI);
    const [L, R] = this.arms, b = this.body, [legL, legR] = this.legs;
    const settle = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1; // ease back to normal at the end
    const stance = (a) => { legL.rotation.z = a; legR.rotation.z = -a * 0.8; };
    switch (m.kind) {
      case 'slash': { // katana from over the right shoulder down across the front
        const q = snap(p, 0.4);
        R.rotation.z = lerp(2.9, 0.15, q); R.rotation.x = lerp(-0.7, 0.25, q);
        L.rotation.z = lerp(0.7, -0.5, q); L.rotation.x = 0.5;
        b.rotation.y = lerp(0.55, -0.5, q) * settle;
        b.rotation.z = -0.15 * env;
        stance(0.6 * env);
        break;
      }
      case 'slash2': { // rising cut from low to high
        const q = snap(p, 0.4);
        R.rotation.z = lerp(-0.5, 2.9, q); R.rotation.x = lerp(0.3, -0.6, q);
        L.rotation.z = lerp(-0.4, 0.6, q); L.rotation.x = 0.5;
        b.rotation.y = lerp(-0.5, 0.5, q) * settle;
        stance(0.5 * env);
        break;
      }
      case 'spin': { // full spin with the blade held out flat
        b.rotation.y = -easeOut(p) * Math.PI * 2;
        R.rotation.z = 1.5; R.rotation.x = -1.35;
        L.rotation.z = 1.2; L.rotation.x = 1.35;
        stance(0.55 * env);
        break;
      }
      case 'cannon': { // arm cannon straight out, kicks up on the shot
        const kick = p < 0.25 ? 1 - p / 0.25 : 0;
        R.rotation.z = 1.57 + kick * 0.4; R.rotation.x = -0.1;
        L.rotation.z = 0.35; L.rotation.x = 0.5;
        b.rotation.z = 0.2 * kick;
        break;
      }
      case 'cast': { // wand up high, then flicked forward
        const q = snap(p, 0.45);
        R.rotation.z = lerp(3.0, 1.3, q); R.rotation.x = -0.25;
        L.rotation.z = 0.9 * env; L.rotation.x = 0.7;
        b.rotation.z = lerp(0.12, -0.1, q) * settle;
        break;
      }
      case 'breathe': { // lean in and roar fire, arms swept back
        const on = Math.min(1, m.t / 0.06) * settle;
        b.rotation.z = -0.22 * on;
        R.rotation.z = -0.8 * on; L.rotation.z = -0.8 * on;
        R.rotation.x = -0.5; L.rotation.x = 0.5;
        stance(0.35 * on);
        break;
      }
      case 'broadside': { // point ahead ("Fire!"), other hand on the hip
        const q = snap(p, 0.25);
        R.rotation.z = lerp(2.6, 1.65, q); R.rotation.x = -0.3;
        L.rotation.z = -0.35; L.rotation.x = 1.1;
        b.rotation.z = p > 0.2 && p < 0.45 ? 0.12 : 0;
        break;
      }
      case 'toss': { // overhand throw
        const q = snap(p, 0.45);
        R.rotation.z = lerp(3.1, 0.7, q); R.rotation.x = -0.45;
        L.rotation.z = lerp(1.2, -0.3, q);
        b.rotation.y = lerp(0.4, -0.35, q) * settle;
        stance(0.4 * env);
        break;
      }
      case 'fling': { // underhand scoop with the ladle
        const q = snap(p, 0.5);
        R.rotation.z = lerp(-0.8, 2.4, q); R.rotation.x = -0.3;
        L.rotation.z = 0.4; L.rotation.x = 0.6;
        b.rotation.z = lerp(-0.1, 0.12, q) * settle;
        break;
      }
      case 'beams': { // fists on hips, chin up
        R.rotation.z = -0.5; R.rotation.x = -1.05;
        L.rotation.z = -0.5; L.rotation.x = 1.05;
        b.rotation.z = 0.1 * env;
        break;
      }
      case 'pound': { // both fists up high... then slam down
        if (p < 0.35) {
          const q = snap(p, 0.35);
          R.rotation.z = L.rotation.z = lerp(1, 3.0, q);
          R.rotation.x = -0.35; L.rotation.x = 0.35;
          b.rotation.z = 0.12 * q;
        } else {
          const q = snap(p - 0.35, 0.2);
          R.rotation.z = L.rotation.z = lerp(3.0, 0.8, q);
          R.rotation.x = -0.25; L.rotation.x = 0.25;
          b.rotation.z = -0.25 * q * settle;
        }
        break;
      }
      case 'disco': { // the classic disco point, with a hip sway
        const beat = Math.sin(p * Math.PI * 6);
        R.rotation.z = 2.7; R.rotation.x = -0.55;
        L.rotation.z = 0.25 + beat * 0.15; L.rotation.x = 0.35;
        b.rotation.z = beat * 0.1 * settle;
        b.rotation.y = beat * 0.15 * settle;
        legR.rotation.z = Math.max(0, beat) * 0.35;
        break;
      }
      case 'flap': { // chicken wings!
        const w = Math.sin(m.t * 32);
        R.rotation.z = 0.4; L.rotation.z = 0.4;
        R.rotation.x = -(1.0 + w * 0.5) * settle; L.rotation.x = (1.0 + w * 0.5) * settle;
        b.rotation.z = -0.1 * env;
        break;
      }
      case 'lance': { // lance levelled, leaning into the charge
        R.rotation.z = 1.45; R.rotation.x = -0.2;
        L.rotation.z = 0.6; L.rotation.x = 0.45;
        b.rotation.z = -0.22 * env;
        stance(0.7 * Math.sin(m.t * 24));
        break;
      }
      case 'sting': { // dive forward like a bee
        b.rotation.z = -0.6 * env;
        R.rotation.z = -1.0 * env; L.rotation.z = -1.0 * env;
        R.rotation.x = -0.5; L.rotation.x = 0.5;
        legL.rotation.z = legR.rotation.z = -0.6 * env;
        break;
      }
      case 'wings': { // both arms sweep forward like wings
        const q = snap(p, 0.45);
        R.rotation.z = lerp(-0.4, 1.5, q); L.rotation.z = lerp(-0.4, 1.5, q);
        R.rotation.x = lerp(-1.5, -0.25, q); L.rotation.x = lerp(1.5, 0.25, q);
        b.rotation.z = lerp(0.15, -0.12, q) * settle;
        break;
      }
      case 'jab': { // quick straight punch, alternating hands
        const arm = m.side ? R : L, other = m.side ? L : R;
        arm.rotation.z = 1.55 * env + (1 - env) * arm.rotation.z;
        arm.rotation.x = (m.side ? -1 : 1) * 0.12;
        other.rotation.z = 0.9; other.rotation.x = (m.side ? 1 : -1) * 0.35; // guard up
        b.rotation.y = (m.side ? -1 : 1) * 0.3 * env;
        break;
      }
      case 'finThrow': { // a low, skimming underarm fling that sends the fin off along the ground
        const q = snap(p, 0.4);
        R.rotation.z = lerp(-0.6, 1.2, q); R.rotation.x = -0.15;
        L.rotation.z = lerp(0.6, -0.5, q); L.rotation.x = 0.4;
        b.rotation.z = -0.22 * env;
        b.rotation.y = lerp(0.3, -0.2, q) * settle;
        stance(0.55 * env);
        break;
      }
      case 'paint': { // big brush sweep, alternating high-to-low and low-to-high
        const q = snap(p, 0.45), dir = m.side ? -1 : 1;
        R.rotation.z = m.side ? lerp(0.2, 2.8, q) : lerp(2.8, 0.2, q);
        R.rotation.x = -0.3;
        L.rotation.z = 0.5; L.rotation.x = 0.8; // palette held out
        b.rotation.y = dir * lerp(0.4, -0.4, q) * settle;
        stance(0.4 * env);
        break;
      }
      case 'lasso': { // twirl overhead, then fling forward
        if (p < 0.25) { R.rotation.z = 2.9; R.rotation.x = -0.4 + Math.sin(m.t * 40) * 0.3; }
        else { const q = snap(p - 0.25, 0.25); R.rotation.z = lerp(2.9, 1.3, q); R.rotation.x = -0.15; }
        L.rotation.z = 0.4; L.rotation.x = 0.5;
        b.rotation.z = (p < 0.25 ? 0.1 : -0.12) * settle;
        break;
      }
      case 'lassoSlam': { // heave the rope up over his head, then yank it down hard
        const q = p < 0.55 ? snap(p, 0.55) : 1;
        const down = p < 0.55 ? 0 : snap(p - 0.55, 0.25);
        R.rotation.z = lerp(lerp(1.2, 3.1, q), 0.9, down); R.rotation.x = -0.2;
        L.rotation.z = lerp(lerp(0.9, 3.0, q), 1.0, down); L.rotation.x = 0.2; // both hands on the rope
        b.rotation.z = lerp(0.2 * q, -0.25, down) * settle;
        stance(0.5 * env);
        break;
      }
      case 'twirl': { // rodeo: lasso arm high and circling the whole time
        R.rotation.z = 2.95; R.rotation.x = -0.35 + Math.sin(m.t * 18) * 0.35;
        L.rotation.z = 0.8; L.rotation.x = 0.9;
        b.rotation.y = Math.sin(m.t * 9) * 0.15;
        stance(0.35);
        break;
      }
      case 'cards': { // a flick of the wrist, cards fanning out
        const q = snap(p, 0.35);
        R.rotation.z = lerp(0.6, 1.7, q); R.rotation.x = lerp(0.6, -0.5, q);
        L.rotation.z = 0.3; L.rotation.x = 0.4;
        b.rotation.y = lerp(0.35, -0.2, q) * settle;
        break;
      }
      case 'strum': { // left hand up the neck, right hand strumming across the body
        L.rotation.z = 1.25; L.rotation.x = -0.35;
        R.rotation.z = 0.75 + Math.sin(m.t * 38) * 0.28; R.rotation.x = 0.35;
        b.rotation.z = -0.1 * env;
        legR.rotation.z = Math.max(0, Math.sin(m.t * 12)) * 0.25;
        break;
      }
      case 'super': { // power pose: both arms flung up, a little rise, a spin for some suits
        const q = snap(p, 0.25);
        R.rotation.z = L.rotation.z = lerp(0.3, 2.8, q);
        R.rotation.x = -0.7 * q; L.rotation.x = 0.7 * q;
        b.rotation.z = 0.15 * env;
        if (m.spin) b.rotation.y = -easeOut(p) * Math.PI * 4;
        stance(0.3 * env);
        break;
      }
      case 'uppercut': { // big rising punch
        const q = snap(p, 0.4);
        R.rotation.z = lerp(-0.3, 3.0, q); R.rotation.x = -0.1;
        L.rotation.z = 0.9; L.rotation.x = 0.35;
        b.rotation.y = lerp(-0.5, 0.35, q) * settle;
        b.rotation.z = lerp(-0.15, 0.15, q) * settle;
        stance(0.4 * env);
        break;
      }
      default: break;
    }
  }

  // state: { x, y, z, yaw, speed, onGround, vy, hurt, visible, floorY, move, suit }
  update(dt, s, camera) {
    this.root.visible = s.visible;
    this.root.position.set(s.x, s.y, s.z);
    this.root.rotation.set(0, s.yaw, 0);
    // On a tiny planet: stand straight up from the ground under him, facing the way he runs
    // (and cartwheel through the air on a launch star).
    if (s.planetUp && s.planetFace) {
      const fwd = s.planetFace, up = s.planetUp;
      this.tmpM ||= new THREE.Matrix4();
      this.tmpV3 ||= new THREE.Vector3();
      this.tmpM.makeBasis(fwd, up, this.tmpV3.crossVectors(fwd, up));
      this.root.quaternion.setFromRotationMatrix(this.tmpM);
      if (s.spin) this.root.rotateZ(-s.spin);
    }
    // Upside down (the Sky Kingdom's flipped gravity): the whole hero turns over around his
    // middle and stands on the ceiling.
    this.upK = damp(this.upK || 0, s.upside ? 1 : 0, 12, dt);
    if (this.upK > 0.001) {
      const c = 0.85 * this.root.scale.x;
      this.root.rotation.x = Math.PI * this.upK;
      this.root.position.y = s.y + c * (1 - Math.cos(Math.PI * this.upK));
    }

    // Blink while hurt.
    const blink = (s.hurt > 0 && Math.floor(s.hurt * 12) % 2 === 0) || (this.ghost && Math.floor(performance.now() / 90) % 3 !== 0);
    this.body.visible = !blink;
    this.head.visible = !blink && !this.headCovered;

    // Run cycle / jump pose.
    const running = s.onGround && s.speed > 0.4;
    if (running) this.runPhase += dt * (5 + s.speed * 1.35);
    const swing = running ? Math.sin(this.runPhase) * clamp(s.speed / 6, 0.3, 1) : 0;
    const airPose = s.onGround ? 0 : 1;
    const legA = s.onGround ? swing * 0.9 : (s.vy > 0 ? 0.6 : 0.3);
    this.legs[0].rotation.z = damp(this.legs[0].rotation.z, legA, 18, dt);
    this.legs[1].rotation.z = damp(this.legs[1].rotation.z, s.onGround ? -legA : (s.vy > 0 ? -0.35 : -0.15), 18, dt);
    const armA = s.onGround ? -swing * 1.1 : 2.4;
    this.arms[0].rotation.z = damp(this.arms[0].rotation.z, armA, 14, dt);
    this.arms[1].rotation.z = damp(this.arms[1].rotation.z, s.onGround ? swing * 1.1 : 2.1, 14, dt);
    for (const [i, a] of this.arms.entries()) if (!(s.wave && i)) a.rotation.x = damp(a.rotation.x, (i ? -1 : 1) * (0.3 + airPose * 0.5), 10, dt);
    if (s.firing > 0) this.arms[1].rotation.z = 1.5;
    if (!s.move) this.body.rotation.y = damp(this.body.rotation.y, 0, 12, dt);
    if (s.kicking > 0) {
      // Kick: right leg swings forward and up, left arm swings back for balance.
      const k = Math.sin((1 - s.kicking / 0.32) * Math.PI);
      this.legs[1].rotation.z = k * 1.8;
      this.legs[0].rotation.z = -k * 0.25;
      this.arms[0].rotation.z = -k * 1.2;
      this.arms[1].rotation.z = k * 0.6;
      this.body.rotation.z = -k * 0.18;
    } else this.body.rotation.z = damp(this.body.rotation.z, 0, 12, dt);
    if (s.move) this.pose(s.move);
    // Laid-out poses: flying (fists forward), swimming (strokes and kicks), belly-sliding.
    const layMode = s.flying ? 'fly' : s.sliding ? 'slide' : s.swimming && !s.onGround ? 'swim' : null;
    if (layMode) this.layMode = layMode;
    this.layLean = damp(this.layLean || 0, layMode === 'fly' ? (s.flyLean ?? 1.15) : layMode === 'slide' ? 1.35 : layMode === 'swim' ? 0.9 : 0, 7, dt);
    this.flyK = damp(this.flyK || 0, layMode ? 1 : 0, 7, dt);
    const tNow = performance.now() / 1000;
    if (this.flyK > 0.01 && this.layMode === 'swim') {
      const k = this.flyK, st = tNow * 5;
      // Breaststroke arms and a flutter kick.
      this.arms[1].rotation.z = lerp(this.arms[1].rotation.z, 2.2 + Math.sin(st) * 0.7, k); this.arms[1].rotation.x = lerp(this.arms[1].rotation.x, 0.5 + Math.cos(st) * 0.6, k);
      this.arms[0].rotation.z = lerp(this.arms[0].rotation.z, 2.2 + Math.sin(st) * 0.7, k); this.arms[0].rotation.x = lerp(this.arms[0].rotation.x, -0.5 - Math.cos(st) * 0.6, k);
      this.legs[0].rotation.z = lerp(this.legs[0].rotation.z, Math.sin(tNow * 12) * 0.4, k); this.legs[1].rotation.z = lerp(this.legs[1].rotation.z, -Math.sin(tNow * 12) * 0.4, k);
    } else if (this.flyK > 0.01) {
      const k = this.flyK;
      // Both fists out in front in a slight V (a raised arm spreads outward with +x on the right
      // and -x on the left), so both show past his head from behind as well as from the side.
      this.arms[1].rotation.z = lerp(this.arms[1].rotation.z, 2.75, k); this.arms[1].rotation.x = lerp(this.arms[1].rotation.x, 0.85, k);
      this.arms[0].rotation.z = lerp(this.arms[0].rotation.z, 2.75, k); this.arms[0].rotation.x = lerp(this.arms[0].rotation.x, -0.85, k);
      this.legs[0].rotation.z = lerp(this.legs[0].rotation.z, 0.05, k); this.legs[1].rotation.z = lerp(this.legs[1].rotation.z, -0.2, k);
    }
    if (s.swingTo) {
      // Web swing: right arm reaches up the web line, left arm out, knees tucked.
      const dx = s.swingTo.x - s.x, dy = s.swingTo.y - (s.y + 1.07), dz = s.swingTo.z - s.z;
      const fwd = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
      this.arms[1].rotation.z = Math.atan2(fwd, -dy);
      this.arms[1].rotation.x = -0.15;
      this.arms[0].rotation.z = 0.9; this.arms[0].rotation.x = 1.0;
      this.legs[0].rotation.z = 0.7; this.legs[1].rotation.z = 0.2;
    }
    if (s.wave) { this.arms[1].rotation.z = 2.6; this.arms[1].rotation.x = 1.1 + Math.sin(performance.now() / 160) * 0.45; }
    // Keep the held toy (and gloves, lance, wand...) pointing forward however the arm swings.
    this.grip.rotation.set(-this.arms[1].rotation.x, 0, -this.arms[1].rotation.z);
    for (const hp of this.handPieces || []) { const a = hp.parent; if (hp.userData.worn) hp.rotation.set(0, 0, 0); else hp.rotation.set(-a.rotation.x, 0, -a.rotation.z); }
    // While a power suit is on, Throw uses the suit's attack, so the toy is put away.
    if (this.held) this.held.visible = !s.powerOn && !(s.firing > 0.05 && s.firing < 0.17);

    const bob = running ? Math.abs(Math.sin(this.runPhase)) * 0.07 : 0;
    this.squash = damp(this.squash, 1, 10, dt);
    const stretch = s.onGround ? this.squash : clamp(1 + s.vy * 0.012, 0.9, 1.12);
    this.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
    this.body.position.y = bob + (this.gearLift || 0);
    // Quicksand: he sinks to his middle and his arms flap about.
    this.sinkK = damp(this.sinkK || 0, s.sinking && s.onGround ? 1 : 0, 4, dt);
    if (this.sinkK > 0.01) {
      this.body.position.y -= 0.42 * this.sinkK;
      const w = Math.sin(performance.now() / 110);
      this.arms[1].rotation.z = lerp(this.arms[1].rotation.z, 2.5 + w * 0.3, this.sinkK); this.arms[0].rotation.z = lerp(this.arms[0].rotation.z, 2.5 - w * 0.3, this.sinkK);
    }
    // Super Flight: stretched out flat like a flying superhero, one fist out front, legs trailing.
    // The body swings back around the neck, so it stays joined to the drawing, which stays put.
    // Seen from behind (shoulder / chase cameras) he leans a bit less, so his trailing legs
    // don't swing right up into the camera.
    const th = this.flyTh = this.layLean * this.flyK;
    this.body.position.x = -NECK_Y * 0.83 * Math.sin(th);
    if (this.flyK > 0.01) {
      const k = this.flyK;
      this.body.rotation.z = -th;
      this.body.position.y += NECK_Y * 0.83 * (1 - Math.cos(th));
    }

    // Head card: always faces the camera; shows the back drawing when we're facing away.
    this.root.updateMatrixWorld(true);
    camera.getWorldPosition(this.tmpV);
    const toCam = this.tmpV.sub(this.root.position);
    const facingX = Math.cos(s.yaw), facingZ = -Math.sin(s.yaw);
    const len = toCam.length() || 1; // full 3D distance: cameras high above see the face
    const facing = (facingX * toCam.x + facingZ * toCam.z) / len;
    // Cameras that look from the side or from above prefer to show the face.
    const [enter, stay] = s.preferFront ? [-0.72, -0.55] : [-0.45, -0.2];
    // Looking straight down you see the top of his head (the hair), never the face.
    const wantBack = s.fromAbove || (this.showingBack ? facing < stay : facing < enter);
    if (wantBack !== this.showingBack && this.flip >= 1) this.flip = 0;
    if (this.flip < 1) {
      this.flip = Math.min(1, this.flip + dt / 0.2);
      if (this.flip >= 0.5 && wantBack !== this.showingBack) {
        this.showingBack = wantBack;
        this.headMat.map = wantBack ? this.back : this.front;
        if (this.hood) { this.hood.front.visible = !wantBack; this.hood.back.visible = wantBack; }
        this.headMat.needsUpdate = true;
      }
    }
    const flipScale = Math.max(0.04, Math.abs(Math.cos(this.flip * Math.PI)));
    // Which way he faces across the screen; a dead band keeps him from flickering when he walks
    // straight toward or away from the camera.
    const camRight = this.tmpV2.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const across = s.planetFace ? s.planetFace.dot(camRight) : Math.cos(s.yaw) * camRight.x - Math.sin(s.yaw) * camRight.z;
    if (across > 0.3) this.lookRight = true;
    else if (across < -0.3) this.lookRight = false;
    const turnTo = this.lookRight ? -1 : 1;
    this.turnK = damp(this.turnK, turnTo, 22, dt);
    // A quick squeeze through the middle as he turns, as if the head spun round.
    const turnScale = Math.sign(this.turnK || turnTo) * Math.max(0.04, Math.abs(this.turnK));

    // World position: neck point, nudged toward the camera so nothing on the body or head
    // (earmuffs, a parrot, hat brims) ever sits in front of the drawing.
    camera.getWorldPosition(this.tmpV2);
    // The neck is the top of the body wherever the pose puts it (leaning into a dive, twisting,
    // flying flat), so the drawing always sits on the body and never floats apart from it.
    const neck = this.body.localToWorld(this.tmpV.set(0, NECK_Y, 0));
    this.neckLocal = this.root.worldToLocal(neck.clone());
    const dir = this.tmpV2.sub(neck).normalize();
    neck.addScaledVector(dir, 0.62);
    this.root.worldToLocal(neck);
    this.headPivot.position.copy(neck);
    // Billboard: parent rotation undone, then the camera's rotation, plus a small run sway.
    this.root.getWorldQuaternion(this.tmpQ).invert();
    this.headPivot.quaternion.copy(this.tmpQ).multiply(camera.quaternion);
    this.sway = running ? Math.sin(this.runPhase) * 0.06 : damp(this.sway || 0, 0, 8, dt);
    // Upside down the drawing turns over with him (mirrored too, so he still looks where he's going).
    this.head.rotation.z = this.sway + Math.PI * this.upK;
    this.head.scale.set(flipScale * turnScale * (this.upK > 0.5 ? -1 : 1), 1, 1);

    // Head gear (hats, antennae, and the full hoods and helmets): at the real head, upright, turned
    // to face the camera across the ground (from the front with the face, from behind with the
    // back of the head); squeezes during a flip too.
    const hg = this.headGear;
    hg.visible = !blink;
    if (hg.children.length) {
      hg.position.copy(this.neckLocal);
      const cam = camera.getWorldPosition(this.tmpV2);
      const camYaw = Math.atan2(-(cam.z - s.z), cam.x - s.x);
      hg.rotation.set(0, camYaw - s.yaw + (this.showingBack ? Math.PI : 0), 0);
      // Mirror the gear to match which way he faces on screen, so lop-sided pieces (the shark fin,
      // a tipped beret) always lean backward rather than toward where he's going.
      const mirror = this.showingBack ? 1 : (this.lookRight ? -1 : 1);
      hg.scale.set(1, 1, Math.max(0.04, flipScale) * mirror);
    }
    // The rock star's guitar turns a little toward the camera, so it's seen face-on (not edge-on)
    // from the side scroller as well as from the front.
    for (const gt of this.parts?.guitar || []) {
      const cam = camera.getWorldPosition(this.tmpV2);
      const rel = Math.atan2(-(cam.z - s.z), cam.x - s.x) - s.yaw;
      const a = Math.atan2(Math.sin(rel), Math.cos(rel));
      gt.rotation.y = clamp(a, -1.0, 1.0) * 0.85;
    }
    // The pirate's parrot sits on his shoulder just outside the drawing, on the screen's left,
    // looking at the player, from every camera angle (in 3D it would hide behind the drawing).
    if (this.parts?.parrot?.length) {
      const cam = camera.getWorldPosition(this.tmpV2);
      let tx = cam.x - s.x, tz = cam.z - s.z;
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      // Screen-left in the world, then into the hero's own turned frame.
      const wx = -tz * 0.64 + tx * 0.08, wz = tx * 0.64 + tz * 0.08;
      const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      for (const pa of this.parts.parrot) {
        pa.position.x = wx * c - wz * sn;
        pa.position.z = wx * sn + wz * c;
        pa.rotation.y = Math.atan2(-tz, tx) - s.yaw;
      }
    }

    // Blob shadow.
    const fy = Number.isFinite(s.floorY) ? s.floorY : s.y;
    this.blob.visible = s.visible && Number.isFinite(s.floorY) && this.upK < 0.5 && !s.planetUp;
    this.blob.position.set(s.x, fy + 0.03, s.z);
    const h = clamp((s.y - fy) / 6, 0, 1);
    this.blob.scale.setScalar(1 - h * 0.5);
    this.blob.material.opacity = 1 - h * 0.6;
  }
}

// First-person arms: the hero's own black stick arms reaching up from the bottom corners of the
// screen, with rainbow shirt cuffs and round mitten hands. The right hand holds the current toy
// and swings it forward on each throw.
function stickArm(fromV, toV, radius) {
  const dir = new THREE.Vector3().subVectors(toV, fromV);
  const len = dir.length();
  const g = new THREE.CapsuleGeometry(radius, len, 4, 10);
  const m = new THREE.Mesh(g, toon(INK));
  m.position.copy(fromV).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

export class FirstPersonHands {
  constructor() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      // Shoulder is off-screen below and to the side; the hand floats in front of the camera.
      const shoulder = new THREE.Vector3(side * 0.34, -0.62, 0.05);
      const hand = new THREE.Vector3(0, 0, 0);
      const stick = stickArm(shoulder, hand, 0.04);
      // A rainbow wristband (like the shirt) just below the mitten.
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.12, 16), toon(0xffffff, { map: rainbowShirtTexture() }));
      cuff.position.copy(shoulder).lerp(hand, 0.78);
      cuff.quaternion.copy(stick.quaternion);
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), toon(INK));
      const glove = new THREE.Group();
      const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), toon(0xe8453c));
      g1.scale.set(1, 0.95, 1.15);
      const cuffW = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.07, 14), toon(0xffffff));
      cuffW.rotation.x = Math.PI / 2 - 0.5; cuffW.position.set(side * 0.02, -0.07, 0.08);
      glove.add(g1, cuffW);
      glove.visible = false;
      mitten.scale.set(1, 0.9, 1.15);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), toon(INK));
      thumb.position.set(-side * 0.045, 0.025, -0.02);
      const grip = new THREE.Group(); // the toy goes here
      grip.position.set(-0.02, 0.07, -0.08);
      arm.add(stick, cuff, mitten, thumb, grip, glove);
      arm.position.set(side * 0.26, -0.26, -0.56);
      arm.userData = { side, base: arm.position.clone(), grip, glove, mitten, thumb };
      this.root.add(arm);
      this.arms.push(arm);
    }
    this.right = this.arms[1];
    // A stick leg with his red sneaker that kicks up from the bottom of the screen.
    this.leg = new THREE.Group();
    const knee = new THREE.Vector3(0.05, -0.75, 0.25), ankle = new THREE.Vector3(0, 0, 0);
    this.leg.add(stickArm(knee, ankle, 0.045));
    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.12, 0.34, 3, 0.05), toon(0xe8453c));
    shoe.position.set(0, 0.02, -0.1);
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.04, 0.35, 2, 0.02), toon(0xffffff));
    sole.position.set(0, -0.05, -0.1);
    const lace = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.03, 0.14, 2, 0.01), toon(0xffffff));
    lace.position.set(0, 0.09, -0.12);
    this.leg.add(shoe, sole, lace);
    this.leg.visible = false;
    this.root.add(this.leg);
    this.kickT = 0;
    this.t = 0;
    this.kick = 0;
    this.weaponId = null;
    this.held = null;
  }

  // Show the equipped toy in the right hand (Blender model, drawn without the near-camera fade).
  setWeapon(id) {
    if (id === this.weaponId) return;
    this.weaponId = id;
    const grip = this.right.userData.grip;
    if (this.held) grip.remove(this.held);
    this.held = id !== 'sneaker' && hasModel(`weapon_${id}`) ? makeMergedModel(`weapon_${id}`, { fade: false, keep: id === 'jackbox' ? ['jack'] : [] }) : null;
    const jack = this.held?.getObjectByName('jack');
    if (jack) jack.visible = false;
    if (!this.held) return;
    this.held.scale.setScalar(0.5);
    this.held.rotation.set(0, Math.PI / 2, 0); // models point +x; the camera looks down -z
    grip.add(this.held);
  }

  fire() { this.kick = 1; }
  kickLeg() { this.kickT = 1; }
  punch(side) { this.punchT = 1; this.punchSide = side; }

  // A power suit move started (see suits.js): animate the hands to match.
  move(kind, dur, extra = {}) {
    if (kind === 'jab') { this.punch(extra.side); return; }
    if (kind === 'toss' || kind === 'fling' || kind === 'cast' || kind === 'cards' || kind === 'lasso') this.kick = 1;
    this.mv = { kind, t: 0, dur };
  }

  // Suit props for the first-person hands (built once per suit): katana, arm cannon, wand,
  // lance, ladle, smash fists or boxing gloves. The toy is put away while a suit is on.
  suitProps(id) {
    this.props ||= {};
    if (id in this.props) return this.props[id];
    const list = [];
    const R = this.right.userData.grip, arms = this.arms;
    const part = (name, arm, scale) => {
      if (!hasModel(`power_${id}`)) return;
      const m = makeMergedModel(`power_${id}`, { keep: [name], fade: false });
      const piece = m?.getObjectByName(name);
      if (!piece) return;
      piece.position.set(0, 0, 0);
      piece.rotation.set(0, Math.PI / 2, 0); // models point +x; the camera looks down -z
      piece.scale.setScalar(scale);
      const holder = new THREE.Group();
      holder.add(piece);
      (arm === 'grip' ? R : arms[arm]).add(holder);
      list.push(holder);
    };
    if (id === 'ninja') {
      // The fist wraps the middle of the grip (guard on the knuckles, the cap poking out below);
      // the blade points up and away, its curved cutting edge facing forward.
      const k = makeKatana();
      k.scale.setScalar(0.46);
      k.position.y = 0.09 * 0.46;
      k.rotation.y = 0.35;
      const holder = new THREE.Group();
      holder.position.set(-0.005, 0.0, -0.01);
      holder.rotation.set(-0.6, 0, 0.42);
      holder.add(k);
      this.right.add(holder);
      list.push(holder);
    } else if (id === 'mech') {
      const c = makeArmCannon();
      c.scale.setScalar(0.5);
      c.rotation.x = Math.PI / 2; // muzzle forward
      c.position.set(0, -0.02, 0.2);
      this.right.add(c);
      list.push(c);
    } else if (id === 'wizard') part('wand', 'grip', 0.55);
    else if (id === 'knight') part('lance', 'grip', 0.5);
    else if (id === 'chef') part('ladle', 'grip', 0.55);
    else if (id === 'artist') part('brush', 'grip', 0.5);
    else if (id === 'cowboy') part('lasso', 'grip', 0.5);
    else if (id === 'magician') part('wand', 'grip', 0.55);
    else if (id === 'smash') { part('fistL', 0, 0.5); part('fistR', 1, 0.5); }
    for (const o of list) o.visible = false;
    this.props[id] = list;
    return list;
  }

  // Power-suit look for the first-person hands (id = the active suit, or null).
  setSuit(id) {
    if (id === this.suitId) return;
    for (const o of this.props?.[this.suitId] || []) o.visible = false;
    this.suitId = id;
    for (const o of id ? this.suitProps(id) : []) o.visible = true;
    const boxing = id === 'boxer', bare = boxing || id === 'smash' || id === 'mech';
    for (const [i, arm] of this.arms.entries()) {
      const u = arm.userData;
      u.glove.visible = boxing;
      u.mitten.visible = u.thumb.visible = !(bare && (i === 1 || id !== 'mech'));
    }
    if (this.held) this.held.visible = !id;
    this.suitOn = !!id;
  }

  update(dt, speed) {
    // Kicking leg: rises from below the screen, snaps forward, drops away.
    if (this.kickT > 0) {
      this.kickT = Math.max(0, this.kickT - dt / 0.32);
      const k = Math.sin((1 - this.kickT) * Math.PI);
      this.leg.visible = this.kickT > 0;
      this.leg.position.set(0.08, -0.95 + k * 0.62, -0.35 - k * 0.45);
      this.leg.rotation.set(-k * 0.5, 0, 0);
    }
    this.t += dt * (2 + speed * 1.6);
    this.kick = damp(this.kick, 0, 7, dt);
    const walk = Math.min(1, speed / 3);
    for (const arm of this.arms) {
      const { side, base } = arm.userData;
      const bob = Math.sin(this.t + (side > 0 ? 0 : Math.PI)) * 0.02 * walk;
      arm.position.set(base.x, base.y + bob + Math.abs(Math.sin(this.t)) * 0.008 * walk, base.z);
      arm.rotation.set(0, 0, 0);
    }
    // Punches (boxing gloves): one hand jabs straight ahead.
    if (this.punchT > 0) {
      this.punchT = Math.max(0, this.punchT - dt / 0.18);
      const k = Math.sin((1 - this.punchT) * Math.PI);
      const a = this.arms[this.punchSide ? 1 : 0];
      a.position.z -= k * 0.28; a.position.y += k * 0.1; a.position.x -= a.userData.side * k * 0.12;
    }
    if (this.mv) this.animateMove(dt);
    // Super Flight: both fists out in front.
    this.flyHandsK = damp(this.flyHandsK || 0, this.flying ? 1 : 0, 10, dt);
    if (this.flyHandsK > 0.01) {
      const k = this.flyHandsK;
      for (const a of this.arms) { const sd = a.userData.side; a.position.x -= sd * 0.1 * k; a.position.y += 0.14 * k; a.position.z -= 0.14 * k; }
    }
    // Web swing: the right hand reaches up and forward, holding the web.
    this.swingK = damp(this.swingK || 0, this.swinging ? 1 : 0, 14, dt);
    if (this.swingK > 0.01) { const r = this.right, k = this.swingK; r.position.y += 0.3 * k; r.position.z -= 0.12 * k; r.position.x -= 0.06 * k; r.rotation.x += 0.5 * k; }
    // Throw: the right arm swings up and forward, the toy leaves the hand, then a new one appears.
    const k = this.kick;
    const r = this.right;
    r.position.y += Math.sin(k * Math.PI) * 0.06;
    r.position.z -= k * 0.16;
    r.position.x -= k * 0.06;
    r.rotation.x += -Math.sin(k * Math.PI) * 0.5;
    if (this.held) this.held.visible = !this.suitOn && (k < 0.35 || k > 0.95);
  }

  animateMove(dt) {
    const m = this.mv;
    m.t += dt;
    const p = clamp(m.t / m.dur, 0, 1), env = Math.sin(p * Math.PI);
    const [L, R] = this.arms;
    switch (m.kind) {
      case 'paint': case 'slash': case 'slash2': { // katana / brush cuts across the view
        const q = snap(p, 0.45), dir = m.kind === 'slash' || (m.kind === 'paint' && !this.paintFlip) ? 1 : -1;
        if (m.kind === 'paint' && p >= 1) this.paintFlip = !this.paintFlip;
        R.position.x += lerp(0.12 * dir, -0.45 * dir, q) * env + (1 - env) * 0;
        R.position.y += lerp(0.25 * dir, -0.2 * dir, q) * env;
        R.position.z -= 0.12 * env;
        R.rotation.z = lerp(0.9 * dir, -1.1 * dir, q) * env;
        break;
      }
      case 'spin': {
        const q = snap(p, 0.5);
        R.position.x += lerp(0.25, -0.7, q) * env;
        R.position.z -= 0.15 * env;
        R.rotation.z = -1.35 * env;
        break;
      }
      case 'cannon': case 'broadside': {
        const kick = p < 0.3 ? 1 - p / 0.3 : 0;
        R.position.z += kick * 0.1; R.position.y += kick * 0.04; R.position.x -= 0.06 * env;
        R.rotation.x = kick * 0.35;
        break;
      }
      case 'breathe': case 'beams':
        L.position.y -= 0.14 * env; R.position.y -= 0.14 * env; break;
      case 'pound': {
        const up = p < 0.35 ? snap(p, 0.35) : 1 - snap(p - 0.35, 0.2);
        const down = p < 0.35 ? 0 : snap(p - 0.35, 0.2) * (1 - Math.max(0, p - 0.7) / 0.3);
        for (const a of this.arms) { a.position.y += up * 0.28 - down * 0.35; a.position.z -= down * 0.15; a.rotation.x = up * 0.6 - down * 0.5; }
        break;
      }
      case 'disco':
        L.position.x -= 0.05 * env; L.position.y += 0.2 * env; L.position.z -= 0.1 * env;
        R.position.y += Math.sin(p * Math.PI * 6) * 0.03;
        break;
      case 'flap':
        for (const a of this.arms) { const s = a.userData.side; a.position.x += s * (0.12 + Math.sin(m.t * 32) * 0.08) * env; a.position.y += Math.sin(m.t * 32) * 0.06 * env; }
        break;
      case 'strum': // both hands bob to the beat
        for (const a of this.arms) { a.position.y += Math.sin(m.t * 30 + a.userData.side) * 0.03; a.position.x -= a.userData.side * 0.05; }
        break;
      case 'lassoSlam': { // both hands haul up, then down
        const up = p < 0.55 ? snap(p, 0.55) : 1 - snap(p - 0.55, 0.25);
        for (const arm of this.arms) { arm.position.y += up * 0.3 - (1 - up) * 0.05 * env; arm.position.z -= 0.1 * env; arm.rotation.x = up * 0.5; }
        break;
      }
      case 'twirl':
        R.position.y += 0.3; R.position.x += Math.cos(m.t * 18) * 0.08; R.position.z += Math.sin(m.t * 18) * 0.06;
        break;
      case 'lance':
        R.position.z -= 0.28 * env; R.position.x -= 0.1 * env; R.position.y += 0.04 * env; break;
      case 'sting':
        L.position.y -= 0.3 * env; R.position.y -= 0.3 * env; break;
      case 'wings': {
        const q = snap(p, 0.45);
        for (const a of this.arms) { const s = a.userData.side; a.position.x += s * lerp(0.35, -0.08, q) * env; a.position.z -= 0.12 * q * env; }
        break;
      }
      case 'super':
        for (const a of this.arms) { const sd = a.userData.side; a.position.y += 0.35 * env; a.position.x += sd * 0.15 * env; a.rotation.z = -sd * 0.4 * env; }
        break;
      case 'uppercut': {
        const q = snap(p, 0.4);
        R.position.y += lerp(-0.35, 0.3, q) * env; R.position.z -= 0.15 * env; R.position.x -= 0.1 * env;
        R.rotation.x = -0.5 * env;
        break;
      }
      default: break;
    }
    if (p >= 1) this.mv = null;
  }
}
