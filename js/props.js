// Structures and world props (all original, built from primitives).
import { THREE, Builder, mat, tex, cloneGLB, vcMat, tintModel, glb } from './gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { logMesh } from './items3d.js';
import { makeFlame, makeWater, makeSmoke } from './shaders.js';
import { makeBuild3, BOX3 } from './props3.js';

const WOOD = 0x9c5a34, WOOD_D = 0x7a4326, WOOD_L = 0xc98a58, STONE = 0xd9c9cc, STONE_D = 0xb9a7ac, IRON = 0x5b6068, STEEL = 0xb9c0c9;

export function textSprite(text, o = {}) {
  const c = document.createElement('canvas'); c.width = o.w || 256; c.height = o.h || 64;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: o.depthTest ?? true }));
  s.scale.set((o.scale || 6), (o.scale || 6) * c.height / c.width, 1);
  s.userData.set = (txt, col) => {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.font = `${o.font || "400 44px 'Patrick Hand', 'Comic Sans MS', cursive"}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.strokeText(txt, c.width / 2, c.height / 2 + 2);
    g.fillStyle = col || o.color || '#fff'; g.fillText(txt, c.width / 2, c.height / 2 + 2); t.needsUpdate = true;
  };
  s.userData.set(text);
  return s;
}

// ------------------------------------------------------------------ campfire
export function makeCampfire() {
  const g = new THREE.Group();
  // pit: ash bed + inner stone ring
  const pit = new Builder();
  pit.cyl(5.0, 5.3, 0.22, 0, 0.11, 0, 0x2e2826, 0, 0, 0, 16).cyl(3.6, 3.8, 0.26, 0, 0.14, 0, 0x4a3f3a, 0, 0, 0, 14);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = 5.5 + (i % 3) * 0.18; pit.ico(1.15 + (i % 4) * 0.2, Math.cos(a) * r, 0.5, Math.sin(a) * r, [STONE, STONE_D, 0xc8b8bb, 0xa89698][i % 4], 1.2, 0.78, 1.0, 0, a); }
  g.add(pit.mesh(true));
  // glowing coals
  const coalB = new Builder(); for (let i = 0; i < 16; i++) { const a = i * 2.39, r = 0.6 + (i % 5) * 0.55; coalB.ico(0.38 + (i % 3) * 0.12, Math.cos(a) * r, 0.35, Math.sin(a) * r, i % 3 ? 0xff5a12 : 0xffa030, 1, 0.6, 1, 0, i); }
  const coals = new THREE.Mesh(coalB.geo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); g.add(coals);
  const deco = new THREE.Group(); g.add(deco);
  const pile = new THREE.Group(); g.add(pile);
  const charMat = new THREE.MeshLambertMaterial({ color: 0x2a1d16 });
  const rebuild = (level) => {
    pile.clear(); deco.clear();
    const n = 5 + Math.min(level, 6), s = 0.82 + level * 0.06;
    for (let i = 0; i < n; i++) {
      const l = logMesh(5.6 * s, 0.72 * s), a = i / n * Math.PI * 2 + (i % 2) * 0.3;
      l.rotation.order = 'YXZ'; l.rotation.y = a; l.rotation.x = 0.66 - (i % 3) * 0.07;
      l.position.set(Math.sin(a) * 2.1 * s, 2.0 * s, Math.cos(a) * 2.1 * s); pile.add(l);
      // charred top end
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.74 * s, 0.74 * s, 1.4 * s, 10), charMat); c.rotation.copy(l.children[0].rotation); c.position.y = 1.9 * s; l.add(c);
    }
    const d = new Builder();
    if (level >= 3) { const k = level >= 4 ? 12 : 6; for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2 + 0.2; d.ico(1.5 + (i % 2) * 0.3, Math.cos(a) * 8.2, 0.7, Math.sin(a) * 8.2, i % 2 ? 0x9a97a0 : 0x8a8790, 1.1, 0.85, 1, 0, a); } }
    if (level >= 5) d.cyl(level >= 6 ? 10.5 : 9.4, level >= 6 ? 11 : 9.9, 0.3, 0, 0.12, 0, 0x8d8a93, 0, 0, 0, 24);
    if (level >= 6) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; d.box(2.4, 0.5, 1.1, Math.cos(a) * 10.6, 0.36, Math.sin(a) * 10.6, i % 2 ? 0xa4a1aa : 0x96939c, 0, -a, 0); }
    if (d.parts.length) deco.add(d.mesh(true));
  };
  rebuild(1);
  // flames: three crossed shader planes + a core, plus side licks
  const flames = new THREE.Group(); flames.position.y = 0.9; g.add(flames);
  const layers = [];
  for (let i = 0; i < 3; i++) { const f = makeFlame(i * 3.7, 6.4, 9.5); f.rotation.y = i * Math.PI / 3; flames.add(f); layers.push(f); }
  for (let i = 0; i < 4; i++) { const f = makeFlame(10 + i * 2.3, 3.2, 5); const a = i / 4 * Math.PI * 2; f.position.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4); f.rotation.y = -a; flames.add(f); layers.push(f); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff7a22, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.scale.set(26, 26, 1); glow.position.y = 4; g.add(glow);
  const light = new THREE.PointLight(0xff8a30, 0, 150, 1.6); light.position.y = 7; g.add(light);
  const smoke = makeSmoke(); g.add(smoke);
  // embers
  const eN = 30, eGeo = new THREE.BufferGeometry(), ePos = new Float32Array(eN * 3), eData = [];
  for (let i = 0; i < eN; i++) eData.push({ t: Math.random() * 2.5, a: Math.random() * 6.28, r: Math.random() * 2, s: 2 + Math.random() * 3 });
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0xffb040, size: 0.3, transparent: true, opacity: 0.95, depthWrite: false, fog: false })); embers.frustumCulled = false; g.add(embers);
  const cam = new THREE.Vector3();
  g.userData = {
    level: 1, rebuild,
    update(dt, t, strength, night, camera) {
      const s = 0.25 + strength * 0.75, lv = g.userData.level, on = strength > 0.01;
      flames.visible = on; flames.scale.setScalar((0.62 + lv * 0.09) * (0.55 + 0.45 * s));
      if (camera) { cam.copy(camera.position); const yaw = Math.atan2(cam.x - g.position.x, cam.z - g.position.z); layers[0].rotation.y = yaw; layers[1].rotation.y = yaw + 1.05; layers[2].rotation.y = yaw - 1.05; }
      for (const f of layers) f.material.uniforms.uPow.value = 0.6 + 0.4 * s;
      coals.material.color.setScalar(on ? 0.75 + 0.25 * Math.sin(t * 3) : 0.25);
      glow.material.opacity = (night ? 0.7 : 0.3) * s * (0.9 + Math.sin(t * 11) * 0.1) * (on ? 1 : 0); glow.scale.setScalar(18 + lv * 3);
      light.intensity = on ? (night ? 950 : 240) * s * (0.92 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.04) * (0.7 + lv * 0.1) : 0;
      smoke.userData.update(dt, on ? 0.6 + 0.4 * s : 0.35, night);
      for (let i = 0; i < eN; i++) { const e = eData[i]; e.t += dt; if (e.t > 2.5) { e.t = 0; e.a = Math.random() * 6.28; e.r = Math.random() * 2; } const k = e.t; ePos[i * 3] = Math.cos(e.a + k) * (e.r + k * 0.6); ePos[i * 3 + 1] = 2 + k * e.s * (0.6 + s); ePos[i * 3 + 2] = Math.sin(e.a + k) * (e.r + k * 0.6); }
      eGeo.attributes.position.needsUpdate = true; embers.visible = on;
    },
  };
  return g;
}

// ------------------------------------------------------------------ crafting bench + grinder
export function makeBench() {
  const g = new THREE.Group();
  const P = [0xc08452, 0xb57946, 0xc98d5a, 0xb07444, 0xbd8150], LEG = 0x6e4126, b = new Builder();
  for (let i = 0; i < 5; i++) b.rbox(10, 0.55, 0.9, 0, 3.35, -1.84 + i * 0.92, P[i], 0, 0, 0, 0.08);                 // plank top
  b.box(10.2, 0.4, 0.5, 0, 2.95, -2.1, LEG).box(10.2, 0.4, 0.5, 0, 2.95, 2.1, LEG);                                   // apron
  for (const [x, z] of [[-4.5, -1.85], [4.5, -1.85], [-4.5, 1.85], [4.5, 1.85]]) b.rbox(0.8, 3.1, 0.8, x, 1.55, z, LEG, 0, 0, 0, 0.1);
  for (let i = 0; i < 4; i++) b.rbox(9, 0.3, 0.88, 0, 0.75, -1.5 + i * 1.0, P[(i + 2) % 5], 0, 0, 0, 0.05);           // lower shelf
  b.box(0.26, 3.4, 0.26, -4.5, 1.6, 0, 0x5a3520, 0.95).box(0.26, 3.4, 0.26, 4.5, 1.6, 0, 0x5a3520, -0.95);              // side X braces
  // pegboard with hanging tools
  b.rbox(9.6, 3.6, 0.3, 0, 5.4, -2.25, 0x8a5a34, 0, 0, 0, 0.08).box(0.5, 4.4, 0.5, -4.6, 5.2, -2.25, LEG).box(0.5, 4.4, 0.5, 4.6, 5.2, -2.25, LEG);
  for (let x = -4; x <= 4; x += 0.8) for (let y = 3.9; y <= 6.9; y += 0.8) b.box(0.12, 0.12, 0.05, x, y, -2.08, 0x4a2f1c);
  b.box(2.4, 0.9, 0.06, -2.6, 5.9, -2.0, 0xc9d1da).box(0.9, 0.5, 0.22, -1.1, 5.9, -2.0, 0x7a4326)                       // hand saw
   .box(0.22, 1.9, 0.18, 0.2, 5.4, -2.0, 0x9c5a34).box(0.9, 0.42, 0.42, 0.2, 6.35, -2.0, 0x5b6068)                       // hammer
   .box(0.24, 1.7, 0.12, 1.4, 5.3, -2.0, 0xb9c0c9, 0, 0, 0.25).torus(0.3, 0.1, 1.62, 6.15, -2.0, 0xb9c0c9, 0, 0, 0)       // wrench
   .torus(0.6, 0.18, 3.1, 5.4, -1.95, 0xc9a36b, 0, 0, 0);                                                              // rope coil
  // on the top: vise, circular saw, blueprint, lamp, nails
  b.rbox(1.4, 1.0, 1.1, 3.6, 4.1, 0.9, 0x3f6fb5, 0, 0, 0, 0.12).box(0.36, 1.3, 1.1, 3.0, 4.35, 0.9, 0x2d5290).cyl(0.09, 0.09, 1.8, 3.6, 4.4, 1.6, 0xd0d6dd, Math.PI / 2, 0, 0, 6)
   .rbox(3.4, 1.1, 2.4, -2.6, 4.15, 0.4, 0xd9483a, 0, 0, 0, 0.2).cyl(1.25, 1.25, 0.14, -3.3, 4.95, 0.4, 0xd5dce3, Math.PI / 2, 0, 0, 16).cyl(1.25, 1.25, 0.14, -1.9, 4.95, 0.4, 0xc0c7cf, Math.PI / 2, 0, 0, 16).cyl(0.3, 0.3, 0.3, -3.3, 4.95, 0.4, IRON, Math.PI / 2, 0, 0, 8).cyl(0.3, 0.3, 0.3, -1.9, 4.95, 0.4, IRON, Math.PI / 2, 0, 0, 8)
   .box(2.6, 0.04, 1.8, 0.6, 3.66, 0.6, 0x4f8fd9, 0, 0.18).box(2.0, 0.05, 0.08, 0.6, 3.68, 0.6, 0xeaf2fb, 0, 0.18).box(0.08, 0.05, 1.3, 0.6, 3.68, 0.6, 0xeaf2fb, 0, 0.18).box(0.9, 0.05, 0.08, 1.0, 3.68, 0.9, 0xeaf2fb, 0, 0.18)
   .cyl(0.07, 0.07, 1.3, 1.6, 3.72, -0.3, 0xf2c94c, 0, 0.6, Math.PI / 2, 6)
   .rbox(0.9, 0.5, 0.7, 2.2, 3.85, -1.3, 0x8d939b).cyl(0.35, 0.45, 0.25, -0.9, 3.74, -1.4, 0x5b6068, 0, 0, 0, 8)
   .rbox(1.6, 0.9, 1.0, -3.2, 1.35, 0.4, 0xc9402e, 0, 0, 0, 0.1).box(1.65, 0.12, 0.3, -3.2, 1.85, 0.4, 0x2b2b2b).rbox(1.6, 1.0, 1.4, 1.6, 1.4, 0.3, 0xa0703c, 0, 0.2, 0, 0.08)
   .box(0.3, 2.6, 0.3, -1.5, 5.6 + 0.0, 2.05, LEG).box(0.3, 2.6, 0.3, 1.9, 5.6, 2.05, LEG);
  g.add(b.mesh());
  // oil lamp: emissive glass
  const lamp = new Builder().cyl(0.35, 0.45, 0.3, 0, 0, 0, 0x5b6068, 0, 0, 0, 8).cyl(0.06, 0.06, 1.3, 0, 1.1, 0, 0x5b6068, 0, 0, 0, 5).mesh();
  lamp.position.set(-4.2, 3.75, -1.2); g.add(lamp);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.8, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false })); glass.position.set(-4.2, 4.3, -1.2); g.add(glass);
  // resource signs (wood + scrap counters) on posts facing the player
  const mk = (x, bg) => {
    const c = document.createElement('canvas'); c.width = 192; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, 6.6, 2.22); g.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 0.2), mat(0x6e4126)); back.position.set(x, 6.6, 2.1); g.add(back);
    return (icon, n) => { const k = c.getContext('2d'); k.fillStyle = bg; k.fillRect(0, 0, 192, 96); k.fillStyle = 'rgba(0,0,0,0.18)'; k.fillRect(0, 84, 192, 12); k.font = "400 60px 'Patrick Hand', cursive"; k.textBaseline = 'middle'; k.textAlign = 'left'; k.fillStyle = '#fff'; k.lineWidth = 6; k.strokeStyle = 'rgba(0,0,0,0.55)'; icon(k); k.textAlign = 'right'; k.strokeText(n, 176, 50); k.fillText(n, 176, 50); t.needsUpdate = true; };
  };
  const woodSign = mk(-1.5, '#e8792b'), scrapSign = mk(1.9, '#d8d3cc');
  const logIcon = (k) => { k.fillStyle = '#b5652f'; k.fillRect(18, 30, 62, 36); k.fillStyle = '#f0c391'; k.beginPath(); k.ellipse(80, 48, 12, 18, 0, 0, 7); k.fill(); k.strokeStyle = '#7a4326'; k.lineWidth = 3; k.stroke(); k.strokeStyle = 'rgba(0,0,0,0.55)'; k.lineWidth = 6; k.fillStyle = '#fff'; };
  const scrapIcon = (k) => { k.save(); k.translate(52, 48); k.rotate(-0.7); k.fillStyle = '#6b7078'; k.fillRect(-6, -30, 12, 60); k.fillRect(-16, -34, 32, 14); k.restore(); k.save(); k.translate(52, 48); k.rotate(0.7); k.fillStyle = '#8d939b'; k.fillRect(-5, -30, 10, 60); k.beginPath(); k.arc(0, -30, 12, 0, 7); k.fill(); k.restore(); k.fillStyle = '#fff'; };
  g.userData.setCounts = (w, s) => { woodSign(logIcon, String(w)); scrapSign(scrapIcon, String(s)); };
  g.userData.setCounts(0, 0);
  return g;
}

export function makeGrinder() {
  const g = new THREE.Group(), HZ = 0xf2c230;
  const b = new Builder()
    .rbox(7.4, 1.1, 6.8, 0, 0.55, 0, 0xe2533a, 0, 0, 0, 0.2)
    .rbox(6.8, 0.7, 6.2, 0, 1.4, 0, 0xf0b9b0, 0, 0, 0, 0.12)
    .box(7.0, 1.6, 0.45, 0, 2.3, -3.1, 0xf3ece9).box(7.0, 1.6, 0.45, 0, 2.3, 3.1, 0xf3ece9).box(0.45, 1.6, 5.8, -3.3, 2.3, 0, 0xf3ece9).box(0.45, 1.6, 5.8, 3.3, 2.3, 0, 0xf3ece9)
    // hopper funnel walls (lean outwards)
    .box(7.6, 2.2, 0.35, 0, 3.9, -3.5, 0xf7f1ee, -0.35).box(7.6, 2.2, 0.35, 0, 3.9, 3.5, 0xf7f1ee, 0.35).box(0.35, 2.2, 6.6, -3.7, 3.9, 0, 0xf7f1ee, 0, 0, 0.35).box(0.35, 2.2, 6.6, 3.7, 3.9, 0, 0xf7f1ee, 0, 0, -0.35)
    // motor + crank wheel + chute
    .rbox(1.6, 1.6, 1.6, 4.4, 1.7, 2.0, 0x4a5058, 0, 0, 0, 0.18).cyl(0.5, 0.5, 0.6, 5.3, 1.7, 2.0, HZ, 0, 0, Math.PI / 2, 8).torus(1.0, 0.14, 4.25, 2.0, -1.6, 0x5b6068, 0, Math.PI / 2, 0)
    .box(2.4, 0.3, 2.6, -4.6, 0.9, 0, 0xb9c0c9, 0, 0, 0.35);
  for (let i = 0; i < 9; i++) b.box(0.75, 0.32, 0.05, -3.0 + i * 0.75, 0.75, 3.42, i % 2 ? HZ : 0x2b2b2b, 0, 0, 0.6);   // hazard stripes
  g.add(b.mesh());
  const rollers = [];
  for (let i = 0; i < 3; i++) {
    const rb = new Builder().cyl(0.55, 0.55, 5.6, 0, 0, 0, 0xb9b3b3, Math.PI / 2, 0, 0, 8);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) rb.box(0.5, 0.7, 0.5, Math.cos(j * 1.57 + k * 0.4) * 0.75, Math.sin(j * 1.57 + k * 0.4) * 0.75, -2.3 + k * 0.92, 0xfaf6f4, 0, 0, j * 1.57 + k * 0.4 + 0.78);
    const m = rb.mesh(); m.position.set(-1.9 + i * 1.9, 2.4, 0); g.add(m); rollers.push(m);
  }
  g.userData.update = (dt, active) => { const sp = active ? 9 : 1.4; rollers.forEach((r, i) => { r.rotation.z += dt * sp * (i % 2 ? -1 : 1); }); };
  return g;
}

// camp decoration pieces
export function makeCampDecor(kind) {
  const b = new Builder();
  switch (kind) {
    case 'woodpile': for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.cyl(0.62, 0.62, 5, -1.9 + i * 1.28 + r * 0.64, 0.62 + r * 1.1, 0, [0xa86a3e, 0x9c5f36, 0xb27445][(i + r) % 3], Math.PI / 2, 0, 0, 9).cyl(0.5, 0.5, 5.04, -1.9 + i * 1.28 + r * 0.64, 0.62 + r * 1.1, 0, 0xe8b98a, Math.PI / 2, 0, 0, 9); b.box(0.3, 3.6, 0.3, -3, 1.8, 0, 0x6e4126).box(0.3, 3.6, 0.3, 3, 1.8, 0, 0x6e4126); break;
    case 'stump': b.cyl(1.4, 1.6, 1.8, 0, 0.9, 0, 0x9c5f36, 0, 0, 0, 10).cyl(1.3, 1.3, 0.06, 0, 1.82, 0, 0xe8b98a, 0, 0, 0, 10).box(0.2, 2.6, 0.2, 0.3, 2.6, 0.1, 0x7a4326, 0, 0, -0.35).box(0.14, 0.9, 1.1, 0.75, 1.75, 0.1, 0x9aa3ad, 0, 0, -0.35); for (let i = 0; i < 5; i++) b.box(0.4, 0.15, 0.9, Math.cos(i * 1.3) * 2.2, 0.08, Math.sin(i * 1.3) * 2.2, 0xd9a878, 0, i); break;
    case 'lamppost': b.cyl(0.25, 0.35, 8, 0, 4, 0, 0x3a2f2a, 0, 0, 0, 6).box(1.6, 0.25, 0.25, 0.6, 7.9, 0, 0x3a2f2a).cyl(0.7, 0.9, 0.4, 0, 0.2, 0, 0x3a2f2a, 0, 0, 0, 6).box(0.9, 0.18, 0.9, 1.3, 7.55, 0, 0x2b2420).box(0.9, 0.18, 0.9, 1.3, 6.25, 0, 0x2b2420); break;
    case 'barrels': b.cyl(1.1, 1.0, 2.6, 0, 1.3, 0, 0x8a5a34, 0, 0, 0, 12).cyl(1.15, 1.15, 0.18, 0, 0.6, 0, 0x4a4f57, 0, 0, 0, 12).cyl(1.15, 1.15, 0.18, 0, 2.0, 0, 0x4a4f57, 0, 0, 0, 12).cyl(1.0, 0.95, 2.4, 2.2, 1.2, 0.6, 0x9c6a40, 0, 0, 0, 12).cyl(1.05, 1.05, 0.16, 2.2, 0.6, 0.6, 0x4a4f57, 0, 0, 0, 12).cyl(1.05, 1.05, 0.16, 2.2, 1.85, 0.6, 0x4a4f57, 0, 0, 0, 12); break;
    case 'crates': b.rbox(2.4, 2.4, 2.4, 0, 1.2, 0, 0xb07a48, 0, 0.2, 0, 0.1).box(2.45, 0.3, 2.45, 0, 1.2, 0, 0x8a5a34, 0, 0.2).rbox(1.8, 1.8, 1.8, 0.2, 3.3, 0.1, 0xc08a58, 0, -0.3, 0, 0.1).rbox(1.8, 1.6, 1.8, 2.3, 0.8, -0.6, 0xa67040, 0, 0.6, 0, 0.1); break;
    case 'sacks': b.sph(1.0, 0, 0.8, 0, 0xc9a36b, 1, 0.8, 0.9, 8).sph(0.9, 1.5, 0.72, 0.4, 0xbf9860, 1, 0.8, 0.9, 8).sph(0.85, 0.7, 1.9, 0.2, 0xd1ac74, 1, 0.75, 0.9, 8); break;
    case 'pot': for (const a of [0, 2.1, 4.2]) b.cyl(0.12, 0.12, 6, Math.cos(a) * 1.6, 2.8, Math.sin(a) * 1.6, 0x4a3a30, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, 5); b.cyl(1.0, 0.75, 1.1, 0, 2.6, 0, 0x2f3238, 0, 0, 0, 10).cyl(0.88, 0.88, 0.05, 0, 3.12, 0, 0xb4532a, 0, 0, 0, 10); break;
  }
  return b.mesh();
}

export function makeTent(color = 0x33c7e0) {
  const b = new Builder();
  const w = 9, d = 11, h = 7, sl = Math.hypot(w / 2, h), ang = Math.atan2(h, w / 2);
  b.box(sl, 0.18, d, -w / 4, h / 2, 0, color, 0, 0, ang).box(sl, 0.18, d, w / 4, h / 2, 0, color, 0, 0, -ang);
  b.box(w + 1.2, 0.12, d + 1.5, 0, 0.08, 0.6, 0xf4f1ea);
  b.cyl(0.14, 0.14, sl + 1, -w / 4 - 0.1, h / 2, d / 2 + 0.1, WOOD_L, 0, 0, ang - Math.PI / 2, 5).cyl(0.14, 0.14, sl + 1, w / 4 + 0.1, h / 2, d / 2 + 0.1, WOOD_L, 0, 0, -ang + Math.PI / 2, 5);
  b.cyl(0.14, 0.14, sl + 1, -w / 4 - 0.1, h / 2, -d / 2 - 0.1, WOOD_L, 0, 0, ang - Math.PI / 2, 5).cyl(0.14, 0.14, sl + 1, w / 4 + 0.1, h / 2, -d / 2 - 0.1, WOOD_L, 0, 0, -ang + Math.PI / 2, 5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.12, 0.12, 1.1, sx * (w / 2 + 0.9), 0.5, sz * (d / 2), 0xb5301f, 0, 0, sx * 0.4, 5);
  const m = b.mesh(); m.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return m;
}

export function makeBoard(title = 'MISSING KIDS') {
  const g = new THREE.Group();
  g.add(new Builder().box(0.8, 7, 0.8, -6.4, 3.5, 0, WOOD_D).box(0.8, 7, 0.8, 6.4, 3.5, 0, WOOD_D).box(1.6, 0.8, 1.6, -6.4, 0.4, 0, WOOD_D).box(1.6, 0.8, 1.6, 6.4, 0.4, 0, WOOD_D)
    .rbox(14.4, 6.2, 0.5, 0, 6.6, 0, WOOD, 0, 0, 0, 0.1).box(15, 0.6, 0.9, 0, 9.9, 0, WOOD_D).mesh());
  const c = document.createElement('canvas'); c.width = 512; c.height = 220; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 5.6), new THREE.MeshLambertMaterial({ map: t })); m.position.set(0, 6.6, 0.27); g.add(m);
  g.userData.draw = (kids) => {
    const k = c.getContext('2d'); k.fillStyle = '#7a4a2c'; k.fillRect(0, 0, 512, 220);
    k.font = "400 34px 'Patrick Hand', cursive"; k.fillStyle = '#f6ead8'; k.textAlign = 'center'; k.fillText(title, 256, 34);
    kids.forEach((kid, i) => {
      const x = 22 + i * 122; k.fillStyle = kid.saved ? '#e9f7dc' : '#f4ecdc'; k.fillRect(x, 50, 104, 152); k.fillStyle = '#' + kid.color.toString(16).padStart(6, '0'); k.fillRect(x + 22, 68, 60, 60);
      k.fillStyle = '#ffd9b5'; k.fillRect(x + 34, 84, 36, 34); k.fillStyle = '#222'; k.fillRect(x + 42, 96, 5, 7); k.fillRect(x + 58, 96, 5, 7);
      k.font = "400 19px 'Patrick Hand', cursive"; k.fillStyle = '#3b2a1e'; k.fillText(kid.name, x + 52, 152);
      k.font = '800 17px Nunito, Arial'; k.fillStyle = kid.saved ? '#2d9a2f' : (kid.found ? '#d9822b' : '#c0392b'); k.fillText(kid.saved ? 'FOUND!' : (kid.found ? 'SPOTTED' : 'MISSING'), x + 52, 184);
      if (!kid.saved && !kid.found) { k.fillStyle = 'rgba(20,16,14,0.82)'; k.fillRect(x + 22, 68, 60, 60); k.fillStyle = '#f4ecdc'; k.font = "400 44px 'Patrick Hand', cursive"; k.fillText('?', x + 52, 114); }
    });
    t.needsUpdate = true;
  };
  return g;
}

// ------------------------------------------------------------------ chests
const CHEST_TINT = { common: [0x9c6a44, 0x8d939b], good: [0x4f9a4a, 0xd8dde3], gold: [0xb07a2a, 0xf5c542], ruby: [0x7a2030, 0xff5a6e], corrupt: [0x2e1640, 0xb04fff], frost: [0x6f8fb0, 0xe8f6ff] };
const chestGeo = {};
function bakeChest(tier) {
  if (chestGeo[tier]) return chestGeo[tier];
  const src = glb('chest'); if (!src) return null;
  const [wood, metal] = CHEST_TINT[tier] || CHEST_TINT.common, out = {};
  src.scene.updateMatrixWorld(true);
  for (const name of ['Chest_Base', 'Chest_Top']) {
    const node = src.scene.getObjectByName(name), parts = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().toNonIndexed ? (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) : o.geometry.clone();
      // bring the primitive into the node's own space (children of the named node may carry transforms)
      const rel = new THREE.Matrix4().copy(node.matrixWorld).invert().multiply(o.matrixWorld); g.applyMatrix4(rel);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      // quantized attributes -> plain floats so the parts can be merged
      const pos = g.attributes.position, np = new Float32Array(pos.count * 3), nn = new Float32Array(pos.count * 3), nor = g.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); np.set([v.x, v.y, v.z], i * 3); if (nor) { v.fromBufferAttribute(nor, i).normalize(); nn.set([v.x, v.y, v.z], i * 3); } }
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(np, 3)); ng.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      const mats = Array.isArray(o.material) ? o.material : [o.material], col = new Float32Array(pos.count * 3), c = new THREE.Color();
      const paint = (m, s, n) => { if (/Metal/i.test(m.name)) c.set(metal); else if (/Dark/i.test(m.name)) c.set(wood).multiplyScalar(0.62); else c.set(wood); c.convertSRGBToLinear(); for (let i = s; i < s + n; i++) col.set([c.r, c.g, c.b], i * 3); };
      if (g.groups && g.groups.length) for (const gr of g.groups) paint(mats[gr.materialIndex] || mats[0], gr.start, gr.count); else paint(mats[0], 0, pos.count);
      ng.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(ng);
    });
    out[name] = { geo: mergeGeometries(parts, false), node };
  }
  return (chestGeo[tier] = out);
}
export function makeChest(tier) {
  const g = new THREE.Group(), bk = bakeChest(tier), s = tier === 'ruby' ? 4.6 : tier === 'gold' ? 4.1 : 3.6;
  if (bk) {
    const root = new THREE.Group(); root.scale.setScalar(s); g.add(root);
    const mk = (b) => { const m = new THREE.Mesh(b.geo, vcMat); m.position.copy(b.node.position); m.quaternion.copy(b.node.quaternion); m.scale.copy(b.node.scale); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
    mk(bk.Chest_Base); const lid = mk(bk.Chest_Top), q0 = lid.quaternion.clone(), p0 = lid.position.clone(), qx = new THREE.Quaternion();
    g.userData.setOpen = (k) => { qx.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -k * 1.25); lid.quaternion.copy(qx).multiply(q0); lid.position.set(p0.x, p0.y + k * 0.1, p0.z - k * 0.14); };
  } else { g.add(new Builder().rbox(4, 2.6, 2.8, 0, 1.3, 0, 0x9c6a44).mesh()); g.userData.setOpen = () => {}; }
  return g;
}

// ------------------------------------------------------------------ cabins & ruins
export function makeCabin(variant = 0) {
  const g = new THREE.Group();
  const W = 22, D = 18, H = 10, T = 0.8;
  const wallMat = mat(0xffffff, { map: tex.plank });
  const wall = (w, h, x, y, z, ry) => { const geo = new THREE.BoxGeometry(w, h, T); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * h / 8); const m = new THREE.Mesh(geo, wallMat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); };
  wall(W, H, 0, H / 2, -D / 2, 0); wall(D, H, -W / 2, H / 2, 0, Math.PI / 2); wall(D, H, W / 2, H / 2, 0, Math.PI / 2);
  wall((W - 6) / 2, H, -(W + 6) / 4, H / 2, D / 2, 0); wall((W - 6) / 2, H, (W + 6) / 4, H / 2, D / 2, 0); wall(6, H - 7.4, 0, H - (H - 7.4) / 2, D / 2, 0);
  const b = new Builder();
  b.box(W + 0.6, 0.3, D + 0.6, 0, 0.15, 0, 0x6b4630);
  const rl = Math.hypot(W / 2 + 1.5, 5.5), ra = Math.atan2(5.5, W / 2 + 1.5), roofC = variant % 2 ? 0x5a4037 : 0x4a5568;
  b.box(rl, 0.5, D + 2.4, -(W / 2 + 1.5) / 2, H + 2.75, 0, roofC, 0, 0, ra).box(rl, 0.5, D + 2.4, (W / 2 + 1.5) / 2, H + 2.75, 0, roofC, 0, 0, -ra);
  for (const z of [-D / 2, D / 2]) for (let i = 0; i < 5; i++) { const w = (W - 1) * (1 - i / 5); b.box(w, 1.12, T, 0, H + 0.55 + i * 1.1, z, 0x8a5230); }
  b.box(0.5, 7.6, 0.5, -3.2, 3.8, D / 2 + 0.1, WOOD_D).box(0.5, 7.6, 0.5, 3.2, 3.8, D / 2 + 0.1, WOOD_D).box(7, 0.5, 0.5, 0, 7.6, D / 2 + 0.1, WOOD_D);
  b.box(3.4, 3.2, 0.3, -6.5, 5.6, D / 2 + 0.3, 0x9fd3ea).box(3.9, 0.4, 0.5, -6.5, 3.8, D / 2 + 0.3, WOOD_D).box(3.9, 0.4, 0.5, -6.5, 7.4, D / 2 + 0.3, WOOD_D).box(0.3, 3.4, 0.5, -6.5, 5.6, D / 2 + 0.32, WOOD_D);
  b.box(2.6, 4, 2.6, 6.5, H + 4.5, -3, 0x8f8a8a).box(3.2, 0.6, 3.2, 6.5, H + 6.6, -3, 0x6f6a6a);
  b.rbox(6, 0.1, 4, 2, 0.36, -2, [0xb5301f, 0x3f6fb5, 0x4f9a4a][variant % 3]);
  g.add(b.mesh());
  g.userData.size = { W, D, H, T };
  return g;
}
// --- more places to find in the forest
export function makeBarn() {
  const W = 30, D = 24, H = 13, T = 0.9, RED = 0xb23a2e, RED_D = 0x8f2a22, TRIM = 0xf2ece2, b = new Builder();
  b.box(W, H, T, 0, H / 2, -D / 2, RED).box(T, H, D, -W / 2, H / 2, 0, RED_D).box(T, H, D, W / 2, H / 2, 0, RED_D);
  b.box((W - 11) / 2, H, T, -(W + 11) / 4, H / 2, D / 2, RED).box((W - 11) / 2, H, T, (W + 11) / 4, H / 2, D / 2, RED).box(11, H - 10, T, 0, H - (H - 10) / 2, D / 2, RED);
  b.box(0.6, 10.4, 1.1, -5.6, 5.2, D / 2 + 0.1, TRIM).box(0.6, 10.4, 1.1, 5.6, 5.2, D / 2 + 0.1, TRIM).box(11.8, 0.6, 1.1, 0, 10.3, D / 2 + 0.1, TRIM);
  for (const sx of [-1, 1]) b.box(0.6, H, 1.1, sx * (W / 2 - 0.2), H / 2, D / 2 + 0.1, TRIM).box(0.5, 12, 0.3, sx * 10.2, 6, D / 2 + 0.5, TRIM, 0, 0, sx * 0.62).box(0.5, 12, 0.3, sx * 10.2, 6, D / 2 + 0.5, TRIM, 0, 0, -sx * 0.62);
  // gambrel roof
  const rc = 0x4b4f58;
  for (const sx of [-1, 1]) b.box(8.6, 0.6, D + 3, sx * 12.4, H + 2.6, 0, rc, 0, 0, -sx * 0.95).box(11.4, 0.6, D + 3, sx * 5.2, H + 6.9, 0, rc, 0, 0, -sx * 0.36);
  for (const z of [-D / 2, D / 2]) for (let i = 0; i < 6; i++) b.box((W - 1) * (1 - i / 6.4), 1.5, T, 0, H + 0.7 + i * 1.45, z, i % 2 ? RED : RED_D);
  b.box(3, 3, 0.4, 0, H + 4.2, D / 2 + 0.3, TRIM).box(2.2, 2.2, 0.5, 0, H + 4.2, D / 2 + 0.35, 0x2b2f3a);
  b.box(W + 0.4, 0.3, D + 0.4, 0, 0.15, 0, 0x8a6a3c);
  // hay bales + loft beam
  b.rbox(4, 3, 3, -10, 1.5, -8, 0xe0b84a, 0, 0.2, 0, 0.3).rbox(4, 3, 3, -9.5, 1.5, -3.6, 0xd6ac3e, 0, -0.1, 0, 0.3).rbox(4, 3, 3, -10, 4.5, -6, 0xe6c058, 0, 0.3, 0, 0.3).box(W - 1, 0.7, 0.7, 0, 9.6, 0, 0x7a4326);
  const m = b.mesh(); m.userData.size = { W, D, H, T, door: 11 }; return m;
}
export function makeShed() {
  const W = 14, D = 11, b = new Builder(), WD = 0x8a6238, WL = 0xb0844e;
  b.box(W, 8, 0.6, 0, 4, -D / 2, WD).box(0.6, 8.6, D, -W / 2, 4.3, 0, WL).box(0.6, 7.4, D, W / 2, 3.7, 0, WL);
  b.box(W + 2.4, 0.4, D + 2.6, 0, 8.6, 0.4, 0x7d858f, 0, 0, -0.085).box(W + 2.4, 0.12, 0.5, 0, 8.86, 2.4, 0x9aa3ad, 0, 0, -0.085).box(W + 2.4, 0.12, 0.5, 0, 8.86, -2.2, 0x9aa3ad, 0, 0, -0.085);
  b.box(0.6, 8.4, 0.6, -W / 2, 4.2, D / 2, WD).box(0.6, 7.2, 0.6, W / 2, 3.6, D / 2, WD).box(W, 0.3, D, 0, 0.15, 0, 0x6b5a48);
  // workbench + tool rack
  b.rbox(9, 0.5, 2.6, -1, 3.2, -3.6, WL).box(0.5, 3, 0.5, -5, 1.5, -2.6, WD).box(0.5, 3, 0.5, 3, 1.5, -2.6, WD).box(0.5, 3, 0.5, -5, 1.5, -4.6, WD).box(0.5, 3, 0.5, 3, 1.5, -4.6, WD);
  b.box(9, 2.6, 0.2, -1, 6, -5.1, 0x5a4630).box(0.25, 2, 0.25, -3.6, 6, -4.9, 0xb9c0c9, 0, 0, 0.2).box(0.9, 0.5, 0.25, -3.8, 6.9, -4.9, 0x7d858f).box(0.25, 2.2, 0.25, -1, 6, -4.9, 0x7a4326).box(1.1, 0.7, 0.2, -1, 7, -4.9, 0x9a6a50).torus(0.6, 0.12, 1.6, 6.1, -4.9, 0xd9402e, 0, 0, 0);
  b.rbox(1.6, 1.2, 1.1, 1.6, 4.05, -3.6, 0xd9402e).cyl(0.9, 0.9, 1.6, 5.2, 0.8, -3.2, 0x3f6fb5, 0, 0, 0, 10);
  const m = b.mesh(); m.userData.size = { W, D }; return m;
}
export function makeWatchtower() {
  const b = new Builder(), WD = 0x7a4f2b, WL = 0xa87a52, Hh = 24;
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) b.box(0.8, Hh, 0.8, x * 1.05, Hh / 2, z * 1.05, WD, z * -0.012, 0, x * 0.012);
  for (const y of [6, 13, 19]) { b.box(8.6, 0.5, 0.5, 0, y, -4.2, WL).box(8.6, 0.5, 0.5, 0, y, 4.2, WL).box(0.5, 0.5, 8.6, -4.2, y, 0, WL).box(0.5, 0.5, 8.6, 4.2, y, 0, WL); }
  b.box(0.4, 11, 0.4, 0, 9.5, -4.2, WL, 0, 0, 0.72).box(0.4, 11, 0.4, 0, 9.5, 4.2, WL, 0, 0, -0.72).box(0.4, 11, 0.4, -4.2, 9.5, 0, WL, 0.72).box(0.4, 11, 0.4, 4.2, 9.5, 0, WL, -0.72);
  b.box(11, 0.6, 11, 0, Hh, 0, WL);
  for (const [x, z, w, d] of [[0, -5.2, 11, 0.4], [0, 5.2, 11, 0.4], [-5.2, 0, 0.4, 11], [5.2, 0, 0.4, 11]]) b.box(w, 0.4, d, x, Hh + 3.2, z, WD).box(w, 0.4, d, x, Hh + 1.7, z, WD);
  for (const [x, z] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]]) b.box(0.5, 7.5, 0.5, x, Hh + 3.6, z, WD);
  b.cone(9.4, 5, 0, Hh + 9.8, 0, 0x4a5568, 0, Math.PI / 4, 0, 4);
  // ladder
  b.box(0.3, Hh, 0.3, -1, Hh / 2, 5.0, WL).box(0.3, Hh, 0.3, 1, Hh / 2, 5.0, WL); for (let y = 1.5; y < Hh; y += 2) b.box(2.2, 0.25, 0.25, 0, y, 5.0, WD);
  b.cyl(0.9, 0.9, 1.0, 2.6, Hh + 0.8, -2.6, 0xf2c94c, 0, 0, 0, 8);
  return b.mesh();
}
export function makeWell() {
  const b = new Builder();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.rbox(1.9, 3.2, 1.2, Math.cos(a) * 2.9, 1.6, Math.sin(a) * 2.9, i % 2 ? 0x9c9aa0 : 0x87858c, 0, -a + Math.PI / 2, 0, 0.2); }
  b.cyl(2.5, 2.5, 0.2, 0, 1.6, 0, 0x1746d6, 0, 0, 0, 12).box(0.5, 7.5, 0.5, -3.1, 3.75, 0, 0x7a4326).box(0.5, 7.5, 0.5, 3.1, 3.75, 0, 0x7a4326).cyl(0.25, 0.25, 6.6, 0, 6.2, 0, 0x9c5a34, 0, 0, Math.PI / 2, 6);
  b.box(4.4, 0.4, 5, -1.8, 8.4, 0, 0x8a3b2a, 0, 0, 0.6).box(4.4, 0.4, 5, 1.8, 8.4, 0, 0x8a3b2a, 0, 0, -0.6).cyl(0.06, 0.06, 2.4, 0, 5, 0, 0xe8e2d8, 0, 0, 0, 4).cyl(0.7, 0.55, 1.1, 0, 3.4, 0, 0x7a4f2b, 0, 0, 0, 8);
  return b.mesh();
}
export function makeShop(kind) {
  const g = new THREE.Group(), b = new Builder(), WD = 0x8a5a34, WL = 0xb98450, A = kind === 'market' ? 0x3f9a4a : 0xc9402e;
  b.box(13, 0.4, 10, 0, 0.2, 0, 0x7a5a3c).box(13, 8, 0.5, 0, 4, -4.8, WD).box(0.5, 8, 9.6, -6.3, 4, 0, WL).box(0.5, 8, 9.6, 6.3, 4, 0, WL);
  b.box(14, 0.4, 11.4, 0, 8.4, 0.4, 0x6e4126, 0.12);
  for (let i = 0; i < 7; i++) b.box(2.0, 0.12, 3.6, -6 + i * 2.0, 7.6, 5.6, i % 2 ? 0xf4f1ea : A, 0.42);           // striped awning
  b.box(0.35, 7.6, 0.35, -6.3, 3.8, 6.8, WD).box(0.35, 7.6, 0.35, 6.3, 3.8, 6.8, WD);
  b.rbox(11, 2.6, 1.6, 0, 1.3, 2.6, WL, 0, 0, 0, 0.1).box(11.4, 0.3, 2.0, 0, 2.7, 2.6, 0x6e4126);                      // counter
  for (let i = 0; i < 3; i++) b.box(11.6, 0.3, 1.4, 0, 2.2 + i * 1.8, -3.9, 0x6e4126);                               // back shelves
  const goods = kind === 'market' ? [0xf08a2e, 0xd9304a, 0x6fb04a, 0xc9a36b, 0x8a4a26] : [0xf3f3f1, 0xd9402e, 0xc98a3a, 0x4f7a3a, 0x5b6068];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) b.rbox(0.9, 0.8, 0.8, -4.6 + k * 1.85, 2.8 + i * 1.8, -3.9, goods[(i + k) % 5], 0, k * 0.4, 0, 0.12);
  for (let k = 0; k < 4; k++) b.rbox(1.0, 0.7, 0.8, -3.6 + k * 2.4, 3.2, 2.5, goods[(k + 2) % 5], 0, k * 0.5, 0, 0.12);
  b.box(6.4, 1.8, 0.3, 0, 9.9, 5.9, 0x5a3520).box(0.3, 2.2, 0.3, -2.6, 9.2, 5.9, 0x5a3520).box(0.3, 2.2, 0.3, 2.6, 9.2, 5.9, 0x5a3520);
  g.add(b.mesh());
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const k2 = c.getContext('2d');
  k2.fillStyle = '#7a4a2c'; k2.fillRect(0, 0, 256, 72); k2.font = "400 46px 'Patrick Hand', cursive"; k2.textAlign = 'center'; k2.textBaseline = 'middle'; k2.fillStyle = '#ffe2a8'; k2.fillText(kind === 'market' ? 'MARKET' : 'TOOLS', 128, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), new THREE.MeshLambertMaterial({ map: t })); sign.position.set(0, 9.9, 6.07); g.add(sign);
  return g;
}
export function makeRuin() {
  const b = new Builder();
  b.box(10, 5, 1.2, 0, 2.5, -4, 0x8f8a8a).box(1.2, 3.4, 8, -5, 1.7, 0, 0x9c9797).box(4, 2, 1.2, 4, 1, 4, 0x8f8a8a).box(1.6, 7, 1.6, 5.5, 3.5, -4, 0xa7a2a2).box(2.4, 0.9, 1.6, 1, 0.45, 1, 0x9c9797, 0, 0.5).box(1.6, 0.8, 1.2, -2, 0.4, 3, 0x8f8a8a, 0, 1.1);
  return b.mesh(true);
}
export function makeCarWreck(c = 0x8a3b2a) {
  const b = new Builder().rbox(5, 2.2, 10.5, 0, 1.7, 0, c, 0, 0, 0, 0.4).rbox(4.6, 2, 5.2, 0, 3.6, -0.6, c, 0, 0, 0, 0.5).box(4.7, 1.3, 2.0, 0, 3.7, 1.2, 0x9fd3ea, 0.5).box(4.7, 1.3, 1.2, 0, 3.7, -3.0, 0x7fb6d9, -0.4)
    .box(5.1, 0.5, 0.6, 0, 1.0, 5.3, 0xb9c0c9).box(5.1, 0.5, 0.6, 0, 1.0, -5.3, 0xb9c0c9).box(1.0, 0.5, 0.2, -1.6, 1.9, 5.3, 0xfff3b0).box(1.0, 0.5, 0.2, 1.6, 1.9, 5.3, 0xfff3b0);
  for (const [x, z] of [[-2.6, 3.3], [2.6, 3.3], [-2.6, -3.3]]) b.cyl(1.1, 1.1, 0.7, x, 1.1, z, 0x1f2023, 0, 0, Math.PI / 2, 10);
  b.box(2, 0.3, 2, 3.4, 0.2, -3.6, 0x4a3a30, 0, 0.3);
  const m = b.mesh(); m.rotation.z = 0.03; return m;
}

// ------------------------------------------------------------------ nature
export function treeGeos() {
  const trunk = new Builder().cyl(0.95, 1.3, 15, 0, 7.5, 0, 0xa87a52, 0, 0, 0, 7).cyl(1.55, 1.8, 0.9, 0, 0.45, 0, 0x94683f, 0, 0, 0, 7).geo();
  const leaf = [0x3f9a48, 0x48a852, 0x378c40, 0x52b45a];
  const canA = new Builder().box(10.5, 3.4, 10.5, 0, 16, 0, leaf[0]).box(14, 2.8, 8.5, 0.4, 13.2, 0.3, leaf[2]).box(8.5, 2.8, 14, -0.3, 13.6, -0.4, leaf[1]).box(7, 2.8, 7, 0.3, 19, -0.2, leaf[3]).box(4, 1.8, 4, 0, 21.2, 0, leaf[1]).geo();
  const canB = new Builder().box(12, 2.6, 12, 0, 11.2, 0, leaf[2]).box(9.4, 2.6, 9.4, 0, 13.8, 0, leaf[0]).box(7, 2.6, 7, 0, 16.4, 0, leaf[1]).box(4.6, 2.6, 4.6, 0, 19, 0, leaf[0]).box(2.4, 2.8, 2.4, 0, 21.6, 0, leaf[3]).geo();
  const canSnow = new Builder().box(11, 2.4, 11, 0, 7.6, 0, 0x2c6b4a).box(11.4, 0.6, 11.4, 0, 9.0, 0, 0xf2f6fa).box(8.6, 2.4, 8.6, 0, 10.4, 0, 0x2f7450).box(9, 0.6, 9, 0, 11.8, 0, 0xf2f6fa).box(6.2, 2.4, 6.2, 0, 13.2, 0, 0x2c6b4a).box(6.6, 0.6, 6.6, 0, 14.6, 0, 0xffffff).box(3, 2.4, 3, 0, 16, 0, 0xf2f6fa).geo();
  const bush = new Builder().box(4.2, 2.6, 4.2, 0, 1.3, 0, 0x3a9a62).box(3, 1.4, 3, 0.6, 3.1, -0.4, 0x45aa6e).geo();
  const rock = new Builder().ico(2.4, 0, 1.2, 0, 0x9a97a0, 1.2, 0.75, 1, 0, 0.3).ico(1.4, 1.9, 0.8, 0.8, 0x8a8790, 1, 0.8, 1, 0, 1).geo();
  const grass = new Builder().box(0.16, 1.0, 0.16, 0, 0.5, 0, 0x6fd84c, 0, 0, 0.2).box(0.16, 1.3, 0.16, 0.3, 0.65, 0.1, 0x7fe25a, 0, 0, -0.14).box(0.16, 0.8, 0.16, -0.3, 0.4, -0.15, 0x5fcc42, 0.2, 0, 0.32).box(0.16, 1.1, 0.16, 0.08, 0.55, 0.34, 0x86e660, -0.26, 0, 0).geo();
  return { trunk, canA, canB, canSnow, bush, rock, grass };
}
export function makeBerryBush() {
  const g = new THREE.Group();
  g.add(new Builder().box(4.4, 2.8, 4.4, 0, 1.4, 0, 0x2f8a52).box(3.2, 1.5, 3.2, -0.4, 3.3, 0.3, 0x389c5e).mesh());
  const bb = new Builder(); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.9 + (i % 4) * 0.75; bb.sph(0.34, Math.cos(a) * 2.25, y, Math.sin(a) * 2.25, 0xe2304a); }
  const berries = bb.mesh(); g.add(berries);
  g.userData.setBerries = (v) => { berries.visible = v; };
  return g;
}
export function makePond(r = 16) {
  const g = new THREE.Group();
  const w = makeWater(r); w.position.y = 0.1; g.add(w);
  const bank = new THREE.Mesh(new THREE.RingGeometry(r - 0.3, r + 2.2, 40), mat(0x8a7a52)); bank.rotation.x = -Math.PI / 2; bank.position.y = 0.06; bank.receiveShadow = true; g.add(bank);
  const rb = new Builder(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + Math.sin(i) * 0.2, rr = r + 1.2 + (i % 3) * 0.4; rb.ico(0.6 + (i % 4) * 0.25, Math.cos(a) * rr, 0.25, Math.sin(a) * rr, i % 2 ? 0x8f8c97 : 0xa09daa, 1.2, 0.6, 1, 0, i); }
  for (let i = 0; i < 9; i++) { const a = i * 0.71, rr = r + 0.4; rb.box(0.14, 2.6 + (i % 3) * 0.5, 0.14, Math.cos(a) * rr, 1.3, Math.sin(a) * rr, 0x6f9a3a, 0.1, 0, 0.1).box(0.2, 0.7, 0.2, Math.cos(a) * rr, 2.8 + (i % 3) * 0.5, Math.sin(a) * rr, 0x7a4f2b); }
  g.add(rb.mesh(true));
  return g;
}

// ------------------------------------------------------------------ kid cages, cultist stuff, trader
export function makeCage(color = 0x5fbf4a) {
  const g = new THREE.Group();
  const b = new Builder();
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.08 + i * 0.14), r = 11.5; b.ico(3.0 + (i % 3) * 0.8, Math.cos(a) * r, 2.0 + (i % 2) * 1.5, -Math.sin(a) * r + 2, i % 2 ? 0x8f8c97 : 0xa09daa, 1.1, 1.25, 1, 0, i); }
  b.ico(4.2, 0, 7.8, -9.5, 0x96939e, 1.6, 0.7, 0.8, 0, 2);
  b.box(8, 0.5, 8, 0, 0.25, 0, WOOD_D).box(8.4, 0.5, 8.4, 0, 7.6, 0, WOOD_D);
  g.add(b.mesh(true));
  const bars = new Builder();
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { bars.cyl(0.22, 0.22, 7.2, -3.6 + i * 1.8, 3.9, s * 3.8, WOOD_L, 0, 0, 0, 6); bars.cyl(0.22, 0.22, 7.2, s * 3.8, 3.9, -3.6 + i * 1.8, WOOD_L, 0, 0, 0, 6); }
  const barMesh = bars.mesh(); g.add(barMesh);
  const flag = new Builder().cyl(0.15, 0.15, 11, 5.4, 5.5, 5.4, WOOD_D, 0, 0, 0, 5).box(3, 1.8, 0.12, 6.9, 10, 5.4, color).mesh(); g.add(flag);
  g.userData.setOpen = (o) => { barMesh.visible = !o; };
  return g;
}
export function makeCultTent() {
  const m = makeTent(0x7a1f2b);
  const g = new THREE.Group(); g.add(m);
  g.add(new Builder().cyl(0.2, 0.2, 9, 0, 4.5, 6.5, 0x2a2024, 0, 0, 0, 5).box(0.14, 2.6, 2.6, 0, 8.3, 6.5, 0xe8e2d8, 0, 0, 0).cone(0.9, 1.4, 0, 9.3, 6.5, 0xe8e2d8, 0, 0, 0, 4).mesh());
  return g;
}
export function makeStrongholdWall(len) {
  const b = new Builder().box(len, 12, 2.4, 0, 6, 0, 0x6f6a72);
  for (let x = -len / 2 + 1.5; x < len / 2; x += 4) b.box(2, 2, 2.6, x, 13, 0, 0x5f5a62);
  b.box(len, 1, 2.8, 0, 0.5, 0, 0x4f4a52);
  return b.mesh(true);
}
export function makeAltar() {
  return new Builder().cyl(5, 6, 1.2, 0, 0.6, 0, 0x4f4a52, 0, 0, 0, 8).cyl(3.6, 4.2, 1, 0, 1.7, 0, 0x5f5a62, 0, 0, 0, 8).cone(0.6, 5, 4, 3.5, 4, 0x2a2024, 0, 0, 0, 4).cone(0.6, 5, -4, 3.5, 4, 0x2a2024, 0, 0, 0, 4).cone(0.6, 5, 4, 3.5, -4, 0x2a2024, 0, 0, 0, 4).cone(0.6, 5, -4, 3.5, -4, 0x2a2024, 0, 0, 0, 4).mesh(true);
}
export function makeTraderStall() {
  const b = new Builder()
    .box(9, 0.5, 4, 0, 3.2, 1.5, WOOD_L).box(8.6, 3, 0.4, 0, 1.6, 3.2, WOOD).box(0.5, 9, 0.5, -4.3, 4.5, -1.2, WOOD_D).box(0.5, 9, 0.5, 4.3, 4.5, -1.2, WOOD_D).box(0.5, 8, 0.5, -4.3, 4, 3.2, WOOD_D).box(0.5, 8, 0.5, 4.3, 4, 3.2, WOOD_D);
  for (let i = 0; i < 6; i++) b.box(1.6, 0.3, 6.4, -4 + i * 1.6, 8.9 - 0.0, 1, i % 2 ? 0xd9402e : 0xf4f1ea, 0.2);
  b.rbox(2.2, 0.16, 1.5, -2.4, 3.55, 1.6, 0x8d939b).rbox(1.6, 0.16, 1.2, 0.3, 3.55, 1.4, 0x6b4226).cyl(0.5, 0.5, 1.2, 2.8, 4.0, 1.5, 0xc9a36b, 0, 0, 0, 8);
  return b.mesh();
}

// ------------------------------------------------------------------ craftable structures
const BED_C = { old_bed: [0x8a6a4a, 0xc9b28a, 0xe8dcc0], bed: [0x9c5a34, 0xf2c94c, 0xf4f1ea], good_bed: [0x9c5a34, 0xe2533a, 0xf4f1ea], giant_bed: [0x7a4326, 0xe78fb0, 0xffffff] };
export function makeBuild(id) {
  const m3 = makeBuild3(id); if (m3) return m3;
  const b = new Builder();
  switch (id) {
    case 'old_bed': case 'bed': case 'good_bed': case 'giant_bed': {
      const [fr, bl, pi] = BED_C[id], s = id === 'giant_bed' ? 1.45 : 1;
      b.rbox(5 * s, 1.0, 9 * s, 0, 1.3, 0, fr, 0, 0, 0, 0.15).rbox(4.6 * s, 0.9, 6 * s, 0, 2.0, 1.2 * s, bl, 0, 0, 0, 0.3).rbox(4.6 * s, 0.9, 2.6 * s, 0, 2.0, -3.0 * s, 0xf4f1ea, 0, 0, 0, 0.3).rbox(3.2 * s, 0.6, 1.6 * s, 0, 2.6, -3.1 * s, pi, 0, 0, 0, 0.28)
        .rbox(5.2 * s, 3.4, 0.6, 0, 2.2, -4.6 * s, fr, 0, 0, 0, 0.15).rbox(5.2 * s, 2.0, 0.6, 0, 1.5, 4.6 * s, fr, 0, 0, 0, 0.15);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.6, 1.0, 0.6, sx * 2.1 * s, 0.5, sz * 4.1 * s, fr);
      break;
    }
    case 'bunny_trap': b.box(3.4, 0.3, 3.4, 0, 0.15, 0, WOOD_D).box(3.2, 2.4, 0.2, 0, 1.5, -1.6, WOOD_L).box(0.2, 2.4, 3.2, -1.6, 1.5, 0, WOOD_L).box(0.2, 2.4, 3.2, 1.6, 1.5, 0, WOOD_L).box(3.4, 0.25, 3.4, 0, 2.8, 0.4, WOOD, 0.35).cyl(0.2, 0.08, 1.1, 0, 0.7, 0.2, 0xf08a2e, 0, 0, 1.3, 6); break;
    case 'sundial': b.cyl(1.2, 1.5, 3.2, 0, 1.6, 0, WOOD, 0, 0, 0, 8).cyl(2.6, 2.6, 0.5, 0, 3.4, 0, WOOD_L, 0.25, 0, 0, 12).cyl(2.2, 2.2, 0.52, 0, 3.47, 0.02, 0x2b2f3a, 0.25, 0, 0, 12).box(0.16, 0.2, 1.9, 0, 3.95, 0.3, 0xe9eef4, 0.25).box(0.12, 1.2, 0.12, 0, 4.2, -0.2, 0xd9402e, 0.25); break;
    case 'farm': { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(10, 0.7, 10), mat(0xffffff, { map: tex.dirt })); m.position.y = 0.35; m.receiveShadow = true; g.add(m);
      const r = new Builder(); for (let i = 0; i < 4; i++) r.rbox(9.4, 0.5, 1.5, 0, 0.85, -3.6 + i * 2.4, 0x6a3d22, 0, 0, 0, 0.25); r.box(10.4, 0.5, 0.4, 0, 0.5, 5.1, WOOD).box(10.4, 0.5, 0.4, 0, 0.5, -5.1, WOOD).box(0.4, 0.5, 10.4, 5.1, 0.5, 0, WOOD).box(0.4, 0.5, 10.4, -5.1, 0.5, 0, WOOD); g.add(r.mesh());
      const sp = new Builder(); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) sp.box(0.14, 0.9, 0.14, -3.4 + k * 2.3, 1.5, -3.6 + i * 2.4, 0x4cc246, 0, 0, 0.2).box(0.14, 0.8, 0.14, -3.2 + k * 2.3, 1.45, -3.6 + i * 2.4, 0x3fae3a, 0, 0, -0.25).cone(0.3, 0.5, -3.3 + k * 2.3, 1.05, -3.6 + i * 2.4, 0xf08a2e, Math.PI, 0, 0, 6);
      const sprouts = sp.mesh(); g.add(sprouts); g.userData.setGrown = (v) => { sprouts.visible = v; }; return g; }
    case 'wall': { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const l = logMesh(8.5, 0.8); l.children[0].rotation.set(0, 0, 0); l.children[0].position.set(-5 + i * 2, 4.25, 0); g.add(l); }
      g.add(new Builder().box(12.4, 0.5, 0.5, 0, 6.2, 0.9, WOOD_D).box(12.4, 0.5, 0.5, 0, 2.2, 0.9, WOOD_D).cone(0.8, 1.4, -5, 9.2, 0, WOOD_L, 0, 0, 0, 8).cone(0.8, 1.4, -3, 9.2, 0, WOOD_L, 0, 0, 0, 8).cone(0.8, 1.4, -1, 9.2, 0, WOOD_L, 0, 0, 0, 8).cone(0.8, 1.4, 1, 9.2, 0, WOOD_L, 0, 0, 0, 8).cone(0.8, 1.4, 3, 9.2, 0, WOOD_L, 0, 0, 0, 8).cone(0.8, 1.4, 5, 9.2, 0, WOOD_L, 0, 0, 0, 8).mesh()); return g; }
    case 'bear_trap': b.cyl(2, 2, 0.2, 0, 0.1, 0, IRON, 0, 0, 0, 10).torus(1.9, 0.18, 0, 0.3, 0, STEEL, Math.PI / 2); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.cone(0.22, 0.8, Math.cos(a) * 1.9, 0.7, Math.sin(a) * 1.9, 0xd0d6dd, 0, 0, 0, 4); } b.cyl(0.7, 0.7, 0.26, 0, 0.2, 0, 0xb5301f, 0, 0, 0, 8); break;
    case 'shelf': b.box(0.5, 8, 3, -3.6, 4, 0, WOOD_D).box(0.5, 8, 3, 3.6, 4, 0, WOOD_D); for (let i = 0; i < 4; i++) b.rbox(7.6, 0.4, 3.2, 0, 0.6 + i * 2.4, 0, i % 2 ? WOOD_L : 0xe9d9d6); b.rbox(1.4, 1, 1.2, -2, 3.7, 0, 0x3f6fb5).rbox(1.2, 1.3, 1.2, 1.6, 6.25, 0, 0xd9402e).cyl(0.5, 0.5, 1.1, 0, 1.4, 0, 0xf2b632, 0, 0, 0, 8); break;
    case 'crockpot': b.cyl(2.2, 1.6, 2.6, 0, 2.6, 0, 0x2f3238, 0, 0, 0, 12).cyl(2.4, 2.4, 0.3, 0, 3.95, 0, 0x3b3f47, 0, 0, 0, 12).cyl(2.0, 2.0, 0.1, 0, 4.0, 0, 0xb4532a, 0, 0, 0, 12).box(0.35, 4, 0.35, -2.6, 2.4, 0, WOOD_D, 0, 0, 0.25).box(0.35, 4, 0.35, 2.6, 2.4, 0, WOOD_D, 0, 0, -0.25).box(6.4, 0.3, 0.3, 0, 4.7, 0, IRON).ico(0.7, -1.2, 0.5, 0.6, STONE, 1, 0.7, 1).ico(0.7, 1.2, 0.5, -0.4, STONE_D, 1, 0.7, 1).ico(0.6, 0.2, 0.5, 1.4, STONE, 1, 0.7, 1).cone(0.8, 1.2, 0, 1.2, 0, 0xff9a1c, 0, 0, 0, 6); break;
    case 'radar': b.cyl(1.4, 1.8, 1, 0, 0.5, 0, 0x4a5058, 0, 0, 0, 8).cyl(0.3, 0.3, 5, 0, 3.5, 0, STEEL, 0, 0, 0, 6).cyl(2.6, 0.5, 1.1, 0, 6.3, 0.5, 0xe9eef4, 0.9, 0, 0, 12).cyl(0.1, 0.1, 2, 0, 6.9, 1.3, 0xd9402e, 0.9, 0, 0, 5).box(1.6, 1, 0.3, 0, 1.6, 1.3, 0x3fd96a); break;
    case 'torch': b.cyl(0.35, 0.5, 8, 0, 4, 0, WOOD_D, 0, 0, 0, 6).cyl(1.6, 0.7, 1.5, 0, 8.6, 0, 0xc9792a, 0, 0, 0, 6).torus(1.6, 0.14, 0, 9.3, 0, 0x8a4f1c, Math.PI / 2).cyl(0.9, 1.2, 0.5, 0, 0.25, 0, 0x8a4f1c, 0, 0, 0, 6); break;
    case 'biofuel_maker': b.rbox(4.6, 3, 3.6, 0, 1.5, 0, 0x4f9a4a, 0, 0, 0, 0.2).cyl(1.5, 1.0, 2, 0, 4, 0, 0xb9c0c9, 0, 0, 0, 10).cyl(1.7, 1.7, 0.2, 0, 5.05, 0, IRON, 0, 0, 0, 10).cyl(0.4, 0.4, 2.2, 2.9, 1.2, 0, 0xf2b632, 0, 0, Math.PI / 2, 8).box(1.6, 1.2, 0.2, -0.8, 1.7, 1.82, 0x23262b).box(0.5, 0.5, 0.22, 1.2, 1.9, 1.82, 0x6fd44a); break;
    case 'boost_pad': b.rbox(7, 0.5, 7, 0, 0.25, 0, 0x2b3038, 0, 0, 0, 0.15).box(1.2, 0.12, 3.6, 0, 0.56, 0, 0xf2e94e).box(2.6, 0.12, 1, -1, 0.56, 1.3, 0xf2e94e, 0, 0.78).box(2.6, 0.12, 1, 1, 0.56, 1.3, 0xf2e94e, 0, -0.78).box(6.6, 0.1, 0.4, 0, 0.55, -3, 0x4ab8ff).box(6.6, 0.1, 0.4, 0, 0.55, 3, 0x4ab8ff); break;
    case 'ammo_crate': b.rbox(6, 3.4, 4, 0, 1.7, 0, 0x8a6a3c, 0, 0, 0, 0.15).box(6.2, 0.5, 4.2, 0, 3.1, 0, 0x6b4f2a).box(6.2, 0.5, 4.2, 0, 0.6, 0, 0x6b4f2a).box(3.4, 1.2, 0.1, 0, 1.85, 2.03, 0xf2c94c); for (let i = 0; i < 4; i++) b.cyl(0.2, 0.2, 1.3, -1.5 + i, 4, 0.5, 0xe0b040, 0, 0, 0.2, 6); break;
    case 'oil_drill': b.rbox(6, 1, 6, 0, 0.5, 0, 0x4a5058, 0, 0, 0, 0.2).box(0.5, 10, 0.5, -1.6, 5.6, 0, 0xd9402e, 0, 0, -0.16).box(0.5, 10, 0.5, 1.6, 5.6, 0, 0xd9402e, 0, 0, 0.16).box(4, 0.4, 0.4, 0, 4, 0, 0xd9402e).box(2.6, 0.4, 0.4, 0, 7.5, 0, 0xd9402e).cyl(0.4, 0.4, 9, 0, 5.5, 0, STEEL, 0, 0, 0, 6).cyl(0.9, 0.9, 1.4, 0, 10.6, 0, IRON, 0, 0, 0, 8).cyl(1.2, 1.2, 2.6, 3.4, 2.3, 2, 0x2f3b46, 0, 0, 0, 10); break;
    case 'teleporter': b.cyl(4, 4.4, 0.7, 0, 0.35, 0, 0x3b3f47, 0, 0, 0, 14).cyl(3.3, 3.3, 0.12, 0, 0.74, 0, 0x7ad7ff, 0, 0, 0, 14).torus(3.6, 0.3, 0, 0.9, 0, 0xb04fd0, Math.PI / 2).box(0.6, 6, 0.6, -3.6, 3.4, 0, 0x4a5058).box(0.6, 6, 0.6, 3.6, 3.4, 0, 0x4a5058).ico(0.6, -3.6, 6.9, 0, 0x7ad7ff).ico(0.6, 3.6, 6.9, 0, 0x7ad7ff); break;
    case 'respawn_capsule': b.cyl(3, 3.4, 1, 0, 0.5, 0, 0x4a5058, 0, 0, 0, 12).cyl(2.4, 2.4, 6.5, 0, 4.25, 0, 0x8fe8c4, 0, 0, 0, 12).sph(2.4, 0, 7.5, 0, 0x8fe8c4, 1, 0.7, 1).cyl(2.6, 2.6, 0.5, 0, 1.25, 0, STEEL, 0, 0, 0, 12).cyl(2.6, 2.6, 0.5, 0, 7.4, 0, STEEL, 0, 0, 0, 12).box(1.4, 0.8, 0.3, 0, 1.5, 2.7, 0x3fd96a); break;
    case 'time_machine': b.cyl(3, 3.6, 1.2, 0, 0.6, 0, 0x3b3f47, 0, 0, 0, 10).cyl(0.5, 0.5, 5, 0, 3.6, 0, 0xf2b632, 0, 0, 0, 8).torus(2.6, 0.3, 0, 6.6, 0, 0xf2b632, 0, 0, 0).torus(2.6, 0.3, 0, 6.6, 0, 0xf2b632, 0, Math.PI / 2, 0).ico(1.2, 0, 6.6, 0, 0x7ad7ff).box(0.16, 1.6, 0.16, 0, 7.2, 0.4, 0xffffff).box(0.16, 0.16, 1.2, 0, 6.6, 0.9, 0xffffff); break;
    default: b.box(3, 3, 3, 0, 1.5, 0, 0xff00ff);
  }
  return b.mesh();
}
// collision footprint + which builds block movement: [w, d, h]
export const BUILD_BOX = { old_bed: [5, 9, 2.4], bed: [5, 9, 2.4], good_bed: [5, 9, 2.4], giant_bed: [7.2, 13, 2.4], sundial: [3, 3, 3.6], wall: [12.4, 1.8, 9], shelf: [7.6, 3, 8], crockpot: [4.6, 4.6, 4], radar: [3, 3, 7], torch: [1.4, 1.4, 9], biofuel_maker: [4.6, 3.6, 5], ammo_crate: [6, 4, 3.4], oil_drill: [6, 6, 10], respawn_capsule: [6, 6, 8], time_machine: [6, 6, 8], bunny_trap: [3.4, 3.4, 2.6] , ...BOX3 };

export function torchFlame() {
  const g = new THREE.Group();
  const cg = new THREE.ConeGeometry(1, 1, 6, 1, true); cg.translate(0, 0.5, 0);
  const a = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xff8a1c, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); a.scale.set(1.3, 3.2, 1.3);
  const b = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.95, depthWrite: false, fog: false })); b.scale.set(0.7, 2, 0.7);
  g.add(a, b); g.userData.update = (t) => { const f = 1 + Math.sin(t * 10 + g.id) * 0.15; a.scale.y = 3.2 * f; b.scale.y = 2 * f; a.rotation.y = t; };
  return g;
}
