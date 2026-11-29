// Procedural forest: deterministic from a seed so every player builds the same world.
import { THREE, mat, tex, vcMat, leafMat, trunkMat } from './gfx.js';
import { patchFireLight } from './shaders.js';
import { Avatar } from './avatar.js';
import { C, KIDS, TREEK } from './config.js';
import { mulberry32, fbm, dist, clamp, TAU } from './util.js';
import * as phys from './phys.js';
import * as P from './props.js';
import { biomeTreeGeos } from './props2.js';
import { makeCabin2, makeBarn2, makeShed2, makeTower2, makeCave } from './camp2.js';
import { makePeltTrader } from './pelt.js';
import { initBio, genBiomes, treesForBiomes, buildBiomes, bindWorld, bioAt, CANOPY } from './biomes.js';

export const W = {
  seed: 1, trees: [], chunks: new Map(), clear: [], cabins: [], chests: [], bushes: [], ponds: [], cages: [], cultCamps: [], ruins: [], barns: [], sheds: [], towers: [], wells: [], shops: [],
  stronghold: null, trader: null, fogR: C.FOG_R[1], fogShown: C.FOG_R[1], scene: null,
};
const CH = 128;
const ckey = (x, z) => Math.floor(x / CH) + ',' + Math.floor(z / CH);
let geos, fogWall, fogRing, treeMat, dummy = new THREE.Object3D();

function chunkAt(x, z) {
  const k = ckey(x, z); let c = W.chunks.get(k);
  if (!c) { const [cx, cz] = k.split(',').map(Number); c = { k, cx: (cx + 0.5) * CH, cz: (cz + 0.5) * CH, trees: [], group: new THREE.Group(), built: false }; W.chunks.set(k, c); if (W.scene && W.built) buildChunk(c); }
  return c;
}
export const trunkW = (t) => (t.type === 1 || t.type === 3 ? 0.55 : t.type === 4 ? 0.75 : t.type === 5 ? 0.6 : 1);
export const trunkR = (t) => 2.6 * t.s * trunkW(t);
export function addStatic(o, x, z) { chunkAt(x, z).group.add(o); return o; }
function tooClose(x, z, r) { for (const c of W.clear) if (dist(x, z, c.x, c.z) < r + c.r) return true; return false; }
function place(rng, rmin, rmax, cr, tries = 60, angle = null) {
  for (let i = 0; i < tries; i++) {
    const a = angle != null ? angle + (rng() - 0.5) * 0.5 : rng() * TAU, r = rmin + rng() * (rmax - rmin);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) + cr > C.MAP_R - 12) continue;
    if (!tooClose(x, z, cr + 6)) { W.clear.push({ x, z, r: cr }); return { x, z, a }; }
  }
  return null;
}
export const loc = (s, lx, lz) => ({ x: s.x + lx * Math.cos(s.ry) + lz * Math.sin(s.ry), z: s.z - lx * Math.sin(s.ry) + lz * Math.cos(s.ry) });

export function generate(seed, cfg = {}) {
  const treeK = TREEK[cfg.trees ?? 1];
  const rng = mulberry32(seed);
  Object.assign(W, { seed, trees: [], clear: [], cabins: [], chests: [], bushes: [], ponds: [], cages: [], cultCamps: [], ruins: [], barns: [], sheds: [], towers: [], wells: [], shops: [], stronghold: null });
  W.chunks = new Map();
  W.clear.push({ x: 0, z: 0, r: C.CAMP_R });
  let chestId = 0;
  const chest = (x, z, tier, ry = rng() * TAU) => { W.chests.push({ id: chestId++, x, z, ry, tier }); };

  // --- missing kids, spread around the compass
  const base = rng() * TAU;
  KIDS.forEach((k, i) => {
    const p = place(rng, k.r - 14, k.r + 14, 26, 80, base + i * (TAU / 4) + 0.6) || { x: Math.cos(base + i * 1.6) * k.r, z: Math.sin(base + i * 1.6) * k.r };
    W.cages.push({ id: k.id, idx: i, x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z), def: k });
  });
  // --- cultist stronghold far out
  { const p = place(rng, 500, 560, 62, 200, base + 2.4); if (p) { W.stronghold = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) }; chest(p.x, p.z, 'ruby', W.stronghold.ry); } }
  // --- cabins (rings: 2 close, then spreading out)
  const cabinRings = [[62, 96], [70, 100], [115, 170], [120, 170], [185, 255], [190, 260], [200, 260], [280, 355], [285, 360], [290, 360], [380, 470], [385, 470], [390, 470], [490, 600], [495, 600], [500, 600]];
  cabinRings.forEach(([a, b], i) => {
    const p = place(rng, a, b, 19); if (!p) return;
    const c = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) * 1.2, v: i };
    W.cabins.push(c);
    const cp = loc(c, -5.5 + rng() * 2, -4.5);
    chest(cp.x, cp.z, a < 110 ? 'common' : a < 270 ? (rng() < 0.6 ? 'good' : 'common') : (rng() < 0.35 ? 'gold' : 'good'), c.ry);
  });
  // --- barns, tool sheds, watchtowers, wells
  for (const [a, b] of [[150, 230], [250, 340], [360, 460], [480, 600]]) { const p = place(rng, a, b, 24); if (!p) continue; const s = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) }; W.barns.push(s); const cp = loc(s, 9, -7); chest(cp.x, cp.z, a < 300 ? 'good' : 'gold', s.ry); }
  for (const [a, b] of [[64, 100], [120, 175], [190, 260], [280, 360], [380, 470], [490, 610]]) { const p = place(rng, a, b, 12); if (!p) continue; const s = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) * 1.6 }; W.sheds.push(s); if (a > 100) { const cp = loc(s, 4.5, 1.5); chest(cp.x, cp.z, a < 270 ? 'common' : 'good', s.ry); } }
  for (const [a, b] of [[112, 170], [200, 262], [290, 360], [390, 475], [500, 610]]) { const p = place(rng, a, b, 9); if (!p) continue; const s = { x: p.x, z: p.z, ry: rng() * TAU }; W.towers.push(s); chest(p.x, p.z, a < 270 ? 'good' : 'gold', s.ry); }
  for (const [a, b] of [[60, 100], [130, 175], [200, 262], [290, 360], [390, 475], [500, 610]]) { const p = place(rng, a, b, 6); if (p) W.wells.push({ x: p.x, z: p.z, ry: rng() * TAU }); }
  // --- newer worlds (gen 2): markets, more cabins, sheds and barns
  if ((cfg.gen || 1) >= 2) {
    for (const [a, b] of [[130, 200], [300, 390], [460, 560]]) { const p = place(rng, a, b, 16); if (p) W.shops.push({ kind: 'market', x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) * 0.6 }); }
    for (const [a, b] of [[80, 120], [140, 200], [210, 280], [300, 370], [400, 480], [520, 610]]) {
      const p = place(rng, a, b, 19); if (!p) continue; const c = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) * 1.2, v: W.cabins.length };
      W.cabins.push(c); const cp = loc(c, -5.5 + rng() * 2, -4.5); chest(cp.x, cp.z, a < 150 ? 'common' : a < 300 ? 'good' : (rng() < 0.4 ? 'gold' : 'good'), c.ry);
    }
    for (const [a, b] of [[100, 160], [230, 300], [330, 420]]) { const p = place(rng, a, b, 12); if (!p) continue; const s2 = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) * 1.6 }; W.sheds.push(s2); const cp = loc(s2, 4.5, 1.5); chest(cp.x, cp.z, 'good', s2.ry); }
    for (const [a, b] of [[260, 340], [420, 520]]) { const p = place(rng, a, b, 24); if (!p) continue; const s2 = { x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) + (rng() - 0.5) }; W.barns.push(s2); const cp = loc(s2, 9, -7); chest(cp.x, cp.z, 'gold', s2.ry); }
  }
  // the tool trader always stands at the camp edge (inside the camp clearing, so older worlds keep their layout)
  W.shops.unshift({ kind: 'tools', x: 3, z: -42, ry: Math.atan2(-3, 42) });
  // --- cultist camps
  for (const [a, b] of [[150, 200], [230, 290], [300, 360], [370, 440], [450, 520], [540, 610], [400, 600]]) {
    const p = place(rng, a, b, 24); if (!p) continue;
    const cc = { x: p.x, z: p.z, ry: rng() * TAU, tier: a < 280 ? 0 : a < 440 ? 1 : 2 };
    W.cultCamps.push(cc); chest(p.x + 6, p.z + 5, a < 280 ? 'good' : 'gold');
  }
  // --- ruins + wrecks (scrap)
  for (let i = 0; i < 16; i++) { const p = place(rng, 60 + i * 30, 130 + i * 32, 12); if (p) W.ruins.push({ x: p.x, z: p.z, ry: rng() * TAU, car: i % 3 === 1 }); }
  // --- ponds
  for (let i = 0; i < 7; i++) { const r = 12 + rng() * 9, p = place(rng, 75 + i * 70, 150 + i * 75, r + 3); if (p) W.ponds.push({ x: p.x, z: p.z, r }); }
  // --- loose chests in small clearings
  const loose = [[58, 100, 'common'], [60, 100, 'common'], [70, 100, 'common'], [110, 170, 'common'], [115, 170, 'common'], [120, 172, 'good'], [180, 260, 'common'], [185, 260, 'good'], [190, 260, 'good'], [195, 262, 'common'],
    [270, 360, 'good'], [275, 360, 'good'], [280, 360, 'gold'], [285, 362, 'common'], [370, 475, 'good'], [375, 475, 'gold'], [380, 475, 'gold'], [385, 478, 'good'], [485, 620, 'gold'], [490, 620, 'gold'], [495, 620, 'good'], [500, 625, 'ruby'], [505, 625, 'gold']];
  for (const [a, b, t] of loose) { const p = place(rng, a, b, 7); if (p) chest(p.x, p.z, t); }
  // --- trader spot right at the camp edge
  { const a0 = rng() * TAU, R = C.CAMP_R + 16, things = [...W.cabins, ...W.sheds, ...W.barns, ...W.shops, ...W.ponds, ...W.ruins, { x: -22, z: 20 }];
    let a = a0, best = -1; for (let k = 0; k < 24; k++) { const b = a0 + k * TAU / 24, x = Math.cos(b) * R, z = Math.sin(b) * R; let m = 1e9; for (const t of things) m = Math.min(m, Math.hypot(t.x - x, t.z - z) - (t.r || 0)); if (m > best + 0.01) { best = m; a = b; } if (m > 40) break; }
    W.trader = { x: Math.cos(a) * (C.CAMP_R + 16), z: Math.sin(a) * (C.CAMP_R + 16), ry: Math.atan2(-Math.cos(a), -Math.sin(a)) }; W.clear.push({ x: W.trader.x, z: W.trader.z, r: 12 }); }
  // --- berry bushes
  for (let i = 0; i < 70; i++) { const p = place(rng, 50, C.MAP_R - 20, 3.5, 10); if (p) W.bushes.push({ id: i, x: p.x, z: p.z }); }

  // --- trees: jittered grid thinned by noise
  const S = 12.5, n = Math.ceil(C.MAP_R / S);
  for (let gx = -n; gx <= n; gx++) for (let gz = -n; gz <= n; gz++) {
    const x = gx * S + (rng() - 0.5) * S * 0.8, z = gz * S + (rng() - 0.5) * S * 0.8, r = Math.hypot(x, z);
    const dens = fbm(x * 0.012 + 40, z * 0.012 - 13, seed, 3);
    const keep = rng();
    if (r > C.MAP_R - 6 || r < C.CAMP_R + 4) continue;
    if (keep > (0.3 + dens * 0.9) * treeK) continue;
    if (tooClose(x, z, 2.5)) continue;
    const big = rng() < 0.08 && r > 120;
    W.trees.push({ i: W.trees.length, x, z, r, type: big ? 2 : (rng() < 0.55 ? 0 : 1), s: big ? 1.55 + rng() * 0.25 : 0.82 + rng() * 0.36, ry: rng() * TAU, alive: true, hp: big ? 195 : 65, big });
  }
  // biomes, caverns, sawmill (own random stream: the layout above stays the same as in older versions)
  initBio(seed, cfg); genBiomes(W, place, chest, seed); treesForBiomes(W); bindWorld(W);
  // decoration seeds (rocks / bushes / grass) are derived per chunk on demand from the same seed
  return W;
}

// ---------------------------------------------------------------------------- scene
export function buildWorld(scene) {
  W.scene = scene; W.built = false;
  phys.clearPhys();
  if (!geos) { const g0 = P.treeGeos(); geos = { ...g0, canS: g0.canSnow, ...biomeTreeGeos() }; }
  treeMat = treeMat || vcMat;
  // ground
  const gs = (C.MAP_R + 700) * 2, gt = tex.grass.clone(); gt.needsUpdate = true; gt.repeat.set(gs / 34, gs / 34);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gs, gs), patchFireLight(new THREE.MeshLambertMaterial({ map: gt }), true));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground'; scene.add(ground);
  W.ground = ground;
  // camp dirt patch

  // fog wall + cover ring
  const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true);
  fogWall = new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ color: 0xbfc5cc, alphaMap: tex.fogwall, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  fogWall.renderOrder = 5; scene.add(fogWall);
  fogRing = new THREE.Mesh(new THREE.RingGeometry(1, 6, 48, 1), new THREE.MeshBasicMaterial({ color: 0xbfc5cc, fog: false }));
  fogRing.rotation.x = -Math.PI / 2; fogRing.position.y = 0.3; scene.add(fogRing);

  // chunks
  for (const t of W.trees) {
    const c = chunkAt(t.x, t.z);
    t.chunk = c; c.trees.push(t);
    if (!t.gone) t.col = phys.addCircle(t.x, t.z, trunkR(t), 40, { tag: 'tree' });
  }
  for (const c of W.chunks.values()) buildChunk(c);
  W.built = true;

  // structures
  const add = (o, s, y = 0) => { o.position.set(s.x, y, s.z); o.rotation.y = s.ry || 0; addStatic(o, s.x, s.z); return o; };
  for (const c of W.cabins) {
    const m = add(makeCabin2(c.v), c); c.mesh = m;
    const { W: w, D: d, H: h, T: t } = m.userData.size;
    const wl = (lx, lz, ww, dd) => { const p = loc(c, lx, lz); phys.addBox(p.x, p.z, ww, dd, c.ry, h); };
    wl(0, -d / 2, w, t); wl(-(w + 6) / 4, d / 2, (w - 6) / 2, t); wl((w + 6) / 4, d / 2, (w - 6) / 2, t); wl(-w / 2, 0, t, d); wl(w / 2, 0, t, d);
    const pz = m.userData.size.porch, q = loc(c, 0, pz); phys.addBox(q.x, q.z, w + 2, 7, c.ry, 1.0, { cam: false });
    for (const [lx, lz, bw, bd, bh] of [[7.6, 1.6, 4.4, 8, 2.6], [2, -2, 5, 3, 3.2], [7.5, -7.9, 5, 1.6, 6.8], [-8.6, 5.6, 3, 2.6, 4]]) { const p = loc(c, lx, lz); phys.addBox(p.x, p.z, bw, bd, c.ry, bh, { cam: false }); }
    for (const lx of [-w / 2 - 0.6, -w / 4, w / 4, w / 2 + 0.6]) { const p = loc(c, lx, pz + 3.1); phys.addCircle(p.x, p.z, 0.5, 9, { cam: false }); }
  }
  for (const r of W.ruins) {
    if (r.car) { add(P.makeCarWreck([0x8a3b2a, 0x3b6a8a, 0x6a6a3b][r.x > 0 ? (r.z > 0 ? 0 : 1) : 2]), r); phys.addBox(r.x, r.z, 5, 10.5, r.ry, 5); }
    else { add(P.makeRuin(), r); const a = loc(r, 0, -4), b = loc(r, -5, 0); phys.addBox(a.x, a.z, 10, 1.2, r.ry, 5); phys.addBox(b.x, b.z, 1.2, 8, r.ry, 3.4); }
  }
  for (const s of W.barns) {
    const m = add(makeBarn2(), s), { W: w, D: d, H: h, T: t, door } = m.userData.size;
    const wl = (lx, lz, ww, dd) => { const q = loc(s, lx, lz); phys.addBox(q.x, q.z, ww, dd, s.ry, h + 8); };
    wl(0, -d / 2, w, t); wl(-w / 2, 0, t, d); wl(w / 2, 0, t, d); wl(-(w + door) / 4, d / 2, (w - door) / 2, t); wl((w + door) / 4, d / 2, (w - door) / 2, t);
    for (const [lx, lz] of [[-10, -8], [-9.5, -3.6]]) { const q = loc(s, lx, lz); phys.addBox(q.x, q.z, 4, 3, s.ry, 3, { cam: false }); }
  }
  for (const s of W.sheds) {
    const m = add(makeShed2(), s), { W: w, D: d } = m.userData.size;
    const wl = (lx, lz, ww, dd) => { const q = loc(s, lx, lz); phys.addBox(q.x, q.z, ww, dd, s.ry, 8.5); };
    wl(0, -d / 2, w, 0.6); wl(-w / 2, 0, 0.6, d); wl(w / 2, 0, 0.6, d); wl(-1, -3.6, 9, 2.6);
  }
  W.npcs = [];
  for (const s of W.shops) {
    const m = P.makeShop(s.kind); m.position.set(s.x, 0, s.z); m.rotation.y = s.ry; if (s.kind === 'tools') scene.add(m); else addStatic(m, s.x, s.z);
    const wl = (lx, lz, ww, dd, h = 9) => { const q = loc(s, lx, lz); phys.addBox(q.x, q.z, ww, dd, s.ry, h); };
    wl(0, -4.8, 13, 0.6); wl(-6.3, 0, 0.6, 9.6); wl(6.3, 0, 0.6, 9.6); wl(0, 2.6, 11, 1.6, 2.8);
    const av = new Avatar(s.kind === 'market' ? 'n' : 'm'); const q = loc(s, 0, -1); av.root.position.set(q.x, 0.4, q.z); av.root.rotation.y = s.ry; scene.add(av.root); W.npcs.push(av);
  }
  for (const s of W.towers) { add(makeTower2(), s); for (const [lx, lz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) { const q = loc(s, lx, lz); phys.addCircle(q.x, q.z, 0.7, 30, { cam: false }); } }
  for (const s of W.wells) { add(P.makeWell(), s); phys.addCircle(s.x, s.z, 3.6, 3.4, { cam: false }); }
  for (const p of W.ponds) add(P.makePond(p.r), p);
  for (const cg of W.cages) {
    cg.mesh = add(makeCave(cg.def.color), cg);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i * 0.12), q = loc(cg, Math.cos(a) * 11.5, -Math.sin(a) * 11.5 + 2); phys.addCircle(q.x, q.z, 4.0, 14, { cam: true }); }
    cg.col = phys.addBox(cg.x, cg.z, 8, 8, cg.ry, 8, { tag: 'cage' });
  }
  for (const cc of W.cultCamps) {
    for (let i = 0; i < 2 + cc.tier; i++) { const a = cc.ry + i * 2.1, t = P.makeCultTent(); t.position.set(cc.x + Math.cos(a) * 13, 0, cc.z + Math.sin(a) * 13); t.rotation.y = -a + Math.PI / 2; addStatic(t, cc.x, cc.z); phys.addCircle(t.position.x, t.position.z, 4, 6, { cam: false }); }
    const a = P.makeAltar(); a.scale.setScalar(0.45); a.position.set(cc.x, 0, cc.z); addStatic(a, cc.x, cc.z); phys.addCircle(cc.x, cc.z, 2.6, 1.4);
  }
  if (W.stronghold) {
    const s = W.stronghold, L = 96, gap = 16;
    const seg = (lx, lz, len, rot) => { const p = loc(s, lx, lz); const m = P.makeStrongholdWall(len); m.position.set(p.x, 0, p.z); m.rotation.y = s.ry + rot; scene.add(m); phys.addBox(p.x, p.z, len, 2.4, s.ry + rot, 13); };
    seg(0, -L / 2, L, 0); seg(-L / 2, 0, L, Math.PI / 2); seg(L / 2, 0, L, Math.PI / 2); seg(-(L + gap) / 4, L / 2, (L - gap) / 2, 0); seg((L + gap) / 4, L / 2, (L - gap) / 2, 0);
    const al = P.makeAltar(); al.position.set(s.x, 0, s.z); scene.add(al);
    for (const [lx, lz] of [[-30, -30], [30, -30], [-30, 28], [30, 28]]) { const p = loc(s, lx, lz), t = P.makeCultTent(); t.position.set(p.x, 0, p.z); t.rotation.y = s.ry; scene.add(t); }
  }
  buildBiomes(scene, addStatic, loc);
  if (W.trader) { const m = makePeltTrader(W.trader); scene.add(m); W.trader.mesh = m; const t = W.trader, bx = t.x - Math.sin(t.ry) * 4, bz = t.z - Math.cos(t.ry) * 4; phys.addBox(bx, bz, 11, 1.2, t.ry, 9.5); }
  setFog(W.fogR, true);
}

function buildChunk(c) {
  const mk = (geo, list, fn, material = treeMat) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, material, list.length); m.castShadow = true; m.receiveShadow = true;
    list.forEach((t, i) => { fn(t, i, m); });
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); c.group.add(m); return m;
  };
  const set = (m, i, t, sy = 1, hide = false) => { dummy.position.set(t.x, 0, t.z); dummy.rotation.set(0, t.ry, 0); const s = hide ? 0.0001 : t.s, w = m === c.trunk ? trunkW(t) : 1; dummy.scale.set(s * w, s * sy * (t.type === 4 ? 1.1 : 1), s * w); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
  c.trunk = mk(geos.trunk, c.trees, (t, i, m) => { t.ti = i; c.trunk = m; set(m, i, t, 1, t.gone); }, trunkMat);
  const groups = {}; for (const t of c.trees) (groups[CANOPY[t.type] || 'canA'] ||= []).push(t);
  for (const k in groups) c[k] = mk(geos[k], groups[k], (t, i, m) => { t.ci = i; t.cm = k; set(m, i, t, 1, t.gone); }, leafMat);
  c.set = set;
  // decorations: rocks, bushes, grass tufts
  const rng = mulberry32((W.seed * 31 + c.cx * 7 + c.cz * 13) | 0);
  const deco = (geo, n, smin, smax, col, skip) => {
    const pts = [];
    for (let i = 0; i < n; i++) { const x = c.cx + (rng() - 0.5) * CH, z = c.cz + (rng() - 0.5) * CH, r = Math.hypot(x, z); if (r > C.MAP_R - 4 || r < 14) continue; if (col && tooClose(x, z, 3)) continue; if (skip && skip(x, z)) continue; pts.push({ x, z, r, s: smin + rng() * (smax - smin), ry: rng() * TAU }); }
    if (!pts.length) return null;
    const m = new THREE.InstancedMesh(geo, treeMat, pts.length); m.castShadow = !!col; m.receiveShadow = true;
    pts.forEach((p, i) => { dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (col) phys.addCircle(p.x, p.z, col * p.s, 2.4 * p.s, { cam: false }); });
    m.computeBoundingSphere(); m.userData.pts = pts; c.group.add(m); return m;
  };
  c.rocks = deco(geos.rock, 3, 0.7, 1.5, 2.2, (x, z) => Math.hypot(x, z) < C.CAMP_R);
  const inSite = (x, z) => { for (const s of W.sites || []) if (Math.hypot(x - s.x, z - s.z) < s.cr) return true; return false; };
  const cold = (x, z) => { const b = bioAt(x, z); return b === 'snow' || b === 'corrupt' || inSite(x, z) || Math.hypot(x, z) < C.CAMP_R; };
  c.bushes = deco(geos.bush, 4, 0.8, 1.3, 0, cold);
  c.grass = deco(geos.grass, 40, 0.7, 1.25, 0, cold);
  W.scene.add(c.group);
  c.built = true;
}

// reveal radius: trees and decorations outside stay hidden
export function setFog(r, instant = false) {
  W.fogR = r; if (instant) W.fogShown = r;
  applyFog();
}
function applyFog() {
  const r = W.fogShown;
  fogWall.scale.set(r, 150, r); fogWall.position.y = 75;
  fogRing.scale.setScalar(1); fogRing.geometry.dispose(); fogRing.geometry = new THREE.RingGeometry(r - 0.5, C.MAP_R + 900, 48, 1);
  for (const c of W.chunks.values()) {
    const d = Math.hypot(c.cx, c.cz), half = CH * 0.71;
    c.inFog = d - half > r;
    if (d + half < r && c.full) continue;
    c.full = d + half < r;
    for (const t of c.trees) {
      const hide = t.r > r - 3 || t.gone, m = c[t.cm];
      c.set(c.trunk, t.ti, t, t.alive ? 1 : 0.09, hide); if (m) c.set(m, t.ci, t, 1, hide || !t.alive);
    }
    if (c.trunk) c.trunk.instanceMatrix.needsUpdate = true; if (c.canA) c.canA.instanceMatrix.needsUpdate = true; if (c.canB) c.canB.instanceMatrix.needsUpdate = true;
    for (const m of [c.rocks, c.bushes, c.grass]) if (m) { m.userData.pts.forEach((p, i) => { dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(p.r > r - 2 ? 0.0001 : p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.instanceMatrix.needsUpdate = true; }
  }
}
export function setFogColor(c) { fogWall.material.color.copy(c); fogRing.material.color.copy(c); }

export function setTree(i, alive) {
  const t = W.trees[i]; if (!t || t.gone || t.alive === alive) return;
  t.alive = alive; const c = t.chunk, hide = t.r > W.fogShown - 3;
  c.set(c.trunk, t.ti, t, alive ? 1 : 0.09, hide); c.trunk.instanceMatrix.needsUpdate = true;
  const m = c[t.cm]; if (m) { c.set(m, t.ci, t, 1, hide || !alive); m.instanceMatrix.needsUpdate = true; }
  if (alive) { if (!t.col) t.col = phys.addCircle(t.x, t.z, trunkR(t), 40, { tag: 'tree' }); t.hp = t.big ? 195 : 65; }
  else { phys.removeCollider(t.col); t.col = null; }
}
// nearest standing tree in front of a point
export function findTree(x, z, dx, dz, range) {
  let best = null, bd = 1e9;
  const x0 = Math.floor((x - range) / CH), x1 = Math.floor((x + range) / CH), z0 = Math.floor((z - range) / CH), z1 = Math.floor((z + range) / CH);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const c = W.chunks.get(cx + ',' + cz); if (!c) continue;
    for (const t of c.trees) {
      if (!t.alive || t.r > W.fogR - 3) continue;
      const ex = t.x - x, ez = t.z - z, d = Math.hypot(ex, ez) - trunkR(t); if (d > range) continue;
      const dot = (ex * dx + ez * dz) / (Math.hypot(ex, ez) || 1); if (dot < 0.35) continue;
      const score = d - dot * 3; if (score < bd) { bd = score; best = t; }
    }
  }
  return best;
}
// a falling tree visual (trunk + canopy tipping over)
export function fallingTree(t, dirx, dirz) {
  const g = new THREE.Group();
  const a = new THREE.Mesh(geos.trunk, trunkMat), b = new THREE.Mesh(geos[CANOPY[t.type] || 'canA'], leafMat); a.castShadow = b.castShadow = true;
  g.add(a, b); g.position.set(t.x, 0, t.z); g.scale.setScalar(t.s); g.rotation.y = t.ry;
  const pivot = new THREE.Group(); pivot.add(g); g.position.set(0, 0, 0); pivot.position.set(t.x, 0, t.z);
  const ax = new THREE.Vector3(dirz, 0, -dirx).normalize();
  W.scene.add(pivot);
  let time = 0;
  return { update(dt) { time += dt; const k = Math.min(1, time / 0.9), e = k * k; pivot.setRotationFromAxisAngle(ax, e * 1.5); if (time > 0.9) { const f = 1 - (time - 0.9) / 0.35; g.scale.setScalar(t.s * Math.max(0.001, f)); } if (time > 1.25) { W.scene.remove(pivot); return false; } return true; } };
}

let lastCamChunk = '';
export function updateWorld(dt, cam, viewDist) {
  // animate the reveal
  if (Math.abs(W.fogShown - W.fogR) > 0.1) { W.fogShown += clamp(W.fogR - W.fogShown, -60 * dt, 60 * dt); if (Math.abs(W.fogShown - W.fogR) < 0.5) W.fogShown = W.fogR; applyFog(); }
  for (const c of W.chunks.values()) {
    const d = Math.hypot(c.cx - cam.x, c.cz - cam.z);
    c.group.visible = !c.inFog && d < viewDist + CH * 0.8;
    c.near = d < 150;
    if (c.grass) c.grass.visible = d < 175;
  }
}
// green / grey patches for the paper map
export function mapShade(x, z) { return fbm(x * 0.012 + 40, z * 0.012 - 13, W.seed, 3); }
export const inPond = (x, z) => { for (const p of W.ponds) if (dist(x, z, p.x, p.z) < p.r) return true; for (const p of W.lakes || []) if (dist(x, z, p.x, p.z) < p.r) return true; return false; };
