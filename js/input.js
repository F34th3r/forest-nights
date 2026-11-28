// Unified keyboard / mouse / touch input.
// Touch layout and constants follow the default Roblox control scripts:
//  - DynamicThumbstick on the left part of the screen (analog, full speed after 20px)
//  - camera pan with any other finger: 1 deg/px horizontal, 0.66 deg/px vertical
//  - mouse pan (RMB drag): 0.5 deg/px horizontal, 0.385 deg/px vertical
//  - arrow keys rotate at 120 deg/s, I/O + wheel zoom, pinch zoom 0.04 per px
import { clamp, isTouch } from './util.js';

const RAD = Math.PI / 180;
export const input = {
  touch: isTouch(),
  mx: 0, my: 0,            // move vector: x = right, y = forward (analog, |v| <= 1)
  jump: false, sprint: false,
  camDX: 0, camDY: 0,      // accumulated camera rotation (radians) since last frame
  zoomDelta: 0,            // accumulated zoom steps
  keyRot: 0,               // -1 / 0 / 1 for arrow-key rotation
  taps: [],                // world taps {x,y, btn}
  pressed: new Set(),      // one-shot key presses (codes)
  primaryHeld: false,      // LMB or attack button held
  aimX: 0, aimY: 0,        // last pointer position (for desktop aiming)
  locked: false,           // blocks game input while a menu is open
  mouseLock: false,        // shift-lock style camera
};

const keys = new Set();
const sticks = { id: null, sx: 0, sy: 0, x: 0, y: 0 };
const camTouches = new Map(); // id -> {x,y,sx,sy,t,moved}
let pinchDist = 0;
let layer, ring, knob;
let rmb = false, lmbDown = null;

export function small() { return Math.min(innerWidth, innerHeight) <= 500; }

function stickRadius() { return small() ? 45 : 90; }

function updateStickVisual() {
  if (!ring) return;
  if (sticks.id == null) { ring.style.opacity = 0; return; }
  const r = stickRadius();
  ring.style.opacity = 1;
  ring.style.width = ring.style.height = r * 2 + 'px';
  ring.style.left = sticks.sx - r + 'px'; ring.style.top = sticks.sy - r + 'px';
  const dx = sticks.x - sticks.sx, dy = sticks.y - sticks.sy;
  const m = Math.hypot(dx, dy) || 1, k = Math.min(m, r) / m;
  knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}

function inStickZone(x, y) {
  // Roblox: landscape -> left 40% of the width, lower 2/3; portrait -> lower-left
  if (innerWidth > innerHeight) return x < innerWidth * 0.4 && y > innerHeight * 0.3;
  return x < innerWidth * 0.6 && y > innerHeight * 0.55;
}

function onTouchStart(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (sticks.id == null && inStickZone(t.clientX, t.clientY) && !input.locked) {
      sticks.id = t.identifier; sticks.sx = sticks.x = t.clientX; sticks.sy = sticks.y = t.clientY;
    } else {
      camTouches.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), moved: 0 });
      pinchDist = 0;
    }
  }
  updateStickVisual();
}
function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === sticks.id) {
      sticks.x = t.clientX; sticks.y = t.clientY;
      // the stick origin follows the finger when dragged past the ring (Roblox behaviour)
      const r = stickRadius(), dx = sticks.x - sticks.sx, dy = sticks.y - sticks.sy, m = Math.hypot(dx, dy);
      if (m > r) { sticks.sx += dx * (m - r) / m; sticks.sy += dy * (m - r) / m; }
    } else if (camTouches.has(t.identifier)) {
      const c = camTouches.get(t.identifier);
      const dx = t.clientX - c.x, dy = t.clientY - c.y;
      c.moved += Math.abs(dx) + Math.abs(dy);
      if (camTouches.size === 1) { input.camDX += dx * 1.0 * RAD; input.camDY += dy * 0.66 * RAD; }
      c.x = t.clientX; c.y = t.clientY;
    }
  }
  if (camTouches.size >= 2) {
    const [a, b] = [...camTouches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist) input.zoomDelta -= (d - pinchDist) * 0.04;
    pinchDist = d;
  }
  updateStickVisual();
}
function onTouchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === sticks.id) sticks.id = null;
    else if (camTouches.has(t.identifier)) {
      const c = camTouches.get(t.identifier);
      if (c.moved < 14 && performance.now() - c.t < 350) input.taps.push({ x: c.sx, y: c.sy, btn: 0 });
      camTouches.delete(t.identifier); pinchDist = 0;
    }
  }
  updateStickVisual();
}

export function initInput(layerEl) {
  layer = layerEl;
  ring = document.getElementById('stick'); knob = document.getElementById('stickKnob');
  layer.addEventListener('touchstart', onTouchStart, { passive: false });
  layer.addEventListener('touchmove', onTouchMove, { passive: false });
  layer.addEventListener('touchend', onTouchEnd, { passive: false });
  layer.addEventListener('touchcancel', onTouchEnd, { passive: false });

  // mouse
  layer.addEventListener('mousedown', (e) => {
    if (e.button === 2) rmb = true;
    if (e.button === 0) { lmbDown = { x: e.clientX, y: e.clientY, t: performance.now() }; input.primaryHeld = true; input.taps.push({ x: e.clientX, y: e.clientY, btn: 0 }); }
  });
  addEventListener('mouseup', (e) => { if (e.button === 2) rmb = false; if (e.button === 0) { input.primaryHeld = false; lmbDown = null; } });
  addEventListener('mousemove', (e) => {
    input.aimX = e.clientX; input.aimY = e.clientY;
    if (rmb || document.pointerLockElement) { input.camDX += e.movementX * 0.5 * RAD; input.camDY += e.movementY * 0.385 * RAD; }
  });
  layer.addEventListener('contextmenu', (e) => e.preventDefault());
  layer.addEventListener('wheel', (e) => { e.preventDefault(); input.zoomDelta += Math.sign(e.deltaY) * 1; }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); rmb = false; input.primaryHeld = false; });
}

// called once per frame before the player update
export function pollInput(dt) {
  let x = 0, y = 0;
  if (!input.locked) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('KeyD')) x += 1;
    if (keys.has('KeyA')) x -= 1;
  }
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  if (sticks.id != null && !input.locked) {
    const dx = sticks.x - sticks.sx, dy = sticks.y - sticks.sy, mag = Math.hypot(dx, dy);
    const full = small() ? 20 : 34, dead = 2;
    if (mag > dead) {
      const sp = 1 - Math.max(0, (full - mag) / full);
      x = dx / mag * sp; y = -dy / mag * sp;
    }
  }
  input.mx = x; input.my = y;
  input.keyRot = input.locked ? 0 : (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (!input.locked) {
    if (keys.has('KeyI')) input.zoomDelta -= 0.1 * dt * 60;
    if (keys.has('KeyO')) input.zoomDelta += 0.1 * dt * 60;
  }
  input.jumpKey = !input.locked && keys.has('Space');
  input.sprintKey = !input.locked && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
}
export function endFrame() { input.camDX = 0; input.camDY = 0; input.zoomDelta = 0; input.taps.length = 0; input.pressed.clear(); }
export const keyDown = (c) => keys.has(c);
