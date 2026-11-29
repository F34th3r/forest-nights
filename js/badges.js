// Badges: lifetime achievements saved in the profile. Each one pays out gems (the lobby currency for classes).
import { G, Me, bus, toast, saveProfile } from './state.js';
import { ENEMIES, ITEMS, RECIPES } from './config.js';

export const BADGES = [
  { id: 'night1', name: 'First Night', desc: 'Survive your first night.', gems: 2 },
  { id: 'day10', name: 'Getting Used To It', desc: 'Reach day 10.', gems: 3 },
  { id: 'day25', name: 'Forest Regular', desc: 'Reach day 25.', gems: 5 },
  { id: 'day50', name: 'Halfway There', desc: 'Reach day 50.', gems: 8 },
  { id: 'day99', name: '99 Nights', desc: 'Reach day 99.', gems: 20 },
  { id: 'kid', name: 'Rescuer', desc: 'Bring a lost kid back to camp.', gems: 3 },
  { id: 'kids4', name: 'All Home', desc: 'Rescue all four kids.', gems: 10 },
  { id: 'fire6', name: 'Bonfire', desc: 'Raise the campfire to level 6.', gems: 6 },
  { id: 'chop100', name: 'Lumberjack', desc: 'Chop down 100 trees.', gems: 4, n: 100, stat: 'chop' },
  { id: 'kill50', name: 'Hunter', desc: 'Defeat 50 creatures.', gems: 4, n: 50, stat: 'kills' },
  { id: 'fish10', name: 'Angler', desc: 'Catch 10 fish.', gems: 3, n: 10, stat: 'fish' },
  { id: 'golden', name: 'Lucky Catch', desc: 'Catch a Golden Fish.', gems: 4 },
  { id: 'frost_golem', name: 'Ice Breaker', desc: 'Defeat the Frost Golem.', gems: 5 },
  { id: 'serpent', name: 'Snake Charmer', desc: 'Defeat the Jungle Serpent.', gems: 5 },
  { id: 'queen', name: 'Exterminator', desc: 'Defeat the Crawler Queen.', gems: 5 },
  { id: 'owl', name: 'Night Hunter', desc: 'Defeat the Night Owl.', gems: 6 },
  { id: 'anvil', name: 'Blacksmith', desc: 'Complete the Anvil.', gems: 4 },
  { id: 'forge', name: 'Forged in Fire', desc: 'Forge something at the Anvil.', gems: 2 },
  { id: 'offer', name: 'Offering', desc: 'Give an offering to the fire.', gems: 2 },
  { id: 'pet', name: 'Best Friend', desc: 'Tame an animal.', gems: 3 },
  { id: 'build20', name: 'Home Builder', desc: 'Place 20 building pieces or furniture.', gems: 4, n: 20, stat: 'built' },
  { id: 'explorer', name: 'Explorer', desc: 'Visit the Snowfields, Jungle, Corruption, Fairy Grove and Caverns.', gems: 6 },
  { id: 'blood', name: 'Red Night', desc: 'Survive a Blood Moon.', gems: 4 },
  { id: 'fort', name: 'Stormed the Fort', desc: 'Clear the Cultist Stronghold.', gems: 5 },
  { id: 'rich', name: 'Moss Rich', desc: 'Carry 300 Mossy Coins.', gems: 3 },
  { id: 'trader', name: 'Seasoned Trader', desc: 'Finish every trade with the Pelt Trader.', gems: 5 },
];
const B = () => (Me.badges = Me.badges || {});
const S = () => (Me.life = Me.life || {});
export function award(id) {
  const b = BADGES.find((x) => x.id === id); if (!b || B()[id]) return;
  B()[id] = Date.now(); Me.diamonds += b.gems; saveProfile({ badges: Me.badges, life: Me.life });
  toast(`Badge unlocked: ${b.name} (+${b.gems} gems)`, 'gold'); bus.emit('sfx', 'levelup'); bus.emit('badge', b);
}
export function bump(stat, n = 1) {
  S()[stat] = (S()[stat] || 0) + n;
  for (const b of BADGES) if (b.stat === stat && S()[stat] >= b.n) award(b.id);
  if (Math.random() < 0.2) saveProfile({ life: Me.life });
}
export const badgeProgress = (b) => (b.stat ? Math.min(b.n, S()[b.stat] || 0) + ' / ' + b.n : '');
export function initBadges() {
  bus.on('day', (d) => { if (d.first) return; if (G.nights >= 1) award('night1'); for (const [k, v] of [['day10', 10], ['day25', 25], ['day50', 50], ['day99', 99]]) if (d.to >= v) award(k); if (G.lastNightBlood) award('blood'); G.lastNightBlood = false; });
  bus.on('night', () => { setTimeout(() => { G.lastNightBlood = G.evt === 'blood'; }, 500); });
  bus.on('weather', () => { if (G.night && G.evt === 'blood') G.lastNightBlood = true; });
  bus.on('kidSaved', () => { award('kid'); if (Object.values(G.kids).every((v) => v === 2)) award('kids4'); });
  bus.on('levelUp', (lv) => { if (lv >= 6) award('fire6'); });
  bus.on('caught', (t) => { bump('fish'); if (t === 'golden_fish') award('golden'); });
  bus.on('entKilled', (e, byMe) => { if (ENEMIES[e.t]?.boss) award(e.t); if (byMe && !ENEMIES[e.t]?.boss) bump('kills'); });
  bus.on('chopped', () => bump('chop'));
  bus.on('anvilDone', () => award('anvil'));
  bus.on('forged', () => award('forge'));
  bus.on('offered', () => award('offer'));
  bus.on('tamed', (pid) => { if (pid === G.myId) award('pet'); });
  bus.on('built', (b) => { if (b.by === G.myId && RECIPES.find((r) => r.id === b.t && r.cat)) bump('built'); });
  bus.on('bioEnter', (b) => { const v = (S().visited = S().visited || {}); v[b] = 1; if (['snow', 'jungle', 'corrupt', 'fairy', 'cave'].every((k) => v[k])) award('explorer'); });
  bus.on('fortDown', () => award('fort'));
  bus.on('peltDone', () => award('trader'));
  bus.on('inv', () => { if ((Me.coins || 0) >= 300) award('rich'); });
}
export { ITEMS };
