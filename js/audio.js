// WebAudio: decoded one-shots with distance falloff, looping ambience and cross-faded music.
import { clamp } from './util.js';
import { bus } from './state.js';

const FILES = {
  chop: 'chop', fire: 'fire', wolf: 'wolf', bear: 'bear', stalker: 'stalker', shot: 'revolver', treefall: 'treefall', eat: 'eat', night_amb: 'night_amb', day_amb: 'day_amb',
  swing: 'swing', chest: 'chest', grind: 'grind', horn: 'horn',
  step: 'nf_step', hit: 'nf_hit', hurt: 'nf_hurt', pickup: 'nf_coin', confirm: 'nf_confirm', downed: 'nf_downed', impact: 'nf_impact', kill: 'nf_kill', land: 'nf_land', levelup: 'nf_level_up', revive: 'nf_revive', ui: 'nf_ui', gem: 'nf_gem',
  thunder: 'thunder', rain: 'rain_loop', wind: 'wind_snow', splash: 'splash', owl: 'owl_screech', anvil: 'anvil',
  music_day: 'music_day', music_night: 'music_night', music_menu: 'music_menu',
};
let ctx, master, sfxGain, musicGain; const buf = {}, loops = {};
export const vol = { sfx: 0.8, music: 0.45 };
let listener = { x: 0, z: 0 }, curMusic = null, wantMusic = null, unlocked = false;

export function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = vol.sfx; sfxGain.connect(master);
  musicGain = ctx.createGain(); musicGain.gain.value = vol.music; musicGain.connect(master);
  const unlock = () => { if (ctx.state !== 'running') ctx.resume(); unlocked = true; if (wantMusic && !curMusic) music(wantMusic); };
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(ev, unlock, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) master.gain.value = 0; else { master.gain.value = 1; if (ctx.state !== 'running') ctx.resume(); } });
  // lazy-load everything in the background; the game never waits on audio
  for (const k in FILES) fetch(`assets/audio/${FILES[k]}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((a) => a && ctx.decodeAudioData(a)).then((b) => { if (b) { buf[k] = b; if (wantMusic === k && !curMusic) music(k); if (pendingLoops[k]) loop(k, pendingLoops[k]); } }).catch(() => {});
}
export function setVol() { if (!ctx) return; sfxGain.gain.value = vol.sfx; musicGain.gain.value = vol.music; }
export function setListener(x, z) { listener.x = x; listener.z = z; }

function noiseBurst(dur, freq, q, v, type = 'bandpass', sweep = 0) {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), ctx.currentTime + dur);
  const g = ctx.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(sfxGain); s.start();
}
function tone(freq, dur, v, type = 'sine', to = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq; if (to) o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
  g.gain.value = v; g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur); o.connect(g); g.connect(sfxGain); o.start(); o.stop(ctx.currentTime + dur);
}
const SYNTH = {
  swing: (v) => noiseBurst(0.18, 900, 1.2, v * 0.5, 'bandpass', 2.4),
  build: (v) => { noiseBurst(0.12, 300, 1, v * 0.8, 'lowpass'); tone(180, 0.15, v * 0.4, 'square', 90); },
  fuel: (v) => noiseBurst(0.5, 500, 0.7, v * 0.6, 'bandpass', 3),
  sizzle: (v) => noiseBurst(0.7, 5000, 0.8, v * 0.3, 'highpass'),
  plop: (v) => tone(300, 0.16, v * 0.5, 'sine', 120),
  clang: (v) => { tone(880, 0.3, v * 0.3, 'triangle', 700); tone(1320, 0.2, v * 0.2, 'triangle'); },
  click: (v) => tone(900, 0.05, v * 0.25, 'square'),
  reload: (v) => { tone(500, 0.05, v * 0.3, 'square'); setTimeout(() => tone(700, 0.06, v * 0.3, 'square'), 140); },
  grind: (v) => noiseBurst(0.6, 220, 2, v * 0.8, 'bandpass'),
  chest: (v) => { tone(220, 0.25, v * 0.3, 'sawtooth', 330); setTimeout(() => tone(880, 0.3, v * 0.2, 'sine', 1320), 180); },
  horn: (v) => tone(110, 2.4, v * 0.5, 'sawtooth', 98),
  heartbeat: (v) => { tone(60, 0.12, v, 'sine', 40); setTimeout(() => tone(55, 0.14, v * 0.8, 'sine', 38), 180); },
  flash: (v) => tone(1400, 0.04, v * 0.2, 'square'),
};
export function sfx(name, v = 1, rate = 1) {
  if (!ctx || !unlocked || v <= 0.01) return;
  const b = buf[name];
  if (!b) { if (SYNTH[name]) SYNTH[name](v); return; }
  const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
  const g = ctx.createGain(); g.gain.value = v; s.connect(g); g.connect(sfxGain); s.start();
}
export function sfxAt(name, x, z, v = 1, rate = 1, range = 150) {
  const d = Math.hypot(x - listener.x, z - listener.z); if (d > range) return;
  sfx(name, v * clamp(1 - d / range, 0, 1) ** 1.6, rate);
}
const pendingLoops = {};
export function loop(name, v) {
  if (!ctx) return;
  let l = loops[name];
  if (!l) { if (!buf[name]) { pendingLoops[name] = v; return; } const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(sfxGain); s.start(); l = loops[name] = { s, g }; }
  pendingLoops[name] = v;
  l.g.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
}
export function music(name) {
  wantMusic = name; if (!ctx || !unlocked) return;
  if (curMusic && curMusic.name === name) return;
  if (!buf[name]) return;
  if (curMusic) { const o = curMusic; o.g.gain.setTargetAtTime(0, ctx.currentTime, 0.9); setTimeout(() => { try { o.s.stop(); } catch (e) { /* done */ } }, 4000); }
  const s = ctx.createBufferSource(); s.buffer = buf[name]; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 1.2); s.connect(g); g.connect(musicGain); s.start();
  curMusic = { name, s, g };
}
bus.on('sfx', (n, v, r) => sfx(n, v, r));
bus.on('sfxAt', (n, x, z, v, r) => sfxAt(n, x, z, v, r));
