// Biome gameplay: mining nodes, the sawmill, the tailor, fairy blessings, cold, biome creatures, weather + night events.
import { C, ITEMS, ANIMK } from './config.js';
import { G, Me, bus, toast, later, isHost } from './state.js';
import { W } from './world.js';
import { BIO, bioAt, bioW, inCave, BIO_NAME } from './biomes.js';
import { NODE_DEF } from './props2.js';
import { dist, TAU, clamp } from './util.js';
import * as phys from './phys.js';

let H = {};   // hooks from logic.js: emit, spawnItems, act
export function setBioHooks(h) { H = h; }

// ---------------------------------------------------------------- host: actions
export function handleBio(pid, p, a) {
  switch (a.a) {
    case 'mine': {
      const n = W.nodes[a.id]; if (!n || G.nodes.has(a.id) || dist(p.x, p.z, n.x, n.z) > 16) return true;
      n.hp = (n.hp ?? NODE_DEF[n.k].hp) - 1; H.emit({ e: 'fx', k: 'mine', x: n.x, z: n.z, c: n.k });
      if (n.hp <= 0) { n.hp = null; H.emit({ e: 'node', id: a.id, n: G.nights }); const d = NODE_DEF[n.k].drop; H.spawnItems(Math.random() < 0.45 ? [d, d] : [d], n.x, n.z, 2.5, 5, 2.5); }
      return true;
    }
    case 'saw': {
      const s = W.sawmill; if (!s || !(a.n > 0)) return true; const n = Math.min(30, a.n | 0);
      H.emit({ e: 'fx', k: 'saw', t: 1.2 + n * 0.25 });
      const out = { x: s.x + Math.cos(s.ry) * 12, z: s.z - Math.sin(s.ry) * 12 };
      later(1.0, () => H.spawnItems(Array(n).fill('plank'), out.x, out.z, 1, 4, 3));
      return true;
    }
    case 'bless': {
      const g = W.grove; if (!g) return true;
      H.emit({ e: 'fx', k: 'bless', x: p.x, z: p.z, pid });
      H.spawnItems(['fairy_dust'], g.x, g.z, 5, 7, 4);
      return true;
    }
  }
  return false;
}
// ---------------------------------------------------------------- events on every peer
export function applyBio(ev) {
  switch (ev.e) {
    case 'node': { G.nodes.set(ev.id, ev.n); const n = W.nodes[ev.id]; if (n && n.mesh) n.mesh.userData.setMined(true); if (n) { phys.removeCollider(n.col); n.col = null; } return true; }
    case 'nodes': for (const id of ev.list) { G.nodes.delete(id); const n = W.nodes[id]; if (n && n.mesh) { n.mesh.userData.setMined(false); if (!n.col) n.col = phys.addCircle(n.x, n.z, 1.8, 3, { cam: false }); } } return true;
    case 'wx': G.wx = ev.wx; G.evt = ev.evt; bus.emit('weather', ev); return true;
  }
  return false;
}
// dawn: regrow nodes, pick the day weather
export function bioDawn() {
  const back = []; for (const [id, n] of G.nodes) if (G.nights - n >= 2) back.push(id); if (back.length) H.emit({ e: 'nodes', list: back });
  const wx = G.day > 2 && Math.random() < 0.22 ? 'rain' : 'clear';
  H.emit({ e: 'wx', wx, evt: null });
}
// dusk: pick the night (weather + special event)
export function bioDusk() {
  const n = G.nights + 1; let evt = null, wx = 'clear';
  if (n >= 6 && n % 7 === 6) evt = 'blood';
  else if (n >= 4 && Math.random() < 0.12) evt = 'fog';
  else if (n >= 5 && Math.random() < 0.14) evt = 'meteor';
  if (evt !== 'blood' && n >= 3 && Math.random() < 0.16) wx = 'storm'; else if (Math.random() < 0.15) wx = 'rain';
  H.emit({ e: 'wx', wx, evt });
  if (evt === 'blood') H.emit({ e: 'msg', text: 'A Blood Moon rises. The forest is restless tonight...', cls: 'bad' });
  if (evt === 'fog') H.emit({ e: 'msg', text: 'A thick fog rolls in. Stay close to the light.', cls: 'bad' });
  if (evt === 'meteor') { H.emit({ e: 'msg', text: 'Meteor shower tonight! Look for shards where they land.', cls: 'gold' }); for (let i = 0; i < 6; i++) later(12 + i * (C.NIGHT_LEN - 25) / 6 + Math.random() * 6, meteor); }
}
function meteor() {
  if (!G.night) return;
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * TAU, r = 50 + Math.random() * Math.max(30, W.fogR - 80), x = Math.cos(a) * r, z = Math.sin(a) * r, q = { x, z };
    if (phys.resolve(q, 4, 0, 5)) continue;
    H.emit({ e: 'fx', k: 'meteor', x: +x.toFixed(1), z: +z.toFixed(1) });
    later(1.7, () => { H.emit({ e: 'fx', k: 'boom', x, z }); H.spawnItems(['meteor_shard', 'meteor_shard', Math.random() < 0.5 ? 'coal' : 'meteor_shard'], x, z, 1.5, 4, 1); });
    return;
  }
}
// fire burns faster in rain and storms
export const burnK = () => (G.wx === 'storm' ? 1.6 : G.wx === 'rain' ? 1.25 : 1);

// ---------------------------------------------------------------- host: biome creatures
function randIn(angle, w, r0, r1, pred) {
  for (let i = 0; i < 14; i++) {
    const a = angle + (Math.random() * 2 - 1) * w, r = r0 + Math.random() * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (r > W.fogR - 12) continue; if (pred && !pred(x, z)) continue;
    const q = { x, z }; if (phys.resolve(q, 3.5, 0, 5)) continue;
    let ok = true; for (const p of G.players.values()) if (dist(x, z, p.x, p.z) < 70) ok = false; if (ok) return { x, z };
  }
  return null;
}
export function bioPopulation(count, spawnEnt) {
  const AK = ANIMK[G.cfg.animals ?? 1], fr = W.fogR, wild = (e) => e.guard == null && !e.raid && !e.pet;
  if (fr > BIO.rMin + 20) {
    const isS = (x, z) => bioAt(x, z) === 'snow', isJ = (x, z) => bioAt(x, z) === 'jungle';
    if (count('arctic_fox') < 4 * AK) { const p = randIn(BIO.snowA, BIO.w * 0.85, BIO.rMin + 10, 620, isS); if (p) spawnEnt('arctic_fox', p.x, p.z); }
    if (fr > 300 && count('polar_bear', wild) < 2 * AK) { const p = randIn(BIO.snowA, BIO.w * 0.85, 290, 620, isS); if (p) spawnEnt('polar_bear', p.x, p.z); }
    if (count('jaguar', wild) < (fr > 400 ? 4 : 2) * AK) { const p = randIn(BIO.jungA, BIO.w * 0.85, BIO.rMin + 10, 620, isJ); if (p) spawnEnt('jaguar', p.x, p.z); }
  }
  if (fr > BIO.cMin + 20) { const isC = (x, z) => bioAt(x, z) === 'corrupt', n = (G.cfg.diff ?? 1) >= 2 ? 6 : 4; if (count('corrupt_wolf', wild) < n * AK) { const p = randIn(BIO.corrA, BIO.cw * 0.85, BIO.cMin + 10, 620, isC); if (p) spawnEnt('corrupt_wolf', p.x, p.z); } }
  // blood moon: more wolves roam
  if (G.night && G.evt === 'blood' && fr > 125 && count('wolf', wild) < 8) { const a = Math.random() * TAU, r = 90 + Math.random() * Math.max(10, fr - 110), x = Math.cos(a) * r, z = Math.sin(a) * r; let ok = true; for (const p of G.players.values()) if (dist(x, z, p.x, p.z) < 70) ok = false; if (ok) spawnEnt('wolf', x, z); }
  // cave crawlers live inside the domes
  for (const d of W.domes) {
    if (Math.hypot(d.x, d.z) > fr - 8) continue;
    if (count('crawler', (e) => e.dome === d.R) >= 3) continue;
    let near = false; for (const p of G.players.values()) if (dist(p.x, p.z, d.x, d.z) < 26) near = true; if (near) continue;
    const a = Math.random() * TAU, r = Math.random() * d.R * 0.5; spawnEnt('crawler', d.x + Math.cos(a) * r, d.z + Math.sin(a) * r, { dome: d.R, leash: d.R - 4, home: null });
  }
}

// ---------------------------------------------------------------- client: interactions
export function bioTargets(push, sackCount, removeFromSack, act) {
  const px = Me.x, pz = Me.z;
  const tl = W.tailor;
  if (tl) {
    const door = { x: tl.x + Math.sin(tl.ry) * 2, z: tl.z + Math.cos(tl.ry) * 2 }, acts = [];
    const bf = sackCount((t) => t === 'bunny_foot'), fx = sackCount((t) => t === 'fox_pelt'), wp = sackCount((t) => t === 'wolf_pelt'), pp = sackCount((t) => t === 'polar_pelt');
    acts.push({ label: 'Knit Beanie (2 Bunny Feet or 1 Fox Pelt)', fn: () => { if (bf >= 2) { removeFromSack((t) => t === 'bunny_foot'); removeFromSack((t) => t === 'bunny_foot'); } else if (fx >= 1) removeFromSack((t) => t === 'fox_pelt'); else return toast('Bring 2 Bunny Feet or a Fox Pelt in your sack', 'bad'); bus.emit('gotItem', 'beanie'); bus.emit('sfx', 'confirm'); } });
    acts.push({ label: 'Sew Fur Coat (2 Wolf Pelts or 1 Polar Pelt)', fn: () => { if (pp >= 1) removeFromSack((t) => t === 'polar_pelt'); else if (wp >= 2) { removeFromSack((t) => t === 'wolf_pelt'); removeFromSack((t) => t === 'wolf_pelt'); } else return toast('Bring 2 Wolf Pelts or a Polar Bear Pelt in your sack', 'bad'); bus.emit('gotItem', 'warm_coat'); bus.emit('sfx', 'confirm'); } });
    push('tailor', door.x, 4, door.z, 'Tailor', acts, 16);
  }
  const s = W.sawmill;
  if (s) { const n = sackCount((t) => t === 'log'); push('saw', s.x, 4, s.z, 'Sawmill', n ? [{ label: `Saw logs into planks (${n})`, fn: () => { let k = 0; while (removeFromSack((t) => t === 'log')) k++; act({ a: 'saw', n: k }); } }] : [{ label: 'Bring logs in your sack', fn: () => toast('Logs in your sack become Planks here. Planks give 3x wood at the grinder.') }], 14); }
  const g = W.grove;
  if (g) push('grove', g.x, 5, g.z, 'Fairy Fountain', Me.blessDay === G.day ? [{ label: 'Come back tomorrow', fn: () => toast('The fairies are resting. Come back tomorrow.') }] : [{ label: 'Ask for a blessing', fn: () => { Me.blessDay = G.day; act({ a: 'bless' }); } }], 14);
  void px; void pz;
}
// find a mineable node in front of the player
export function nodeInFront(px, pz, fx, fz, range) {
  let best = null, bd = 1e9;
  for (const n of W.nodes) { if (G.nodes.has(n.id)) continue; const dx = n.x - px, dz = n.z - pz, d = Math.hypot(dx, dz) - 1.8; if (d > range) continue; const dot = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1); if (dot < 0.2 && d > 1.5) continue; if (d < bd) { bd = d; best = n; } }
  return best;
}

// ---------------------------------------------------------------- client: cold + where am I
let lastBio = undefined, bioToastT = 0;
export function updateBioClient(dt, px, pz, inLightFn, hurtSelf) {
  const cave = inCave(px, pz), b = cave ? 'cave' : bioAt(px, pz);
  bioToastT -= dt;
  if (b !== lastBio) { if (b && BIO_NAME[b] && bioToastT <= 0) { bus.emit('bioEnter', b); bioToastT = 8; } lastBio = b; }
  // cold
  const w = bioW(px, pz).snow, warmGear = [...Me.hotbar, ...Me.bag].reduce((s, h) => s + (ITEMS[h]?.warm || 0), 0);
  if (Me.warm == null) Me.warm = 100;
  const nearHeat = inLightFn(px, pz);
  if (w > 0.4 && !nearHeat && !Me.down) Me.warm = Math.max(0, Me.warm - dt * (G.night ? 2.1 : 1.0) * (G.wx === 'storm' ? 1.3 : 1) * Math.max(0.08, 1 - warmGear));
  else Me.warm = Math.min(100, Me.warm + dt * (nearHeat ? 14 : 5));
  if (Me.warm <= 0 && !Me.down) hurtSelf(1.6 * dt);
  return { bio: b, cold: Me.warm < 100 && (w > 0.2 || Me.warm < 99) };
}
export { isHost };
