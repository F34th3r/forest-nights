// Balancing + content tables. Units: studs & seconds (1 stud = 0.28 m, same scale as the Roblox humanoid).
export const VERSION = '1.10.0';
export const GAME_TITLE = 'EMBERWOOD';

export const C = {
  // --- humanoid (default Roblox values) ---
  WALK: 16, SPRINT: 27, JUMP_POWER: 50, GRAVITY: 196.2,
  // --- time ---
  DAY_LEN: 180, NIGHT_LEN: 90, GOAL_DAY: 99,
  // --- player ---
  HP: 100, HUNGER: 200, HUNGER_DRAIN: 0.33, STARVE_DPS: 1.5, REGEN: 1.6, FREE_REVIVE_HOURS: 5,
  STAMINA: 100, STAMINA_DRAIN: 14, STAMINA_REGEN: 22,
  REACH: 13, MELEE_ARC: 1.1,
  // --- world ---
  MAP_R: 640,
  FOG_R: [0, 95, 195, 305, 420, 540, 640],       // revealed radius per campfire level
  FIRE_XP: [0, 100, 300, 800, 1600, 3200],        // fuel needed to reach the next level (index = current level)
  FIRE_MAX: 6,
  FIRE_FUEL_MAX: 100, FIRE_BURN: 0.24,            // burn per second (100 fuel = ~7 min)
  FIRE_SAFE: [0, 34, 40, 46, 52, 58, 66],         // safe (lit) radius per level
  CAMP_R: 46,
};

// world settings -> numbers (index = setting value)
export const DIFFS = [
  { name: 'Easy', hp: 0.8, dmg: 0.7, hunger: 0.75 },
  { name: 'Normal', hp: 1, dmg: 1, hunger: 1 },
  { name: 'Hard', hp: 1.25, dmg: 1.3, hunger: 1.15 },
  { name: 'Nightmare', hp: 1.55, dmg: 1.6, hunger: 1.3 },
];
export const TREEK = [0.5, 0.75, 0.95, 1.0];          // index 3 = the old v1 forest (keeps old worlds identical)
export const ANIMK = [0.6, 1, 1.5];
export const LOOTK = [0.6, 1, 1.5];
export const HUNGERK = [0, 0.55, 1];
const BASE_DAY = 180, BASE_NIGHT = 90;
export function applyCfg(cfg) { const k = [0.65, 1, 1.5][cfg.dayLen ?? 1]; C.DAY_LEN = Math.round(BASE_DAY * k); C.NIGHT_LEN = Math.round(BASE_NIGHT * k); }

// kind: tool | melee | gun | sack | light | armor | heal | food | fuel | scrap | pelt | ammo | misc | throw
// hot: true -> lives in the hotbar; otherwise it is a loose world item that goes into the sack
export const ITEMS = {
  // ---------------- tools ----------------
  old_axe:    { name: 'Old Axe', kind: 'tool', hot: 1, dmg: 17, tree: 5, cd: 0.42, range: 9, tier: 0 },
  good_axe:   { name: 'Good Axe', kind: 'tool', hot: 1, dmg: 26, tree: 13, cd: 0.42, range: 9, tier: 1 },
  strong_axe: { name: 'Strong Axe', kind: 'tool', hot: 1, dmg: 40, tree: 65, cd: 0.45, range: 9.5, tier: 2 },
  chainsaw:   { name: 'Chainsaw', kind: 'tool', hot: 1, dmg: 10, tree: 9, cd: 0.11, range: 9, tier: 3, auto: 1 },
  // ---------------- melee ----------------
  spear:       { name: 'Spear', kind: 'melee', hot: 1, dmg: 30, cd: 0.5, range: 12, tier: 1 },
  katana:      { name: 'Katana', kind: 'melee', hot: 1, dmg: 28, cd: 0.38, range: 10, tier: 2 },
  morningstar: { name: 'Morningstar', kind: 'melee', hot: 1, dmg: 75, cd: 0.95, range: 10, tier: 2 },
  scythe:      { name: 'Scythe', kind: 'melee', hot: 1, dmg: 62, cd: 0.7, range: 11.5, tier: 3 },
  // ---------------- ranged ----------------
  revolver: { name: 'Revolver', kind: 'gun', hot: 1, dmg: 25, cd: 0.7, mag: 6, reload: 3.2, ammo: 'ammo_revolver', range: 220, tier: 1 },
  rifle:    { name: 'Rifle', kind: 'gun', hot: 1, dmg: 60, cd: 0.5, mag: 1, reload: 2.4, ammo: 'ammo_rifle', range: 320, tier: 2 },
  shotgun:  { name: 'Tactical Shotgun', kind: 'gun', hot: 1, dmg: 10, pellets: 8, spread: 0.07, cd: 1.1, mag: 3, reload: 3.6, ammo: 'ammo_shotgun', range: 110, tier: 3 },
  crossbow: { name: 'Crossbow', kind: 'gun', hot: 1, dmg: 45, cd: 0.4, mag: 1, reload: 1.6, ammo: 'ammo_bolt', range: 200, tier: 2, bolt: 1 },
  kunai:    { name: 'Kunai', kind: 'throw', hot: 1, dmg: 35, cd: 0.55, range: 120, tier: 2 },
  // ---------------- sacks ----------------
  old_sack:   { name: 'Old Sack', kind: 'sack', hot: 1, cap: 5, tier: 0 },
  good_sack:  { name: 'Good Sack', kind: 'sack', hot: 1, cap: 15, tier: 1 },
  giant_sack: { name: 'Giant Sack', kind: 'sack', hot: 1, cap: 25, tier: 3 },
  // ---------------- lights ----------------
  old_flashlight:    { name: 'Old Flashlight', kind: 'light', hot: 1, battery: 50, angle: 0.42, dist: 75, tier: 0 },
  strong_flashlight: { name: 'Strong Flashlight', kind: 'light', hot: 1, battery: 110, angle: 0.55, dist: 110, tier: 2 },
  // ---------------- armor ----------------
  leather_body: { name: 'Leather Body', kind: 'armor', hot: 1, dr: 0.15, tier: 1 },
  iron_body:    { name: 'Iron Body', kind: 'armor', hot: 1, dr: 0.3, tier: 2 },
  riot_shield:  { name: 'Riot Shield', kind: 'armor', hot: 1, dr: 0.45, tier: 3 },
  // ---------------- healing ----------------
  bandage: { name: 'Bandage', kind: 'heal', hot: 1, heal: 40, use: 1.2, tier: 0 },
  medkit:  { name: 'MedKit', kind: 'heal', hot: 1, heal: 100, use: 2.0, tier: 2 },
  // ---------------- cooked meals (hotbar) ----------------
  stew:        { name: 'Stew', kind: 'food', hot: 1, food: 90, hp: 10, tier: 1 },
  hearty_stew: { name: 'Hearty Stew', kind: 'food', hot: 1, food: 150, hp: 30, tier: 2 },
  // ---------------- loose food ----------------
  berry:         { name: 'Berry', kind: 'food', food: 10 },
  carrot:        { name: 'Carrot', kind: 'food', food: 16, veg: 1 },
  apple:         { name: 'Apple', kind: 'food', food: 16, veg: 1 },
  pumpkin:       { name: 'Pumpkin', kind: 'food', food: 28, veg: 1 },
  morsel:        { name: 'Morsel', kind: 'food', food: 12, cook: 'cooked_morsel', meat: 1, raw: 1 },
  cooked_morsel: { name: 'Cooked Morsel', kind: 'food', food: 30, meat: 1 },
  steak:         { name: 'Steak', kind: 'food', food: 20, cook: 'cooked_steak', meat: 1, raw: 1 },
  cooked_steak:  { name: 'Cooked Steak', kind: 'food', food: 60, meat: 1 },
  ribs:          { name: 'Ribs', kind: 'food', food: 30, cook: 'cooked_ribs', meat: 1, raw: 1 },
  cooked_ribs:   { name: 'Cooked Ribs', kind: 'food', food: 95, meat: 1 },
  cake:          { name: 'Cake', kind: 'food', food: 50, hp: 15 },
  // ---------------- fuel ----------------
  log:      { name: 'Log', kind: 'fuel', fuel: 12, wood: 1 },
  sapling:  { name: 'Sapling', kind: 'fuel', fuel: 5, plant: 1 },
  coal:     { name: 'Coal', kind: 'fuel', fuel: 28 },
  chair:    { name: 'Chair', kind: 'fuel', fuel: 16, wood: 5 },
  canister: { name: 'Fuel Canister', kind: 'fuel', fuel: 50 },
  oil:      { name: 'Oil Barrel', kind: 'fuel', fuel: 150 },
  biofuel:  { name: 'Biofuel', kind: 'fuel', fuel: 22 },
  // ---------------- scrap ----------------
  bolt:        { name: 'Bolt', kind: 'scrap', scrap: 1 },
  sheet_metal: { name: 'Sheet Metal', kind: 'scrap', scrap: 2 },
  broken_fan:  { name: 'Broken Fan', kind: 'scrap', scrap: 3 },
  old_radio:   { name: 'Old Radio', kind: 'scrap', scrap: 4 },
  tyre:        { name: 'Tyre', kind: 'scrap', scrap: 4 },
  metal_chair: { name: 'Metal Chair', kind: 'scrap', scrap: 5 },
  microwave:   { name: 'Broken Microwave', kind: 'scrap', scrap: 6 },
  washer:      { name: 'Washing Machine', kind: 'scrap', scrap: 8 },
  engine:      { name: 'Old Car Engine', kind: 'scrap', scrap: 12 },
  // ---------------- valuables ----------------
  cultist_gem: { name: 'Cultist Gem', kind: 'misc', gem: 1 },
  forest_gem:  { name: 'Gem of the Forest', kind: 'misc', fgem: 1 },
  diamond:     { name: 'Diamond', kind: 'misc', diamond: 1 },
  coin:        { name: 'Mossy Coin', kind: 'misc', coin: 1, n: 1 },
  coin_pile:   { name: 'Mossy Coins', kind: 'misc', coin: 1, n: 5 },
  // ---------------- pelts ----------------
  bunny_foot: { name: 'Bunny Foot', kind: 'pelt' },
  wolf_pelt:  { name: 'Wolf Pelt', kind: 'pelt' },
  alpha_pelt: { name: 'Alpha Wolf Pelt', kind: 'pelt' },
  bear_pelt:  { name: 'Bear Pelt', kind: 'pelt' },
  // ---------------- ammo (goes straight into the ammo pool) ----------------
  ammo_revolver: { name: 'Revolver Ammo', kind: 'ammo', n: 12 },
  ammo_rifle:    { name: 'Rifle Ammo', kind: 'ammo', n: 6 },
  ammo_shotgun:  { name: 'Shotgun Ammo', kind: 'ammo', n: 6 },
  ammo_bolt:     { name: 'Crossbow Bolts', kind: 'ammo', n: 8 },
  // ---------------- fishing ----------------
  old_rod:  { name: 'Old Fishing Rod', kind: 'rod', hot: 1, power: 1, tier: 0 },
  good_rod: { name: 'Good Fishing Rod', kind: 'rod', hot: 1, power: 1.6, tier: 2 },
  perch:   { name: 'Perch', kind: 'food', food: 14, cook: 'cooked_perch', meat: 1, raw: 1, fish: 1 },
  cooked_perch: { name: 'Cooked Perch', kind: 'food', food: 40, meat: 1 },
  trout:   { name: 'Trout', kind: 'food', food: 18, cook: 'cooked_trout', meat: 1, raw: 1, fish: 1 },
  cooked_trout: { name: 'Cooked Trout', kind: 'food', food: 55, meat: 1 },
  salmon:  { name: 'Salmon', kind: 'food', food: 24, cook: 'cooked_salmon', meat: 1, raw: 1, fish: 1 },
  cooked_salmon: { name: 'Cooked Salmon', kind: 'food', food: 80, hp: 10, meat: 1 },
  eel:     { name: 'Eel', kind: 'food', food: 20, cook: 'cooked_eel', meat: 1, raw: 1, fish: 1 },
  cooked_eel: { name: 'Cooked Eel', kind: 'food', food: 70, meat: 1 },
  frost_fish: { name: 'Frost Fish', kind: 'food', food: 22, cook: 'cooked_frost_fish', meat: 1, raw: 1, fish: 1 },
  cooked_frost_fish: { name: 'Cooked Frost Fish', kind: 'food', food: 75, hp: 15, meat: 1 },
  golden_fish: { name: 'Golden Fish', kind: 'mat', offer: 'gold', fish: 1 },
  old_boot: { name: 'Old Boot', kind: 'scrap', scrap: 2 },
  // ---------------- anvil + forged gear ----------------
  anvil_front: { name: 'Anvil Front', kind: 'mat', anvil: 'front' },
  anvil_back:  { name: 'Anvil Back', kind: 'mat', anvil: 'back' },
  anvil_base:  { name: 'Anvil Base', kind: 'mat', anvil: 'base' },
  iron_sword:  { name: 'Iron Sword', kind: 'melee', hot: 1, dmg: 40, cd: 0.45, range: 11, tier: 2 },
  war_hammer:  { name: 'War Hammer', kind: 'melee', hot: 1, dmg: 105, cd: 1.1, range: 10.5, tier: 3, stun: 1.2 },
  frost_blade: { name: 'Frost Blade', kind: 'melee', hot: 1, dmg: 46, cd: 0.45, range: 11, tier: 3, frost: 1 },
  amber_bow:   { name: 'Amber Bow', kind: 'gun', hot: 1, dmg: 52, cd: 0.55, mag: 1, reload: 0.9, ammo: 'ammo_arrow', range: 230, tier: 3, bolt: 1 },
  fairy_wand:  { name: 'Fairy Wand', kind: 'throw', hot: 1, dmg: 34, cd: 0.5, range: 150, tier: 3, magic: 1 },
  meteor_axe:  { name: 'Meteor Axe', kind: 'tool', hot: 1, dmg: 52, tree: 140, cd: 0.42, range: 9.5, tier: 2.5 },
  frost_armor: { name: 'Frost Armor', kind: 'armor', hot: 1, dr: 0.35, warm: 0.5, tier: 3 },
  ammo_arrow:  { name: 'Arrows', kind: 'ammo', n: 12 },
  build_hammer: { name: 'Building Hammer', kind: 'hammer', hot: 1, tier: 0 },
  taming_flute: { name: 'Taming Flute', kind: 'flute', hot: 1, tier: 0 },
  // ---------------- corrupted gear (Corrupted Chests): strong, but it bites back ----------------
  void_blade: { name: 'Void Blade', kind: 'melee', hot: 1, dmg: 72, cd: 0.5, range: 11.5, tier: 3, cursed: 2 },
  void_axe:   { name: 'Void Axe', kind: 'tool', hot: 1, dmg: 50, tree: 95, cd: 0.4, range: 9.5, tier: 2.6, cursed: 1 },
  void_armor: { name: 'Void Armor', kind: 'armor', hot: 1, dr: 0.5, tier: 3, hungry: 1.3 },
  // ---------------- boss drops ----------------
  owl_feather: { name: 'Owl Feather', kind: 'mat', offer: 'owl' },
  // ---------------- biome materials (go into the sack) ----------------
  frost_crystal: { name: 'Frost Crystal', kind: 'mat', offer: 'frost' },
  amber:         { name: 'Amber', kind: 'mat', offer: 'amber' },
  iron_ore:      { name: 'Iron Ore', kind: 'mat' },
  void_shard:    { name: 'Void Shard', kind: 'mat', offer: 'void' },
  fairy_dust:    { name: 'Fairy Dust', kind: 'mat', offer: 'fairy' },
  meteor_shard:  { name: 'Meteor Shard', kind: 'scrap', scrap: 6 },
  plank:         { name: 'Planks', kind: 'fuel', fuel: 6, wood: 3 },
  fox_pelt:      { name: 'Arctic Fox Pelt', kind: 'pelt' },
  polar_pelt:    { name: 'Polar Bear Pelt', kind: 'pelt' },
  jaguar_pelt:   { name: 'Jaguar Pelt', kind: 'pelt' },
  // ---------------- warm clothing (worn from the hotbar) ----------------
  beanie:    { name: 'Wool Beanie', kind: 'armor', hot: 1, dr: 0, warm: 0.35, tier: 1 },
  warm_coat: { name: 'Fur Coat', kind: 'armor', hot: 1, dr: 0.1, warm: 0.6, tier: 2 },
};
for (const k in ITEMS) ITEMS[k].id = k;

// Crafting bench. cost: w = wood, s = scrap, g = cultist gems, f = gem of the forest
export const BENCH_UP = [null, { w: 5, s: 1 }, { w: 15, s: 10 }, { w: 30, s: 20, g: 2 }, { w: 50, s: 50, f: 1 }];
export const RECIPES = [
  // tier 1
  { id: 'map', name: 'Map', tier: 1, w: 3, once: 1, desc: 'Shows the forest and everything you found. Opens with the map button.' },
  { id: 'old_bed', name: 'Old Bed', tier: 1, w: 20, once: 1, place: 1, desc: 'Sleep through more of the night: +1 day every night.' },
  { id: 'bunny_trap', name: 'Bunny Trap', tier: 1, w: 5, place: 1, desc: 'Catches a bunny every now and then.' },
  // tier 2
  { id: 'sundial', name: 'Sun Dial', tier: 2, s: 5, once: 1, place: 1, desc: 'Shows how long the day or night still lasts.' },
  { id: 'bed', name: 'Regular Bed', tier: 2, s: 5, once: 1, place: 1, desc: '+1 day every night.' },
  { id: 'compass', name: 'Compass', tier: 2, s: 3, once: 1, desc: 'Always points north. Camp is in the middle of the forest.' },
  { id: 'farm', name: 'Farm Plot', tier: 2, w: 10, place: 1, desc: 'Grows carrots every morning.' },
  { id: 'wall', name: 'Log Wall', tier: 2, w: 12, place: 1, desc: 'A sturdy wall. Cultists have to break through it.' },
  { id: 'bear_trap', name: 'Bear Trap', tier: 2, s: 3, place: 1, desc: 'Snaps shut on the first enemy that steps on it.' },
  { id: 'shelf', name: 'Shelf', tier: 2, s: 2, place: 1, desc: 'A place to put things.' },
  // tier 3
  { id: 'crockpot', name: 'Crock Pot', tier: 3, s: 10, w: 15, once: 1, place: 1, desc: 'Put in any 3 foods to cook a Stew.' },
  { id: 'good_bed', name: 'Good Bed', tier: 3, s: 10, w: 10, once: 1, place: 1, desc: '+1 day every night.' },
  { id: 'radar', name: 'Radar', tier: 3, s: 10, w: 15, once: 1, place: 1, desc: 'Marks missing kids and enemies on the map.' },
  { id: 'torch', name: 'Torch', tier: 3, s: 6, w: 6, place: 1, desc: 'A standing light. The Stalker stays out of it.' },
  { id: 'biofuel_maker', name: 'Biofuel Processor', tier: 3, s: 12, w: 12, once: 1, place: 1, desc: 'Turns food and pelts into Biofuel.' },
  { id: 'boost_pad', name: 'Boost Pad', tier: 3, s: 10, w: 15, place: 1, desc: 'Run over it for a burst of speed.' },
  // tier 4
  { id: 'ammo_crate', name: 'Ammo Crate', tier: 4, s: 30, w: 20, g: 1, once: 1, place: 1, desc: 'Refills with ammo every morning.' },
  { id: 'giant_bed', name: 'Giant Bed', tier: 4, s: 30, w: 20, g: 1, once: 1, place: 1, desc: '+1 day every night.' },
  { id: 'oil_drill', name: 'Oil Drill', tier: 4, s: 35, w: 25, g: 1, once: 1, place: 1, desc: 'Pumps an Oil Barrel every morning.' },
  { id: 'teleporter', name: 'Teleporter', tier: 4, s: 25, w: 15, g: 1, place: 1, desc: 'Step on it to jump back to camp.' },
  // tier 5
  { id: 'respawn_capsule', name: 'Respawn Capsule', tier: 5, s: 40, w: 40, f: 1, once: 1, place: 1, desc: 'Fallen players come back at dawn with full health.' },
  { id: 'time_machine', name: 'Temporal Accelerometer', tier: 5, s: 40, w: 40, f: 1, once: 1, place: 1, desc: 'Once per day: skip the coming night.' },
];
// tools you make at the bench (they drop next to it)
RECIPES.push(
  { id: 'build_hammer', name: 'Building Hammer', tier: 1, w: 3, give: 1, desc: 'Hold it to move, turn or take down what you built. Building pieces snap to a grid.' },
  { id: 'taming_flute', name: 'Taming Flute', tier: 2, w: 6, s: 4, give: 1, desc: 'Play it next to a hurt animal (or any bunny or fox) to make it your pet.' },
);
// building pieces (cat: build) and furniture (cat: furn): placed like other builds, as many as you like
const P_ = (cat, id, name, tier, w, s, desc) => ({ id, name, tier, w, s, cat, place: 1, desc });
RECIPES.push(
  P_('build', 'wood_floor', 'Wood Floor', 1, 4, 0, 'A 10x10 floor tile.'), P_('build', 'wood_wall', 'Wood Wall', 1, 6, 0, 'A 10 wide wall.'), P_('build', 'wall_door', 'Doorway', 1, 6, 0, 'A wall with a doorway.'),
  P_('build', 'wall_window', 'Window Wall', 2, 6, 1, 'A wall with a glass window.'), P_('build', 'fence', 'Fence', 1, 3, 0, 'A low picket fence.'), P_('build', 'fence_gate', 'Fence Gate', 1, 3, 0, 'An open gate.'),
  P_('build', 'pillar', 'Stone Pillar', 2, 2, 2, 'A tall pillar.'), P_('build', 'stairs', 'Stairs', 2, 8, 0, 'Walk up onto a platform.'), P_('build', 'platform', 'Platform', 2, 12, 0, 'A raised 10x10 deck. Pair it with stairs.'),
  P_('build', 'roof', 'Roof', 2, 6, 0, 'Covers a 10x10 room.'),
  P_('furn', 'table', 'Table', 1, 4, 0, 'A wooden table.'), P_('furn', 'f_chair', 'Chair', 1, 2, 0, 'Have a seat.'), P_('furn', 'stool', 'Stool', 1, 1, 0, 'A small stool.'),
  P_('furn', 'bench_f', 'Park Bench', 1, 3, 1, 'A bench.'), P_('furn', 'rug', 'Rug', 1, 2, 0, 'A cosy rug.'), P_('furn', 'plant_pot', 'Potted Plant', 1, 2, 0, 'Green and happy.'),
  P_('furn', 'flower_bed', 'Flower Bed', 1, 3, 0, 'Colourful flowers.'), P_('furn', 'barrel_f', 'Barrel', 1, 2, 1, 'A sturdy barrel.'), P_('furn', 'crate_f', 'Crate', 1, 2, 0, 'A wooden crate.'),
  P_('furn', 'picnic_table', 'Picnic Table', 1, 5, 0, 'Lunch outside.'), P_('furn', 'sign_post', 'Sign Post', 1, 2, 0, 'Points the way.'), P_('furn', 'mailbox', 'Mailbox', 1, 1, 1, 'You have mail?'),
  P_('furn', 'scarecrow', 'Scarecrow', 1, 3, 0, 'Keeps the crows off the farm.'), P_('furn', 'pumpkin_lantern', 'Pumpkin Lantern', 1, 2, 0, 'Glows at night.'),
  P_('furn', 'sofa', 'Sofa', 2, 6, 1, 'A comfy sofa.'), P_('furn', 'armchair', 'Armchair', 2, 4, 1, 'A soft armchair.'), P_('furn', 'bookshelf', 'Bookshelf', 2, 6, 0, 'Full of old books.'),
  P_('furn', 'painting', 'Painting', 2, 2, 1, 'A pretty lake view.'), P_('furn', 'floor_lamp', 'Floor Lamp', 2, 2, 2, 'Glows at night.'), P_('furn', 'lantern_post', 'Lantern Post', 2, 2, 3, 'A tall glowing lantern.'),
  P_('furn', 'fairy_lights', 'Fairy Lights', 2, 3, 2, 'Colourful lights on a string.'), P_('furn', 'hammock', 'Hammock', 2, 4, 1, 'Swing and relax.'), P_('furn', 'bunk_bed', 'Bunk Bed', 2, 8, 1, 'Just for show: real beds are in Crafting.'),
  P_('furn', 'wardrobe', 'Wardrobe', 2, 6, 1, 'Somewhere for your coats.'), P_('furn', 'banner', 'Banner', 2, 2, 1, 'Fly your colours.'), P_('furn', 'snowman_f', 'Snowman', 2, 0, 1, 'He never melts.'),
  P_('furn', 'fridge', 'Fridge', 3, 2, 6, 'Very cold. Very empty.'), P_('furn', 'stove', 'Stove', 3, 2, 6, 'Glows warmly.'), P_('furn', 'tv', 'TV', 3, 2, 6, 'Only shows static.'),
  P_('furn', 'clock', 'Grandfather Clock', 3, 6, 2, 'Tick, tock.'), P_('furn', 'piano', 'Piano', 3, 8, 4, 'Plays a little tune.'), P_('furn', 'fountain', 'Fountain', 3, 2, 6, 'Splashing water.'),
  P_('furn', 'statue', 'Statue', 3, 0, 8, 'A brave camper.'), P_('furn', 'totem', 'Totem Pole', 3, 8, 0, 'Carved with care.'), P_('furn', 'trophy', 'Wolf Trophy', 3, 2, 2, 'Proof you are the hunter.'), P_('furn', 'bear_rug', 'Bear Rug', 3, 2, 2, 'Soft and a little scary.'),
);
export const BEDS = ['old_bed', 'bed', 'good_bed', 'giant_bed'];
// Anvil: costs come from the bench (w, s) plus materials carried in the sack (m)
export const FORGE = [
  { id: 'iron_sword', s: 15, m: { iron_ore: 3 }, desc: 'A balanced blade. 40 damage, quick.' },
  { id: 'meteor_axe', s: 20, m: { meteor_shard: 4 }, desc: 'Fells almost any tree in one hit.' },
  { id: 'war_hammer', s: 30, w: 10, m: { iron_ore: 5 }, desc: '105 damage and stuns. Slow swing.' },
  { id: 'frost_blade', s: 20, m: { frost_crystal: 4 }, desc: '46 damage. Hits slow enemies down.' },
  { id: 'amber_bow', w: 25, m: { amber: 3 }, desc: 'Long range bow, 52 damage. Uses Arrows.' },
  { id: 'ammo_arrow', w: 5, s: 1, m: {}, desc: '12 Arrows for the Amber Bow.' },
  { id: 'fairy_wand', s: 10, m: { fairy_dust: 4, amber: 1 }, desc: 'Fires magic bolts. Never needs ammo.' },
  { id: 'frost_armor', s: 25, m: { frost_crystal: 5, polar_pelt: 1 }, desc: '35% less damage and keeps you warm.' },
];
// Fire offerings: drop one of these into the campfire for a blessing that lasts until the next dawn after a night
export const FLAMES = {
  frost: { name: 'Frost Flame', color: 0x7ad7ff, desc: 'The fire burns 50% slower.' },
  amber: { name: 'Amber Flame', color: 0xffb02e, desc: 'The safe light reaches 30% further.' },
  void:  { name: 'Void Flame', color: 0xb04fff, desc: 'Enemies drop extra coins, but they hit harder.' },
  fairy: { name: 'Fairy Flame', color: 0xff7ad9, desc: 'Everyone in the light heals 3x faster.' },
  gold:  { name: 'Golden Flame', color: 0xffe066, desc: '+2 gems at dawn for everyone.' },
  owl:   { name: 'Owl Flame', color: 0xe8e2d8, desc: 'The Stalker sees 40% less far tonight.' },
};

export const ENEMIES = {
  bunny:     { name: 'Bunny', hp: 20, dmg: 0, speed: 14, flee: 20, r: 1.2, drops: [['morsel', 1], ['bunny_foot', 0.4]], passive: 1 },
  wolf:      { name: 'Wolf', hp: 62, dmg: 13, speed: 20, aggro: 65, atkCd: 1.7, wind: 0.45, atkRange: 7.5, r: 2.4, drops: [['steak', 1], ['wolf_pelt', 0.4], ['coin', 0.3]] },
  alpha:     { name: 'Alpha Wolf', hp: 110, dmg: 18, speed: 22, aggro: 80, atkCd: 1.6, wind: 0.45, atkRange: 8.5, r: 3.0, drops: [['steak', 1], ['steak', 0.5], ['alpha_pelt', 0.4], ['coin_pile', 0.35]] },
  bear:      { name: 'Bear', hp: 250, dmg: 30, speed: 22, aggro: 75, atkCd: 2.0, wind: 0.6, atkRange: 8.5, r: 3, drops: [['ribs', 1], ['ribs', 0.6], ['bear_pelt', 0.45], ['coin_pile', 0.5]] },
  cultist:   { name: 'Cultist', hp: 60, dmg: 11, speed: 14.5, aggro: 100, atkCd: 1.4, wind: 0.42, atkRange: 6.5, r: 1.4, human: 1, drops: [['ammo_revolver', 0.3], ['bandage', 0.18], ['coal', 0.2], ['coin', 0.7], ['coin_pile', 0.35]] },
  crossbow_cultist: { name: 'Crossbow Cultist', hp: 55, dmg: 12, speed: 13, aggro: 120, atkCd: 2.8, wind: 0.7, atkRange: 80, ranged: 1, r: 1.4, human: 1, drops: [['ammo_bolt', 0.4], ['ammo_rifle', 0.2], ['crossbow', 0.05], ['coin_pile', 0.6]] },
  juggernaut: { name: 'Juggernaut Cultist', hp: 330, dmg: 30, speed: 11, aggro: 100, atkCd: 2.2, wind: 0.65, atkRange: 8, r: 2.0, human: 1, drops: [['cultist_gem', 1], ['medkit', 0.35], ['morningstar', 0.08], ['coin_pile', 1], ['coin_pile', 0.6]] },
  arctic_fox:  { name: 'Arctic Fox', hp: 26, dmg: 0, speed: 15, flee: 22, r: 1.3, drops: [['morsel', 1], ['fox_pelt', 0.5]], passive: 1 },
  polar_bear:  { name: 'Polar Bear', hp: 330, dmg: 32, speed: 22, aggro: 70, atkCd: 2.0, wind: 0.6, atkRange: 9, r: 3.2, drops: [['ribs', 1], ['ribs', 0.7], ['polar_pelt', 0.5], ['coin_pile', 0.6]] },
  jaguar:      { name: 'Jaguar', hp: 95, dmg: 15, speed: 25, aggro: 70, atkCd: 1.5, wind: 0.4, atkRange: 7.5, r: 2.4, drops: [['steak', 1], ['jaguar_pelt', 0.4], ['coin', 0.5]] },
  crawler:     { name: 'Cave Crawler', hp: 48, dmg: 10, speed: 19, aggro: 55, atkCd: 1.3, wind: 0.35, atkRange: 6, r: 1.8, drops: [['iron_ore', 0.35], ['coin', 0.4]] },
  corrupt_wolf: { name: 'Corrupted Wolf', hp: 130, dmg: 21, speed: 23, aggro: 85, atkCd: 1.5, wind: 0.42, atkRange: 8, r: 2.6, drops: [['steak', 1], ['void_shard', 0.5], ['coin_pile', 0.5]] },
  owl:        { name: 'The Night Owl', hp: 900, dmg: 26, speed: 30, aggro: 200, atkCd: 9, r: 4.2, boss: 1, fly: 1, drops: [['owl_feather', 1], ['owl_feather', 1], ['cultist_gem', 1], ['coin_pile', 1], ['coin_pile', 1], ['diamond', 0.5]] },
  frost_golem: { name: 'Frost Golem', hp: 1400, dmg: 34, speed: 11, aggro: 75, atkCd: 3.2, wind: 1.1, atkRange: 11, r: 4.5, boss: 1, leash: 60, drops: [['anvil_front', 1], ['frost_crystal', 1], ['frost_crystal', 1], ['frost_crystal', 1], ['diamond', 1], ['coin_pile', 1], ['coin_pile', 1]] },
  serpent:    { name: 'Jungle Serpent', hp: 1100, dmg: 26, speed: 17, aggro: 80, atkCd: 2.6, wind: 0.7, atkRange: 9, r: 3.2, boss: 1, leash: 70, drops: [['anvil_back', 1], ['amber', 1], ['amber', 1], ['amber', 1], ['diamond', 1], ['coin_pile', 1], ['coin_pile', 1]] },
  queen:      { name: 'Crawler Queen', hp: 1200, dmg: 30, speed: 15, aggro: 50, atkCd: 2.4, wind: 0.6, atkRange: 9, r: 4, boss: 1, leash: 34, drops: [['anvil_base', 1], ['iron_ore', 1], ['iron_ore', 1], ['iron_ore', 1], ['iron_ore', 1], ['diamond', 1], ['coin_pile', 1]] },
  stalker:   { name: 'The Stalker', hp: 1e9, dmg: 30, speed: 21, aggro: 150, atkCd: 2.4, atkRange: 7.5, r: 2.2, immortal: 1 },
};

// chest loot: [item, weight]
export const CHESTS = {
  common: { name: 'Chest', n: [2, 3], hold: 3, loot: [['coin', 14], ['coin_pile', 4], ['bandage', 14], ['ammo_revolver', 12], ['bolt', 14], ['sheet_metal', 10], ['coal', 12], ['old_flashlight', 6], ['berry', 8], ['carrot', 8], ['sapling', 6], ['spear', 3], ['broken_fan', 6], ['ammo_rifle', 4], ['chair', 4], ['old_rod', 4]] },
  good:   { name: 'Good Chest', n: [3, 4], hold: 4.5, loot: [['coin_pile', 12], ['good_axe', 9], ['good_sack', 9], ['spear', 10], ['revolver', 9], ['ammo_revolver', 14], ['medkit', 6], ['bandage', 12], ['leather_body', 7], ['kunai', 4], ['strong_flashlight', 5], ['old_radio', 8], ['canister', 8], ['ammo_rifle', 8], ['ammo_shotgun', 5], ['cake', 5], ['crossbow', 4], ['ammo_bolt', 6], ['old_rod', 4]] },
  gold:   { name: 'Gold Chest', n: [3, 5], hold: 6.5, loot: [['coin_pile', 16], ['rifle', 10], ['shotgun', 5], ['morningstar', 8], ['katana', 8], ['iron_body', 8], ['giant_sack', 5], ['medkit', 12], ['strong_axe', 5], ['strong_flashlight', 8], ['ammo_rifle', 12], ['ammo_shotgun', 10], ['canister', 8], ['good_sack', 6], ['kunai', 6], ['diamond', 4], ['oil', 4], ['good_rod', 4], ['anvil_front', 1.5], ['anvil_back', 1.5], ['anvil_base', 1.5]] },
  corrupt: { name: 'Corrupted Chest', n: [3, 4], hold: 7, loot: [['void_shard', 16], ['coin_pile', 12], ['medkit', 8], ['void_blade', 7], ['void_axe', 6], ['void_armor', 5], ['shotgun', 4], ['ammo_shotgun', 8], ['cultist_gem', 6], ['diamond', 5]] },
  ruby:   { name: 'Ruby Chest', n: [5, 6], hold: 9, loot: [['coin_pile', 14], ['chainsaw', 8], ['giant_sack', 10], ['shotgun', 10], ['scythe', 8], ['riot_shield', 8], ['cultist_gem', 16], ['medkit', 10], ['strong_axe', 8], ['diamond', 12], ['ammo_shotgun', 10], ['oil', 6]] },
};

// pelt trader deals: give n x pelt, get item
export const TRADES = [
  { give: 'bunny_foot', n: 2, get: 'bandage' },
  { give: 'bunny_foot', n: 4, get: 'good_sack' },
  { give: 'wolf_pelt', n: 2, get: 'good_axe' },
  { give: 'wolf_pelt', n: 3, get: 'spear' },
  { give: 'wolf_pelt', n: 4, get: 'revolver' },
  { give: 'alpha_pelt', n: 2, get: 'rifle' },
  { give: 'alpha_pelt', n: 3, get: 'leather_body' },
  { give: 'bear_pelt', n: 1, get: 'strong_axe' },
  { give: 'bear_pelt', n: 2, get: 'iron_body' },
];

export const KIDS = [
  { id: 'dino', name: 'Dino Kid', level: 2, r: 140, guards: ['wolf', 'wolf', 'wolf'], color: 0x5fbf4a, skin: 'c' },
  { id: 'kraken', name: 'Kraken Kid', level: 4, r: 315, guards: ['alpha', 'alpha', 'wolf', 'wolf'], color: 0xb04fd0, skin: 'e' },
  { id: 'squid', name: 'Squid Kid', level: 5, r: 425, guards: ['bear', 'bear'], color: 0xff8a3c, skin: 'f' },
  { id: 'koala', name: 'Koala Kid', level: 6, r: 560, guards: ['bear', 'bear', 'bear', 'alpha', 'alpha'], color: 0x9aa3ad, skin: 'b' },
];

// Classes (perks are read by inv.js on the player's device and by logic.js on the host)
export const CLASSES = [
  { id: 'camper', name: 'Camper', cost: 0, desc: 'Starts with a Flashlight. Gets hungry 15% slower.', kit: ['old_flashlight'], hunger: 0.85 },
  { id: 'escape_artist', name: 'Escape Artist', cost: 5, desc: 'Runs 6% faster. The Stalker spots you from 15% less far.', speed: 1.06, stealth: 0.85 },
  { id: 'scavenger', name: 'Scavenger', cost: 8, desc: 'Sack holds 2 more items. Opens chests 40% faster.', sack: 2, chest: 0.6 },
  { id: 'medic', name: 'Medic', cost: 10, desc: 'Starts with 2 Bandages. Heals and revives much faster.', kit: ['bandage', 'bandage'], heal: 0.4 },
  { id: 'cook', name: 'Cook', cost: 10, desc: 'Starts with 2 Stews. Food fills you 25% more.', kit: ['stew', 'stew'], foodK: 1.25 },
  { id: 'hunter', name: 'Hunter', cost: 10, desc: 'Starts with a Spear. Animals drop more pelts.', kit: ['spear'], pelts: 0.2 },
  { id: 'defender', name: 'Base Defender', cost: 10, desc: 'Walls, traps and torches cost 40% less.', discount: { ids: ['wall', 'bear_trap', 'torch'], k: 0.6 } },
  { id: 'support', name: 'Support', cost: 12, desc: 'Starts with 2 Bandages. Revives fast and heals 50% more.', kit: ['bandage', 'bandage'], heal: 0.6, healAmt: 1.5 },
  { id: 'brute', name: 'Brute', cost: 12, desc: 'Starts with a Riot Shield. 25% more health, a bit slower.', kit: ['riot_shield'], hp: 1.25, speed: 0.95 },
  { id: 'gambler', name: 'Gambler', cost: 14, desc: 'Chests you open drop 0 to 2 extra items. Coins are worth double.', gamble: 1, coins: 2 },
  { id: 'ranger', name: 'Ranger', cost: 18, desc: 'Starts with a Revolver and 18 rounds. Guns deal 15% more.', kit: ['revolver'], ammo: { ammo_revolver: 18 }, ranged: 1.15 },
  { id: 'lumberjack', name: 'Lumberjack', cost: 18, desc: 'Starts with a Good Axe. Trees often drop an extra log.', kit: ['good_axe'], logs: 0.35, noOldAxe: 1 },
  { id: 'farmer', name: 'Farmer', cost: 20, desc: 'Trees you chop drop apples. Starts with 3 Carrots worth of seeds.', apples: 0.4, kit: ['stew'] },
  { id: 'explorer', name: 'Explorer', cost: 20, desc: 'Runs 8% faster, sack holds 2 more, hunger drops slower.', speed: 1.08, sack: 2, hunger: 0.9 },
  { id: 'brawler', name: 'Brawler', cost: 25, desc: 'Leather Body, 40% more health, 30% more melee damage. Cannot use guns.', kit: ['leather_body'], hp: 1.4, melee: 1.3, noGuns: 1 },
  { id: 'berserker', name: 'Berserker', cost: 25, desc: 'Starts with a MedKit. Melee hits 60% harder below 40% health.', kit: ['medkit'], rage: 1.6 },
  { id: 'chef', name: 'Chef', cost: 35, desc: 'Starts with 2 Hearty Stews. All food fills 50% more.', kit: ['hearty_stew', 'hearty_stew'], foodK: 1.5 },
  { id: 'feaster', name: 'Feaster', cost: 35, desc: 'Starts with 5 Stews. Every meal also heals you.', kit: ['stew', 'stew', 'stew', 'stew', 'stew'], foodHeal: 8 },
  { id: 'blacksmith', name: 'Blacksmith', cost: 50, desc: 'Starts with a Good Axe. Everything at the bench costs 20% less.', kit: ['good_axe'], noOldAxe: 1, discount: { all: 1, k: 0.8 } },
  { id: 'nightcrawler', name: 'Nightcrawler', cost: 50, desc: 'Starts with a Katana. At night you are faster and much harder to spot.', kit: ['katana'], nightSpeed: 1.1, stealth: 0.6 },
  { id: 'assassin', name: 'Assassin', cost: 120, desc: 'Katana and Kunai. 10% faster, 20% more melee, 15% less health.', kit: ['katana', 'kunai'], speed: 1.1, melee: 1.2, hp: 0.85 },
  { id: 'big_game_hunter', name: 'Big Game Hunter', cost: 150, desc: 'Rifle and 12 rounds. Guns deal 25% more, pelts drop far more often.', kit: ['rifle'], ammo: { ammo_rifle: 12 }, ranged: 1.25, pelts: 0.4 },
  { id: 'vampire', name: 'Vampire', cost: 150, desc: 'Starts with a Scythe. Melee hits heal you. Faster at night.', kit: ['scythe'], lifesteal: 0.2, nightSpeed: 1.08 },
  { id: 'gunslinger', name: 'Gunslinger', cost: 150, desc: 'Revolver with 36 rounds. Guns deal 30% more and reload faster.', kit: ['revolver'], ammo: { ammo_revolver: 36 }, ranged: 1.3, reload: 0.6 },
  { id: 'fisherman', name: 'Fisherman', cost: 15, desc: 'Starts with an Old Fishing Rod. Fish bite faster and are easier to reel in.', kit: ['old_rod'], fishing: 1 },
  { id: 'smith', name: 'Smith', cost: 60, desc: 'Starts with an Iron Sword. The anvil needs 1 less of every material.', kit: ['iron_sword'], forge: 1 },
  { id: 'beastmaster', name: 'Beastmaster', cost: 40, desc: 'Starts with a Taming Flute. Up to 3 pets, and they hit 50% harder.', kit: ['taming_flute'], pets: 3, petK: 1.5 },
  { id: 'architect', name: 'Architect', cost: 30, desc: 'Starts with a Building Hammer. Building pieces and furniture cost 40% less.', kit: ['build_hammer'], discount: { cats: ['build', 'furn'], k: 0.6 } },
  { id: 'monster_hunter', name: 'Monster Hunter', cost: 160, desc: 'Starts with a Rifle. 50% more damage against bosses.', kit: ['rifle'], ammo: { ammo_rifle: 12 }, bossK: 1.5 },
  { id: 'woodsman', name: 'Woodsman', cost: 150, desc: 'Starts with a Strong Axe. Trees drop lots of extra logs.', kit: ['strong_axe'], logs: 0.7, noOldAxe: 1 },
];

export const SKINS = 'abcefjkmnopq'.split('');   // selectable avatar looks (CC0 blocky characters)

// Mossy-coin shops. inc: price rise per purchase (per player)
export const SHOPS = {
  tools: { name: 'Tool Trader', items: [{ t: 'bandage', p: 25, inc: 25 }, { t: 'medkit', p: 70, inc: 20 }, { t: 'ammo_revolver', p: 12 }, { t: 'ammo_rifle', p: 18 }, { t: 'ammo_shotgun', p: 18 }, { t: 'ammo_bolt', p: 12 }, { t: 'old_flashlight', p: 20 }, { t: 'strong_flashlight', p: 90 }, { t: 'good_sack', p: 60 }, { t: 'good_axe', p: 45 }, { t: 'spear', p: 40 }, { t: 'old_rod', p: 35 }, { t: 'good_rod', p: 120 }, { t: 'ammo_arrow', p: 10 }] },
  market: { name: 'Market', items: [{ t: 'cooked_steak', p: 8 }, { t: 'stew', p: 20 }, { t: 'cake', p: 15 }, { t: 'carrot', p: 3 }, { t: 'apple', p: 3 }, { t: 'coal', p: 6 }, { t: 'canister', p: 18 }, { t: 'sapling', p: 4 }, { t: 'bandage', p: 30, inc: 25 }] },
};
