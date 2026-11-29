// Fishing, the anvil + forge, fire offerings and the boss health bar. Client-side flows; the host validates in logic.js.
import { THREE } from './gfx.js';
import { C, ITEMS, FORGE, FLAMES, ENEMIES } from './config.js';
import { G, Me, bus, toast, later } from './state.js';
import { W } from './world.js';
import { nearWater, bioAt } from './biomes.js';
import { dist, clamp, TAU } from './util.js';
import { sfx, sfxAt } from './audio.js';

export const ANVIL_POS = { x: -22, z: 20, ry: 0.6 };

// ---------------------------------------------------------------- fishing (client)
const FISH = {
  pond: [['perch', 38], ['trout', 28], ['salmon', 12], ['eel', 9], ['old_boot', 7], ['golden_fish', 2.2]],
  jungle: [['eel', 30], ['perch', 22], ['trout', 18], ['salmon', 16], ['old_boot', 6], ['golden_fish', 3]],
  ice: [['frost_fish', 42], ['salmon', 22], ['trout', 22], ['old_boot', 5], ['golden_fish', 3.5]],
};
let scene, bob = null, line = null;
export function initExtra(sc) { scene = sc; }
export const fishing = () => Me.fish;
export function startFishing(P, def, cls) {
  if (Me.fish) { stopFishing(); return; }
  const w = nearWater(P.pos.x, P.pos.z, 7);
  if (!w) { toast('Stand right next to a pond or on the frozen lake to fish', 'bad'); return; }
  let bx, bz;
  if (w.kind === 'ice') { bx = P.pos.x + Math.sin(P.yaw) * 3; bz = P.pos.z + Math.cos(P.yaw) * 3; }
  else { const p = w.p, a = Math.atan2(P.pos.z - p.z, P.pos.x - p.x), r = Math.max(2, p.r - 3.5); bx = p.x + Math.cos(a) * r; bz = p.z + Math.sin(a) * r; }
  const table = w.kind === 'ice' ? 'ice' : bioAt(bx, bz) === 'jungle' ? 'jungle' : 'pond';
  Me.fish = { phase: 'wait', t: (2.5 + Math.random() * 4) * (cls.fishing ? 0.6 : 1), x: bx, z: bz, sx: P.pos.x, sz: P.pos.z, table, power: def.power || 1, bonus: cls.fishing ? 0.07 : 0 };
  P.lookYawLock = Math.atan2(bx - P.pos.x, bz - P.pos.z); P.yaw = P.lookYawLock;
  bus.emit('mySwing', 'throw', 0.35); sfx('swing', 0.5, 0.8); later(0.35, () => sfxAt('splash', bx, bz, 0.8));
  if (!bob) { bob = new THREE.Group(); const top = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9402e })), bot = new THREE.Mesh(new THREE.SphereGeometry(0.33, 8, 6), new THREE.MeshLambertMaterial({ color: 0xf4f1ea })); top.position.y = 0.2; bob.add(top, bot); line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xeeeeee })); line.frustumCulled = false; }
  scene.add(bob, line); bob.position.set(bx, 0.3, bz);
}
export function stopFishing(msg) { Me.fish = null; if (bob) { scene.remove(bob); scene.remove(line); } bus.emit('fishUI', null); if (msg) toast(msg); }
const pickW = (list) => { let s = 0; for (const [, w] of list) s += w; let r = Math.random() * s; for (const [t, w] of list) { r -= w; if (r <= 0) return t; } return list[0][0]; };
// minigame: hold to push the hook marker right, let go and it drifts left. Keep it inside the moving fish zone.
export function updateFishing(dt, P, held, holding) {
  const f = Me.fish; if (!f) return;
  if (held !== 'old_rod' && held !== 'good_rod' || Me.down || dist(P.pos.x, P.pos.z, f.sx, f.sz) > 4) { stopFishing(); return; }
  // line from the rod tip
  const tip = new THREE.Vector3(P.pos.x + Math.sin(P.yaw) * 2.6, P.pos.y + 8.2, P.pos.z + Math.cos(P.yaw) * 2.6);
  const pos = line.geometry.attributes.position; pos.setXYZ(0, tip.x, tip.y, tip.z); pos.setXYZ(1, bob.position.x, bob.position.y + 0.3, bob.position.z); pos.needsUpdate = true;
  const t = performance.now() * 0.001;
  if (f.phase === 'wait') {
    bob.position.y = 0.3 + Math.sin(t * 3) * 0.08; f.t -= dt;
    if (f.t <= 0) { f.phase = 'bite'; f.biteT = 1.6; sfxAt('splash', f.x, f.z, 1, 1.3); bus.emit('floatText', f.x, 4, f.z, '!', '#ffe066'); }
    return;
  }
  if (f.phase === 'bite') { bob.position.y = 0.3 - 0.4 * Math.abs(Math.sin(t * 14)); f.biteT -= dt; if (holding) { f.phase = 'reel'; f.fishT = pickW(FISH[f.table]); const hard = { salmon: 1.35, eel: 1.5, golden_fish: 1.9, frost_fish: 1.3, trout: 1.1 }[f.fishT] || 0.9; f.hard = hard; f.zone = clamp(0.24 + (f.power - 1) * 0.12 + f.bonus - (hard - 1) * 0.04, 0.14, 0.45); f.zx = 0.5; f.zt = 0.5; f.mx = 0.3; f.mv = 0; f.prog = 0.3; f.zT = 0; } else if (f.biteT <= 0) stopFishing('It got away... cast again'); return; }
  // reel
  bob.position.y = 0.3 - 0.25 * Math.abs(Math.sin(t * 9));
  f.zT -= dt; if (f.zT <= 0) { f.zT = (0.6 + Math.random() * 1.2) / f.hard; f.zt = f.zone / 2 + Math.random() * (1 - f.zone); }
  f.zx += clamp(f.zt - f.zx, -dt * 0.4 * f.hard, dt * 0.4 * f.hard);
  f.mv += (holding ? 3.2 : -2.8) * dt; f.mv = clamp(f.mv, -1.3, 1.3); f.mx += f.mv * dt; if (f.mx < 0) { f.mx = 0; f.mv = 0; } if (f.mx > 1) { f.mx = 1; f.mv = 0; }
  const inZone = Math.abs(f.mx - f.zx) < f.zone / 2;
  f.prog = clamp(f.prog + (inZone ? 0.32 * f.power / Math.sqrt(f.hard) : -0.15) * dt, 0, 1);
  bus.emit('fishUI', f);
  if (f.prog >= 1) { const fishT = f.fishT; stopFishing(); bus.emit('gotItem', fishT); sfx('confirm'); toast(`You caught ${/^[aeiou]/i.test(ITEMS[fishT].name) ? 'an' : 'a'} ${ITEMS[fishT].name}!`, fishT === 'golden_fish' ? 'gold' : 'good'); Me.stats.fish = (Me.stats.fish || 0) + 1; bus.emit('caught', fishT); }
  else if (f.prog <= 0) stopFishing('The fish slipped off the hook');
}

// ---------------------------------------------------------------- anvil, forge, offerings: interaction targets (client)
export function forgeCost(r, cls) { const m = {}; for (const k in r.m) m[k] = Math.max(1, r.m[k] - (cls.forge ? 1 : 0)); return { w: r.w || 0, s: r.s || 0, m }; }
export function extraTargets(push, sackCount, removeFromSack, act) {
  const a = ANVIL_POS, done = G.anvil.front && G.anvil.back && G.anvil.base;
  if (done) push('anvil', a.x, 4, a.z, 'Anvil', [{ label: 'Forge', fn: () => bus.emit('openForge') }], 12);
  else {
    const n = sackCount((t) => ITEMS[t].anvil && !G.anvil[ITEMS[t].anvil]);
    const have = ['front', 'back', 'base'].filter((k) => G.anvil[k]).length;
    push('anvil', a.x, 4, a.z, `Anvil (${have}/3 parts)`, n ? [{ label: `Add part (${n})`, fn: () => { const t = removeFromSack((x) => ITEMS[x].anvil && !G.anvil[ITEMS[x].anvil]); if (t) act({ a: 'anvilPart', part: ITEMS[t].anvil }); } }] : [{ label: 'Find the 3 parts', fn: () => toast('Anvil parts: Front (Frost Golem), Back (Jungle Serpent), Base (Crawler Queen). Gold chests can have them too.') }], 12);
  }
}
export function offerAct(sackCount, removeFromSack, act) { const n = sackCount((t) => ITEMS[t].offer); return n ? { label: `Offer to the fire (${n})`, fn: () => { const t = removeFromSack((x) => ITEMS[x].offer); if (t) { act({ a: 'offer', t }); bus.emit('offered', t); } } } : null; }
export function tryForge(r, cls, act, canPay, sackCount, removeFromSack) {
  const c = forgeCost(r, cls);
  for (const k in c.m) if (sackCount((t) => t === k) < c.m[k]) { toast(`You need ${c.m[k]}x ${ITEMS[k].name} in your sack`, 'bad'); return; }
  if (!canPay(c)) { toast('Not enough wood or scrap at the bench', 'bad'); return; }
  const used = []; for (const k in c.m) for (let i = 0; i < c.m[k]; i++) { removeFromSack((t) => t === k); used.push(k); }
  act({ a: 'forge', id: r.id, used }); sfx('anvil', 0.9); bus.emit('forged', r.id);
}

// ---------------------------------------------------------------- boss bar
export function nearestBoss(px, pz, ST) {
  let best = null, bd = 95;
  for (const e of G.ents.values()) { const d0 = ENEMIES[e.t]; if (!d0 || !d0.boss || e.st === ST.DEAD) continue; const d = dist(px, pz, e.x, e.z); if (d < bd) { bd = d; best = e; } }
  return best;
}
export const flameInfo = () => (G.flame && G.flame.k ? FLAMES[G.flame.k] : null);
export { FORGE, FLAMES };
