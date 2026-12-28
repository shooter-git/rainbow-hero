// Best times and medals: a reason to run a world again. Getting home at all wins bronze (however
// long it takes), and silver, gold and rainbow are for getting there quicker.

export const MEDALS = [
  { id: 'bronze', name: 'Bronze', pays: 10 },
  { id: 'silver', name: 'Silver', pays: 20 },
  { id: 'gold', name: 'Gold', pays: 40 },
  { id: 'rainbow', name: 'Rainbow', pays: 80 },
];

// A good run through each world without hanging about, in seconds. Measured by a test player that
// follows the trail of stars, with a minute for a boss. (Storm, candy, venice, sky and saturn, with
// their boats, planets and upside-down clouds, were too clever for it: those are from their length.)
export const PAR = {
  backyard: 40, canyon: 60, moon: 64, storm: 66, city: 60, castle: 140, lagoon: 78, volcano: 58, candy: 80, attic: 70, jungle: 105, cosmic: 125,
  shoebox: 90, glasshouse: 66, popsicle: 78, parade: 126, clockwork: 75, crystal: 70, observatory: 114, carnival: 80,
  pinball: 62, reef: 55, venice: 65, egypt: 52, farm: 130, alps: 45, polar: 65, kitchen: 56, sky: 65, saturn: 75, bucees: 72, gingerbread: 90,
};
const five = (n) => Math.round(n / 5) * 5;

/** Seconds to beat for each medal (bronze has no clock). */
export function targets(id) {
  const par = PAR[id] || 80;
  return { bronze: Infinity, silver: five(par * 2.2), gold: five(par * 1.5), rainbow: five(par * 1.1) };
}
/** The best medal a time wins, as a place in MEDALS. */
export function medalFor(id, seconds) {
  const t = targets(id);
  let n = 0;
  for (let i = 1; i < MEDALS.length; i++) if (seconds <= t[MEDALS[i].id]) n = i;
  return n;
}
/** The medal on someone's save: -1 for a world not finished. (Old saves have no time: bronze.) */
export const medalOf = (best) => (best ? best.medal ?? 0 : -1);
/** Stars for the jar: every medal pays once. */
export const medalPay = (from, to) => MEDALS.slice(from + 1, to + 1).reduce((n, m) => n + m.pays, 0);

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What's worth saying about a time: how close the next medal is, or that there's none left. */
export function nudge(id, seconds) {
  const next = MEDALS[medalFor(id, seconds) + 1];
  if (!next) return 'The fastest medal there is!';
  const off = seconds - targets(id)[next.id];
  return `${off} second${off === 1 ? '' : 's'} faster wins ${next.name.toLowerCase()}!`;
}

/** The save's record for a world after a run: never worse than before. */
export function record(prev, run) {
  const time = prev?.time ? Math.min(prev.time, run.seconds) : run.seconds;
  return {
    stars: Math.max(run.stars, prev?.stars || 0),
    sparkles: Math.max(run.sparkles, prev?.sparkles || 0),
    score: Math.max(run.total, prev?.score || 0),
    time,
    medal: Math.max(run.medal, medalOf(prev)),
    ...(run.noHit || prev?.noHit ? { noHit: true } : {}),
  };
}

// The medals themselves, drawn like everything else: thick ink and flat crayon colours.
const FACE = { bronze: ['#d98a4b', '#f6c08d'], silver: ['#b9c4d2', '#eef3f8'], gold: ['#f2b51d', '#ffe37a'] };
export function medalSvg(i) {
  const m = MEDALS[i];
  if (!m) return '';
  const face = m.id === 'rainbow'
    ? ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'].map((c, k) => `<circle cx="24" cy="36" r="${17 - k * 2.2}" fill="${c}"/>`).join('')
    : `<circle cx="24" cy="36" r="17" fill="${FACE[m.id][0]}"/><circle cx="24" cy="36" r="12.5" fill="${FACE[m.id][1]}"/>`;
  return `<svg class="medal ${m.id}" viewBox="0 0 48 58" role="img" aria-label="${m.name} medal"><path d="M11 3h11l4 18-9 4z" fill="#e8453c" stroke="#2a2f36" stroke-width="3" stroke-linejoin="round"/><path d="M37 3H26l-4 18 9 4z" fill="#2f7fe0" stroke="#2a2f36" stroke-width="3" stroke-linejoin="round"/>${face}<circle cx="24" cy="36" r="17.5" fill="none" stroke="#2a2f36" stroke-width="3"/><path d="M24 26.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5-5.9-3.2-5.9 3.2 1.3-6.5-4.9-4.5 6.6-.8z" fill="#fff" stroke="#2a2f36" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
