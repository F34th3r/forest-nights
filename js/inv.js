// Local player gameplay: inventory, tool use, interaction prompts, survival stats, build placement.
import { THREE } from './gfx.js';
import { C, ITEMS, CHESTS, CLASSES, KIDS, RECIPES, ENEMIES, HUNGERK, SHOPS } from './config.js';
import { G, Me, bus, toast, saveProfile, later, diff } from './state.js';
import { act, stations, fx, peltKey } from './logic.js';
import { peltSteps, zoneOf } from './pelt.js';
import { P, camera } from './player.js';
import { input } from './input.js';
import { W, findTree } from './world.js';
import * as phys from './phys.js';
import { ST, safeR, inLight } from './ents.js';
import { makeBuild, BUILD_BOX } from './props.js';
import { dist, clamp, angDiff, TAU } from './util.js';
import { sfx } from './audio.js';
import { bioTargets, nodeInFront, updateBioClient } from './bioplay.js';
import { startFishing, updateFishing, extraTargets, stopFishing, offerAct } from './extra.js';

let scene;
export const cls = () => CLASSES.find((c) => c.id === Me.cls) || CLASSES[0];
export const maxHp = () => Math.round(C.HP * (cls().hp || 1));
export const held = () => Me.hotbar[Me.sel] || null;
export const heldDef = () => ITEMS[held()] || null;
export const sackItem = () => Me.hotbar.find((h) => ITEMS[h].kind === 'sack');
export const sackCap = () => { const s = sackItem(); return s ? ITEMS[s].cap + (cls().sack || 0) : 0; };
const changed = () => bus.emit('inv');

export function initInv(sc) {
  scene = sc;
  bus.on('gotItem', (t, mode) => { if (mode === 'eat') eat(t); else addItem(t); });
  bus.on('grant', (id) => { Me.placing = { id, ry: P.yaw }; changed(); });
  bus.on('hurtMe', (ev) => {
    if (Me.down || Me.invuln > 0) return;
    if (ev.poison) Me.poisonT = Math.max(Me.poisonT || 0, ev.poison); if (ev.chill) Me.warm = Math.max(0, (Me.warm ?? 100) - ev.chill);
    let dr = 0; for (const h of [...Me.hotbar, ...Me.bag]) if (ITEMS[h].kind === 'armor') dr = Math.max(dr, ITEMS[h].dr);
    const dmg = ev.dmg * (1 - dr); Me.hp -= dmg; Me.dmgFlash = 1; Me.lastHurt = 0; P.shake = Math.min(1.4, 0.5 + dmg / 40);
    if (ev.sx != null) { const dx = P.pos.x - ev.sx, dz = P.pos.z - ev.sz, d = Math.hypot(dx, dz) || 1; P.vel.x += dx / d * 26; P.vel.z += dz / d * 26; if (P.onGround) P.vel.y = 14; }
    sfx('hurt', 0.9); bus.emit('hurtFx', dmg);
    if (Me.hp <= 0) { Me.hp = 0; Me.down = true; Me.placing = null; sfx('downed'); bus.emit('down'); }
  });
  bus.on('reviveMe', (ev) => { Me.down = false; Me.hp = Math.max(Me.hp, ev.hp); Me.hunger = Math.max(Me.hunger, 60); Me.invuln = 3; if (ev.camp) { P.pos.set(6, 0, 14); P.vel.set(0, 0, 0); } sfx('revive'); bus.emit('revived'); });
}

// Hotbar (Me.hotbar, max HOT_MAX) + backpack (Me.bag, max BAG_MAX). Stackable items live in one slot with a count in Me.stack.
export const HOT_MAX = 12, BAG_MAX = 24;
export const stackable = (id) => { const k = ITEMS[id] && ITEMS[id].kind; return k === 'heal' || k === 'food'; };
export const countOf = (id) => (Me.hotbar.includes(id) || Me.bag.includes(id) ? (stackable(id) ? Me.stack[id] || 1 : 1) : 0);
export function giveHot(id, n = 1) {
  if (stackable(id) && (Me.hotbar.includes(id) || Me.bag.includes(id))) { Me.stack[id] = (Me.stack[id] || 1) + n; return true; }
  if (Me.hotbar.length < HOT_MAX) Me.hotbar.push(id); else if (Me.bag.length < BAG_MAX) { Me.bag.push(id); toast(`${ITEMS[id].name} went into your backpack`); } else return false;
  if (stackable(id)) Me.stack[id] = n;
  return true;
}
// remove one of an item (from a stack, the hotbar or the backpack)
export function takeOne(id) {
  if (stackable(id) && (Me.stack[id] || 1) > 1) { Me.stack[id]--; changed(); return true; }
  let i = Me.hotbar.indexOf(id);
  if (i >= 0) { Me.hotbar.splice(i, 1); if (Me.sel >= Me.hotbar.length) Me.sel = Math.max(0, Me.hotbar.length - 1); else if (i < Me.sel) Me.sel--; }
  else { i = Me.bag.indexOf(id); if (i < 0) return false; Me.bag.splice(i, 1); }
  delete Me.stack[id]; changed(); return true;
}
const hasAny = (id) => Me.hotbar.includes(id) || Me.bag.includes(id);
export function startKit() {
  const c = cls();
  Me.hotbar = ['old_sack']; Me.bag = []; Me.stack = {}; if (!c.noOldAxe) Me.hotbar.push('old_axe');
  for (const k of c.kit || []) giveHot(k);
  Me.ammo = { ...(c.ammo || {}) }; Me.mag = {}; Me.sack = []; Me.sel = Math.min(1, Me.hotbar.length - 1);
  for (const h of Me.hotbar) if (ITEMS[h].kind === 'gun') Me.mag[h] = ITEMS[h].mag;
  changed();
}

// ------------------------------------------------------------------ inventory
function addItem(t) {
  const d = ITEMS[t]; if (!d) return;
  if (d.kind === 'ammo') { Me.ammo[t] = (Me.ammo[t] || 0) + d.n; sfx('pickup', 0.6); toast(`+${d.n} ${d.name}`); changed(); return; }
  if (d.diamond) { Me.diamonds++; saveProfile(); sfx('gem'); bus.emit('gems', 1); return; }
  if (d.coin) { const n = (d.n || 1) * (cls().coins || 1); Me.coins = (Me.coins || 0) + n; sfx('pickup', 0.6, 1.4); toast(`+${n} Mossy Coin${n > 1 ? 's' : ''}`, 'gold'); changed(); return; }
  if (d.hot) {
    if (d.kind === 'sack') { const cur = sackItem(); if (cur) { if (ITEMS[cur].cap >= d.cap) { act({ a: 'drop', t }); toast('You already carry a bigger sack'); return; } Me.hotbar[Me.hotbar.indexOf(cur)] = t; act({ a: 'drop', t: cur }); } else Me.hotbar.unshift(t); toast(`${d.name}: holds ${d.cap + (cls().sack || 0)} items`, 'good'); }
    else if (d.kind === 'tool' && d.tier < 3) { // axes replace weaker axes
      const i = Me.hotbar.findIndex((h) => ITEMS[h].kind === 'tool' && ITEMS[h].tier < 3);
      if (i >= 0) { if (ITEMS[Me.hotbar[i]].tier >= d.tier) { act({ a: 'drop', t }); toast('Your axe is already as good'); return; } const old = Me.hotbar[i]; Me.hotbar[i] = t; act({ a: 'drop', t: old }); } else if (!giveHot(t)) { act({ a: 'drop', t }); toast('Inventory is full', 'bad'); return; }
    } else {
      if ((d.kind === 'gun' || d.kind === 'light' || d.kind === 'armor' || d.kind === 'melee' || d.kind === 'throw') && hasAny(t)) { if (d.kind === 'gun') { Me.ammo[d.ammo] = (Me.ammo[d.ammo] || 0) + d.mag; toast(`Spare ${d.name}: took its ammo`); changed(); return; } act({ a: 'drop', t }); toast(`You already have a ${d.name}`); return; }
      if (!giveHot(t)) { act({ a: 'drop', t }); toast('Inventory is full', 'bad'); return; }
      if (d.kind === 'gun' && Me.mag[t] == null) Me.mag[t] = d.mag;
      if (d.kind === 'armor') toast(`${d.name}: ${Math.round(d.dr * 100)}% less damage`, 'good');
      if (stackable(t) && Me.stack[t] > 1) toast(`${d.name} ×${Me.stack[t]}`);
    }
    sfx('pickup', 0.7); changed(); return;
  }
  if (Me.sack.length >= sackCap()) { act({ a: 'drop', t }); toast('Sack is full', 'bad'); return; }
  Me.sack.push(t); sfx('pickup', 0.55, 1 + Me.sack.length * 0.02); changed();
}
export function eat(t) {
  const d = ITEMS[t]; if (!d || !d.food) return;
  Me.hunger = Math.min(C.HUNGER, Me.hunger + d.food * (cls().foodK || 1)); const hh = (d.hp || 0) + (cls().foodHeal || 0); if (hh) Me.hp = Math.min(maxHp(), Me.hp + hh);
  sfx('eat', 0.8); bus.emit('mySwing', 'use', 0.5); bus.emit('ate', t);
  if (d.raw) toast('Raw... cooking it next to the fire fills you up far more.');
}
export function removeFromSack(pred) { const i = Me.sack.findIndex(pred); if (i < 0) return null; const t = Me.sack.splice(i, 1)[0]; changed(); return t; }
export const sackCount = (pred) => Me.sack.filter(pred).length;
export function selectSlot(i) { if (i < 0 || i >= Me.hotbar.length) return; Me.sel = i; Me.reloadT = 0; if (heldDef().kind !== 'light') Me.lightOn = false; sfx('ui', 0.5); changed(); }
export function dropSel() {
  if (Me.down) return;
  const h = held(), d = heldDef(); if (!d) return;
  if (d.kind === 'sack' || !h) { dropFromSack(); return; }
  if (d.kind === 'tool' && d.tier < 3) { dropFromSack(); return; }   // keep your axe
  takeOne(h); Me.lightOn = false;
  act({ a: 'drop', t: h, far: 1 }); sfx('swing', 0.4); changed();
}
// inventory screen helpers: a = {where:'hot'|'bag', i}
export function moveSlot(a, b) {
  const L = (w) => (w === 'hot' ? Me.hotbar : Me.bag), la = L(a.where), lb = L(b.where);
  const ia = a.i, ib = b.i; if (ia >= la.length) return;
  if (la === lb) { if (ib >= lb.length) { const [x] = la.splice(ia, 1); la.push(x); } else [la[ia], la[ib]] = [la[ib], la[ia]]; }
  else if (ib >= lb.length) { if (lb.length >= (b.where === 'hot' ? HOT_MAX : BAG_MAX)) return toast('That side is full', 'bad'); const [x] = la.splice(ia, 1); lb.push(x); }
  else [la[ia], lb[ib]] = [lb[ib], la[ia]];
  if (Me.sel >= Me.hotbar.length) Me.sel = Math.max(0, Me.hotbar.length - 1);
  Me.lightOn = false; sfx('ui', 0.5); changed();
}
const ORDER = { sack: 0, tool: 1, melee: 2, gun: 3, throw: 4, light: 5, armor: 6, heal: 7, food: 8 };
export function sortInv() {
  const key = (id) => (ORDER[ITEMS[id].kind] ?? 9) * 10 + (ITEMS[id].tier || 0);
  const all = [...Me.hotbar, ...Me.bag].sort((x, y) => key(x) - key(y));
  const cur = held(); Me.hotbar = all.slice(0, HOT_MAX); Me.bag = all.slice(HOT_MAX);
  Me.sel = Math.max(0, Me.hotbar.indexOf(cur)); sfx('ui'); changed();
}
export function dropInv(where, i) {
  const l = where === 'hot' ? Me.hotbar : Me.bag, id = l[i]; if (!id) return;
  const d = ITEMS[id]; if (d.kind === 'sack') return toast('You need your sack', 'bad');
  takeOne(id); act({ a: 'drop', t: id, far: 1 }); sfx('swing', 0.4);
}
export function dropFromSack(t) {
  if (!Me.sack.length) return;
  let i = t ? Me.sack.lastIndexOf(t) : Me.sack.length - 1; if (i < 0) return;
  const it = Me.sack.splice(i, 1)[0]; act({ a: 'drop', t: it }); sfx('swing', 0.35, 1.3); changed();
}

// ------------------------------------------------------------------ targets + prompts
const v3 = new THREE.Vector3();
function screenPos(x, y, z) { v3.set(x, y, z).project(camera); return v3.z > 1 ? null : { x: (v3.x * 0.5 + 0.5) * innerWidth, y: (-v3.y * 0.5 + 0.5) * innerHeight }; }
let progress = null;   // {key, t, dur, fn, x, z}
export const getProgress = () => progress;
function startProgress(key, dur, fn, at) { if (progress && progress.key === key) return; progress = { key, t: 0, dur, fn, x: P.pos.x, z: P.pos.z, at }; sfx('ui', 0.4); }

// Builds the list of things the player can interact with right now. Each: {key, x, y, z, d, name, acts:[{label, fn}]}
export function scanTargets() {
  const out = [], px = P.pos.x, pz = P.pos.z, R = C.REACH;
  if (Me.down) return out;
  const push = (key, x, y, z, name, acts, r = R) => { const d = dist(px, pz, x, z); if (d < r && acts.length) out.push({ key, x, y, z, d, name, acts }); };
  // loose items
  for (const it of G.items.values()) {
    const d = dist(px, pz, it.x, it.z); if (d > R) continue;
    const def = ITEMS[it.t], acts = [];
    if (def.food && !def.hot) { acts.push({ label: 'Eat', fn: () => act({ a: 'pick', id: it.id, mode: 'eat' }) }); acts.push({ label: 'Store', fn: () => pick(it) }); }
    else acts.push({ label: def.hot || def.kind === 'ammo' || def.diamond || def.coin ? 'Take' : 'Store', fn: () => pick(it) });
    out.push({ key: 'i' + it.id, x: it.x, y: 1.2, z: it.z, d, name: def.name, acts, item: true });
  }
  // campfire
  {
    const nFuel = sackCount((t) => ITEMS[t].fuel), nRaw = sackCount((t) => ITEMS[t].cook), acts = [];
    if (nFuel) acts.push({ label: `Add fuel (${nFuel})`, fn: () => { const t = removeFromSack((x) => ITEMS[x].fuel); if (t) { act({ a: 'fuel', t }); bus.emit('mySwing', 'use', 0.35); } }, repeat: 1 });
    if (nRaw) acts.push({ label: `Cook (${nRaw})`, fn: () => { const t = removeFromSack((x) => ITEMS[x].cook); if (t) act({ a: 'cook', t }); } });
    const oa = offerAct(sackCount, removeFromSack, act); if (oa) acts.push(oa);
    push('fire', 0, 3, 0, 'Campfire', acts, 17);
  }
  // grinder
  {
    const g = stations.grinderPos, nS = sackCount((t) => ITEMS[t].scrap || ITEMS[t].gem || ITEMS[t].fgem), nW = sackCount((t) => ITEMS[t].wood), acts = [];
    if (nS) acts.push({ label: `Grind scrap (${nS})`, fn: () => { let t; while ((t = removeFromSack((x) => ITEMS[x].scrap || ITEMS[x].gem || ITEMS[x].fgem))) act({ a: 'grind', t }); } });
    if (nW) acts.push({ label: `Grind wood (${nW})`, fn: () => { let t; while ((t = removeFromSack((x) => ITEMS[x].wood))) act({ a: 'grind', t }); } });
    push('grinder', g.x, 3, g.z, 'Grinder', acts, 14);
  }
  push('bench', stations.benchPos.x, 4, stations.benchPos.z, 'Crafting Bench', [{ label: 'Craft', fn: () => bus.emit('openCraft') }], 14);
  // chests
  for (const c of W.chests) {
    if (G.chestsOpen.has(c.id) || Math.hypot(c.x, c.z) > W.fogR) continue;
    const def = CHESTS[c.tier];
    push('c' + c.id, c.x, 2.5, c.z, def.name, [{ label: 'Open', fn: () => startProgress('c' + c.id, def.hold * (cls().chest || 1), () => act({ a: 'chest', id: c.id }), { x: c.x, y: 3.5, z: c.z }) }]);
  }
  for (const b of W.bushes) if (!G.bushes.has(b.id)) push('b' + b.id, b.x, 2.5, b.z, 'Berry Bush', [{ label: 'Pick', fn: () => act({ a: 'bush', id: b.id }) }], 9);
  for (const cg of W.cages) {
    const d = dist(px, pz, cg.x, cg.z);
    if (d < 70 && !G.kidFound[cg.id]) act({ a: 'found', id: cg.id });
    if (G.kids[cg.id] === 0) push('k' + cg.id, cg.x, 4, cg.z, cg.def.name, [{ label: 'Free', fn: () => startProgress('k' + cg.id, 2.5, () => act({ a: 'cage', id: cg.id }), { x: cg.x, y: 5, z: cg.z }) }], 12);
  }
  W.shops.forEach((s, i) => { const q = { x: s.x + Math.sin(s.ry) * 6, z: s.z + Math.cos(s.ry) * 6 }; push('shop' + i, q.x, 4, q.z, SHOPS[s.kind].name, [{ label: 'Shop', fn: () => bus.emit('openShop', i) }], 12); });
  if (G.traderDay && W.trader) {
    const st = G.pelt[peltKey()], steps = peltSteps(Me.cls), i = st ? st.i : 0, want = steps[i], z = zoneOf(W.trader), acts = [];
    if (st && st.offer) acts.push({ label: 'Pick reward', fn: () => bus.emit('openTrade') });
    else if (i >= steps.length) acts.push({ label: 'Talk', fn: () => toast('"Thanks for all the trades, friend!"', 'gold') });
    else if (sackCount((t) => t === want) || hasAny(want)) acts.push({ label: `Give ${ITEMS[want].name}`, fn: () => { if (!removeFromSack((t) => t === want)) { if (!takeOne(want)) return; } act({ a: 'peltGive', t: want }); sfx('swing', 0.4); } });
    else acts.push({ label: 'Talk', fn: () => toast(`He wants a ${ITEMS[want].name}. Drop it in the square at his feet.`, 'gold') });
    push('trader', (W.trader.x + z.x) / 2, 4, (W.trader.z + z.z) / 2, 'Pelt Trader', acts, 15);
  }
  bioTargets(push, sackCount, removeFromSack, act); extraTargets(push, sackCount, removeFromSack, act);
  if (held() === 'build_hammer') for (const b of G.builds.values()) { const r = RECIPES.find((x) => x.id === b.t && x.cat); if (!r) continue; push('hb' + b.id, b.x, 3, b.z, r.name, [{ label: 'Turn', fn: () => act({ a: 'rotB', id: b.id }) }, { label: 'Move', fn: () => act({ a: 'moveB', id: b.id }) }, { label: 'Remove', fn: () => act({ a: 'demolish', id: b.id }) }], 10); }
  // builds
  for (const b of G.builds.values()) {
    if (b.t === 'crockpot') { const n = sackCount((t) => ITEMS[t].food && !ITEMS[t].hot); const acts = []; if (G.pot.length < 3 && n) acts.push({ label: `Add food (${G.pot.length}/3)`, fn: () => { const t = removeFromSack((x) => ITEMS[x].food && !ITEMS[x].hot); if (t) act({ a: 'pot', t }); } }); push('pot', b.x, 4, b.z, G.pot.length >= 3 ? 'Crock Pot (cooking...)' : 'Crock Pot', acts, 11); }
    if (b.t === 'biofuel_maker') { const n = sackCount((t) => ITEMS[t].food || ITEMS[t].kind === 'pelt'); if (n) push('bio', b.x, 4, b.z, 'Biofuel Processor', [{ label: `Process (${n})`, fn: () => { const t = removeFromSack((x) => ITEMS[x].food || ITEMS[x].kind === 'pelt'); if (t) act({ a: 'bio', t }); } }], 11); }
    if (b.t === 'time_machine' && !G.night && !G.skipNight) push('tm', b.x, 4, b.z, 'Temporal Accelerometer', [{ label: 'Skip tonight', fn: () => act({ a: 'skip' }) }], 11);
  }
  // downed friends
  for (const q of G.players.values()) if (q.down && q.id !== G.myId) {
    const heal = [...Me.hotbar, ...Me.bag].find((h) => ITEMS[h].kind === 'heal');
    push('r' + q.id, q.x, 2, q.z, q.name + ' is down', heal ? [{ label: 'Revive', fn: () => startProgress('r' + q.id, 2.6 * (cls().heal || 1), () => { if (takeOne(heal)) act({ a: 'revive', pid: q.id, hp: ITEMS[heal].heal }); }) }] : [{ label: 'Need a Bandage', fn: () => toast('You need a Bandage or MedKit to revive', 'bad') }], 10);
  }
  return out;
}
function pick(it) { const def = ITEMS[it.t]; if (!def.hot && def.kind !== 'ammo' && !def.diamond && !def.coin && Me.sack.length >= sackCap()) { toast('Sack is full', 'bad'); return; } act({ a: 'pick', id: it.id }); bus.emit('mySwing', 'use', 0.25); }

let targets = [], best = null, scanT = 0;
export const getBest = () => best;
export function updateTargets(dt) {
  scanT -= dt; if (scanT <= 0) { scanT = 0.1; targets = scanTargets(); }
  // best = closest, biased to what is in front of the camera
  best = null; let bs = 1e9; const fwx = -Math.sin(P.camYaw), fwz = -Math.cos(P.camYaw);
  for (const t of targets) { const dx = t.x - P.pos.x, dz = t.z - P.pos.z, d = Math.hypot(dx, dz) || 0.01, dot = (dx * fwx + dz * fwz) / d; const s = t.d - dot * 3.5 - (t.item ? 0 : 1.5); if (s < bs) { bs = s; best = t; } }
  // world taps: act on the tapped thing if it is in reach
  for (const tap of input.taps) {
    let hit = null, hd = Math.max(46, innerHeight * 0.075);
    for (const t of targets) { const s = screenPos(t.x, t.y, t.z); if (!s) continue; const d = Math.hypot(s.x - tap.x, s.y - tap.y); if (d < hd) { hd = d; hit = t; } }
    if (hit) { tap.used = true; hit.acts[hit.item && ITEMS[G.items.get(+hit.key.slice(1))?.t]?.food && !ITEMS[G.items.get(+hit.key.slice(1)).t].hot ? 1 : 0].fn(); scanT = 0; }
  }
  // progress actions (opening chests, freeing kids, reviving)
  if (progress) {
    progress.t += dt;
    if (dist(P.pos.x, P.pos.z, progress.x, progress.z) > 4.5 || Me.down) { progress = null; toast('Stay close to keep opening'); }
    else if (progress.t >= progress.dur) { const f = progress.fn; progress = null; f(); scanT = 0; }
  }
}
export function doAct(i) { if (best && best.acts[i]) { best.acts[i].fn(); scanT = 0; } }

// ------------------------------------------------------------------ using the held item
function faceTo(x, z) { P.lookYawLock = Math.atan2(x - P.pos.x, z - P.pos.z); P.yaw = P.lookYawLock; lockT = 0.3; }
let lockT = 0;
function meleeTargets(range, arc, max) {
  const res = [];
  for (const e of G.ents.values()) {
    if (e.st === ST.DEAD || e.t === 'kid' || e.t === 'trader' || e.pet) continue;
    const dx = e.x - P.pos.x, dz = e.z - P.pos.z, d = Math.hypot(dx, dz), r = (ENEMIES[e.t]?.r || 1.4);
    if (d - r > range || (e.y || 0) > 7) continue;
    res.push({ e, d, dx, dz });
  }
  res.sort((a, b) => a.d - b.d); return res.slice(0, max);
}
function aimDir(range) {
  // desktop: towards the cursor; touch: nearest enemy in front of the camera, else straight ahead
  const o = { x: P.pos.x, y: P.pos.y + 3.7, z: P.pos.z };
  let tgt = null;
  if (!input.touch && !P.firstPerson && !document.pointerLockElement) {
    v3.set((input.aimX / innerWidth) * 2 - 1, -(input.aimY / innerHeight) * 2 + 1, 0.5).unproject(camera);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; let dx = v3.x - cx, dy = v3.y - cy, dz = v3.z - cz; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    // entity under the cursor?
    let bt = 1e9;
    for (const e of G.ents.values()) { if (e.st === ST.DEAD) continue; const h = 2.6, ex = e.x - cx, ey = h - cy, ez = e.z - cz, t = ex * dx + ey * dy + ez * dz; if (t < 0) continue; const px = cx + dx * t - e.x, py = cy + dy * t - h, pz = cz + dz * t - e.z; if (px * px + py * py * 0.4 + pz * pz < 16 && t < bt) { bt = t; tgt = { x: e.x, y: h, z: e.z }; } }
    if (!tgt && dy < -0.01) { const t = (1.5 - cy) / dy; tgt = { x: cx + dx * t, y: 1.5, z: cz + dz * t }; }
    if (!tgt) tgt = { x: cx + dx * 200, y: cy + dy * 200, z: cz + dz * 200 };
  } else {
    const fwx = P.look.x, fwz = P.look.z, fl = Math.hypot(fwx, fwz) || 1; let bs = 0.82;
    for (const e of G.ents.values()) { if (e.st === ST.DEAD || e.t === 'kid' || e.t === 'trader' || e.pet) continue; const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz); if (d > range || d < 0.5) continue; const dot = (dx * fwx + dz * fwz) / (d * fl) - d / range * 0.12; if (dot > bs) { bs = dot; tgt = { x: e.x, y: 2.6, z: e.z }; } }
    if (!tgt) tgt = P.firstPerson ? { x: o.x + P.look.x * 100, y: o.y + P.look.y * 100, z: o.z + P.look.z * 100 } : { x: o.x + fwx / fl * 100, y: o.y - 1, z: o.z + fwz / fl * 100 };
  }
  let dx = tgt.x - o.x, dy = tgt.y - o.y, dz = tgt.z - o.z; const l = Math.hypot(dx, dy, dz) || 1;
  return { o, dx: dx / l, dy: dy / l, dz: dz / l };
}
function rayHitEnt(o, dx, dy, dz, range) {
  let bt = Math.min(range, phys.raycast(o.x, o.y, o.z, dx, dy, dz, range, false, 'cage')), hit = null;
  if (dy < 0) bt = Math.min(bt, -o.y / dy);
  for (const e of G.ents.values()) {
    if (e.st === ST.DEAD || e.t === 'kid' || e.t === 'trader' || e.pet) continue;
    const r = (ENEMIES[e.t]?.r || 1.4) * 1.25 + 0.5, h = (e.y || 0) + (ENEMIES[e.t]?.boss ? 6 : e.t === 'stalker' ? 5 : e.t === 'bear' ? 3 : 2.4);
    const ex = e.x - o.x, ey = h - o.y, ez = e.z - o.z, t = ex * dx + ey * dy + ez * dz; if (t < 0 || t > bt) continue;
    const px = o.x + dx * t - e.x, py = (o.y + dy * t - h) * 0.55, pz = o.z + dz * t - e.z;
    if (px * px + py * py + pz * pz < r * r) { bt = t; hit = e; }
  }
  return { t: bt, hit };
}
function fire(d, id) {
  const a = aimDir(d.range); faceTo(P.pos.x + a.dx * 10, P.pos.z + a.dz * 10);
  const pellets = d.pellets || 1, hits = new Map(), lines = [];
  for (let i = 0; i < pellets; i++) {
    let dx = a.dx, dy = a.dy, dz = a.dz;
    if (d.spread) { dx += (Math.random() - 0.5) * d.spread * 2; dy += (Math.random() - 0.5) * d.spread; dz += (Math.random() - 0.5) * d.spread * 2; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
    const r = rayHitEnt(a.o, dx, dy, dz, d.range);
    if (r.hit) hits.set(r.hit, (hits.get(r.hit) || 0) + d.dmg * (cls().ranged || 1) * (ENEMIES[r.hit.t]?.boss ? cls().bossK || 1 : 1));
    lines.push([+(a.o.x + dx * r.t).toFixed(1), +(a.o.y + dy * r.t).toFixed(1), +(a.o.z + dz * r.t).toFixed(1)]);
  }
  for (const [e, dmg] of hits) act({ a: 'hit', id: e.id, dmg, kx: a.dx, kz: a.dz });
  const f = { k: d.magic ? 'magic' : d.kind === 'throw' ? 'kunai' : d.bolt ? 'bolt' : 'shot', g: id, x: +(a.o.x + a.dx * 2.5).toFixed(1), y: +a.o.y.toFixed(1), z: +(a.o.z + a.dz * 2.5).toFixed(1), lines };
  act({ a: 'fx', f });
  P.shake = Math.max(P.shake, d.kind === 'throw' ? 0 : pellets > 1 ? 0.9 : 0.5);
}
export function usePrimary(pressed) {
  if (Me.down || Me.placing || input.locked) return;
  const id = held(), d = heldDef(); if (!d) return;
  if (Me.useCd > 0 || Me.healT > 0) return;
  switch (d.kind) {
    case 'tool': case 'melee': {
      if (!pressed && !d.auto && !input.touch) { /* holding the mouse keeps swinging, like the original */ }
      Me.useCd = d.cd;
      const isAxe = d.kind === 'tool';
      // pick what we are swinging at so the character turns towards it
      const fx_ = -Math.sin(P.camYaw), fz_ = -Math.cos(P.camYaw);
      const mt = meleeTargets(d.range, C.MELEE_ARC, isAxe ? 2 : 3);   // auto-aim: the nearest enemies in reach, whichever way the camera looks
      let tree = null, ptree = null, node = null;
      if (!mt.length && isAxe) node = nodeInFront(P.pos.x, P.pos.z, Math.sin(P.yaw), Math.cos(P.yaw), d.range) || nodeInFront(P.pos.x, P.pos.z, fx_, fz_, d.range);
      if (!mt.length && !node && d.tree) {
        const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
        tree = findTree(P.pos.x, P.pos.z, sy, cy, d.range) || findTree(P.pos.x, P.pos.z, fx_, fz_, d.range);
        for (const b of G.builds.values()) if (b.t === 'ptree' && dist(P.pos.x, P.pos.z, b.x, b.z) < d.range + 1) ptree = b;
      }
      if (mt.length) faceTo(mt[0].e.x, mt[0].e.z); else if (node) faceTo(node.x, node.z); else if (tree) faceTo(tree.x, tree.z); else if (ptree) faceTo(ptree.x, ptree.z); else if (!input.touch || P.speed < 1) faceTo(P.pos.x + fx_ * 10, P.pos.z + fz_ * 10);
      const kind = id === 'spear' ? 'stab' : 'slash', dur = id === 'spear' ? 0.46 : Math.max(0.2, Math.min(0.42, d.cd * 0.85));
      bus.emit('mySwing', kind, dur); if (!d.auto) sfx('swing', 0.5, d.cd > 0.8 ? 0.7 : 1); else sfx('grind', 0.25, 2.2);
      later(d.auto ? 0 : dur * 0.42, () => {
        if (Me.down) return;
        if (mt.length) { const c = cls(), md = Math.round(d.dmg * (c.melee || 1) * (c.rage && Me.hp < maxHp() * 0.4 ? c.rage : 1)); for (const m of mt) { if (m.e.st === ST.DEAD) continue; const bk = ENEMIES[m.e.t]?.boss ? c.bossK || 1 : 1; if (c.lifesteal && !ENEMIES[m.e.t]?.immortal) Me.hp = Math.min(maxHp(), Me.hp + md * c.lifesteal); act({ a: 'hit', id: m.e.id, dmg: Math.round(md * bk), kx: m.dx / (m.d || 1), kz: m.dz / (m.d || 1), fx: d.frost ? 'frost' : undefined, stun: d.stun }); } if (d.cursed) Me.hp = Math.max(1, Me.hp - d.cursed); P.shake = Math.max(P.shake, d.stun ? 0.7 : 0.35); }
        else if (node) act({ a: 'mine', id: node.id });
        else if (tree && tree.alive) { act({ a: 'chop', i: tree.i, dmg: d.tree }); Me.stats.chopped++; }
        else if (ptree) act({ a: 'chop', b: ptree.id, dmg: d.tree });
      });
      break;
    }
    case 'gun': {
      if (cls().noGuns) { toast('Brawlers do not use guns', 'bad'); Me.useCd = 0.6; return; }
      if (Me.reloadT > 0) return;
      if ((Me.mag[id] || 0) <= 0) { reload(); return; }
      Me.mag[id]--; Me.useCd = d.cd; fire(d, id); bus.emit('mySwing', 'shoot', 0.25);
      if (Me.mag[id] <= 0) later(0.25, reload);
      changed(); break;
    }
    case 'throw': Me.useCd = d.cd; bus.emit('mySwing', 'throw', 0.3); later(0.11, () => fire(d, id)); break;
    case 'light': if (!pressed) return; Me.useCd = 0.2; if (Me.battery <= 0.02) { toast('Battery is empty. It recharges while switched off.', 'bad'); return; } Me.lightOn = !Me.lightOn; sfx('flash'); changed(); break;
    case 'heal': if (!pressed) return; if (Me.hp >= maxHp()) { toast('You are at full health'); Me.useCd = 0.4; return; } Me.healT = d.use * (cls().heal || 1); Me.healId = id; bus.emit('mySwing', 'use', Me.healT); break;
    case 'food': if (!pressed) return; Me.useCd = 0.5; takeOne(id); eat(id); changed(); break;
    case 'sack': if (pressed && input.touch) { /* nothing: tapping items stores them */ } break;
    case 'flute': {
      if (!pressed) return; Me.useCd = 0.6;
      let best = null, bd = 18; for (const e of G.ents.values()) { const ed = ENEMIES[e.t]; if (!ed || e.pet || e.st === ST.DEAD || ed.boss || ed.immortal || ed.human || e.t === 'kid') continue; const d = dist(P.pos.x, P.pos.z, e.x, e.z); if (d < bd) { bd = d; best = e; } }
      if (!best) { toast('Play the flute next to an animal', 'bad'); sfx('click'); return; }
      const ed = ENEMIES[best.t]; if (!ed.passive && best.hp > best.maxHp * 0.5) { toast(`${ed.name} is too wild. Hurt it to half health first.`, 'bad'); return; }
      faceTo(best.x, best.z); bus.emit('mySwing', 'use', 2.4); sfx('levelup', 0.35, 1.8); startProgress('tame' + best.id, 2.4, () => act({ a: 'tame', id: best.id }), { x: best.x, y: 4, z: best.z }); break;
    }
    case 'hammer': if (pressed) { toast('Walk up to something you built: Move, Turn or Remove it. Build pieces at the bench.'); Me.useCd = 1; } break;
    case 'rod': if (!pressed) return; Me.useCd = 0.3; if (Me.fish) { if (Me.fish.phase === 'wait') stopFishing(); return; } startFishing(P, d, cls()); break;
    case 'armor': if (pressed) { toast(`${d.name} is worn while it sits in your hotbar.`); Me.useCd = 0.6; } break;
  }
}
export function reload() {
  const id = held(), d = heldDef(); if (!d || d.kind !== 'gun' || Me.reloadT > 0) return;
  if ((Me.mag[id] || 0) >= d.mag) return;
  if (!(Me.ammo[d.ammo] > 0)) { toast(`Out of ${ITEMS[d.ammo].name}`, 'bad'); sfx('click'); Me.useCd = 0.4; return; }
  Me.reloadT = d.reload * (cls().reload || 1); Me.reloadId = id; sfx('reload', 0.8); changed();
}

// ------------------------------------------------------------------ per-frame survival + timers
let ghost = null, ghostId = null, stepT = 0, heartT = 0;
export function updateInv(dt) {
  Me.useCd = Math.max(0, Me.useCd - dt); Me.invuln = Math.max(0, Me.invuln - dt); Me.dmgFlash = Math.max(0, Me.dmgFlash - dt * 1.6); Me.lastHurt = (Me.lastHurt || 0) + dt;
  if (lockT > 0) { lockT -= dt; if (lockT <= 0) P.lookYawLock = null; }
  if (Me.fish) updateFishing(dt, P, held(), !!(input.primaryHeld || input.touchUse || window.__fishHold));
  if (Me.poisonT > 0 && !Me.down) { Me.poisonT -= dt; Me.hp -= 3 * dt; Me.dmgFlash = Math.max(Me.dmgFlash, 0.2); if (Me.hp <= 0) { Me.hp = 0; Me.down = true; sfx('downed'); bus.emit('down'); } }
  const d = heldDef();
  // reload / heal timers
  if (Me.reloadT > 0) { if (held() !== Me.reloadId) Me.reloadT = 0; else { Me.reloadT -= dt; if (Me.reloadT <= 0) { const g = ITEMS[Me.reloadId], need = g.mag - (Me.mag[Me.reloadId] || 0), n = Math.min(need, Me.ammo[g.ammo] || 0); Me.mag[Me.reloadId] = (Me.mag[Me.reloadId] || 0) + n; Me.ammo[g.ammo] -= n; sfx('click'); changed(); } } }
  if (Me.healT > 0) { if (held() !== Me.healId || Me.down) Me.healT = 0; else { Me.healT -= dt; if (Me.healT <= 0) { Me.hp = Math.min(maxHp(), Me.hp + ITEMS[Me.healId].heal * (cls().healAmt || 1)); takeOne(Me.healId); sfx('revive', 0.7); changed(); } } }
  // flashlight battery
  if (Me.lightOn && d && d.kind === 'light') { Me.battery -= dt / d.battery; if (Me.battery <= 0) { Me.battery = 0; Me.lightOn = false; sfx('flash'); toast('Flashlight battery died', 'bad'); changed(); } }
  else Me.battery = Math.min(1, Me.battery + dt / 70);
  if (!Me.down && G.started) {
    Me.hunger = Math.max(0, Me.hunger - C.HUNGER_DRAIN * (cls().hunger || 1) * ([...Me.hotbar, ...Me.bag].some((h) => ITEMS[h]?.hungry) ? 1.3 : 1) * (P.sprinting ? 1.35 : 1) * diff().hunger * HUNGERK[G.cfg.hunger ?? 2] * dt);
    if (Me.hunger <= 0) { Me.hp -= C.STARVE_DPS * dt; Me.dmgFlash = Math.max(Me.dmgFlash, 0.35); if (Me.hp <= 0) { Me.hp = 0; Me.down = true; sfx('downed'); bus.emit('down'); toast('You starved.', 'bad'); } }
    else if (Me.lastHurt > 4 && Me.hp < maxHp() && Me.hunger > C.HUNGER * 0.2) Me.hp = Math.min(maxHp(), Me.hp + C.REGEN * (inLight(P.pos.x, P.pos.z) ? (G.flame && G.flame.k === 'fairy' ? 6 : 2) : 1) * dt);
    const bc = updateBioClient(dt, P.pos.x, P.pos.z, inLight, (dmg) => { Me.hp -= dmg; Me.dmgFlash = Math.max(Me.dmgFlash, 0.3); if (Me.hp <= 0) { Me.hp = 0; Me.down = true; sfx('downed'); bus.emit('down'); toast('You froze.', 'bad'); } });
    Me.bio = bc.bio; Me.cold = bc.cold;
    P.speedMul = (Me.warm <= 0 ? 0.85 : 1) * (Me.hunger <= 0 ? 0.75 : 1) * (cls().speed || 1) * (G.night && cls().nightSpeed ? cls().nightSpeed : 1);
  }
  // footsteps + landing
  if (P.onGround && P.speed > 3 && !Me.down) { stepT -= dt * (P.speed / 16); if (stepT <= 0) { stepT = 0.29; sfx('step', 0.22, 1.5 + Math.random() * 0.3); } }
  if (P.landed) sfx('land', clamp(P.fallSpeed / 110, 0.15, 0.7));
  if (P.justJumped) { P.justJumped = false; sfx('swing', 0.18, 0.7); }
  // heartbeat when the stalker is close
  heartT -= dt;
  if (G.night && heartT <= 0) { let near = 1e9; for (const e of G.ents.values()) if (e.t === 'stalker') near = Math.min(near, dist(e.x, e.z, P.pos.x, P.pos.z)); if (near < 110) { sfx('heartbeat', clamp(1 - near / 110, 0.1, 0.9)); heartT = 0.55 + near / 150; } else heartT = 0.5; }
  // boost pads + teleporters
  for (const b of G.builds.values()) {
    if (b.t === 'boost_pad' && dist(P.pos.x, P.pos.z, b.x, b.z) < 3.6 && P.onGround) { if (P.boostT <= 0) sfx('swing', 0.6, 0.5); P.boostT = 3; }
    if (b.t === 'teleporter' && dist(P.pos.x, P.pos.z, b.x, b.z) < 3.2 && P.onGround && Math.hypot(b.x, b.z) > 40 && !Me.tpCd) { P.pos.set(8, 0, 16); Me.tpCd = 1; sfx('revive'); later(3, () => { Me.tpCd = 0; }); }
  }
  updateGhost();
}
function placeSpot() { const a = Me.placing, r = RECIPES.find((x) => x.id === a.id) || {}; const fx_ = Math.sin(P.yaw), fz_ = Math.cos(P.yaw), b0 = BUILD_BOX[a.id], box = b0 ? (Array.isArray(b0[0]) ? [10, 10, 3] : b0) : [6, 6, 3], off = Math.max(box[0], box[1]) * 0.5 + 5; let x = P.pos.x + fx_ * off, z = P.pos.z + fz_ * off; if (r.cat === 'build') { x = Math.round(x / 5) * 5; z = Math.round(z / 5) * 5; a.ry = Math.round(a.ry / (Math.PI / 2)) * (Math.PI / 2); } else if (r.cat === 'furn') { x = Math.round(x); z = Math.round(z); } return { x, z }; }
function updateGhost() {
  const a = Me.placing;
  if (!a) { if (ghost) { scene.remove(ghost); ghost = null; ghostId = null; } return; }
  if (ghostId !== a.id) { if (ghost) scene.remove(ghost); ghost = makeBuild(a.id); ghost.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.55, depthWrite: false }); o.castShadow = false; } }); scene.add(ghost); ghostId = a.id; }
  const s = placeSpot(); a.x = s.x; a.z = s.z; a.ok = Math.hypot(s.x, s.z) < W.fogR - 8 && Math.hypot(s.x, s.z) > 9;
  ghost.position.set(s.x, 0.05, s.z); ghost.rotation.y = a.ry;
  ghost.traverse((o) => { if (o.isMesh) o.material.color.set(a.ok ? 0x66ff88 : 0xff5555); });
}
export function confirmPlace() { const a = Me.placing; if (!a) return; if (!a.ok) { toast('Cannot build there', 'bad'); return; } act({ a: 'place', t: a.id, x: a.x, z: a.z, ry: a.ry }); Me.placing = null; changed(); }
export function rotatePlace() { if (Me.placing) { const r = RECIPES.find((x) => x.id === Me.placing.id) || {}; Me.placing.ry += r.cat === 'build' ? Math.PI / 2 : Math.PI / 4; } }

// ------------------------------------------------------------------ free revive: one per player every few hours (real time)
export function freeReviveLeft() { return Math.max(0, (Me.freeReviveAt || 0) + C.FREE_REVIVE_HOURS * 3600e3 - Date.now()); }
export function useFreeRevive() {
  if (!Me.down || freeReviveLeft() > 0) return false;
  Me.freeReviveAt = Date.now(); saveProfile();
  act({ a: 'selfRevive' }); return true;
}

// ------------------------------------------------------------------ mossy-coin shops
export const priceOf = (it) => it.p + (it.inc || 0) * ((Me.buys || {})[it.t] || 0);
export function buy(shopIdx, it) {
  const pr = priceOf(it); if ((Me.coins || 0) < pr) { toast('Not enough Mossy Coins', 'bad'); sfx('click'); return false; }
  Me.coins -= pr; Me.buys = Me.buys || {}; Me.buys[it.t] = (Me.buys[it.t] || 0) + 1;
  act({ a: 'buy', shop: shopIdx, t: it.t }); sfx('pickup', 0.8, 1.2); changed(); return true;
}
