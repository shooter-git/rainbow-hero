// The world map screen: every world drawn on seven little lands, with roads between them, and a card
// for the place you tap. (Which worlds are open is in src/game/worldmap.js.)
import { LANDS, ROADS, isOpen, roadsTo, landOf, finishedCount } from './game/worldmap.js';
import { MEDALS, medalSvg, medalOf, targets, clock } from './game/medals.js';
import { fileUrl } from './files.js';

const spot = (id) => landOf(id).worlds[id];
const list = (names) => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`);

export function createMap({ el, card, levels, onPlay, onTap }) {
  const byId = new Map(levels.map((l) => [l.id, l]));
  let save = null, picked = null;

  // A road from one place to the next, a little bent, as if drawn by hand. Roads to and from other
  // lands run off the edge of this one.
  function roadsOf(land) {
    const out = [];
    for (const [a, b] of ROADS) {
      const here = a in land.worlds, there = b in land.worlds;
      if (!here && !there) continue;
      const open = !!save.best[a] || isOpen(byId.get(b), save);
      for (const [p, q] of here && there ? [[spot(a), spot(b)]] : here ? [[spot(a), [103, 53]]] : [[[-3, 53], spot(b)]]) {
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, bend = p[1] === q[1] ? 5 : 0;
        const d = `M${p[0]} ${p[1]}Q${mx} ${my - bend} ${q[0]} ${q[1]}`;
        out.push(`<path class="road-ink" d="${d}"/><path class="road${open ? ' open' : ''}" d="${d}"/>`);
      }
    }
    return `<svg class="roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${out.join('')}</svg>`;
  }

  function place(lv, next) {
    const open = isOpen(lv, save), best = save.best[lv.id], b = document.createElement('button');
    const [x, y] = spot(lv.id);
    b.type = 'button';
    b.dataset.world = lv.id;
    b.className = `place${open ? '' : ' locked'}${best ? ' done' : ''}${lv.boss ? ' boss' : ''}${next === lv ? ' next' : ''}`;
    b.style.left = `${x}%`; b.style.top = `${y}%`;
    b.innerHTML = `<span class="spot"><span class="icon"></span>${best ? medalSvg(medalOf(best)) : ''}</span><b></b>`;
    icon(b.querySelector('.icon'), lv, open);
    b.querySelector('b').textContent = lv.name;
    if (next === lv) { const me = new Image(); me.src = fileUrl('assets/hero-head.png'); me.alt = ''; me.className = 'me'; me.draggable = false; b.querySelector('.spot').append(me); }
    b.setAttribute('aria-label', `${lv.name}${lv.boss ? ', boss' : ''}: ${best ? `${MEDALS[medalOf(best)].name} medal` : open ? 'open' : 'not open yet'}`);
    b.addEventListener('click', () => { onTap(); pick(lv.id); });
    b.addEventListener('focus', () => { if (picked !== lv.id) pick(lv.id); });
    return b;
  }
  function icon(box, lv, open = true) {
    if (open && lv.art) { const img = new Image(); img.src = fileUrl(lv.art); img.alt = ''; img.draggable = false; box.replaceChildren(img); } else box.textContent = open ? lv.icon || '🌈' : '🔒';
  }

  function pick(id) {
    picked = id;
    const lv = byId.get(id), open = isOpen(lv, save), best = save.best[id], t = targets(id);
    el.querySelectorAll('.place').forEach((p) => p.classList.toggle('picked', p.dataset.world === id));
    card.innerHTML = '<span class="icon"></span><div class="about"><h3></h3><p></p></div><div class="mine"></div><div class="goals"></div><button class="big-btn" type="button">Play</button>';
    icon(card.querySelector('.icon'), lv, open);
    card.querySelector('h3').textContent = lv.name;
    card.querySelector('p').textContent = open ? lv.intro : `Finish ${list(roadsTo(id).map((w) => byId.get(w).name))} to open this one.`;
    card.querySelector('.mine').innerHTML = best
      ? `<span class="crayon-stars" role="img" aria-label="${best.stars} of 3 crayon stars">${'★'.repeat(best.stars)}<i>${'★'.repeat(3 - best.stars)}</i></span>${best.time ? `<span>⏱ ${clock(best.time)}</span>` : ''}${best.score ? `<span>${best.score.toLocaleString('en-US')} points</span>` : ''}${best.noHit ? '<span class="no-bumps">No bumps!</span>' : ''}` : '';
    // The times to beat, with the ones already won lit up.
    card.querySelector('.goals').innerHTML = open ? MEDALS.map((m, i) => `<span class="goal${medalOf(best) >= i ? ' won' : ''}">${medalSvg(i)}<small>${i ? clock(t[m.id]) : 'Finish'}</small></span>`).join('') : '';
    const play = card.querySelector('.big-btn');
    play.textContent = best ? 'Play again' : 'Play';
    play.hidden = !open;
    play.addEventListener('click', () => onPlay(lv));
    card.classList.toggle('locked', !open);
  }

  return {
    /** Draw the map for this save. `next` gets his head on it; `at` is the place to start from. */
    render(now, next, at = next) {
      save = now;
      el.replaceChildren(...LANDS.map((land) => {
        const s = document.createElement('section'), ids = Object.keys(land.worlds);
        s.className = 'land';
        s.dataset.land = land.id;
        s.style.setProperty('--a', land.tint[0]); s.style.setProperty('--b', land.tint[1]);
        s.innerHTML = `<h3></h3>${roadsOf(land)}`;
        s.querySelector('h3').textContent = land.name;
        s.append(...ids.map((id) => place(byId.get(id), next)));
        return s;
      }));
      pick((at || levels[0]).id);
    },
    /** Bring the picked place into view (once the screen is showing). */
    reveal(focus) {
      const p = el.querySelector('.place.picked');
      p?.closest('.land').scrollIntoView({ block: 'center', inline: 'center' });
      if (focus) p?.focus({ preventScroll: true });
    },
    /** Arrow keys and gamepad: the nearest place in that direction. */
    go(dx, dy) {
      const all = [...el.querySelectorAll('.place')], me = all.find((p) => p.dataset.world === picked), mid = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
      const [x, y] = mid(me), near = (p) => p.parentElement === me.parentElement && ROADS.some(([a, b]) => (a === picked && b === p.dataset.world) || (b === picked && a === p.dataset.world));
      let best = null, score = Infinity;
      for (const p of all) {
        if (p === me) continue;
        const [px, py] = mid(p), along = (px - x) * dx + (py - y) * dy, off = Math.abs((px - x) * dy) + Math.abs((py - y) * dx);
        if (along < 12) continue;
        // (Along a road first, if one goes roughly that way.)
        const far = (along + off * 2.2) * (near(p) && along > off * 0.6 && along < 400 ? 0.2 : 1);
        if (far < score) { score = far; best = p; }
      }
      if (!best) return false;
      best.focus({ preventScroll: true });
      best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return true;
    },
    get picked() { return byId.get(picked); },
    summary(now) {
      const n = finishedCount(now, levels), won = MEDALS.map((_, i) => levels.filter((l) => medalOf(now.best[l.id]) === i).length);
      return { finished: n, total: levels.length, won };
    },
  };
}
