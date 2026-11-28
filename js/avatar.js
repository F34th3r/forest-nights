// Blocky humanoid (CC0 Kenney "Blocky Characters" meshes) with fully procedural animation.
// The animation mimics the classic rigid-limb humanoid: limbs swing from shoulder / hip joints,
// run speed scales the cycle (speed / 16), tools are held with the right arm raised 90 degrees.
import { THREE, cloneGLB, tintModel } from './gfx.js';
import { clamp, damp, lerp } from './util.js';

export const AV_SCALE = 5.2 / 2.7;
const HALF_PI = Math.PI / 2;

export class Avatar {
  constructor(skin = 'a', opts = {}) {
    this.root = new THREE.Group();
    this.body = cloneGLB('blocky_' + skin) || new THREE.Group();
    this.scale = (opts.scale || 1) * AV_SCALE;
    this.body.scale.setScalar(this.scale);
    if (opts.tint) tintModel(this.body, (m) => { m.color.set(opts.tint); });
    this.root.add(this.body);
    const g = (n) => this.body.getObjectByName(n) || new THREE.Group();
    this.rootBone = g('root'); this.torso = g('torso'); this.head = g('head');
    this.armL = g('arm-left'); this.armR = g('arm-right'); this.legL = g('leg-left'); this.legR = g('leg-right');
    this.body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this.hand = new THREE.Group();
    this.hand.position.set(-0.2, -0.82, 0.06); this.hand.rotation.x = HALF_PI; this.hand.scale.setScalar(1 / this.scale);
    this.armR.add(this.hand);
    this.backSlot = new THREE.Group(); this.backSlot.position.set(0, 0.75, -0.28); this.backSlot.scale.setScalar(1 / this.scale); this.torso.add(this.backSlot);
    this.held = null; this.heldId = null;
    this.phase = 0; this.t = Math.random() * 10;
    this.swingT = -1; this.swingDur = 0.3; this.swingKind = 'slash';
    this.air = 0; this.downK = 0; this.hurtT = 0; this.moveK = 0; this.holdK = 0; this.sitK = 0;
    this.lean = 0;
  }
  setHeld(obj, id, pose = 'tool') {
    if (this.held) this.hand.remove(this.held);
    this.held = obj; this.heldId = id; this.pose = pose;
    if (obj) this.hand.add(obj);
  }
  swing(kind = 'slash', dur = 0.3) { this.swingT = 0; this.swingKind = kind; this.swingDur = dur; }
  setVisible(v) { this.body.visible = v; }
  // s: {speed, onGround, vy, down, sprint, sit}
  update(dt, s) {
    this.t += dt;
    const sp = s.speed || 0, moving = sp > 0.5 && s.onGround;
    this.moveK = damp(this.moveK, moving ? 1 : 0, 14, dt);
    this.air = damp(this.air, s.onGround ? 0 : 1, 16, dt);
    this.downK = damp(this.downK, s.down ? 1 : 0, 9, dt);
    this.sitK = damp(this.sitK, s.sit ? 1 : 0, 9, dt);
    this.holdK = damp(this.holdK, this.held ? 1 : 0, 16, dt);
    if (moving) this.phase += dt * (sp / 16) * 11.6;      // ~1.85 cycles per second at walk speed 16
    const k = this.moveK, ph = this.phase;
    const amp = lerp(0.82, 1.05, clamp((sp - 16) / 10, 0, 1));
    const sw = Math.sin(ph) * amp * k;
    const idle = Math.sin(this.t * 1.7) * 0.035 * (1 - k);
    let lL = sw, lR = -sw, aL = -sw * 0.9 + idle, aR = sw * 0.9 - idle;
    let aLz = 0.03 + idle * 0.6, aRz = -0.03 - idle * 0.6;
    // air: jump (rising) -> arms forward/up, fall -> arms out
    if (this.air > 0.01) {
      const a = this.air, rising = (s.vy || 0) > 0 ? 1 : 0;
      const jl = rising ? 0.35 : 0.12, ja = rising ? -2.5 : -2.9;
      lL = lerp(lL, jl, a); lR = lerp(lR, -jl * 0.6, a);
      aL = lerp(aL, ja, a); aR = lerp(aR, ja, a);
      aLz = lerp(aLz, rising ? 0.25 : 0.7, a); aRz = lerp(aRz, rising ? -0.25 : -0.7, a);
    }
    // tool hold: right arm straight out in front
    if (this.holdK > 0.01) {
      const hold = this.pose === 'gun' ? -HALF_PI : this.pose === 'carry' ? -1.2 : -HALF_PI + 0.12;
      aR = lerp(aR, hold + Math.sin(ph * 2) * 0.03 * k, this.holdK); aRz = lerp(aRz, 0, this.holdK);
    }
    // swing / use
    if (this.swingT >= 0) {
      this.swingT += dt; const u = this.swingT / this.swingDur;
      if (u >= 1) this.swingT = -1;
      else if (this.swingKind === 'slash') { // wind up behind the head then chop down
        const w = u < 0.3 ? u / 0.3 : 1 - (u - 0.3) / 0.7;
        const down = u < 0.3 ? 0 : Math.sin(((u - 0.3) / 0.7) * Math.PI);
        aR = -HALF_PI - 1.35 * w * (u < 0.3 ? 1 : 0.2) + down * 1.05; aRz = -0.15 * w;
        this.lean = down * 0.22;
      } else if (this.swingKind === 'stab') {
        // spear: level it, draw the arm back, then thrust it straight forward and recover
        const back = u < 0.32 ? u / 0.32 : u < 0.5 ? 1 - (u - 0.32) / 0.18 : 0;          // 0..1..0 draw back
        const out = u < 0.32 ? 0 : u < 0.5 ? (u - 0.32) / 0.18 : 1 - (u - 0.5) / 0.5;      // 0..1..0 thrust
        const level = Math.min(1, u / 0.18) * (u > 0.82 ? (1 - u) / 0.18 : 1);              // spear points forward
        aR = -HALF_PI + 0.12 + back * 0.95 - out * 0.22; aRz = -0.1 * back;
        this.stab = out; this.stabLevel = level; this.stabBack = back; this.lean = out * 0.3 - back * 0.12;
        aL = lerp(aL, -1.0, level * 0.7);
      }
      else if (this.swingKind === 'shoot') { const w = Math.sin(Math.min(1, u * 1.6) * Math.PI); aR = -HALF_PI - 0.45 * w; }
      else if (this.swingKind === 'use') { const w = Math.sin(u * Math.PI); aR = lerp(aR, -2.2, w); aL = lerp(aL, -1.6, w * 0.6); }
      else if (this.swingKind === 'throw') { const w = u < 0.35 ? -(u / 0.35) : -1 + ((u - 0.35) / 0.65) * 2; aR = -HALF_PI - 1.5 * (w < 0 ? -w : 0) + (w > 0 ? w * 0.9 : 0); }
    } else { this.lean = damp(this.lean, 0, 12, dt); this.stab = 0; }
    if (this.swingT < 0 || this.swingKind !== 'stab') { this.stab = 0; this.stabLevel = 0; this.stabBack = 0; }
    // sitting / downed
    if (this.sitK > 0.01) { lL = lerp(lL, -HALF_PI, this.sitK); lR = lerp(lR, -HALF_PI, this.sitK); }
    this.legL.rotation.x = lL; this.legR.rotation.x = lR;
    this.armL.rotation.x = aL; this.armR.rotation.x = aR;
    this.armL.rotation.z = aLz; this.armR.rotation.z = aRz;
    this.hand.position.z = 0.06; this.hand.position.y = -0.82 - (this.stab || 0) * 0.7 + (this.stabBack || 0) * 0.25;
    // while stabbing the spear is levelled: tool +Y points forward whatever the arm angle is
    this.hand.rotation.x = lerp(HALF_PI, HALF_PI - aR, this.stabLevel || 0);
    // body bob + lean into the run
    const bob = Math.abs(Math.cos(ph)) * 0.05 * k;
    this.rootBone.position.y = bob - this.sitK * 0.55;
    this.torso.rotation.x = this.lean + k * clamp((sp - 12) / 40, 0, 0.28);
    this.torso.rotation.y = Math.sin(ph) * 0.09 * k;
    this.head.rotation.y = -Math.sin(ph) * 0.05 * k;
    this.head.rotation.x = Math.sin(this.t * 1.1) * 0.02;
    // hurt flash squash
    if (this.hurtT > 0) { this.hurtT -= dt; const h = Math.max(0, this.hurtT) / 0.2; this.body.scale.set(this.scale * (1 + h * 0.12), this.scale * (1 - h * 0.1), this.scale * (1 + h * 0.12)); }
    else this.body.scale.setScalar(this.scale);
    // downed: lie on the back
    const d = this.downK;
    this.body.rotation.x = -HALF_PI * d; this.body.position.y = d * 0.45 * this.scale; this.body.position.z = d * 1.2 * this.scale;
    if (d > 0.5) { this.armL.rotation.z = 1.1; this.armR.rotation.z = -1.1; this.armL.rotation.x = 0; this.armR.rotation.x = 0; this.legL.rotation.x = 0.1; this.legR.rotation.x = -0.1; }
  }
}

// name tag sprite
export function nameTag(text, color = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '800 34px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(text, 128, 34); g.fillStyle = color; g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(7, 1.75, 1); s.renderOrder = 20;
  return s;
}
