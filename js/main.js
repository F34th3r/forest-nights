// Boot, main loop, environment, effects and game flow.
import { THREE, makeTextures, loadGLB, tex, Builder, leafFade } from './gfx.js';
import { C, ITEMS, KIDS, SKINS, GAME_TITLE, VERSION } from './config.js';
import { G, Me, bus, toast, resetState, loadProfile, saveProfile, isHost, daysPerNight, kidsSaved, bedCount, later, tickTimers } from './state.js';
import { input, initInput, pollInput, endFrame } from './input.js';
import { P, initPlayer, resetPlayer, updatePlayer, updateCamera } from './player.js';
import { W, generate, buildWorld, updateWorld, setFogColor, setFog, setTree } from './world.js';
import { initEnts, updateEntVisuals, ST } from './ents.js';
import { initLogic, buildCamp, populateNewWorld, hostTick, updateLogicVisuals, makeSnap, loadSnap, rehostEnts, fx, apply, emit, act } from './logic.js';
import { initPlayers, addPlayer, clearPlayers, updatePlayers, setHeld } from './players.js';
import * as inv from './inv.js';
import * as ui from './ui.js';
import { hostGame, joinGame, netTick, makeCode, netInfo, closeNet } from './net.js';
import { initAudio, sfx, sfxAt, music, loop, setListener, vol, setVol } from './audio.js';
import { itemModel } from './items3d.js';
import { $, clamp, lerp, damp, isTouch, dist } from './util.js';

const canvas = $('c');
let renderer, scene, camera, hemi, sun, clock = new THREE.Clock(), time = 0, quality = 'med', viewDist = 330, nightK = 0, menuMode = true, worldSeed = 0;
const SAVE = 'emberwood.save.v2', MORNING = 'emberwood.morning.v2';
const DAY = { bg: new THREE.Color(0xc5cad1), hemiSky: new THREE.Color(0xffffff), hemiGnd: new THREE.Color(0xa9c7a2), sun: new THREE.Color(0xfff3de) };
const DUSK = { bg: new THREE.Color(0xd49a78) };
const NIGHT = { bg: new THREE.Color(0x0e0c22), hemiSky: new THREE.Color(0x6570c8), hemiGnd: new THREE.Color(0x1c2c40), sun: new THREE.Color(0x8fa3ff) };
const tmpC = new THREE.Color();

// ------------------------------------------------------------------ renderer / env
function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch() || devicePixelRatio < 2.5, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = DAY.bg.clone(); scene.fog = new THREE.Fog(DAY.bg.clone(), 140, 480);
  camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 1600); initPlayer(camera);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();
}
function addLights() {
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
  scene.fog.near = lerp(70, 22, k); scene.fog.far = Math.min(viewDist + 60, lerp(400, 205, k));
  hemi.color.copy(DAY.hemiSky).lerp(NIGHT.hemiSky, k); hemi.groundColor.copy(DAY.hemiGnd).lerp(NIGHT.hemiGnd, k); hemi.intensity = lerp(2.5, 0.62, k) * (1 - dusk * 0.18);
  sun.color.copy(DAY.sun).lerp(tmpC.set(0xffb070), dusk * 0.8).lerp(NIGHT.sun, k); sun.intensity = lerp(1.5, 0.3, k);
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
  });
  bus.on('floatText', floatText);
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
  bus.on('win', () => { ui.splash('Day 99!', 'you survived the forest'); sfx('levelup'); toast('You can keep playing. How long can you last?', 'gold'); });
  bus.on('unover', () => { ui.hide('overPanel'); });
  bus.on('hostLost', () => { ui.hideAll(); $('overTitle').textContent = 'Connection lost'; $('overText').textContent = 'The host left or the connection dropped.'; $('btnRetry').classList.add('hidden'); ui.show('overPanel'); });
  bus.on('autosave', () => saveGame(false));
  bus.on('phaseSync', () => { nightK = G.night ? 1 : 0; music(G.night ? 'music_night' : 'music_day'); });
}

// ------------------------------------------------------------------ save / load
function myInv() { return { hotbar: Me.hotbar, sack: Me.sack, ammo: Me.ammo, mag: Me.mag, hp: Me.hp, hunger: Me.hunger, sel: Me.sel, battery: Me.battery, x: P.pos.x, z: P.pos.z }; }
function saveGame(morning) {
  if (!G.started || G.over) return;
  try {
    if (isHost()) { const s = JSON.stringify({ v: 1, snap: makeSnap(), me: myInv(), code: netInfo.code, cls: Me.cls }); localStorage.setItem(SAVE, s); if (morning) localStorage.setItem(MORNING, s); }
    else localStorage.setItem('emberwood.inv.' + G.seed, JSON.stringify(myInv()));
  } catch (e) { /* storage full or blocked */ }
}
function readSave(key = SAVE) { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
function restoreInv(m) { if (!m) return false; Object.assign(Me, { hotbar: m.hotbar.filter((h) => ITEMS[h]), sack: m.sack.filter((h) => ITEMS[h]), ammo: m.ammo || {}, mag: m.mag || {}, hp: Math.max(20, m.hp), hunger: Math.max(30, m.hunger), sel: m.sel || 0, battery: m.battery ?? 1 }); if (!Me.hotbar.length) inv.startKit(); bus.emit('inv'); return true; }

// ------------------------------------------------------------------ world + game flow
function buildScene(seed) {
  worldSeed = seed; scene.clear(); fx.length = 0; addLights();
  generate(seed); buildWorld(scene); initEnts(scene); initPlayers(scene); buildCamp();
}
function enterGame(role, seed) {
  resetState(seed, role);
  if (worldSeed !== seed) buildScene(seed); else { /* the menu world is already this seed */ }
  clearPlayers();
  const me = addPlayer({ id: G.myId, name: Me.name, skin: Me.skin, cls: Me.cls, x: 6, z: 14 }, true);
  resetPlayer(6, 14); setFog(C.FOG_R[1], true);
  menuMode = false; G.started = true; ui.showMenu(false); nightK = 0;
  music('music_day'); loop('fire', 0); loop('day_amb', 0); loop('night_amb', 0);
  return me;
}
function hints() {
  const steps = [[4, 'Chop trees with your axe to get Logs.'], [14, 'Tap Logs to put them in your sack, then feed the campfire.'], [30, 'Feeding the fire levels it up and pushes the fog back.'], [50, 'Drop Logs and scrap into the Grinder, then craft at the bench.'], [80, 'When night falls, stay close to the fire.']];
  steps.forEach(([t, s]) => later(t, () => { if (G.started && G.day === 1 && !G.over) toast(s); }));
}
const handlers = {
  solo() { enterGame('solo', worldSeed); populateNewWorld(); inv.startKit(); apply({ e: 'phase', night: false, day: 1, nights: 0, t: 0, first: 1 }); ui.splash('Day 1', 'keep the fire alive'); hints(); later(1, () => saveGame(true)); },
  async host() { const code = makeCode(); await hostGame(code); enterGame('host', worldSeed); populateNewWorld(); inv.startKit(); apply({ e: 'phase', night: false, day: 1, nights: 0, t: 0, first: 1 }); ui.splash('Day 1', 'room code ' + code); showRoom(); hints(); later(1, () => saveGame(true)); setTimeout(() => toast('Open the menu (top left) to copy your invite link.', 'gold'), 2500); },
  async join(code) {
    resetState(0, 'client');
    await joinGame(code, (m) => {
      const me = enterGame('client', m.seed); G.role = 'client';
      for (const p of m.players) addPlayer(p);
      loadSnap(m.snap);
      let saved = null; try { saved = JSON.parse(localStorage.getItem('emberwood.inv.' + m.seed) || 'null'); } catch (e) { /* none */ }
      if (!restoreInv(saved)) inv.startKit();
      ui.splash('Day ' + G.day, 'joined the camp'); showRoom();
    });
  },
  async cont(auto) {
    const s = readSave(auto ? MORNING : SAVE); if (!s) return;
    Me.cls = s.cls || Me.cls;
    let code = '';
    const want = s.code || makeCode();
    try { await Promise.race([hostGame(want), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]); code = want; } catch (e) { code = ''; closeNet(); }
    enterGame(code ? 'host' : 'solo', s.snap.seed); loadSnap(s.snap); rehostEnts(); restoreInv(s.me);
    if (s.me && s.me.x != null && !auto) resetPlayer(s.me.x, s.me.z);
    ui.splash('Day ' + G.day, code ? 'room code ' + code : 'welcome back'); if (code) showRoom();
  },
  leave() { saveGame(false); closeNet(); location.href = location.pathname; },
  retry() { try { sessionStorage.setItem('emberwood.retry', '1'); } catch (e) { /* ignore */ } closeNet(); location.href = location.pathname; },
  setQuality: (q) => applyQuality(q),
  skinChanged() {},
};
function showRoom() { const c = $('roomChip'); c.classList.remove('hidden'); c.textContent = netInfo.code; }
bus.on('playersChanged', () => { if (netInfo.code) $('roomChip').textContent = `${netInfo.code} · ${G.players.size}`; });

// ------------------------------------------------------------------ frame
function keys() {
  const pr = input.pressed;
  if (pr.has('Escape')) { if (ui.anyPanel()) ui.hideAll(); else ui.openPause(); }
  if (pr.has('KeyM')) ui.toggleMap();
  if (input.locked) return;
  for (let i = 1; i <= 9; i++) if (pr.has('Digit' + i)) inv.selectSlot(i - 1);
  if (pr.has('Digit0')) inv.selectSlot(9);
  if (pr.has('KeyQ')) inv.dropSel();
  if (Me.placing) { if (pr.has('KeyE') || pr.has('Enter')) inv.confirmPlace(); if (pr.has('KeyR')) inv.rotatePlace(); return; }
  if (pr.has('KeyE')) inv.doAct(0);
  if (pr.has('KeyR')) { const b = inv.getBest(); if (b && b.acts[1]) inv.doAct(1); else inv.reload(); }
  if (pr.has('KeyF')) { const i = Me.hotbar.findIndex((h) => ITEMS[h].kind === 'light'); if (i >= 0) { if (Me.sel !== i) inv.selectSlot(i); inv.usePrimary(true); } }
  if (pr.has('KeyB') || pr.has('Tab')) { if (dist(P.pos.x, P.pos.z, -15, -13) < 16) bus.emit('openCraft'); }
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
    updateCamera(dt);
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
  updateWorld(dt, camInfo, viewDist);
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
  makeTextures(); setupRenderer(); initAudio(); setVol();
  const models = [['wolf', 'wolf'], ['bear', 'bear-base'], ['stalker', 'beak-priest-base'], ['chest', 'chest'], ['carrot', 'carrot'], ['apple', 'apple'], ['pumpkin', 'pumpkin'], ['cake', 'cake'], ...'abcefjkmnopqr'.split('').map((s) => ['blocky_' + s, 'blocky_' + s])];
  let done = 0;
  await Promise.all([...models.map(([n, f]) => loadGLB(n, `assets/models/${f}.glb`).then(() => { done++; ui.setLoad(0.05 + 0.75 * done / models.length, 'Gathering firewood...'); })), document.fonts ? Promise.all([document.fonts.load("20px 'Gochi Hand'"), document.fonts.load("20px 'Patrick Hand'"), document.fonts.load('800 20px Nunito')]).catch(() => {}) : null]);
  ui.setLoad(0.85, 'Lighting the fire...');
  await new Promise((r) => setTimeout(r, 30));
  ui.renderIcons(renderer);
  initLogic(scene); inv.initInv(scene); initInput($('touch')); wireFx();
  ui.initUI(handlers); ui.initMenu(handlers);
  resetState((Math.random() * 1e9) | 0, 'solo');
  buildScene(G.seed);
  const s = readSave(); ui.setContinue(s ? s.snap.day : 0);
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
  let retry = false; try { retry = sessionStorage.getItem('emberwood.retry') === '1'; sessionStorage.removeItem('emberwood.retry'); } catch (e) { /* ignore */ }
  if (retry && readSave(MORNING)) handlers.cont(true);
  addEventListener('beforeunload', () => saveGame(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(false); });
  window.__game = { G, Me, P, W, handlers, act, emit, apply, inv, ui, bus, setTree, input, setFog, C, info: () => ({ ...renderer.info.render, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, q: quality }), advance(sec) { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) sim(0.05); } };
  window.DONE = true;
}
boot().catch((e) => { console.error(e); $('loadText').textContent = 'Something went wrong while loading: ' + e.message; });
