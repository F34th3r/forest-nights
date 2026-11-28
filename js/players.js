// Player records (local + remote), their avatars, held items and flashlight beams.
import { THREE } from './gfx.js';
import { Avatar, nameTag } from './avatar.js';
import { heldModel, itemModel } from './items3d.js';
import { ITEMS } from './config.js';
import { G, Me } from './state.js';
import { angDiff } from './util.js';

let scene;
export function initPlayers(sc) { scene = sc; }

function beam() {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(1, 1, 20, 1, true); geo.translate(0, -0.5, 0); geo.rotateX(-Math.PI / 2);   // apex at origin, opens towards +Z
  const cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const spot = new THREE.SpotLight(0xfff0b0, 0, 90, 0.45, 0.45, 1.3); spot.position.set(0, 0, 0); spot.target.position.set(0, -0.12, 1); g.add(spot, spot.target, cone);
  g.userData = { cone, spot }; g.visible = false;
  return g;
}
export function addPlayer(info, local = false) {
  let p = G.players.get(info.id);
  if (p && p.av) return p;
  p = Object.assign(p || {}, { id: info.id, name: info.name || 'Camper', skin: info.skin || 'a', cls: info.cls || 'camper', x: info.x || 0, y: info.y || 0, z: info.z || 12, ry: info.ry || 0, hp: 100, down: false, held: null, lightOn: false, local, spd: 0, onGround: true, vy: 0, tx: info.x || 0, ty: 0, tz: info.z || 12, try_: 0, gone: false });
  p.av = new Avatar(p.skin); scene.add(p.av.root);
  if (!local) { p.tag = nameTag(p.name); p.tag.position.y = 6.6; p.av.root.add(p.tag); }
  p.beam = beam(); scene.add(p.beam);
  G.players.set(p.id, p);
  return p;
}
export function removePlayer(id) { const p = G.players.get(id); if (!p) return; if (p.av) scene.remove(p.av.root); if (p.beam) scene.remove(p.beam); G.players.delete(id); }
export function clearPlayers() { for (const id of [...G.players.keys()]) removePlayer(id); }

export function setHeld(p, id) {
  if (p.held === id) return; p.held = id;
  const def = ITEMS[id];
  if (!def) { p.av.setHeld(null, null); return; }
  const m = heldModel(id) || itemModel(id);
  p.av.setHeld(m, id, def.kind === 'gun' ? 'gun' : (def.kind === 'sack' || def.kind === 'heal' || def.kind === 'food' || def.kind === 'armor') ? 'carry' : 'tool');
}
export function updatePlayers(dt, night) {
  for (const p of G.players.values()) {
    if (!p.av) continue;
    if (!p.local) { // interpolate remote players
      const k = Math.min(1, dt * 14);
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k; p.ry += angDiff(p.ry, p.try_) * k;
    }
    p.av.root.position.set(p.x, p.y, p.z); p.av.root.rotation.y = p.ry;
    p.av.update(dt, { speed: p.spd, onGround: p.onGround, vy: p.vy, down: p.down });
    // flashlight
    const b = p.beam, on = p.lightOn && !p.down;
    b.visible = on;
    if (on) {
      const def = ITEMS[p.held] || {}, dist = def.dist || 70, ang = def.angle || 0.42;
      b.position.set(p.x + Math.sin(p.ry) * 1.6, p.y + 3.5, p.z + Math.cos(p.ry) * 1.6); b.rotation.set(0, p.ry, 0);
      const u = b.userData; u.cone.scale.set(Math.tan(ang) * dist * 0.5, Math.tan(ang) * dist * 0.5, dist * 0.5);
      u.cone.material.opacity = night ? 0.2 : 0.07; u.spot.angle = ang; u.spot.distance = dist * 1.2; u.spot.intensity = night ? 2600 : 500;
    }
  }
}
