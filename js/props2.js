// Biome structures, resource nodes and decorations (all original, built from primitives).
import { THREE, Builder, mat, tex, vcMat, vcGlow, boxUV } from './gfx.js';
import { makeWater } from './shaders.js';
import { textSprite } from './props.js';
import { makeCabin2 } from './camp2.js';
import { mulberry32, TAU } from './util.js';

const WOOD = 0x9c5a34, WOOD_D = 0x7a4326, WOOD_L = 0xc98a58, SNOW = 0xf2f6fa, ICE = 0xa8dcf4, ICE_D = 0x6fb4dc, STONE = 0x8f8c97, MOSS = 0x5e8a3e;

function sign(text, w = 6, h = 1.6, bg = '#7a4a2c', fg = '#ffe2a8') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const k = c.getContext('2d');
  k.fillStyle = bg; k.fillRect(0, 0, 256, 72); k.font = "400 44px 'Patrick Hand', cursive"; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = fg; k.fillText(text, 128, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
}
const glowSprite = (color, s = 6, op = 0.6) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.set(s, s, 1); return m; };

// ---------------------------------------------------------------- trees for the biomes
export function biomeTreeGeos() {
  // jungle: tall trunk with a broad layered crown and hanging vines
  const jl = [0x1f6b3a, 0x2a7d3e, 0x175a33, 0x3a8f44];
  const canJ = new Builder().box(15, 2.2, 15, 0, 17.5, 0, jl[0]).box(11, 2.4, 18, 0.5, 19.2, 0, jl[1], 0, 0.5).box(18, 2.0, 9, 0, 16.2, 0.5, jl[2], 0, -0.3).box(8, 2.4, 8, 0, 21.2, 0, jl[3])
    .box(0.35, 9, 0.35, 5.5, 12, 3, 0x2f6a26).box(0.35, 7, 0.35, -6, 13, -2, 0x2f6a26).box(0.35, 10.5, 0.35, 2, 11.4, -6.2, 0x2f6a26).box(0.35, 8, 0.35, -3, 12.4, 6, 0x3a7a2c).box(0.35, 6, 0.35, -6.5, 13.4, 4, 0x2f6a26).box(0.35, 9, 0.35, 6.4, 12, -4, 0x3a7a2c)
    .box(5, 0.25, 2, 9.5, 18.2, 3, jl[3], 0.2, 0.4, -0.45).box(5, 0.25, 2, -9.5, 18.6, -3, jl[1], -0.2, 0.4, 0.45).box(2, 0.25, 5, 2, 18.4, 9.5, jl[3], 0.45, 0.2, 0).box(2, 0.25, 5, -2, 18.8, -9.5, jl[1], -0.45, -0.2, 0)
    .box(3, 0.25, 1.4, 8.5, 17, 0, jl[1], 0, 0, -0.35).box(3, 0.25, 1.4, -8.5, 17.3, 0, jl[2], 0, 0, 0.35).geo();
  // corrupted: dead twisted branches with dull purple tufts
  const canC = new Builder().box(1.2, 9, 1.2, 1.4, 14, 0, 0x2a1e2e, 0, 0, -0.45).box(1.0, 8, 1.0, -1.6, 14.5, 0.4, 0x2a1e2e, 0.2, 0, 0.5).box(0.9, 7, 0.9, 0, 16, -1.6, 0x2a1e2e, -0.5, 0, 0)
    .box(4.4, 2.2, 4.4, 4.8, 18, 0, 0x4a2a5e).box(4, 2, 4, -5, 18.5, 1, 0x3e2250).box(3.6, 1.8, 3.6, 0, 19.8, -4.6, 0x55306a).box(3, 2, 3, 0, 15.6, 0, 0x3a2148).geo();
  return { canJ: boxUV(canJ.scale(2.2, 2.3, 2.2), 9), canC: boxUV(canC.scale(2.2, 2.3, 2.2), 9) };
}

// ---------------------------------------------------------------- snow
export function makeTailor() {
  const g = makeCabin2(1), { W, D, H } = g.userData.size, b = new Builder();
  const rw = W / 2 + 1.6, rise = 3.6, rl = Math.hypot(rw, rise), ra = Math.atan2(rise, rw);
  b.box(rl + 0.2, 0.5, D + 9.2, -rw / 2, H + rise / 2 + 0.6, 3.2, SNOW, 0, 0, ra).box(rl + 0.2, 0.5, D + 9.2, rw / 2, H + rise / 2 + 0.6, 3.2, SNOW, 0, 0, -ra);
  for (let i = 0; i < 6; i++) b.ico(1.6 + (i % 3) * 0.6, -W / 2 - 1 + (i % 2) * (W + 2), 0.5, -D / 2 + i * 3.2, SNOW, 1.4, 0.5, 1.2, 0, i);
  b.sph(0.9, 7.5, 1.95, D / 2 + 2.6, 0xd9402e).sph(0.7, 9.0, 1.75, D / 2 + 2.2, 0x3f6fb5).sph(0.6, 8.2, 3.0, D / 2 + 2.5, 0xf2c94c);        // yarn balls
  b.box(0.3, 3.5, 0.3, 6, 2.6, D / 2 + 6.6, WOOD_D).box(4.2, 1.6, 0.25, 6, 4.3, D / 2 + 6.7, WOOD_L);
  g.add(b.mesh());
  const s = sign('TAILOR', 3.8, 1.2); s.position.set(6, 4.3, D / 2 + 6.85); g.add(s);
  return g;
}
export function makeShrine() {
  const g = new THREE.Group(), b = new Builder(), gl = new Builder();
  b.cyl(14, 15.5, 1.2, 0, 0.6, 0, 0xc9d6e2, 0, 0, 0, 20).cyl(9, 10, 1.0, 0, 1.6, 0, 0xdde7f0, 0, 0, 0, 16);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.cos(a) * 19, z = Math.sin(a) * 19, h = 9 + (i % 3) * 3; b.box(2.6, h, 2.6, x, h / 2, z, 0x9fb7cc, 0, a).box(3.2, 0.8, 3.2, x, h + 0.4, z, SNOW, 0, a); gl.cone(0.9, 3.2, x, h + 2.4, z, ICE, 0, a, 0, 5); }
  gl.cone(2.2, 7, 0, 7.5, 0, ICE, 0, 0, 0, 6).cone(2.2, 3, 0, 2.6, 0, ICE_D, Math.PI, 0, 0, 6).cone(1, 3.6, 2.4, 3.6, 0.5, ICE, 0, 0, -0.5, 5).cone(1, 3.2, -2.2, 3.4, -0.8, ICE, 0, 0, 0.55, 5);
  g.add(b.mesh(true)); const m = gl.mesh(true, vcGlow); m.castShadow = false; g.add(m); g.userData.crystal = m;
  const s = glowSprite(0x9fe4ff, 16, 0.5); s.position.y = 7; g.add(s);
  return g;
}
export function makeIceLake(r) {
  const g = new THREE.Group();
  const ice = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshLambertMaterial({ color: 0xcfeaf8, transparent: true, opacity: 0.92 })); ice.rotation.x = -Math.PI / 2; ice.position.y = 0.08; ice.receiveShadow = true; g.add(ice);
  const b = new Builder(); const rng = mulberry32(r * 1000 | 0);
  for (let i = 0; i < 18; i++) { const a = rng() * TAU, rr = rng() * r * 0.85; b.box(rng() * 4 + 1, 0.04, 0.12, Math.cos(a) * rr, 0.12, Math.sin(a) * rr, 0xffffff, 0, rng() * 3); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = r + 1 + (i % 3); b.ico(1.2 + (i % 4) * 0.5, Math.cos(a) * rr, 0.3, Math.sin(a) * rr, i % 2 ? SNOW : 0xdfe8ef, 1.3, 0.55, 1, 0, i); }
  // ice fishing holes
  for (const [x, z] of [[r * 0.3, r * 0.2], [-r * 0.35, -r * 0.25]]) b.cyl(1.6, 1.6, 0.2, x, 0.1, z, 0x1f4f7a, 0, 0, 0, 12).torus(1.7, 0.3, x, 0.2, z, SNOW, Math.PI / 2);
  g.add(b.mesh(true));
  return g;
}
export function makeSnowman() { return new Builder().sph(2.2, 0, 2, 0, SNOW).sph(1.6, 0, 5.2, 0, SNOW).sph(1.1, 0, 7.6, 0, SNOW).cone(0.25, 1.3, 0, 7.6, 1.6, 0xf08a2e, Math.PI / 2).box(0.25, 0.25, 0.1, -0.4, 8, 1, 0x1c1c1e).box(0.25, 0.25, 0.1, 0.4, 8, 1, 0x1c1c1e).box(1.8, 0.4, 1.8, 0, 8.6, 0, 0x2b2f3a).box(1.2, 1.2, 1.2, 0, 9.3, 0, 0x2b2f3a).box(0.15, 2.6, 0.15, 1.9, 5.4, 0, WOOD_D, 0, 0, -0.9).box(0.15, 2.6, 0.15, -1.9, 5.4, 0, WOOD_D, 0, 0, 0.9).torus(1.2, 0.3, 0, 6.6, 0, 0xd9402e, Math.PI / 2).mesh(); }
export function makeSnowPile(s = 1) { return new Builder().ico(2 * s, 0, 0.4, 0, SNOW, 1.5, 0.45, 1.2, 1).ico(1.2 * s, 1.6 * s, 0.4, 0.8 * s, 0xe6eef4, 1.3, 0.5, 1, 1).mesh(); }

// ---------------------------------------------------------------- jungle
export function makeTemple() {
  const g = new THREE.Group(), b = new Builder(), T = 0x9a9480, TD = 0x7d7866;
  b.box(40, 1.2, 40, 0, 0.6, 0, TD).box(32, 1.2, 32, 0, 1.8, 0, T).box(16, 1.2, 16, 0, 3.0, 0, TD);
  for (const [x, z] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) { b.box(3.4, 14, 3.4, x, 7, z, T).box(4.4, 1.2, 4.4, x, 14.4, z, TD); for (let i = 0; i < 3; i++) b.box(0.4, 5 + i, 0.4, x + 1.8, 11 - i, z - 1 + i, 0x3f7a2e); }
  for (const [x, z, ry] of [[-10, -19, 0], [10, -19, 0]]) { b.box(6, 7, 5, x, 4.7, z, STONE, 0, ry).box(6.6, 1.4, 5.6, x, 8.9, z, 0x6f6a5c).box(1.2, 1, 0.4, x - 1.4, 6, z + 2.6, 0x2b2b2b).box(1.2, 1, 0.4, x + 1.4, 6, z + 2.6, 0x2b2b2b).box(3, 0.6, 0.4, x, 3.6, z + 2.6, 0x2b2b2b).box(1, 2, 1, x, 4.8, z + 2.7, 0x8a8576); }
  b.box(5, 2.6, 5, 0, 4.9, 0, 0x6f6a5c).box(5.6, 0.5, 5.6, 0, 6.4, 0, 0x8a8576);
  for (let i = 0; i < 10; i++) { const a = i * 0.63; b.box(2.6, 0.3, 1.2, Math.cos(a) * 18, 1.25, Math.sin(a) * 18, MOSS, 0, a); }
  g.add(b.mesh(true));
  const gem = new Builder().ico(1.4, 0, 8, 0, 0xffb02e, 1, 1.4, 1, 0).mesh(true, vcGlow); g.add(gem); g.userData.gem = gem;
  const s = glowSprite(0xffb040, 10, 0.45); s.position.y = 8; g.add(s);
  return g;
}
export function makeStoneHead() { return new Builder().box(5, 7, 4.4, 0, 3.5, 0, STONE).box(5.6, 1.4, 5, 0, 7.4, 0, 0x7f7c86).box(1.1, 1, 0.4, -1.2, 4.6, 2.3, 0x2b2b2b).box(1.1, 1, 0.4, 1.2, 4.6, 2.3, 0x2b2b2b).box(1, 2, 1, 0, 3.4, 2.4, 0x9c99a3).box(2.8, 0.5, 0.4, 0, 1.9, 2.3, 0x2b2b2b).box(0.4, 4, 0.4, 2.6, 4, 0.8, MOSS).box(0.4, 3, 0.4, -2.6, 5, -0.6, MOSS).mesh(true); }
export function makeFern(s = 1) { const b = new Builder(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.box(0.9 * s, 0.12, 4.2 * s, Math.sin(a) * 1.8 * s, 1.2 * s, Math.cos(a) * 1.8 * s, i % 2 ? 0x3aa046 : 0x2f8a3a, -0.45, a, 0); } return b.mesh(); }

// ---------------------------------------------------------------- fairy grove
export function makeGrove() {
  const g = new THREE.Group(), b = new Builder(), gl = new Builder();
  const caps = [0xff7ad9, 0x7ad7ff, 0xb48aff, 0x7affc4];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 22 + (i % 2) * 4, h = 6 + (i % 3) * 3, x = Math.cos(a) * r, z = Math.sin(a) * r;
    b.cyl(0.9, 1.3, h, x, h / 2, z, 0xf4ecd8, 0, 0, 0, 8); gl.sph(3.6 + (i % 3), x, h + 0.6, z, caps[i % 4], 1, 0.5, 1, 12);
    for (let k = 0; k < 4; k++) b.sph(0.4, x + Math.cos(k * 1.6) * 2.4, h + 0.2, z + Math.sin(k * 1.6) * 2.4, 0xffffff, 1, 0.5, 1, 6); }
  b.cyl(6.5, 7.2, 1.6, 0, 0.8, 0, 0xd9d2e8, 0, 0, 0, 18).cyl(1.2, 1.6, 4, 0, 2.6, 0, 0xd9d2e8, 0, 0, 0, 10).cyl(2.6, 1.2, 0.8, 0, 4.8, 0, 0xe8e2f4, 0, 0, 0, 12);
  for (let i = 0; i < 30; i++) { const a = i * 0.83, r = 9 + (i % 7) * 2; b.cyl(0.06, 0.06, 0.8, Math.cos(a) * r, 0.4, Math.sin(a) * r, 0x4fbf3c, 0, 0, 0, 4); gl.sph(0.35, Math.cos(a) * r, 0.9, Math.sin(a) * r, caps[i % 4], 1, 0.7, 1, 6); }
  g.add(b.mesh()); const gm = gl.mesh(false, vcGlow); gm.castShadow = false; g.add(gm);
  const w = makeWater(5.6); w.position.y = 1.65; g.add(w);
  const sp = []; for (let i = 0; i < 10; i++) { const s = glowSprite(caps[i % 4], 1.6, 0.9); g.add(s); sp.push(s); }
  g.userData.update = (t) => sp.forEach((s, i) => { const a = t * (0.4 + i * 0.05) + i * 2.1, r = 6 + (i % 4) * 4; s.position.set(Math.cos(a) * r, 3 + Math.sin(t * 1.3 + i) * 1.6 + (i % 3) * 2, Math.sin(a) * r); });
  return g;
}

// ---------------------------------------------------------------- corruption
export function makeVoidAltar() {
  const g = new THREE.Group(), b = new Builder(), gl = new Builder();
  b.cyl(6, 7, 1, 0, 0.5, 0, 0x2a1e2e, 0, 0, 0, 8).box(3, 4, 3, 0, 3, 0, 0x3a2a40);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(1, 6 + (i % 2) * 3, 1, Math.cos(a) * 9, 3, Math.sin(a) * 9, 0x231828, 0.15 * Math.sin(a), a, 0.15); }
  gl.cone(1.3, 4, 0, 7, 0, 0xc04aff, 0, 0, 0, 5).cone(1.3, 2, 0, 4.6, 0, 0x7a2ab0, Math.PI, 0, 0, 5);
  g.add(b.mesh(true)); g.add(gl.mesh(true, vcGlow)); const s = glowSprite(0xb04fff, 12, 0.5); s.position.y = 6; g.add(s);
  return g;
}
export function makeVoidSpike(s = 1) { return new Builder().cone(0.9 * s, 6 * s, 0, 3 * s, 0, 0x3a2148, 0.1, 0, 0.15, 5).cone(0.6 * s, 4 * s, 1.2 * s, 2 * s, 0.4 * s, 0x55306a, 0, 0, -0.4, 5).mesh(true); }

// ---------------------------------------------------------------- caverns: a hollow rock dome with an entrance at local +z
export function makeDome(R) {
  const g = new THREE.Group(), b = new Builder(), gl = new Builder(), rng = mulberry32(R * 77 | 0);
  const N = Math.round(R * 0.5);
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, ad = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));   // +z = angle PI/2 in (cos, sin)
    const x = Math.cos(a) * R, z = Math.sin(a) * R, s = 5 + rng() * 2.5;
    if (ad < 0.24) { b.ico(3, x, 17, z, 0x6f6a74, 1.6, 0.9, 1.2, 0, a); continue; }       // lintel above the opening
    b.ico(s, x, s * 0.9, z, rng() < 0.5 ? 0x7d7a84 : 0x6f6a74, 1.1, 1.5, 1.1, 0, a).ico(s * 0.8, x * 1.02, s * 2.3, z * 1.02, 0x87848e, 1.2, 1, 1.1, 0, a + 1);
  }
  // entrance pillars
  for (const sx of [-1, 1]) { const a = Math.PI / 2 + sx * 0.3; b.ico(4.2, Math.cos(a) * R, 5, Math.sin(a) * R, 0x5f5a64, 1, 2, 1, 0, a); }
  // roof cap
  const th = 0.95, S = (R + 4) / Math.sin(th);
  const cap = new THREE.SphereGeometry(S, 22, 9, 0, TAU, 0, th); const pos = cap.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = 1 + (Math.sin(x * 0.3) * Math.cos(z * 0.27) + Math.sin(y * 0.5 + x * 0.1)) * 0.05; pos.setXYZ(i, x * n, y * n, z * n); }
  cap.computeVertexNormals();
  const roof = new THREE.Mesh(cap, new THREE.MeshLambertMaterial({ color: 0x77737e, side: THREE.DoubleSide, map: tex.rock || null, flatShading: true }));
  roof.position.y = 15 - S * Math.cos(th); roof.scale.y = 0.75; roof.castShadow = true; roof.receiveShadow = true; g.add(roof);
  // floor + interior
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 2, 28), mat(0x3a3640)); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.05; floor.receiveShadow = true; g.add(floor);
  const cc = [0x6ff2ff, 0xb48aff, 0x7affc4];
  for (let i = 0; i < 14; i++) { const a = rng() * TAU, r = R * (0.45 + rng() * 0.42); if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.5) continue; const x = Math.cos(a) * r, z = Math.sin(a) * r, c = cc[i % 3];
    gl.cone(0.5 + rng() * 0.6, 2 + rng() * 3, x, 1.2, z, c, (rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5, 5); b.cone(1 + rng(), 3 + rng() * 4, x + 2, 1.5, z - 1, 0x5f5a64, 0, 0, 0, 6); }
  for (let i = 0; i < 8; i++) { const a = rng() * TAU, r = R * rng() * 0.8; b.cone(0.8 + rng() * 0.8, 4 + rng() * 4, Math.cos(a) * r, 13 - rng() * 2, Math.sin(a) * r, 0x5f5a64, Math.PI, 0, 0, 6); }   // stalactites
  g.add(b.mesh(true)); const gm = gl.mesh(true, vcGlow); gm.castShadow = false; g.add(gm);
  for (let i = 0; i < 5; i++) { const s = glowSprite(cc[i % 3], 9, 0.25); const a = i * 1.3 + 2; s.position.set(Math.cos(a) * R * 0.5, 3, Math.sin(a) * R * 0.5); g.add(s); }
  return g;
}

// ---------------------------------------------------------------- sawmill
export function makeSawmill() {
  const g = new THREE.Group(), b = new Builder();
  b.box(16, 0.8, 10, 0, 0.4, 0, WOOD_D);
  for (const [x, z] of [[-7.5, -4.5], [7.5, -4.5], [-7.5, 4.5], [7.5, 4.5]]) b.box(0.7, 9, 0.7, x, 4.9, z, WOOD);
  const rl = 9.2, ra = 0.45; b.box(17.5, 0.5, rl, 0, 10.3, -2.6, 0x5a4037, ra).box(17.5, 0.5, rl, 0, 10.3, 2.6, 0x5a4037, -ra);
  b.box(13, 1.2, 2.2, 0, 2.6, 0, 0x6e4126).box(13.4, 0.2, 2.6, 0, 3.3, 0, 0x5b6068);                            // saw table
  for (let i = 0; i < 5; i++) b.cyl(0.9, 0.9, 5, -11 - (i % 2) * 1.3, 0.9 + Math.floor(i / 2) * 1.6, -2 + (i % 3) * 1.8, 0x8a5a34, 0, 0, Math.PI / 2, 10);   // log pile
  for (let i = 0; i < 4; i++) b.box(5, 0.4, 1.3, 10.5, 0.6 + i * 0.42, -1.5 + (i % 2) * 0.6, WOOD_L, 0, 0.1 * i);                             // planks
  b.box(2.2, 2.4, 2.2, 0, 2.4, -3.2, 0x4a5058).cyl(0.3, 0.3, 1.4, 0, 3.4, -2.2, 0x2b2b2b, Math.PI / 2, 0, 0, 8);
  g.add(b.mesh());
  const blade = new Builder().cyl(2.4, 2.4, 0.15, 0, 0, 0, 0xcfd6dd, 0, 0, Math.PI / 2, 24).cyl(0.5, 0.5, 0.3, 0, 0, 0, 0x5b6068, 0, 0, Math.PI / 2, 10); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; blade.cone(0.25, 0.5, 0, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0xe9eef4, a, 0, 0, 3); }
  const bm = blade.mesh(); bm.position.set(0, 3.4, -0.4); g.add(bm); g.userData.blade = bm;
  const s = sign('SAWMILL', 5, 1.4); s.position.set(0, 8.4, 4.9); g.add(s);
  g.userData.update = (dt, busy) => { bm.rotation.x += dt * (busy ? 30 : 2); };
  return g;
}

// ---------------------------------------------------------------- resource nodes
export const NODE_DEF = {
  ice:   { name: 'Ice Crystals', drop: 'frost_crystal', hp: 3 },
  amber: { name: 'Amber Stump', drop: 'amber', hp: 3 },
  ore:   { name: 'Iron Ore', drop: 'iron_ore', hp: 4 },
  void:  { name: 'Void Crystal', drop: 'void_shard', hp: 4 },
};
export function makeNode(k) {
  const g = new THREE.Group(), b = new Builder(), gl = new Builder();
  if (k === 'ice') { b.ico(2, 0, 0.6, 0, SNOW, 1.4, 0.4, 1.2); gl.cone(0.8, 3.6, 0, 2, 0, ICE, 0, 0, 0, 5).cone(0.6, 2.6, 1.1, 1.5, 0.3, ICE_D, 0, 0, -0.45, 5).cone(0.55, 2.4, -1, 1.4, -0.4, ICE, 0.2, 0, 0.5, 5); }
  else if (k === 'amber') { b.cyl(1.6, 2, 2.4, 0, 1.2, 0, 0x7a4f2b, 0, 0, 0, 9).cyl(1.5, 1.5, 0.1, 0, 2.42, 0, 0xc98a58, 0, 0, 0, 9); gl.ico(0.7, 0.6, 2.7, 0.2, 0xffa62e, 1, 1.2, 1).ico(0.5, -0.6, 2.6, -0.4, 0xffc04a, 1, 1.3, 1).ico(0.4, 1.4, 1.6, 0.9, 0xff9a1e); }
  else if (k === 'ore') { b.ico(2.2, 0, 1.3, 0, 0x6f6a74, 1.2, 0.8, 1, 0, 1).ico(1.4, 1.6, 0.9, 0.6, 0x5f5a64); gl.box(0.6, 0.4, 0.5, 0.8, 2.2, 1.3, 0xd98a4a, 0.4, 0.3).box(0.5, 0.35, 0.5, -1.2, 1.6, 1.2, 0xe0a060, 0.2, 0.8).box(0.45, 0.4, 0.4, 0.2, 2.6, -1, 0xcfd6dd, 0.5); }
  else { b.ico(1.6, 0, 0.6, 0, 0x231828, 1.3, 0.5, 1.2); gl.cone(0.7, 3.8, 0, 2, 0, 0xc04aff, 0, 0, 0.1, 5).cone(0.5, 2.6, 0.9, 1.4, 0.3, 0x8a3ad0, 0, 0, -0.5, 5).cone(0.45, 2.2, -0.9, 1.2, -0.3, 0xd06aff, 0.3, 0, 0.5, 5); }
  const a = b.mesh(true), c = gl.mesh(true, vcGlow); c.castShadow = false; g.add(a, c);
  g.userData.setMined = (v) => { c.visible = !v; a.scale.setScalar(v ? 0.7 : 1); };
  return g;
}

// ---------------------------------------------------------------- the camp anvil (built from three parts found in the world)
export function makeAnvilStation(partModel) {
  const g = new THREE.Group(), b = new Builder();
  b.cyl(4.2, 4.6, 0.5, 0, 0.25, 0, 0x8f8c97, 0, 0, 0, 10).cyl(1.9, 2.3, 2.2, 0, 1.3, 0, 0x7a4f2b, 0, 0, 0, 10).cyl(1.95, 1.95, 0.1, 0, 2.42, 0, 0xc98a58, 0, 0, 0, 10);
  b.box(0.3, 2.8, 0.3, 3.3, 1.6, -1.5, WOOD_D, 0, 0, 0.2).box(1.3, 0.7, 0.7, 3.6, 3.0, -1.5, 0x5b6068, 0, 0, 0.2);                   // leaning hammer
  b.rbox(2.4, 1.4, 1.6, -3.4, 0.9, 1.2, 0x5a3520).cyl(0.8, 0.8, 0.3, -3.4, 1.7, 1.2, 0xff6a1e, 0, 0, 0, 8);                          // little forge bucket of coals
  g.add(b.mesh());
  const ghost = new Builder().box(4.4, 1.2, 1.8, 0, 3.2, 0, 0xffffff).mesh(false, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
  g.add(ghost);
  const parts = {};
  for (const [k, x, z] of [['base', 0, 0], ['back', -1.2, 0], ['front', 1.3, 0]]) { const m = partModel('anvil_' + k); m.scale.setScalar(1.35); m.position.set(x, 2.45, z); m.rotation.y = Math.PI / 2; g.add(m); parts[k] = m; }
  parts.base.position.y = 2.45; parts.back.position.y = 2.45 + 0.6; parts.front.position.y = 2.45 + 0.6;
  const s = sign('ANVIL', 3.4, 1.0); s.position.set(0, 5.6, 0); g.add(s);
  g.userData.setParts = (a) => { let n = 0; for (const k in parts) { parts[k].visible = !!a[k]; if (a[k]) n++; } ghost.visible = n < 3; };
  return g;
}
