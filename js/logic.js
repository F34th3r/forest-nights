// Game rules. The host runs handle() for every player action and emits events; every peer applies events.
import { THREE, Builder, tex, leafMat } from './gfx.js';
import { C, ITEMS, RECIPES, BENCH_UP, ENEMIES, CHESTS, KIDS, CLASSES, BEDS, LOOTK } from './config.js';
import { G, Me, bus, toast, isHost, kidsSaved, bedCount, daysPerNight, saveProfile, later, diff, endless } from './state.js';
import { W, setTree, setFog, fallingTree, loc, addStatic } from './world.js';
import * as phys from './phys.js';
import * as PR from './props.js';
import { itemModel } from './items3d.js';
import { camera, P as PL } from './player.js';
import { spawnVis, removeVis, spawnEnt, packEnt, damageEnt, setEntHooks, hostUpdateEnts, hostPopulation, spawnRaid, spawnStalker, ST, safeR } from './ents.js';
import { mulberry32, weighted, dist, TAU, clamp, pick } from './util.js';
import { Avatar, nameTag } from './avatar.js';
import { handleBio, applyBio, bioDawn, bioDusk, burnK, setBioHooks } from './bioplay.js';
import { ANVIL_POS } from './extra.js';
import { isOwlNight, spawnOwl } from './bosses.js';
import { makeAnvilStation } from './props2.js';
import { lightFor } from './props3.js';
import * as C2 from './camp2.js';
import { FORGE, FLAMES } from './config.js';
import { peltSteps, PELT_POOL, traderComes, inZone, zoneOf, updatePeltTrader, peltWave } from './pelt.js';

let scene; export const fx = [];        // running visual effects: {update(dt) -> bool}
export const stations = {};             // fire, bench, grinder, board, trader npc...
export const net = { send: null, broadcast: null };

// ============================================================================ emit / apply
// Guests get a plain copy taken BEFORE the host applies the event: apply() attaches 3D objects and
// colliders to items/builds, and those must never go over the wire.
export function emit(ev) {
  let wire = null;
  if (net.broadcast) { try { wire = JSON.parse(JSON.stringify(ev)); } catch (e) { console.error('emit', e); } }
  apply(ev);
  if (wire) { try { net.broadcast(wire); } catch (e) { console.error('broadcast', e); } }
}
export function act(a) { if (isHost()) handle(G.myId, a); else if (net.send) net.send(a); }

function addItemVis(it, from) {
  const o = itemModel(it.t); o.position.set(it.x, it.y || 0, it.z); o.rotation.y = it.ry || 0; it.obj = o; scene.add(o);
  if (!it.shadowSet) { o.traverse((c) => { if (c.isMesh) c.castShadow = false; }); }
  if (from) { // pop out in an arc
    const sx = from.x, sz = from.z, sy = from.y ?? 2.5, ex = it.x, ez = it.z; let t = 0;
    fx.push({ update(dt) { t += dt / 0.42; const k = Math.min(1, t); o.position.set(sx + (ex - sx) * k, sy * (1 - k) + Math.sin(k * Math.PI) * 4.5, sz + (ez - sz) * k); o.rotation.y = (it.ry || 0) + (1 - k) * 5; return k < 1 && G.items.has(it.id); } });
  }
}
const CAMBLOCK = new Set(['wall', 'wood_wall', 'wall_window', 'wall_door', 'platform', 'pillar']);
function addBuildCol(b) {
  const box = PR.BUILD_BOX[b.t]; if (!box) return;
  const ry = b.ry || 0, cam = CAMBLOCK.has(b.t);
  if (Array.isArray(box[0])) b.col = box.map(([w, d, h, lx, lz, y0]) => { const q = loc(b, lx, lz); return phys.addBox(q.x, q.z, w, d, ry, h, { cam, tag: 'build', y0: y0 || 0 }); });
  else b.col = phys.addBox(b.x, b.z, box[0], box[1], ry, box[2], { cam, tag: 'build' });
}
const dropCol = (b) => { if (Array.isArray(b.col)) b.col.forEach((c) => phys.removeCollider(c)); else phys.removeCollider(b.col); b.col = null; };
function makeBuildVis(b) {
  const o = b.t === 'ptree' || b.t === 'sprout' ? plantedTree(b) : PR.makeBuild(b.t);
  o.position.set(b.x, 0, b.z); o.rotation.y = b.ry || 0; scene.add(o); b.obj = o;
  addBuildCol(b);
  const lt = lightFor(b.t); if (lt) { o.add(lt); b.glow = lt; }
  if (b.t === 'ptree') b.col = phys.addCircle(b.x, b.z, 1.2, 30, { tag: 'tree' });
  if (b.t === 'torch') { const f = PR.torchFlame(); f.position.y = 9.2; o.add(f); b.flame = f; const l = new THREE.PointLight(0xffa040, 0, 60, 1.7); l.position.y = 11; o.add(l); b.light = l; }
  if (b.t === 'farm') o.userData.setGrown && o.userData.setGrown(true);
}
let ptGeos;
function plantedTree(b) {
  ptGeos = ptGeos || PR.treeGeos();
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (b.t === 'sprout') { const s = itemModel('sapling'); s.scale.setScalar(1.3); g.add(s); return g; }
  const a = new THREE.Mesh(ptGeos.trunk, m), c = new THREE.Mesh(ptGeos.canB, leafMat); a.castShadow = c.castShadow = true; g.add(a, c); g.scale.set(0.3, 0.45, 0.3); return g;
}

export function apply(ev) {
  if (applyBio(ev)) return;
  switch (ev.e) {
    case 'item': { const it = ev.it; if (G.items.has(it.id)) break; G.items.set(it.id, it); addItemVis(it, ev.from); break; }
    case 'items': for (const it of ev.list) { if (!G.items.has(it.id)) { G.items.set(it.id, it); addItemVis(it, ev.from); } } break;
    case 'take': {
      const it = G.items.get(ev.id); if (!it) break;
      G.items.delete(ev.id); if (it.obj) scene.remove(it.obj);
      if (ev.by === G.myId) bus.emit('gotItem', it.t, ev.mode);
      else if (ev.by) bus.emit('sfxAt', 'pickup', it.x, it.z);
      break;
    }
    case 'cooked': { const it = G.items.get(ev.id); if (it) { scene.remove(it.obj); it.t = ev.t; addItemVis(it); bus.emit('sfxAt', 'sizzle', it.x, it.z); } break; }
    case 'fire': {
      const up = ev.level > G.fire.level; Object.assign(G.fire, { level: ev.level, xp: ev.xp, fuel: ev.fuel });
      { const lit = ev.fuel > 0, ud = stations.fire.userData; if (!up && ud.lit !== lit) { ud.lit = lit; ud.rebuild(ev.level, lit); } if (up) ud.lit = lit; }
      if (up) { setFog(C.FOG_R[ev.level]); stations.fire.userData.level = ev.level; stations.fire.userData.rebuild(ev.level, ev.fuel > 0); bus.emit('levelUp', ev.level); }
      if (ev.fed) bus.emit('sfxAt', 'fuel', 0, 0);
      break;
    }
    case 'bench': { Object.assign(G.bench, ev.b); stations.bench.userData.setCounts(G.bench.wood, G.bench.scrap); stations.bench.userData.setTier && stations.bench.userData.setTier(G.bench.tier); if (ev.tierUp) bus.emit('benchUp', G.bench.tier); if (ev.ground) { stations.grindT = 0.8; bus.emit('sfxAt', 'grind', stations.grinderPos.x, stations.grinderPos.z); } bus.emit('benchChanged'); break; }
    case 'unlock': G.unlocked[ev.k] = true; bus.emit('unlock', ev.k); break;
    case 'grant': if (ev.by === G.myId) bus.emit('grant', ev.id); break;
    case 'build': { const b = ev.b; if (G.builds.has(b.id)) break; G.builds.set(b.id, b); makeBuildVis(b); G.built[b.t] = (G.built[b.t] || 0) + 1; if (!ev.quiet) { bus.emit('sfxAt', 'build', b.x, b.z); bus.emit('built', b); } break; }
    case 'unbuild': { const b = G.builds.get(ev.id); if (b) { G.builds.delete(ev.id); scene.remove(b.obj); dropCol(b); G.built[b.t] = Math.max(0, (G.built[b.t] || 1) - 1); } break; }
    case 'bstate': { const b = G.builds.get(ev.id); if (b) { Object.assign(b, ev.s); if (ev.s.ry != null && b.obj) { b.obj.rotation.y = b.ry; if (b.t !== 'ptree') { dropCol(b); addBuildCol(b); } } if (b.t === 'farm' && b.obj.userData.setGrown) b.obj.userData.setGrown(!!b.grown); } break; }
    case 'treeHit': bus.emit('treeHit', ev.i, ev.b); break;
    case 'treeFall': {
      if (ev.b) { const b = G.builds.get(ev.b); if (b) { bus.emit('sfxAt', 'treefall', b.x, b.z); } break; }
      const t = W.trees[ev.i]; if (!t || !t.alive) break;
      setTree(ev.i, false); G.deadTrees.set(ev.i, ev.n); if (ev.by === G.myId) bus.emit('chopped'); fx.push(fallingTree(t, ev.dx, ev.dz)); bus.emit('sfxAt', 'treefall', t.x, t.z);
      break;
    }
    case 'treeGrow': for (const i of ev.list) { setTree(i, true); G.deadTrees.delete(i); } break;
    case 'ent': { const d = ev.d; if (G.ents.has(d.id)) break; const e = { ...d }; G.ents.set(e.id, e); spawnVis(e); break; }
    case 'entHit': { const e = G.ents.get(ev.id); if (e) { e.hp = ev.hp; e.flash = 0.16; bus.emit('sfxAt', ev.imm ? 'clang' : 'hit', e.x, e.z); if (ev.imm) bus.emit('floatText', e.x, 9, e.z, 'IMMUNE', '#cfd6dd'); } break; }
    case 'entSt': { const e = G.ents.get(ev.id); if (e) { e.st = ev.st; e.animT = 0; if (ev.st === ST.ATTACK) bus.emit('entAttack', e); } break; }
    case 'entDie': { const e = G.ents.get(ev.id); if (e) { e.st = ST.DEAD; e.hp = 0; e.deadT = 0; bus.emit('sfxAt', 'kill', e.x, e.z); if (ev.by === G.myId) Me.stats.kills++; bus.emit('entKilled', e, ev.by === G.myId); } break; }
    case 'entGone': { const e = G.ents.get(ev.id); if (e) { removeVis(e); G.ents.delete(ev.id); } break; }
    case 'entUp': { const e = G.ents.get(ev.id); if (e) Object.assign(e, ev.s); break; }
    case 'chest': { G.chestsOpen.add(ev.id); const c = W.chests[ev.id]; if (c && c.mesh) { c.openK = 0.001; bus.emit('sfxAt', 'chest', c.x, c.z); } break; }
    case 'bush': { G.bushes.set(ev.id, ev.n); const b = W.bushes[ev.id]; if (b && b.mesh) b.mesh.userData.setBerries(false); break; }
    case 'bushes': for (const id of ev.list) { G.bushes.delete(id); const b = W.bushes[id]; if (b && b.mesh) b.mesh.userData.setBerries(true); } break;
    case 'kid': {
      G.kids[ev.id] = ev.state; G.kidFound[ev.id] = true;
      const cg = W.cages.find((c) => c.id === ev.id);
      if (cg && ev.state >= 1) { cg.mesh.userData.setOpen(true); phys.removeCollider(cg.col); cg.col = null; }
      drawBoard();
      if (ev.state === 1) { toast(`${KIDS.find((k) => k.id === ev.id).name} is free! Bring them back to camp.`, 'good'); bus.emit('sfx', 'confirm'); }
      if (ev.state === 2 && !ev.quiet) { bus.emit('kidSaved', ev.id); }
      break;
    }
    case 'kidFound': G.kidFound[ev.id] = true; drawBoard(); break;
    case 'phase': {
      const wasNight = G.night; G.night = ev.night; G.t = ev.t || 0; G.nights = ev.nights; const oldDay = G.day; G.day = ev.day;
      if (ev.night && !wasNight) bus.emit('night', ev);
      if (!ev.night) bus.emit('day', { from: oldDay, to: ev.day, first: ev.first, skipped: ev.skipped });
      break;
    }
    case 'trader': G.traderDay = ev.on; if (W.trader.mesh) W.trader.mesh.userData.setOn(ev.on); if (!ev.quiet) toast(ev.on ? 'The Pelt Trader is waiting at the edge of camp.' : 'The Pelt Trader left for the night.', ev.on ? 'gold' : ''); break;
    case 'pelt': {
      G.pelt[ev.k] = ev.st;
      if (ev.fx && W.trader) { const q = zoneOf(W.trader); bus.emit('fx', { k: 'peltFx', x: q.x, z: q.z, c: ev.fx === 2 ? 0x6fe36a : 0xffd76a }); peltWave(W.trader.mesh); bus.emit('sfx', ev.fx === 2 ? 'confirm' : 'coin'); }
      if (ev.k === peltKey()) { bus.emit('peltState', ev.st, ev.fx); if (ev.fx === 2 && ev.st.i >= peltSteps(Me.cls).length) bus.emit('peltDone'); }
      break;
    }
    case 'pot': G.pot = ev.pot; bus.emit('sfxAt', 'plop', 0, 0); break;
    case 'hurt': if (ev.pid === G.myId) bus.emit('hurtMe', ev); else { const p = G.players.get(ev.pid); if (p && p.av) { p.av.hurtT = 0.2; bus.emit('sfxAt', 'hurt', p.x, p.z); } } break;
    case 'revive': if (ev.pid === G.myId) bus.emit('reviveMe', ev); break;
    case 'fx': bus.emit('fx', ev); break;
    case 'msg': toast(ev.text, ev.cls); break;
    case 'gems': if (!ev.pid || ev.pid === G.myId) { Me.diamonds += ev.n; saveProfile(); bus.emit('gems', ev.n); } break;
    case 'over': G.over = true; bus.emit('over'); break;
    case 'unover': G.over = false; bus.emit('unover'); break;
    case 'win': G.won = true; bus.emit('win'); break;
    case 'fort': G.strongholdClear = true; bus.emit('fortDown'); toast('The Cultist Stronghold has fallen. The Ruby Chest is yours!', 'gold'); break;
    case 'skip': G.skipNight = ev.on; break;
    case 'snap': loadSnap(ev.s); break;
    case 'anvil': G.anvil = { ...ev.a }; if (stations.anvil) stations.anvil.userData.setParts(G.anvil); if (ev.done) { toast('The Anvil is complete! You can forge weapons now.', 'gold'); bus.emit('sfx', 'levelup'); bus.emit('anvilDone'); } break;
    case 'flame': G.flame = ev.f; bus.emit('flame', ev.f); if (ev.f && ev.f.k) toast(`${FLAMES[ev.f.k].name}: ${FLAMES[ev.f.k].desc}`, 'gold'); break;
    case 'bossDead': G.bossDead[ev.t] = true; break;
  }
}
const DIRS = ['East', 'South-East', 'South', 'South-West', 'West', 'North-West', 'North', 'North-East'];
function drawBoard() {
  if (!stations.board) return;
  let next = KIDS.find((k) => G.kids[k.id] !== 2);
  stations.board.userData.draw(KIDS.map((k) => { const cg = W.cages.find((c) => c.id === k.id); const a = cg ? Math.atan2(cg.z, cg.x) : 0; return { name: k.name, color: k.color, saved: G.kids[k.id] === 2, found: G.kidFound[k.id] || (next && next.id === k.id), dir: next && next.id === k.id ? DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8] : null }; }));
  const n = KIDS.filter((k) => G.kids[k.id] === 2).length; (stations.kidTents || []).forEach((t, i) => { if (t.t.visible !== i < n) { t.t.visible = i < n; if (i < n && !t.col) { t.col = [-1, 1].map((sx) => phys.addBox(t.x + sx * 3 * Math.cos(t.ry), t.z - sx * 3 * Math.sin(t.ry), 1.4, 10, t.ry, 6)); } } });
}

// ============================================================================ host: action handlers
const rnd = Math.random;
const pkey = (p) => (p && (p.name || p.id)) || '?';
export const peltKey = () => Me.name || G.myId;
// host: player p hands over pelt t -> the trader offers three rewards
function peltGive(p, t) {
  if (!G.traderDay || !W.trader || !p) return false;
  const k = pkey(p), st = G.pelt[k] || { i: 0, offer: null, got: [] }, steps = peltSteps(p.cls);
  if (st.offer || st.i >= steps.length || steps[st.i] !== t) return false;
  const pool = [...PELT_POOL[t]]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  emit({ e: 'pelt', k, st: { i: st.i, offer: pool.slice(0, 3), got: [...(st.got || [])] }, fx: 1 });
  return true;
}
function newItem(t, x, z, extra) { return { id: G.nextId++, t, x: +x.toFixed(2), z: +z.toFixed(2), ry: +(rnd() * TAU).toFixed(2), ...extra }; }
function scatter(x, z, r0, r1) { for (let i = 0; i < 8; i++) { const a = rnd() * TAU, r = r0 + rnd() * (r1 - r0), p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; phys.resolve(p, 1, 0, 3); if (Math.hypot(p.x, p.z) < W.fogR - 4) return p; } return { x, z }; }
export function spawnItems(types, x, z, r0 = 3, r1 = 6, fromY = 2.5) {
  const list = types.map((t) => { const p = scatter(x, z, r0, r1); return newItem(t, p.x, p.z); });
  if (list.length) emit({ e: 'items', list, from: { x, z, y: fromY } });
  return list;
}
function feedFire(t) {
  const def = ITEMS[t]; if (!def || !def.fuel) return false;
  const f = G.fire; let { level, xp, fuel } = f;
  fuel = Math.min(C.FIRE_FUEL_MAX, fuel + def.fuel * 0.9);
  if (level < C.FIRE_MAX) { xp += def.fuel; while (level < C.FIRE_MAX && xp >= C.FIRE_XP[level]) { xp -= C.FIRE_XP[level]; level++; fuel = C.FIRE_FUEL_MAX; } if (level >= C.FIRE_MAX) xp = 0; }
  emit({ e: 'fire', level, xp: Math.round(xp), fuel: +fuel.toFixed(1), fed: 1 });
  return true;
}
function grind(t) {
  const def = ITEMS[t]; if (!def) return false;
  const b = { ...G.bench };
  if (def.wood) b.wood += def.wood; else if (def.scrap) b.scrap += def.scrap; else if (def.gem) b.gems += 1; else if (def.fgem) b.fgems += 1; else return false;
  emit({ e: 'bench', b, ground: 1 }); return true;
}
export function costFor(r, clsId) { const pc = CLASSES.find((c) => c.id === clsId) || {}, d = pc.discount; if (!d || !(d.all || (d.ids && d.ids.includes(r.id)) || (d.cats && d.cats.includes(r.cat)))) return r; const o = { ...r }; for (const k of ['w', 's']) if (o[k]) o[k] = Math.max(1, Math.round(o[k] * d.k)); return o; }
const canPay = (c, b = G.bench) => (b.wood >= (c.w || 0)) && (b.scrap >= (c.s || 0)) && (b.gems >= (c.g || 0)) && (b.fgems >= (c.f || 0));
const pay = (c) => ({ ...G.bench, wood: G.bench.wood - (c.w || 0), scrap: G.bench.scrap - (c.s || 0), gems: G.bench.gems - (c.g || 0), fgems: G.bench.fgems - (c.f || 0) });
export { canPay };

export function handle(pid, a) {
  const p = G.players.get(pid); if (!p) return;
  if (handleBio(pid, p, a)) return;
  switch (a.a) {
    case 'pick': { const it = G.items.get(a.id); if (it && dist(p.x, p.z, it.x, it.z) < C.REACH + 8) emit({ e: 'take', id: a.id, by: pid, mode: a.mode }); break; }
    case 'drop': {
      const ang = p.ry + (rnd() - 0.5) * 0.5, q = { x: p.x + Math.sin(ang) * (a.far ? 7 : 4.2), z: p.z + Math.cos(ang) * (a.far ? 7 : 4.2) };
      const def = ITEMS[a.t]; if (!def) break;
      const dFire = Math.hypot(q.x, q.z);
      if (def.fuel && dFire < 10.5) { feedFire(a.t); emit({ e: 'fx', k: 'toss', t: a.t, x: p.x, z: p.z, tx: 0, tz: 0 }); break; }
      if (def.kind === 'pelt' && W.trader && G.traderDay && inZone(W.trader, q.x, q.z) && peltGive(p, a.t)) { const z = zoneOf(W.trader); emit({ e: 'fx', k: 'toss', t: a.t, x: p.x, z: p.z, tx: z.x, tz: z.z }); break; }
      if ((def.wood || def.scrap || def.gem || def.fgem) && dist(q.x, q.z, stations.grinderPos.x, stations.grinderPos.z) < 8) { grind(a.t); emit({ e: 'fx', k: 'toss', t: a.t, x: p.x, z: p.z, tx: stations.grinderPos.x, tz: stations.grinderPos.z }); break; }
      phys.resolve(q, 0.8, 0, 3);
      const it = newItem(a.t, q.x, q.z); if (def.cook && dFire < 16) it.cookT = 6;
      emit({ e: 'item', it, from: { x: p.x, z: p.z, y: 3.5 } });
      break;
    }
    case 'fuel': feedFire(a.t); break;
    case 'cook': { const ang = rnd() * TAU, it = newItem(a.t, Math.cos(ang) * 8.4, Math.sin(ang) * 8.4, { cookT: 6 }); emit({ e: 'item', it, from: { x: p.x, z: p.z, y: 3.5 } }); break; }
    case 'grind': grind(a.t); break;
    case 'benchUp': { const c = BENCH_UP[G.bench.tier]; if (c && canPay(c)) emit({ e: 'bench', b: { ...pay(c), tier: G.bench.tier + 1 }, tierUp: 1 }); break; }
    case 'craft': {
      const r0 = RECIPES.find((x) => x.id === a.id); if (!r0) break; const r = costFor(r0, p.cls); if (r.tier > G.bench.tier || !canPay(r)) break;
      if (r.once && (G.unlocked[r.id] || G.built[r.id] || G.pending?.[r.id])) break;
      emit({ e: 'bench', b: pay(r) });
      if (r.give) { const bp = stations.benchPos; later(0.4, () => spawnItems([r.id], bp.x + Math.sin(bp.ry) * 6, bp.z + Math.cos(bp.ry) * 6, 1, 3, 4)); break; }
      if (r.place) { (G.pending = G.pending || {})[r.id] = r.once ? pid : 0; emit({ e: 'grant', by: pid, id: r.id }); }
      else emit({ e: 'unlock', k: r.id });
      break;
    }
    case 'place': {
      const b = { id: G.nextId++, t: a.t, x: +a.x.toFixed(2), z: +a.z.toFixed(2), ry: +a.ry.toFixed(2), by: pid };
      if (a.t === 'farm') b.grown = true;
      emit({ e: 'build', b }); if (G.pending) delete G.pending[a.t];
      break;
    }
    case 'chop': {
      if (a.b) { const b = G.builds.get(a.b); if (!b || b.t !== 'ptree') break; b.hp = (b.hp ?? 65) - a.dmg; if (b.hp <= 0) { emit({ e: 'treeFall', b: b.id }); emit({ e: 'unbuild', id: b.id }); spawnItems(['log', 'log', 'log'], b.x, b.z, 2, 5, 6); } else emit({ e: 'treeHit', b: b.id }); break; }
      const t = W.trees[a.i]; if (!t || !t.alive) break;
      t.hp -= a.dmg;
      if (t.hp <= 0) {
        const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1;
        emit({ e: 'treeFall', i: a.i, dx: dx / d, dz: dz / d, n: G.nights, by: pid });
        const cls = CLASSES.find((c) => c.id === p.cls) || {};
        const logs = (t.big ? 7 : 3) + (cls.logs && rnd() < cls.logs ? 1 : 0), drops = Array(logs).fill('log');
        if (rnd() < 0.3) drops.push('sapling'); if (rnd() < 0.06 + (cls.apples || 0)) drops.push('apple');
        spawnItems(drops, t.x + dx / d * 5, t.z + dz / d * 5, 1.5, 6.5, 7);
      } else emit({ e: 'treeHit', i: a.i });
      break;
    }
    case 'hit': { const e = G.ents.get(a.id); if (e) { damageEnt(e, a.dmg, pid, a.kx || 0, a.kz || 0); if (a.fx === 'frost') e.slowT = 3; if (a.stun && !ENEMIES[e.t]?.boss && e.hp > 0) e.stun = Math.max(e.stun || 0, a.stun); } break; }
    case 'chest': {
      const c = W.chests[a.id]; if (!c || G.chestsOpen.has(a.id)) break;
      if (c.tier === 'ruby' && W.stronghold && dist(c.x, c.z, W.stronghold.x, W.stronghold.z) < 5 && !G.strongholdClear) { emit({ e: 'msg', text: 'Sealed. Clear the stronghold first.', cls: 'bad' }); break; }
      emit({ e: 'chest', id: a.id });
      const def = CHESTS[c.tier], rng = mulberry32(G.seed * 7 + a.id * 131 + 5), n = def.n[0] + Math.floor(rng() * (def.n[1] - def.n[0] + 1)), loot = [];
      for (let i = 0; i < n; i++) loot.push(weighted(rng, def.loot));
      const pc = CLASSES.find((c) => c.id === p.cls) || {}; if (pc.gamble) { const r = rnd(); if (r < 0.25) loot.pop(); else if (r > 0.5) { loot.push(weighted(rng, def.loot)); if (r > 0.85) loot.push(weighted(rng, def.loot)); } }
      if (a.id === 0 && !loot.includes('old_flashlight')) loot[0] = 'old_flashlight';
      later(0.35, () => spawnItems(loot, c.x, c.z, 4, 7, 3));
      break;
    }
    case 'bush': { if (G.bushes.has(a.id)) break; const b = W.bushes[a.id]; if (!b) break; emit({ e: 'bush', id: a.id, n: G.nights }); spawnItems(['berry', 'berry', ...(rnd() < 0.5 ? ['berry'] : [])], b.x, b.z, 3, 5, 3); break; }
    case 'cage': {
      const cg = W.cages.find((c) => c.id === a.id); if (!cg || G.kids[a.id] !== 0) break;
      for (const e of G.ents.values()) if (e.guard === cg.idx && e.st !== ST.DEAD) { emit({ e: 'msg', text: 'Defeat the guards first!', cls: 'bad' }); return; }
      emit({ e: 'kid', id: a.id, state: 1, by: pid });
      for (const e of G.ents.values()) if (e.t === 'kid' && e.kid === a.id) { e.caged = false; e.follow = pid; }
      break;
    }
    case 'pot': {
      if (!G.built.crockpot || G.pot.length >= 3) break;
      const pot = [...G.pot, a.t]; emit({ e: 'pot', pot });
      if (pot.length >= 3) later(4.5, () => {
        const meat = G.pot.filter((t) => ITEMS[t].meat).length, b = [...G.builds.values()].find((x) => x.t === 'crockpot');
        emit({ e: 'pot', pot: [] }); if (b) spawnItems([meat >= 2 ? 'hearty_stew' : 'stew'], b.x, b.z, 4, 5.5, 5);
      });
      break;
    }
    case 'buy': { const s = W.shops[a.shop]; if (s && ITEMS[a.t]) spawnItems([a.t], s.x + Math.sin(s.ry) * 8, s.z + Math.cos(s.ry) * 8, 0.5, 2.5, 3.5); break; }
    case 'bio': { const b = [...G.builds.values()].find((x) => x.t === 'biofuel_maker'); if (b) spawnItems(['biofuel'], b.x, b.z, 4, 5.5, 4); break; }
    case 'peltGive': if (!peltGive(p, a.t) && ITEMS[a.t]) { const q = zoneOf(W.trader); emit({ e: 'item', it: newItem(a.t, q.x, q.z), from: { x: p.x, z: p.z, y: 3.5 } }); } break;
    case 'peltPick': {
      const k = pkey(p), st = G.pelt[k]; if (!st || !st.offer) break; const t = st.offer[a.k]; if (!t) break;
      const q = zoneOf(W.trader); spawnItems([t], q.x, q.z, 0.3, 1.4, 5);
      const ns = { i: st.i + 1, offer: null, got: [...(st.got || []), t] }; emit({ e: 'pelt', k, st: ns, fx: 2 });
      emit({ e: 'msg', text: `${p.name} traded with the Pelt Trader for a ${ITEMS[t].name}`, cls: 'gold' });
      break;
    }
    case 'revive': { const q = G.players.get(a.pid); if (q && q.down) emit({ e: 'revive', pid: a.pid, hp: a.hp || 40 }); break; }
    case 'selfRevive': { if (G.over) emit({ e: 'unover' }); emit({ e: 'revive', pid, hp: 70 }); emit({ e: 'msg', text: `${p.name} used a free revive`, cls: 'good' }); break; }
    case 'skip': if (G.built.time_machine && !G.night && !G.skipNight) { emit({ e: 'skip', on: true }); emit({ e: 'msg', text: 'The coming night will be skipped.', cls: 'gold' }); } break;
    case 'fx': emit({ e: 'fx', ...a.f, by: pid }); break;
    case 'found': if (!G.kidFound[a.id]) emit({ e: 'kidFound', id: a.id }); break;
    case 'gave': emit({ e: 'item', it: newItem(a.t, a.x, a.z), from: { x: p.x, z: p.z, y: 3.5 } }); break;
    case 'rotB': { const b = G.builds.get(a.id); if (b && RECIPES.find((r) => r.id === b.t && r.cat)) emit({ e: 'bstate', id: b.id, s: { ry: +(((b.ry || 0) + Math.PI / 2) % (Math.PI * 2)).toFixed(3) } }); break; }
    case 'moveB': { const b = G.builds.get(a.id); if (!b || !RECIPES.find((r) => r.id === b.t && r.cat)) break; emit({ e: 'unbuild', id: b.id }); emit({ e: 'grant', by: pid, id: b.t }); break; }
    case 'demolish': { const b = G.builds.get(a.id), r = b && RECIPES.find((x) => x.id === b.t && x.cat); if (!r) break; emit({ e: 'unbuild', id: b.id }); emit({ e: 'bench', b: { ...G.bench, wood: G.bench.wood + Math.floor((r.w || 0) / 2), scrap: G.bench.scrap + Math.floor((r.s || 0) / 2) } }); emit({ e: 'fx', k: 'poof', x: b.x, z: b.z }); break; }
    case 'tame': {
      const e = G.ents.get(a.id), def = e && ENEMIES[e.t], pc = CLASSES.find((c) => c.id === p.cls) || {};
      if (!e || !def || e.pet || e.st === ST.DEAD || def.boss || def.immortal || def.human || e.guard != null || dist(p.x, p.z, e.x, e.z) > 20) break;
      if (!def.passive && e.hp > e.maxHp * 0.5) { emit({ e: 'msg', text: `${def.name} is too wild. Hurt it first.`, cls: 'bad' }); break; }
      let mine = 0; for (const x of G.ents.values()) if (x.pet === pid && x.st !== ST.DEAD) mine++;
      if (mine >= (pc.pets || 2)) { emit({ e: 'msg', text: `${p.name} already has ${mine} pets.`, cls: 'bad' }); break; }
      e.pet = pid; e.petK = pc.petK || 1; e.tgt = null; e.windup = 0; e.hp = e.maxHp; e.st = ST.IDLE;
      emit({ e: 'entUp', id: e.id, s: { pet: pid, hp: e.hp } }); emit({ e: 'fx', k: 'tamed', x: e.x, z: e.z, pid }); emit({ e: 'msg', text: `${p.name} tamed a ${def.name}!`, cls: 'good' }); break;
    }
    case 'anvilPart': { if (!['front', 'back', 'base'].includes(a.part) || G.anvil[a.part]) { spawnItems(['anvil_' + a.part], ANVIL_POS.x, ANVIL_POS.z, 4, 6); break; } const an = { ...G.anvil, [a.part]: true }; emit({ e: 'anvil', a: an, done: an.front && an.back && an.base }); emit({ e: 'fx', k: 'toss', t: 'anvil_' + a.part, x: p.x, z: p.z, tx: ANVIL_POS.x, tz: ANVIL_POS.z }); break; }
    case 'forge': {
      const r = FORGE.find((f) => f.id === a.id), back = () => { if (a.used && a.used.length) spawnItems(a.used.filter((t) => ITEMS[t]), ANVIL_POS.x, ANVIL_POS.z, 4, 6); };
      if (!r || !(G.anvil.front && G.anvil.back && G.anvil.base) || !canPay({ w: r.w, s: r.s })) { back(); emit({ e: 'msg', text: 'The forge could not make that.', cls: 'bad' }); break; }
      emit({ e: 'bench', b: pay({ w: r.w, s: r.s }) }); emit({ e: 'fx', k: 'forge', x: ANVIL_POS.x, z: ANVIL_POS.z });
      later(1.2, () => spawnItems([r.id], ANVIL_POS.x, ANVIL_POS.z, 4, 5.5, 3)); break;
    }
    case 'offer': {
      const def = ITEMS[a.t]; if (!def || !def.offer || !FLAMES[def.offer]) break;
      emit({ e: 'fx', k: 'toss', t: a.t, x: p.x, z: p.z, tx: 0, tz: 0 });
      later(0.45, () => { emit({ e: 'flame', f: { k: def.offer, until: G.nights + 1, by: p.name } }); emit({ e: 'fx', k: 'offer', c: FLAMES[def.offer].color }); }); break;
    }
  }
}

// ============================================================================ host: simulation tick
let cookT = 0, saveT = 0, burnAcc = 0, fireSyncT = 0, overT = 0;
export function hostTick(dt) {
  if (G.over) return;
  // --- clock
  G.t += dt;
  const len = G.night ? C.NIGHT_LEN : C.DAY_LEN;
  if (G.t >= len) { if (G.night) startDay(true); else startNight(); }
  if (G.night && !G.stalkerOut && G.t > 6) { G.stalkerOut = true; spawnStalker(); }
  if (!G.night && !G.warned && G.raidTonight && G.t > C.DAY_LEN - 40) { G.warned = true; emit({ e: 'msg', text: 'Drums in the distance... cultists will attack tonight.', cls: 'bad' }); }
  // --- fire burns down
  const f = G.fire; burnAcc += dt * C.FIRE_BURN * (G.night ? 1.25 : 0.8) * burnK() * (G.flame && G.flame.k === 'frost' ? 0.5 : 1); fireSyncT += dt;
  if (burnAcc >= 1 || (fireSyncT > 4 && burnAcc > 0.2)) { const nf = Math.max(0, f.fuel - burnAcc); burnAcc = 0; fireSyncT = 0; if (nf !== f.fuel) { emit({ e: 'fire', level: f.level, xp: f.xp, fuel: +nf.toFixed(1) }); if (nf <= 0) emit({ e: 'msg', text: 'The campfire went out!', cls: 'bad' }); else if (nf < 15 && f.fuel >= 15) emit({ e: 'msg', text: 'The campfire is burning low.', cls: 'bad' }); } }
  // --- cooking next to the fire
  cookT += dt;
  if (cookT > 0.5) { for (const it of G.items.values()) if (it.cookT != null) { if (f.fuel <= 0) continue; it.cookT -= cookT; if (it.cookT <= 0) { it.cookT = null; const c = ITEMS[it.t].cook; if (c) emit({ e: 'cooked', id: it.id, t: c }); } } cookT = 0; }
  hostUpdateEnts(dt); hostPopulation(dt);
  // --- everyone down?
  let alive = 0, total = 0; for (const p of G.players.values()) { if (p.gone) continue; total++; if (!p.down) alive++; }
  if (total && !alive) { overT += dt; if (overT > 12) { overT = 0;
    if (endless()) { for (const p of G.players.values()) if (p.down && !p.gone) emit({ e: 'revive', pid: p.id, hp: 60, camp: 1 }); emit({ e: 'msg', text: 'Everyone fell... you wake up by the fire. The camp lives on.', cls: 'bad' }); }
    else emit({ e: 'over' }); } } else overT = 0;
  saveT += dt; if (saveT > 45) { saveT = 0; bus.emit('autosave'); }
}
function startNight() {
  if (G.skipNight) { emit({ e: 'skip', on: false }); G.nights++; startDay(true, true); return; }
  G.stalkerOut = false;
  emit({ e: 'phase', night: true, day: G.day, nights: G.nights, t: 0 });
  bioDusk();
  if (G.traderDay) emit({ e: 'trader', on: false });
  if (G.cfg.monster !== 0 && isOwlNight(G.nights + 1)) { emit({ e: 'msg', text: 'An enormous shape blots out the moon... The Night Owl hunts tonight!', cls: 'bad' }); later(18, () => { if (G.night && !G.over) spawnOwl(spawnEnt, safeR); }); }
  if (G.raidTonight) later(9, () => { if (G.night && !G.over) { const n = spawnRaid(); emit({ e: 'msg', text: `Cultist raid! ${n} of them are marching on the camp.`, cls: 'bad' }); emit({ e: 'fx', k: 'horn' }); } });
}
function startDay(fromNight, skipped) {
  if (fromNight && !skipped) G.nights++;
  const day = fromNight ? G.day + daysPerNight() : G.day;
  emit({ e: 'phase', night: false, day, nights: G.nights, t: 0, skipped });
  bioDawn();
  if (G.flame && G.flame.k && G.nights >= G.flame.until) { if (G.flame.k === 'gold') emit({ e: 'gems', n: 2 }); emit({ e: 'flame', f: null }); }
  G.warned = false; G.raidTonight = G.cfg.raids !== 0 && G.nights >= 2 && (G.nights + 1) % 3 === 0;
  // growth & production
  const grow = []; for (const [i, n] of G.deadTrees) if (G.nights - n >= 3) grow.push(i); if (grow.length) emit({ e: 'treeGrow', list: grow });
  const bb = []; for (const [id, n] of G.bushes) if (G.nights - n >= 2) bb.push(id); if (bb.length) emit({ e: 'bushes', list: bb });
  for (const it of [...G.items.values()]) if (it.t === 'sapling' && Math.hypot(it.x, it.z) > 16) { emit({ e: 'take', id: it.id }); emit({ e: 'build', b: { id: G.nextId++, t: 'ptree', x: it.x, z: it.z, ry: rnd() * TAU }, quiet: 1 }); }
  for (const e of G.ents.values()) if (e.pet && ENEMIES[e.t]?.passive && e.st !== ST.DEAD) spawnItems([rnd() < 0.5 ? 'carrot' : 'berry'], e.x, e.z, 1, 3, 2);
  for (const b of G.builds.values()) {
    if (b.t === 'farm') spawnItems(['carrot', 'carrot', ...(rnd() < 0.4 ? ['pumpkin'] : [])], b.x, b.z, 6.5, 8, 2);
    if (b.t === 'ammo_crate') spawnItems([pick(rnd, ['ammo_revolver', 'ammo_rifle', 'ammo_shotgun']), pick(rnd, ['ammo_revolver', 'ammo_rifle'])], b.x, b.z, 5, 6.5, 4);
    if (b.t === 'oil_drill') spawnItems(['oil'], b.x, b.z, 6, 7.5, 3);
    if (b.t === 'bunny_trap' && rnd() < 0.65) spawnItems(rnd() < 0.3 ? ['morsel', 'bunny_foot'] : ['morsel'], b.x, b.z, 3, 4.5, 2);
  }
  emit({ e: 'trader', on: traderComes(day) });
  // fallen players get back up at dawn
  for (const p of G.players.values()) if (p.down && !p.gone) emit({ e: 'revive', pid: p.id, hp: G.built.respawn_capsule ? 100 : 50, camp: 1 });
  // milestones
  if (fromNight) { const b0 = day - daysPerNight(); let fives = 0; for (let d2 = b0 + 1; d2 <= day; d2++) if (d2 % 5 === 0) fives++; if (fives) emit({ e: 'gems', n: fives }); }
  if (fromNight) { const before = day - daysPerNight(); for (const m of [10, 25, 50, 75]) if (before < m && day >= m) emit({ e: 'gems', n: m >= 50 ? 5 : 3 }); if (before < C.GOAL_DAY && day >= C.GOAL_DAY && !endless()) { emit({ e: 'gems', n: 20 }); emit({ e: 'win' }); } }
  bus.emit('autosave');
}

// ============================================================================ world setup (host creates dynamic content)
export function initLogic(sc) {
  scene = sc;
  setEntHooks({
    emit,
    hurt(pid, dmg, kind, sx, sz, extra) { emit({ e: 'hurt', pid, dmg: kind === 'stalker' ? dmg : Math.round(dmg * diff().dmg * (G.flame && G.flame.k === 'void' ? 1.2 : 1) * 10) / 10, kind, sx, sz, ...(extra || {}) }); },
    loot(e) {
      const def = ENEMIES[e.t], drops = [], killer = CLASSES.find((c) => c.id === (G.players.get(e.tgt) || {}).cls) || {};
      for (const [t, ch] of def.drops || []) if (rnd() < ch + (ITEMS[t] && ITEMS[t].kind === 'pelt' ? killer.pelts || 0 : 0)) drops.push(t);
      if (def.human && rnd() < 0.05) drops.push('diamond');
      if (G.evt === 'blood' && !def.passive) drops.push(rnd() < 0.5 ? 'coin_pile' : 'coin');
      if (G.flame && G.flame.k === 'void' && !def.passive) drops.push('coin_pile');
      if (drops.length) later(0.5, () => spawnItems(drops, e.x, e.z, 1, 3.5, 2));
    },
  });
  bus.on('kidHome', (e) => { if (G.kids[e.kid] === 2) return; e.sit = true; const i = KIDS.findIndex((k) => k.id === e.kid), a = 2.2 + i * 0.5; e.x = Math.cos(a) * 15; e.z = Math.sin(a) * 15; e.ry = Math.atan2(-e.x, -e.z); emit({ e: 'entUp', id: e.id, s: { sit: true, x: e.x, z: e.z, ry: e.ry } }); emit({ e: 'kid', id: e.kid, state: 2 }); emit({ e: 'gems', n: 5 }); });
  bus.on('fortClear', () => { if (!G.strongholdClear) { emit({ e: 'fort' }); spawnItems(['forest_gem', 'cultist_gem', 'cultist_gem'], W.stronghold.x, W.stronghold.z, 7, 10, 3); emit({ e: 'gems', n: 8 }); } });
  bus.on('hostFx', (f) => emit({ e: 'fx', ...f }));
  setBioHooks({ emit, spawnItems });
  bus.on('bossDown', (e) => { const n = ENEMIES[e.t].name; if (e.t !== 'owl') emit({ e: 'bossDead', t: e.t }); emit({ e: 'msg', text: `${n} has been defeated!`, cls: 'gold' }); emit({ e: 'gems', n: e.t === 'owl' ? 4 : 6 }); emit({ e: 'fx', k: 'bossDown', x: e.x, z: e.z }); });
}

// static scene pieces that every peer builds (camp, chests, bushes)
export function buildCamp() {
  stations.fire = PR.makeCampfire(); scene.add(stations.fire); phys.addCircle(0, 0, 4.2, 2.2, { cam: false });
  // crafting bench right behind the fire, the grinder pushed up against its left side (as in the original camp)
  const benchP = { x: -15, z: -13, ry: 0.75 }, grP = { x: benchP.x - 9.2 * Math.cos(benchP.ry), z: benchP.z + 9.2 * Math.sin(benchP.ry), ry: benchP.ry };
  stations.bench = C2.makeBench2(); stations.bench.position.set(benchP.x, 0, benchP.z); stations.bench.rotation.y = benchP.ry; scene.add(stations.bench); stations.benchPos = benchP; phys.addBox(benchP.x, benchP.z, 11, 4.8, benchP.ry, 3.6);
  stations.grinder = C2.makeGrinder2(); stations.grinder.position.set(grP.x, 0, grP.z); stations.grinder.rotation.y = grP.ry; scene.add(stations.grinder); stations.grinderPos = grP; phys.addBox(grP.x, grP.z, 7.4, 5.4, grP.ry, 3.2); stations.grindT = 0;
  stations.board = C2.makeBoard2(); stations.board.position.set(22, 0, -27); stations.board.rotation.y = -0.6; scene.add(stations.board); phys.addBox(22, -27, 15.6, 1.2, -0.6, 11);
  // the rescued kids' tents appear at the camp edge in rescue order: red, blue, yellow, purple
  stations.kidTents = [[30, 12, -1.9, 0xd9342b], [14, 31, -2.75, 0x2f63c8], [-12, 33, 2.8, 0xf2c230], [-30, 18, 2.1, 0x8a4fd0]].map(([x, z, ry, c]) => { const t = C2.makeKidTent(c); t.position.set(x, 0, z); t.rotation.y = ry; t.visible = false; scene.add(t); return { t, x, z, ry, col: null }; });
  drawBoard();
  // log seats + a couple of bedrolls by the fire
  [[11.5, 4, 0.4], [-4, 12, 1.9], [3, -12.5, -1.3], [-12, -1, 0.1]].forEach(([x, z, ry]) => { const l = itemModel('log'); l.position.set(x, 0, z); l.rotation.y = ry; l.scale.setScalar(1.15); scene.add(l); phys.addBox(x, z, 6, 1.9, ry, 1.9, { cam: false }); });
  for (const [x, z, ry, c] of [[9, 13, 2.3, 0xf08ac0], [13, -6, 0.9, 0xe76fa8]]) { const r = C2.makeBedroll(c); r.position.set(x, 0, z); r.rotation.y = ry; scene.add(r); }
  stations.lamps = [];
  for (const [k, x, z, ry, r] of [['woodpile', -24, -21, 0.65, 3.2], ['stump', -7, -25, 0, 1.6]]) { const o = PR.makeCampDecor(k); o.position.set(x, 0, z); o.rotation.y = ry; scene.add(o); phys.addCircle(x, z, r, 3, { cam: false }); }
  for (const c of W.chests) { c.mesh = PR.makeChest(c.tier); c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.ry; addStatic(c.mesh, c.x, c.z); c.openK = 0; c.mesh.userData.setOpen(0); phys.addBox(c.x, c.z, 4, 2.8, c.ry, 2.6, { cam: false }); }
  for (const b of W.bushes) { b.mesh = PR.makeBerryBush(); b.mesh.position.set(b.x, 0, b.z); addStatic(b.mesh, b.x, b.z); phys.addCircle(b.x, b.z, 2, 3, { cam: false }); }
  stations.anvil = makeAnvilStation(itemModel); stations.anvil.position.set(ANVIL_POS.x, 0, ANVIL_POS.z); stations.anvil.rotation.y = ANVIL_POS.ry; stations.anvil.userData.setParts(G.anvil || {}); scene.add(stations.anvil); phys.addCircle(ANVIL_POS.x, ANVIL_POS.z, 2.6, 3, { cam: false }); phys.addCircle(ANVIL_POS.x - 3.4 * Math.cos(ANVIL_POS.ry), ANVIL_POS.z + 3.4 * Math.sin(ANVIL_POS.ry), 1.6, 1.8, { cam: false });
  stations.fireLabel = { x: 0, y: 13, z: 0 };
}

// first-time world content (host only)
export function populateNewWorld() {
  const rng = mulberry32(G.seed + 99), list = [], put = (t, x, z) => { const p = { x, z }; phys.resolve(p, 1, 0, 3); list.push(newItem(t, p.x, p.z)); };
  // a little starting wood + coal by the fire (like the first-day camp)
  put('log', 8, 9); put('log', -9, 7); put('coal', 12.5, -6); put('sapling', -6, -11);
  // starter chest sits right at the camp edge
  const c0 = W.chests[0]; if (c0) { /* id 0 always contains a flashlight */ }
  const scrapPool = [['bolt', 30], ['sheet_metal', 22], ['broken_fan', 12], ['old_radio', 10], ['tyre', 10], ['metal_chair', 6], ['microwave', 5], ['washer', 3], ['engine', 2]];
  for (const cb of W.cabins) {
    const n = Math.round((3 + Math.floor(rng() * 3)) * LOOTK[G.cfg.loot ?? 1]);
    for (let i = 0; i < n; i++) { const q = loc(cb, (rng() - 0.5) * 16, (rng() - 0.5) * 12); put(rng() < 0.3 ? 'chair' : weighted(rng, scrapPool), q.x, q.z); }
    if (rng() < 0.7) { const q = loc(cb, 7, 4); put(rng() < 0.5 ? 'canister' : 'coal', q.x, q.z); }
    if (rng() < 0.35) { const q = loc(cb, 3, -5); put(weighted(rng, [['bandage', 5], ['ammo_revolver', 4], ['cake', 2], ['carrot', 3]]), q.x, q.z); }
  }
  for (const r of W.ruins) {
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) { const a = rng() * TAU, d = 4 + rng() * 6; put(r.car ? weighted(rng, [['tyre', 5], ['engine', 2], ['sheet_metal', 4], ['bolt', 4], ['canister', 2]]) : weighted(rng, scrapPool), r.x + Math.cos(a) * d, r.z + Math.sin(a) * d); }
    if (rng() < 0.5) put('coal', r.x + 6, r.z - 5);
  }
  for (const s of W.barns) {
    for (let i = 0; i < 6; i++) { const q = loc(s, (rng() - 0.3) * 20, (rng() - 0.5) * 16); put(weighted(rng, [['pumpkin', 5], ['carrot', 5], ['apple', 4], ['chair', 3], ['coal', 3], ['sapling', 3], ['canister', 2], ['tyre', 1]]), q.x, q.z); }
    const q = loc(s, 6, 4); put('canister', q.x, q.z);
  }
  for (const s of W.sheds) {
    for (let i = 0; i < 4; i++) { const q = loc(s, (rng() - 0.5) * 9, 0.5 + rng() * 6); put(weighted(rng, [['bolt', 6], ['sheet_metal', 5], ['broken_fan', 3], ['old_radio', 3], ['metal_chair', 2], ['microwave', 2], ['bandage', 2], ['ammo_revolver', 2]]), q.x, q.z); }
  }
  for (const s of W.towers) { put(rng() < 0.5 ? 'ammo_rifle' : 'ammo_revolver', s.x + 3, s.z - 2); put('bandage', s.x - 3, s.z + 2); }
  for (const s of W.wells) { put('coal', s.x + 5, s.z + 2); if (rng() < 0.5) put('bolt', s.x - 5, s.z - 3); }
  // loose things in the woods
  for (let i = 0, nLoose = Math.round(150 * LOOTK[G.cfg.loot ?? 1]); i < nLoose; i++) {
    const a = rng() * TAU, r = 36 + Math.pow(rng(), 0.7) * (C.MAP_R - 60), x = Math.cos(a) * r, z = Math.sin(a) * r;
    put(weighted(rng, [['coal', 20], ['bolt', 16], ['sheet_metal', 10], ['sapling', 8], ['carrot', 10], ['berry', 6], ['canister', 5], ['chair', 5], ['broken_fan', 5], ['tyre', 4], ['oil', r > 300 ? 3 : 0.3], ['apple', 6], ['pumpkin', 3], ['bandage', 2]]), x, z);
  }
  for (const cc of W.cultCamps) { put('coal', cc.x + 4, cc.z - 6); put(cc.tier ? 'canister' : 'coal', cc.x - 6, cc.z + 3); if (cc.tier === 2) put('cultist_gem', cc.x - 3, cc.z - 3); }
  emit({ e: 'items', list });
  G.raidTonight = false;
}

// ============================================================================ snapshots (join + save)
export function makeSnap() {
  return {
    cfg: G.cfg, seed: G.seed, day: G.day, t: G.t, night: G.night, nights: G.nights, fire: G.fire, bench: G.bench, unlocked: G.unlocked, kids: G.kids, kidFound: G.kidFound, traderDay: G.traderDay, pot: G.pot, nextId: G.nextId, strongholdClear: G.strongholdClear, skipNight: G.skipNight,
    items: [...G.items.values()].map((i) => ({ id: i.id, t: i.t, x: i.x, z: i.z, ry: i.ry, cookT: i.cookT })),
    builds: [...G.builds.values()].map((b) => ({ id: b.id, t: b.t, x: b.x, z: b.z, ry: b.ry, grown: b.grown })),
    ents: [...G.ents.values()].filter((e) => e.st !== ST.DEAD).map(packEnt),
    chests: [...G.chestsOpen], bushes: [...G.bushes], dead: [...G.deadTrees], nodes: [...G.nodes], wx: G.wx, evt: G.evt, anvil: G.anvil, flame: G.flame, bossDead: G.bossDead, pelt: G.pelt,
  };
}
export function loadSnap(s) {
  const step = (name, fn) => { try { fn(); } catch (e) { console.error('sync ' + name, e); toast('Sync problem (' + name + '): ' + (e && e.message), 'bad'); } };
  Object.assign(G, { day: s.day, t: s.t, night: s.night, nights: s.nights, traderDay: s.traderDay, pot: s.pot || [], nextId: Math.max(G.nextId, s.nextId || 1), strongholdClear: s.strongholdClear, skipNight: s.skipNight });
  step('fire', () => { apply({ e: 'fire', ...s.fire }); setFog(C.FOG_R[s.fire.level], true); });
  step('items', () => apply({ e: 'items', list: s.items || [] }));
  step('bench', () => apply({ e: 'bench', b: s.bench }));
  step('unlocks', () => { for (const k in (s.unlocked || {})) apply({ e: 'unlock', k }); });
  step('trees', () => { for (const [i, n] of s.dead || []) { setTree(i, false); G.deadTrees.set(i, n); } });
  step('chests', () => { for (const id of s.chests || []) { G.chestsOpen.add(id); const c = W.chests[id]; if (c && c.mesh) { c.openK = 1; c.mesh.userData.setOpen(1); } } });
  step('bushes', () => { for (const [id, n] of s.bushes || []) { G.bushes.set(id, n); const b = W.bushes[id]; if (b && b.mesh) b.mesh.userData.setBerries(false); } });
  step('builds', () => { for (const b of s.builds || []) apply({ e: 'build', b, quiet: 1 }); });
  step('creatures', () => { for (const d of s.ents || []) apply({ e: 'ent', d }); });
  step('kids', () => { for (const k of KIDS) { G.kidFound[k.id] = (s.kidFound || {})[k.id]; if ((s.kids || {})[k.id]) apply({ e: 'kid', id: k.id, state: s.kids[k.id], quiet: 1 }); } });
  step('trader', () => { G.pelt = { ...(s.pelt || {}) }; apply({ e: 'trader', on: s.traderDay, quiet: 1 }); });
  step('anvil', () => { apply({ e: 'anvil', a: s.anvil || {} }); G.flame = s.flame || null; bus.emit('flame', G.flame); G.bossDead = { ...(s.bossDead || {}) }; });
  step('biomes', () => { for (const [id, n] of s.nodes || []) apply({ e: 'node', id, n }); apply({ e: 'wx', wx: s.wx || 'clear', evt: s.evt || null }); });
  bus.emit('phaseSync');
}
// after loading a save the host has to rebuild its private AI fields
export function rehostEnts() {
  for (const e of G.ents.values()) { e.home = { x: e.x, z: e.z }; e.think = 0; e.atkT = 0; e.stun = 0; e.wanderT = 0; e.stuck = 0; e.fleeT = 0; if (e.t === 'kid') { e.caged = G.kids[e.kid] === 0; if (G.kids[e.kid] === 2) e.sit = true; } }
  for (const cg of W.cages) cg.spawned = Math.hypot(cg.x, cg.z) < W.fogR - 4;
  for (const cc of W.cultCamps) cc.spawnDay = Math.hypot(cc.x, cc.z) < W.fogR - 6 ? G.day : null;
  if (W.stronghold) W.stronghold.spawned = Math.hypot(W.stronghold.x, W.stronghold.z) < W.fogR - 10;
  // guards that were alive are restored from the snapshot without their guard index: treat nearby hostiles as guards again
  for (const e of G.ents.values()) if (ENEMIES[e.t] && !ENEMIES[e.t].passive && e.t !== 'stalker') for (const cg of W.cages) if (dist(e.x, e.z, cg.x, cg.z) < 40) { e.guard = cg.idx; e.leash = 95; }
}

// ============================================================================ per-frame visuals shared by all peers
export function updateLogicVisuals(dt, t, cam) {
  for (let i = fx.length - 1; i >= 0; i--) if (!fx[i].update(dt)) fx.splice(i, 1);
  const f = G.fire; stations.fire.userData.update(dt, t, clamp(f.fuel / 60, 0, 1) * (f.fuel > 0 ? 1 : 0), G.night, camera);
  for (const l of stations.lamps || []) l.material.opacity = G.night ? 0.85 : 0.25;
  if (stations.grindT > 0) stations.grindT -= dt; stations.grinder.userData.update(dt, stations.grindT > 0);
  for (const c of W.chests) if (c.openK > 0 && c.openK < 1) { c.openK = Math.min(1, c.openK + dt * 3); c.mesh.userData.setOpen(c.openK); }
  if (W.trader && W.trader.mesh) updatePeltTrader(W.trader.mesh, dt, PL.pos, G.pelt[peltKey()], peltSteps(Me.cls));
  for (const n of W.npcs || []) if (Math.hypot(n.root.position.x - cam.x, n.root.position.z - cam.z) < 120) n.update(dt, { speed: 0, onGround: true });
  for (const b of G.builds.values()) { if (b.flame) { b.flame.userData.update(t); b.light.intensity = G.night ? 320 : 60; } if (b.glow) b.glow.material.opacity = G.night ? 0.9 : 0.12; }
  // distance culling for loose items
  for (const it of G.items.values()) if (it.obj) it.obj.visible = Math.abs(it.x - cam.x) < 130 && Math.abs(it.z - cam.z) < 130 && Math.hypot(it.x, it.z) < W.fogShown + 2;
}
