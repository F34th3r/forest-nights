// 3D models for every item. Hand-held convention: grip at the origin, handle along +Y, business end towards +Z.
import { THREE, Builder, mat, tex, cloneGLB, vcMat } from './gfx.js';
import { ITEMS } from './config.js';

const WOOD = 0x9c5a34, WOOD_D = 0x7a4326, WOOD_L = 0xc98a58, STEEL = 0xb9c0c9, STEEL_D = 0x7d858f, IRON = 0x5b6068, BLACK = 0x26282c, RED = 0xd9402e, RUST = 0x9a6a50;

const held = {
  old_axe: () => new Builder().rbox(0.32, 3.3, 0.32, 0, 1.1, 0, WOOD_D).box(0.26, 0.95, 0.5, 0, 2.45, 0.05, IRON).box(0.2, 1.15, 0.75, 0, 2.45, 0.6, RUST).box(0.12, 1.3, 0.28, 0, 2.45, 1.05, 0xc9c2b8).mesh(),
  good_axe: () => new Builder().rbox(0.32, 3.4, 0.32, 0, 1.15, 0, WOOD).box(0.34, 0.5, 0.36, 0, 0.1, 0, RED).box(0.28, 1.0, 0.5, 0, 2.5, 0.05, STEEL_D).box(0.22, 1.3, 0.8, 0, 2.5, 0.62, STEEL).box(0.12, 1.5, 0.3, 0, 2.5, 1.1, 0xe9eef4).mesh(),
  strong_axe: () => new Builder().rbox(0.36, 3.7, 0.36, 0, 1.25, 0, 0x3a2a22).box(0.4, 0.5, 0.4, 0, 0.1, 0, 0xf2b632).box(0.4, 0.3, 0.4, 0, 1.6, 0, 0xf2b632).box(0.3, 1.1, 0.5, 0, 2.7, 0.05, 0x8c2f24).box(0.24, 1.6, 0.9, 0, 2.7, 0.68, RED).box(0.24, 1.6, 0.9, 0, 2.7, -0.6, RED).box(0.12, 1.85, 0.3, 0, 2.7, 1.22, 0xf2e9df).box(0.12, 1.85, 0.3, 0, 2.7, -1.14, 0xf2e9df).mesh(),
  chainsaw: () => { const b = new Builder().rbox(0.9, 1.0, 1.5, 0, 0.5, 0.2, 0xf07c1e).rbox(0.5, 0.5, 0.9, 0, 1.15, 0.1, BLACK).box(0.28, 1.2, 0.28, 0, -0.1, -0.2, BLACK).box(0.16, 0.5, 2.6, 0, 0.5, 2.2, STEEL).box(0.2, 0.62, 0.5, 0, 0.5, 3.4, STEEL); for (let i = 0; i < 7; i++) b.box(0.22, 0.12, 0.16, 0, 0.82, 1.2 + i * 0.36, IRON).box(0.22, 0.12, 0.16, 0, 0.18, 1.2 + i * 0.36, IRON); return b.mesh(); },
  spear: () => new Builder().cyl(0.14, 0.14, 6.2, 0, 2.2, 0, WOOD, 0, 0, 0, 7).cyl(0.18, 0.18, 0.9, 0, 0.1, 0, RED, 0, 0, 0, 7).cyl(0.19, 0.19, 0.5, 0, 4.9, 0, RED, 0, 0, 0, 7).cone(0.26, 1.3, 0, 5.95, 0, 0xdfe5ec, 0, 0, 0, 4).mesh(),
  katana: () => new Builder().cyl(0.14, 0.14, 1.1, 0, 0.15, 0, BLACK, 0, 0, 0, 6).box(0.18, 0.1, 0.5, 0, 0.75, 0, 0xf2b632).box(0.08, 3.6, 0.3, 0, 2.6, 0.02, 0xe6ecf2).box(0.09, 3.6, 0.08, 0, 2.6, -0.12, STEEL_D).mesh(),
  morningstar: () => { const b = new Builder().cyl(0.16, 0.2, 2.9, 0, 1.0, 0, WOOD_D, 0, 0, 0, 7).ico(0.72, 0, 2.9, 0, IRON, 1, 1, 1, 1); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7], [0.7, -0.5, 0.5], [-0.7, -0.5, -0.5]]) b.cone(0.16, 0.5, x * 0.85, 2.9 + y * 0.85, z * 0.85, STEEL, z * 1.57, 0, -x * 1.57, 4); return b.mesh(true); },
  scythe: () => new Builder().cyl(0.13, 0.15, 6, 0, 2.2, 0, 0x6b4630, 0, 0, 0, 7).box(0.1, 0.5, 1.5, 0, 5.0, 0.7, 0x9fb3c4, 0.25).box(0.08, 0.36, 1.3, 0, 4.55, 1.9, 0xb9cddc, 0.6).box(0.06, 0.22, 0.9, 0, 3.9, 2.7, 0xd6e4ee, 0.95).mesh(),
  revolver: () => new Builder().rbox(0.3, 0.95, 0.42, 0, -0.1, -0.08, WOOD_D, 0.25).box(0.28, 0.5, 1.0, 0, 0.5, 0.25, STEEL_D).cyl(0.26, 0.26, 0.55, 0, 0.5, 0.35, STEEL, Math.PI / 2, 0, 0, 8).cyl(0.11, 0.11, 1.2, 0, 0.6, 1.3, STEEL, Math.PI / 2, 0, 0, 6).box(0.08, 0.18, 0.1, 0, 0.8, 1.8, BLACK).mesh(),
  rifle: () => new Builder().rbox(0.3, 0.7, 1.7, 0, 0.15, -0.9, WOOD, 0.12).rbox(0.28, 0.5, 2.0, 0, 0.3, 0.6, WOOD_D).cyl(0.1, 0.1, 3.0, 0, 0.5, 2.3, IRON, Math.PI / 2, 0, 0, 6).box(0.2, 0.3, 1.0, 0, 0.55, 0.2, IRON).cyl(0.13, 0.13, 1.1, 0, 0.82, 0.5, BLACK, Math.PI / 2, 0, 0, 6).box(0.2, 0.55, 0.26, 0, -0.2, 0.1, WOOD_D, 0.3).mesh(),
  shotgun: () => new Builder().rbox(0.3, 0.6, 1.3, 0, 0.2, -0.8, BLACK, 0.1).rbox(0.32, 0.55, 1.6, 0, 0.35, 0.5, 0x3b4048).cyl(0.14, 0.14, 2.4, 0, 0.5, 2.0, IRON, Math.PI / 2, 0, 0, 6).cyl(0.2, 0.2, 1.0, 0, 0.22, 1.7, 0x596270, Math.PI / 2, 0, 0, 6).box(0.22, 0.6, 0.28, 0, -0.2, 0.05, BLACK, 0.3).box(0.2, 0.14, 0.9, 0, 0.72, 0.4, 0x596270).mesh(),
  crossbow: () => new Builder().rbox(0.26, 0.4, 2.6, 0, 0.3, 0.5, WOOD).box(2.6, 0.14, 0.2, 0, 0.42, 1.6, WOOD_D).box(0.04, 0.04, 1.5, 0.9, 0.42, 0.95, 0xe8e8e8, 0, 0.72).box(0.04, 0.04, 1.5, -0.9, 0.42, 0.95, 0xe8e8e8, 0, -0.72).cyl(0.05, 0.05, 2.0, 0, 0.52, 1.0, 0xdcdcdc, Math.PI / 2, 0, 0, 5).box(0.2, 0.6, 0.24, 0, -0.15, 0, WOOD_D, 0.3).mesh(),
  kunai: () => new Builder().cyl(0.09, 0.09, 0.9, 0, 0.2, 0, BLACK, 0, 0, 0, 6).torus(0.2, 0.06, 0, -0.4, 0, IRON, 0, Math.PI / 2, 0).cone(0.28, 1.3, 0, 1.3, 0, 0xd0d6dd, 0, 0, 0, 4).mesh(),
  build_hammer: () => new Builder().cyl(0.15, 0.17, 3.2, 0, 1.1, 0, 0xc98a58, 0, 0, 0, 7).rbox(0.6, 0.6, 1.8, 0, 2.8, 0.2, 0x5b6068, 0, 0, 0, 0.08).box(0.5, 0.5, 0.6, 0, 2.8, -0.9, 0x8d939b, 0.4).box(0.36, 0.4, 0.4, 0, 0.0, 0, 0xd9402e).mesh(),
  taming_flute: () => new Builder().cyl(0.17, 0.2, 3.0, 0, 1.2, 0, 0xc98a58, 0, 0, 0, 8).cyl(0.22, 0.22, 0.3, 0, 2.75, 0, 0x7a4326, 0, 0, 0, 8).sph(0.07, 0, 0.6, 0.18, 0x3a2a1e).sph(0.07, 0, 1.0, 0.18, 0x3a2a1e).sph(0.07, 0, 1.4, 0.18, 0x3a2a1e).sph(0.07, 0, 1.8, 0.18, 0x3a2a1e).torus(0.22, 0.05, 0, 0.3, 0, 0x4fbf5a, Math.PI / 2, 0, 0).mesh(),
  old_rod: () => new Builder().cyl(0.09, 0.14, 6.4, 0, 2.6, 0.4, 0x9c6a3a, 0.18, 0, 0, 6).cyl(0.2, 0.2, 0.9, 0, 0.1, 0, 0x5a3520, 0, 0, 0, 8).cyl(0.32, 0.32, 0.3, 0.3, 0.7, 0.1, 0x8d939b, 0, 0, Math.PI / 2, 10).mesh(),
  good_rod: () => new Builder().cyl(0.08, 0.13, 7, 0, 2.9, 0.45, 0x2b3038, 0.18, 0, 0, 6).cyl(0.2, 0.2, 1.1, 0, 0.1, 0, 0xd9402e, 0, 0, 0, 8).cyl(0.36, 0.36, 0.34, 0.3, 0.8, 0.1, 0xf2b632, 0, 0, Math.PI / 2, 10).torus(0.12, 0.04, 0, 4.8, 0.95, 0xcfd6dd, 0, 0, 0).mesh(),
  iron_sword: () => new Builder().cyl(0.15, 0.15, 1.1, 0, 0.15, 0, 0x5a3520, 0, 0, 0, 6).box(1.3, 0.22, 0.4, 0, 0.8, 0, 0x8d939b).box(0.12, 3.9, 0.42, 0, 2.85, 0, 0xd8dee6).cone(0.21, 0.5, 0, 5.05, 0, 0xd8dee6, 0, 0, 0, 4).mesh(),
  war_hammer: () => new Builder().cyl(0.17, 0.2, 4.2, 0, 1.6, 0, 0x6b4630, 0, 0, 0, 7).rbox(1.0, 1.1, 2.6, 0, 3.8, 0.2, 0x5b6068, 0, 0, 0, 0.12).rbox(1.1, 1.2, 0.5, 0, 3.8, 1.5, 0x8d939b).box(0.6, 0.6, 0.6, 0, 3.8, -1.3, 0x8d939b).mesh(),
  frost_blade: () => new Builder().cyl(0.15, 0.15, 1.1, 0, 0.15, 0, 0x2b3038, 0, 0, 0, 6).box(1.4, 0.24, 0.4, 0, 0.8, 0, 0x6fb4dc).box(0.14, 4.0, 0.5, 0, 2.9, 0, 0xa8dcf4).cone(0.25, 0.6, 0, 5.2, 0, 0xd6f2ff, 0, 0, 0, 4).cone(0.2, 1.2, 0, 2.5, 0.3, 0xd6f2ff, 0.4, 0, 0, 4).mesh(),
  amber_bow: () => { const b = new Builder().cyl(0.12, 0.12, 0.9, 0, 0.4, 0, 0x5a3520, 0, 0, 0, 6); for (let i = -3; i <= 3; i++) { if (!i) continue; b.box(0.16, 0.7, 0.2, 0, 0.4 + i * 0.62, Math.abs(i) * Math.abs(i) * 0.07 - 0.1, 0x9c6a3a, -i * 0.12); } b.box(0.03, 4.2, 0.03, 0, 0.4, 0.75, 0xeeeeee).ico(0.22, 0, 0.4, -0.15, 0xffa62e); return b.mesh(); },
  fairy_wand: () => new Builder().cyl(0.08, 0.11, 3.2, 0, 1.2, 0, 0xf4ecd8, 0, 0, 0, 6).ico(0.42, 0, 3.05, 0, 0xff7ad9, 1, 1, 1, 0).torus(0.36, 0.06, 0, 3.05, 0, 0xfff2a0, Math.PI / 2, 0, 0).mesh(),
  meteor_axe: () => new Builder().rbox(0.34, 3.6, 0.34, 0, 1.2, 0, 0x2b2626).box(0.3, 1.0, 0.5, 0, 2.6, 0.05, 0x3a3232).box(0.26, 1.5, 0.95, 0, 2.6, 0.68, 0x4a4040).box(0.14, 1.7, 0.3, 0, 2.6, 1.2, 0xff8a2e).box(0.27, 0.12, 0.7, 0, 2.95, 0.6, 0xffa03e).mesh(),
  void_blade: () => new Builder().cyl(0.15, 0.15, 1.1, 0, 0.15, 0, 0x231828, 0, 0, 0, 6).box(1.5, 0.26, 0.42, 0, 0.8, 0, 0x55306a).box(0.14, 4.3, 0.5, 0, 3.0, 0.05, 0x3a2148, 0, 0, 0.04).box(0.15, 4.0, 0.12, 0, 3.0, -0.22, 0xc04aff).cone(0.25, 0.7, 0, 5.4, 0, 0x55306a, 0, 0, 0, 4).mesh(),
  void_axe: () => new Builder().rbox(0.34, 3.6, 0.34, 0, 1.2, 0, 0x231828).box(0.3, 1.0, 0.5, 0, 2.6, 0.05, 0x3a2148).box(0.26, 1.6, 1.0, 0, 2.6, 0.7, 0x55306a).box(0.14, 1.8, 0.3, 0, 2.6, 1.25, 0xc04aff).mesh(),
  frost_armor: () => armor(0xa8dcf4, 0x6fb4dc),
  void_armor: () => armor(0x3a2148, 0x231828),
  old_sack: () => sack(0xc9a36b, 0x8a6a3c, 1),
  good_sack: () => sack(0x6aa84f, 0x3f6f2c, 1.15),
  giant_sack: () => sack(0x8e5cd9, 0x5a3496, 1.35),
  old_flashlight: () => new Builder().cyl(0.24, 0.24, 1.4, 0, 0.35, 0.4, 0xd8c83a, Math.PI / 2, 0, 0, 8).cyl(0.42, 0.26, 0.5, 0, 0.35, 1.3, 0xe9dc5a, Math.PI / 2, 0, 0, 8).cyl(0.36, 0.36, 0.06, 0, 0.35, 1.56, 0xfff6c0, Math.PI / 2, 0, 0, 8).box(0.12, 0.1, 0.3, 0, 0.62, 0.5, BLACK).mesh(),
  strong_flashlight: () => new Builder().cyl(0.26, 0.26, 1.7, 0, 0.35, 0.4, 0x2d3138, Math.PI / 2, 0, 0, 8).cyl(0.55, 0.3, 0.7, 0, 0.35, 1.55, 0x444a54, Math.PI / 2, 0, 0, 8).cyl(0.48, 0.48, 0.06, 0, 0.35, 1.91, 0xfff9d6, Math.PI / 2, 0, 0, 8).cyl(0.28, 0.28, 0.14, 0, 0.35, 0.2, 0xf2b632, Math.PI / 2, 0, 0, 8).box(0.14, 0.1, 0.34, 0, 0.64, 0.6, RED).mesh(),
  leather_body: () => armor(0x8b5a2b, 0x6b4320),
  iron_body: () => armor(0xaab3bd, 0x7d858f),
  riot_shield: () => new Builder().rbox(2.2, 3.4, 0.2, 0, 0.9, 0.5, 0x2b3038, 0, 0, 0, 0.3).box(1.2, 0.5, 0.06, 0, 1.9, 0.62, 0x9fd3ea).box(1.5, 0.35, 0.06, 0, 0.6, 0.62, 0xe9eef4).mesh(),
  bandage: () => new Builder().cyl(0.45, 0.45, 0.7, 0, 0.45, 0.3, 0xf4efe6, Math.PI / 2, 0, Math.PI / 2, 10).cyl(0.18, 0.18, 0.72, 0, 0.45, 0.3, 0xd9d2c4, Math.PI / 2, 0, Math.PI / 2, 8).box(0.72, 0.12, 0.3, 0, 0.9, 0.3, RED).box(0.72, 0.3, 0.12, 0, 0.9, 0.3, RED).mesh(),
  medkit: () => new Builder().rbox(1.5, 1.05, 0.7, 0, 0.5, 0.3, 0xf3f3f1, 0, 0, 0, 0.12).box(0.5, 0.16, 0.06, 0, 0.5, 0.67, RED).box(0.16, 0.5, 0.06, 0, 0.5, 0.67, RED).box(0.5, 0.14, 0.2, 0, 1.08, 0.3, RED).mesh(),
  beanie: () => new Builder().sph(0.95, 0, 0.55, 0.3, 0x3f6fb5, 1, 0.85, 1, 10).cyl(1.0, 1.0, 0.35, 0, 0.2, 0.3, 0xf4f1ea, 0, 0, 0, 12).sph(0.32, 0, 1.45, 0.3, 0xf4f1ea).box(1.6, 0.12, 0.12, 0, 0.75, 1.15, 0xd9402e).mesh(),
  warm_coat: () => new Builder().rbox(1.9, 1.6, 0.5, 0, 0.7, 0.4, 0x8a5a34, 0, 0, 0, 0.18).rbox(2.1, 0.4, 0.6, 0, 1.55, 0.4, 0xf4ecd8, 0, 0, 0, 0.18).rbox(0.6, 1.3, 0.55, 1.2, 0.6, 0.4, 0x7a4a2c).rbox(0.6, 1.3, 0.55, -1.2, 0.6, 0.4, 0x7a4a2c).box(0.12, 1.4, 0.06, 0, 0.6, 0.68, 0x5a3520).mesh(),
  stew: () => bowl(0xb4532a, [0xe58a2e, 0xd9402e, 0x7fae3c]),
  hearty_stew: () => bowl(0x8b3a1f, [0xf2c14e, 0xd9402e, 0x9a5a34, 0x7fae3c]),
};
function fish(c, belly, s = 1, eel = 0) { const L = eel ? 2.2 : 1.4; return new Builder().sph(0.5 * s, 0, 0.45 * s, 0, c, 0.8, 0.8, L, 10).sph(0.35 * s, 0, 0.35 * s, 0.1, belly, 0.7, 0.6, L * 0.9, 8).cone(0.45 * s, 0.6 * s, 0, 0.45 * s, -0.95 * s * L / 1.4 - 0.2, c, -Math.PI / 2, 0, 0, 4).box(0.1, 0.1, 0.06, 0.2 * s, 0.6 * s, 0.6 * s * L / 1.4, 0x111111).box(0.1, 0.1, 0.06, -0.2 * s, 0.6 * s, 0.6 * s * L / 1.4, 0x111111).box(0.06, 0.4 * s, 0.4 * s, 0, 0.85 * s, 0, c).mesh(); }
function sack(c, d, s) { return new Builder().sph(0.9 * s, 0, 0.35, 0.35, c, 1, 1.1, 0.85, 8).cyl(0.3 * s, 0.42 * s, 0.4, 0, 1.3 * s, 0.35, c, 0, 0, 0, 7).torus(0.34 * s, 0.08, 0, 1.18 * s, 0.35, d, Math.PI / 2, 0, 0).box(0.5 * s, 0.4 * s, 0.06, 0.1, 0.3, 1.08 * s * 0.85, d, 0, 0, 0.2).mesh(true); }
function armor(c, d) { return new Builder().rbox(1.9, 1.5, 0.4, 0, 0.7, 0.4, c, 0, 0, 0, 0.15).rbox(1.5, 0.8, 0.42, 0, -0.3, 0.4, d, 0, 0, 0, 0.12).rbox(0.6, 0.5, 0.5, 1.15, 1.25, 0.4, d).rbox(0.6, 0.5, 0.5, -1.15, 1.25, 0.4, d).mesh(); }
function bowl(liquid, bits) {
  const b = new Builder().cyl(0.95, 0.55, 0.6, 0, 0.3, 0.3, 0xa5673d, 0, 0, 0, 10).cyl(1.0, 0.95, 0.12, 0, 0.62, 0.3, 0x8a5230, 0, 0, 0, 10).cyl(0.84, 0.84, 0.06, 0, 0.66, 0.3, liquid, 0, 0, 0, 10);
  bits.forEach((c, i) => b.box(0.24, 0.12, 0.24, Math.cos(i * 2.1) * 0.4, 0.71, 0.3 + Math.sin(i * 2.1) * 0.4, c, 0, i));
  return b.mesh();
}

let logGeo, logMats;
function logMesh(len = 5.2, r = 0.85) {
  if (!logGeo) { logGeo = new THREE.CylinderGeometry(1, 1, 1, 12); logMats = [mat(0xffffff, { map: tex.wood }), mat(0xffffff, { map: tex.ring }), mat(0xffffff, { map: tex.ring })]; }
  const m = new THREE.Mesh(logGeo, logMats); m.scale.set(r, len, r); m.rotation.z = Math.PI / 2; m.position.y = r; m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
export { logMesh };

function meat(c, fat, s = 1, bone = false) {
  const b = new Builder().rbox(1.3 * s, 0.4 * s, 0.95 * s, 0, 0.22 * s, 0, c, 0, 0.3, 0, 0.16).rbox(0.5 * s, 0.42 * s, 0.4 * s, 0.25 * s, 0.22 * s, 0.1 * s, fat, 0, 0.3, 0, 0.12);
  if (bone) for (let i = -1; i <= 1; i++) b.cyl(0.07 * s, 0.07 * s, 1.5 * s, i * 0.36 * s, 0.3 * s, 0, 0xf1ead9, Math.PI / 2, 0.3, 0, 5);
  return b.mesh();
}
function glbFit(name, size, yrot = 0) {
  const o = cloneGLB(name); if (!o) return new Builder().sph(size / 2, 0, size / 2, 0, 0xff8833).mesh();
  const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()); const k = size / Math.max(s.x, s.y, s.z);
  o.scale.setScalar(k); o.position.y = -box.min.y * k; o.rotation.y = yrot;
  o.traverse((c) => { if (c.isMesh) { c.castShadow = true; } });
  const g = new THREE.Group(); g.add(o); return g;
}
function crystal(c, c2, s = 1) { return new Builder().cone(0.45 * s, 1.5 * s, 0, 0.85 * s, 0, c, 0, 0, 0, 5).cone(0.45 * s, 0.5 * s, 0, -0.15 * s + 0.25, 0, c2, Math.PI, 0, 0, 5).cone(0.25 * s, 0.9 * s, 0.4 * s, 0.5 * s, 0.1, c2, 0, 0, -0.4, 5).cone(0.22 * s, 0.8 * s, -0.35 * s, 0.45 * s, -0.1, c, 0, 0, 0.45, 5).mesh(true); }
function pelt(c, c2, s = 1) { return new Builder().rbox(2.2 * s, 0.14, 1.5 * s, 0, 0.08, 0, c, 0, 0, 0, 0.06).rbox(0.6 * s, 0.14, 0.6 * s, 1.2 * s, 0.08, 0.7 * s, c, 0, 0.6).rbox(0.6 * s, 0.14, 0.6 * s, -1.2 * s, 0.08, 0.7 * s, c, 0, -0.6).rbox(0.6 * s, 0.14, 0.6 * s, 1.2 * s, 0.08, -0.7 * s, c, 0, -0.6).rbox(0.6 * s, 0.14, 0.6 * s, -1.2 * s, 0.08, -0.7 * s, c, 0, 0.6).rbox(1.2 * s, 0.16, 0.7 * s, 0, 0.1, 0, c2, 0, 0, 0, 0.06).mesh(); }
function ammoBox(c, label) { return new Builder().rbox(1.1, 0.7, 0.8, 0, 0.35, 0, c, 0, 0, 0, 0.08).box(1.12, 0.2, 0.82, 0, 0.5, 0, label).cyl(0.09, 0.09, 0.4, -0.25, 0.85, 0, 0xe0b040, 0, 0, 0, 6).cyl(0.09, 0.09, 0.4, 0, 0.85, 0.1, 0xe0b040, 0, 0, 0, 6).cyl(0.09, 0.09, 0.4, 0.25, 0.85, -0.05, 0xe0b040, 0, 0, 0, 6).mesh(); }

const world = {
  log: () => logMesh(),
  sapling: () => new Builder().cyl(0.09, 0.13, 1.5, 0, 0.75, 0, 0x7a4f2b, 0, 0, 0.1, 5).ico(0.42, 0.25, 1.5, 0, 0x4fbf3c, 1.2, 0.6, 0.9).ico(0.36, -0.3, 1.25, 0.1, 0x3da832, 1.2, 0.6, 0.9).ico(0.3, 0, 1.75, -0.1, 0x62cf48, 1, 0.7, 1).mesh(true),
  coal: () => new Builder().ico(0.8, 0, 0.6, 0, 0x1d1b1e, 1.15, 0.8, 0.95, 0, 0.4).ico(0.5, 0.5, 0.55, 0.3, 0x2a272b, 1, 0.9, 1, 0, 1).ico(0.4, -0.5, 0.4, -0.2, 0x151416, 1, 0.9, 1, 0, 2).box(0.2, 0.06, 0.2, 0.2, 1.05, 0.1, 0x5a3030, 0, 0.5).mesh(true),
  chair: () => { const b = new Builder().rbox(1.7, 0.2, 1.7, 0, 1.6, 0, WOOD_L).rbox(1.7, 1.9, 0.2, 0, 2.6, -0.75, WOOD); for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) b.box(0.22, 1.6, 0.22, x, 0.8, z, WOOD_D); return b.mesh(); },
  canister: () => new Builder().rbox(1.3, 1.7, 0.75, 0, 0.85, 0, 0xd9402e, 0, 0, 0, 0.14).box(0.9, 0.9, 0.06, 0, 0.85, 0.39, 0xb5301f).box(0.6, 0.12, 0.2, 0, 1.85, 0, BLACK).cyl(0.14, 0.14, 0.35, 0.42, 1.85, 0, 0xf2b632, 0, 0, 0, 6).mesh(),
  oil: () => new Builder().cyl(0.95, 0.95, 2.4, 0, 1.2, 0, 0x2f3b46, 0, 0, 0, 12).cyl(0.99, 0.99, 0.2, 0, 0.7, 0, 0xf2b632, 0, 0, 0, 12).cyl(0.99, 0.99, 0.2, 0, 1.7, 0, 0xf2b632, 0, 0, 0, 12).cyl(0.2, 0.2, 0.1, 0.45, 2.42, 0.2, BLACK, 0, 0, 0, 6).mesh(),
  biofuel: () => new Builder().cyl(0.55, 0.55, 1.2, 0, 0.6, 0, 0x6fd44a, 0, 0, 0, 8).cyl(0.3, 0.45, 0.3, 0, 1.3, 0, 0xcfe8c0, 0, 0, 0, 8).cyl(0.34, 0.34, 0.18, 0, 1.5, 0, 0x3f6f2c, 0, 0, 0, 8).box(0.7, 0.4, 0.04, 0, 0.6, 0.56, 0xf3f3f1).mesh(),
  berry: () => new Builder().sph(0.32, 0, 0.32, 0, 0xd9304a).sph(0.28, 0.4, 0.28, 0.15, 0xc22240).sph(0.26, 0.15, 0.3, -0.38, 0xe2405a).box(0.3, 0.05, 0.2, 0.1, 0.62, 0, 0x3da832, 0, 0.4, 0.2).mesh(),
  carrot: () => { const g = glbFit('carrot', 1.9); g.children[0].rotation.z = 1.35; g.children[0].position.y = 0.35; return g; },
  apple: () => glbFit('apple', 1.0),
  pumpkin: () => glbFit('pumpkin', 1.8),
  cake: () => glbFit('cake', 1.7),
  morsel: () => meat(0xe0707a, 0xf3c6c0, 0.7),
  cooked_morsel: () => meat(0x8a4a26, 0xb5733f, 0.7),
  steak: () => meat(0xc8323c, 0xf6dcd4, 1.0),
  cooked_steak: () => meat(0x7a3a1c, 0xa9652f, 1.0),
  ribs: () => meat(0xb82e3a, 0xf0d0c8, 1.25, true),
  cooked_ribs: () => meat(0x6f3418, 0x9c5a2a, 1.25, true),
  bolt: () => new Builder().cyl(0.38, 0.38, 0.28, 0, 0.14, 0, STEEL_D, 0, 0, 0, 6).cyl(0.17, 0.17, 1.0, 0, 0.7, 0, STEEL, 0, 0, 0, 6).torus(0.19, 0.05, 0, 0.6, 0, STEEL_D, Math.PI / 2).torus(0.19, 0.05, 0, 0.85, 0, STEEL_D, Math.PI / 2).mesh(),
  sheet_metal: () => new Builder().box(2.0, 0.1, 1.5, 0, 0.1, 0, 0xa9b1ba, 0, 0.2, 0.04).box(0.25, 0.11, 1.5, -0.5, 0.11, 0, 0x8d959e, 0, 0.2, 0.04).box(0.25, 0.11, 1.5, 0.45, 0.11, 0.1, 0x8d959e, 0, 0.2, 0.04).box(0.4, 0.12, 0.3, 0.7, 0.12, -0.5, RUST, 0, 0.2).mesh(),
  broken_fan: () => { const b = new Builder().cyl(0.6, 0.75, 0.2, 0, 0.1, 0, 0x4a5058, 0, 0, 0, 8).cyl(0.1, 0.1, 1.4, 0, 0.8, 0, 0x4a5058, 0, 0, 0, 6).torus(0.8, 0.07, 0, 1.6, 0.1, 0xcfd6dd, 0, 0, 0).cyl(0.2, 0.2, 0.3, 0, 1.6, 0.1, 0x4a5058, Math.PI / 2, 0, 0, 6); for (let i = 0; i < 3; i++) b.box(0.3, 0.7, 0.05, Math.sin(i * 2.1) * 0.4, 1.6 + Math.cos(i * 2.1) * 0.4, 0.14, 0x7fb6d9, 0, 0, -i * 2.1); return b.mesh(); },
  old_radio: () => new Builder().rbox(1.8, 1.1, 0.7, 0, 0.55, 0, 0x8b5a2b, 0, 0, 0, 0.1).cyl(0.34, 0.34, 0.08, -0.45, 0.55, 0.36, 0x2b2b2b, Math.PI / 2, 0, 0, 8).box(0.6, 0.3, 0.06, 0.45, 0.72, 0.36, 0xe9dcae).cyl(0.1, 0.1, 0.1, 0.3, 0.32, 0.38, 0xd0d0d0, Math.PI / 2, 0, 0, 6).cyl(0.1, 0.1, 0.1, 0.62, 0.32, 0.38, 0xd0d0d0, Math.PI / 2, 0, 0, 6).cyl(0.03, 0.03, 1.2, 0.7, 1.6, 0, 0xc0c0c0, 0, 0, -0.3, 4).mesh(),
  tyre: () => new Builder().torus(0.8, 0.38, 0, 0.38, 0, 0x1f2023, Math.PI / 2, 0, 0).cyl(0.45, 0.45, 0.3, 0, 0.38, 0, 0x8d959e, 0, 0, 0, 8).mesh(),
  metal_chair: () => { const b = new Builder().rbox(1.6, 0.14, 1.6, 0, 1.5, 0, 0x9aa3ad).rbox(1.6, 1.5, 0.14, 0, 2.4, -0.75, 0x7d858f); for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) b.cyl(0.08, 0.08, 1.5, x, 0.75, z, 0xcfd6dd, 0, 0, 0, 5); return b.mesh(); },
  microwave: () => new Builder().rbox(2.0, 1.2, 1.3, 0, 0.6, 0, 0xe2e2de, 0, 0, 0, 0.1).box(1.2, 0.8, 0.06, -0.3, 0.6, 0.66, 0x23262b).box(0.4, 0.8, 0.06, 0.7, 0.6, 0.66, 0x9aa3ad).box(0.2, 0.1, 0.08, 0.7, 0.8, 0.68, 0x6fd44a).box(0.5, 0.3, 0.05, -0.5, 0.75, 0.69, 0x4a5058, 0, 0, 0.5).mesh(),
  washer: () => new Builder().rbox(2.0, 2.3, 1.9, 0, 1.15, 0, 0xeeeeea, 0, 0, 0, 0.12).cyl(0.65, 0.65, 0.1, 0, 1.0, 0.96, 0x4a5058, Math.PI / 2, 0, 0, 12).cyl(0.48, 0.48, 0.12, 0, 1.0, 0.97, 0x8fc7e8, Math.PI / 2, 0, 0, 12).box(1.7, 0.3, 0.06, 0, 2.0, 0.96, 0xb9c0c9).cyl(0.1, 0.1, 0.1, 0.6, 2.0, 0.99, RED, Math.PI / 2, 0, 0, 6).mesh(),
  engine: () => { const b = new Builder().rbox(2.2, 1.3, 1.5, 0, 0.75, 0, 0x555b63, 0, 0, 0, 0.1).rbox(1.9, 0.5, 1.1, 0, 1.6, 0, 0x7d858f).cyl(0.5, 0.5, 0.25, 1.2, 0.8, 0, 0x2b2b2b, 0, 0, Math.PI / 2, 8).box(0.3, 0.3, 0.3, -1.1, 1.0, 0.4, RUST); for (let i = 0; i < 4; i++) b.cyl(0.14, 0.14, 0.35, -0.7 + i * 0.47, 1.95, 0, 0xcfd6dd, 0, 0, 0, 6); return b.mesh(); },
  cultist_gem: () => crystal(0xe0263c, 0x9c1428, 1),
  forest_gem: () => crystal(0x3fd96a, 0x1f9a48, 1.3),
  diamond: () => new Builder().cone(0.7, 0.9, 0, 0.45, 0, 0x4ab8ff, Math.PI, 0, 0, 6).cone(0.7, 0.45, 0, 1.12, 0, 0x8fd6ff, 0, 0, 0, 6).mesh(true),
  coin: () => new Builder().cyl(0.62, 0.62, 0.18, 0, 0.12, 0, 0xc9a63a, 0, 0, 0, 12).cyl(0.48, 0.48, 0.2, 0, 0.13, 0, 0x7fa83a, 0, 0, 0, 10).box(0.2, 0.21, 0.5, 0, 0.14, 0, 0xe2c25a).mesh(),
  coin_pile: () => { const b = new Builder(); for (let i = 0; i < 7; i++) { const a = i * 2.1, r = i ? 0.55 : 0; b.cyl(0.55, 0.55, 0.16, Math.cos(a) * r, 0.1 + (i % 3) * 0.17 + (i ? 0 : 0.35), Math.sin(a) * r, i % 2 ? 0xc9a63a : 0xb8962e, (i % 3) * 0.2, 0, (i % 2) * 0.25, 12).cyl(0.42, 0.42, 0.17, Math.cos(a) * r, 0.11 + (i % 3) * 0.17 + (i ? 0 : 0.35), Math.sin(a) * r, 0x7fa83a, (i % 3) * 0.2, 0, (i % 2) * 0.25, 10); } return b.mesh(); },
  bunny_foot: () => new Builder().rbox(0.5, 0.4, 1.1, 0, 0.2, 0, 0xf4f1ea, 0, 0, 0, 0.18).rbox(0.56, 0.3, 0.4, 0, 0.18, 0.45, 0xf7c6c0, 0, 0, 0, 0.14).torus(0.2, 0.05, 0, 0.3, -0.6, 0xe0b040, 0, 0, 0).mesh(),
  wolf_pelt: () => pelt(0x8d939b, 0x6d737b),
  alpha_pelt: () => pelt(0x3a3d45, 0x25272d, 1.15),
  bear_pelt: () => pelt(0x6b4226, 0x4f2f1a, 1.35),
  frost_crystal: () => crystal(0xa8dcf4, 0x6fb4dc, 0.9),
  perch: () => fish(0x7fae3c, 0xd9c24a, 0.8), trout: () => fish(0x8a9aa8, 0xe08a9a, 1), salmon: () => fish(0xd9806a, 0xf0c0a8, 1.15), eel: () => fish(0x3a4a2a, 0x5a6a3a, 1.2, 1), frost_fish: () => fish(0xa8dcf4, 0xe6f6ff, 1), golden_fish: () => fish(0xf2c94c, 0xfff2a0, 1),
  cooked_perch: () => fish(0x9a5a2a, 0xc98a4a, 0.8), cooked_trout: () => fish(0x8a4a26, 0xc98a4a, 1), cooked_salmon: () => fish(0xb0603a, 0xd99a6a, 1.15), cooked_eel: () => fish(0x5a3a1e, 0x8a5a2a, 1.2, 1), cooked_frost_fish: () => fish(0x8a6a5a, 0xc9a48a, 1),
  old_boot: () => new Builder().rbox(0.9, 1.6, 1.0, 0, 0.8, -0.3, 0x5a3520, 0, 0, 0, 0.2).rbox(0.95, 0.7, 2.0, 0, 0.35, 0.3, 0x4a2a18, 0, 0, 0, 0.25).box(1.0, 0.2, 2.1, 0, 0.1, 0.3, 0x2b2b2b).mesh(),
  anvil_front: () => new Builder().box(1.6, 1.0, 1.4, 0, 1.4, 0, 0x4a5058).cone(0.7, 1.8, 0, 1.4, 1.5, 0x5b6068, Math.PI / 2, 0, 0, 6).box(1.2, 0.9, 1.2, 0, 0.45, 0, 0x3b3f47).mesh(),
  anvil_back: () => new Builder().box(1.8, 1.0, 1.6, 0, 1.4, 0, 0x4a5058).box(1.0, 0.6, 1.2, 0, 1.4, -1.2, 0x5b6068).box(1.2, 0.9, 1.2, 0, 0.45, 0, 0x3b3f47).mesh(),
  anvil_base: () => new Builder().cyl(1.4, 1.8, 0.6, 0, 0.3, 0, 0x3b3f47, 0, 0, 0, 8).cyl(0.7, 1.0, 1.2, 0, 1.1, 0, 0x4a5058, 0, 0, 0, 8).mesh(),
  owl_feather: () => new Builder().box(0.08, 2.6, 0.06, 0, 1.3, 0, 0xe8e2d8, 0, 0, 0.15).box(0.9, 2.0, 0.05, 0.15, 1.5, 0, 0xb8a28a, 0, 0, 0.15).box(0.6, 1.2, 0.06, 0.12, 1.6, 0, 0x8a6a4a, 0, 0, 0.15).mesh(),
  ammo_arrow: () => { const b = new Builder(); for (let i = 0; i < 5; i++) b.cyl(0.05, 0.05, 2.6, -0.4 + i * 0.2, 0.2, 0, 0x9c6a3a, Math.PI / 2, 0, 0, 5).cone(0.1, 0.3, -0.4 + i * 0.2, 0.2, 1.4, 0xcfd6dd, Math.PI / 2, 0, 0, 4).box(0.02, 0.2, 0.4, -0.4 + i * 0.2, 0.3, -1.1, 0xd9402e); return b.mesh(); },
  amber: () => new Builder().ico(0.6, 0, 0.5, 0, 0xffa62e, 1, 1.25, 0.9, 0).ico(0.38, 0.5, 0.35, 0.2, 0xffc04a, 1, 1.1, 1, 0).mesh(true),
  iron_ore: () => new Builder().ico(0.75, 0, 0.6, 0, 0x6f6a74, 1.2, 0.85, 1, 0, 0.5).box(0.3, 0.2, 0.25, 0.35, 1.05, 0.3, 0xd98a4a, 0.4, 0.3).box(0.25, 0.2, 0.25, -0.4, 0.8, 0.45, 0xe0a060, 0.2, 0.8).box(0.25, 0.2, 0.2, 0.1, 0.9, -0.5, 0xcfd6dd, 0.5).mesh(true),
  void_shard: () => crystal(0xc04aff, 0x6a2ab0, 0.85),
  fairy_dust: () => new Builder().cyl(0.45, 0.45, 0.9, 0, 0.45, 0, 0xffc6f0, 0, 0, 0, 10).cyl(0.3, 0.3, 0.3, 0, 1.05, 0, 0xb9875a, 0, 0, 0, 8).sph(0.2, 0.15, 0.5, 0.3, 0xffffff).sph(0.15, -0.2, 0.7, 0.32, 0xfff2a0).mesh(),
  meteor_shard: () => new Builder().ico(0.8, 0, 0.6, 0, 0x2b2626, 1.2, 0.8, 1, 0, 0.3).box(0.6, 0.08, 0.1, 0.1, 1.0, 0.5, 0xff7a1e, 0.3, 0.5).box(0.08, 0.5, 0.1, -0.4, 0.8, 0.55, 0xffa03e, 0, 0.3, 0.4).ico(0.45, 0.7, 0.4, -0.3, 0x3a3232, 1, 0.9, 1, 0, 1).mesh(true),
  plank: () => new Builder().box(4.2, 0.28, 0.9, 0, 0.14, 0, 0xc98a58, 0, 0.05).box(4.2, 0.28, 0.9, 0.1, 0.42, 0.25, 0xd9a06a, 0, -0.08).box(4.2, 0.28, 0.9, -0.05, 0.7, -0.1, 0xb98450, 0, 0.12).mesh(),
  fox_pelt: () => pelt(0xf4f1ea, 0xd9d4ca, 0.9),
  polar_pelt: () => pelt(0xeeeade, 0xd8d2c2, 1.4),
  jaguar_pelt: () => pelt(0xd99a3a, 0x8a5a1e, 1.05),
  ammo_revolver: () => ammoBox(0xc98a3a, 0xf3e3b0),
  ammo_rifle: () => ammoBox(0x4f7a3a, 0xf3e3b0),
  ammo_shotgun: () => ammoBox(0xb5301f, 0xf3e3b0),
  ammo_bolt: () => ammoBox(0x5a4a8a, 0xf3e3b0),
};

const protoHeld = new Map(), protoWorld = new Map();
function cloneShare(o) { return o.clone(true); } // geometry + materials are shared between clones
export function heldModel(id) {
  if (!held[id]) return null;
  let p = protoHeld.get(id); if (!p) { p = held[id](); protoHeld.set(id, p); }
  return cloneShare(p);
}
// model lying on the ground
export function itemModel(id) {
  let p = protoWorld.get(id);
  if (!p) {
    if (world[id]) p = world[id]();
    else if (held[id]) {
      const h = held[id](); const g = new THREE.Group();
      const def = ITEMS[id];
      if (['sack', 'heal', 'armor'].includes(def.kind) || id.includes('stew')) { g.add(h); const b = new THREE.Box3().setFromObject(h); h.position.y = -b.min.y; h.position.z = -(b.min.z + b.max.z) / 2; }
      else { h.rotation.z = Math.PI / 2; h.rotation.y = 0; g.add(h); const b = new THREE.Box3().setFromObject(g); h.position.y -= b.min.y; h.position.x -= (b.min.x + b.max.x) / 2; }
      p = g;
    } else p = new Builder().box(1, 1, 1, 0, 0.5, 0, 0xff00ff).mesh();
    protoWorld.set(id, p);
  }
  return cloneShare(p);
}
export const hasHeld = (id) => !!held[id];
export const allItemIds = () => Object.keys(ITEMS);
