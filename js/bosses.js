// Bosses: The Night Owl (hunts on some nights), Frost Golem (Snowfields shrine), Jungle Serpent (temple), Crawler Queen (deep cavern).
// All original designs built from primitives. Visuals for everyone, AI on the host.
import { THREE, Builder, tex, vcGlow } from './gfx.js';
import { G, bus, later } from './state.js';
import { W } from './world.js';
import { ENEMIES } from './config.js';
import { dist, TAU, clamp, angDiff } from './util.js';

const glow = (c, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.set(s, s, 1); return m; };

// ---------------------------------------------------------------- visuals
function owlVis() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = 0x6b5038, BL = 0xc9b08a, DK = 0x3a2a1e;
  body.add(new Builder().sph(3.2, 0, 4.6, 0, BR, 1, 1.35, 1.05, 12).sph(2.4, 0, 4.0, 1.1, BL, 1, 1.25, 0.8, 10)
    .sph(2.3, 0, 9.0, 0.3, BR, 1.05, 0.95, 1, 12).sph(1.7, 0, 8.8, 1.3, BL, 1.05, 0.9, 0.6, 10)
    .cone(0.6, 2.0, -1.5, 11.0, 0, DK, 0, 0, 0.35, 5).cone(0.6, 2.0, 1.5, 11.0, 0, DK, 0, 0, -0.35, 5)
    .cone(0.38, 1.1, 0, 8.3, 2.5, 0xe0b040, Math.PI / 2 + 0.4, 0, 0, 4)
    .sph(0.95, -0.85, 9.3, 1.85, 0x1c1410).sph(0.95, 0.85, 9.3, 1.85, 0x1c1410)
    .box(0.5, 1.2, 0.5, -1.0, 0.6, 0.6, 0xe0b040).box(0.5, 1.2, 0.5, 1.0, 0.6, 0.6, 0xe0b040)
    .cone(0.2, 0.8, -1.0, 0.1, 1.2, 0x1c1c1e, Math.PI / 2, 0, 0, 4).cone(0.2, 0.8, 1.0, 0.1, 1.2, 0x1c1c1e, Math.PI / 2, 0, 0, 4)
    .box(2.4, 0.3, 2.6, 0, 3.0, -2.6, DK, 0.5).mesh());
  for (const x of [-0.85, 0.85]) { const e = glow(0xffb020, 2.0); e.position.set(x, 9.35, 2.6); body.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc040, fog: false })); p.position.set(x, 9.35, 2.55); body.add(p); }
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 2.6, 6.2, -0.2);
    const b = new Builder(); for (let i = 0; i < 4; i++) b.box(4.2 - i * 0.5, 0.35, 2.6 - i * 0.2, s * (2.2 + i * 3.4), -i * 0.35, -i * 0.5, i % 2 ? BR : DK, 0, 0, -s * 0.08);
    for (let i = 0; i < 6; i++) b.box(0.8, 0.22, 3.4, s * (2 + i * 2.2), -0.5 - i * 0.1, -1.8, BL, 0.2);
    w.add(b.mesh()); body.add(w); wings.push(w);
  }
  root.scale.setScalar(1.45);
  return { root, owl: { body, wings, t: 0 } };
}
function golemVis() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const R1 = 0x9fb7cc, R2 = 0x7d95aa, ICE = 0xa8dcf4;
  body.add(new Builder().ico(4.2, 0, 9, 0, R1, 1.2, 1.1, 0.9, 0, 0.4).ico(2.3, 0, 14.4, 0.4, R2, 1, 0.9, 1, 0, 1).ico(2.2, -2.2, 4.2, 0, R2, 1, 1.6, 1, 0, 2).ico(2.2, 2.2, 4.2, 0, R2, 1, 1.6, 1, 0, 3)
    .box(0.8, 0.5, 0.3, -0.8, 14.6, 2.4, 0x1c3a5a).box(0.8, 0.5, 0.3, 0.8, 14.6, 2.4, 0x1c3a5a).mesh(true));
  const gl = new Builder().cone(0.9, 4, -1.6, 12.8, -2.6, ICE, -0.5, 0, 0.3, 5).cone(1.1, 5, 0.6, 13.4, -2.8, ICE, -0.4, 0, -0.1, 5).cone(0.8, 3.4, 2.4, 12.2, -2.2, ICE, -0.5, 0, -0.4, 5).cone(0.6, 2.6, 0, 16.5, 0, ICE, 0, 0, 0, 5);
  const gm = gl.mesh(true, vcGlow); gm.castShadow = false; body.add(gm);
  for (const x of [-0.8, 0.8]) { const e = glow(0x7ad7ff, 1.6); e.position.set(x, 14.6, 2.7); body.add(e); }
  const arms = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 5, 11, 0); a.add(new Builder().ico(1.6, s * 0.6, -1.5, 0, R2, 1, 1.4, 1, 0, s).ico(2.2, s * 0.8, -5.6, 0.4, R1, 1.1, 1, 1.1, 0, s + 1).cone(0.5, 1.6, s * 1.4, -4.6, 1.6, ICE, 1, 0, 0, 4).mesh(true)); body.add(a); arms.push(a); }
  return { root, golem: { body, arms, t: 0 } };
}
function serpentVis() {
  const root = new THREE.Group(), segs = [], N = 18, G1 = 0x3f8a3a, G2 = 0xe0c040;
  const head = new Builder().sph(2.1, 0, 2.2, 0.6, G1, 1, 0.8, 1.4, 10).sph(1.6, 0, 1.6, 1.4, 0xb8d070, 0.9, 0.5, 1.1, 8).cone(0.25, 1.1, -0.7, 1.0, 2.8, 0xf4f1ea, Math.PI, 0, 0, 4).cone(0.25, 1.1, 0.7, 1.0, 2.8, 0xf4f1ea, Math.PI, 0, 0, 4)
    .box(0.12, 0.12, 1.4, 0, 1.9, 3.6, 0xd9402e).mesh();
  const hg = new THREE.Group(); hg.add(head); for (const x of [-0.9, 0.9]) { const e = glow(0xfff04a, 1.4); e.position.set(x, 3.2, 2.0); hg.add(e); } root.add(hg);
  const segGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < N; i++) { const m = new THREE.Mesh(segGeo, new THREE.MeshLambertMaterial({ color: i % 3 === 1 ? G2 : G1 })); const s = 1.9 * (1 - i / N * 0.65); m.scale.set(s, s * 0.85, s); m.castShadow = true; root.add(m); segs.push(m); }
  root.scale.setScalar(1.6);
  return { root, snake: { head: hg, segs, trail: [], t: 0 } };
}
function queenVis() {
  const root = new THREE.Group(), C1 = 0x2b2430, C2 = 0x4a2a5e;
  const body = new Builder().sph(1.4, 0, 1.6, -1.2, C1, 1, 0.8, 1.2).sph(0.9, 0, 1.4, 0.6, C2, 1, 0.8, 1).sph(0.12, -0.3, 1.7, 1.45, 0xff4a8a).sph(0.12, 0.3, 1.7, 1.45, 0xff4a8a).sph(0.09, -0.12, 1.95, 1.38, 0xff4a8a).sph(0.09, 0.12, 1.95, 1.38, 0xff4a8a)
    .box(0.4, 0.2, 0.2, -0.25, 1.1, 1.4, 0xf4f1ea, 0.6).box(0.4, 0.2, 0.2, 0.25, 1.1, 1.4, 0xf4f1ea, 0.6).mesh();
  root.add(body);
  const crown = new Builder(); for (let i = 0; i < 5; i++) crown.cone(0.14, 0.7, -0.5 + i * 0.25, 2.5, 0.4, 0xb48aff, -0.3, 0, (i - 2) * 0.2, 4); const cm = crown.mesh(true, vcGlow); cm.castShadow = false; root.add(cm);
  for (let i = 0; i < 3; i++) { const s = glow(0xb48aff, 0.9); s.position.set(-0.3 + i * 0.3, 1.4, -2); root.add(s); }
  const legs = [];
  for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, k = i % 4, g = new THREE.Group(); g.position.set(side * 0.7, 1.5, 0.6 - k * 0.6); g.add(new Builder().box(2.4, 0.2, 0.2, side * 1.2, 0.4, 0, C2, 0, 0, side * 0.4).box(0.18, 2.0, 0.18, side * 2.3, -0.5, 0, C1, 0, 0, side * -0.2).mesh()); g.rotation.y = side * (k - 1.5) * 0.35; root.add(g); legs.push(g); }
  root.scale.setScalar(3.2);
  return { root, legs, t: 0, body };
}
export function bossVis(e) {
  if (e.t === 'owl') return owlVis();
  if (e.t === 'frost_golem') return golemVis();
  if (e.t === 'serpent') return serpentVis();
  if (e.t === 'queen') return queenVis();
  return null;
}
export const BOSS_H = { owl: 18, frost_golem: 19, serpent: 6, queen: 10 };
const _v = new THREE.Vector3();
export function animBoss(e, v, dt, ST) {
  const st = e.st;
  if (v.owl) {
    const o = v.owl; o.t += dt * (st === ST.ATTACK ? 4 : st === ST.STUN || st === ST.IDLE && (e.y || 0) < 6 ? 0.6 : 2.4);
    const flap = st === ST.ATTACK ? 1.1 : Math.sin(o.t * 3.2) * 0.65;
    o.wings[0].rotation.z = flap; o.wings[1].rotation.z = -flap; o.wings.forEach((w) => { w.rotation.y = st === ST.ATTACK ? (w.position.x < 0 ? -0.9 : 0.9) : 0; });
    o.body.rotation.x = st === ST.ATTACK ? 0.9 : 0.15; o.body.position.y = Math.sin(o.t * 3.2) * 0.4;
    if (st === ST.DEAD) { o.body.rotation.z = Math.min(1.6, e.deadT * 2); }
    return true;
  }
  if (v.golem) {
    const g = v.golem; g.t += dt * (st === ST.RUN || st === ST.WALK ? 4 : 1);
    const slam = st === ST.ATTACK ? Math.sin(Math.min(1, e.animT / 1.2) * Math.PI) : 0;
    g.arms[0].rotation.x = -Math.sin(g.t) * 0.5 - slam * 2.6; g.arms[1].rotation.x = Math.sin(g.t) * 0.5 - slam * 2.6;
    g.body.rotation.z = Math.sin(g.t) * 0.06; g.body.position.y = Math.abs(Math.sin(g.t)) * 0.4 - (st === ST.ATTACK && e.animT > 1.05 ? 1.2 : 0);
    if (st === ST.DEAD) { g.body.rotation.x = -Math.min(1.5, e.deadT * 1.5); }
    return true;
  }
  if (v.snake) {
    const s = v.snake; s.t += dt;
    // world-space trail, followed by the body segments
    const wx = v.root.position.x, wz = v.root.position.z, sc = v.root.scale.x;
    if (!s.trail.length) for (let i = 0; i < 60; i++) s.trail.push({ x: wx - Math.sin(v.root.rotation.y) * i * 0.8 + Math.sin(i * 0.5) * 2, z: wz - Math.cos(v.root.rotation.y) * i * 0.8 });
    const last = s.trail[0];
    if (!last || Math.hypot(last.x - wx, last.z - wz) > 0.8) { s.trail.unshift({ x: wx, z: wz }); if (s.trail.length > 90) s.trail.pop(); }
    const ry = v.root.rotation.y, c = Math.cos(-ry), sn = Math.sin(-ry), wig = st === ST.RUN ? 1.2 : 0.6;
    s.segs.forEach((m, i) => {
      const tp = s.trail[Math.min(s.trail.length - 1, 2 + i * 3)] || { x: wx, z: wz - (i + 1) * 2.4 };
      const dx = tp.x - wx, dz = tp.z - wz; const lx = dx * c + dz * sn, lz = -dx * sn + dz * c;
      m.position.set(lx / sc + Math.sin(s.t * 5 - i * 0.6) * wig * (i / 18), m.scale.y * 0.9, lz / sc);
    });
    s.head.position.y = st === ST.ATTACK ? 2 + Math.sin(e.animT * 10) * 0.8 : Math.sin(s.t * 2) * 0.3;
    s.head.rotation.x = st === ST.ATTACK ? -0.4 : 0;
    if (st === ST.DEAD) { v.root.rotation.z = Math.min(1.5, e.deadT * 2); }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- host AI
// A = helpers from ents.js: move, emitState, hurt, spawnEnt, inLight, safeR, emit
export function bossAI(e, dt, players, def, A) {
  if (e.t === 'owl') return owlAI(e, dt, players, def, A);
  const leash = def.leash || 60;
  e.special = (e.special ?? 6) - dt;
  // target: nearest player close to its lair
  let tg = e.tgt ? G.players.get(e.tgt) : null;
  if (tg && (tg.down || tg.gone || dist(tg.x, tg.z, e.home.x, e.home.z) > leash + 30)) tg = null;
  if (!tg) { let bd = def.aggro; for (const p of players) { const d = dist(e.x, e.z, p.x, p.z); if (d < bd && dist(p.x, p.z, e.home.x, e.home.z) < leash + 20) { bd = d; tg = p; } } }
  e.tgt = tg ? tg.id : null;
  // a running attack
  if (e.dash) {   // serpent lunge
    e.dash.t -= dt; const sp = 52; for (let i = 0; i < 3; i++) { e.x += e.dash.dx * sp * dt / 3; e.z += e.dash.dz * sp * dt / 3; A.resolve(e, def.r); }
    e.st = A.ST.ATTACK;
    for (const p of players) if (!e.dash.hit.has(p.id) && dist(e.x, e.z, p.x, p.z) < 5.5) { e.dash.hit.add(p.id); A.hurt(p.id, def.dmg, e.t, e.x, e.z, { poison: 5 }); }
    if (e.dash.t <= 0) { e.dash = null; e.stun = 0.6; }
    return;
  }
  if (e.windup > 0) {
    e.windup -= dt; e.st = A.ST.ATTACK;
    if (e.windup <= 0) {
      if (e.t === 'frost_golem') { A.emit({ e: 'fx', k: 'slam', x: +e.x.toFixed(1), z: +e.z.toFixed(1), r: 12 }); for (const p of players) if (dist(e.x, e.z, p.x, p.z) < 12.5 && Math.abs(p.y || 0) < 6) A.hurt(p.id, def.dmg, e.t, e.x, e.z); }
      else if (tg && dist(e.x, e.z, tg.x, tg.z) < def.atkRange + 1.5) A.hurt(tg.id, def.dmg, e.t, e.x, e.z, e.t === 'serpent' ? { poison: 4 } : null);
    }
    return;
  }
  if (!tg) { // go home, idle around the lair
    if (dist(e.x, e.z, e.home.x, e.home.z) > 8) { A.move(e, e.home.x, e.home.z, def.speed * 0.7, dt, def.r); e.st = A.ST.WALK; } else e.st = A.ST.IDLE;
    if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);   // slowly heals when left alone
    return;
  }
  const d = dist(e.x, e.z, tg.x, tg.z), face = () => { e.ry += angDiff(e.ry, Math.atan2(tg.x - e.x, tg.z - e.z)) * Math.min(1, dt * 6); };
  // specials
  if (e.t === 'serpent' && e.special <= 0 && d > 8 && d < 34) { e.special = 5 + Math.random() * 2; face(); const l = d || 1; e.windup = 0; e.dash = { dx: (tg.x - e.x) / l, dz: (tg.z - e.z) / l, t: Math.min(0.75, d / 52 + 0.15), hit: new Set() }; e.ry = Math.atan2(e.dash.dx, e.dash.dz); A.emitState(e, A.ST.ATTACK); A.emit({ e: 'fx', k: 'hiss', x: e.x, z: e.z }); return; }
  if (e.t === 'frost_golem' && e.special <= 0 && d > 16 && d < 70) { e.special = 7; face(); const aim = { x: tg.x + (tg.vx || 0) * 0.5, z: tg.z + (tg.vz || 0) * 0.5 }, id = tg.id; A.emit({ e: 'fx', k: 'iceball', x: e.x, z: e.z, tx: aim.x, tz: aim.z }); later(1.1, () => { A.emit({ e: 'fx', k: 'iceHit', x: aim.x, z: aim.z }); for (const p of G.players.values()) if (!p.down && dist(p.x, p.z, aim.x, aim.z) < 6) A.hurt(p.id, 20, e.t, aim.x, aim.z, { chill: 25 }); }); }
  if (e.t === 'queen' && e.special <= 0) { e.special = 11; let n = 0; for (const x of G.ents.values()) if (x.t === 'crawler' && x.st !== A.ST.DEAD) n++; if (n < 6) for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; A.spawnEnt('crawler', e.x + Math.cos(a) * 6, e.z + Math.sin(a) * 6, { dome: e.dome, leash: 30 }); } A.emit({ e: 'fx', k: 'hiss', x: e.x, z: e.z }); }
  if (d > def.atkRange) { A.move(e, tg.x, tg.z, def.speed, dt, def.r); e.st = A.ST.RUN; }
  else { e.st = A.ST.IDLE; face(); if (e.atkT <= 0) { e.atkT = def.atkCd; e.windup = def.wind; e.animT = 0; A.emitState(e, A.ST.ATTACK); if (e.t === 'frost_golem') A.emit({ e: 'fx', k: 'ring', x: +e.x.toFixed(1), z: +e.z.toFixed(1), r: 12, t: def.wind }); } }
}

// The owl circles high above a player outside the light, then dives. After a dive it rests on the ground: hit it then.
function owlAI(e, dt, players, def, A) {
  e.y = e.y ?? 40; e.phase = e.phase || 'circle'; e.diveT = e.diveT ?? 6; e.ang = e.ang ?? 0;
  const lift = (to, sp) => { e.y += clamp(to - e.y, -sp * dt, sp * dt); };
  if (!G.night) { lift(70, 14); const a = Math.atan2(e.x, e.z); A.move(e, Math.sin(a) * 900, Math.cos(a) * 900, 34, dt, 0.1, true); e.st = A.ST.RUN; if (e.y > 65) A.emit({ e: 'entGone', id: e.id }); return; }
  if (e.phase === 'land') { e.landT -= dt; e.st = A.ST.STUN; lift(0, 20); if (e.landT <= 0) { e.phase = 'rise'; } return; }
  if (e.phase === 'rise') { lift(30, 18); e.st = A.ST.RUN; if (e.y > 28) { e.phase = 'circle'; e.diveT = 6 + Math.random() * 4; } return; }
  // pick prey: a player out of the light
  let tg = e.tgt ? G.players.get(e.tgt) : null;
  if (!tg || tg.down || tg.gone || A.inLight(tg.x, tg.z)) { tg = null; let bd = 1e9; for (const p of players) if (!A.inLight(p.x, p.z)) { const d = dist(e.x, e.z, p.x, p.z); if (d < bd) { bd = d; tg = p; } } }
  e.tgt = tg ? tg.id : null;
  if (e.phase === 'dive') {
    const d = dist(e.x, e.z, e.aimX, e.aimZ), tt = Math.max(0.05, d / 46);
    A.move(e, e.aimX, e.aimZ, 46, dt, 0.1, true); lift(2, Math.max(4, (e.y - 2) / tt)); e.st = A.ST.ATTACK;
    if (d < 2.5 || e.y < 3) {
      A.emit({ e: 'fx', k: 'owlLand', x: +e.x.toFixed(1), z: +e.z.toFixed(1) });
      for (const p of players) if (dist(p.x, p.z, e.x, e.z) < 7 && !A.inLight(p.x, p.z)) A.hurt(p.id, def.dmg, 'owl', e.x, e.z);
      e.phase = 'land'; e.landT = 3.4; A.emitState(e, A.ST.STUN);
    }
    return;
  }
  // circling
  const cx = tg ? tg.x : 0, cz = tg ? tg.z : 0, rad = tg ? 30 : A.safeR() + 45;
  e.ang += dt * 0.55; const tx = cx + Math.cos(e.ang) * rad, tz = cz + Math.sin(e.ang) * rad;
  A.move(e, tx, tz, def.speed, dt, 0.1, true); lift(30, 10); e.st = A.ST.RUN;
  e.diveT -= dt;
  if (tg && e.diveT <= 0) { e.phase = 'dive'; e.aimX = tg.x + (tg.vx || 0) * 0.6; e.aimZ = tg.z + (tg.vz || 0) * 0.6; A.emitState(e, A.ST.ATTACK); A.emit({ e: 'fx', k: 'owl', x: e.x, z: e.z }); }
}

// ---------------------------------------------------------------- host: lairs + owl nights
export function bossPopulation(spawnEnt, ST) {
  const lair = (t, s, extra = {}) => {
    if (!s || G.bossDead[t]) return; if (Math.hypot(s.x, s.z) > W.fogR - 10) return;
    for (const e of G.ents.values()) if (e.t === t && e.st !== ST.DEAD) return;
    let near = false; for (const p of G.players.values()) if (dist(p.x, p.z, s.x, s.z) < 45) near = true; if (near && !s.bossOnce) return;
    s.bossOnce = true; spawnEnt(t, s.x + Math.sin(s.ry || 0) * -6, s.z + Math.cos(s.ry || 0) * -6, { home: { x: s.x, z: s.z }, ...extra });
  };
  lair('frost_golem', W.shrine); lair('serpent', W.temple);
  const deep = [...(W.domes || [])].sort((a, b) => b.R - a.R)[0]; if (deep) lair('queen', deep, { dome: deep.R });
}
export const isOwlNight = (n) => (n >= 8 && n % 10 === 8) || (n >= 30 && Math.random() < 0.12);
export function spawnOwl(spawnEnt, safeR) {
  for (const e of G.ents.values()) if (e.t === 'owl') return;
  const a = Math.random() * TAU, r = Math.min(W.fogR - 20, safeR() + 140);
  spawnEnt('owl', Math.cos(a) * r, Math.sin(a) * r, { y: 50, phase: 'circle', diveT: 14 });
}
export const BOSSES = Object.keys(ENEMIES).filter((k) => ENEMIES[k].boss);
