# Rainbow Hero Adventure

**▶ Play it now: https://shooter-git.github.io/rainbow-hero/**

A 3D platformer built around a child's drawing, for phones, tablets and computers. It's free, there's nothing to download, and there are no ads, accounts or tracking: progress is saved only in your own browser.

![Rainbow Hero running down the Parade of Pages](assets/screens/wide.jpg)

**The hero's head is the original hand-drawn picture (`assets/hero-head.png`) and is never altered.** In 3D it's a card that always faces the camera; when the hero runs away from the camera it flips to `assets/hero-head-back.png`, a separate back-of-head drawing in the same marker style (made by `tools/make_head_back.py`, which checks the front drawing is untouched).

## Full screen, like an app

- **Android:** tapping a world goes full screen. Or tap **Install app** on the title screen to get its own icon.
- **iPhone and iPad:** open the link in Safari, tap **Share → Add to Home Screen**, then open it from the new icon. (**Install app** on the title screen shows these steps.)
- **Computer:** press **F**, or use the **Full screen** button. Chrome and Edge can also install it.

Once it has loaded, the game works without internet. Each music track is kept the first time it plays.

## The 3D game (`index.html`)

One 3D world, seen through cameras that change as you play. Rainbow gates announce each change, the camera swoops to the new view, and the controls follow it: pushing the stick toward a direction on screen always moves the hero that way. If you're holding a direction when the view changes, it keeps meaning the same thing until you let go.

| View | Controls |
| --- | --- |
| Side Scroller | ◀ ▶ run, jump |
| Chase Run | runs forward by itself; ◀ ▶ steer, ▲ faster |
| Over the Shoulder | move where the stick points; drag right side / right stick to swing the camera |
| First Person | ▲ walk, ◀ ▶ turn; shots aim themselves; the hero's blue glasses frame the screen |
| Top Down / Diorama | move where the stick points on screen |
| Sky Ride | flies forward by itself; stick flies around the screen |

**Worlds:** 32 in all, each switching between camera views: the 19 worlds from the classic 2D game, Camera Carnival (a tour of every view), ten stops Around the World (a pinball palace, a coral reef, Venice, Egypt, a farm, the Alps, Antarctica, a giant's kitchen, an upside-down sky kingdom and Saturn's rings) and a Christmas road trip. They begin in different ways, too: a run down the canyon, a flight through rings to the moon, a hedge maze seen through your own eyes.

**World map:** seven little lands joined by roads. Finishing a world opens every world its road leads to, and most lands have two roads through them, so there's nearly always a choice. Tap a place to see its best score and time and the medals to win. "Play" on the title screen carries on from where you were, and Settings has "Open all worlds".

**Medals and best times:** getting home wins bronze, however long it takes; silver, gold and rainbow are for getting there quicker. On a world you've finished before, a clock shows the best medal you can still win. Each new medal pays stars into the jar, once.

**New boss:** Candy Cane Lane, open from the start, ends at a cosy gingerbread house that turns out to have teeth. The Gingerbread Grump is another drawing come to life: a cut-paper house with candy cane arms and a crown of gumdrops lit like Christmas lights. He flings the gumdrops with his canes (the ones that miss stick around as bouncy pads). Shoot the lights off his roof or dodge until he runs out, then bonk him while he's dizzy.

![The Gingerbread Grump flinging gumdrops](assets/screens/boss.jpg)

**Points and combos:** everything good scores, and doing the next good thing before the combo clock runs out makes it all worth more, up to x8. Bouncing from one scribble to the next without landing is worth the most. Getting bumped only halves a combo. The finish screen adds up time, hearts, crayons and a no-bumps bonus, and each world remembers its best score and time. Hits freeze the picture for a blink and buzz the phone or gamepad (there's a switch in Settings).

**Star shop:** stars collected in any world go in a jar, and buy trails (a rainbow ribbon, bubbles, hearts, music, snowflakes, a comet) and helpers (star magnet, longer combos, extra hearts, twice the stars). It's all play: there's nothing to pay for.

**Bosses:** each has three rounds of rising trouble, and every attack shows where it's coming first, with a ring or a stripe on the floor. While they're up, throws only chip at them; their big moves leave them dizzy, squashed down low enough to jump on. A bonk on the head does the most and gives back a heart.

**Toys, gear and powers** (all from the classic game, unlocking as you finish more worlds, whichever ones they are):
- 29 throwables, each with its own behavior (boomerangs, homing rockets, beams, chain lightning, duck swarms, meteors, stun clouds, paint puddles...). Aim is automatic. Tap the toy chip in the HUD (or Q / bumpers) to switch.
- 21 gear pieces on the **Gear** button (fuel ring): hold for the jet pack, balloons, wings, copter...; tap for the trampoline, pogo, springs, bunny hops, dash, web swing. Fuel refills on the ground.
- 16 power suits on the **Power** button (timer ring). While a suit is on, Throw uses its special attack. Ninja, Mech, Chicken Pal and Knight cover the head only while their power is active; every other costume keeps the face showing.
- Choose gear and power on the title screen ("Gear & powers"); the waving hero tries them on. **Cheat mode** in Settings opens everything and gives 5 hearts (cheat runs don't save progress).

**World features:** springs, moving platforms and lifts, updrafts, antigravity, speed boosts, sticky and slippery ground, lava/ink/spikes, ticking light gates, swinging bells, rolling tumbleweeds/gumballs/spools, targets that open gates (bullseyes, lanterns, jungle bells, postal seals), rain, snow, embers and bubbles. Bosses: the Scribble King (inkblots, triple jumps and a whirl), the Eraser Moon (falls, dives and rolls), the Wing Wyrm (firebombs and a swoop with his whole long body), the Prism Keeper (fans of crystal and sweeping rainbow beams) and the Scarecrow King (bowling pumpkins, and he pops up out of the ground).

**Controls:** touch joystick appears under your thumb (arrows show what the current view does), plus Jump, Throw, Gear and Power buttons. Keyboard: arrows/WASD, Space jump, X throw, J/Shift gear, E power, Q next toy, Esc pause. Gamepad: stick/D-pad, A jump, X throw, B gear, Y power, bumpers next toy, Start pause; menus work with D-pad + A/B.

### Code map

- `src/core/` — pure logic, tested in Node: camera views and stick mapping (`views.js`), box physics (`physics.js`).
- `src/engine/` — three.js renderer and toon materials, camera rig, input, audio, Blender model loading.
- `src/game/` — the game loop, hero and outfits, level builder, enemies (`enemies-data.js`), mechanics (springs, rollers, targets/gates, bosses), world features (`world.js`), and the toys/gear/powers (`catalog.js`, `weapons.js`, `gear.js`, `powers.js`).
- `src/levels/` — level data built from the helpers in `kit.js`; `openings.js` holds the beginnings that were added in front of the worlds.
- `src/map.js` — the world map screen. Its lands and roads are in `src/game/worldmap.js`, and the medals and their times in `src/game/medals.js`.
- `vendor/three.min.js` — three.js bundled for offline use (`bash tools/build_vendor.sh`).

### Art and audio pipeline

```bash
# 3D models -> assets/models/*.glb
python3 -m pip install --target tools/.pydeps --python-version 3.11 --only-binary=:all: --platform manylinux2014_x86_64 "numpy<2.3"
blender -b --python tools/blender_models.py         # first creatures, scenery, the house, the Prism Keeper
blender -b --python tools/blender_world_models.py   # classic enemies, the other bosses, scenery for every world
blender -b --python tools/blender_gear_models.py    # throwables, gear and power costumes
# preview them in the game's style: http://localhost:8080/tools/models.html

# back-of-head drawing
python3 tools/make_head_back.py

```

Music and sound effects are listed in `assets/audio/audio-sources.json` (all CC0, with sources). The game reads that file to find them, uses `.ogg` or `.mp3` depending on the browser, and falls back to synthesized sounds for anything missing.

### Tests

```bash
node --test tests/*.mjs
```

## Classic 2D game (`classic.html`)

The original 2D game is still included and playable offline from the title screen ("Classic 2D worlds").

## Run it yourself

There's nothing to install or build. Serve this folder with the included server, which lets iPhones stream the music:

```bash
python3 tools/serve.py 8080
```

Then open `http://localhost:8080`, or `http://<this computer's IP>:8080` on a phone on the same Wi-Fi. (Installing and offline play need `https` or `localhost`.)

## Publishing a change

GitHub Pages serves the `main` branch as it is. Browsers only fetch a new version when `sw.js` changes, so refresh it after changing any game file:

```bash
python3 tools/update_sw.py
node --test tests/*.mjs
```

Players get the new version the next time they're on the title screen.

## Credits

- Music and sound effects: CC0, from OpenGameArt and Kenney, plus sounds made for the game. Every file and its source is in `assets/audio/audio-sources.json`.
- [three.js](https://threejs.org) (MIT, `vendor/THREE-LICENSE.txt`).
- [Fredoka](https://fonts.google.com/specimen/Fredoka) font (SIL Open Font License 1.1).
