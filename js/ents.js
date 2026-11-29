// Creatures and NPCs: visuals for everyone, AI on the host.
import { THREE, Builder, cloneGLB, clipOf, tintModel, tex } from './gfx.js';
import { Avatar } from './avatar.js';
import { heldModel } from './items3d.js';
import { C, ENEMIES, KIDS, ANIMK, CLASSES } from './config.js';
import { G, bus, isHost, later, diff } from './state.js';
import { W, inPond } from './world.js';
import * as phys from './phys.js';
import { bioPopulation } from './bioplay.js';
import { bossVis, animBoss, bossAI, bossPopulation, BOSS_H } from './bosses.js';
import { clamp, damp, angDiff, dist, TAU, lerp } from './util.js';

export const ST = { IDLE: 0, WALK: 1, RUN: 2, ATTACK: 3, STUN: 4, DEAD: 5, FLEE: 6 };
let scene;
export function initEnts(sc) { scene = sc; }

// ------------------------------------------------------------------ visuals
function glbVis(name, scale, clips, tint, yOff = 0) {
  const root = new THREE.Group(), m = cloneGLB(name, true);
  if (!m) { root.add(new Builder().box(2, 2, 4, 0, 1, 0, 0x888888).mesh()); return { root }; }
  m.scale.setScalar(scale); m.position.y = yOff; root.add(m);
  if (tint) tintModel(m, tint);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(m), acts = {};
  for (const k in clips) { const c = clipOf(name, clips[k]); if (c) { acts[k] = mixer.clipAction(c); if (k === 'die' || k === 'attack') { acts[k].setLoop(THREE.LoopOnce); acts[k].clampWhenFinished = true; } } }
  return { root, model: m, mixer, acts, cur: null };
}
function play(v, k, fade = 0.18, ts = 1) {
  if (!v.acts) return; const a = v.acts[k] || v.acts.idle; if (!a) return;
  a.timeScale = ts;
  if (v.cur === a) return;
  a.reset().fadeIn(fade).play(); if (v.cur) v.cur.fadeOut(fade); v.cur = a;
}
const CANIDS = { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack', die: 'Death' };
function bunnyVis() {
  const root = new THREE.Group();
  const body = new Builder().rbox(1.5, 1.4, 2.2, 0, 1.0, 0, 0xf2efe8, 0, 0, 0, 0.5).rbox(1.2, 1.2, 1.2, 0, 1.75, 1.0, 0xf7f4ee, 0, 0, 0, 0.45)
    .rbox(0.32, 1.5, 0.22, -0.32, 2.9, 0.85, 0xf2efe8, -0.15, 0, 0.08, 0.12).rbox(0.32, 1.5, 0.22, 0.32, 2.9, 0.85, 0xf2efe8, -0.15, 0, -0.08, 0.12)
    .box(0.16, 1.0, 0.06, -0.32, 2.9, 0.96, 0xf4b6c0, -0.15, 0, 0.08).box(0.16, 1.0, 0.06, 0.32, 2.9, 0.96, 0xf4b6c0, -0.15, 0, -0.08)
    .sph(0.36, 0, 1.15, -1.15, 0xffffff).box(0.16, 0.2, 0.08, -0.3, 1.9, 1.6, 0x1c1c1e).box(0.16, 0.2, 0.08, 0.3, 1.9, 1.6, 0x1c1c1e).box(0.2, 0.14, 0.1, 0, 1.65, 1.62, 0xf08a9a)
    .rbox(0.5, 0.4, 0.8, -0.5, 0.2, 0.5, 0xe9e5dc).rbox(0.5, 0.4, 0.8, 0.5, 0.2, 0.5, 0xe9e5dc).rbox(0.55, 0.45, 1.0, -0.55, 0.22, -0.6, 0xe9e5dc).rbox(0.55, 0.45, 1.0, 0.55, 0.22, -0.6, 0xe9e5dc).mesh();
  root.add(body);
  return { root, hop: body, t: Math.random() * 5 };
}
function foxVis() {
  const root = new THREE.Group(), W_ = 0xf4f1ea, D = 0xdcd6cc;
  const body = new Builder().rbox(1.4, 1.3, 2.6, 0, 1.3, 0, W_, 0, 0, 0, 0.5).rbox(1.1, 1.0, 1.2, 0, 1.9, 1.5, W_, 0, 0, 0, 0.4).rbox(0.6, 0.5, 0.8, 0, 1.7, 2.3, D, 0, 0, 0, 0.2).box(0.2, 0.2, 0.1, 0, 1.8, 2.72, 0x1c1c1e)
    .cone(0.3, 0.7, -0.35, 2.7, 1.4, W_, 0, 0, 0, 4).cone(0.3, 0.7, 0.35, 2.7, 1.4, W_, 0, 0, 0, 4).box(0.14, 0.18, 0.08, -0.3, 2.05, 2.05, 0x1c1c1e).box(0.14, 0.18, 0.08, 0.3, 2.05, 2.05, 0x1c1c1e)
    .rbox(0.7, 0.7, 2.0, 0, 1.6, -2.0, W_, 0.5, 0, 0, 0.3).rbox(0.5, 0.5, 0.6, 0, 2.3, -2.9, 0xffffff, 0.7, 0, 0, 0.2)
    .box(0.32, 1.0, 0.32, -0.45, 0.5, 0.9, D).box(0.32, 1.0, 0.32, 0.45, 0.5, 0.9, D).box(0.32, 1.0, 0.32, -0.45, 0.5, -0.9, D).box(0.32, 1.0, 0.32, 0.45, 0.5, -0.9, D).mesh();
  root.add(body); return { root, hop: body, t: Math.random() * 5 };
}
function spiderVis(s) {
  const root = new THREE.Group(), body = new Builder().sph(1.4, 0, 1.6, -1.2, 0x2b2430, 1, 0.8, 1.2).sph(0.9, 0, 1.4, 0.6, 0x3a3240, 1, 0.8, 1).box(0.25, 0.25, 0.1, -0.35, 1.6, 1.45, 0x7affc4).box(0.25, 0.25, 0.1, 0.35, 1.6, 1.45, 0x7affc4).box(0.18, 0.18, 0.1, -0.15, 1.9, 1.35, 0x7affc4).box(0.18, 0.18, 0.1, 0.15, 1.9, 1.35, 0x7affc4).mesh();
  root.add(body); const legs = [];
  for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, k = i % 4, g = new THREE.Group(); g.position.set(side * 0.7, 1.5, 0.6 - k * 0.6); const l = new Builder().box(2.2, 0.18, 0.18, side * 1.1, 0.35, 0, 0x2b2430, 0, 0, side * 0.35).box(0.16, 1.8, 0.16, side * 2.15, -0.45, 0, 0x231e28, 0, 0, side * -0.2).mesh(); g.add(l); g.rotation.y = side * (k - 1.5) * 0.35; root.add(g); legs.push(g); }
  root.scale.setScalar(s); return { root, legs, t: 0, body };
}
function humanVis(e) {
  const def = ENEMIES[e.t];
  let av;
  if (e.t === 'kid') { const k = KIDS.find((q) => q.id === e.kid); av = new Avatar(k.skin, { scale: 0.62 }); const hat = new Builder().rbox(1.5, 0.7, 1.5, 0, 0, 0, k.color, 0, 0, 0, 0.3).cone(0.3, 0.6, 0.5, 0.5, 0, k.color, 0, 0, 0, 4).cone(0.3, 0.6, -0.5, 0.5, 0, k.color, 0, 0, 0, 4).mesh(); hat.position.set(0, 1.42, 0); hat.scale.setScalar(1 / 1.2); av.head.add(hat); }
  else if (e.t === 'trader') { av = new Avatar('m'); }
  else {
    const big = e.t === 'juggernaut';
    av = new Avatar('r', { scale: big ? 1.35 : 1, tint: big ? 0x8a2a2a : 0xd0484a });
    // hood + mask
    const hood = new Builder().cone(0.86, 1.3, 0, 0.75, -0.05, big ? 0x4a0f14 : 0x7a141c, 0, Math.PI / 4, 0, 4).box(1.36, 0.5, 1.36, 0, 0.12, 0, big ? 0x4a0f14 : 0x7a141c).box(0.9, 0.5, 0.06, 0, -0.3, 0.63, 0xe8e2d8).box(0.2, 0.14, 0.08, -0.22, -0.24, 0.66, 0x1c1c1e).box(0.2, 0.14, 0.08, 0.22, -0.24, 0.66, 0x1c1c1e).mesh();
    hood.position.y = 1.05; av.head.add(hood);
    av.setHeld(heldModel(e.t === 'crossbow_cultist' ? 'crossbow' : big ? 'morningstar' : 'old_axe'), 'w', e.t === 'crossbow_cultist' ? 'gun' : 'tool');
  }
  return { root: av.root, av };
}
function makeVis(e) {
  const bv = bossVis(e); if (bv) return bv;
  switch (e.t) {
    case 'wolf': return glbVis('wolf', 1.55, CANIDS);
    case 'alpha': return glbVis('wolf', 2.0, CANIDS, (m) => { m.color.multiplyScalar(0.42); });
    case 'bear': return glbVis('bear', 4.3, { idle: 'Idle', walk: 'Walk', run: 'Run' });
    case 'stalker': {
      const v = glbVis('stalker', 5.6, { idle: 'Idle', walk: 'Walk', run: 'Run' }, (m) => { m.color.multiplyScalar(0.38); m.color.lerp(new THREE.Color(0x1a1420), 0.35); });
      if (v.model) v.model.scale.set(5.0, 6.6, 5.0);                       // taller, thinner silhouette
      const em = new THREE.SpriteMaterial({ map: tex.glow, color: 0xff2a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const eyes = new THREE.Group(); for (const x of [-0.42, 0.42]) { const e = new THREE.Sprite(em); e.scale.set(1.3, 1.3, 1); e.position.set(x, 0, 0); eyes.add(e); }
      eyes.position.set(0, 11.2, 1.25); v.root.add(eyes); v.eye = { material: em };
      const mist = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0x0b0a10, transparent: true, opacity: 0.5, depthWrite: false, fog: true })); m.scale.set(6, 3, 1); m.position.set(Math.cos(i) * 1.8, 0.8, Math.sin(i) * 1.8); mist.add(m); } v.root.add(mist); v.mist = mist;
      return v;
    }
    case 'bunny': return bunnyVis();
    case 'arctic_fox': return foxVis();
    case 'crawler': return spiderVis(1);
    case 'polar_bear': return glbVis('bear', 4.7, { idle: 'Idle', walk: 'Walk', run: 'Run' }, (m) => { m.map = null; m.color.set(0xf1efe6); });
    case 'jaguar': { const v = glbVis('wolf', 1.7, CANIDS, (m) => { m.color.multiplyScalar(1).lerp(new THREE.Color(0xe0a040), 0.7); }); return v; }
    case 'corrupt_wolf': { const v = glbVis('wolf', 1.9, CANIDS, (m) => { m.color.multiplyScalar(0.35).lerp(new THREE.Color(0x3a1a55), 0.5); m.emissive = new THREE.Color(0x2a0a40); }); const em = new THREE.SpriteMaterial({ map: tex.glow, color: 0xc04aff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); for (const x of [-0.35, 0.35]) { const s = new THREE.Sprite(em); s.scale.set(0.9, 0.9, 1); s.position.set(x, 3.3, 2.6); v.root.add(s); } return v; }
    default: return humanVis(e);
  }
}
const hpGeo = new THREE.PlaneGeometry(1, 1);
function hpBar(e) {
  const g = new THREE.Group(), bg = new THREE.Mesh(hpGeo, new THREE.MeshBasicMaterial({ color: 0x1a1a1a, depthTest: false, fog: false })), fg = new THREE.Mesh(hpGeo, new THREE.MeshBasicMaterial({ color: 0xf5253c, depthTest: false, fog: false }));
  bg.scale.set(4.2, 0.55, 1); fg.scale.set(4, 0.38, 1); fg.position.z = 0.01; g.add(bg, fg); g.renderOrder = 15; bg.renderOrder = 15; fg.renderOrder = 16;
  g.visible = false; g.userData.fg = fg; return g;
}
const HEIGHT = { ...BOSS_H, wolf: 5, alpha: 6.3, bear: 6.6, stalker: 11, bunny: 3.6, juggernaut: 8, arctic_fox: 3.4, polar_bear: 7.2, jaguar: 5.2, corrupt_wolf: 6, crawler: 3.6 };

export function spawnVis(e) {
  e.vis = makeVis(e); e.vis.root.position.set(e.x, 0, e.z); e.vis.root.rotation.y = e.ry || 0;
  e.bar = hpBar(e); e.bar.position.y = HEIGHT[e.t] || 6.3; e.vis.root.add(e.bar);
  e.sx = e.x; e.sz = e.z; e.sry = e.ry || 0; e.animT = 0; e.flash = 0; e.deadT = 0;
  scene.add(e.vis.root);
}
export function removeVis(e) { if (e.vis) { scene.remove(e.vis.root); e.vis = null; } }

export function updateEntVisuals(dt, cam) {
  for (const e of G.ents.values()) {
    const v = e.vis; if (!v) continue;
    // smooth towards the simulated / networked position
    const k = isHost() ? 1 : Math.min(1, dt * 12);
    e.sx += (e.x - e.sx) * k; e.sz += (e.z - e.sz) * k; e.sry += angDiff(e.sry, e.ry) * Math.min(1, dt * 12);
    e.sy = (e.sy ?? e.y ?? 0) + ((e.y || 0) - (e.sy ?? 0)) * k;
    v.root.position.set(e.sx, e.sy, e.sz); v.root.rotation.y = e.sry;
    const d = Math.hypot(e.sx - cam.x, e.sz - cam.z);
    v.root.visible = d < 330 && Math.hypot(e.sx, e.sz) < W.fogShown + 4;
    if (!v.root.visible) continue;
    const st = e.st;
    if (st === ST.DEAD && e.y > 0) e.y = Math.max(0, e.y - dt * 25);
    if (animBoss(e, v, dt, ST)) { /* procedural boss animation */ }
    else if (v.mixer) {
      if (st === ST.DEAD) play(v, v.acts.die ? 'die' : 'idle', 0.1);
      else if (st === ST.ATTACK) play(v, v.acts.attack ? 'attack' : 'run', 0.08, 1.6);
      else if (st === ST.RUN || st === ST.FLEE) play(v, 'run', 0.15, e.t === 'bear' ? 1.25 : e.t === 'stalker' ? 1.5 : 1.1);
      else if (st === ST.WALK) play(v, 'walk', 0.2, 1.1);
      else play(v, 'idle', 0.25);
      if (d < 220) v.mixer.update(dt);
      // procedural extras: bear / stalker lunge, stun shake
      if (v.model) {
        const lunge = st === ST.ATTACK && !v.acts.attack ? Math.sin(Math.min(1, e.animT * 2.4) * Math.PI) : 0;
        v.model.rotation.x = e.t === 'bear' ? -lunge * 0.5 : lunge * 0.45; v.model.position.z = lunge * 2.2;
        v.model.rotation.z = st === ST.STUN ? Math.sin(e.animT * 40) * 0.08 : 0;
        if (st === ST.DEAD && !v.acts.die) { v.model.rotation.z = Math.min(1.5, e.deadT * 4); }
      }
      if (v.eye) v.eye.material.opacity = st === ST.STUN ? 0.15 : (st === ST.RUN || st === ST.ATTACK ? 1 : 0.75);
      if (v.mist) { const t = performance.now() * 0.001; v.mist.children.forEach((m, i) => { m.position.y = 0.8 + Math.sin(t * 1.3 + i) * 0.4; m.material.opacity = 0.35 + 0.15 * Math.sin(t * 0.9 + i * 2); }); }
    } else if (v.av) {
      const moving = st === ST.WALK || st === ST.RUN || st === ST.FLEE;
      v.av.update(dt, { speed: moving ? (st === ST.WALK ? 9 : 17) : 0, onGround: true, down: st === ST.DEAD, sit: e.sit });
      if (st === ST.ATTACK && e.animT < 0.05 && v.av.swingT < 0) v.av.swing(e.t === 'crossbow_cultist' ? 'shoot' : 'slash', 0.5);
    } else if (v.legs) {
      v.t += dt * (st === ST.RUN ? 18 : st === ST.WALK ? 9 : 0); v.legs.forEach((g, i) => { g.rotation.x = Math.sin(v.t + i * 1.7) * 0.35; });
      if (st === ST.DEAD) v.root.rotation.z = Math.min(Math.PI, e.deadT * 6); v.body.position.y = st === ST.ATTACK ? Math.sin(e.animT * 12) * 0.4 : 0;
    } else if (v.hop) {
      v.t += dt * (st === ST.FLEE ? 13 : st === ST.WALK ? 8 : 0);
      v.hop.position.y = Math.abs(Math.sin(v.t)) * (st === ST.FLEE ? 1.2 : 0.6); v.hop.rotation.x = Math.sin(v.t * 2) * 0.12;
      if (st === ST.DEAD) { v.hop.rotation.z = Math.min(1.5, e.deadT * 5); v.hop.position.y = 0.3; }
    }
    e.animT += dt;
    if (st === ST.DEAD) { e.deadT += dt; if (e.deadT > 1.6) v.root.position.y = -(e.deadT - 1.6) * 3; }
    // hit flash
    if (e.pet && !v.heart) { v.heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0xff6ab0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); v.heart.scale.set(1.6, 1.6, 1); v.heart.position.y = (HEIGHT[e.t] || 5) + 1.2; v.root.add(v.heart); }
    if (e.flash > 0) { e.flash -= dt; const s = 1 + Math.max(0, e.flash) * 0.9; v.root.scale.set(s, 2 - s, s); } else v.root.scale.setScalar(1);
    if (e.bar) { const show = e.hp < e.maxHp && st !== ST.DEAD && !ENEMIES[e.t]?.immortal && !ENEMIES[e.t]?.boss && d < 120; e.bar.visible = show; if (show) { e.bar.quaternion.copy(cam.q).premultiply(v.root.quaternion.clone().invert()); const f = clamp(e.hp / e.maxHp, 0, 1); e.bar.userData.fg.scale.x = 4 * f; e.bar.userData.fg.position.x = -2 * (1 - f); } }
  }
}

// ------------------------------------------------------------------ host AI
let emit = () => {}, hurtPlayer = () => {}, dropLoot = () => {};
export function setEntHooks(h) { emit = h.emit; hurtPlayer = h.hurt; dropLoot = h.loot; }

export function spawnEnt(t, x, z, extra = {}) {
  const def = ENEMIES[t] || { hp: 100, speed: 12, r: 1.4 };
  const scale = 1 + Math.min(1.2, (G.day - 1) * 0.008);
  const hp = def.immortal ? def.hp : Math.round(def.hp * (extra.hpMul || 1) * (def.passive ? 1 : diff().hp) * (def.boss ? 1 + 0.35 * Math.max(0, G.players.size - 1) : 1));
  const e = { id: G.nextId++, t, x, z, ry: Math.random() * TAU, hp, maxHp: hp, st: ST.IDLE, home: { x, z }, think: Math.random(), atkT: 0, stun: 0, wanderT: 0, tgt: null, stuck: 0, ...extra };
  emit({ e: 'ent', d: packEnt(e) });
  Object.assign(G.ents.get(e.id), e);   // keep host-only fields on the live object
  return G.ents.get(e.id);
}
export const packEnt = (e) => ({ id: e.id, t: e.t, x: +e.x.toFixed(1), z: +e.z.toFixed(1), y: e.y ? +e.y.toFixed(1) : undefined, ry: +(e.ry || 0).toFixed(2), hp: e.hp, maxHp: e.maxHp, st: e.st, kid: e.kid, sit: e.sit, pet: e.pet, dome: e.dome });

function alivePlayers() { const a = []; for (const p of G.players.values()) if (!p.down && !p.gone) a.push(p); return a; }
function nearestPlayer(e, list, maxD = 1e9, pred) {
  let b = null, bd = maxD;
  for (const p of list) { if (pred && !pred(p)) continue; const d = dist(e.x, e.z, p.x, p.z); if (d < bd) { bd = d; b = p; } }
  return b ? { p: b, d: bd } : null;
}
const fireLit = () => G.fire.fuel > 0;
export const safeR = () => (fireLit() ? C.FIRE_SAFE[G.fire.level] * (G.flame && G.flame.k === 'amber' ? 1.3 : 1) : 0);
export function inLight(x, z) {
  if (Math.hypot(x, z) < safeR()) return true;
  for (const b of G.builds.values()) if (b.t === 'torch' && dist(x, z, b.x, b.z) < 26) return true;
  return false;
}
function move(e, tx, tz, speed, dt, r, noCol = false) {
  let dx = tx - e.x, dz = tz - e.z; const d = Math.hypot(dx, dz); if (d < 0.05) return 0;
  if (e.slowT > 0) speed *= 0.5;
  dx /= d; dz /= d;
  if (e.stuck > 0.5) { const s = e.sideDir || (e.sideDir = Math.random() < 0.5 ? 1 : -1); const ox = dx; dx = dx * 0.25 - dz * s; dz = dz * 0.25 + ox * s; if (e.stuck > 1.5) { e.stuck = 0; e.sideDir = 0; } }
  const step = Math.min(d, speed * dt), px = e.x, pz = e.z, n = Math.max(1, Math.ceil(step / 0.6));
  for (let i = 0; i < n; i++) { e.x += dx * step / n; e.z += dz * step / n; if (!noCol) phys.resolve(e, r, 0, 5); }
  const lim = W.fogR - 4, rr = Math.hypot(e.x, e.z); if (rr > lim) { e.x *= lim / rr; e.z *= lim / rr; }
  const moved = Math.hypot(e.x - px, e.z - pz);
  if (moved < step * 0.35) e.stuck += dt; else if (e.stuck < 0.5) e.stuck = Math.max(0, e.stuck - dt * 2);
  else e.stuck += dt;
  e.ry += angDiff(e.ry, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
  return moved;
}
function wander(e, dt, speed, range = 26, r = 1.2) {
  e.wanderT -= dt;
  if (e.wanderT <= 0) { e.wanderT = 2 + Math.random() * 4; if (Math.random() < 0.6) { const a = Math.random() * TAU, r = Math.random() * range; e.wx = e.home.x + Math.cos(a) * r; e.wz = e.home.z + Math.sin(a) * r; } else e.wx = null; }
  if (e.wx != null && dist(e.x, e.z, e.wx, e.wz) > 1.5) { const m = move(e, e.wx, e.wz, speed, dt, r); e.st = ST.WALK; if (e.stuck > 0.6) { e.wx = null; e.stuck = 0; } } else e.st = ST.IDLE;
}

export function hostUpdateEnts(dt) {
  const players = alivePlayers();
  for (const e of G.ents.values()) {
    if (!e.home) { e.home = { x: e.x, z: e.z }; e.think = 0; e.atkT = 0; e.stun = 0; e.wanderT = 0; e.stuck = 0; e.fleeT = 0; }
    if (e.st === ST.DEAD) { e.deadT2 = (e.deadT2 || 0) + dt; if (e.deadT2 > 3) emit({ e: 'entGone', id: e.id }); continue; }
    const def = ENEMIES[e.t];
    if (e.stun > 0) { e.stun -= dt; e.st = ST.STUN; if (e.kx) { const rr = (def && def.r) || 1.2; for (let i = 0; i < 2; i++) { e.x += e.kx * dt * 0.5; e.z += e.kz * dt * 0.5; phys.resolve(e, rr, 0, 5); } e.kx *= 0.86; e.kz *= 0.86; } if (e.stun > 0) continue; }
    e.atkT -= dt; if (e.slowT > 0) e.slowT -= dt;
    if (e.t === 'kid') { kidAI(e, dt); continue; }
    if (e.pet) { petAI(e, dt, def || {}); continue; }
    if (def && def.boss) { bossAI(e, dt, players, def, AIH); continue; }
    if (e.t === 'trader') { e.st = ST.IDLE; const n = nearestPlayer(e, players, 40); if (n) e.ry += angDiff(e.ry, Math.atan2(n.p.x - e.x, n.p.z - e.z)) * Math.min(1, dt * 4); continue; }
    if (def && def.passive) {   // calm until someone hits it, then it bolts for a while
      if (e.scared > 0) { e.scared -= dt; const f = e.scaredFrom || e, a = Math.atan2(e.x - f.x, e.z - f.z) + Math.sin(e.id + e.scared * 3) * 0.5; move(e, e.x + Math.sin(a) * 20, e.z + Math.cos(a) * 20, def.flee, dt, def.r); e.st = ST.FLEE; e.home.x = e.x; e.home.z = e.z; }
      else wander(e, dt, def.speed * 0.45, 30, def.r);
      continue;
    }
    if (e.t === 'stalker') { stalkerAI(e, dt, players, def); continue; }
    // ---- generic hostile ----
    const leash = e.leash || 170;
    let tg = e.tgt ? G.players.get(e.tgt) : null;
    if (tg && (tg.down || tg.gone || dist(e.x, e.z, tg.x, tg.z) > def.aggro * 1.8)) tg = null;
    e.think -= dt;
    if (!tg && e.think <= 0) {
      e.think = 0.35;
      const n = nearestPlayer(e, players, e.raid ? 400 : def.aggro);
      if (n && (e.raid || dist(n.p.x, n.p.z, e.home.x, e.home.z) < leash)) tg = n.p;
    }
    e.tgt = tg ? tg.id : null;
    if (e.windup > 0) {         // attack in progress
      e.windup -= dt; e.st = ST.ATTACK;
      if (e.windup <= 0 && tg) {
        if (def.ranged) { bus.emit('hostFx', { k: 'bolt', x: e.x, y: 4.4, z: e.z, tx: e.aimX, ty: 3.5, tz: e.aimZ }); const aim = { x: e.aimX, z: e.aimZ }, id = tg.id, dmg = def.dmg, tt = dist(e.x, e.z, aim.x, aim.z) / 150; later(tt, () => { const p = G.players.get(id); if (p && !p.down && dist(p.x, p.z, aim.x, aim.z) < 4.2 && phys.lineClear(e.x, 4.4, e.z, p.x, 3.5, p.z, 'cage')) hurtPlayer(id, dmg, e.t); }); }
        else if (dist(e.x, e.z, tg.x, tg.z) < def.atkRange + 0.5 && Math.abs((tg.y || 0)) < 9 && phys.lineClear(e.x, 2.5, e.z, tg.x, 2.5, tg.z, 'tree')) hurtPlayer(tg.id, def.dmg, e.t, e.x, e.z);
      }
      continue;
    }
    if (tg) {
      const d = dist(e.x, e.z, tg.x, tg.z);
      if (def.ranged) {
        const want = 48;
        if (d > want + 14) { move(e, tg.x, tg.z, def.speed, dt, def.r); e.st = ST.RUN; }
        else if (d < want - 22) { const a = Math.atan2(e.x - tg.x, e.z - tg.z); move(e, e.x + Math.sin(a) * 10, e.z + Math.cos(a) * 10, def.speed, dt, def.r); e.st = ST.RUN; }
        else { e.st = ST.IDLE; e.ry += angDiff(e.ry, Math.atan2(tg.x - e.x, tg.z - e.z)) * Math.min(1, dt * 8); }
        if (d < def.atkRange && e.atkT <= 0 && phys.lineClear(e.x, 4.4, e.z, tg.x, 3.5, tg.z, 'cage')) { e.atkT = def.atkCd; e.windup = def.wind || 0.7; e.animT = 0; e.aimX = tg.x + (tg.vx || 0) * 0.25; e.aimZ = tg.z + (tg.vz || 0) * 0.25; emitState(e, ST.ATTACK); }
      } else if (d > def.atkRange) { move(e, tg.x, tg.z, def.speed, dt, def.r); e.st = ST.RUN; }
      else { e.st = ST.IDLE; e.ry += angDiff(e.ry, Math.atan2(tg.x - e.x, tg.z - e.z)) * Math.min(1, dt * 10); if (e.atkT <= 0) { e.atkT = def.atkCd; e.windup = def.wind || 0.5; e.animT = 0; emitState(e, ST.ATTACK); } }
    } else if (e.raid) {      // raiders march on the camp
      if (Math.hypot(e.x, e.z) > 22) { move(e, 0, 0, def.speed * 0.8, dt, def.r); e.st = ST.WALK; } else { e.home.x = 0; e.home.z = 0; wander(e, dt, def.speed * 0.5, 30, def.r); }
    } else if (dist(e.x, e.z, e.home.x, e.home.z) > (e.guard != null ? 30 : 60)) { move(e, e.home.x, e.home.z, def.speed * 0.6, dt, def.r); e.st = ST.WALK; }
    else wander(e, dt, def.speed * 0.4, e.guard != null ? 16 : 34, def.r);
    // bear traps
    for (const b of G.builds.values()) if (b.t === 'bear_trap' && !b.sprung && dist(e.x, e.z, b.x, b.z) < 2.6) { b.sprung = true; emit({ e: 'unbuild', id: b.id }); damageEnt(e, 80, null, 0, 0); e.stun = Math.max(e.stun, 3); break; }
  }
}
function emitState(e, st) { e.st = st; emit({ e: 'entSt', id: e.id, st }); }
const AIH = { move, emitState, ST, inLight, safeR: () => safeR(), hurt: (...a) => hurtPlayer(...a), emit: (ev) => emit(ev), spawnEnt: (...a) => spawnEnt(...a), resolve: (e, r) => phys.resolve(e, r, 0, 5) };

// Pets follow their owner and fight hostile creatures near them. They cannot be hurt.
function petAI(e, dt, def) {
  const o = G.players.get(e.pet);
  if (!o || o.gone) { e.st = ST.IDLE; return; }
  const dO = dist(e.x, e.z, o.x, o.z);
  if (dO > 90) { e.x = o.x - 5; e.z = o.z - 5; e.tgt = null; return; }
  if (e.windup > 0) { e.windup -= dt; e.st = ST.ATTACK; if (e.windup <= 0) { const t = G.ents.get(e.tgt); if (t && t.st !== ST.DEAD && dist(e.x, e.z, t.x, t.z) < (def.atkRange || 6) + 3) damageEnt(t, Math.round((def.dmg || 8) * 1.4 * (e.petK || 1)), e.pet, (t.x - e.x) / 10, (t.z - e.z) / 10); } return; }
  let t = e.tgt ? G.ents.get(e.tgt) : null;
  if (t && (t.st === ST.DEAD || dist(t.x, t.z, o.x, o.z) > 45)) t = null;
  if (!t && !def.passive) { e.think = (e.think || 0) - dt; if (e.think <= 0) { e.think = 0.4; let bd = 32; for (const x of G.ents.values()) { const xd = ENEMIES[x.t]; if (!xd || xd.passive || xd.immortal || x.pet || x.st === ST.DEAD || x.t === 'kid') continue; const d = dist(e.x, e.z, x.x, x.z); if (d < bd && dist(x.x, x.z, o.x, o.z) < 40) { bd = d; t = x; } } } }
  e.tgt = t ? t.id : null;
  if (t) { const d = dist(e.x, e.z, t.x, t.z); if (d > (def.atkRange || 6)) { move(e, t.x, t.z, (def.speed || 16) * 1.1, dt, def.r || 1.4); e.st = ST.RUN; } else { e.st = ST.IDLE; e.ry += angDiff(e.ry, Math.atan2(t.x - e.x, t.z - e.z)) * Math.min(1, dt * 10); if (e.atkT <= 0) { e.atkT = def.atkCd || 1.3; e.windup = def.wind || 0.4; e.animT = 0; emitState(e, ST.ATTACK); } } return; }
  if (dO > 9) { move(e, o.x, o.z, Math.min(34, (def.speed || 16) * (dO > 25 ? 1.6 : 1)), dt, def.r || 1.4); e.st = dO > 18 ? ST.RUN : ST.WALK; } else e.st = ST.IDLE;
}
function kidAI(e, dt) {
  if (e.sit || e.caged) { e.st = ST.IDLE; return; }
  const p = e.follow ? G.players.get(e.follow) : null;
  if (!p || p.gone) { e.st = ST.IDLE; const n = nearestPlayer(e, alivePlayers(), 30); if (n) e.follow = n.p.id; return; }
  const d = dist(e.x, e.z, p.x, p.z);
  if (d > 7) { move(e, p.x, p.z, d > 40 ? 34 : 20, dt, 0.8); e.st = ST.RUN; } else e.st = ST.IDLE;
  if (d > 140) { e.x = p.x - 4; e.z = p.z - 4; }
  if (Math.hypot(e.x, e.z) < C.CAMP_R - 8) bus.emit('kidHome', e);
}

// The Stalker roams the forest at night. It only hunts a player it can SEE (cone of view, trees block it)
// or hear right next to it. Walking players are slower than it, sprinting players are faster.
export const STALK = { roam: 9, chase: 21, chaseMax: 24, sight: 62, sightLit: 105, fov: Math.cos(65 * Math.PI / 180), hear: 15, lose: 4.5 };
function canSee(e, p) {
  if (p.down || inLight(p.x, p.z)) return false;
  const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
  if (d < STALK.hear) return true;
  const pc = CLASSES.find((c) => c.id === p.cls) || {};
  const range = (G.flame && G.flame.k === 'owl' ? 0.6 : 1) * (p.lightOn ? STALK.sightLit : STALK.sight) * (pc.stealth && (G.night || pc.id !== 'nightcrawler') ? pc.stealth : 1) * [0.8, 1, 1.15, 1.3][(G.cfg && G.cfg.diff) ?? 1];
  if (d > range) return false;
  if ((dx * Math.sin(e.ry) + dz * Math.cos(e.ry)) / (d || 1) < (e.mode === 'search' ? -0.2 : STALK.fov)) return false;
  return phys.lineClear(e.x, 6, e.z, p.x, 3.5, p.z);
}
function roamTarget(e, players) {
  const inner = safeR() + 30, outer = Math.max(inner + 30, W.fogR - 14);
  // usually drift somewhere near a random player so the forest never feels empty, but keep it in the trees
  const p = players.length && Math.random() < 0.65 ? players[Math.floor(Math.random() * players.length)] : null;
  for (let i = 0; i < 10; i++) {
    let x, z;
    if (p) { const a = Math.random() * TAU, r = 40 + Math.random() * 90; x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; }
    else { const a = Math.random() * TAU, r = inner + Math.random() * (outer - inner); x = Math.cos(a) * r; z = Math.sin(a) * r; }
    const rr = Math.hypot(x, z); if (rr < inner || rr > outer) continue;
    return { x, z };
  }
  const a = Math.random() * TAU; return { x: Math.cos(a) * (inner + 20), z: Math.sin(a) * (inner + 20) };
}
function stalkerAI(e, dt, players, def) {
  if (!G.night) { // slink back into the fog at dawn
    const a = Math.atan2(e.x, e.z); move(e, Math.sin(a) * (W.fogR + 20), Math.cos(a) * (W.fogR + 20), 30, dt, def.r); e.st = ST.RUN;
    if (Math.hypot(e.x, e.z) > W.fogR - 8) emit({ e: 'entGone', id: e.id });
    return;
  }
  e.resist = e.resist || 0; e.immune = (e.immune || 0) - dt; e.mode = e.mode || 'roam';
  const hungry = !fireLit(), diffK = [0.88, 1, 1.07, 1.14][(G.cfg && G.cfg.diff) ?? 1];
  const chase = Math.min(STALK.chaseMax, STALK.chase + G.day * 0.03) * diffK + (hungry ? 1.5 : 0) + (G.evt === 'blood' ? 2 : 0);
  // flashlight in its face: stunned, then it backs off
  if (e.immune <= 0 && e.fleeT <= 0) for (const p of players) {
    if (!p.lightOn) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d > (p.lightDist || 70) || d < 0.1) continue;
    const dot = (dx * Math.sin(p.ry) + dz * Math.cos(p.ry)) / d;
    if (dot > Math.cos((p.lightAng || 0.42) + 0.08) && phys.lineClear(p.x, 3.5, p.z, e.x, 6, e.z)) {
      e.stun = Math.max(0.8, (hungry ? 1.4 : 2.8) * Math.pow(0.86, e.resist)); e.resist++; e.fleeT = 4; e.fleeFrom = { x: p.x, z: p.z }; e.immune = e.stun + 6; e.mode = 'roam'; e.wp = null;
      emitState(e, ST.STUN); bus.emit('hostFx', { k: 'screech', x: e.x, z: e.z }); return;
    }
  }
  if (e.fleeT > 0) { e.fleeT -= dt; const a = Math.atan2(e.x - e.fleeFrom.x, e.z - e.fleeFrom.z); move(e, e.x + Math.sin(a) * 30, e.z + Math.cos(a) * 30, chase, dt, def.r); e.st = ST.RUN; return; }
  if (e.windup > 0) {
    e.windup -= dt; e.st = ST.ATTACK;
    if (e.windup <= 0) {
      const tg = G.players.get(e.tgt), dmgK = diff().dmg;
      if (tg && !tg.down && dist(e.x, e.z, tg.x, tg.z) < def.atkRange + 1.5 && !inLight(tg.x, tg.z)) hurtPlayer(tg.id, Math.min(60, (def.dmg + G.day * 0.25) * dmgK), 'stalker', e.x, e.z);
      e.fleeT = 2.5; e.fleeFrom = { x: e.x + Math.sin(e.ry) * 5, z: e.z + Math.cos(e.ry) * 5 };
    }
    return;
  }
  // who can it see right now?
  e.think = (e.think || 0) - dt;
  if (e.think <= 0) {
    e.think = 0.25; let best = null, bd = 1e9;
    for (const p of players) if (canSee(e, p)) { const d = dist(e.x, e.z, p.x, p.z); if (d < bd) { bd = d; best = p; } }
    if (best) {
      if (e.mode !== 'chase') { bus.emit('hostFx', { k: 'screech', x: e.x, z: e.z }); }
      e.mode = 'chase'; e.tgt = best.id; e.seenT = 0; e.lastX = best.x; e.lastZ = best.z;
    } else if (e.mode === 'chase') { e.seenT = (e.seenT || 0) + 0.25; if (e.seenT > STALK.lose) { e.mode = 'search'; e.searchT = 7; } }
  }
  if (e.mode === 'chase') {
    const tg = G.players.get(e.tgt);
    if (!tg || tg.down || tg.gone || inLight(tg.x, tg.z)) { e.mode = 'search'; e.searchT = 5; }
    else {
      const seeing = e.seenT === 0, tx = seeing ? tg.x : e.lastX, tz = seeing ? tg.z : e.lastZ, d = dist(e.x, e.z, tx, tz);
      if (seeing && d <= def.atkRange && e.atkT <= 0) { e.atkT = def.atkCd; e.windup = 0.5; e.animT = 0; emitState(e, ST.ATTACK); bus.emit('hostFx', { k: 'screech', x: e.x, z: e.z }); return; }
      const nx = e.x + (tx - e.x) / (d || 1) * 4, nz = e.z + (tz - e.z) / (d || 1) * 4;
      if (inLight(nx, nz)) { e.mode = 'search'; e.searchT = 4; }
      else if (d > 1.5) { move(e, tx, tz, chase, dt, def.r); e.st = ST.RUN; }
      else if (!seeing) { e.mode = 'search'; e.searchT = 7; }
    }
  }
  if (e.mode === 'search') { // sniff around the last place it saw you
    e.searchT -= dt;
    if (!e.wp || dist(e.x, e.z, e.wp.x, e.wp.z) < 3 || e.stuck > 0.8) { const a = Math.random() * TAU, cx = e.lastX ?? e.x, cz = e.lastZ ?? e.z; e.wp = { x: cx + Math.cos(a) * 18, z: cz + Math.sin(a) * 18 }; }
    move(e, e.wp.x, e.wp.z, STALK.roam * 1.4, dt, def.r); e.st = ST.WALK;
    if (e.searchT <= 0) { e.mode = 'roam'; e.wp = null; }
  }
  if (e.mode === 'roam') {
    e.pause = (e.pause || 0) - dt;
    if (!e.wp || dist(e.x, e.z, e.wp.x, e.wp.z) < 4 || e.stuck > 1.2) { if (e.wp) e.pause = 1 + Math.random() * 3; e.wp = roamTarget(e, players); e.stuck = 0; }
    if (e.pause > 0) { e.st = ST.IDLE; e.ry += Math.sin(G.t * 0.7 + e.id) * dt * 0.8; }   // stops and looks around
    else { move(e, e.wp.x, e.wp.z, STALK.roam, dt, def.r); e.st = ST.WALK; }
  }
  if (inLight(e.x, e.z)) { const a = Math.atan2(e.x, e.z); move(e, e.x + Math.sin(a) * 20, e.z + Math.cos(a) * 20, chase, dt, def.r); e.st = ST.RUN; e.mode = 'roam'; e.wp = null; }
}

export function damageEnt(e, dmg, by, kx = 0, kz = 0) {
  const def = ENEMIES[e.t]; if (!def || e.st === ST.DEAD) return;
  if (def.immortal) { emit({ e: 'entHit', id: e.id, hp: e.hp, imm: 1 }); return; }
  e.hp -= dmg;
  if (by && !def.boss) e.tgt = by; else if (by && def.boss && !e.tgt) e.tgt = by;
  if (def.passive) { const pl = by && G.players.get(by); e.scared = 9; e.scaredFrom = pl ? { x: pl.x, z: pl.z } : { x: e.x - kx, z: e.z - kz }; }
  if (e.hp <= 0) {
    e.hp = 0; e.st = ST.DEAD; emit({ e: 'entDie', id: e.id, by });
    dropLoot(e); if (def.boss) bus.emit('bossDown', e);
  } else { e.kx = kx * 18; e.kz = kz * 18; e.stun = Math.max(e.stun, def.hp > 180 ? 0.1 : 0.25); e.windup = 0; e.atkT = Math.max(e.atkT, 0.7); emit({ e: 'entHit', id: e.id, hp: e.hp }); }
}

// ------------------------------------------------------------------ population (host)
let popT = 0;
function randRing(rmin, rmax) { for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, r = rmin + Math.random() * (rmax - rmin), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inPond(x, z)) continue; const q = { x, z }; if (phys.resolve(q, 3.5, 0, 5)) continue; let ok = true; for (const p of G.players.values()) if (dist(x, z, p.x, p.z) < 75) ok = false; if (ok) return { x, z }; } return null; }
export function hostPopulation(dt) {
  popT -= dt; if (popT > 0) return; popT = 2.5;
  const fr = W.fogR - 12, lvl = G.fire.level;
  const count = (t, pred) => { let n = 0; for (const e of G.ents.values()) if (e.t === t && e.st !== ST.DEAD && (!pred || pred(e))) n++; return n; };
  const wild = (e) => e.guard == null && !e.raid && !e.pet;
  const AK = ANIMK[G.cfg.animals ?? 1];
  if (count('bunny') < (5 + lvl * 2) * AK) { const p = randRing(40, Math.min(fr, 260)); if (p) spawnEnt('bunny', p.x, p.z); }
  if (fr > 125 && count('wolf', wild) < Math.min(4, lvl) * AK) { const p = randRing(112, Math.min(fr, 420)); if (p) spawnEnt('wolf', p.x, p.z); }
  if (fr > 275 && count('alpha', wild) < (lvl - 2) * AK) { const p = randRing(265, fr); if (p) spawnEnt('alpha', p.x, p.z); }
  if (fr > 390 && count('bear', wild) < (lvl - 3) * AK) { const p = randRing(380, fr); if (p) spawnEnt('bear', p.x, p.z); }
  // guards + camps appear once their part of the forest is revealed
  for (const cg of W.cages) if (!cg.spawned && Math.hypot(cg.x, cg.z) < W.fogR - 4) {
    cg.spawned = true;
    if (G.kids[cg.id] === 0) { cg.def.guards.forEach((t, i) => { const a = i / cg.def.guards.length * TAU; spawnEnt(t, cg.x + Math.cos(a) * 16, cg.z + Math.sin(a) * 16, { guard: cg.idx, leash: 95 }); }); spawnEnt('kid', cg.x, cg.z, { kid: cg.id, caged: true }); }
  }
  W.cultCamps.forEach((cc, i) => {
    if (cc.spawnDay != null && G.day - cc.spawnDay < 6) return;
    if (Math.hypot(cc.x, cc.z) > W.fogR - 6) return;
    for (const p of G.players.values()) if (dist(cc.x, cc.z, p.x, p.z) < 90 && cc.spawnDay != null) return;
    if (count('cultist', (e) => e.camp === i) + count('crossbow_cultist', (e) => e.camp === i) > 0) return;
    cc.spawnDay = G.day;
    const n = 2 + cc.tier; for (let k = 0; k < n; k++) { const a = Math.random() * TAU; spawnEnt(k === n - 1 && cc.tier > 0 ? 'crossbow_cultist' : 'cultist', cc.x + Math.cos(a) * 9, cc.z + Math.sin(a) * 9, { camp: i, leash: 120 }); }
    if (cc.tier === 2) spawnEnt('juggernaut', cc.x + 5, cc.z - 5, { camp: i, leash: 120 });
  });
  const s = W.stronghold;
  if (s && !s.spawned && Math.hypot(s.x, s.z) < W.fogR - 10 && !G.strongholdClear) {
    s.spawned = true;
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; spawnEnt(k % 3 === 2 ? 'crossbow_cultist' : 'cultist', s.x + Math.cos(a) * 26, s.z + Math.sin(a) * 26, { fort: 1, leash: 150 }); }
    spawnEnt('juggernaut', s.x + 8, s.z, { fort: 1, leash: 150 }); spawnEnt('juggernaut', s.x - 8, s.z, { fort: 1, leash: 150 });
  }
  bioPopulation(count, spawnEnt); bossPopulation(spawnEnt, ST);
  if (s && s.spawned && !G.strongholdClear) { let left = 0; for (const e of G.ents.values()) if (e.fort && e.st !== ST.DEAD) left++; if (!left) bus.emit('fortClear'); }
}
export function spawnRaid() {
  const n = clamp(2 + Math.floor(G.day / 6) + G.players.size, 3, 12), a0 = Math.random() * TAU, r = Math.min(W.fogR - 10, 150);
  for (let i = 0; i < n; i++) {
    const a = a0 + (Math.random() - 0.5) * 0.9, t = G.day >= 20 && i === 0 ? 'juggernaut' : (G.day >= 8 && i % 4 === 3 ? 'crossbow_cultist' : 'cultist');
    spawnEnt(t, Math.cos(a) * (r + Math.random() * 14), Math.sin(a) * (r + Math.random() * 14), { raid: true });
  }
  return n;
}
export function spawnStalker() {
  if (G.cfg && G.cfg.monster === 0) return;
  for (const e of G.ents.values()) if (e.t === 'stalker') return;
  const inner = safeR() + 40, outer = Math.max(inner + 20, W.fogR - 12);
  let best = null;
  for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, r = inner + Math.random() * (outer - inner), x = Math.cos(a) * r, z = Math.sin(a) * r; let md = 1e9; for (const p of G.players.values()) md = Math.min(md, dist(x, z, p.x, p.z)); if (!best || md > best.md) best = { x, z, md }; if (md > 120) break; }
  spawnEnt('stalker', best.x, best.z, { fleeT: 0, mode: 'roam' });
}
