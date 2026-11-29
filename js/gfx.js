// Rendering helpers: materials, generated textures, a merged-geometry builder and GLB loading.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mulberry32 } from './util.js';

export { THREE, SkeletonUtils };

// ---------------------------------------------------------------- textures
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
export const tex = {};
export function makeTextures() {
  const rng = mulberry32(7);
  // Roblox-style grass: mid green with dense tiny clover flecks and the odd tan speck
  tex.grass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4f9a3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = rng() * w, y = rng() * h, r = 24 + rng() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r), c = rng() < 0.5 ? '70,140,50' : '86,160,62';
      gr.addColorStop(0, `rgba(${c},0.35)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    const cols = ['#3f8a30', '#5aa844', '#356f28', '#66b04c', '#4a9638', '#2f6a26'];
    for (let i = 0; i < 5200; i++) { g.fillStyle = cols[(rng() * cols.length) | 0]; g.globalAlpha = 0.55 + rng() * 0.45; const x = (rng() * w) | 0, y = (rng() * h) | 0; if (rng() < 0.5) { g.fillRect(x, y, 2, 1); g.fillRect(x, y + 1, 1, 1); } else g.fillRect(x, y, 1, 2); }
    for (let i = 0; i < 160; i++) { g.fillStyle = rng() < 0.6 ? '#a8955a' : '#8a7a46'; g.globalAlpha = 0.7; g.fillRect((rng() * w) | 0, (rng() * h) | 0, 2, 2); }
    g.globalAlpha = 1;
  });
  // leaf blocks + bark (greyscale, multiplied with the vertex colours)
  tex.leaf = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = (160 + rng() * 95) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.globalAlpha = 0.6 + rng() * 0.4; const x = (rng() * w) | 0, y = (rng() * h) | 0, s = rng() < 0.7 ? 1 : 2; g.fillRect(x, y, s + 1, s); }
    g.globalAlpha = 1;
  });
  tex.bark = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = rng() * w, v = (150 + rng() * 100) | 0; g.fillStyle = `rgba(${v},${v},${v},0.55)`; g.fillRect(x, 0, 1 + rng() * 3, h); }
    for (let i = 0; i < 400; i++) { const v = (110 + rng() * 140) | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect((rng() * w) | 0, (rng() * h) | 0, 1, 3 + rng() * 6); }
  });
  tex.dirt = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#7a4a2c'; g.fillRect(0, 0, w, h);
    const cols = ['#8b5a36', '#6a3d22', '#93603b', '#5f361d'];
    for (let i = 0; i < 900; i++) { g.fillStyle = cols[(rng() * 4) | 0]; g.globalAlpha = 0.5; g.fillRect((rng() * w) | 0, (rng() * h) | 0, 2, 2); }
    g.globalAlpha = 1;
  });
  tex.wood = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#bd6c3d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = rng() < 0.5 ? 'rgba(150,78,40,0.55)' : 'rgba(214,134,84,0.5)'; g.lineWidth = 1 + rng() * 2.5;
      const y = rng() * h; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 2.5);
      g.stroke();
    }
    // pale oval knots like peeled bark patches
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 84 + rng() * 20, y = 34 + rng() * 60;
      g.fillStyle = '#e9b98f'; g.beginPath(); g.ellipse(x, y, 26 + rng() * 10, 12 + rng() * 5, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(160,90,50,0.8)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#f3cfa8'; g.beginPath(); g.ellipse(x, y, 13, 6, 0, 0, 7); g.fill();
    }
  });
  tex.ring = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#a85b32'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8b78b'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.strokeStyle = '#c98d5f'; g.lineWidth = 3;
    for (let r = 12; r < 56; r += 11) { g.beginPath(); g.arc(64 + (rng() - 0.5) * 3, 64 + (rng() - 0.5) * 3, r, 0, 7); g.stroke(); }
    g.fillStyle = '#c98d5f'; g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fill();
  }, false);
  tex.plank = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9c5a34'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#a8633a', '#935230', '#a05c35', '#8b4d2c'][i]; g.fillRect(0, i * 32, w, 30);
      g.fillStyle = 'rgba(60,30,14,0.55)'; g.fillRect(0, i * 32 + 30, w, 2);
      for (let k = 0; k < 9; k++) { g.fillStyle = 'rgba(70,36,18,0.25)'; g.fillRect(rng() * w, i * 32 + rng() * 28, 14 + rng() * 30, 1); }
      g.fillStyle = 'rgba(60,30,14,0.5)'; g.fillRect(((i * 53) % 100) + 10, i * 32, 2, 30);
    }
  });
  tex.stone = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9c9aa0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = rng() < 0.5 ? '#aeacb3' : '#87858c'; g.globalAlpha = 0.5; g.fillRect((rng() * w) | 0, (rng() * h) | 0, 2 + rng() * 3, 2 + rng() * 3); }
    g.globalAlpha = 1;
  });
  tex.glow = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }, false);
  tex.fogwall = canvasTex(4, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  }, false);
  leafMat.map = tex.leaf; leafMat.needsUpdate = true; trunkMat.map = tex.bark; trunkMat.needsUpdate = true;
}

// ---------------------------------------------------------------- materials
const mats = new Map();
export function mat(color, o = {}) {
  const key = color + '|' + (o.map ? o.map.uuid : '') + '|' + (o.emissive || '') + '|' + (o.transparent ? o.opacity : '') + '|' + (o.flat ? 1 : 0) + '|' + (o.side || '') + '|' + (o.basic ? 1 : 0);
  let m = mats.get(key);
  if (!m) {
    const p = { color };
    if (o.map) p.map = o.map;
    if (o.transparent) { p.transparent = true; p.opacity = o.opacity ?? 1; p.depthWrite = o.depthWrite ?? false; }
    if (o.side) p.side = o.side;
    if (o.basic) m = new THREE.MeshBasicMaterial(p);
    else {
      if (o.emissive) { p.emissive = o.emissive; p.emissiveIntensity = o.ei ?? 1; }
      p.flatShading = !!o.flat;
      m = new THREE.MeshLambertMaterial(p);
    }
    mats.set(key, m);
  }
  return m;
}
export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const vcMatFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const vcGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
// Leaf material: canopies dissolve (screen-door) above the player and along the line camera -> player.
export const leafFade = { uA: { value: new THREE.Vector2(1e5, 1e5) }, uB: { value: new THREE.Vector2(1e5, 1e5) }, uR: { value: 26 }, uY: { value: 0 } };
export const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true });
leafMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, leafFade);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\n  vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform vec2 uA; uniform vec2 uB; uniform float uR; uniform float uY;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  { vec2 ab = uB - uA; float tt = clamp(dot(vWP.xz - uA, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0); float dd = distance(vWP.xz, uA + ab * tt);
    float kk = smoothstep(uR * 0.5, uR, dd);
    if (vWP.y > uY + 5.0 && kk < 0.999) { float hh = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (hh > kk * kk) discard; } }`);
};

// ---------------------------------------------------------------- merged geometry builder
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const geoCache = new Map();
function cached(key, make) { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; }
export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.clone();
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    _c.set(color); _c.convertSRGBToLinear();
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }
  box(w, h, d, x, y, z, color, rx, ry, rz) { return this.add(cached('b', () => new THREE.BoxGeometry(1, 1, 1)), color, x, y, z, rx, ry, rz, w, h, d); }
  rbox(w, h, d, x, y, z, color, rx, ry, rz, rad = 0.12) {
    const r = Math.min(rad, w / 2, h / 2, d / 2) * 0.999;
    return this.add(cached(`r${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), color, x, y, z, rx, ry, rz);
  }
  cyl(rt, rb, h, x, y, z, color, rx, ry, rz, seg = 10) { return this.add(cached(`c${rt}|${rb}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg)), color, x, y, z, rx, ry, rz, 1, h, 1); }
  cone(r, h, x, y, z, color, rx, ry, rz, seg = 8) { return this.add(cached(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg)), color, x, y, z, rx, ry, rz, r, h, r); }
  sph(r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 10) { return this.add(cached(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(6, seg - 2))), color, x, y, z, 0, 0, 0, r * sx, r * sy, r * sz); }
  ico(r, x, y, z, color, sx = 1, sy = 1, sz = 1, det = 0, ry = 0) { return this.add(cached(`i${det}`, () => new THREE.IcosahedronGeometry(1, det)), color, x, y, z, 0, ry, 0, r * sx, r * sy, r * sz); }
  torus(r, t, x, y, z, color, rx, ry, rz) { return this.add(cached(`t${(t / r).toFixed(3)}`, () => new THREE.TorusGeometry(1, t / r, 6, 14)), color, x, y, z, rx, ry, rz, r, r, r); }
  geo() {
    const parts = this.parts.map((g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) o.deleteAttribute(k); return o; });
    return mergeGeometries(parts, false);
  }
  mesh(flat = false, material) {
    const m = new THREE.Mesh(this.geo(), material || (flat ? vcMatFlat : vcMat));
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

// planar UVs from world-space position, so big blocks get a fine, even texture (Roblox material look)
export function boxUV(geo, S = 8) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); if (ay > 0.5) { uv[i * 2] = x / S; uv[i * 2 + 1] = z / S; } else if (ax > 0.5) { uv[i * 2] = z / S; uv[i * 2 + 1] = y / S; } else { uv[i * 2] = x / S; uv[i * 2 + 1] = y / S; } }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
export const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export function shadowed(o, cast = true, recv = true) { o.traverse((c) => { if (c.isMesh) { c.castShadow = cast; c.receiveShadow = recv; } }); return o; }

// ---------------------------------------------------------------- GLB models
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const glbs = new Map();
export function loadGLB(name, url) {
  return new Promise((res) => loader.load(url, (g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const conv = (m) => {
        const n = new THREE.MeshLambertMaterial({ color: m.color ? m.color.clone() : 0xffffff, map: m.map || null, vertexColors: m.vertexColors });
        if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; }
        n.name = m.name; return n;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = !o.isSkinnedMesh;
    });
    glbs.set(name, g); res(g);
  }, undefined, (e) => { console.warn('model failed', name, e); res(null); }));
}
export const glb = (name) => glbs.get(name);
export function cloneGLB(name, skinned = false) {
  const g = glbs.get(name); if (!g) return null;
  return skinned ? SkeletonUtils.clone(g.scene) : g.scene.clone(true);
}
export function clipOf(name, clip) {
  const g = glbs.get(name); if (!g) return null;
  return g.animations.find((a) => a.name === clip) || g.animations.find((a) => a.name.toLowerCase().endsWith(clip.toLowerCase())) || null;
}
// give a cloned model its own tinted copies of the materials
export function tintModel(root, fn) {
  const one = (m) => { const c = m.clone(); fn(c); return c; };
  root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  return root;
}
export function disposeObj(o) { if (o.parent) o.parent.remove(o); }
