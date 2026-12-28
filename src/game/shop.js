// The star shop: stars collected in any world go in the jar, and buy trails and helpers for keeps.
export const SHOP = [
  { id: 'rainbow', kind: 'trail', name: 'Rainbow Ribbon', icon: '🌈', cost: 60, tip: 'A rainbow streams out behind you' },
  { id: 'bubbles', kind: 'trail', name: 'Bubble Trail', icon: '🫧', cost: 40, tip: 'Bubbles float up as you run' },
  { id: 'hearts', kind: 'trail', name: 'Heart Trail', icon: '💖', cost: 50, tip: 'Spread the love' },
  { id: 'notes', kind: 'trail', name: 'Music Trail', icon: '🎵', cost: 50, tip: 'Every step has a tune' },
  { id: 'snow', kind: 'trail', name: 'Snowflake Trail', icon: '❄️', cost: 50, tip: 'Leave it all frosty' },
  { id: 'fire', kind: 'trail', name: 'Comet Trail', icon: '☄️', cost: 90, tip: 'Hot on your heels' },
  { id: 'magnet', kind: 'perk', name: 'Star Magnet', icon: '🧲', cost: 120, tip: 'Stars fly to you from further away' },
  { id: 'clock', kind: 'perk', name: 'Combo Clock', icon: '⏰', cost: 150, tip: 'Combos last much longer' },
  { id: 'heart', kind: 'perk', name: 'Extra Heart', icon: '❤️', cost: 200, tip: 'Start every world with one more heart' },
  { id: 'lucky', kind: 'perk', name: 'Lucky Scribbles', icon: '🍀', cost: 250, tip: 'Beaten scribbles drop twice the stars' },
  { id: 'heart2', kind: 'perk', name: 'Another Heart', icon: '💗', cost: 500, tip: 'And one more again!', needs: 'heart' },
];
export const shopItem = (id) => SHOP.find((s) => s.id === id);
// What a tap on an item does, given what's saved: 'buy', 'wear', 'takeoff', 'have', 'poor' or 'locked'.
export function shopAction(item, save) {
  if (save.owned.includes(item.id)) return item.kind === 'perk' ? 'have' : save.trail === item.id ? 'takeoff' : 'wear';
  if (item.needs && !save.owned.includes(item.needs)) return 'locked';
  return save.jar >= item.cost ? 'buy' : 'poor';
}
export const perksFor = (owned) => ({ magnet: owned.includes('magnet'), clock: owned.includes('clock'), lucky: owned.includes('lucky'), hearts: ['heart', 'heart2'].filter((h) => owned.includes(h)).length });
