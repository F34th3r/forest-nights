// Local player: humanoid controller + orbit camera, tuned to the default Roblox character.
//   WalkSpeed 16 studs/s, JumpPower 50, gravity 196.2, camera zoom 12.5 (0.5 .. 400 clamped to 60 here),
//   FOV 70, pitch +-80 deg, focus = root part + (0, 1.5, 0), zoom spring stiffness 4.5.
import { THREE } from './gfx.js';
import { C } from './config.js';
import { input, small } from './input.js';
import { clamp, damp, angDiff, TAU } from './util.js';
import * as phys from './phys.js';
import { W } from './world.js';

const RAD = Math.PI / 180;
export const P = {
  pos: new THREE.Vector3(0, 0, 12), vel: new THREE.Vector3(), yaw: Math.PI, onGround: true,
  camYaw: 0, camPitch: -18 * RAD, zoom: 12.5, zoomGoal: 12.5, zoomVel: 0, popDist: 12.5,
  speed: 0, sprinting: false, sprintToggle: false, stamina: C.STAMINA, jumpHeld: false, jumpBuffer: 0, coyote: 0,
  frozen: false, speedMul: 1, boostT: 0, firstPerson: false, shake: 0, lookYawLock: null,
  radius: 1.0, height: 5.2, slow: 1,
};
export let camera;
const focus = new THREE.Vector3(), camPos = new THREE.Vector3(), tmp = new THREE.Vector3();

export function initPlayer(cam) { camera = cam; camera.fov = 70; camera.near = 0.3; camera.far = 1600; camera.updateProjectionMatrix(); }
export function resetPlayer(x = 0, z = 12) { P.pos.set(x, 0, z); P.vel.set(0, 0, 0); P.onGround = true; P.yaw = Math.atan2(-x, -z); P.camYaw = P.yaw + Math.PI; }

export function updatePlayer(dt, st) {
  // ---------------- camera rotation / zoom ----------------
  P.camYaw -= input.camDX; P.camYaw -= input.keyRot * 120 * RAD * dt;
  P.camPitch = clamp(P.camPitch - input.camDY, -80 * RAD, 80 * RAD);
  if (input.zoomDelta) {
    let z = P.zoomGoal + input.zoomDelta * (1 + P.zoomGoal * 0.5);          // Roblox: step grows with distance
    if (z < 1.6) z = input.zoomDelta < 0 ? 0.5 : Math.max(z, 2.2);          // snap into / out of first person
    P.zoomGoal = clamp(z, 0.5, 60);
  }
  { // critically damped spring, frequency 4.5
    const w = 4.5 * 2.2, f = P.zoomGoal - P.zoom; P.zoomVel += (f * w * w - 2 * w * P.zoomVel) * dt; P.zoom += P.zoomVel * dt;
    if (Math.abs(f) < 0.002 && Math.abs(P.zoomVel) < 0.01) { P.zoom = P.zoomGoal; P.zoomVel = 0; }
  }
  P.firstPerson = P.zoom < 1.0;

  // ---------------- movement ----------------
  const down = st.down || P.frozen;
  let mx = down ? 0 : input.mx, my = down ? 0 : input.my;
  const mag = Math.min(1, Math.hypot(mx, my));
  // camera-relative: forward is where the camera looks (flattened)
  const sy = Math.sin(P.camYaw), cy = Math.cos(P.camYaw);
  const fx = -sy, fz = -cy, rx = cy, rz = -sy;
  let wx = fx * my + rx * mx, wz = fz * my + rz * mx;
  const wl = Math.hypot(wx, wz); if (wl > 1e-5) { wx /= wl; wz /= wl; }

  const wantSprint = (input.sprintKey || P.sprintToggle) && mag > 0.1 && !down;
  if (wantSprint && P.stamina > 0 && !(P.exhausted)) { P.sprinting = true; P.stamina = Math.max(0, P.stamina - C.STAMINA_DRAIN * dt); if (P.stamina <= 0) { P.exhausted = true; P.sprintToggle = false; } }
  else { P.sprinting = false; P.stamina = Math.min(C.STAMINA, P.stamina + C.STAMINA_REGEN * dt * (mag > 0.1 ? 0.6 : 1)); if (P.stamina > 25) P.exhausted = false; }
  if (P.boostT > 0) P.boostT -= dt;
  const top = (P.sprinting ? C.SPRINT : C.WALK) * mag * P.speedMul * P.slow * (P.boostT > 0 ? 1.8 : 1);
  const tx = wx * top, tz = wz * top;
  // The Roblox humanoid reaches walk speed almost instantly on the ground and keeps strong control in the air.
  const k = P.onGround ? 22 : 9;
  P.vel.x = damp(P.vel.x, tx, k, dt); P.vel.z = damp(P.vel.z, tz, k, dt);
  if (mag < 0.01 && Math.hypot(P.vel.x, P.vel.z) < 0.25) { P.vel.x = 0; P.vel.z = 0; }

  // jump (holding the button re-jumps on landing, like Roblox)
  const wantJump = (input.jumpKey || P.jumpHeld) && !down;
  P.coyote = P.onGround ? 0.08 : P.coyote - dt;
  if (wantJump && P.coyote > 0 && P.vel.y <= 0.01) { P.vel.y = C.JUMP_POWER; P.onGround = false; P.coyote = 0; P.justJumped = true; }
  P.vel.y -= C.GRAVITY * dt;

  // integrate + collide
  const p = P.pos, prevY = p.y;
  p.x += P.vel.x * dt; p.z += P.vel.z * dt; p.y += P.vel.y * dt;
  phys.resolve(p, P.radius, p.y, P.height);
  // world edge = fog wall
  const lim = W.fogR - 2.5, pr = Math.hypot(p.x, p.z);
  if (pr > lim) { p.x *= lim / pr; p.z *= lim / pr; }
  const floor = phys.floorAt(p.x, p.z, P.radius, Math.max(prevY, p.y));
  P.landed = false;
  if (p.y <= floor) { if (!P.onGround && P.vel.y < -30) P.landed = true; P.fallSpeed = -P.vel.y; p.y = floor; P.vel.y = 0; P.onGround = true; }
  else if (P.onGround && p.y - floor < 1.7 && P.vel.y <= 0) { p.y = floor; P.vel.y = 0; }   // walk down small steps
  else P.onGround = false;
  P.speed = Math.hypot(P.vel.x, P.vel.z);

  // facing: turn towards the movement direction; in first person / shift-lock face the camera
  if (P.firstPerson || input.mouseLock || P.lookYawLock != null) { const target = P.lookYawLock != null ? P.lookYawLock : P.camYaw + Math.PI; P.yaw += angDiff(P.yaw, target) * Math.min(1, dt * 30); }
  else if (mag > 0.05 && !down) { const target = Math.atan2(wx, wz); P.yaw += angDiff(P.yaw, target) * Math.min(1, dt * 16); }
  P.yaw = ((P.yaw % TAU) + TAU) % TAU;
}

export function updateCamera(dt) {
  const p = P.pos;
  focus.set(p.x, p.y + 4.5, p.z);
  const cp = Math.cos(P.camPitch), sp = Math.sin(P.camPitch);
  // look direction
  const lx = -Math.sin(P.camYaw) * cp, ly = sp, lz = -Math.cos(P.camYaw) * cp;
  let off = 0;
  if (input.mouseLock && !P.firstPerson) { off = 1.75; focus.x += Math.cos(P.camYaw) * off; focus.z += -Math.sin(P.camYaw) * off; }
  let d = Math.max(0.5, P.zoom);
  if (d > 1) {
    // Poppercam: never let geometry sit between the head and the camera
    const hit = phys.raycast(focus.x, focus.y, focus.z, -lx, -ly, -lz, d + 1, true) - 1;
    let want = Math.min(d, Math.max(0.6, hit));
    const gy = focus.y - ly * want; if (gy < 0.6 && ly > 0) want = Math.min(want, (focus.y - 0.6) / ly);
    P.popDist = want < P.popDist ? want : damp(P.popDist, want, 9, dt);
    d = Math.min(d, P.popDist);
  } else P.popDist = d;
  camPos.set(focus.x - lx * d, focus.y - ly * d, focus.z - lz * d);
  if (P.shake > 0) { P.shake = Math.max(0, P.shake - dt * 2.4); const s = P.shake * P.shake * 0.9; camPos.x += (Math.random() - 0.5) * s; camPos.y += (Math.random() - 0.5) * s; camPos.z += (Math.random() - 0.5) * s; }
  camera.position.copy(camPos);
  camera.lookAt(tmp.set(camPos.x + lx, camPos.y + ly, camPos.z + lz));
  P.camDist = d;
  P.look = { x: lx, y: ly, z: lz };
}
export const getFocus = () => focus;
