// Lightweight static collision world: vertical cylinders and oriented boxes on a flat ground plane.
// Enough for a Roblox-like humanoid: walls push you out, low things can be stepped / jumped onto.
const CELL = 24;
const grid = new Map();
const key = (cx, cz) => cx * 73856093 ^ cz * 19349663;
let stamp = 0;

function cells(c, fn) {
  const r = c.k === 0 ? c.r : Math.hypot(c.hw, c.hd);
  const x0 = Math.floor((c.x - r) / CELL), x1 = Math.floor((c.x + r) / CELL), z0 = Math.floor((c.z - r) / CELL), z1 = Math.floor((c.z + r) / CELL);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) fn(key(x, z));
}
export function addCircle(x, z, r, h = 20, o = {}) { const c = { k: 0, x, z, r, y0: o.y0 || 0, y1: (o.y0 || 0) + h, cam: !!o.cam, tag: o.tag, _s: 0 }; cells(c, (k) => { let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); }); return c; }
export function addBox(x, z, w, d, rot = 0, h = 20, o = {}) {
  const c = { k: 1, x, z, hw: w / 2, hd: d / 2, cs: Math.cos(rot), sn: Math.sin(rot), y0: o.y0 || 0, y1: (o.y0 || 0) + h, cam: o.cam !== false, tag: o.tag, _s: 0 };
  cells(c, (k) => { let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c); }); return c;
}
export function removeCollider(c) { if (!c) return; cells(c, (k) => { const a = grid.get(k); if (a) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } }); }
export function clearPhys() { grid.clear(); }

function each(x, z, r, fn) {
  stamp++;
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const a = grid.get(key(cx, cz)); if (!a) continue;
    for (let i = 0; i < a.length; i++) { const c = a[i]; if (c._s === stamp) continue; c._s = stamp; fn(c); }
  }
}

export const STEP = 1.6;
// Push a vertical capsule (radius r, from feet y to y+h) out of solid colliders. Mutates p {x,z}. Returns true if touched.
export function resolve(p, r, y, h) {
  let hit = false;
  for (let it = 0; it < 2; it++) {
    each(p.x, p.z, r + 0.5, (c) => {
      if (y + STEP >= c.y1 || y + h <= c.y0) return; // can step on top / passes below
      if (c.k === 0) {
        const dx = p.x - c.x, dz = p.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.0001; p.x = c.x + dx / d * rr; p.z = c.z + dz / d * rr; hit = true; }
      } else {
        const dx = p.x - c.x, dz = p.z - c.z;
        const lx = dx * c.cs - dz * c.sn, lz = dx * c.sn + dz * c.cs;
        const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
        let ox = lx - qx, oz = lz - qz; const d2 = ox * ox + oz * oz;
        if (d2 < r * r) {
          let nx, nz, pen;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = ox / d; nz = oz / d; pen = r - d; }
          else { // centre inside the box: leave through the nearest face
            const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
            if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; pen = px + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = pz + r; }
          }
          const wx = nx * c.cs + nz * c.sn, wz = -nx * c.sn + nz * c.cs;
          p.x += wx * pen; p.z += wz * pen; hit = true;
        }
      }
    });
  }
  return hit;
}
// Highest walkable surface under a point (0 = ground).
export function floorAt(x, z, r, feetY) {
  let top = 0;
  each(x, z, r, (c) => {
    if (c.y1 > feetY + STEP || c.y1 <= top) return;
    if (c.k === 0) { const dx = x - c.x, dz = z - c.z, rr = c.r + r * 0.35; if (dx * dx + dz * dz < rr * rr) top = c.y1; }
    else { const dx = x - c.x, dz = z - c.z, lx = dx * c.cs - dz * c.sn, lz = dx * c.sn + dz * c.cs, m = r * 0.35; if (Math.abs(lx) < c.hw + m && Math.abs(lz) < c.hd + m) top = c.y1; }
  });
  return top;
}
// Ceiling check is not needed (no overhangs in this world).

// Ray vs colliders. Returns distance to the first hit (or max). camOnly: only colliders that block the camera.
export function raycast(ox, oy, oz, dx, dy, dz, max, camOnly = false, ignoreTag = null) {
  let best = max;
  const steps = Math.ceil(max / CELL) + 1; stamp++;
  const hx = Math.hypot(dx, dz);
  let lastKey = null;
  for (let s = 0; s <= steps; s++) {
    const t = Math.min(max, s * CELL * 0.9);
    const px = ox + dx * t, pz = oz + dz * t;
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const k = key(Math.floor(px / CELL) + gx, Math.floor(pz / CELL) + gz);
      const a = grid.get(k); if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const c = a[i]; if (c._s === stamp) continue; c._s = stamp;
        if (camOnly && !c.cam) continue; if (ignoreTag && c.tag === ignoreTag) continue;
        let tHit = -1;
        if (c.k === 0) {
          // 2D circle intersection
          const fx = ox - c.x, fz = oz - c.z, a2 = dx * dx + dz * dz; if (a2 < 1e-9) continue;
          const b = 2 * (fx * dx + fz * dz), cc = fx * fx + fz * fz - c.r * c.r, disc = b * b - 4 * a2 * cc; if (disc < 0) continue;
          tHit = (-b - Math.sqrt(disc)) / (2 * a2);
        } else {
          const fx = ox - c.x, fz = oz - c.z;
          const lx = fx * c.cs - fz * c.sn, lz = fx * c.sn + fz * c.cs, ldx = dx * c.cs - dz * c.sn, ldz = dx * c.sn + dz * c.cs;
          let t0 = -Infinity, t1 = Infinity;
          if (Math.abs(ldx) < 1e-9) { if (Math.abs(lx) > c.hw) continue; } else { let a1 = (-c.hw - lx) / ldx, b1 = (c.hw - lx) / ldx; if (a1 > b1) [a1, b1] = [b1, a1]; t0 = Math.max(t0, a1); t1 = Math.min(t1, b1); }
          if (Math.abs(ldz) < 1e-9) { if (Math.abs(lz) > c.hd) continue; } else { let a1 = (-c.hd - lz) / ldz, b1 = (c.hd - lz) / ldz; if (a1 > b1) [a1, b1] = [b1, a1]; t0 = Math.max(t0, a1); t1 = Math.min(t1, b1); }
          if (t0 > t1) continue; tHit = t0;
        }
        if (tHit < 0 || tHit >= best) continue;
        const y = oy + dy * tHit; if (y < c.y0 || y > c.y1) continue;
        best = tHit;
      }
    }
    if (t >= best || t >= max) break;
  }
  return best;
}
export function lineClear(ax, ay, az, bx, by, bz, ignoreTag) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1;
  return raycast(ax, ay, az, dx / d, dy / d, dz / d, d, false, ignoreTag) >= d - 0.01;
}
