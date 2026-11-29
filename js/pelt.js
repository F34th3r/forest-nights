// Pelt Trader, modelled on 99 Nights in the Forest:
// he stands at the camp edge with a thought bubble showing the ONE pelt he wants from you next.
// Drop it in the dashed square at his feet (or use the prompt) and pick one of three rewards.
// Order: Bunny Foot -> Wolf Pelt -> Alpha Wolf Pelt -> Bear Pelt (Hunters get one extra Wolf Pelt trade).
// Every player has their own progress. He comes on day 2, then every 3 days, and leaves at nightfall.
import { THREE, Builder, tintModel } from './gfx.js';
import { Avatar } from './avatar.js';
import { ITEMS } from './config.js';
import { angDiff } from './util.js';

export const PELT_ORDER = ['bunny_foot', 'wolf_pelt', 'alpha_pelt', 'bear_pelt'];
export const PELT_POOL = {
  bunny_foot: ['old_flashlight', 'good_axe', 'good_sack'],
  wolf_pelt: ['spear', 'revolver', 'leather_body', 'good_axe', 'good_sack', 'old_rod'],
  alpha_pelt: ['rifle', 'strong_flashlight', 'giant_sack', 'good_sack', 'old_flashlight'],
  bear_pelt: ['strong_flashlight', 'strong_axe', 'iron_body'],
};
export const peltSteps = (cls) => (cls === 'hunter' ? ['bunny_foot', 'wolf_pelt', 'wolf_pelt', 'alpha_pelt', 'bear_pelt'] : PELT_ORDER);
export const traderComes = (day) => day === 2 || (day > 2 && (day - 2) % 3 === 0);
export const ZONE_D = 6.2, ZONE_S = 6;     // dashed drop square: distance in front of him, size
export const zoneOf = (tr) => ({ x: tr.x + Math.sin(tr.ry) * ZONE_D, z: tr.z + Math.cos(tr.ry) * ZONE_D });
export const inZone = (tr, x, z) => { const q = zoneOf(tr), dx = x - q.x, dz = z - q.z, c = Math.cos(tr.ry), s = Math.sin(tr.ry); return Math.abs(dx * c - dz * s) < ZONE_S / 2 + 0.8 && Math.abs(dx * s + dz * c) < ZONE_S / 2 + 0.8; };

// ------------------------------------------------------------------ look
const YEL = '#f2c92e', SHIRT = '#2b2420', VEST = '#6b4428', FUR = '#c9c4bc', NAVY = '#1c2456';
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function fluff(g, x0, y0, w, h, rng) { for (let i = 0; i < w * h / 70; i++) { const x = x0 + rng() * w, y = y0 + rng() * h, v = 175 + rng() * 70 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.arc(x, y, 5 + rng() * 7, 0, 7); g.fill(); } }
function paintTexture(img) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 1024, 1024);
  let s = 7; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // head: yellow skin, grey curly hair, classic smile
  g.fillStyle = YEL; g.fillRect(128, 0, 128, 384); g.fillRect(0, 128, 512, 128);
  g.fillStyle = '#7d7f84'; g.fillRect(128, 0, 128, 128); g.fillRect(0, 128, 512, 34); g.fillRect(384, 128, 128, 105); g.fillRect(0, 128, 40, 80); g.fillRect(344, 128, 40, 80);
  for (let i = 0; i < 260; i++) { const x = rng() * 512, y = 120 + rng() * 48; if (x > 128 && x < 256 && y > 150) continue; const v = 95 + rng() * 70 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.beginPath(); g.arc(x, y, 5 + rng() * 6, 0, 7); g.fill(); }
  for (let i = 0; i < 160; i++) { const x = 128 + rng() * 128, y = rng() * 128, v = 95 + rng() * 70 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.beginPath(); g.arc(x, y, 6 + rng() * 6, 0, 7); g.fill(); }
  for (let i = 0; i < 140; i++) { const x = 384 + rng() * 128, y = 128 + rng() * 110, v = 95 + rng() * 70 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.beginPath(); g.arc(x, y, 6 + rng() * 6, 0, 7); g.fill(); }
  g.fillStyle = '#111'; g.beginPath(); g.ellipse(173, 194, 6, 11, 0, 0, 7); g.ellipse(211, 194, 6, 11, 0, 0, 7); g.fill();
  g.strokeStyle = '#111'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(192, 206, 22, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  // torso: dark shirt, brown leather vest, fur collar and belt
  g.fillStyle = SHIRT; g.fillRect(96, 688, 128, 336); g.fillRect(0, 784, 448, 144);
  g.fillStyle = VEST; g.fillRect(96, 784, 30, 144); g.fillRect(194, 784, 30, 144); g.fillRect(0, 784, 96, 144); g.fillRect(224, 784, 96, 144); g.fillRect(320, 784, 128, 144); g.fillRect(96, 688, 128, 96);
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 800; y < 928; y += 22) { g.fillRect(320, y, 128, 3); g.fillRect(0, y + 8, 96, 3); g.fillRect(224, y + 8, 96, 3); }
  fluff(g, 96, 688, 128, 96, rng); fluff(g, 0, 784, 448, 30, rng); fluff(g, 120, 784, 80, 30, rng);
  g.fillStyle = '#3a2416'; g.fillRect(0, 898, 448, 20); g.fillStyle = '#c9a44a'; g.fillRect(150, 896, 22, 24); g.fillStyle = '#3a2416'; g.fillRect(156, 902, 10, 12);
  // arms: short dark sleeves, yellow arms
  for (const ox of [480, 768]) {
    g.fillStyle = YEL; g.fillRect(ox, 534, 256, 234);
    g.fillStyle = SHIRT; g.fillRect(ox, 534, 64, 64); g.fillRect(ox, 598, 256, 44);
    fluff(g, ox, 598, 256, 14, rng);
  }
  // legs: navy pants with yellow stars, black shoes
  for (const ox of [480, 768]) {
    g.fillStyle = NAVY; g.fillRect(ox, 800, 256, 224); g.fillStyle = '#e8c23a';
    for (let i = 0; i < 14; i++) star(g, ox + 14 + rng() * 228, 875 + rng() * 105, 9 + rng() * 4);
    g.fillStyle = '#18181a'; g.fillRect(ox + 64, 800, 64, 64); g.fillRect(ox, 996, 256, 28);
  }
  return c;
}
let painted = null;
function traderAvatar() {
  const av = new Avatar('m');
  tintModel(av.body, (m) => { if (m.map && m.map.image) { if (!painted) { painted = m.map.clone(); painted.image = paintTexture(m.map.image); painted.needsUpdate = true; } m.map = painted; } });
  // puffy curly hair on top of the head
  let hm = null; av.head.traverse((o) => { if (!hm && o.isMesh) hm = o; }); const hg = hm && hm.geometry; if (hg) {
    if (!hg.boundingBox) hg.computeBoundingBox(); const bb = hg.boundingBox, w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z, top = bb.max.y, cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2;
    const b = new Builder(); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const cols = [0x8a8c91, 0x74767b, 0x9b9da2, 0x66686d];
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, rr = r() * 0.5, k = 0.16 + r() * 0.08; b.ico(w * k, cx + Math.cos(a) * w * rr * 0.9, top + w * (0.02 + r() * 0.1), cz + Math.sin(a) * d * rr * 0.9 - d * 0.05, cols[i % 4], 1); }
    for (let i = 0; i < 12; i++) { const side = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0, k = 0.13 + r() * 0.06; b.ico(w * k, side ? cx + side * w * 0.52 : cx + (r() - 0.5) * w, top - w * (0.12 + r() * 0.3), side ? cz - d * (0.1 + r() * 0.35) : cz - d * 0.55, cols[(i + 1) % 4], 1); }
    const hair = b.mesh(); hair.castShadow = true; hm.add(hair);
  }
  return av;
}

// thought bubble + name tag as camera-facing sprites
function bubbleCanvas() { const c = document.createElement('canvas'); c.width = 512; c.height = 420; return c; }
function drawBubble(c, img, label) {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const blobs = [[256, 150, 150, 96], [140, 150, 82, 74], [372, 150, 82, 74], [200, 88, 80, 64], [318, 92, 78, 60], [190, 214, 82, 58], [320, 214, 82, 58]];
  const tail = [[150, 318, 30], [110, 370, 18]];
  g.fillStyle = '#111';
  for (const [x, y, rx, ry] of blobs) { g.beginPath(); g.ellipse(x, y, rx + 7, ry + 7, 0, 0, 7); g.fill(); }
  for (const [x, y, r] of tail) { g.beginPath(); g.arc(x, y, r + 6, 0, 7); g.fill(); }
  g.fillStyle = '#fbfbfb';
  for (const [x, y, rx, ry] of blobs) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
  for (const [x, y, r] of tail) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  if (img && img.complete && img.naturalWidth) g.drawImage(img, 196, 48, 120, 120);
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 58; g.font = `italic 800 ${fs}px "Trebuchet MS", Arial, sans-serif`;
  while (g.measureText(label).width > 380 && fs > 26) { fs -= 2; g.font = `italic 800 ${fs}px "Trebuchet MS", Arial, sans-serif`; }
  g.fillText(label, 256, img ? 210 : 150);
}
function nameCanvas(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.font = '600 46px "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.strokeText(text, 256, 50); g.fillStyle = '#f2f2f2'; g.fillText(text, 256, 50);
  return c;
}
const spriteOf = (canvas, w, h) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, depthTest: false, transparent: true })); s.scale.set(w, h, 1); s.renderOrder = 21; return s; };

// wooden trade board behind him: one slot per trade, done = item he gave, next = red "!", rest blacked out
function boardCanvas() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; return c; }

let icon = () => null;        // ui registers a function returning an <img> for an item id
export const setPeltIcons = (fn) => { icon = fn; };

export function makePeltTrader(tr) {
  const g = new THREE.Group(); g.position.set(tr.x, 0, tr.z); g.rotation.y = tr.ry;
  const av = traderAvatar(); g.add(av.root);
  // board on posts behind him
  const bd = new Builder().box(0.7, 9, 0.7, -4.6, 4.5, -4.2, 0x5a3b24).box(0.7, 9, 0.7, 4.6, 4.5, -4.2, 0x5a3b24).rbox(10.6, 5.6, 0.5, 0, 6.2, -4.0, 0x7a5232, 0, 0, 0, 0.08).box(11.2, 0.6, 0.8, 0, 9.2, -4.0, 0x5a3b24)
    .rbox(2.6, 0.3, 1.8, -3.4, 0.15, -2.4, 0x8d939b, 0, 0.3).rbox(2.2, 0.3, 1.6, -1.2, 0.15, -3.1, 0x6b4226, 0, -0.2).cyl(0.6, 0.6, 1.4, 3.6, 0.7, -2.6, 0xc9a36b, 0, 0, 0, 8);
  g.add(bd.mesh(true));
  const bc = boardCanvas(), bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 4.9), new THREE.MeshLambertMaterial({ map: bt })); face.position.set(0, 6.2, -3.73); g.add(face);
  // dashed white square on the ground in front of him
  const sq = new Builder(), h = ZONE_S / 2, dash = 1.0, gap = 0.55, wdt = 0.28;
  for (let i = -h; i < h - 0.1; i += dash + gap) { const L = Math.min(dash, h - i); sq.box(L, 0.08, wdt, i + L / 2, 0.06, ZONE_D - h, 0xf4f4f4).box(L, 0.08, wdt, i + L / 2, 0.06, ZONE_D + h, 0xf4f4f4).box(wdt, 0.08, L, -h, 0.06, ZONE_D + i + L / 2, 0xf4f4f4).box(wdt, 0.08, L, h, 0.06, ZONE_D + i + L / 2, 0xf4f4f4); }
  const sqm = sq.mesh(); sqm.castShadow = false; g.add(sqm);
  // bubble and name
  const bcv = bubbleCanvas(), bub = spriteOf(bcv, 8.4, 6.9); bub.position.set(-0.6, 14.7, 0); g.add(bub);
  const tag = spriteOf(nameCanvas('Pelt Trader'), 5.4, 1.0); tag.position.set(0, 11.0, 0); g.add(tag);
  const u = g.userData = { av, bub, bcv, bt, bc, face, want: '?', boardKey: '', t: 0, on: false };
  u.setOn = (v) => { u.on = v; av.root.visible = bub.visible = tag.visible = sqm.visible = v; };
  u.setOn(false); drawBoard(bc, null, PELT_ORDER); u.boardKey = 'init';
  return g;
}

// called each frame by logic; st = this player's progress {i, offer, got}, steps = their trade list
export function updatePeltTrader(g, dt, me, st, steps) {
  if (!g || !g.userData.on) return;
  const u = g.userData; u.t += dt;
  const want = !st ? steps[0] : st.offer ? '__pick' : st.i >= steps.length ? '__done' : steps[st.i];
  const img = want[0] !== '_' ? icon(want) : null, imgReady = !img || (img.complete && img.naturalWidth);
  if (want !== u.want || (!u.imgOk && imgReady)) {
    u.want = want; u.imgOk = imgReady;
    drawBubble(u.bcv, img, want === '__pick' ? 'Pick your reward!' : want === '__done' ? 'Thanks, friend!' : ITEMS[want].name); u.bub.material.map.needsUpdate = true;
  }
  const bkey = steps.join() + '|' + (st ? st.i + (st.got || []).join() + (st.offer ? 'o' : '') : '0');
  if (bkey !== u.boardKey || !u.boardOk) { u.boardKey = bkey; u.boardOk = drawBoard(u.bc, st, steps); u.bt.needsUpdate = true; }
  u.bub.position.y = 14.7 + Math.sin(u.t * 2) * 0.18;
  // turn towards the player when close
  const av = u.av, dx = me.x - g.position.x, dz = me.z - g.position.z, d = Math.hypot(dx, dz);
  const want_ry = d < 45 ? Math.atan2(dx, dz) - g.rotation.y : 0;
  av.root.rotation.y += angDiff(av.root.rotation.y, Math.max(-1.1, Math.min(1.1, want_ry))) * Math.min(1, dt * 4);
  av.update(dt, { speed: 0, onGround: true });
  if (u.waveT > 0) { u.waveT -= dt; av.armR.rotation.x = -2.6 + Math.sin(u.t * 14) * 0.35; av.armR.rotation.z = -0.3; }
}
export function peltWave(g) { if (g) g.userData.waveT = 1.4; }

function drawBoard(c, st, steps) {
  const g = c.getContext('2d'), W = c.width, H = c.height; let ok = true;
  g.fillStyle = '#6e4a2c'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 32) { g.fillStyle = y % 64 ? '#76502f' : '#684628'; g.fillRect(0, y, W, 30); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 30, W, 2); }
  g.fillStyle = '#f3e6c8'; g.font = '800 40px "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PELT TRADES', W / 2, 36);
  const n = steps.length, sw = 84, gap = 12, x0 = W / 2 - (n * sw + (n - 1) * gap) / 2, i0 = st ? st.i : 0;
  steps.forEach((p, i) => {
    const x = x0 + i * (sw + gap), y = 80;
    g.fillStyle = '#2a1d12'; g.fillRect(x - 4, y - 4, sw + 8, sw + 8); g.fillStyle = i < i0 ? '#e9dcc0' : '#3a2a1c'; g.fillRect(x, y, sw, sw);
    const got = st && st.got && st.got[i], img = icon(i < i0 && got ? got : p);
    if (img && img.complete && img.naturalWidth) {
      if (i < i0) g.drawImage(img, x + 6, y + 6, sw - 12, sw - 12);
      else { g.save(); g.globalAlpha = 0.9; g.filter = 'brightness(0)'; g.drawImage(img, x + 10, y + 10, sw - 20, sw - 20); g.restore(); }
    } else ok = false;
    if (i === i0) { g.fillStyle = '#e02a1a'; g.font = '900 64px "Trebuchet MS", Arial, sans-serif'; g.fillText('!', x + sw / 2, y + sw / 2 + 4); }
    if (i < i0) { g.strokeStyle = '#2fae3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + sw - 28, y + sw - 14); g.lineTo(x + sw - 18, y + sw - 4); g.lineTo(x + sw + 2, y + sw - 30); g.stroke(); }
  });
  g.fillStyle = '#f3e6c8'; g.font = '600 24px "Trebuchet MS", Arial, sans-serif';
  g.fillText(st && st.i >= n ? 'All trades done!' : 'Drop the pelt in the square', W / 2, 218);
  return ok;
}
