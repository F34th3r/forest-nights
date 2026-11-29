// Weather + night events on the client: rain, storms with lightning, snowfall in the Snowfields,
// Blood Moon and fog tints, falling meteors. Pure visuals: the host decides G.wx / G.evt.
import { THREE, tex } from './gfx.js';
import { G } from './state.js';
import { bioW, inCave } from './biomes.js';
import { damp, clamp } from './util.js';
import { sfx, sfxAt, loop } from './audio.js';

let scene, rain, snow, rainPos, snowPos, rainK = 0, snowK = 0, flashK = 0, boltT = 6, bloodK = 0, fogK = 0, caveK = 0, corrK = 0, jungK = 0, snowBK = 0;
const NR = 1500, NS = 1300, BOX = 90, HGT = 55;
export function initWeather(sc) {
  scene = sc; if (rain) { scene.add(rain, snow); return; }
  const rg = new THREE.BufferGeometry(); rainPos = new Float32Array(NR * 3); rg.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  for (let i = 0; i < NR; i++) rainPos.set([(Math.random() - 0.5) * BOX, Math.random() * HGT, (Math.random() - 0.5) * BOX], i * 3);
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const k = c.getContext('2d'), gr = k.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = gr; k.fillRect(6, 0, 4, 64);
  const streak = new THREE.CanvasTexture(c);
  rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xc8d8ea, size: 2.6, map: streak, transparent: true, opacity: 0, depthWrite: false, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const sg = new THREE.BufferGeometry(); snowPos = new Float32Array(NS * 3); sg.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  for (let i = 0; i < NS; i++) snowPos.set([(Math.random() - 0.5) * BOX, Math.random() * HGT, (Math.random() - 0.5) * BOX], i * 3);
  snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, map: tex.glow, transparent: true, opacity: 0, depthWrite: false, fog: false })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
}
let snapNext = false; export function snapWeather() { snapNext = true; }
const wrap = (v, c, h) => { const d = v - c; return d < -h ? v + 2 * h : d > h ? v - 2 * h : v; };
// returns modifiers for the environment pass in main.js
export function updateWeather(dt, cx, cz, px, pz, started) {
  const bw = started ? bioW(px, pz) : { snow: 0, corr: 0, jung: 0 }, cave = started && inCave(px, pz);
  if (snapNext) { snapNext = false; dt = 0.05; rainK = G.wx === 'storm' ? 1 : G.wx === 'rain' ? 0.55 : 0; bloodK = G.night && G.evt === 'blood' ? 1 : 0; fogK = G.night && G.evt === 'fog' ? 1 : 0; snowK = bw.snow; snowBK = bw.snow; corrK = bw.corr || 0; jungK = bw.jung || 0; }
  const wantRain = !started || cave ? 0 : G.wx === 'storm' ? 1 : G.wx === 'rain' ? 0.55 : 0;
  rainK = damp(rainK, wantRain * (1 - bw.snow), 0.6, dt);
  snowK = damp(snowK, cave ? 0 : bw.snow * (G.wx === 'storm' ? 1 : 0.7) + (G.wx !== 'clear' ? bw.snow * 0.3 : 0), 0.6, dt);
  bloodK = damp(bloodK, started && G.night && G.evt === 'blood' ? 1 : 0, 0.5, dt);
  fogK = damp(fogK, started && G.night && G.evt === 'fog' ? 1 : 0, 0.4, dt);
  caveK = damp(caveK, cave ? 1 : 0, 2.5, dt); corrK = damp(corrK, bw.corr || 0, 1, dt); jungK = damp(jungK, bw.jung || 0, 1, dt); snowBK = damp(snowBK, bw.snow || 0, 1, dt);
  // rain streaks
  rain.visible = rainK > 0.02;
  if (rain.visible) {
    rain.material.opacity = 0.75 * rainK; const fall = dt * 85, n = Math.round(NR * clamp(rainK * 1.1, 0.2, 1));
    for (let i = 0; i < NR; i++) { const o = i * 3; let y = rainPos[o + 1] - fall; if (y < 0) y = ((y % HGT) + HGT) % HGT || Math.random() * HGT; rainPos[o] = wrap(rainPos[o], cx, BOX / 2); rainPos[o + 1] = i >= n ? -1 - Math.random() * HGT : y; rainPos[o + 2] = wrap(rainPos[o + 2], cz, BOX / 2); }
    rain.geometry.attributes.position.needsUpdate = true;
  }
  snow.visible = snowK > 0.02;
  if (snow.visible) {
    snow.material.opacity = 0.9 * snowK; const t = performance.now() * 0.001, f = dt * (G.wx === 'storm' ? 9 : 5);
    for (let i = 0; i < NS; i++) { const o = i * 3; let y = snowPos[o + 1] - f * (0.7 + (i % 5) * 0.12); if (y < 0) y = ((y % HGT) + HGT) % HGT; snowPos[o] = wrap(snowPos[o] + Math.sin(t + i) * dt * 1.5 + (G.wx === 'storm' ? dt * 8 : 0), cx, BOX / 2); snowPos[o + 1] = y; snowPos[o + 2] = wrap(snowPos[o + 2] + Math.cos(t * 0.8 + i) * dt * 1.2, cz, BOX / 2); }
    snow.geometry.attributes.position.needsUpdate = true;
  }
  // lightning
  flashK = Math.max(0, flashK - dt * 3.5);
  if (started && G.wx === 'storm' && !cave) { boltT -= dt; if (boltT <= 0) { boltT = 5 + Math.random() * 10; flashK = 1; setTimeout(() => sfx('thunder', 0.6 + Math.random() * 0.3, 0.9 + Math.random() * 0.2), 300 + Math.random() * 1500); } }
  loop('rain', rainK * 0.5); loop('wind', snowK * 0.45 + snowBK * 0.12);
  return { rainK, snowK, flashK, bloodK, fogK, caveK, corrK, jungK, snowBK };
}
// a burning meteor that falls onto x, z over 1.7 s
export function meteorFx(x, z, fxList, burst) {
  const g = new THREE.Group(), core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), new THREE.MeshBasicMaterial({ color: 0xff8a2e, fog: false }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff7020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glow.scale.set(14, 14, 1);
  g.add(core, glow); scene.add(g);
  const sx = x + 160, sy = 260, sz = z - 90; let t = 0, trail = 0;
  fxList.push({ update(dt) { t += dt / 1.7; const k = Math.min(1, t); g.position.set(sx + (x - sx) * k, sy + (0 - sy) * k, sz + (z - sz) * k); core.rotation.x += dt * 6; trail -= dt; if (trail <= 0) { trail = 0.05; burst(g.position.x, g.position.y, g.position.z, 0xffb040, 2, 6, 0.6); } if (k >= 1) { scene.remove(g); return false; } return true; } });
  sfxAt('stalker', x, z, 0.25, 2.2, 500);
}
export const wxDebug = () => ({ obj: rain, rainK, vis: rain.visible, op: rain.material.opacity, p: [rainPos[0], rainPos[1], rainPos[2]], snowK });
