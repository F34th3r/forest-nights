// Camp + building models in the look of the original game: soft Roblox-style plastic and wood-grain parts,
// salmon/peach fresh wood at camp, dark reddish-brown planks on the old buildings in the forest. All built from primitives.
import { THREE, Builder, tex } from './gfx.js';
import { patchFireLight } from './shaders.js';

// ---------------------------------------------------------------- materials: vertex colours x a light wood-grain texture
let grainTex = null, plankTex = null; const M = {};
function grain() {
  if (grainTex) return grainTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { const y = r() * 256; g.strokeStyle = `rgba(90,60,40,${0.08 + r() * 0.14})`; g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.5); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = r() * 256, y = r() * 256; g.strokeStyle = 'rgba(90,60,40,0.25)'; g.lineWidth = 1.2; for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x, y, 5 * k + 3, 2.2 * k + 1, 0, 0, 7); g.stroke(); } }
  grainTex = new THREE.CanvasTexture(c); grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping; grainTex.colorSpace = THREE.SRGBColorSpace; grainTex.anisotropy = 4;
  return grainTex;
}
function planks() {   // vertical board seams for the old buildings
  if (plankTex) return plankTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ededed'; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.15})`; g.fillRect(i * 32, 0, 32, 256); g.fillStyle = 'rgba(40,20,12,0.55)'; g.fillRect(i * 32, 0, 2.5, 256); for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(60,35,22,${0.1 + r() * 0.15})`; g.fillRect(i * 32 + 4 + r() * 24, r() * 256, 1, 20 + r() * 60); } g.fillStyle = 'rgba(30,20,15,0.6)'; g.fillRect(i * 32 + 14, 30 + r() * 20, 2, 2); g.fillRect(i * 32 + 14, 200 + r() * 20, 2, 2); }
  plankTex = new THREE.CanvasTexture(c); plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.colorSpace = THREE.SRGBColorSpace; plankTex.anisotropy = 4;
  return plankTex;
}
const woodMat = () => M.wood || (M.wood = patchFireLight(new THREE.MeshLambertMaterial({ vertexColors: true, map: grain() })));
const plankMat = () => M.plank || (M.plank = patchFireLight(new THREE.MeshLambertMaterial({ vertexColors: true, map: planks() })));
const plainMat = () => M.plain || (M.plain = patchFireLight(new THREE.MeshLambertMaterial({ vertexColors: true })));
const glowMat = () => M.glow || (M.glow = new THREE.MeshBasicMaterial({ vertexColors: true }));
const W = (b) => b.mesh(false, woodMat()), PLK = (b) => b.mesh(false, plankMat()), PL = (b) => b.mesh(false, plainMat());

// palette (sampled from the reference screenshots)
const FW = 0xd99a74, FW_L = 0xf0c8a8, FW_D = 0xb8744f;   // fresh camp wood: salmon / peach
const OLD = 0x5e3a2e, OLD_L = 0x74493a, OLD_D = 0x3f271f; // weathered buildings: dark reddish brown
const RED = 0xe0523c, STEEL = 0xd2c4c6, NAVY = 0x2e3f6e;

function canvasPlane(w, h, cw, ch, draw) {
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: true }));
  m.userData.redraw = (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, cw, ch); draw(g, cw, ch, ...a); t.needsUpdate = true; };
  return m;
}

// ================================================================ CAMPFIRE (levels 1..6 look like the original's stages)
let logGeo = null, logMats = null;
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
// a log between two points (fresh salmon wood, pale cut rings)
function logAB(ax, ay, az, bx, by, bz, r, dark = false) {
  if (!logGeo) { logGeo = new THREE.CylinderGeometry(1, 1, 1, 12); const side = new THREE.MeshLambertMaterial({ map: tex.wood }), ring = new THREE.MeshLambertMaterial({ map: tex.ring }); logMats = [side, ring, ring]; logMats.dark = [new THREE.MeshLambertMaterial({ map: tex.wood, color: 0x6a4a3a }), ring, ring]; }
  _d.set(bx - ax, by - ay, bz - az); const len = _d.length(); _d.normalize();
  const m = new THREE.Mesh(logGeo, dark ? logMats.dark : logMats); m.scale.set(r, len, r); m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.quaternion.setFromUnitVectors(_up, _d); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function rebuildFirePile(pile, deco, level, lit = true) {
  pile.clear(); deco.clear();
  const L = (...a) => pile.add(logAB(...a));
  const stones = (n, r, s, y = 0.5) => { const b = new Builder(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (i % 2) * 0.15; b.ico(s * (0.85 + (i % 3) * 0.15), Math.cos(a) * r, y, Math.sin(a) * r, [0xeadcdc, 0xd9c6c8, 0xf2e8e6, 0xcdb9bc][i % 4], 1.3, 0.75, 1.1, 0, i); } deco.add(PL(b)); };
  const teepee = (n, rad, top, r) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.3; L(Math.cos(a) * rad, r * 0.6, Math.sin(a) * rad, Math.cos(a) * 0.35, top, Math.sin(a) * 0.35, r, !lit); } };
  if (!lit) {                                               // a cross of cold logs
    L(-3, 0.75, -1.6, 3, 0.75, 1.6, 0.75, true); L(-3, 1.4, 1.6, 3, 1.4, -1.6, 0.75, true); L(-0.8, 0.72, -2.8, 0.9, 0.72, 2.6, 0.7, true);
  } else if (level <= 1) {                                  // a small teepee of fresh logs
    teepee(5, 2.5, 4.8, 0.75);
  } else if (level === 2) {
    teepee(6, 2.8, 5.4, 0.8); stones(6, 5.2, 0.95); L(-8, 0.8, 2.5, -5, 0.8, 6, 0.8);
  } else if (level <= 4) {                                  // teepee + pale stone ring + a spare log
    const s = level === 3 ? 1 : 1.2; teepee(level === 3 ? 6 : 8, 3 * s, 5.8 * s, 0.8 * s); stones(level === 3 ? 9 : 12, 6.2 * s, 1.25 * s, 0.55);
    L(-9 * s, 0.85, 3.5, -6.4 * s, 0.85, 7.6, 0.85);
  } else {                                                  // big stacked pile on a wide boulder base
    const s = level === 5 ? 1 : 1.22, b = new Builder();
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; b.ico(3.2 * s, Math.cos(a) * 6.4 * s, 1.1 * s, Math.sin(a) * 6.4 * s, [0xc9aeb0, 0xb89ea2, 0xd6bec0][i % 3], 1.25, 0.55, 1.1, 0, i); }
    b.cyl(6.6 * s, 7.4 * s, 1.6 * s, 0, 0.8 * s, 0, 0xa8908f, 0, 0, 0, 14); deco.add(PL(b));
    const rows = level === 5 ? [5, 4, 3, 2] : [6, 5, 4, 3, 2, 1];
    rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.75 * s, y = 2.4 * s + row * 1.5 * s; L(x, y, -4.2 * s, x, y, 4.2 * s, 0.85 * s, !lit); } });
  }
}

// ================================================================ CRAFTING BENCH (tiers 1..5)
export function makeBench2() {
  const g = new THREE.Group(), tiers = new THREE.Group(); g.add(tiers);
  // the table: light salmon wood, pale leg caps, long and low like the original
  const t = new Builder();
  t.rbox(11, 0.6, 4.6, 0, 3.2, 0, FW, 0, 0, 0, 0.12).rbox(10.6, 0.15, 4.2, 0, 3.55, 0, FW_L, 0, 0, 0, 0.05);
  for (const [x, z] of [[-4.6, -1.7], [4.6, -1.7], [-4.6, 1.7], [4.6, 1.7]]) t.rbox(0.95, 2.9, 0.95, x, 1.6, z, FW_D, 0, 0, 0, 0.1).rbox(1.25, 0.7, 1.25, x, 0.35, z, FW_L, 0, 0, 0, 0.12);
  t.box(9.4, 0.45, 0.5, 0, 0.9, -1.7, FW_D).box(9.4, 0.45, 0.5, 0, 0.9, 1.7, FW_D);
  g.add(W(t));
  // tier dressings (built once, toggled)
  const T = [];
  {   // 1: a hammer, nails and a blue chisel on the top
    const b = new Builder(); b.box(0.25, 0.25, 2.2, 3.6, 3.75, 0.3, 0x8a5a34, 0, 0.3).rbox(0.7, 0.5, 0.5, 3.25, 3.8, -0.75, 0x707680, 0, 0.3).cyl(0.18, 0.18, 2.6, 4.2, 3.78, 1.5, 0x2f63c8, Math.PI / 2, 0.6, 0, 8).cone(0.18, 0.4, 4.95, 3.78, 2.6, 0xd0d6dd, Math.PI / 2, 0.6, 0, 6);
    for (let i = 0; i < 6; i++) b.cyl(0.05, 0.05, 0.6, -3.5 + i * 0.25, 3.82, 0.6 + (i % 2) * 0.3, 0xb9c0c9, Math.PI / 2, i, 0, 4);
    T[1] = W(b);
  }
  {   // 2: pegboard with wrench, hammer and saw, a green work mat and a crate of blueprints
    const b = new Builder(); b.rbox(10.6, 4, 0.4, 0, 5.6, -2.2, 0xd08a52, 0, 0, 0, 0.1).box(0.6, 4.6, 0.6, -5.2, 5.4, -2.2, FW_D).box(0.6, 4.6, 0.6, 5.2, 5.4, -2.2, FW_D);
    b.box(0.3, 1.9, 0.15, -3.6, 5.6, -1.95, 0x3a3a3e).torus(0.36, 0.13, -3.6, 6.65, -1.95, 0x3a3a3e, 0, 0, 0)       // wrench
     .box(0.3, 1.9, 0.18, -1.4, 5.4, -1.95, 0x2b2b2b).box(1.3, 0.55, 0.3, -1.4, 6.4, -1.95, 0x9aa3ad)                  // hammer
     .box(3.6, 0.9, 0.08, 2.0, 6.2, -1.95, 0x4a4f56, 0, 0, -0.06).box(1.0, 0.75, 0.2, 4.1, 6.3, -1.95, 0x2b2b2b);      // saw
    b.box(7.4, 0.06, 3.0, -1.2, 3.62, 0.3, 0x2f5a3e).rbox(2.6, 0.9, 1.6, 3.4, 4.0, -0.9, 0xc98a58, 0, 0, 0, 0.08).cyl(0.35, 0.35, 1.5, 3.1, 4.4, -0.9, 0x3a8fe0, 0, 0, Math.PI / 2, 10).cyl(0.35, 0.35, 1.5, 3.8, 4.4, -0.9, 0x3a8fe0, 0, 0, Math.PI / 2, 10);
    T[2] = W(b);
  }
  {   // 3: steel-blue metal bench with a vise and a toolbox
    const b = new Builder(); b.rbox(11.2, 0.5, 4.8, 0, 3.6, 0, 0x6f88b0, 0, 0, 0, 0.08).rbox(10.8, 4, 0.35, 0, 5.8, -2.3, 0x6f88b0, 0, 0, 0, 0.1);
    b.box(0.3, 1.9, 0.15, -3.6, 5.8, -2.05, 0x22262c).torus(0.36, 0.13, -3.6, 6.85, -2.05, 0x22262c, 0, 0, 0).box(0.3, 1.9, 0.18, -1.4, 5.6, -2.05, 0x22262c).box(1.3, 0.55, 0.3, -1.4, 6.6, -2.05, 0xd0d6dd).box(3.6, 0.9, 0.08, 2.0, 6.4, -2.05, 0x22262c);
    b.rbox(1.5, 1.1, 1.2, 4.4, 4.4, 1.6, 0x2f63c8, 0, 0, 0, 0.12).box(0.4, 1.4, 1.2, 3.7, 4.6, 1.6, 0x24509e).cyl(0.09, 0.09, 2.2, 4.4, 4.5, 2.4, 0xd0d6dd, Math.PI / 2, 0, 0.4, 6);
    b.rbox(2.6, 1.0, 1.4, -3, 4.35, 0.6, 0xd9402e, 0, 0, 0, 0.1).box(1.2, 0.2, 0.3, -3, 5.0, 0.6, 0x22262c);
    T[3] = PL(b);
  }
  {   // 4: green machine bench with three work lamps
    const b = new Builder(); b.rbox(11.4, 0.6, 5, 0, 3.6, 0, 0x2f6a52, 0, 0, 0, 0.1).rbox(10.8, 3.4, 0.6, 0, 5.6, -2.3, 0x2a5a46, 0, 0, 0, 0.3).rbox(9.8, 2.4, 0.3, 0, 5.6, -1.95, 0x1d4a38, 0, 0, 0, 0.2);
    for (const x of [-3.6, 0, 3.6]) b.box(0.25, 1.4, 0.25, x, 7.8, -2.3, 0x22262c).rbox(1.8, 0.6, 0.8, x, 8.6, -2.1, 0x22262c, 0, 0, 0, 0.1);
    b.box(2.6, 0.1, 1.2, -3.4, 3.95, 1.4, 0x22262c).box(2.6, 0.1, 1.2, 3.4, 3.95, 1.4, 0x22262c);
    T[4] = PL(b);
    const lamps = new Builder(); for (const x of [-3.6, 0, 3.6]) lamps.box(1.5, 0.15, 0.5, x, 8.28, -1.95, 0xfff2c0); T[4].add(lamps.mesh(false, glowMat()));
  }
  {   // 5: dark steel with gold trim and a glowing forest gem
    const b = new Builder(); b.rbox(11.6, 0.6, 5.2, 0, 3.6, 0, 0x2b2f3a, 0, 0, 0, 0.1).box(11.8, 0.25, 0.3, 0, 3.95, 2.6, 0xf2b632).box(11.8, 0.25, 0.3, 0, 3.95, -2.6, 0xf2b632).box(0.3, 0.25, 5.4, 5.85, 3.95, 0, 0xf2b632).box(0.3, 0.25, 5.4, -5.85, 3.95, 0, 0xf2b632).rbox(10.8, 4.6, 0.6, 0, 6.2, -2.3, 0x2b2f3a, 0, 0, 0, 0.3).box(11, 0.3, 0.7, 0, 8.6, -2.3, 0xf2b632);
    b.cyl(1.1, 1.4, 0.6, 0, 4.2, -0.6, 0xf2b632, 0, 0, 0, 10);
    T[5] = PL(b);
    const gm = new Builder().cone(0.7, 1.6, 0, 5.4, -0.6, 0x3fd96a, 0, 0, 0, 5).cone(0.7, 0.6, 0, 4.45, -0.6, 0x1f9a48, Math.PI, 0, 0, 5).box(9.6, 0.14, 0.1, 0, 7.6, -1.95, 0x7affc4); T[5].add(gm.mesh(false, glowMat()));
  }
  for (let i = 1; i <= 5; i++) { T[i].visible = false; tiers.add(T[i]); }
  // the two counter plates hanging off the front edge: wood (orange) and scrap (grey)
  const plate = (x, bg, icon) => {
    const p = canvasPlane(3.6, 1.6, 240, 108, (k, w, h, n) => {
      k.fillStyle = bg; k.fillRect(0, 0, w, h); k.strokeStyle = 'rgba(0,0,0,0.35)'; k.lineWidth = 8; k.strokeRect(4, 4, w - 8, h - 8);
      icon(k); k.font = "800 60px Nunito, Arial"; k.textAlign = 'right'; k.textBaseline = 'middle'; k.fillStyle = '#fff'; k.fillText(String(n), w - 22, h / 2 + 4);
    });
    p.position.set(x, 2.75, 2.42); g.add(p);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.7, 0.15), new THREE.MeshLambertMaterial({ color: 0x4a2f22 })); back.position.set(x, 2.75, 2.33); g.add(back);
    return p;
  };
  const logIcon = (k) => { k.save(); k.translate(50, 56); k.scale(0.85, 0.85); k.rotate(-0.25); k.fillStyle = '#f2c79a'; k.fillRect(-18, -30, 36, 60); k.fillStyle = '#ffdcb8'; k.beginPath(); k.ellipse(0, -30, 18, 8, 0, 0, 7); k.fill(); k.strokeStyle = '#c98a58'; k.lineWidth = 3; k.beginPath(); k.ellipse(0, -30, 9, 4, 0, 0, 7); k.stroke(); k.restore(); };
  const boltIcon = (k) => { k.save(); k.translate(50, 54); k.scale(0.85, 0.85); k.rotate(-0.7); k.fillStyle = '#f2ece8'; k.fillRect(-6, -30, 12, 52); k.fillRect(-16, -36, 32, 12); k.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = -18; y < 20; y += 8) k.fillRect(-6, y, 12, 2); k.restore(); };
  const pw = plate(-2.1, '#e0523c', logIcon), ps = plate(2.1, '#8a7a76', boltIcon);
  g.userData.setCounts = (w, s) => { pw.userData.redraw(w); ps.userData.redraw(s); };
  g.userData.setTier = (n) => { for (let i = 1; i <= 5; i++) T[i].visible = i <= n && (i <= 2 || i === n); if (n >= 3) { T[1].visible = false; T[2].visible = false; } };
  g.userData.setCounts(0, 0); g.userData.setTier(1);
  return g;
}

// ================================================================ GRINDER: red base, two big cogs, diamond-plate hopper
let diamondTex = null;
function diamond() {
  if (diamondTex) return diamondTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#e9e1e2'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) { g.save(); g.translate(x + ((y / 16) % 2) * 8 + 4, y + 8); g.rotate(((y / 16) % 2 ? 0.8 : -0.8)); g.fillStyle = 'rgba(150,135,138,0.6)'; g.fillRect(-5, -1.3, 10, 2.6); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(-5, -1.3, 10, 1); g.restore(); }
  diamondTex = new THREE.CanvasTexture(c); diamondTex.wrapS = diamondTex.wrapT = THREE.RepeatWrapping; diamondTex.repeat.set(3, 3); diamondTex.colorSpace = THREE.SRGBColorSpace;
  return diamondTex;
}
function cog(r, teeth, color) { const b = new Builder(); b.cyl(r, r, 0.5, 0, 0, 0, color, Math.PI / 2, 0, 0, 20).cyl(r * 0.32, r * 0.32, 0.65, 0, 0, 0, 0x8a7072, Math.PI / 2, 0, 0, 10); for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2; b.box(0.5, r * 0.26, 0.5, Math.cos(a) * r, Math.sin(a) * r, 0, color, 0, 0, a + Math.PI / 2); } return PL(b); }
export function makeGrinder2() {
  const g = new THREE.Group();
  // base: chamfered red box, wider at the bottom
  const base = new Builder();
  base.rbox(6.4, 2.6, 4.6, 0, 1.3, 0, RED, 0, 0, 0, 0.25).rbox(6.9, 0.5, 5.0, 0, 0.25, 0, 0xc4402d, 0, 0, 0, 0.15).box(6.0, 0.3, 4.2, 0, 2.7, 0, 0xb03a2a);
  g.add(PL(base));
  // hopper: an upside-down truncated pyramid with a checker plate texture
  const hop = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 3.1, 1.9, 4, 1, true), patchFireLight(new THREE.MeshLambertMaterial({ map: diamond(), color: 0xf4ecec, side: THREE.DoubleSide })));
  hop.rotation.y = Math.PI / 4; hop.scale.set(1.15, 1, 0.82); hop.position.y = 3.8; hop.castShadow = true; hop.receiveShadow = true; g.add(hop);
  const rim = new Builder(); rim.box(8.2, 0.35, 0.4, 0, 4.75, 2.8, 0xd8cfd0).box(8.2, 0.35, 0.4, 0, 4.75, -2.8, 0xd8cfd0).box(0.4, 0.35, 5.8, 4.0, 4.75, 0, 0xd8cfd0).box(0.4, 0.35, 5.8, -4.0, 4.75, 0, 0xd8cfd0).box(5.2, 0.15, 3.4, 0, 2.95, 0, 0x3a3236);
  g.add(PL(rim));
  // big cogs on the front face
  const cogs = [cog(1.35, 12, 0xe2c2bc), cog(1.35, 12, 0xe2c2bc)]; cogs[0].position.set(-1.6, 1.35, 2.45); cogs[1].position.set(1.6, 1.35, 2.45); g.add(...cogs);
  // navy sack bundle with tan straps tucked against the side (as in the original camp)
  const sack = new Builder(); sack.rbox(2.6, 1.7, 2.4, 4.9, 0.85, 0.9, NAVY, 0, 0.2, 0, 0.45).rbox(2.2, 1.4, 2.0, 4.7, 2.0, 0.6, 0x3a4f85, 0, 0.5, 0, 0.45).box(0.35, 1.8, 2.5, 5.4, 0.9, 0.95, 0xc9a37a, 0, 0.2).box(2.7, 0.3, 0.3, 4.9, 1.4, 2.15, 0xc9a37a, 0, 0.2);
  g.add(W(sack));
  g.userData.update = (dt, active) => { const sp = active ? 6 : 0.6; cogs[0].rotation.z += dt * sp; cogs[1].rotation.z -= dt * sp; hop.position.y = 3.8 + (active ? Math.sin(performance.now() * 0.06) * 0.05 : 0); };
  return g;
}

// ================================================================ MISSING KID LOCATIONS board
export function makeBoard2() {
  const g = new THREE.Group();
  const b = new Builder();
  for (const x of [-6.6, 6.6]) b.rbox(1.0, 4, 1.0, x, 2.6, -0.1, 0x5a3424, 0, 0, 0, 0.1).rbox(1.7, 1.2, 1.7, x, 0.6, -0.1, 0x4a2a1c, 0, 0, 0, 0.12);
  b.rbox(15.4, 7.4, 0.6, 0, 7.6, -0.1, 0x6a4030, 0, 0, 0, 0.15);
  g.add(W(b));
  const nails = new Builder(); for (const [x, y] of [[-7.2, 11], [7.2, 11], [-7.2, 4.2], [7.2, 4.2]]) nails.cyl(0.14, 0.14, 0.1, x, y, 0.25, 0x2b2b2b, Math.PI / 2, 0, 0, 6); g.add(PL(nails));
  const face = canvasPlane(14.8, 7, 740, 350, (k, w, h, kids) => {
    k.font = "400 46px 'Gochi Hand', 'Patrick Hand', cursive"; k.fillStyle = '#f6ead8'; k.textAlign = 'center'; k.fillText('MISSING KID LOCATIONS', w / 2, 52);
    kids.forEach((kid, i) => {
      const x = 28 + i * 178, y = 82, pw = 150, ph = 230; k.save(); k.translate(x + pw / 2, y + ph / 2); k.rotate((i % 2 ? 1 : -1) * 0.025); k.translate(-pw / 2, -ph / 2);
      k.fillStyle = '#f8f6f2'; k.fillRect(0, 0, pw, ph); k.font = '900 30px Nunito, Arial'; k.fillStyle = kid.saved ? '#2d9a2f' : '#d9261c'; k.fillText(kid.saved ? 'FOUND' : 'MISSING', pw / 2, 34);
      // crayon-style kid drawing
      const c = '#' + kid.color.toString(16).padStart(6, '0'); k.fillStyle = c; k.fillRect(pw / 2 - 26, 52, 52, 44); k.fillStyle = '#f5d14a'; k.fillRect(pw / 2 - 20, 62, 40, 34); k.fillStyle = '#222'; k.fillRect(pw / 2 - 12, 72, 6, 8); k.fillRect(pw / 2 + 6, 72, 6, 8); k.fillRect(pw / 2 - 8, 86, 16, 3);
      k.fillStyle = '#f2f2ee'; k.fillRect(pw / 2 - 24, 98, 48, 46); k.fillStyle = c; k.fillRect(pw / 2 - 24, 98, 48, 10); k.fillStyle = '#333'; k.fillRect(pw / 2 - 20, 144, 16, 30); k.fillRect(pw / 2 + 4, 144, 16, 30);
      k.font = "400 24px 'Patrick Hand', cursive"; k.fillStyle = '#222'; k.fillText(kid.name.toLowerCase(), pw / 2, 200);
      if (kid.dir && !kid.saved) { k.font = '800 14px Nunito, Arial'; k.fillStyle = '#7a1f1f'; k.fillText('to the ' + kid.dir, pw / 2, 222); }
      if (!kid.saved && !kid.found) { k.fillStyle = '#111'; for (let s = 0; s < 70; s++) { k.globalAlpha = 0.85; k.lineWidth = 9; k.strokeStyle = '#111'; k.beginPath(); const yy = 44 + (s % 35) * 4.6; k.moveTo(18 + Math.sin(s) * 6, yy); k.lineTo(pw - 18 + Math.cos(s) * 6, yy + 3); k.stroke(); } k.globalAlpha = 1; }
      if (kid.saved) { k.strokeStyle = '#2d9a2f'; k.lineWidth = 6; k.beginPath(); k.arc(pw / 2, 120, 62, 0, 7); k.stroke(); }
      k.restore();
    });
  });
  face.position.set(0, 7.6, 0.22); g.add(face);
  g.userData.draw = (kids) => face.userData.redraw(kids);
  return g;
}

// ================================================================ kid tents (red, blue, yellow, purple in rescue order)
export function makeKidTent(color) {
  const b = new Builder(), w = 8, d = 10, h = 6.2, sl = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
  b.box(sl, 0.2, d, -w / 4, h / 2, 0, color, 0, 0, ang).box(sl, 0.2, d, w / 4, h / 2, 0, color, 0, 0, -ang);
  const darker = new THREE.Color(color).multiplyScalar(0.7).getHex();
  b.box(0.1, h * 0.95, 0.1, 0, h * 0.5, d / 2 + 0.05, darker);                                             // door seam
  b.box(w * 0.98, 0.1, 0.1, 0, 0.1, d / 2, darker).cyl(0.18, 0.18, d + 1, 0, h + 0.05, 0, 0xc98a58, Math.PI / 2, 0, 0, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.1, 0.1, 1.4, sx * (w / 2 + 1.1), 0.6, sz * (d / 2 - 0.5), 0xe8e2d8, 0, 0, sx * 0.5, 5);
  const m = PL(b); m.material = patchFireLight(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  // triangular front + back panels
  const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, h); tri.closePath();
  const tm = patchFireLight(new THREE.MeshLambertMaterial({ color: darker, side: THREE.DoubleSide }));
  for (const z of [-d / 2, d / 2]) { const p = new THREE.Mesh(new THREE.ShapeGeometry(tri), tm); p.position.z = z; m.add(p); }
  const flap = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-1.6, 0); s.lineTo(1.6, 0); s.lineTo(0, 3.6); s.closePath(); return s; })()), new THREE.MeshBasicMaterial({ color: 0x1a1414, side: THREE.DoubleSide }));
  flap.position.set(0, 0.05, d / 2 + 0.06); m.add(flap);
  return m;
}
export function makeBedroll(color = 0xf08ac0) { const b = new Builder(); b.rbox(3.4, 0.7, 7, 0, 0.35, 0, color, 0, 0, 0, 0.35).rbox(2.6, 0.7, 1.4, 0, 0.75, -2.6, 0xfbe6f2, 0, 0, 0, 0.3).rbox(3.5, 0.3, 3.4, 0, 0.75, 1.6, new THREE.Color(color).multiplyScalar(0.85).getHex(), 0, 0, 0, 0.15); return PL(b); }

// ================================================================ OLD BUILDINGS IN THE FOREST
// Ranch cabin with a covered porch (keeps the old 22 x 18 wall footprint + a porch in front)
export function makeCabin2(variant = 0) {
  const g = new THREE.Group(), WD = 22, D = 18, H = 9.5, T = 0.8;
  const wl = new Builder();
  const wall = (w, h, x, y, z, ry) => wl.box(w, h, T, x, y, z, [OLD, OLD_L, 0x684034][variant % 3], 0, ry);
  wall(WD, H, 0, H / 2, -D / 2, 0); wall(D, H, -WD / 2, H / 2, 0, Math.PI / 2); wall(D, H, WD / 2, H / 2, 0, Math.PI / 2);
  wall((WD - 6) / 2, H, -(WD + 6) / 4, H / 2, D / 2, 0); wall((WD - 6) / 2, H, (WD + 6) / 4, H / 2, D / 2, 0); wall(6, H - 7.6, 0, H - (H - 7.6) / 2, D / 2, 0);
  g.add(PLK(wl));
  const b = new Builder();
  // foundation, corner posts, trims
  b.box(WD + 1, 0.8, D + 1, 0, 0.4, 0, 0x6f6a6c).box(WD + 0.2, 0.15, D + 0.2, 0, 0.85, 0, 0x4a3328);
  for (const [x, z] of [[-WD / 2, -D / 2], [WD / 2, -D / 2], [-WD / 2, D / 2], [WD / 2, D / 2]]) b.box(1, H + 0.2, 1, x, H / 2, z, OLD_D);
  // windows: white frames with four panes
  const win = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), p = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
    const [a1, a2, a3] = p(0, 5.2, 0.5); b.box(3.6, 3.2, 0.35, a1, a2, a3, 0xf2efe8, 0, ry); const [g1, g2, g3] = p(0, 5.2, 0.62); b.box(3.0, 2.6, 0.2, g1, g2, g3, 0x2a3440, 0, ry);
    const [c1, c2, c3] = p(0, 5.2, 0.72); b.box(0.2, 2.8, 0.12, c1, c2, c3, 0xf2efe8, 0, ry).box(3.2, 0.2, 0.12, c1, c2, c3, 0xf2efe8, 0, ry); const [s1, s2, s3] = p(0, 3.45, 0.75); b.box(4.0, 0.3, 0.6, s1, s2, s3, 0xf2efe8, 0, ry); };
  win(-7, D / 2, 0); win(7, D / 2, 0); win(-WD / 2, 0, -Math.PI / 2); win(WD / 2, 0, Math.PI / 2); win(-5, -D / 2, Math.PI);
  // door frame + porch light
  b.box(0.5, 7.8, 0.6, -3.1, 3.9, D / 2 + 0.2, 0xf2efe8).box(0.5, 7.8, 0.6, 3.1, 3.9, D / 2 + 0.2, 0xf2efe8).box(6.7, 0.5, 0.6, 0, 7.75, D / 2 + 0.2, 0xf2efe8).box(0.8, 0.8, 0.5, 4, 7.2, D / 2 + 0.5, 0x2b2b2b);
  // low gable roof, dark shingles, with an overhang that also covers the porch
  const rw = WD / 2 + 1.6, rise = 3.6, rl = Math.hypot(rw, rise), ra = Math.atan2(rise, rw), RC = [0x3a3433, 0x463a36, 0x33302f][variant % 3];
  b.box(rl, 0.5, D + 9, -rw / 2, H + rise / 2 + 0.2, 3.2, RC, 0, 0, ra).box(rl, 0.5, D + 9, rw / 2, H + rise / 2 + 0.2, 3.2, RC, 0, 0, -ra);
  b.box(0.6, 0.6, D + 9.2, 0, H + rise + 0.25, 3.2, 0x2b2626);
  for (const z of [-D / 2, D / 2]) for (let i = 0; i < 5; i++) b.box((WD - 1) * (1 - i / 5.2), 0.75, T, 0, H + 0.35 + i * 0.73, z, OLD_D);
  b.box(2.2, 4.2, 2.2, -6, H + 4.2, -3, 0x6f6a6c).box(2.6, 0.5, 2.6, -6, H + 6.4, -3, 0x4f4a4c);                          // chimney
  // porch: deck, posts, railing (gap for the steps), steps
  const PZ = D / 2 + 3.6;
  b.box(WD + 2, 0.7, 7, 0, 0.6, PZ, 0x7a5444).box(WD + 2, 0.12, 7, 0, 0.98, PZ, 0x8a6250);
  for (let i = 0; i < 12; i++) b.box(0.08, 0.02, 7, -WD / 2 + i * 2.1, 1.05, PZ, 0x5a3a2e);
  for (const x of [-WD / 2 - 0.6, -WD / 4, WD / 4, WD / 2 + 0.6]) b.box(0.7, H - 0.6, 0.7, x, H / 2 + 0.6, PZ + 3.1, OLD_D);
  for (const [x0, x1] of [[-WD / 2 - 0.6, -2.6], [2.6, WD / 2 + 0.6]]) { const len = x1 - x0, cx = (x0 + x1) / 2; b.box(len, 0.35, 0.35, cx, 3.6, PZ + 3.1, OLD_L).box(len, 0.3, 0.3, cx, 1.6, PZ + 3.1, OLD_L); for (let x = x0 + 0.6; x < x1; x += 0.9) b.box(0.18, 2.0, 0.18, x, 2.6, PZ + 3.1, OLD_L); }
  for (const s of [-1, 1]) { const z = PZ; b.box(0.35, 0.35, 7, s * (WD / 2 + 0.6), 3.6, z, OLD_L); }
  b.box(5.2, 0.5, 1.4, 0, 0.25, PZ + 4.2, 0x6a4a3c);
  g.add(PL(b));
  // furnished inside: bed, table, shelf, stove
  const f = new Builder();
  f.rbox(4.4, 1.2, 8, 7.6, 1.6, 1.6, 0x6a4030, 0, 0, 0, 0.1).rbox(4, 0.8, 7.2, 7.6, 2.4, 1.6, [0xd96a7a, 0x6a8fd0, 0x7fb06a][variant % 3], 0, 0, 0, 0.25).rbox(3, 0.6, 1.6, 7.6, 3, -1.4, 0xf4ecdc, 0, 0, 0, 0.2).box(4.4, 3, 0.5, 7.6, 2.3, -2.7, 0x6a4030);
  f.rbox(5, 0.4, 3, 2, 3, -2, 0x8a5a40).box(0.4, 2.8, 0.4, 0, 1.6, -3.2, 0x5a3424).box(0.4, 2.8, 0.4, 4, 1.6, -3.2, 0x5a3424).box(0.4, 2.8, 0.4, 0, 1.6, -0.8, 0x5a3424).box(0.4, 2.8, 0.4, 4, 1.6, -0.8, 0x5a3424);
  f.box(5, 6, 1.6, 7.5, 3.8, -7.9, 0x5a3424); for (let i = 0; i < 3; i++) f.box(4.8, 0.25, 1.5, 7.5, 2 + i * 1.8, -7.8, 0x7a4a34);
  f.rbox(3, 3.2, 2.6, -8.6, 2.4, 5.6, 0x2b2f3a, 0, 0, 0, 0.12).cyl(0.4, 0.4, 7, -8.6, 7.2, 5.2, 0x3a3f48, 0, 0, 0, 8);
  g.add(W(f));
  g.userData.size = { W: WD, D, H, T, porch: PZ };
  return g;
}
// Gambrel barn: vertical dark boards, loft window, open sliding doors, concrete footing
export function makeBarn2() {
  const g = new THREE.Group(), WD = 30, D = 24, H = 12, T = 0.9, C1 = 0x5a3328, C2 = 0x4c2b22;
  const wl = new Builder();
  wl.box(WD, H, T, 0, H / 2, -D / 2, C1).box(T, H, D, -WD / 2, H / 2, 0, C2).box(T, H, D, WD / 2, H / 2, 0, C2);
  wl.box((WD - 11) / 2, H, T, -(WD + 11) / 4, H / 2, D / 2, C1).box((WD - 11) / 2, H, T, (WD + 11) / 4, H / 2, D / 2, C1).box(11, H - 10, T, 0, H - (H - 10) / 2, D / 2, C1);
  for (const z of [-D / 2, D / 2]) { wl.box(WD - 0.5, 2.6, T, 0, H + 1.3, z, C1).box(WD - 7, 2.6, T, 0, H + 3.9, z, C1).box(WD - 15, 2.4, T, 0, H + 6.4, z, C1).box(WD - 22, 1.6, T, 0, H + 8.3, z, C1); }
  g.add(PLK(wl));
  const b = new Builder(), RC = 0x3a2f2c;
  for (const sx of [-1, 1]) b.box(7.4, 0.6, D + 2.6, sx * 12.2, H + 2.9, 0, RC, 0, 0, -sx * 1.05).box(9.6, 0.6, D + 2.6, sx * 4.6, H + 7.9, 0, RC, 0, 0, -sx * 0.34);
  b.box(0.7, 0.7, D + 2.8, 0, H + 9.4, 0, 0x2b2422);
  b.box(WD + 1.2, 1.0, D + 1.2, 0, 0.5, 0, 0x77726f);                                                     // concrete footing
  b.box(3.6, 3, 0.4, 0, H + 4.4, D / 2 + 0.4, 0x3f3a38).box(3, 2.4, 0.5, 0, H + 4.4, D / 2 + 0.45, 0x8fa6b5);   // loft window
  b.box(0.7, 10.4, 1.0, -5.8, 5.2, D / 2 + 0.2, 0x3a221b).box(0.7, 10.4, 1.0, 5.8, 5.2, D / 2 + 0.2, 0x3a221b).box(12.2, 0.7, 1.0, 0, 10.3, D / 2 + 0.2, 0x3a221b);
  b.box(5.6, 10, 0.5, -8.6, 5, D / 2 + 0.8, 0x4c2b22).box(5.6, 10, 0.5, 8.6, 5, D / 2 + 0.8, 0x4c2b22).box(17.8, 0.4, 0.4, 0, 10.6, D / 2 + 0.9, 0x2b2b2b);   // slid-open doors on a rail
  b.box(1.2, 0.4, 0.6, 3.6, 5, D / 2 + 1.2, 0x2b2b2b).box(1.2, 0.4, 0.6, -3.6, 5, D / 2 + 1.2, 0x2b2b2b);
  // inside: hay bales, loft beam, a cart
  b.rbox(4, 3, 3, -10, 2.5, -8, 0xd9b45a, 0, 0.2, 0, 0.3).rbox(4, 3, 3, -9.5, 2.5, -3.6, 0xcfa84e, 0, -0.1, 0, 0.3).rbox(4, 3, 3, -10, 5.5, -6, 0xe0bd62, 0, 0.3, 0, 0.3).box(WD - 1, 0.7, 0.7, 0, 9.6, 0, 0x3a221b);
  g.add(PL(b));
  g.userData.size = { W: WD, D, H, T, door: 11 };
  return g;
}
// Garage shed: single-slope roof, big double doors, a concrete apron in front
export function makeShed2() {
  const g = new THREE.Group(), WD = 14, D = 11, C1 = 0x6a3f30, C2 = 0x5a3428;
  const wl = new Builder(); wl.box(WD, 8, 0.6, 0, 4, -D / 2, C1).box(0.6, 9, D, -WD / 2, 4.5, 0, C2).box(0.6, 7.4, D, WD / 2, 3.7, 0, C2);
  g.add(PLK(wl));
  const b = new Builder();
  b.box(WD + 2.6, 0.45, D + 2.8, 0, 8.65, 0.3, 0x4a2d24, 0, 0, -0.11).box(0.7, 9, 0.7, -WD / 2, 4.5, D / 2, 0x3a221b).box(0.7, 7.6, 0.7, WD / 2, 3.8, D / 2, 0x3a221b).box(WD, 0.7, 0.6, 0, 8.1, D / 2, 0x3a221b, 0, 0, -0.11);
  b.box(WD + 1, 0.3, D + 6, 0, 0.15, 2.5, 0x7d7a7c);                                                      // concrete slab + apron
  b.box(5.6, 7, 0.4, -3.4, 3.6, D / 2 + 1.6, 0x7a4a36, 0, -0.9).box(0.5, 0.8, 0.3, -1.7, 3.6, D / 2 + 3.2, 0x2b2b2b, 0, -0.9);   // one door swung open
  b.box(5.6, 7, 0.4, 3.4, 3.6, D / 2 + 0.25, 0x7a4a36).box(0.5, 0.8, 0.3, 1.3, 3.6, D / 2 + 0.5, 0x2b2b2b).box(5.0, 0.3, 0.42, 3.4, 5.4, D / 2 + 0.3, 0x5a3428, 0, 0, 0.9);
  // inside: workbench, tool rack, oil drum, tyre
  b.rbox(9, 0.5, 2.6, -1, 3.2, -3.6, 0x8a5a40).box(0.5, 3, 0.5, -5, 1.5, -2.6, 0x5a3424).box(0.5, 3, 0.5, 3, 1.5, -2.6, 0x5a3424).box(0.5, 3, 0.5, -5, 1.5, -4.6, 0x5a3424).box(0.5, 3, 0.5, 3, 1.5, -4.6, 0x5a3424);
  b.box(9, 2.6, 0.2, -1, 6, -5.1, 0x4a3428).box(0.25, 2, 0.25, -3.6, 6, -4.9, 0xb9c0c9, 0, 0, 0.2).box(0.9, 0.5, 0.25, -3.8, 6.9, -4.9, 0x7d858f).box(0.25, 2.2, 0.25, -1, 6, -4.9, 0x7a4326).box(1.1, 0.7, 0.2, -1, 7, -4.9, 0x9a6a50);
  b.cyl(0.9, 0.9, 2.2, 5.2, 1.1, -3.2, 0x3f6fb5, 0, 0, 0, 10).torus(0.9, 0.4, 5, 0.45, 1, 0x1f2023, Math.PI / 2, 0, 0);
  g.add(PL(b));
  g.userData.size = { W: WD, D };
  return g;
}
// Fire lookout: tall braced legs, zig-zag stairs, a little cabin with pale green walls and white windows
export function makeTower2() {
  const g = new THREE.Group(), b = new Builder(), LEG = 0x5a3428, BR = 0x6a4030, Hh = 20;
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) b.box(0.9, Hh, 0.9, x * 1.05, Hh / 2, z * 1.05, LEG, z * -0.014, 0, x * 0.014);
  for (const y of [5, 11, 17]) { b.box(8.8, 0.5, 0.5, 0, y, -4.2, BR).box(8.8, 0.5, 0.5, 0, y, 4.2, BR).box(0.5, 0.5, 8.8, -4.2, y, 0, BR).box(0.5, 0.5, 8.8, 4.2, y, 0, BR); }
  for (const [y0, s] of [[8, 1], [14, -1]]) { b.box(0.4, 8.6, 0.4, 0, y0, -4.2, BR, 0, 0, s * 0.72).box(0.4, 8.6, 0.4, 0, y0, 4.2, BR, 0, 0, -s * 0.72).box(0.4, 8.6, 0.4, -4.2, y0, 0, BR, s * 0.72).box(0.4, 8.6, 0.4, 4.2, y0, 0, BR, -s * 0.72); }
  // zig-zag stairs on the +x side
  for (let f = 0; f < 3; f++) { const y0 = f * 6.7, dir = f % 2 ? -1 : 1; for (let i = 0; i < 9; i++) b.box(2.2, 0.25, 0.9, 5.6, y0 + 0.75 + i * 0.75, dir * (-3.6 + i * 0.9), 0x8a5a40); b.box(0.3, 0.3, 9, 6.7, y0 + 4.3, 0, BR, -dir * 0.65).box(2.4, 0.4, 2.2, 5.6, y0 + 6.7, dir * 4.4, 0x7a4a36); }
  // platform + railing
  b.box(12, 0.7, 12, 0, Hh, 0, 0x6a4030);
  for (const [x, z, w, d] of [[0, -5.8, 12, 0.3], [0, 5.8, 12, 0.3], [-5.8, 0, 0.3, 12], [5.8, 0, 0.3, 12]]) { b.box(w, 0.3, d, x, Hh + 2.4, z, BR); for (let k = -5; k <= 5; k += 1.25) b.box(0.18, 2.3, 0.18, w > 1 ? k : x, Hh + 1.3, w > 1 ? z : k, BR); }
  // cabin
  const CW = 0xb9d6b4;
  b.box(8, 5.2, 8, 0, Hh + 3, 0, CW).box(8.2, 0.4, 8.2, 0, Hh + 0.6, 0, 0x7a8a76);
  for (const [x, z, ry] of [[0, 4.05, 0], [0, -4.05, 0], [4.05, 0, Math.PI / 2], [-4.05, 0, Math.PI / 2]]) b.box(6.6, 2.8, 0.2, x, Hh + 3.6, z, 0x2a3440, 0, ry).box(6.8, 0.3, 0.3, x, Hh + 5.1, z, 0xf2efe8, 0, ry).box(6.8, 0.3, 0.3, x, Hh + 2.2, z, 0xf2efe8, 0, ry).box(0.25, 2.9, 0.3, x + (ry ? 0 : 0), Hh + 3.6, z, 0xf2efe8, 0, ry);
  b.box(12.6, 0.6, 12.6, 0, Hh + 6.1, 0, 0x5a3428).box(12, 0.3, 12, 0, Hh + 6.5, 0, 0x4a2d24);
  g.add(PL(b));
  return g;
}

// ================================================================ the kids' caves: a rocky hill with a dark mouth and a locked cell
export function makeCave(color) {
  const g = new THREE.Group(), b = new Builder(), R = [0x8d8a93, 0x7d7a84, 0x9a97a0, 0x6f6c76];
  // horseshoe of big boulders around the back (matches the colliders in world.js), opening towards +z
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i * 0.12), x = Math.cos(a) * 11.5, z = -Math.sin(a) * 11.5 + 2; b.ico(4.2 + (i % 3) * 0.8, x, 3.4, z, R[i % 4], 1.1, 1.3, 1.1, 1, i).ico(3.4, x * 0.92, 8.2, z * 0.92 - 0.4, R[(i + 1) % 4], 1.1, 0.8, 1.1, 1, i + 3); }
  // roof boulders over the back half + a lintel over the mouth
  b.ico(6.5, 0, 9.6, -4.5, R[2], 1.5, 0.7, 1.2, 1, 7).ico(5.2, -4, 10.4, -1, R[0], 1.2, 0.6, 1.1, 1, 5).ico(5.2, 4, 10.4, -1, R[1], 1.2, 0.6, 1.1, 1, 6).ico(4.4, 0, 10.8, 3.2, R[3], 1.5, 0.55, 0.9, 1, 9);
  // moss + vines on top
  b.ico(3, -2, 13.2, -3, 0x4f8a3a, 1.4, 0.4, 1.2, 1, 2).ico(2.4, 3, 13, -1, 0x5a9a42, 1.3, 0.4, 1.1, 1, 4); for (let i = 0; i < 5; i++) b.box(0.3, 3 + (i % 3), 0.3, -4 + i * 2, 8.8, 5.6, 0x3f7a2e);
  g.add(PL(b));
  // dark inside
  const dark = new THREE.Mesh(new THREE.CircleGeometry(7, 20), new THREE.MeshBasicMaterial({ color: 0x0d0b0e })); dark.rotation.x = -Math.PI / 2; dark.position.set(0, 0.06, -1); g.add(dark);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshBasicMaterial({ color: 0x0d0b0e })); back.position.set(0, 4.5, -5.5); g.add(back);
  // the cell: coloured frame + iron bars (the front lifts away when the kid is freed)
  const fr = new Builder(); fr.box(0.6, 8, 0.6, -4.3, 4, 4, color).box(0.6, 8, 0.6, 4.3, 4, 4, color).box(9.2, 0.7, 0.7, 0, 8, 4, color).box(9.2, 0.5, 0.7, 0, 0.25, 4, color);
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) fr.cyl(0.12, 0.12, 7.6, sx * 4.3, 3.9, 3 - k * 2, 0x3a3f48, 0, 0, 0, 6);
  g.add(PL(fr));
  const gate = new Builder(); for (let k = 0; k < 9; k++) gate.cyl(0.14, 0.14, 7.4, -3.6 + k * 0.9, 3.9, 4, 0x3a3f48, 0, 0, 0, 6); gate.box(8.2, 0.35, 0.35, 0, 2.2, 4, 0x3a3f48).box(8.2, 0.35, 0.35, 0, 5.8, 4, 0x3a3f48).rbox(1.1, 1.3, 0.6, 2.6, 4, 4.3, color, 0, 0, 0, 0.15).cyl(0.2, 0.2, 0.3, 2.6, 3.8, 4.65, 0x111111, Math.PI / 2, 0, 0, 6);
  const gm = PL(gate); g.add(gm);
  g.userData.setOpen = (v) => { gm.position.y = v ? 7.6 : 0; gm.scale.y = v ? 0.15 : 1; };
  return g;
}
