// Peer-to-peer multiplayer over PeerJS (WebRTC data channels). One player hosts; the host is authoritative.
import { G, Me, bus, toast, isHost } from './state.js';
import { apply, handle, net, makeSnap } from './logic.js';
import { addPlayer, removePlayer, setHeld } from './players.js';
import { packEnt, ST } from './ents.js';

const PREFIX = 'emberwood-v1-';
let peer = null, hostConn = null; const conns = new Map();
export const netInfo = { code: '', connected: false, players: 1 };
export const makeCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

function newPeer(id) {
  return new Promise((res, rej) => {
    if (typeof Peer === 'undefined') { rej(new Error('Multiplayer library did not load')); return; }
    const p = new Peer(id, { debug: 1 });
    const to = setTimeout(() => rej(new Error('Could not reach the matchmaking server')), 15000);
    p.on('open', () => { clearTimeout(to); res(p); });
    p.on('error', (e) => { clearTimeout(to); rej(e); if (e && e.type !== 'unavailable-id') bus.emit('netError', e); });
    p.on('disconnected', () => { try { p.reconnect(); } catch (e) { /* ignore */ } });
  });
}
const pinfo = (p) => ({ id: p.id, name: p.name, skin: p.skin, cls: p.cls, x: p.x, y: p.y, z: p.z, ry: p.ry, down: p.down, held: p.held });

// ---------------------------------------------------------------- host
export async function hostGame(code) {
  closeNet();
  peer = await newPeer(PREFIX + code);
  netInfo.code = code; netInfo.connected = true;
  net.broadcast = (ev) => { const m = { k: 'ev', ev }; for (const c of conns.values()) if (c.open) c.send(m); };
  peer.on('connection', (c) => {
    c.on('open', () => {});
    c.on('data', (m) => {
      if (m.k === 'hello') {
        if (conns.size >= 5) { c.send({ k: 'full' }); return; }
        c.pid = m.id; conns.set(m.id, c);
        const p = addPlayer({ id: m.id, name: m.name, skin: m.skin, cls: m.cls, x: 4, z: 14 });
        c.send({ k: 'welcome', seed: G.seed, snap: JSON.parse(JSON.stringify(makeSnap())), players: [...G.players.values()].filter((q) => q.id !== m.id).map(pinfo) });
        for (const o of conns.values()) if (o !== c && o.open) o.send({ k: 'join', p: pinfo(p) });
        toast(`${p.name} joined the camp`, 'good'); netInfo.players = G.players.size; bus.emit('playersChanged');
      } else if (m.k === 'act') { if (c.pid) handle(c.pid, m.a); }
      else if (m.k === 'need') {   // a guest noticed it is missing things: send exactly those
        const list = []; for (const id of m.i || []) { const it = G.items.get(id); if (it) list.push({ id: it.id, t: it.t, x: it.x, z: it.z, ry: it.ry }); }
        if (list.length) c.send({ k: 'ev', ev: { e: 'items', list } });
        for (const id of m.b || []) { const b = G.builds.get(id); if (b) c.send({ k: 'ev', ev: { e: 'build', b: { id: b.id, t: b.t, x: b.x, z: b.z, ry: b.ry, grown: b.grown }, quiet: 1 } }); }
        for (const id of m.n || []) { const e = G.ents.get(id); if (e && e.st !== ST.DEAD) c.send({ k: 'ev', ev: { e: 'ent', d: packEnt(e) } }); }
      }
      else if (m.k === 'P') { const p = G.players.get(c.pid); if (p) recvPos(p, m); }
    });
    const bye = () => { if (!c.pid || !conns.has(c.pid)) return; const p = G.players.get(c.pid); conns.delete(c.pid); if (p) { toast(`${p.name} left`, 'bad'); removePlayer(c.pid); } for (const o of conns.values()) if (o.open) o.send({ k: 'leave', id: c.pid }); netInfo.players = G.players.size; bus.emit('playersChanged'); };
    c.on('close', bye); c.on('error', bye);
  });
}
function recvPos(p, m) {
  p.vx = (m.x - p.tx) * 15; p.vz = (m.z - p.tz) * 15;
  p.tx = m.x; p.ty = m.y; p.tz = m.z; p.try_ = m.r; p.spd = m.s; p.onGround = !!m.g; p.vy = m.v; p.down = !!m.d; p.lightOn = !!m.l; p.hp = m.h; p.lightDist = m.ld; p.lightAng = m.la;
  if (m.i !== p.held) setHeld(p, m.i);
  if (m.w && p.av) { p.av.swing(m.w, m.wd || 0.3); p.sw = { w: m.w, wd: m.wd }; }
}

// ---------------------------------------------------------------- client
export function joinGame(code, onWelcome) {
  closeNet();
  return new Promise(async (res, rej) => {
    try { peer = await newPeer(undefined); } catch (e) { rej(e); return; }
    const c = peer.connect(PREFIX + code, { reliable: true });
    const to = setTimeout(() => rej(new Error('No camp found with that code')), 14000);
    c.on('open', () => { c.send({ k: 'hello', id: G.myId, name: Me.name, skin: Me.skin, cls: Me.cls }); });
    c.on('data', (m) => {
      if (m.k === 'welcome') { clearTimeout(to); hostConn = c; G.lastSnap = m.snap; netInfo.code = code; netInfo.connected = true; net.send = (a) => { if (c.open) c.send({ k: 'act', a }); }; onWelcome(m); res(); }
      else if (m.k === 'full') { clearTimeout(to); rej(new Error('That camp is full')); }
      else if (m.k === 'ev') apply(m.ev);
      else if (m.k === 'S') recvState(m);
      else if (m.k === 'I') reconcile(m, c);
      else if (m.k === 'W') { G.lastSnap = m.snap; bus.emit('worldCopy'); }
      else if (m.k === 'join') { addPlayer(m.p); toast(`${m.p.name} joined the camp`, 'good'); bus.emit('playersChanged'); }
      else if (m.k === 'leave') { const p = G.players.get(m.id); if (p) toast(`${p.name} left`, 'bad'); removePlayer(m.id); bus.emit('playersChanged'); }
    });
    c.on('close', () => { if (hostConn === c) { hostConn = null; netInfo.connected = false; bus.emit('hostLost'); } });
    c.on('error', (e) => { clearTimeout(to); rej(e); });
    peer.on('error', (e) => { clearTimeout(to); rej(e.type === 'peer-unavailable' ? new Error('No camp found with that code') : e); });
  });
}
// The host regularly lists every item / build id. Anything the guest lacks is requested, anything extra is dropped.
let needT = 0;
function reconcile(m, c) {
  if (!G.started) return;
  const have = new Set(m.i), need = { k: 'need', i: [], b: [], n: [] };
  for (const id of m.i) if (!G.items.has(id)) need.i.push(id);
  for (const id of [...G.items.keys()]) if (!have.has(id)) apply({ e: 'take', id });
  const hb = new Set(m.b);
  for (const id of m.b) if (!G.builds.has(id)) need.b.push(id);
  for (const id of [...G.builds.keys()]) if (!hb.has(id)) apply({ e: 'unbuild', id });
  for (const id of missingEnts) need.n.push(id); missingEnts.clear();
  const now = performance.now();
  if ((need.i.length || need.b.length || need.n.length) && now - needT > 900) { needT = now; need.i = need.i.slice(0, 400); if (c.open) c.send(need); }
}
const missingEnts = new Set();
function recvState(m) {
  G.t = m.t; G.night = m.n; G.day = m.d;
  if (G.started) { const seen = new Set(); for (const a of m.e) { seen.add(a[0]); if (!G.ents.has(a[0]) && a[4] !== ST.DEAD) missingEnts.add(a[0]); } for (const id of [...G.ents.keys()]) if (!seen.has(id)) apply({ e: 'entGone', id }); }
  for (const a of m.e) { const e = G.ents.get(a[0]); if (e) { e.x = a[1]; e.z = a[2]; e.ry = a[3]; if (a[5] != null) e.y = a[5]; if (e.st !== ST.DEAD && e.st !== ST.ATTACK || a[4] !== ST.IDLE) { if (e.st !== a[4] && !(e.st === ST.ATTACK && e.animT < 0.4)) e.st = a[4]; } } }
  for (const q of m.p) { if (q.id === G.myId) continue; let p = G.players.get(q.id); if (!p) continue; recvPos(p, q); }
}

// ---------------------------------------------------------------- periodic sync
let tPos = 0, tState = 0, tList = 0, tCopy = performance.now(), lastSwing = null;
bus.on('mySwing', (kind, dur) => { lastSwing = { w: kind, wd: dur }; });
export function netTick(dt, P) {
  if (!netInfo.connected) return;
  const me = G.players.get(G.myId);
  if (G.role === 'client' && hostConn && hostConn.open) {
    tPos += dt;
    if (tPos > 1 / 15 || lastSwing) { tPos = 0; hostConn.send({ k: 'P', ...packMe(me) }); }
  } else if (G.role === 'host' && conns.size) {
    if (performance.now() - tCopy > 45000) { tCopy = performance.now(); const m = { k: 'W', snap: JSON.parse(JSON.stringify(makeSnap())) }; for (const c of conns.values()) if (c.open) c.send(m); }
    if (performance.now() - tList > 2000) { tList = performance.now(); const m = { k: 'I', i: [...G.items.keys()], b: [...G.builds.keys()] }; for (const c of conns.values()) if (c.open) c.send(m); }
    tState += dt;
    if (tState > 0.1 || lastSwing) {
      tState = 0;
      const e = []; for (const en of G.ents.values()) e.push(en.y ? [en.id, +en.x.toFixed(1), +en.z.toFixed(1), +en.ry.toFixed(2), en.st, +en.y.toFixed(1)] : [en.id, +en.x.toFixed(1), +en.z.toFixed(1), +en.ry.toFixed(2), en.st]);
      const p = []; for (const q of G.players.values()) p.push(q.local ? { id: q.id, ...packMe(q) } : { id: q.id, x: q.tx, y: q.ty, z: q.tz, r: q.try_, s: q.spd, g: q.onGround ? 1 : 0, v: q.vy, d: q.down ? 1 : 0, l: q.lightOn ? 1 : 0, i: q.held, h: q.hp, ld: q.lightDist, la: q.lightAng, ...(q.sw || {}) });
      for (const q of G.players.values()) q.sw = null;
      const m = { k: 'S', t: +G.t.toFixed(1), n: G.night, d: G.day, e, p };
      for (const c of conns.values()) if (c.open) c.send(m);
    }
  }
}
function packMe(me) {
  const m = { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), r: +me.ry.toFixed(2), s: +me.spd.toFixed(1), g: me.onGround ? 1 : 0, v: +(me.vy || 0).toFixed(0), d: me.down ? 1 : 0, l: me.lightOn ? 1 : 0, i: me.held, h: Math.round(Me.hp), ld: me.lightDist, la: me.lightAng };
  if (lastSwing) { Object.assign(m, lastSwing); lastSwing = null; }
  return m;
}
export function closeNet() {
  try { if (peer) peer.destroy(); } catch (e) { /* ignore */ }
  peer = null; hostConn = null; conns.clear(); net.send = null; net.broadcast = null; netInfo.connected = false; netInfo.code = '';
}
export const inviteLink = () => location.origin + location.pathname + '?join=' + netInfo.code;
