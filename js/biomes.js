// Biomes: Snow, Jungle, Corruption sectors in the outer forest, a Fairy Grove, two Caverns and a Sawmill.
// Everything is derived from the world seed with its own random stream, so older worlds keep their layout.
import { THREE } from './gfx.js';
import { U } from './shaders.js';
import { C } from './config.js';
import { mulberry32, TAU, dist } from './util.js';
import * as phys from './phys.js';
import * as P2 from './props2.js';

export const BIO = { snowA: 0, jungA: 2, corrA: 4, w: 0.62, cw: 0.5, rMin: 230, cMin: 400, fairy: null };
const ad = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function initBio(seed, cfg = {}) {
  const r = mulberry32((seed ^ 0x51ab3) >>> 0);
  BIO.snowA = r() * TAU; BIO.jungA = BIO.snowA + Math.PI + (r() - 0.5) * 0.5; BIO.corrA = BIO.snowA + (r() < 0.5 ? 1 : -1) * Math.PI / 2;
  BIO.cw = (cfg.diff ?? 1) >= 2 ? 0.68 : 0.5; BIO.cMin = (cfg.diff ?? 1) >= 2 ? 370 : 410;
  U.uBioA.value.set(BIO.snowA, BIO.jungA, BIO.corrA); U.uBioW.value.set(BIO.w, BIO.w, BIO.cw); U.uBioR.value.set(BIO.rMin, BIO.rMin, BIO.cMin);
  U.uFairy.value.set(0, 0, 0);
}
// weights 0..1 of each biome at a point
export function bioW(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), sm = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const snow = (1 - sm(BIO.w - 0.08, BIO.w + 0.04, ad(a, BIO.snowA))) * sm(BIO.rMin - 12, BIO.rMin + 6, r);
  const jung = (1 - sm(BIO.w - 0.08, BIO.w + 0.04, ad(a, BIO.jungA))) * sm(BIO.rMin - 12, BIO.rMin + 6, r);
  const corr = (1 - sm(BIO.cw - 0.08, BIO.cw + 0.04, ad(a, BIO.corrA))) * sm(BIO.cMin - 12, BIO.cMin + 6, r);
  const f = BIO.fairy, fairy = f ? 1 - sm(f.r - 6, f.r + 4, dist(x, z, f.x, f.z)) : 0;
  return { snow, jung, corr, fairy };
}
export function bioAt(x, z) { const w = bioW(x, z); if (w.fairy > 0.5) return 'fairy'; if (w.corr > 0.5) return 'corrupt'; if (w.snow > 0.5) return 'snow'; if (w.jung > 0.5) return 'jungle'; return null; }
export const BIO_NAME = { snow: 'The Snowfields', jungle: 'The Jungle', corrupt: 'The Corruption', fairy: 'Fairy Grove', cave: 'The Caverns' };

// ---------------------------------------------------------------- generation (after the original layout + trees)
export function genBiomes(W, place, chest, seed) {
  const rng = mulberry32((seed * 3 + 0x9e37) >>> 0);
  W.sites = []; W.nodes = []; W.domes = []; W.lakes = []; W.deco = []; W.tailor = null; W.sawmill = null; W.grove = null;
  const site = (k, rmin, rmax, cr, angle, extra = {}) => { const p = place(rng, rmin, rmax, cr, 120, angle); if (!p) return null; const s = { k, x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z), cr, ...extra }; W.sites.push(s); return s; };
  const node = (k, rmin, rmax, angle) => { const p = place(rng, rmin, rmax, 4, 40, angle); if (p) W.nodes.push({ id: W.nodes.length, k, x: p.x, z: p.z, ry: rng() * TAU }); };
  const deco = (k, rmin, rmax, angle, cr = 3, col = 0) => { const p = place(rng, rmin, rmax, cr, 30, angle); if (p) W.deco.push({ k, x: p.x, z: p.z, ry: rng() * TAU, col, s: 0.8 + rng() * 0.5 }); };
  // --- snow
  W.tailor = site('tailor', 250, 300, 19, BIO.snowA);
  { const s = site('lake', 320, 380, 30, BIO.snowA); if (s) { s.r = 22; W.lakes.push({ x: s.x, z: s.z, r: 22, ice: 1 }); } }
  W.shrine = site('shrine', 450, 510, 30, BIO.snowA);
  for (let i = 0; i < 9; i++) node('ice', 240 + i * 36, 280 + i * 36, BIO.snowA);
  for (let i = 0; i < 5; i++) deco('snowman', 240, 560, BIO.snowA, 3, 2);
  for (let i = 0; i < 26; i++) deco('snowpile', 235, 600, BIO.snowA, 3);
  // --- jungle
  W.temple = site('temple', 450, 510, 36, BIO.jungA);
  { const s = site('lagoon', 300, 360, 22, BIO.jungA); if (s) W.ponds.push({ x: s.x, z: s.z, r: 17 }); }
  for (let i = 0; i < 9; i++) node('amber', 240 + i * 36, 280 + i * 36, BIO.jungA);
  for (let i = 0; i < 6; i++) deco('head', 240, 590, BIO.jungA, 5, 3);
  for (let i = 0; i < 40; i++) deco('fern', 235, 600, BIO.jungA, 2.5);
  // --- corruption
  W.voidAltar = site('voidaltar', 480, 560, 14, BIO.corrA);
  for (let i = 0; i < 8; i++) node('void', BIO.cMin + 10 + i * 22, BIO.cMin + 40 + i * 22, BIO.corrA);
  for (let i = 0; i < 5; i++) { const p = place(rng, BIO.cMin + 15, 610, 7, 40, BIO.corrA); if (p) chest(p.x, p.z, 'corrupt'); }
  for (let i = 0; i < 24; i++) deco('spike', BIO.cMin, 620, BIO.corrA, 2, 1);
  // --- fairy grove (opposite the corruption)
  W.grove = site('grove', 290, 340, 34, BIO.corrA + Math.PI);
  if (W.grove) BIO.fairy = { x: W.grove.x, z: W.grove.z, r: 32 }; else BIO.fairy = null;
  U.uFairy.value.set(BIO.fairy ? BIO.fairy.x : 0, BIO.fairy ? BIO.fairy.z : 0, BIO.fairy ? BIO.fairy.r : 0);
  // --- caverns: one mid-forest, one deep
  for (const [r0, r1, R, a] of [[205, 265, 30, BIO.snowA - 1.15], [380, 440, 38, BIO.jungA - 1.15]]) {
    const s = site('dome', r0, r1, R + 7, a, { R }); if (!s) continue; W.domes.push(s);
    // the entrance faces the camp
    const q = (lx, lz) => ({ x: s.x + lx * Math.cos(s.ry) + lz * Math.sin(s.ry), z: s.z - lx * Math.sin(s.ry) + lz * Math.cos(s.ry) });
    for (let i = 0; i < 6; i++) { const a2 = -Math.PI / 2 + (i - 2.5) * 0.75, p = q(Math.cos(a2) * R * 0.62, Math.sin(a2) * R * 0.62); W.nodes.push({ id: W.nodes.length, k: 'ore', x: p.x, z: p.z, ry: rng() * TAU, cave: 1 }); }
    const cp = q(0, -R * 0.55); chest(cp.x, cp.z, R > 32 ? 'gold' : 'good', s.ry);
  }
  // --- sawmill near camp
  W.sawmill = site('sawmill', 95, 150, 16, null);
  return W;
}
// trees: biome look + clear the new places
export function treesForBiomes(W) {
  for (const t of W.trees) {
    for (const s of W.sites) if (dist(t.x, t.z, s.x, s.z) < s.cr + 1) { t.gone = true; t.alive = false; break; }
    if (!t.gone) for (const n of W.nodes) if (dist(t.x, t.z, n.x, n.z) < 4.5) { t.gone = true; t.alive = false; break; }
    const b = bioAt(t.x, t.z);
    if (b === 'snow') t.type = 3; else if (b === 'jungle') { t.type = 4; t.s *= 1.08; } else if (b === 'corrupt') t.type = 5;
  }
}
export const CANOPY = { 0: 'canA', 1: 'canB', 2: 'canA', 3: 'canS', 4: 'canJ', 5: 'canC' };

// ---------------------------------------------------------------- scene
export const bioVis = { grove: null, sawmill: null, shrine: null, temple: null, nodes: [] };
export function buildBiomes(scene, addStatic, loc) {
  const put = (o, s, y = 0) => { o.position.set(s.x, y, s.z); o.rotation.y = s.ry || 0; addStatic(o, s.x, s.z); return o; };
  bioVis.nodes = [];
  for (const s of W_.sites) {
    if (s.k === 'tailor') { const m = put(P2.makeTailor(), s), { W: w, D: d, H: h, T: t } = m.userData.size; const wl = (lx, lz, ww, dd) => { const p = loc(s, lx, lz); phys.addBox(p.x, p.z, ww, dd, s.ry, h); }; wl(0, -d / 2, w, t); wl(-w / 2, 0, t, d); wl(w / 2, 0, t, d); wl(-(w + 6) / 4, d / 2, (w - 6) / 2, t); wl((w + 6) / 4, d / 2, (w - 6) / 2, t); const q = loc(s, 0, m.userData.size.porch); phys.addBox(q.x, q.z, w + 2, 7, s.ry, 1.0, { cam: false }); }
    else if (s.k === 'lake') put(P2.makeIceLake(s.r), s);
    else if (s.k === 'shrine') { bioVis.shrine = put(P2.makeShrine(), s); phys.addCircle(s.x, s.z, 15, 1.2, { cam: false }); phys.addCircle(s.x, s.z, 10, 2.6, { cam: false }); phys.addCircle(s.x, s.z, 3, 12); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p = loc(s, Math.cos(a) * 19, Math.sin(a) * 19); phys.addCircle(p.x, p.z, 1.9, 15); } }
    else if (s.k === 'temple') { bioVis.temple = put(P2.makeTemple(), s); phys.addBox(s.x, s.z, 40, 40, s.ry, 1.2, { cam: false }); phys.addBox(s.x, s.z, 32, 32, s.ry, 2.4, { cam: false }); phys.addBox(s.x, s.z, 16, 16, s.ry, 3.6, { cam: false }); phys.addBox(s.x, s.z, 5.4, 5.4, s.ry, 7);
      for (const [lx, lz] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) { const p = loc(s, lx, lz); phys.addBox(p.x, p.z, 3.4, 3.4, s.ry, 15); } for (const lx of [-10, 10]) { const p = loc(s, lx, -19); phys.addBox(p.x, p.z, 6, 5, s.ry, 9); } }
    else if (s.k === 'grove') { bioVis.grove = put(P2.makeGrove(), s); phys.addCircle(s.x, s.z, 7, 2.2, { cam: false }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 22 + (i % 2) * 4, p = loc(s, Math.cos(a) * r, Math.sin(a) * r); phys.addCircle(p.x, p.z, 1.3, 14, { cam: false }); } }
    else if (s.k === 'voidaltar') { put(P2.makeVoidAltar(), s); phys.addCircle(s.x, s.z, 3.4, 6); }
    else if (s.k === 'dome') { put(P2.makeDome(s.R), s); const N = Math.round(s.R * 0.5); for (let i = 0; i < N; i++) { const a = i / N * TAU; if (ad(a, Math.PI / 2) < 0.3) continue; const p = loc(s, Math.cos(a) * s.R, Math.sin(a) * s.R); phys.addCircle(p.x, p.z, 6, 30, { cam: true }); } }
    else if (s.k === 'sawmill') { bioVis.sawmill = put(P2.makeSawmill(), s); for (const [lx, lz] of [[-7.5, -4.5], [7.5, -4.5], [-7.5, 4.5], [7.5, 4.5]]) { const p = loc(s, lx, lz); phys.addCircle(p.x, p.z, 0.6, 10); } { const p = loc(s, 0, 0); phys.addBox(p.x, p.z, 13, 2.4, s.ry, 3.4, { cam: false }); } { const p = loc(s, -11.6, 0); phys.addBox(p.x, p.z, 4, 6, s.ry, 3.6, { cam: false }); } }
  }
  for (const n of W_.nodes) { const m = P2.makeNode(n.k); m.position.set(n.x, 0, n.z); m.rotation.y = n.ry; addStatic(m, n.x, n.z); n.mesh = m; n.col = phys.addCircle(n.x, n.z, 1.8, 3, { cam: false }); }
  for (const d of W_.deco) {
    const m = d.k === 'snowman' ? P2.makeSnowman() : d.k === 'snowpile' ? P2.makeSnowPile(d.s) : d.k === 'head' ? P2.makeStoneHead() : d.k === 'fern' ? P2.makeFern(d.s) : P2.makeVoidSpike(d.s);
    m.position.set(d.x, 0, d.z); m.rotation.y = d.ry; addStatic(m, d.x, d.z); if (d.col) phys.addCircle(d.x, d.z, d.col * (d.k === 'spike' ? d.s : 1), 8, { cam: false });
  }
}
let W_ = null; export function bindWorld(W) { W_ = W; }
export function updateBiomeVisuals(dt, t, cam) {
  const near = (o) => o && Math.abs(o.position.x - cam.x) < 200 && Math.abs(o.position.z - cam.z) < 200;
  if (near(bioVis.grove)) bioVis.grove.userData.update(t);
  if (near(bioVis.shrine)) bioVis.shrine.userData.crystal.rotation.y = t * 0.4;
  if (near(bioVis.temple)) bioVis.temple.userData.gem.rotation.y = t * 0.7;
}
// is a point inside one of the cave domes?
export function inCave(x, z) { for (const d of W_?.domes || []) if (dist(x, z, d.x, d.z) < d.R - 1) return d; return null; }
export function nearWater(x, z, r = 6) {
  for (const p of W_.ponds) if (dist(x, z, p.x, p.z) < p.r + r) return { kind: 'pond', p };
  for (const l of W_.lakes) if (dist(x, z, l.x, l.z) < l.r + 1) return { kind: 'ice', p: l };
  return null;
}
