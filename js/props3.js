// Building pieces and furniture (all original, built from primitives). Grid: building pieces are 10 studs wide.
import { THREE, Builder, tex } from './gfx.js';

const WD = 0x9c5a34, WDD = 0x7a4326, WDL = 0xc98a58, PL = 0xb98450, ST = 0x9a97a0, IRON = 0x5b6068, CLOTH = [0xd9402e, 0x3f6fb5, 0x4f9a4a, 0xf2c94c, 0x8e5cd9];
const glow = (c, s = 6) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: c, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.set(s, s, 1); return m; };
const lamp = (b, x, y, z, c = 0xffd27a, s = 0.7) => b.box(s, s, s, x, y, z, c);

// [w, d, h] collision box, or a list of [w, d, h, localX, localZ, y0] boxes. null = walk through.
export const BOX3 = {
  wood_floor: [10, 10, 0.6], wood_wall: [10, 1, 9], wall_window: [10, 1, 9], wall_door: [[3.5, 1, 9, -3.25, 0], [3.5, 1, 9, 3.25, 0], [3, 1, 2, 0, 0, 7]], fence: [10, 0.6, 3.4], fence_gate: [[0.8, 0.8, 4, -4.6, 0], [0.8, 0.8, 4, 4.6, 0]], pillar: [1.6, 1.6, 9],
  stairs: [[6, 2.5, 1.4, 0, 3.75], [6, 2.5, 2.8, 0, 1.25], [6, 2.5, 4.2, 0, -1.25], [6, 2.5, 5.6, 0, -3.75]], platform: [10, 10, 5.6], roof: null,
  table: [6, 3.6, 3], f_chair: [2, 2, 2.4], sofa: [7, 3, 2.6], armchair: [3.4, 3.2, 2.6], bookshelf: [6, 2, 8], rug: null, floor_lamp: [1.2, 1.2, 7], plant_pot: [2, 2, 3], painting: null,
  picnic_table: [7, 6, 2.8], stool: [1.6, 1.6, 1.8], hammock: [9, 2, 3], bunk_bed: [5, 9, 7], wardrobe: [5, 2.4, 8], fridge: [3, 3, 7], stove: [3.4, 3, 3.4], tv: [4, 2, 4],
  trophy: null, bear_rug: null, snowman_f: [4, 4, 9], scarecrow: [1.2, 1.2, 8], banner: [1, 1, 10], mailbox: [1, 1, 4], lantern_post: [1, 1, 9], fairy_lights: null, pumpkin_lantern: [2, 2, 2],
  sign_post: [1, 1, 5], totem: [2.4, 2.4, 10], bench_f: [6, 2, 2.4], statue: [3.4, 3.4, 9], fountain: [6, 6, 2.4], clock: [2, 2, 9], piano: [6, 3, 4.5], flower_bed: [6, 3, 1.2], barrel_f: [2.4, 2.4, 3.6], crate_f: [3, 3, 3],
};
export const LIGHTS3 = { floor_lamp: [0, 6.6, 0, 0xffd27a], lantern_post: [1.3, 7.6, 0, 0xffb050], fairy_lights: [0, 5.5, 0, 0xff9adf], pumpkin_lantern: [0, 1.2, 0, 0xff8a2e], stove: [0, 2.2, 1.6, 0xff6a1e], tv: [0, 2.6, 0.6, 0x9fd8ff] };

export function makeBuild3(id) {
  const b = new Builder();
  switch (id) {
    // ---- building
    case 'wood_floor': for (let i = 0; i < 5; i++) b.box(2, 0.6, 10, -4 + i * 2, 0.3, 0, i % 2 ? PL : WDL); b.box(10.2, 0.1, 0.2, 0, 0.62, -4.95, WDD).box(10.2, 0.1, 0.2, 0, 0.62, 4.95, WDD); break;
    case 'wood_wall': case 'wall_window': {
      for (let i = 0; i < 5; i++) b.box(10, 1.7, 0.9, 0, 0.9 + i * 1.8, 0, i % 2 ? WD : WDL);
      b.box(0.8, 9.2, 1.1, -5, 4.6, 0, WDD).box(0.8, 9.2, 1.1, 5, 4.6, 0, WDD);
      if (id === 'wall_window') b.box(3.6, 2.8, 1.0, 0, 5, 0, 0x9fd3ea).box(4.2, 0.4, 1.2, 0, 3.4, 0, WDD).box(4.2, 0.4, 1.2, 0, 6.6, 0, WDD).box(0.3, 3, 1.2, 0, 5, 0, WDD);
      break;
    }
    case 'wall_door': for (const x of [-3.25, 3.25]) for (let i = 0; i < 5; i++) b.box(3.5, 1.7, 0.9, x, 0.9 + i * 1.8, 0, i % 2 ? WD : WDL); b.box(3, 2, 0.9, 0, 8, 0, WD).box(0.6, 7, 1.1, -1.5, 3.5, 0, WDD).box(0.6, 7, 1.1, 1.5, 3.5, 0, WDD).box(0.8, 9.2, 1.1, -5, 4.6, 0, WDD).box(0.8, 9.2, 1.1, 5, 4.6, 0, WDD); break;
    case 'fence': for (let i = 0; i < 6; i++) b.box(0.6, 3.6, 0.6, -5 + i * 2, 1.8, 0, WDD).cone(0.45, 0.8, -5 + i * 2, 3.9, 0, WDD, 0, 0, 0, 4); b.box(10.4, 0.4, 0.3, 0, 1.2, 0.3, WD).box(10.4, 0.4, 0.3, 0, 2.6, 0.3, WD); break;
    case 'fence_gate': b.box(0.8, 4.2, 0.8, -4.6, 2.1, 0, WDD).box(0.8, 4.2, 0.8, 4.6, 2.1, 0, WDD).box(10, 0.5, 0.5, 0, 4.4, 0, WD).box(3.6, 0.3, 0.3, -2.5, 1.4, 1.5, WD, 0, 0.9).box(3.6, 0.3, 0.3, 2.5, 1.4, 1.5, WD, 0, -0.9); break;
    case 'pillar': b.box(1.6, 9, 1.6, 0, 4.5, 0, ST).box(2.2, 0.6, 2.2, 0, 0.3, 0, 0x8a8790).box(2.2, 0.6, 2.2, 0, 8.9, 0, 0x8a8790); break;
    case 'stairs': for (let i = 0; i < 4; i++) b.box(6, 1.4 * (i + 1), 2.5, 0, 0.7 * (i + 1), 3.75 - i * 2.5, i % 2 ? WD : WDL); break;
    case 'platform': b.box(10, 5.6, 10, 0, 2.8, 0, WD).box(10.3, 0.4, 10.3, 0, 5.6, 0, WDL); for (const [x, z] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) b.box(0.9, 5.4, 0.9, x, 2.7, z, WDD); break;
    case 'roof': { const rl = Math.hypot(5.5, 2.6), ra = Math.atan2(2.6, 5.5); b.box(rl, 0.4, 10.6, -2.75, 10.4, 0, 0x5a4037, 0, 0, ra).box(rl, 0.4, 10.6, 2.75, 10.4, 0, 0x5a4037, 0, 0, -ra).box(0.5, 0.5, 10.8, 0, 11.7, 0, WDD); break; }
    // ---- furniture
    case 'table': b.rbox(6, 0.4, 3.6, 0, 2.8, 0, WDL, 0, 0, 0, 0.1); for (const [x, z] of [[-2.6, -1.4], [2.6, -1.4], [-2.6, 1.4], [2.6, 1.4]]) b.box(0.4, 2.6, 0.4, x, 1.3, z, WDD); b.cyl(0.4, 0.4, 0.6, 1.2, 3.3, 0.4, 0xf3f3f1, 0, 0, 0, 8).box(1.6, 0.1, 1.1, -1.2, 3.05, -0.3, 0xf4f1ea); break;
    case 'f_chair': b.rbox(2, 0.3, 2, 0, 1.6, 0, WDL).rbox(2, 2.2, 0.3, 0, 2.8, -0.85, WD); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) b.box(0.28, 1.6, 0.28, x, 0.8, z, WDD); break;
    case 'sofa': b.rbox(7, 1.4, 3, 0, 1.2, 0, CLOTH[1], 0, 0, 0, 0.3).rbox(7, 2.2, 0.9, 0, 2.4, -1.1, CLOTH[1], 0, 0, 0, 0.3).rbox(0.9, 1.6, 3, -3.4, 2.0, 0, 0x2f5a95, 0, 0, 0, 0.3).rbox(0.9, 1.6, 3, 3.4, 2.0, 0, 0x2f5a95, 0, 0, 0, 0.3).rbox(2.8, 0.5, 2.2, -1.6, 2.1, 0.2, 0x4f7fc5, 0, 0, 0, 0.2).rbox(2.8, 0.5, 2.2, 1.6, 2.1, 0.2, 0x4f7fc5, 0, 0, 0, 0.2); break;
    case 'armchair': b.rbox(3.4, 1.4, 3.2, 0, 1.2, 0, CLOTH[0], 0, 0, 0, 0.3).rbox(3.4, 2.4, 0.9, 0, 2.5, -1.2, CLOTH[0], 0, 0, 0, 0.3).rbox(0.8, 1.6, 3.2, -1.5, 2.0, 0, 0xb5301f, 0, 0, 0, 0.3).rbox(0.8, 1.6, 3.2, 1.5, 2.0, 0, 0xb5301f, 0, 0, 0, 0.3); break;
    case 'bookshelf': b.box(6, 8, 2, 0, 4, 0, WDD); for (let i = 0; i < 4; i++) { b.box(5.6, 0.3, 1.8, 0, 0.6 + i * 2, 0.1, WD); for (let k = 0; k < 8; k++) b.box(0.5, 1.3 + (k % 3) * 0.2, 1.4, -2.4 + k * 0.66, 1.4 + i * 2, 0.2, CLOTH[(k + i) % 5]); } break;
    case 'rug': b.rbox(8, 0.12, 5.5, 0, 0.06, 0, 0xb5301f, 0, 0, 0, 0.05).rbox(7, 0.14, 4.5, 0, 0.07, 0, 0xf2c94c, 0, 0, 0, 0.05).rbox(5.6, 0.16, 3.1, 0, 0.08, 0, 0x8a3b2a, 0, 0, 0, 0.05); break;
    case 'floor_lamp': b.cyl(0.9, 1.1, 0.3, 0, 0.15, 0, IRON, 0, 0, 0, 10).cyl(0.12, 0.12, 6, 0, 3.2, 0, IRON, 0, 0, 0, 6).cyl(0.7, 1.3, 1.4, 0, 6.6, 0, 0xf2e2b8, 0, 0, 0, 10); lamp(b, 0, 6.1, 0, 0xffe6a0, 0.5); break;
    case 'plant_pot': b.cyl(0.9, 0.7, 1.4, 0, 0.7, 0, 0xc06a3a, 0, 0, 0, 10).cyl(0.95, 0.95, 0.2, 0, 1.4, 0, 0xa0552a, 0, 0, 0, 10).ico(1.1, 0, 2.3, 0, 0x3fa04a, 1, 1.1, 1).ico(0.7, 0.5, 2.9, 0.2, 0x4fbf5a, 1, 1, 1).ico(0.6, -0.5, 2.7, -0.3, 0x2f8a3a, 1, 1, 1); break;
    case 'painting': b.box(4.4, 3.2, 0.3, 0, 4, 0, WDD).box(3.8, 2.6, 0.32, 0, 4, 0.02, 0x7fb6d9).box(3.8, 1, 0.34, 0, 3.2, 0.03, 0x4f9a4a).ico(0.5, 1, 4.6, 0.2, 0xf2c94c).box(0.15, 4, 0.15, -1.6, 2, -0.3, WDD, -0.25).box(0.15, 4, 0.15, 1.6, 2, -0.3, WDD, -0.25); break;
    case 'picnic_table': b.box(7, 0.4, 3, 0, 2.6, 0, WDL).box(7, 0.3, 1.2, 0, 1.4, 2.4, WD).box(7, 0.3, 1.2, 0, 1.4, -2.4, WD); for (const x of [-2.8, 2.8]) b.box(0.4, 3.2, 0.4, x, 1.4, 1.2, WDD, 0.55).box(0.4, 3.2, 0.4, x, 1.4, -1.2, WDD, -0.55); b.box(1.6, 0.1, 1, 1.5, 2.85, 0, 0xd9402e).box(1, 0.1, 1.6, 1.5, 2.86, 0, 0xf4f1ea); break;
    case 'stool': b.cyl(0.8, 0.8, 0.3, 0, 1.7, 0, WDL, 0, 0, 0, 10); for (let i = 0; i < 3; i++) { const a = i * 2.1; b.box(0.22, 1.7, 0.22, Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5, WDD); } break;
    case 'hammock': b.box(0.5, 4, 0.5, -4.4, 2, 0, WDD).box(0.5, 4, 0.5, 4.4, 2, 0, WDD).box(7.6, 0.2, 2, 0, 2.2, 0, 0xf2c94c, 0, 0, 0).box(7.6, 0.22, 0.4, 0, 2.3, 0.6, 0xd9402e).box(7.6, 0.22, 0.4, 0, 2.3, -0.6, 0xd9402e).box(1.6, 0.5, 1.4, -3, 2.5, 0, 0xf4f1ea); break;
    case 'bunk_bed': for (const y of [1.4, 5]) b.rbox(5, 0.8, 9, 0, y, 0, WD).rbox(4.6, 0.6, 8.4, 0, y + 0.6, 0, y > 2 ? CLOTH[2] : CLOTH[1], 0, 0, 0, 0.2).rbox(3, 0.5, 1.6, 0, y + 1.1, -3.4, 0xf4f1ea, 0, 0, 0, 0.2); for (const [x, z] of [[-2.4, -4.4], [2.4, -4.4], [-2.4, 4.4], [2.4, 4.4]]) b.box(0.5, 7.2, 0.5, x, 3.6, z, WDD); for (let i = 0; i < 4; i++) b.box(1.8, 0.2, 0.2, 1.2, 1.8 + i * 0.9, 4.6, WDD); break;
    case 'wardrobe': b.rbox(5, 8, 2.4, 0, 4, 0, WD, 0, 0, 0, 0.1).box(2.3, 7.2, 0.1, -1.2, 4.1, 1.22, WDL).box(2.3, 7.2, 0.1, 1.2, 4.1, 1.22, WDL).box(0.2, 0.8, 0.2, -0.3, 4.2, 1.35, 0xf2c94c).box(0.2, 0.8, 0.2, 0.3, 4.2, 1.35, 0xf2c94c); break;
    case 'fridge': b.rbox(3, 7, 3, 0, 3.5, 0, 0xeeeeea, 0, 0, 0, 0.2).box(3.02, 0.12, 3.02, 0, 4.6, 0, 0xcfd6dd).box(0.2, 1.4, 0.2, 1.1, 5.6, 1.55, 0x9aa3ad).box(0.2, 2.2, 0.2, 1.1, 2.8, 1.55, 0x9aa3ad).box(0.8, 0.8, 0.05, -0.6, 5.8, 1.52, 0xf2c94c); break;
    case 'stove': b.rbox(3.4, 3, 3, 0, 1.5, 0, 0x2b3038, 0, 0, 0, 0.12).box(2.4, 1.4, 0.1, 0, 1.4, 1.52, 0x111111).box(1.8, 0.8, 0.12, 0, 1.4, 1.54, 0xff6a1e).cyl(0.5, 0.5, 0.12, -0.8, 3.06, -0.5, 0x5b6068, 0, 0, 0, 10).cyl(0.5, 0.5, 0.12, 0.8, 3.06, 0.5, 0x5b6068, 0, 0, 0, 10).cyl(0.35, 0.35, 3, 1.2, 4.5, -1.1, 0x5b6068, 0, 0, 0, 8); break;
    case 'tv': b.box(4, 1.6, 2, 0, 0.8, 0, WDD).rbox(3.8, 2.4, 0.5, 0, 2.9, 0, 0x2b2b2b, 0, 0, 0, 0.12).box(3.3, 1.9, 0.1, 0, 2.9, 0.27, 0x6fb4dc).box(0.1, 1.2, 0.1, -0.8, 4.6, 0, 0x9aa3ad, 0, 0, 0.4).box(0.1, 1.2, 0.1, 0.8, 4.6, 0, 0x9aa3ad, 0, 0, -0.4); break;
    case 'trophy': b.box(3, 3, 0.4, 0, 5, 0, WDD).rbox(1.6, 1.4, 1.6, 0, 5, 0.9, 0x8d939b, 0, 0, 0, 0.3).cone(0.4, 0.9, -0.6, 6, 0.9, 0x6d737b, 0, 0, 0.3, 4).cone(0.4, 0.9, 0.6, 6, 0.9, 0x6d737b, 0, 0, -0.3, 4).rbox(0.9, 0.7, 1, 0, 4.6, 1.9, 0xa9b1ba).box(0.25, 0.25, 0.1, -0.4, 5.3, 1.7, 0xffb020).box(0.25, 0.25, 0.1, 0.4, 5.3, 1.7, 0xffb020); break;
    case 'bear_rug': b.rbox(5, 0.14, 7, 0, 0.07, 0, 0x6b4226, 0, 0, 0, 0.06).rbox(1.6, 0.14, 1.6, 3, 0.07, -2.6, 0x6b4226, 0, 0.6).rbox(1.6, 0.14, 1.6, -3, 0.07, -2.6, 0x6b4226, 0, -0.6).rbox(1.6, 0.14, 1.6, 3, 0.07, 2.6, 0x6b4226, 0, -0.6).rbox(1.6, 0.14, 1.6, -3, 0.07, 2.6, 0x6b4226, 0, 0.6).rbox(2.4, 1.4, 2.2, 0, 0.6, 4.4, 0x6b4226, 0, 0, 0, 0.5).box(0.3, 0.3, 0.1, -0.6, 1, 5.5, 0x111111).box(0.3, 0.3, 0.1, 0.6, 1, 5.5, 0x111111); break;
    case 'snowman_f': b.sph(2, 0, 1.8, 0, 0xf2f6fa).sph(1.5, 0, 4.8, 0, 0xf2f6fa).sph(1, 0, 7, 0, 0xf2f6fa).cone(0.22, 1.2, 0, 7, 1.4, 0xf08a2e, Math.PI / 2).box(1.6, 0.4, 1.6, 0, 8, 0, 0x2b2f3a).box(1.1, 1.1, 1.1, 0, 8.6, 0, 0x2b2f3a).torus(1.1, 0.25, 0, 6.1, 0, 0x3f6fb5, Math.PI / 2); break;
    case 'scarecrow': b.box(0.4, 8, 0.4, 0, 4, 0, WDD).box(5, 0.4, 0.4, 0, 5.6, 0, WDD).rbox(2, 2.6, 1.2, 0, 5, 0, 0x6a8a3a).sph(0.9, 0, 7.2, 0, 0xe0c080).cone(1.3, 1.2, 0, 8.2, 0, 0xc9a36b, 0, 0, 0, 8).box(0.2, 0.2, 0.1, -0.3, 7.3, 0.85, 0x111111).box(0.2, 0.2, 0.1, 0.3, 7.3, 0.85, 0x111111); for (let i = 0; i < 4; i++) b.box(0.1, 0.7, 0.1, -2.4 + i * 0.15, 5.2, 0, 0xe0c060, 0, 0, 0.3); break;
    case 'banner': b.cyl(0.18, 0.18, 10, 0, 5, 0, WDD, 0, 0, 0, 6).box(3, 0.2, 0.2, 1.4, 9.4, 0, WDD).box(2.6, 4.2, 0.1, 1.5, 7.1, 0, 0xd9402e).cone(1.3, 1, 1.5, 4.5, 0, 0xd9402e, Math.PI, 0, 0, 3).ico(0.5, 1.5, 7.4, 0.1, 0xf2c94c); break;
    case 'mailbox': b.box(0.4, 3.2, 0.4, 0, 1.6, 0, WDD).rbox(1.2, 1.2, 2, 0, 3.6, 0, 0x3f6fb5, 0, 0, 0, 0.4).box(0.12, 0.8, 0.12, 0.7, 4, -0.5, 0xd9402e).box(0.4, 0.3, 0.12, 0.7, 4.4, -0.3, 0xd9402e); break;
    case 'lantern_post': b.cyl(0.3, 0.4, 8, 0, 4, 0, 0x2b2f3a, 0, 0, 0, 8).box(1.6, 0.25, 0.25, 0.7, 8, 0, 0x2b2f3a).box(0.9, 1.2, 0.9, 1.3, 7.4, 0, 0x2b2f3a); lamp(b, 1.3, 7.4, 0, 0xffd27a, 0.7); break;
    case 'fairy_lights': b.box(0.3, 6, 0.3, -5, 3, 0, WDD).box(0.3, 6, 0.3, 5, 3, 0, WDD); for (let i = 0; i <= 12; i++) { const x = -5 + i * (10 / 12), y = 5.8 - Math.sin(i / 12 * Math.PI) * 1.2; b.box(0.25, 0.25, 0.25, x, y - 0.25, 0, CLOTH[i % 5]); if (i < 12) b.box(10 / 12, 0.05, 0.05, x + 5 / 12, y, 0, 0x333333); } break;
    case 'pumpkin_lantern': b.sph(1.1, 0, 1.0, 0, 0xf08a2e, 1.2, 0.9, 1.2, 10).cyl(0.15, 0.2, 0.5, 0, 2, 0, 0x4f7a2a, 0, 0, 0, 6).box(0.35, 0.3, 0.1, -0.4, 1.2, 1.2, 0xffe066).box(0.35, 0.3, 0.1, 0.4, 1.2, 1.2, 0xffe066).box(0.8, 0.2, 0.1, 0, 0.75, 1.25, 0xffe066); break;
    case 'sign_post': b.box(0.4, 5, 0.4, 0, 2.5, 0, WDD).box(3.6, 1.2, 0.3, 0.8, 4.2, 0, WDL, 0, 0, 0.05).cone(0.6, 0.8, 2.9, 4.2, 0, WDL, 0, 0, -Math.PI / 2, 3).box(3, 1, 0.3, -0.6, 2.9, 0, WD, 0, 0, -0.05); break;
    case 'totem': for (let i = 0; i < 3; i++) { const y = 1.6 + i * 3.1, c = [0xd9402e, 0x3f8a3a, 0x3f6fb5][i]; b.rbox(2.4, 3, 2.4, 0, y, 0, c, 0, 0, 0, 0.2).box(0.5, 0.5, 0.1, -0.5, y + 0.5, 1.22, 0xf4f1ea).box(0.5, 0.5, 0.1, 0.5, y + 0.5, 1.22, 0xf4f1ea).box(1.2, 0.3, 0.1, 0, y - 0.6, 1.22, 0x111111); } b.box(5, 0.6, 1, 0, 8.4, 0, 0xf2c94c); break;
    case 'bench_f': b.box(6, 0.4, 1.8, 0, 1.6, 0, WDL).box(6, 1.4, 0.3, 0, 2.6, -0.8, WD); for (const x of [-2.6, 2.6]) b.box(0.3, 1.6, 1.6, x, 0.8, 0, IRON); break;
    case 'statue': b.box(3.4, 1.6, 3.4, 0, 0.8, 0, 0x8a8790).rbox(2, 3.6, 1.4, 0, 3.4, 0, 0xc9c6d0, 0, 0, 0, 0.3).sph(0.9, 0, 6, 0, 0xc9c6d0).box(0.6, 2.6, 0.6, 1.3, 4.6, 0, 0xc9c6d0, 0, 0, -0.5).box(0.4, 3.2, 0.4, 2.0, 6.2, 0, 0xb9b6c0, 0, 0, -0.1).ico(0.5, 2.2, 7.9, 0, 0xf2c94c); break;
    case 'fountain': b.cyl(3, 3.2, 1.2, 0, 0.6, 0, ST, 0, 0, 0, 14).cyl(2.6, 2.6, 0.1, 0, 1.15, 0, 0x4f9fe0, 0, 0, 0, 14).cyl(0.4, 0.5, 2.4, 0, 2.2, 0, ST, 0, 0, 0, 8).cyl(1.2, 0.5, 0.5, 0, 3.4, 0, ST, 0, 0, 0, 10).cyl(1.0, 1.0, 0.08, 0, 3.62, 0, 0x7ad7ff, 0, 0, 0, 10); break;
    case 'clock': b.rbox(2, 9, 1.6, 0, 4.5, 0, WDD, 0, 0, 0, 0.12).cyl(0.8, 0.8, 0.12, 0, 7.6, 0.82, 0xf4f1ea, Math.PI / 2, 0, 0, 14).box(0.08, 0.6, 0.05, 0, 7.8, 0.9, 0x111111).box(0.45, 0.08, 0.05, 0.2, 7.6, 0.9, 0x111111).box(1.2, 3, 0.1, 0, 3.6, 0.82, 0x2b2b2b).sph(0.35, 0, 3, 0.9, 0xf2c94c); break;
    case 'piano': b.rbox(6, 4, 2.4, 0, 2.6, -0.4, 0x1c1c1e, 0, 0, 0, 0.1).box(6, 0.4, 1.4, 0, 2.6, 1.3, 0x1c1c1e).box(5.6, 0.2, 1.2, 0, 2.9, 1.3, 0xf4f1ea); for (let i = 0; i < 9; i++) b.box(0.25, 0.22, 0.7, -2.4 + i * 0.6, 3.05, 1.1, 0x111111); for (const x of [-2.6, 2.6]) b.box(0.4, 2.2, 0.4, x, 1.1, 1.6, 0x1c1c1e); break;
    case 'flower_bed': b.box(6, 0.8, 3, 0, 0.4, 0, WDD).box(5.6, 0.2, 2.6, 0, 0.85, 0, 0x5a3a22); for (let i = 0; i < 14; i++) { const x = -2.4 + (i % 7) * 0.8, z = i < 7 ? -0.6 : 0.6; b.box(0.1, 0.8, 0.1, x, 1.3, z, 0x3fa04a).sph(0.3, x, 1.8, z, CLOTH[i % 5], 1, 0.7, 1, 6); } break;
    case 'barrel_f': b.cyl(1.2, 1.1, 3.4, 0, 1.7, 0, 0x8a5a34, 0, 0, 0, 12).torus(1.18, 0.1, 0, 0.6, 0, IRON, Math.PI / 2).torus(1.18, 0.1, 0, 2.8, 0, IRON, Math.PI / 2).cyl(1.05, 1.05, 0.1, 0, 3.42, 0, 0x6e4126, 0, 0, 0, 12); break;
    case 'crate_f': b.box(3, 3, 3, 0, 1.5, 0, WDL).box(3.05, 0.4, 0.4, 0, 2.8, 1.35, WDD).box(3.05, 0.4, 0.4, 0, 0.2, 1.35, WDD).box(0.4, 3.05, 0.4, -1.35, 1.5, 1.35, WDD).box(0.4, 3.05, 0.4, 1.35, 1.5, 1.35, WDD).box(3.6, 0.4, 0.3, 0, 1.5, 1.4, WDD, 0, 0, 0.78); break;
    default: return null;
  }
  return b.mesh();
}
export function lightFor(id) { const l = LIGHTS3[id]; if (!l) return null; const s = glow(l[3], id === 'fairy_lights' ? 12 : 7); s.position.set(l[0], l[1], l[2]); return s; }
