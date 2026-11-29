// Boot, main loop, environment, effects and game flow.
import { THREE, makeTextures, loadGLB, tex, Builder, leafFade, vcMat, vcMatFlat, leafMat } from './gfx.js';
import { U, makeSky, patchFireLight } from './shaders.js';
import { safeR } from './ents.js';
import { C, ITEMS, KIDS, SKINS, GAME_TITLE, VERSION, applyCfg } from './config.js';
import { listWorlds, loadWorld, loadMorning, saveWorld, defaultCfg, newId, exportWorld, migrateOld } from './worlds.js';
import { G, Me, bus, toast, resetState, loadProfile, saveProfile, isHost, daysPerNight, kidsSaved, bedCount, later, tickTimers, endless } from './state.js';
import { input, initInput, pollInput, endFrame } from './input.js';
import { P, initPlayer, resetPlayer, updatePlayer, updateCamera } from './player.js';
import { W, generate, buildWorld, updateWorld, setFogColor, setFog, setTree } from './world.js';
import { initEnts, updateEntVisuals, ST, spawnEnt } from './ents.js';
import { initLogic, buildCamp, populateNewWorld, hostTick, updateLogicVisuals, makeSnap, loadSnap, rehostEnts, fx, apply, emit, act } from './logic.js';
import { initPlayers, addPlayer, clearPlayers, updatePlayers, setHeld } from './players.js';
import * as inv from './inv.js';
import * as ui from './ui.js';
import { hostGame, joinGame, netTick, makeCode, netInfo, closeNet } from './net.js';
import { initAudio, sfx, sfxAt, music, loop, setListener, vol, setVol } from './audio.js';
import { itemModel } from './items3d.js';
import { initWeather, updateWeather, meteorFx, snapWeather, wxDebug } from './weather.js';
import { updateBiomeVisuals, bioVis, BIO_NAME } from './biomes.js';
import { initExtra, ANVIL_POS, flameInfo } from './extra.js';
import { initBadges } from './badges.js';
import { Avatar } from './avatar.js';
import { $, clamp, lerp, damp, isTouch, dist } from './util.js';

const canvas = $('c');
let sawT = 0;
let renderer, scene, camera, hemi, sun, clock = new THREE.Clock(), time = 0, quality = 'med', viewDist = 330, nightK = 0, menuMode = true, worldSeed = 0;
const DAY = { bg: new THREE.Color(0xd4d7da), hemiSky: new THREE.Color(0xffffff), hemiGnd: new THREE.Color(0xa9c7a2), sun: new THREE.Color(0xfff3de) };
const DUSK = { bg: new THREE.Color(0xd49a78) };
const SKYTOP = new THREE.Color();
DAY.top = new THREE.Color(0x98a3b0);
const NIGHT = { top: new THREE.Color(0x0b0920), bg: new THREE.Color(0x231c46), hemiSky: new THREE.Color(0x6570c8), hemiGnd: new THREE.Color(0x1c2c40), sun: new THREE.Color(0x8fa3ff) };
const tmpC = new THREE.Color();
const WXC = { rain: new THREE.Color(0x7f8893), snow: new THREE.Color(0xe6edf4), jung: new THREE.Color(0x86a67c), corr: new THREE.Color(0x3b2850), blood: new THREE.Color(0x6a0c14), bloodTop: new THREE.Color(0x520509), bloodLight: new THREE.Color(0xff5040), cave: new THREE.Color(0x0e0d12), fog: new THREE.Color(0x6a6f7e) };

// ------------------------------------------------------------------ renderer / env
function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch() || devicePixelRatio < 2.5, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = DAY.bg.clone(); scene.fog = new THREE.Fog(DAY.bg.clone(), 140, 480);
  camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 1600); initPlayer(camera);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();
}
let sky;
function addLights() {
  sky = makeSky(); scene.add(sky);
  hemi = new THREE.HemisphereLight(0xffffff, 0xa9c7a2, 2.5); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff3de, 1.5); sun.castShadow = true; scene.add(sun, sun.target);
  const s = sun.shadow; s.camera.left = -95; s.camera.right = 95; s.camera.top = 95; s.camera.bottom = -95; s.camera.near = 10; s.camera.far = 420; s.bias = -0.0006; s.normalBias = 0.6;
  applyQuality(quality);
}
function applyQuality(q) {
  quality = q; const dpr = devicePixelRatio || 1;
  renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) : q === 'med' ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
  viewDist = q === 'low' ? 250 : q === 'med' ? 330 : 430;
  if (sun) { const size = q === 'high' ? 2048 : 1024; sun.castShadow = q !== 'low'; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
  renderer.setSize(innerWidth, innerHeight, false);
  saveProfile({ quality: q }); handlers.onQuality && handlers.onQuality(q);
}
function updateEnv(dt) {
  const target = G.night ? 1 : 0; nightK = damp(nightK, menuMode ? 0.86 : target, 0.9, dt);
  const dusk = !G.night && !menuMode ? clamp((G.t - (C.DAY_LEN - 28)) / 22, 0, 1) : 0, k = nightK;
  tmpC.copy(DAY.bg).lerp(DUSK.bg, dusk * 0.75).lerp(NIGHT.bg, k);
  scene.background.copy(tmpC); scene.fog.color.copy(tmpC); setFogColor(tmpC);
  SKYTOP.copy(DAY.top).lerp(NIGHT.top, k); sky.userData.set(SKYTOP, tmpC); sky.position.copy(camera.position);
  U.uNight.value = k; U.uTime.value = time;
  const fireOn = G.started && G.fire && G.fire.fuel > 0; U.uFireR.value = menuMode ? C.FIRE_SAFE[2] : (fireOn ? safeR() : 0.01); U.uFireK.value = menuMode ? 1 : clamp(G.fire.fuel / 25, 0, 1); U.uRing.value = (menuMode || fireOn) ? 1 : 0;
  // weather, biome air and night events
  const wm = updateWeather(dt, camera.position.x, camera.position.z, P.pos.x, P.pos.z, G.started && !menuMode);
  tmpC.lerp(WXC.rain, wm.rainK * 0.62 * (1 - k * 0.5)).lerp(WXC.snow, wm.snowBK * 0.5 * (1 - k)).lerp(WXC.jung, wm.jungK * 0.3 * (1 - k)).lerp(WXC.corr, wm.corrK * 0.6).lerp(WXC.blood, wm.bloodK * 0.75).lerp(WXC.fog, wm.fogK * 0.55).lerp(WXC.cave, wm.caveK * 0.85);
  scene.background.copy(tmpC); scene.fog.color.copy(tmpC); setFogColor(tmpC);
  SKYTOP.lerp(WXC.bloodTop, wm.bloodK * 0.8).lerp(WXC.rain, wm.rainK * 0.6 * (1 - k)); sky.userData.set(SKYTOP, tmpC);
  scene.fog.near = lerp(8, 14, k) * (1 - wm.fogK * 0.7) * (1 - wm.caveK * 0.6); scene.fog.far = Math.min(viewDist + 60, lerp(165, 185, k)) * (1 - wm.fogK * 0.55) * (1 - wm.rainK * 0.22) * (1 - wm.corrK * 0.25) * (1 - wm.caveK * 0.55);
  hemi.color.copy(DAY.hemiSky).lerp(NIGHT.hemiSky, k); hemi.groundColor.copy(DAY.hemiGnd).lerp(NIGHT.hemiGnd, k); hemi.intensity = lerp(2.5, 0.62, k) * (1 - dusk * 0.18) * (1 - wm.caveK * 0.6) * (1 - wm.rainK * 0.25) + wm.flashK * 2.6;
  if (wm.bloodK > 0.01) { hemi.color.lerp(WXC.bloodLight, wm.bloodK * 0.85); hemi.groundColor.lerp(WXC.blood, wm.bloodK); hemi.intensity *= 1 + wm.bloodK * 0.5; }
  U.uBlood.value = wm.bloodK;
  { const fl = flameInfo(); U.uFlameK.value = damp(U.uFlameK.value, fl ? 0.85 : 0, 2, dt); if (fl) U.uFlameTint.value.set(fl.color); }
  sun.color.copy(DAY.sun).lerp(tmpC.set(0xffb070), dusk * 0.8).lerp(NIGHT.sun, k); sun.intensity = lerp(1.5, 0.3, k) * (1 - wm.caveK * 0.85) * (1 - wm.rainK * 0.5) + wm.flashK * 1.5;
  if (wm.bloodK > 0.01) sun.color.lerp(WXC.bloodLight, wm.bloodK);
  // shadow frustum follows the player, snapped to texels so shadows do not swim
  const px = menuMode ? 0 : P.pos.x, pz = menuMode ? 0 : P.pos.z, snap = 190 / sun.shadow.mapSize.x * 2;
  const sx = Math.round(px / snap) * snap, sz = Math.round(pz / snap) * snap;
  sun.target.position.set(sx, 0, sz); sun.position.set(sx - 90, 190, sz - 70);
}

// ------------------------------------------------------------------ small effects
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function burst(x, y, z, color, n = 8, sp = 16, size = 0.45) {
  const m = new THREE.MeshLambertMaterial({ color }), parts = [];
  for (let i = 0; i < n; i++) { const p = new THREE.Mesh(boxGeo, m); p.scale.setScalar(size * (0.6 + Math.random() * 0.8)); p.position.set(x, y, z); p.userData.v = new THREE.Vector3((Math.random() - 0.5) * sp, Math.random() * sp * 0.9 + 4, (Math.random() - 0.5) * sp); scene.add(p); parts.push(p); }
  let t = 0; fx.push({ update(dt) { t += dt; for (const p of parts) { p.userData.v.y -= 70 * dt; p.position.addScaledVector(p.userData.v, dt); p.rotation.x += dt * 9; p.rotation.z += dt * 7; if (p.position.y < 0.2) { p.position.y = 0.2; p.userData.v.set(0, 0, 0); } } if (t > 0.9) { for (const p of parts) scene.remove(p); return false; } return true; } });
}
function tracer(ax, ay, az, bx, by, bz, color = 0xfff2a0, life = 0.09) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, fog: false })); l.frustumCulled = false; scene.add(l);
  let t = 0; fx.push({ update(dt) { t += dt; l.material.opacity = 0.9 * (1 - t / life); if (t > life) { scene.remove(l); g.dispose(); return false; } return true; } });
}
function flash(x, y, z, color = 0xffd27a, size = 5, life = 0.07) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.set(size, size, 1); s.position.set(x, y, z); scene.add(s);
  let t = 0; fx.push({ update(dt) { t += dt; s.material.opacity = 1 - t / life; if (t > life) { scene.remove(s); return false; } return true; } });
}
function projectile(obj, ax, ay, az, bx, by, bz, speed) {
  obj.position.set(ax, ay, az); obj.lookAt(bx, by, bz); scene.add(obj);
  const d = Math.hypot(bx - ax, by - ay, bz - az), dur = Math.max(0.03, d / speed); let t = 0;
  fx.push({ update(dt) { t += dt; const k = Math.min(1, t / dur); obj.position.set(lerp(ax, bx, k), lerp(ay, by, k), lerp(az, bz, k)); if (k >= 1) { scene.remove(obj); return false; } return true; } });
}
function ringFx(x, z, r, life, color, fill = false) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * (fill ? 0.2 : 0.9), r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25, z); scene.add(m);
  let t = 0; fx.push({ update(dt) { t += dt; const k = t / life; m.material.opacity = fill ? 0.7 * (1 - k) : 0.25 + 0.5 * Math.abs(Math.sin(t * 12)); if (fill) m.scale.setScalar(0.4 + k * 0.8); if (t > life) { scene.remove(m); m.geometry.dispose(); return false; } return true; } });
}
function arcFx(obj, ax, ay, az, bx, by, bz, dur, h) {
  scene.add(obj); let t = 0;
  fx.push({ update(dt) { t += dt / dur; const k = Math.min(1, t); obj.position.set(lerp(ax, bx, k), lerp(ay, by, k) + Math.sin(k * Math.PI) * h, lerp(az, bz, k)); obj.rotation.x += dt * 6; if (k >= 1) { scene.remove(obj); return false; } return true; } });
}
// ------------------------------------------------------------------ day 99: the ending
let cine = null;
function startEnding() {
  if (cine) return; ui.hideAll(); input.locked = true; sfx('levelup'); music('music_menu');
  const kids = kidsSaved(), L = Me.life || {}, lines = [['Day 99', ''], ['The fog lifts from the forest...', ''], [kids === 4 ? 'All four lost kids are home, safe by the fire.' : `${kids} of the lost kids made it home.`, ''], ['You survived 99 nights in the forest.', ''],
    [`${G.day} days · ${L.chop || 0} trees chopped · ${L.kills || 0} creatures defeated · ${L.fish || 0} fish caught`, 'small'], ['Thank you for playing Emberwood!', '']];
  const box = $('endLines'); box.innerHTML = ''; $('ending').classList.remove('hidden'); $('endBtns').classList.add('hidden');
  lines.forEach(([t, c], i) => { const d = document.createElement('div'); d.textContent = t; if (c) d.className = c; box.appendChild(d); setTimeout(() => { for (const x of box.children) if (x !== d && !x.classList.contains('small')) x.classList.remove('on'); d.classList.add('on'); if (i === lines.length - 1) setTimeout(() => $('endBtns').classList.remove('hidden'), 1500); }, 600 + i * 2600); });
  cine = { t: 0 };
  $('endKeep').onclick = () => { $('ending').classList.add('hidden'); cine = null; input.locked = false; music(G.night ? 'music_night' : 'music_day'); toast('Endless forest: how long can you last?', 'gold'); };
  $('endLobby').onclick = () => handlers.leave();
}
function updateEnding(dt) {
  if (!cine) return; cine.t += dt; const k = Math.min(1, cine.t / 16), a = 0.6 + cine.t * 0.12, r = 70 - k * 30;
  camera.position.set(Math.cos(a) * r, 14 + k * 26, Math.sin(a) * r); camera.lookAt(0, 6, 0);
  cine.fw = (cine.fw || 0) - dt; if (cine.fw <= 0) { cine.fw = 0.45; const aa = Math.random() * 6.28, rr = 10 + Math.random() * 25, c = [0xffd23c, 0xff6ab0, 0x7ad7ff, 0x8fe86a][Math.floor(Math.random() * 4)]; const x = Math.cos(aa) * rr, z = Math.sin(aa) * rr, y = 30 + Math.random() * 15; burst(x, y, z, c, 18, 30, 0.5); flash(x, y, z, c, 22, 0.3); sfxAt('impact', x, z, 0.3, 1.8, 300); }
}
// ------------------------------------------------------------------ lobby: your camper waits by the fire on the start screen
let lobbyAv = null, lobbySkin = '';
function updateLobby(dt) {
  if (!menuMode) { if (lobbyAv) lobbyAv.root.visible = false; return; }
  if (!lobbyAv || lobbySkin !== Me.skin || !lobbyAv.root.parent) { if (lobbyAv) scene.remove(lobbyAv.root); lobbyAv = new Avatar(Me.skin || 'a'); lobbySkin = Me.skin; lobbyAv.root.position.set(9, 0, 7); lobbyAv.root.rotation.y = Math.atan2(-9, -7); scene.add(lobbyAv.root); }
  lobbyAv.root.visible = true; lobbyAv.update(dt, { speed: 0, onGround: true, sit: true });
}
function floatText(x, y, z, text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = "400 44px 'Gochi Hand', cursive"; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = '#111'; g.strokeText(text, 128, 46); g.fillStyle = color; g.fillText(text, 128, 46);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, fog: false })); s.scale.set(9, 2.25, 1); s.position.set(x, y, z); scene.add(s);
  let t = 0; fx.push({ update(dt) { t += dt; s.position.y += dt * 4; s.material.opacity = 1 - t / 0.9; if (t > 0.9) { scene.remove(s); tx.dispose(); return false; } return true; } });
}
function wireFx() {
  bus.on('fx', (f) => {
    if (f.k === 'shot') { const rate = f.g === 'rifle' ? 0.72 : f.g === 'shotgun' ? 0.55 : 1; sfxAt('shot', f.x, f.z, f.g === 'shotgun' ? 1 : 0.85, rate, 320); flash(f.x, f.y, f.z, 0xffd27a, f.g === 'shotgun' ? 8 : 5); for (const l of f.lines) tracer(f.x, f.y, f.z, l[0], l[1], l[2]); for (const l of f.lines.slice(0, 3)) burst(l[0], l[1], l[2], 0xcfc8b8, 3, 8, 0.25); }
    else if (f.k === 'bolt' || f.k === 'kunai') { const b = new Builder().box(0.14, 0.14, 2.2, 0, 0, 0, f.k === 'kunai' ? 0xd0d6dd : 0xe8e2d8).mesh(); const l = f.lines ? f.lines[0] : [f.tx, f.ty, f.tz]; projectile(b, f.x, f.y, f.z, l[0], l[1], l[2], 150); sfxAt('swing', f.x, f.z, 0.6, 1.5); }
    else if (f.k === 'toss') { const o = itemModel(f.t); let t = 0; scene.add(o); fx.push({ update(dt) { t += dt / 0.4; const k = Math.min(1, t); o.position.set(lerp(f.x, f.tx, k), 3 + Math.sin(k * Math.PI) * 5 - k * 2, lerp(f.z, f.tz, k)); o.rotation.x += dt * 8; if (k >= 1) { scene.remove(o); if (f.tx === 0 && f.tz === 0) burst(0, 4, 0, 0xffb040, 6, 14, 0.4); return false; } return true; } }); }
    else if (f.k === 'screech') sfxAt('stalker', f.x, f.z, 1, 1, 320);
    else if (f.k === 'horn') sfx('horn', 0.8);
    else if (f.k === 'mine') { burst(f.x, 2.5, f.z, { ice: 0xa8dcf4, amber: 0xffa62e, ore: 0x8f8c97, void: 0xb04fff }[f.c] || 0xcccccc, 6, 12, 0.35); sfxAt('clang', f.x, f.z, 0.7, f.c === 'ice' ? 1.6 : 1.1); }
    else if (f.k === 'saw') { sawT = f.t; if (bioVis.sawmill) sfxAt('grind', bioVis.sawmill.position.x, bioVis.sawmill.position.z, 0.9, 1.3); }
    else if (f.k === 'bless') { for (let i = 0; i < 3; i++) burst(f.x, 4 + i, f.z, [0xff7ad9, 0x7ad7ff, 0xfff2a0][i], 8, 14, 0.3); sfxAt('levelup', f.x, f.z, 0.6, 1.4); if (f.pid === G.myId) { Me.hp = inv.maxHp(); Me.hunger = Math.min(C.HUNGER, Me.hunger + 40); Me.warm = 100; P.boostT = 8; toast('The fairies bless you: healed, fed and fast for a while!', 'good'); } }
    else if (f.k === 'meteor') meteorFx(f.x, f.z, fx, burst);
    else if (f.k === 'tamed') { for (let i = 0; i < 3; i++) later(i * 0.2, () => burst(f.x, 4 + i, f.z, 0xff6ab0, 6, 10, 0.3)); sfxAt('levelup', f.x, f.z, 0.6, 1.6); bus.emit('tamed', f.pid); }
    else if (f.k === 'poof') { burst(f.x, 2, f.z, 0xc98a58, 12, 18, 0.5); sfxAt('treefall', f.x, f.z, 0.4, 1.6); }
    else if (f.k === 'ring') ringFx(f.x, f.z, f.r, f.t || 1, 0x9fe4ff);
    else if (f.k === 'slam') { burst(f.x, 1, f.z, 0xdfe8ef, 18, 30, 0.7); ringFx(f.x, f.z, f.r, 0.35, 0xffffff, true); sfxAt('impact', f.x, f.z, 1, 0.5, 300); const d = Math.hypot(P.pos.x - f.x, P.pos.z - f.z); if (d < 60) P.shake = Math.max(P.shake, 1.2 - d / 60); }
    else if (f.k === 'iceball') { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), new THREE.MeshBasicMaterial({ color: 0xa8dcf4 })); arcFx(b, f.x, 16, f.z, f.tx, 0.5, f.tz, 1.1, 22); sfxAt('swing', f.x, f.z, 0.8, 0.5); ringFx(f.tx, f.tz, 6, 1.1, 0x9fe4ff); }
    else if (f.k === 'iceHit') { burst(f.x, 1, f.z, 0xa8dcf4, 14, 22, 0.5); sfxAt('clang', f.x, f.z, 0.9, 1.5); }
    else if (f.k === 'owl') sfxAt('owl', f.x, f.z, 1, 1, 500);
    else if (f.k === 'owlLand') { burst(f.x, 1, f.z, 0x8a6a4a, 14, 24, 0.5); sfxAt('impact', f.x, f.z, 1, 0.7, 260); const d = Math.hypot(P.pos.x - f.x, P.pos.z - f.z); if (d < 50) P.shake = Math.max(P.shake, 1 - d / 50); }
    else if (f.k === 'hiss') sfxAt('stalker', f.x, f.z, 0.6, 1.8, 200);
    else if (f.k === 'peltFx') { burst(f.x, 1.2, f.z, f.c, 14, 9, 0.5); burst(f.x, 1.2, f.z, 0xffffff, 6, 6, 0.35); }
    else if (f.k === 'magic') { const b = new THREE.Group(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff7ad9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(3, 3, 1); b.add(s, new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }))); const l = f.lines[0]; projectile(b, f.x, f.y, f.z, l[0], l[1], l[2], 110); sfxAt('swing', f.x, f.z, 0.5, 2.2); later(Math.hypot(l[0] - f.x, l[2] - f.z) / 110, () => burst(l[0], l[1], l[2], 0xff7ad9, 6, 10, 0.25)); }
    else if (f.k === 'forge') { sfxAt('anvil', f.x, f.z, 1); for (let i = 0; i < 3; i++) later(i * 0.35, () => burst(f.x, 3.4, f.z, 0xffb040, 6, 10, 0.18)); }
    else if (f.k === 'offer') { const c = f.c; later(0.05, () => { burst(0, 6, 0, c, 30, 34, 0.5); flash(0, 8, 0, c, 40, 0.5); }); sfx('levelup', 0.7, 1.3); }
    else if (f.k === 'bossDown') { burst(f.x, 4, f.z, 0xffd23c, 30, 36, 0.6); flash(f.x, 6, f.z, 0xffd23c, 50, 0.6); sfx('levelup'); ui.splash('Boss defeated!', 'loot is waiting'); }
    else if (f.k === 'boom') { burst(f.x, 1, f.z, 0xff8a2e, 16, 26, 0.6); burst(f.x, 1, f.z, 0x3a3232, 10, 20, 0.8); flash(f.x, 3, f.z, 0xffa040, 30, 0.3); sfxAt('impact', f.x, f.z, 1, 0.6, 400); const d = Math.hypot(P.pos.x - f.x, P.pos.z - f.z); if (d < 120) P.shake = Math.max(P.shake, 1 - d / 120); }
  });
  bus.on('floatText', floatText);
  bus.on('bioEnter', (b) => ui.splash(BIO_NAME[b], { snow: 'it is freezing here: wear warm clothes', jungle: 'dense, wild and full of jaguars', corrupt: 'something is very wrong here', fairy: 'a calm and magical place', cave: 'mine the ore, mind the crawlers' }[b]));
  bus.on('treeHit', (i, b) => { const t = b ? G.builds.get(b) : W.trees[i]; if (!t) return; sfxAt('chop', t.x, t.z, 0.9, 0.9 + Math.random() * 0.2); const dx = P.pos.x - t.x, dz = P.pos.z - t.z, d = Math.hypot(dx, dz) || 1; burst(t.x + dx / d * 1.4, 3.6, t.z + dz / d * 1.4, 0xc98a58, 6, 13, 0.35); });
  bus.on('entAttack', (e) => { if (e.t === 'wolf' || e.t === 'alpha') sfxAt('wolf', e.x, e.z, 0.8, e.t === 'alpha' ? 0.8 : 1); else if (e.t === 'bear') sfxAt('bear', e.x, e.z, 1); else sfxAt('swing', e.x, e.z, 0.6, 0.8); });
  bus.on('mySwing', (kind, dur) => { const me = G.players.get(G.myId); if (me && me.av) me.av.swing(kind, dur); });
  bus.on('hurtFx', () => { burst(P.pos.x, P.pos.y + 3.5, P.pos.z, 0xd9202e, 6, 12, 0.3); });
  bus.on('ate', () => burst(P.pos.x + Math.sin(P.yaw) * 1.2, P.pos.y + 4.4, P.pos.z + Math.cos(P.yaw) * 1.2, 0xe8c070, 5, 8, 0.2));
  bus.on('night', () => { ui.splash('Night falls', G.fire.fuel < 25 ? 'the fire is low...' : 'stay in the light'); music('music_night'); });
  bus.on('day', (d) => { if (d.first) return; const gain = d.to - d.from; ui.splash('Day ' + d.to, gain > 1 ? `+${gain} days` : (d.skipped ? 'the night was skipped' : 'you made it')); music('music_day'); sfx('levelup', 0.7); if (isHost()) saveGame(true); });
  bus.on('levelUp', (lv) => { ui.splash('Campfire level ' + lv, 'the fog pulls back'); sfx('levelup'); burst(0, 6, 0, 0xffc040, 26, 30, 0.6); P.shake = 0.7; });
  bus.on('benchUp', (t) => { toast(`Crafting Bench upgraded to tier ${t}`, 'gold'); sfx('levelup', 0.8); });
  bus.on('unlock', (k) => { if (k === 'map') toast('Map crafted. Open it with the scroll button.', 'gold'); if (k === 'compass') toast('Compass crafted.', 'gold'); });
  bus.on('built', (b) => { if (['old_bed', 'bed', 'good_bed', 'giant_bed'].includes(b.t)) toast(`Bed placed: every night now counts ${daysPerNight()} days`, 'gold'); if (b.t === 'sundial') toast('Sun Dial placed: the clock shows time left.', 'gold'); });
  bus.on('kidSaved', (id) => { const k = KIDS.find((q) => q.id === id); ui.splash(k.name + ' is safe!', `${kidsSaved()} of 4 kids rescued`); sfx('levelup'); });
  bus.on('gems', (n) => { if (n > 1) toast(`+${n} gems`, 'gold'); });
  bus.on('down', () => { music('music_night'); });
  bus.on('over', () => { ui.hideAll(); $('overTitle').textContent = 'Everyone is down'; $('overText').textContent = `The forest took the camp on Day ${G.day}.`; $('btnRetry').classList.toggle('hidden', !isHost()); ui.show('overPanel'); });
  bus.on('win', () => startEnding());
  bus.on('unover', () => { ui.hide('overPanel'); });
  bus.on('hostLost', () => { ui.hideAll(); $('overTitle').textContent = 'Connection lost'; $('overText').textContent = 'The host left or the connection dropped.'; $('btnRetry').classList.add('hidden'); ui.show('overPanel'); });
  bus.on('autosave', () => saveGame(false));
  bus.on('phaseSync', () => { nightK = G.night ? 1 : 0; music(G.night ? 'music_night' : 'music_day'); });
}

// ------------------------------------------------------------------ save / load (saved worlds, see worlds.js)
function myInv() { return { hotbar: Me.hotbar, bag: Me.bag, stack: Me.stack, coins: Me.coins, buys: Me.buys, sack: Me.sack, ammo: Me.ammo, mag: Me.mag, hp: Me.hp, hunger: Me.hunger, sel: Me.sel, battery: Me.battery, x: P.pos.x, z: P.pos.z, cls: Me.cls }; }
function saveGame(morning) {
  if (!G.started || !G.cfg || !G.cfg.id) return;
  if (G.over && !endless()) return;
  const snap = isHost() ? makeSnap() : G.lastSnap; if (!snap) return;
  const w = { id: G.cfg.id, cfg: { ...G.cfg, code: G.cfg.code || netInfo.code || undefined }, snap: JSON.parse(JSON.stringify(snap)), me: myInv(), guest: !isHost() };
  w.snap.cfg = w.cfg;
  saveWorld(w, morning && isHost());
}
function restoreInv(m) { if (!m || !m.hotbar) return false; Object.assign(Me, { hotbar: m.hotbar.filter((h) => ITEMS[h]), bag: (m.bag || []).filter((h) => ITEMS[h]), stack: m.stack || {}, coins: m.coins || 0, buys: m.buys || {}, sack: m.sack.filter((h) => ITEMS[h]), ammo: m.ammo || {}, mag: m.mag || {}, hp: Math.max(20, m.hp), hunger: Math.max(30, m.hunger), sel: m.sel || 0, battery: m.battery ?? 1 }); if (!Me.hotbar.length) inv.startKit();
  { const seen = {}, out = []; for (const h of Me.hotbar) { if (inv.stackable(h)) { if (seen[h]) { Me.stack[h] = (Me.stack[h] || 1) + 1; continue; } seen[h] = 1; if (!Me.stack[h]) Me.stack[h] = 1; } out.push(h); } Me.hotbar = out.slice(0, inv.HOT_MAX); Me.bag = [...out.slice(inv.HOT_MAX), ...Me.bag]; }
  bus.emit('inv'); return true; }

// ------------------------------------------------------------------ world + game flow
let worldKey = '';
function buildScene(cfg) {
  worldSeed = cfg.seed; worldKey = cfg.seed + '|' + (cfg.trees ?? 1) + '|' + (cfg.gen || 1) + '|' + (cfg.diff ?? 1); scene.clear(); fx.length = 0; addLights(); initWeather(scene);
  generate(cfg.seed, cfg); buildWorld(scene); initEnts(scene); initPlayers(scene); buildCamp();
}
function enterGame(role, cfg) {
  resetState(cfg.seed, role); G.cfg = cfg; applyCfg(cfg);
  if (worldKey !== cfg.seed + '|' + (cfg.trees ?? 1) + '|' + (cfg.gen || 1) + '|' + (cfg.diff ?? 1)) buildScene(cfg);
  clearPlayers();
  const me = addPlayer({ id: G.myId, name: Me.name, skin: Me.skin, cls: Me.cls, x: 6, z: 14 }, true);
  resetPlayer(6, 14); setFog(C.FOG_R[1], true);
  menuMode = false; G.started = true; ui.showMenu(false); ui.hideAll(); nightK = 0;
  music('music_day'); loop('fire', 0); loop('day_amb', 0); loop('night_amb', 0);
  try { localStorage.setItem('emberwood.last', cfg.id); } catch (e) { /* ignore */ }
  return me;
}
function hints() {
  const steps = [[4, 'Chop trees with your axe to get Logs.'], [14, 'Tap Logs to put them in your sack, then feed the campfire.'], [30, 'Feeding the fire levels it up and pushes the fog back.'], [50, 'Drop Logs and scrap into the Grinder, then craft at the bench.'], [80, 'At night stay inside the light ring. Out in the woods, sprint if it spots you.']];
  steps.forEach(([t, s]) => later(t, () => { if (G.started && G.day === 1 && !G.over) toast(s); }));
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { type: 'timeout' })), ms))]);
async function openRoom(code) {   // host this world's code; tells us if a friend already hosts it
  try { await withTimeout(hostGame(code), 9000); return 'host'; }
  catch (e) { closeNet(); return e && e.type === 'unavailable-id' ? 'taken' : 'offline'; }
}
const handlers = {
  async create(form) {
    const cfg = { ...defaultCfg(), ...form, id: newId() };
    cfg.seed = form.seedText ? [...form.seedText].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0 : (Math.random() * 1e9) | 0;
    delete cfg.seedText;
    let role = 'solo';
    if (cfg.online) { cfg.code = makeCode(); const r = await openRoom(cfg.code); if (r !== 'host') throw new Error('Could not reach the multiplayer server. Try again, or pick Solo.'); role = 'host'; }
    enterGame(role, cfg); populateNewWorld(); inv.startKit();
    apply({ e: 'phase', night: false, day: 1, nights: 0, t: 0, first: 1 });
    ui.splash('Day 1', cfg.online ? 'room code ' + cfg.code : (cfg.mode === 1 ? 'endless camp' : 'keep the fire alive'));
    if (role === 'host') { showRoom(); setTimeout(() => toast('Open the menu (top left) to copy your invite link.', 'gold'), 2500); }
    hints(); later(1, () => saveGame(true));
  },
  async play(id, opts = {}) {
    const w = opts.morning ? loadMorning(id) || loadWorld(id) : loadWorld(id); if (!w) throw new Error('World not found');
    const cfg = { ...defaultCfg(), ...w.cfg, id: w.id }; if (!cfg.seed) cfg.seed = w.snap.seed;
    Me.cls = (w.me && w.me.cls) || Me.cls;
    let role = 'solo';
    if (cfg.online && cfg.code) {
      const r = await openRoom(cfg.code);
      if (r === 'host') role = 'host';
      else if (r === 'taken') { try { await handlers.join(cfg.code); return; } catch (e) { /* the code is still reserved from a moment ago: play offline */ toast('Could not open the room right now, playing offline. Try again in a minute to invite friends.', 'bad'); } }
      else toast('No internet connection to the room server: playing offline.', 'bad');
    }
    enterGame(role, cfg); w.snap.cfg = cfg; loadSnap(w.snap); rehostEnts();
    if (!restoreInv(w.me)) inv.startKit();
    if (w.me && w.me.x != null && !opts.morning) resetPlayer(w.me.x, w.me.z);
    ui.splash('Day ' + G.day, role === 'host' ? 'room code ' + cfg.code : 'welcome back'); if (role === 'host') showRoom();
    if (w.guest && role !== 'client') toast('You are hosting your copy of this world. Your friend can join with the same code.', 'gold');
    later(1, () => saveGame(false));
  },
  async join(code) {
    resetState(0, 'client');
    await joinGame(code, (m) => {
      const cfg = { ...defaultCfg(), ...(m.snap.cfg || {}), seed: m.snap.seed || m.seed }; if (!cfg.id) cfg.id = 'w' + code + cfg.seed;
      enterGame('client', cfg); G.role = 'client'; G.lastSnap = m.snap;
      for (const p of m.players) addPlayer(p);
      loadSnap(m.snap);
      const mine = loadWorld(cfg.id); let saved = mine && mine.me;
      if (!saved) { try { saved = JSON.parse(localStorage.getItem('emberwood.inv.' + cfg.seed) || 'null'); } catch (e) { /* none */ } }
      if (!restoreInv(saved)) inv.startKit();
      ui.splash('Day ' + G.day, 'joined the camp'); showRoom();
      later(1, () => saveGame(false));
    });
  },
  cont() { const id = (() => { try { return localStorage.getItem('emberwood.last'); } catch (e) { return null; } })(); const l = listWorlds(); const w = l.find((x) => x.id === id) || l[0]; if (w) return handlers.play(w.id); },
  leave() { saveGame(false); closeNet(); location.href = location.pathname; },
  retry() { try { sessionStorage.setItem('emberwood.retry', G.cfg.id); } catch (e) { /* ignore */ } closeNet(); location.href = location.pathname; },
  exportCurrent() { saveGame(false); exportWorld(G.cfg.id, isTouch()); },
  setQuality: (q) => applyQuality(q),
  skinChanged() {},
};
bus.on('worldCopy', () => saveGame(false));
function showRoom() { const c = $('roomChip'); c.classList.remove('hidden'); c.textContent = netInfo.code; }
bus.on('playersChanged', () => { if (netInfo.code) $('roomChip').textContent = `${netInfo.code} · ${G.players.size}`; });

// ------------------------------------------------------------------ frame
function keys() {
  const pr = input.pressed;
  if (pr.has('Escape')) { if (ui.anyPanel()) ui.hideAll(); else ui.openPause(); }
  if (pr.has('KeyM')) ui.toggleMap();
  if (pr.has('KeyI') || pr.has('Tab')) { ui.toggleInv(); return; }
  if (input.locked) return;
  for (let i = 1; i <= 9; i++) if (pr.has('Digit' + i)) inv.selectSlot(i - 1);
  if (pr.has('Digit0')) inv.selectSlot(9);
  if (pr.has('KeyQ')) inv.dropSel();
  if (Me.placing) { if (pr.has('KeyE') || pr.has('Enter')) inv.confirmPlace(); if (pr.has('KeyR')) inv.rotatePlace(); return; }
  if (pr.has('KeyE')) inv.doAct(0);
  if (pr.has('KeyR')) { const b = inv.getBest(); if (b && b.acts[1]) inv.doAct(1); else inv.reload(); }
  if (pr.has('KeyF')) { const i = Me.hotbar.findIndex((h) => ITEMS[h].kind === 'light'); if (i >= 0) { if (Me.sel !== i) inv.selectSlot(i); inv.usePrimary(true); } }
  if (pr.has('KeyB')) { if (dist(P.pos.x, P.pos.z, -15, -13) < 16) bus.emit('openCraft'); }
}
function sim(dt) {
    keys();
    updatePlayer(dt, { down: Me.down });
    const me = G.players.get(G.myId);
    if (me) {
      const hd = inv.heldDef();
      Object.assign(me, { x: P.pos.x, y: P.pos.y, z: P.pos.z, ry: P.yaw, spd: P.speed, onGround: P.onGround, vy: P.vel.y, down: Me.down, lightOn: Me.lightOn, hp: Me.hp, lightDist: hd && hd.dist, lightAng: hd && hd.angle, vx: P.vel.x, vz: P.vel.z });
      me.tx = me.x; me.ty = me.y; me.tz = me.z; me.try_ = me.ry;
      setHeld(me, inv.held());
    }
    inv.updateTargets(dt);
    // primary action: tap / click / held button
    let press = !!input.touchUsePressed; input.touchUsePressed = false;
    for (const t of input.taps) if (!t.used) { if (Me.placing) inv.confirmPlace(); else press = true; }
    if (!input.locked) { if (press) inv.usePrimary(true); else if (input.primaryHeld || input.touchUse) inv.usePrimary(false); }
    inv.updateInv(dt);
    if (isHost()) hostTick(dt); else G.t += dt;
    netTick(dt, P);

  tickTimers(dt);
}
let fpsAcc = 0, fpsN = 0, lowT = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta()); time += dt;
  pollInput(dt);
  if (input.sens) { input.camDX *= input.sens; input.camDY *= input.sens; }
  if (G.started && !menuMode) {
    const steps = window.__fast || 1;
    for (let si = 0; si < steps; si++) sim(dt);
    updateCamera(dt); updateEnding(dt);
    const me = G.players.get(G.myId);
    if (me && me.av) me.av.setVisible(P.camDist > 1.3);
    setListener(P.pos.x, P.pos.z);
    const dFire = Math.hypot(P.pos.x, P.pos.z);
    loop('fire', G.fire.fuel > 0 ? clamp(1 - dFire / 70, 0, 1) * 0.55 : 0); loop('day_amb', (1 - nightK) * 0.35); loop('night_amb', nightK * 0.4);
  } else {
    // menu: slow orbit around the fire
    const a = time * 0.06, r = 46; camera.position.set(Math.cos(a) * r, 17, Math.sin(a) * r); camera.lookAt(0, 6, 0);
  }
  const camInfo = { x: camera.position.x, z: camera.position.z, q: camera.quaternion };
  leafFade.uA.value.set(camera.position.x, camera.position.z);
  if (G.started && !menuMode) { leafFade.uB.value.set(P.pos.x, P.pos.z); leafFade.uY.value = P.pos.y; } else { leafFade.uB.value.set(camera.position.x, camera.position.z); leafFade.uY.value = 0; }
  updatePlayers(dt, nightK > 0.5);
  updateEntVisuals(dt, camInfo);
  updateLogicVisuals(dt, time, camInfo);
  updateLobby(dt); updateWorld(dt, camInfo, viewDist); updateBiomeVisuals(dt, time, camInfo); if (bioVis.sawmill) { sawT -= dt; bioVis.sawmill.userData.update(dt, sawT > 0); }
  updateEnv(dt);
  if (G.started && !menuMode) { ui.updateHUD(dt); ui.tickPanels(dt); }
  renderer.render(scene, camera);
  endFrame();
  // adaptive quality: step down if the device cannot hold ~35 fps
  fpsAcc += dt; fpsN++; if (fpsAcc > 2) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (fps < 33 && time > 8) { lowT++; if (lowT >= 3 && quality !== 'low' && !window.__noAuto) { applyQuality(quality === 'high' ? 'med' : 'low'); lowT = 0; } } else lowT = 0; window.__fps = fps; }
}

// ------------------------------------------------------------------ boot
async function boot() {
  if (new URLSearchParams(location.search).get('mock')) { const m = await import('./mocknet.js'); m.installMockPeer(); }
  const prof = loadProfile();
  document.body.classList.toggle('touch', isTouch());
  if (prof.volSfx != null) vol.sfx = prof.volSfx; if (prof.volMusic != null) vol.music = prof.volMusic; if (prof.sens) input.sens = prof.sens;
  $('volSfx').value = vol.sfx * 100; $('volMusic').value = vol.music * 100; $('camSens').value = (input.sens || 1) * 100;
  quality = prof.quality || (isTouch() ? 'med' : 'high');
  ui.setLoad(0.05, 'Sharpening the axe...');
  makeTextures(); setupRenderer(); patchFireLight(vcMat); patchFireLight(vcMatFlat); patchFireLight(leafMat); initAudio(); setVol();
  const models = [['wolf', 'wolf'], ['bear', 'bear-base'], ['stalker', 'beak-priest-base'], ['chest', 'chest'], ['carrot', 'carrot'], ['apple', 'apple'], ['pumpkin', 'pumpkin'], ['cake', 'cake'], ...'abcefjkmnopqr'.split('').map((s) => ['blocky_' + s, 'blocky_' + s])];
  let done = 0;
  await Promise.all([...models.map(([n, f]) => loadGLB(n, `assets/models/${f}.glb`).then(() => { done++; ui.setLoad(0.05 + 0.75 * done / models.length, 'Gathering firewood...'); })), document.fonts ? Promise.all([document.fonts.load("20px 'Gochi Hand'"), document.fonts.load("20px 'Patrick Hand'"), document.fonts.load('800 20px Nunito')]).catch(() => {}) : null]);
  ui.setLoad(0.85, 'Lighting the fire...');
  await new Promise((r) => setTimeout(r, 30));
  ui.renderIcons(renderer);
  initLogic(scene); inv.initInv(scene); initWeather(scene); initExtra(scene); initBadges(); initInput($('touch')); wireFx();
  ui.initUI(handlers); ui.initMenu(handlers);
  resetState((Math.random() * 1e9) | 0, 'solo');
  migrateOld();
  buildScene({ seed: G.seed, trees: 1, gen: 2 });
  ui.refreshWorlds();
  ui.setLoad(1, 'Ready'); ui.showMenu(true); music('music_menu');
  frame();
  setTimeout(() => ui.hideLoading(), 150);
  $('verLabel').textContent = 'v' + VERSION;
  // If a newer build has been published, reload onto it (the query string forces a fresh page).
  const checkUpdate = async () => {
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const v = (await r.json()).v; if (!v || v === VERSION) return;
      if (menuMode) { const q = new URLSearchParams(location.search); q.set('u', v); location.replace(location.pathname + '?' + q.toString()); }
      else if (!window.__told) { window.__told = true; toast('A new version is out. Leave the game and reopen it to update.', 'gold'); }
    } catch (e) { /* offline */ }
  };
  if (!new URLSearchParams(location.search).get('mock')) { checkUpdate(); setInterval(checkUpdate, 180000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); }); }
  let retry = null; try { retry = sessionStorage.getItem('emberwood.retry'); sessionStorage.removeItem('emberwood.retry'); } catch (e) { /* ignore */ }
  if (retry && loadWorld(retry)) handlers.play(retry, { morning: true }).catch((e) => toast(e.message, 'bad'));
  addEventListener('beforeunload', () => saveGame(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(false); });
  window.__game = { spawnEnt, wxDebug, setNightK: (v) => { nightK = v; snapWeather(); }, G, Me, P, W, worlds: { listWorlds, loadWorld }, handlers, act, emit, apply, inv, ui, bus, setTree, input, setFog, C, info: () => ({ ...renderer.info.render, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, q: quality }), advance(sec) { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) sim(0.05); } };
  window.DONE = true;
}
boot().catch((e) => { console.error(e); $('loadText').textContent = 'Something went wrong while loading: ' + e.message; });
