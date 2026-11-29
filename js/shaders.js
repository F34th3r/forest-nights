// Custom shaders: sky dome, firelight circle (ground + props), flames, water, smoke.
import { THREE, tex } from './gfx.js';

// shared uniforms, updated every frame from main.js
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },          // 0 day .. 1 night
  uFireR: { value: 34 },         // radius of the light circle
  uFireK: { value: 1 },          // 0 = fire out .. 1 = full
  uRing: { value: 1 },           // ring line visibility
  uBioA: { value: new THREE.Vector3(0, 2, 4) },   // biome sector angles: snow, jungle, corruption
  uBioW: { value: new THREE.Vector3(0.62, 0.62, 0.5) },
  uBioR: { value: new THREE.Vector3(230, 230, 400) },
  uFairy: { value: new THREE.Vector3(0, 0, 0) },   // grove x, z, radius
  uCold: { value: 0 },
  uBlood: { value: 0 },
  uFlameTint: { value: new THREE.Color(1, 1, 1) }, uFlameK: { value: 0 },                              // frost on the screen edge (not used by the ground)
};

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
`;

// ---------------------------------------------------------------- firelight + ground
// Everything inside the light circle gets warm extra light at night; outside it stays dark.
// The ground additionally gets large colour variation, a fine speckle and the dashed ring.
export function patchFireLight(mat, ground = false) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPf;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  vWPf = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWPf = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWPf; uniform float uTime, uNight, uFireR, uFireK, uRing, uBlood; uniform vec3 uBioA, uBioW, uBioR, uFairy;
float angD(float a, float b){ return abs(mod(a - b + 3.14159265, 6.2831853) - 3.14159265); }
${NOISE}`);
    if (ground) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec2 wp = vWPf.xz;
    float big = fbm(wp * 0.011), mid = fbm(wp * 0.05 + 7.3), fine = vn(wp * 1.7);
    vec3 tint = mix(vec3(0.80, 0.93, 0.70), vec3(1.10, 1.08, 0.86), smoothstep(0.30, 0.72, big));   // drier / lusher patches
    tint *= (0.90 + 0.16 * mid + 0.07 * (fine - 0.5)) * vec3(0.9, 0.96, 0.86);
    diffuseColor.rgb *= tint;
    // biomes
    float fr = length(wp), fa = atan(wp.y, wp.x), edge = (fbm(wp * 0.03) - 0.5) * 0.16;
    float wS = (1.0 - smoothstep(uBioW.x - 0.08, uBioW.x + 0.04, angD(fa, uBioA.x) + edge)) * smoothstep(uBioR.x - 14.0, uBioR.x + 6.0, fr + edge * 60.0);
    float wJ = (1.0 - smoothstep(uBioW.y - 0.08, uBioW.y + 0.04, angD(fa, uBioA.y) + edge)) * smoothstep(uBioR.y - 14.0, uBioR.y + 6.0, fr + edge * 60.0);
    float wC = (1.0 - smoothstep(uBioW.z - 0.08, uBioW.z + 0.04, angD(fa, uBioA.z) + edge)) * smoothstep(uBioR.z - 14.0, uBioR.z + 6.0, fr + edge * 60.0);
    float wF = uFairy.z > 0.0 ? 1.0 - smoothstep(uFairy.z - 8.0, uFairy.z + 4.0, distance(wp, uFairy.xy)) : 0.0;
    vec3 snowC = vec3(0.90, 0.94, 1.0) * (0.86 + 0.12 * mid + 0.06 * fine) - vec3(0.12, 0.08, 0.0) * smoothstep(0.55, 0.8, big);
    diffuseColor.rgb = mix(diffuseColor.rgb, snowC, wS * 0.96);
    vec3 jungC = mix(vec3(0.16, 0.36, 0.12), vec3(0.30, 0.42, 0.14), smoothstep(0.35, 0.7, mid)) * (0.85 + 0.25 * fine) + vec3(0.18, 0.11, 0.04) * step(0.78, vn(wp * 0.45));
    diffuseColor.rgb = mix(diffuseColor.rgb, jungC, wJ * 0.85);
    float vein = smoothstep(0.47, 0.5, fbm(wp * 0.09)) * (1.0 - smoothstep(0.5, 0.53, fbm(wp * 0.09)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.13, 0.24) * (0.8 + 0.4 * mid) + vec3(0.55, 0.15, 0.8) * vein, wC);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.95, 1.05, 1.1) + vec3(0.12, 0.04, 0.14) * step(0.82, vn(wp * 0.6)), wF); }`);
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `
  { float fd = length(vWPf.xz);
    float inside = 1.0 - smoothstep(uFireR - 5.0, uFireR + 1.5, fd);
    float fall = clamp(1.0 - fd / (uFireR + 2.0), 0.0, 1.0);
    float glow = inside * uNight * uFireK;
    gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.66, 0.36) * glow * (0.42 + 1.1 * fall * fall);
    gl_FragColor.rgb *= 1.0 - uNight * 0.36 * (1.0 - inside);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.78, 0.8, 1.12), uNight * (1.0 - inside) * 0.6);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.5, 0.35, 0.15))) * vec3(1.6, 0.35, 0.3), uBlood * (1.0 - inside * 0.7) * 0.8);
    ${ground ? `
    float ang = atan(vWPf.z, vWPf.x);
    float dash = step(0.42, fract(ang * uFireR / 6.2832 / 3.2 + uTime * 0.05));
    float line = (1.0 - smoothstep(0.18, 0.55, abs(fd - uFireR))) * dash * uRing;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(1.0), vec3(1.0, 0.86, 0.62), uNight), line * (0.55 + 0.35 * uNight));` : ''}
  }
#include <fog_fragment>`);
  };
  mat.customProgramCacheKey = () => prevKey + 'firelight' + (ground ? 'G' : '');
  mat.needsUpdate = true;
  return mat;
}

// ---------------------------------------------------------------- sky
export function makeSky() {
  const geo = new THREE.SphereGeometry(1100, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...U, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3(0.4, 0.55, -0.7).normalize() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uMoonDir; uniform float uTime, uNight, uBlood;
${NOISE}
void main(){
  float h = clamp(vD.y, -0.1, 1.0);
  vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.55, h));
  // drifting overcast clouds
  vec2 cp = vD.xz / max(0.12, vD.y + 0.15) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
  float c = fbm(cp) * 0.75 + fbm(cp * 2.7 + 3.1) * 0.35;
  float cl = smoothstep(0.42, 0.85, c) * smoothstep(0.0, 0.25, h);
  vec3 cloudCol = mix(mix(vec3(0.93, 0.94, 0.96), vec3(0.20, 0.19, 0.33), uNight), vec3(0.42, 0.06, 0.06), uBlood);
  vec3 shade = mix(mix(vec3(0.70, 0.72, 0.76), vec3(0.12, 0.11, 0.22), uNight), vec3(0.16, 0.02, 0.03), uBlood);
  col = mix(col, mix(cloudCol, shade, smoothstep(0.55, 1.0, c)), cl * (0.85 - 0.25 * uNight));
  // stars + moon at night
  if (uNight > 0.01) {
    vec2 sp = vD.xz / (vD.y + 0.35) * 160.0; vec2 si = floor(sp);
    float st = step(0.9965, h21(si)) * smoothstep(0.05, 0.4, h) * (1.0 - cl);
    float tw = 0.6 + 0.4 * sin(uTime * 3.0 + h21(si + 3.0) * 30.0);
    col += vec3(st * tw * uNight);
    float md = dot(vD, uMoonDir);
    col += mix(vec3(0.85, 0.88, 1.0), vec3(1.0, 0.18, 0.1), uBlood) * smoothstep(0.9990 - uBlood * 0.0012, 0.9994 - uBlood * 0.0012, md) * uNight * (1.0 - cl * 0.7 * (1.0 - uBlood));
    col += mix(vec3(0.25, 0.28, 0.5), vec3(0.9, 0.1, 0.05), uBlood) * pow(max(md, 0.0), 300.0 - uBlood * 220.0) * uNight;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.userData.set = (top, hor) => { m.uniforms.uTop.value.copy(top); m.uniforms.uHor.value.copy(hor); };
  return mesh;
}

// ---------------------------------------------------------------- flames (camera-facing noise flames)
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  uniforms: { uTime: U.uTime, uSeed: { value: 0 }, uPow: { value: 1 }, uFlameTint: U.uFlameTint, uFlameK: U.uFlameK },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime, uSeed, uPow, uFlameK; uniform vec3 uFlameTint;
${NOISE}
void main(){
  vec2 uv = vUv; float y = uv.y;
  float n = fbm(vec2(uv.x * 3.2 + uSeed, y * 2.4 - uTime * 2.6 + uSeed)) ;
  float n2 = vn(vec2(uv.x * 7.0 - uSeed, y * 5.0 - uTime * 4.0));
  float w = 0.5 * (1.0 - y * 0.85) * (0.75 + 0.5 * n);          // flame half-width shrinks upwards
  float dx = abs(uv.x - 0.5 + (n - 0.5) * 0.22 * y);
  float body = smoothstep(w, w * 0.25, dx) * smoothstep(0.0, 0.08, y);
  float f = body * (1.15 - y) * (0.75 + 0.5 * n2) * 1.55 - y * 0.35;
  f = clamp(f, 0.0, 1.0) * uPow;
  vec3 col = mix(vec3(0.85, 0.12, 0.02), vec3(1.0, 0.48, 0.05), smoothstep(0.08, 0.38, f));
  col = mix(col, vec3(1.0, 0.86, 0.35), smoothstep(0.42, 0.75, f));
  col = mix(col, vec3(1.0, 0.98, 0.85), smoothstep(0.8, 1.0, f));
  col = mix(col, mix(uFlameTint * 0.9, vec3(1.0), smoothstep(0.88, 1.0, f)), uFlameK);
  gl_FragColor = vec4(col * f * 1.6, f);
}` });
export function makeFlame(seed, w, h) {
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = flameMat.clone(); m.uniforms.uTime = U.uTime; m.uniforms.uFlameTint = U.uFlameTint; m.uniforms.uFlameK = U.uFlameK; m.uniforms.uSeed = { value: seed }; m.uniforms.uPow = { value: 1 };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8;
  return mesh;
}

// ---------------------------------------------------------------- water
export function makeWater(r) {
  const m = new THREE.ShaderMaterial({
    transparent: true, fog: true, depthWrite: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uR: { value: r } }]),
    vertexShader: `varying vec3 vW; varying vec2 vL;
#include <fog_pars_vertex>
void main(){ vL = position.xy; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec3 vW; varying vec2 vL; uniform float uTime, uNight, uR;
#include <fog_pars_fragment>
${NOISE}
void main(){
  vec2 p = vW.xz * 0.12;
  float a = fbm(p + vec2(uTime * 0.05, uTime * 0.03)), b = fbm(p * 1.7 - vec2(uTime * 0.04, -uTime * 0.06));
  float ripple = a * 0.6 + b * 0.4;
  vec3 deep = vec3(0.04, 0.22, 0.74), shallow = vec3(0.12, 0.46, 0.95);
  float edge = length(vL) / uR;
  vec3 col = mix(deep, shallow, smoothstep(0.55, 1.0, edge) * 0.7 + ripple * 0.35);
  // glints
  float sp = smoothstep(0.86, 0.9, vn(vW.xz * 1.3 + vec2(uTime * 0.5, uTime * 0.3)) * vn(vW.xz * 0.8 - uTime * 0.25) * 1.75);
  col += vec3(0.75, 0.88, 1.0) * sp * 0.55 * (1.0 - uNight * 0.7);
  col += vec3(0.05, 0.1, 0.2) * (ripple - 0.5);
  // foam ring at the shore
  float foam = smoothstep(0.93, 0.99, edge + (ripple - 0.5) * 0.05) * (0.55 + 0.45 * sin(uTime * 1.5 + edge * 20.0));
  col = mix(col, vec3(0.85, 0.94, 1.0), foam * 0.55);
  col *= 1.0 - uNight * 0.72;
  gl_FragColor = vec4(col, 0.94);
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  m.uniforms.uTime = U.uTime; m.uniforms.uNight = U.uNight;
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 40), m); mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ---------------------------------------------------------------- smoke puffs above the fire
export function makeSmoke(n = 14) {
  const g = new THREE.Group(), parts = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: 0x56575c, transparent: true, depthWrite: false, opacity: 0, fog: true }));
    s.userData = { t: i / n * 6, sp: 0.8 + Math.random() * 0.5, x: (Math.random() - 0.5) * 2 }; g.add(s); parts.push(s);
  }
  g.userData.update = (dt, k, night) => {
    for (const s of parts) {
      const u = s.userData; u.t += dt * u.sp; if (u.t > 6) { u.t = 0; u.x = (Math.random() - 0.5) * 2; }
      const f = u.t / 6; s.position.set(u.x + Math.sin(u.t * 0.8) * 1.5 + f * 4, 8 + u.t * 4.2, Math.cos(u.t * 0.6) * 1.2);
      const sz = 3 + f * 9; s.scale.set(sz, sz, 1); s.material.opacity = Math.sin(f * Math.PI) * 0.32 * k * (night ? 0.55 : 1);
    }
  };
  return g;
}
