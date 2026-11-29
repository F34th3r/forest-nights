// HUD, panels and menus (plain DOM over the canvas).
import { THREE, Builder, cloneGLB } from './gfx.js';
import { C, ITEMS, RECIPES, BENCH_UP, CLASSES, SKINS, KIDS, CHESTS, GAME_TITLE, SHOPS } from './config.js';
import { G, Me, bus, toast, saveProfile, daysPerNight, kidsSaved, bedCount } from './state.js';
import { $, el, fmtTime, clamp, dist } from './util.js';
import { itemModel, heldModel, hasHeld } from './items3d.js';
import { makeBuild } from './props.js';
import { bioAt } from './biomes.js';
import { BADGES, badgeProgress } from './badges.js';
import { forgeCost, tryForge, nearestBoss, flameInfo, FORGE } from './extra.js';
import { ENEMIES as ENEMIES_ } from './config.js';
import { Avatar } from './avatar.js';
import { setPeltIcons, peltSteps } from './pelt.js';
import { P, camera } from './player.js';
import { input } from './input.js';
import * as inv from './inv.js';
import { act, canPay, stations, costFor, peltKey } from './logic.js';
import { W, mapShade } from './world.js';
import { netInfo, inviteLink } from './net.js';
import { SETTINGS, defaultCfg, listWorlds, deleteWorld, exportWorld, importWorldFile, ago } from './worlds.js';
import { sfx, vol, setVol } from './audio.js';
import { ST } from './ents.js';

export const icons = {}, whiteIcons = {}, skinPics = {};

// ------------------------------------------------------------------ icon rendering (one throw-away WebGL context)
export function renderIcons(r) {
  // Icons are drawn with the main renderer into an off-screen target and read back as pixels.
  // (No second WebGL canvas: some phones return blank images from those.)
  const S = 128, SS = 256, rt = new THREE.WebGLRenderTarget(SS, SS, { depthBuffer: true });
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.0)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 5, 4); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 500), white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55 });
  const buf = new Uint8Array(SS * SS * 4), big = document.createElement('canvas'), small = document.createElement('canvas'); big.width = big.height = SS; small.width = small.height = S;
  const bg = big.getContext('2d'), sg = small.getContext('2d'), img = bg.createImageData(SS, SS), lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lut[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
  const oldClear = new THREE.Color(); r.getClearColor(oldClear); const oldAlpha = r.getClearAlpha(), oldShadow = r.shadowMap.enabled;
  r.shadowMap.enabled = false; r.setClearColor(0x000000, 0);
  const shoot = (obj, o = {}) => {
    const g = new THREE.Group(); g.add(obj); sc.add(g);
    const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), rad = Math.max(s.x, s.y, s.z) * 0.5 + 0.01, d = rad / Math.tan(15 * Math.PI / 180) * (o.zoom || 1.12);
    const a = o.ang ?? 0.6, e = o.elev ?? 0.42; cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c);
    sc.overrideMaterial = o.white ? white : null; r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, SS, SS, buf); r.setRenderTarget(null); sc.remove(g); sc.overrideMaterial = null;
    // flip rows, linear -> sRGB
    const d8 = img.data;
    for (let y = 0; y < SS; y++) { const src = (SS - 1 - y) * SS * 4, dst = y * SS * 4; for (let x = 0; x < SS * 4; x += 4) { d8[dst + x] = lut[buf[src + x]]; d8[dst + x + 1] = lut[buf[src + x + 1]]; d8[dst + x + 2] = lut[buf[src + x + 2]]; d8[dst + x + 3] = buf[src + x + 3]; } }
    bg.putImageData(img, 0, 0); sg.clearRect(0, 0, S, S); sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high'; sg.drawImage(big, 0, 0, S, S);
    return small.toDataURL('image/png');
  };
  for (const id in ITEMS) {
    const d = ITEMS[id];
    if (d.hot && hasHeld(id)) { const flatK = ['gun', 'light'].includes(d.kind), front = ['sack', 'heal', 'armor', 'food'].includes(d.kind); const tilt = () => { const m = heldModel(id); if (!front) m.rotation.x = flatK ? -0.25 : 0.72; return m; }; const side = front ? { ang: 0.5, elev: 0.35, zoom: 1.05 } : { ang: Math.PI / 2, elev: 0.02, zoom: 1.02 }; icons[id] = shoot(tilt(), side); whiteIcons[id] = front && d.kind !== 'sack' ? icons[id] : shoot(tilt(), { ...side, white: true }); }
    else { icons[id] = shoot(itemModel(id)); whiteIcons[id] = icons[id]; }
  }
  // recipe icons
  for (const rc of RECIPES) {
    let o;
    if (rc.id === 'map') o = new Builder().box(3, 0.12, 4, 0, 0, 0, 0xe9dcc0, 0.2, 0.2).cyl(0.3, 0.3, 3.2, 0, 0.1, -2, 0xd9c7a0, 0.2, 0.2, Math.PI / 2, 8).cyl(0.3, 0.3, 3.2, 0, 0.1, 2, 0xd9c7a0, 0.2, 0.2, Math.PI / 2, 8).box(1.2, 0.14, 0.2, 0.2, 0.08, 0.3, 0xb5301f, 0.2, 0.9).box(1.2, 0.14, 0.2, 0.2, 0.08, 0.3, 0xb5301f, 0.2, -0.6).mesh();
    else if (rc.id === 'compass') o = new Builder().cyl(1.6, 1.6, 0.4, 0, 0, 0, 0xc98a3a, 1.2, 0, 0, 16).cyl(1.35, 1.35, 0.42, 0, 0.02, 0, 0xf4efe2, 1.2, 0, 0, 16).box(0.24, 0.5, 1.2, 0, 0.3, -0.2, 0xd9402e, 1.2).box(0.24, 0.5, 1.2, 0, -0.3, 0.6, 0x4a5058, 1.2).mesh();
    else o = makeBuild(rc.id);
    icons['r_' + rc.id] = shoot(o, { ang: 0.7, elev: 0.5 });
  }
  for (const s of SKINS) { const av = new Avatar(s); av.update(0.016, { speed: 0, onGround: true }); skinPics[s] = shoot(av.root, { ang: 0.45, elev: 0.18, zoom: 1.05 }); }
  r.setRenderTarget(null); r.setClearColor(oldClear, oldAlpha); r.shadowMap.enabled = oldShadow; rt.dispose();
}

// ------------------------------------------------------------------ toasts / splash
bus.on('toast', (text, clsName) => { const t = el('div', 'toast ' + (clsName || ''), text); const box = $('toasts'); box.appendChild(t); while (box.children.length > 4) box.removeChild(box.firstChild); setTimeout(() => t.remove(), 3500); });
export function splash(text, sub = '') { const s = $('splash'); s.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show'); }

// ------------------------------------------------------------------ hotbar + sack
function renderHotbar() {
  const hb = $('hotbar'); hb.innerHTML = '';
  Me.hotbar.forEach((id, i) => {
    const d = ITEMS[id], s = el('div', 'slot' + (i === Me.sel ? ' sel' : ''));
    s.innerHTML = `<span class="num">${i + 1}</span><img src="${whiteIcons[id]}" alt="${d.name}" draggable="false">`;
    if (d.kind === 'sack') s.innerHTML += `<span class="cnt">${Me.sack.length}/${inv.sackCap()}</span>`;
    if (d.kind === 'gun') s.innerHTML += `<span class="cnt">${Me.mag[id] || 0}</span>`;
    if (inv.stackable(id) && (Me.stack[id] || 1) > 1) s.innerHTML += `<span class="cnt">${Me.stack[id]}</span>`;
    const pick = (e) => { e.preventDefault(); e.stopPropagation(); inv.selectSlot(i); };
    s.addEventListener('touchstart', pick, { passive: false }); s.addEventListener('mousedown', pick);
    hb.appendChild(s);
  });
  // sack contents when the sack is in hand
  const strip = $('sackStrip'), hd = inv.heldDef();
  if (hd && hd.kind === 'sack' && Me.sack.length && !Me.placing) {
    strip.classList.remove('hidden'); strip.innerHTML = `<span class="lbl">Sack ${Me.sack.length}/${inv.sackCap()}</span>`;
    const counts = new Map(); for (const t of Me.sack) counts.set(t, (counts.get(t) || 0) + 1);
    for (const [t, n] of counts) { const b = el('div', 'sitem pe', `<img src="${icons[t]}" alt="${ITEMS[t].name}" draggable="false">${n > 1 ? `<b>${n}</b>` : ''}`); const dr = (e) => { e.preventDefault(); e.stopPropagation(); inv.dropFromSack(t); }; b.addEventListener('touchstart', dr, { passive: false }); b.addEventListener('mousedown', dr); strip.appendChild(b); }
  } else strip.classList.add('hidden');
  const am = $('ammo');
  if (hd && hd.kind === 'gun') { am.classList.remove('hidden'); am.innerHTML = Me.reloadT > 0 ? 'Reloading...' : `${Me.mag[inv.held()] || 0} <small>/ ${Me.ammo[hd.ammo] || 0}</small>`; } else am.classList.add('hidden');
  const use = $('tUse'); use.textContent = !hd ? 'Use' : hd.kind === 'gun' ? 'Shoot' : hd.kind === 'throw' ? 'Throw' : hd.kind === 'light' ? 'Light' : hd.kind === 'heal' ? 'Heal' : hd.kind === 'food' ? 'Eat' : hd.kind === 'sack' ? 'Sack' : hd.kind === 'armor' ? 'Armor' : 'Swing';
  $('placeBar').classList.toggle('hidden', !Me.placing); if (Me.placing) $('placeName').textContent = (RECIPES.find((r) => r.id === Me.placing.id) || {}).name || '';
}
bus.on('inv', () => { renderHotbar(); renderInv(); });

// ------------------------------------------------------------------ inventory screen
let invSel = null;   // {where, i}
function renderInv() {
  if (!open.has('invPanel')) return;
  $('invCoins').textContent = (Me.coins || 0) + ' coins';
  const grid = (elId, list, where, max) => {
    const g = $(elId); g.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const id = list[i], s = el('div', 'islot' + (id ? '' : ' empty') + (invSel && invSel.where === where && invSel.i === i ? ' sel' : '') + (where === 'hot' && i === Me.sel && id ? ' held' : ''));
      if (id) s.innerHTML = `<img src="${icons[id]}" draggable="false">` + (inv.stackable(id) && (Me.stack[id] || 1) > 1 ? `<b>${Me.stack[id]}</b>` : ITEMS[id].kind === 'gun' ? `<b>${Me.mag[id] || 0}</b>` : '');
      s.onclick = () => {
        if (invSel && !(invSel.where === where && invSel.i === i)) { inv.moveSlot(invSel, { where, i }); invSel = null; }
        else if (id) { invSel = invSel ? null : { where, i }; sfx('ui', 0.4); }
        renderInv();
      };
      g.appendChild(s);
    }
  };
  grid('invHot', Me.hotbar, 'hot', inv.HOT_MAX); grid('invBag', Me.bag, 'bag', inv.BAG_MAX);
  const sk = $('invSack'); sk.innerHTML = ''; $('invSackLbl').textContent = `Sack (${Me.sack.length}/${inv.sackCap()}) - tap to drop`;
  Me.sack.forEach((t) => { const s = el('div', 'islot', `<img src="${icons[t]}" draggable="false">`); s.onclick = () => { inv.dropFromSack(t); renderInv(); }; sk.appendChild(s); });
  const sel = invSel && (invSel.where === 'hot' ? Me.hotbar : Me.bag)[invSel.i];
  $('invInfoText').textContent = sel ? `${ITEMS[sel].name}${inv.stackable(sel) ? ' ×' + (Me.stack[sel] || 1) : ''}: tap another slot to move it there.` : 'Tap an item, then tap another slot to move it. Items in the backpack stay with you but are not in the hotbar.';
  $('invDrop').disabled = !sel;
}
export function toggleInv() { if (open.has('invPanel')) hide('invPanel'); else { invSel = null; show('invPanel'); renderInv(); } }


// ------------------------------------------------------------------ per-frame HUD
const v3 = new THREE.Vector3(); let promptKey = '', lastDay = -1, lastClock = '';
export function updateHUD(dt) {
  const set = (id, frac, show) => { const b = $(id); b.classList.toggle('hidden', !show); if (show) b.firstElementChild.style.width = clamp(frac, 0, 1) * 100 + '%'; };
  set('barFood', Me.hunger / C.HUNGER, true); set('barHp', Me.hp / inv.maxHp(), Me.hp < inv.maxHp() - 0.5); 
  { const b = nearestBoss(P.pos.x, P.pos.z, ST), bar = $('bossBar'); bar.classList.toggle('hidden', !b); if (b) { $('bossName').textContent = ENEMIES_[b.t].name; $('bossFill').style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%'; } }
  { const f = flameInfo(), chip = $('flameChip'); chip.classList.toggle('hidden', !f); if (f) { chip.textContent = f.name; chip.style.background = '#' + f.color.toString(16).padStart(6, '0'); } }
  if (Me.fish && Me.fish.phase === 'bite') { $('fishUI').classList.remove('hidden'); $('fishTitle').textContent = 'A bite! Hold to reel!'; } else if (Me.fish && Me.fish.phase === 'reel') $('fishTitle').textContent = 'Keep the hook in the green!'; else if (!Me.fish) $('fishUI').classList.add('hidden');
  const hd = inv.heldDef(); set('barBattery', Me.battery, !!(hd && hd.kind === 'light')); set('barWarm', (Me.warm ?? 100) / 100, !!Me.cold);
  $('vignette').style.opacity = clamp(Me.dmgFlash * 0.9 + (Me.hp < 30 ? (30 - Me.hp) / 60 : 0), 0, 1);
  if (G.day !== lastDay) { lastDay = G.day; $('dayLabel').textContent = 'Day ' + G.day; }
  // clock (needs a sundial), compass, map
  const hasDial = !!G.built.sundial; $('clock').classList.toggle('hidden', !hasDial);
  if (hasDial) { const left = (G.night ? C.NIGHT_LEN : C.DAY_LEN) - G.t, s = fmtTime(left); if (s !== lastClock) { lastClock = s; $('clockTime').textContent = s; } $('clockIcon').className = G.night ? 'moon' : 'sun'; }
  $('compass').classList.toggle('hidden', !G.unlocked.compass); if (G.unlocked.compass) { $('compassDial').style.transform = `rotate(${P.camYaw}rad)`; for (const s of $('compassDial').children) s.style.transform = `translate(-50%, -50%) rotate(${-P.camYaw}rad)`; const toCamp = Math.atan2(-P.pos.x, P.pos.z); $('needle').style.transform = `rotate(${P.camYaw}rad)`; }
  $('btnMap').classList.toggle('hidden', !G.unlocked.map);
  // campfire bar pinned over the fire
  const fb = $('fireBar'), dF = Math.hypot(P.pos.x, P.pos.z);
  v3.set(0, 8.6 + G.fire.level * 0.7, 0).project(camera);
  if (v3.z < 1 && dF < 150 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1) {
    fb.classList.remove('hidden'); fb.classList.remove('far');
    const dCam = Math.hypot(camera.position.x, camera.position.y - 9, camera.position.z), wpx = clamp(15 / (2 * dCam * 0.7) * innerHeight, 70, innerWidth * 0.5), uu = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 10;
    fb.style.transform = `translate(-50%, -100%) scale(${(wpx / (36 * uu)).toFixed(3)})`; fb.style.transformOrigin = '50% 100%';
    fb.style.left = (v3.x * 0.5 + 0.5) * innerWidth + 'px'; fb.style.top = (-v3.y * 0.5 + 0.5) * innerHeight + 'px';
    const f = G.fire, max = f.level >= C.FIRE_MAX;
    $('fireText').textContent = max ? '' : `level ${f.level + 1} progress: ${f.xp}/${C.FIRE_XP[f.level]}`; $('fireText').style.display = max || dF > 75 ? 'none' : '';
    $('fireFill').style.width = (max ? clamp(f.fuel / C.FIRE_FUEL_MAX, 0, 1) : clamp(f.xp / C.FIRE_XP[f.level], 0, 1)) * 100 + '%';
    $('fuelTrack').style.display = max ? 'none' : ''; $('fuelFill').style.width = clamp(f.fuel / C.FIRE_FUEL_MAX, 0, 1) * 100 + '%'; $('fuelFill').style.background = f.fuel < 15 ? '#ff4a3a' : '#ff9a2a';
  } else fb.classList.add('hidden');
  // interaction prompt
  const best = inv.getBest(), pr = $('prompt'), prog = inv.getProgress(), key = best ? best.key + '|' + best.name + '|' + best.acts.map((a) => a.label).join(',') : '';
  if (key !== promptKey) {
    promptKey = key; pr.innerHTML = '';
    if (best && !Me.placing) {
      pr.appendChild(el('span', 'pname', best.name));
      best.acts.forEach((a, i) => { const b = el('button', i ? 'alt' : '', `<i></i><span class="k">${i ? 'R' : 'E'}</span>${a.label}`); const go = (e) => { e.preventDefault(); e.stopPropagation(); inv.doAct(i); }; b.addEventListener('touchstart', go, { passive: false }); b.addEventListener('mousedown', go); pr.appendChild(b); });
    }
    pr.classList.toggle('hidden', !best || !!Me.placing);
    const ta = $('tAct'); ta.classList.toggle('hidden', !best || !!Me.placing); if (best) ta.textContent = best.acts[0].label.replace(/\s*\(.*\)/, '');
  }
  const pi = pr.querySelector('button i'); if (pi) pi.style.width = prog && best && prog.key === best.key ? clamp(prog.t / prog.dur, 0, 1) * 100 + '%' : '0';
  { const ring = $('holdRing'), pg = inv.getProgress(); if (pg && pg.at) { v3.set(pg.at.x, pg.at.y, pg.at.z).project(camera); ring.classList.remove('hidden'); ring.style.left = (v3.x * 0.5 + 0.5) * innerWidth + 'px'; ring.style.top = (-v3.y * 0.5 + 0.5) * innerHeight + 'px'; const k = clamp(pg.t / pg.dur, 0, 1); $('holdArc').style.strokeDashoffset = (264 * (1 - k)).toFixed(1); $('holdText').textContent = Math.max(0, pg.dur - pg.t).toFixed(1) + 's';
      if (pg.key[0] === 'c') { const c = W.chests[+pg.key.slice(1)]; if (c && c.mesh) { c.mesh.rotation.z = Math.sin(performance.now() * 0.045) * 0.035 * k; c.mesh.position.y = Math.abs(Math.sin(performance.now() * 0.03)) * 0.15 * k; } } }
    else ring.classList.add('hidden'); }
  $('downed').classList.toggle('hidden', !Me.down || G.over);
  if (Me.down) { const left = inv.freeReviveLeft(), txt = left > 0 ? `Next free revive in ${Math.floor(Math.ceil(left / 60e3) / 60)}h ${Math.ceil(left / 60e3) % 60}m` : `1 free revive every ${C.FREE_REVIVE_HOURS} hours`; $('btnFreeRevive').classList.toggle('hidden', left > 0); $('freeReviveInfo').textContent = txt; $('btnOverRevive').classList.toggle('hidden', left > 0); }
  $('crosshair').classList.toggle('hidden', !(P.firstPerson || input.mouseLock));
  $('gemCount').textContent = Me.diamonds; $('coinCount').textContent = Me.coins || 0;
}

// ------------------------------------------------------------------ panels
const open = new Set();
export const anyPanel = () => open.size > 0;
export function show(id) { $(id).classList.remove('hidden'); open.add(id); input.locked = true; sfx('ui'); }
export function hide(id) { $(id).classList.add('hidden'); open.delete(id); input.locked = open.size > 0 || !G.started; }
export function hideAll() { for (const id of [...open]) hide(id); }

// crafting
let selRecipe = null;
const ICO = { w: '<i class="ci log"></i>', s: '<i class="ci screw"></i>', g: '<i class="ci gem"></i>', f: '<i class="ci fgem"></i>' };
function costHtml(r, b = G.bench) { const p = []; const have = { w: b.wood, s: b.scrap, g: b.gems, f: b.fgems }; for (const k of ['w', 's', 'g', 'f']) if (r[k]) p.push(`<span class="cp ${k} ${have[k] < r[k] ? 'no' : ''}">${ICO[k]}${r[k]}</span>`); return p.join(''); }
let craftTab = 'craft';
setTimeout(() => { for (const bt of document.querySelectorAll('#craftTabs button')) bt.onclick = () => { craftTab = bt.dataset.tab; selRecipe = null; for (const x of document.querySelectorAll('#craftTabs button')) x.classList.toggle('on', x === bt); renderCraft(); sfx('ui'); }; }, 0);
function renderCraft() {
  if (!open.has('craftPanel')) return;
  const b = G.bench;
  $('craftTitle').textContent = `Crafting Bench ${b.tier}`;
  $('craftRes').innerHTML = `<span class="cp w big">${ICO.w}${b.wood}</span><span class="cp s big">${ICO.s}${b.scrap}</span>` + (b.gems || b.tier >= 3 ? `<span class="cp g big">${ICO.g}${b.gems}</span>` : '') + (b.fgems || b.tier >= 4 ? `<span class="cp f big">${ICO.f}${b.fgems}</span>` : '');
  const tiers = $('craftTiers'); tiers.innerHTML = '';
  for (let t = 1; t <= 5; t++) tiers.appendChild(el('span', 'tier' + (t === b.tier ? ' on' : t < b.tier ? ' open' : ''), 'Tier ' + t));
  const up = BENCH_UP[b.tier];
  if (up) { const ub = el('button', 'btn gold', `Upgrade to Tier ${b.tier + 1} <span class="cost" style="display:inline-flex;margin-left:8px;gap:6px">${costHtml(up)}</span>`); ub.disabled = !canPay(up); ub.onclick = () => { act({ a: 'benchUp' }); sfx('confirm'); }; tiers.appendChild(ub); }
  const grid = $('craftGrid'); grid.innerHTML = '';
  for (const r0 of RECIPES) {
    if (r0.tier > b.tier + 1 || (r0.cat || 'craft') !== craftTab) continue; const r = costFor(r0, Me.cls);
    const done = r.once && (G.unlocked[r.id] || G.built[r.id]);
    const c = el('div', 'recipe' + (r.tier > b.tier ? ' locked' : '') + (done ? ' done' : '') + (selRecipe === r.id ? ' sel' : ''), `<img src="${icons['r_' + r.id]}" draggable="false"><div class="nm">${r.name}</div><div class="cost">${r.tier > b.tier ? 'Tier ' + r.tier : costHtml(r)}</div>`);
    c.onclick = () => { selRecipe = r.id; renderCraft(); sfx('ui'); };
    grid.appendChild(c);
  }
  const info = $('craftInfo'), rr = RECIPES.find((x) => x.id === selRecipe), r = rr && costFor(rr, Me.cls);
  if (r) {
    const done = r.once && (G.unlocked[r.id] || G.built[r.id]), locked = r.tier > b.tier;
    info.innerHTML = `<div class="grow"><b>${r.name}</b>${r.desc}</div>`;
    const btn = el('button', 'btn green', done ? 'Built' : locked ? 'Locked' : 'Craft'); btn.disabled = done || locked || !canPay(r) || !!Me.placing;
    btn.onclick = () => { act({ a: 'craft', id: r.id }); sfx('build'); if (r.place) hide('craftPanel'); else if (r.give) toast(`${r.name} is ready next to the bench`, 'good'); };
    info.appendChild(btn);
  } else info.innerHTML = '<div class="grow">Grind Logs and scrap in the Grinder, then pick something to build.</div>';
}
bus.on('benchChanged', renderCraft); bus.on('unlock', renderCraft); bus.on('built', renderCraft);
bus.on('openCraft', () => { show('craftPanel'); renderCraft(); });

// trader
const ITEM_NOTE = { old_flashlight: 'Scares the monster away at night', strong_flashlight: 'Brighter beam, bigger battery', good_axe: 'Chops trees much faster', strong_axe: 'Best axe: huge trees in a few hits', good_sack: 'Holds 15 items', giant_sack: 'Holds 25 items', spear: 'Long reach melee weapon', revolver: 'Six-shooter (spare one gives ammo)', rifle: 'Long range, heavy damage', leather_body: '15% less damage', iron_body: '30% less damage', old_rod: 'Catch fish in the lake' };
const peltImgs = {};
const peltIcon = (t) => { if (!icons[t]) return null; let im = peltImgs[t]; if (!im) { im = peltImgs[t] = new Image(); im.src = icons[t]; } return im; };
setPeltIcons(peltIcon);
function renderTrade() {
  const list = $('tradeList'); list.innerHTML = '';
  const st = G.pelt[peltKey()], steps = peltSteps(Me.cls), i = st ? st.i : 0;
  const prog = el('div', 'peltProg'); steps.forEach((p, k) => prog.appendChild(el('div', 'pslot' + (k < i ? ' done' : k === i ? ' now' : ''), `<img src="${icons[k < i && st && st.got && st.got[k] ? st.got[k] : p] || ''}">${k === i ? '<b>!</b>' : ''}`))); list.appendChild(prog);
  if (st && st.offer) {
    $('tradeSub').textContent = 'Pick ONE. The others are gone after you choose.';
    const row = el('div', 'peltCards');
    st.offer.forEach((t, k) => {
      const c = el('button', 'peltCard', `<img src="${icons[t]}"><div class="pn">${ITEMS[t].name}</div><small>${ITEM_NOTE[t] || ''}</small>`);
      c.onclick = () => { act({ a: 'peltPick', k }); sfx('confirm'); hide('tradePanel'); };
      row.appendChild(c);
    });
    list.appendChild(row);
  } else if (i >= steps.length) { $('tradeSub').textContent = 'You finished every trade. He has nothing left for you.'; }
  else { const w = steps[i]; $('tradeSub').textContent = ''; list.appendChild(el('div', 'peltWant', `<img src="${icons[w]}"><div>He wants a <b>${ITEMS[w].name}</b><small>Drop it in the dashed square at his feet, or use Give.</small></div>`)); }
}
bus.on('openTrade', () => { show('tradePanel'); renderTrade(); });
bus.on('peltState', (st, fx) => { if (fx === 1 && st.offer) { show('tradePanel'); renderTrade(); } else if (open.has('tradePanel')) renderTrade(); });
let shopIdx = 0;
function renderShop() {
  if (!open.has('shopPanel')) return;
  const s = W.shops[shopIdx], def = SHOPS[s.kind]; $('shopTitle').textContent = def.name; $('shopCoins').textContent = (Me.coins || 0) + ' coins';
  const list = $('shopList'); list.innerHTML = '';
  for (const it of def.items) {
    const pr = inv.priceOf(it), row = el('div', 'trade', `<img src="${icons[it.t]}"><div class="grow">${ITEMS[it.t].name}${ITEMS[it.t].kind === 'ammo' ? ` <small>${ITEMS[it.t].n} rounds</small>` : it.inc ? `<small>price rises by ${it.inc} each time</small>` : ''}</div><span class="price">${pr} coins</span>`);
    const b = el('button', 'btn green', 'Buy'); b.disabled = (Me.coins || 0) < pr; b.onclick = () => { inv.buy(shopIdx, it); renderShop(); };
    row.appendChild(b); list.appendChild(row);
  }
}
bus.on('openShop', (i) => { shopIdx = i; show('shopPanel'); renderShop(); });
// ------------------------------------------------------------------ anvil
function renderForge() {
  if (!open.has('forgePanel')) return;
  $('forgeBench').textContent = `${G.bench.wood} wood · ${G.bench.scrap} scrap`;
  const list = $('forgeList'); list.innerHTML = ''; const c = inv.cls();
  for (const r of FORGE) {
    const cost = forgeCost(r, c), d = ITEMS[r.id]; let ok = G.bench.wood >= cost.w && G.bench.scrap >= cost.s;
    const pills = []; if (cost.w) pills.push(`<span class="mat ${G.bench.wood >= cost.w ? 'ok' : 'no'}">${cost.w} wood</span>`); if (cost.s) pills.push(`<span class="mat ${G.bench.scrap >= cost.s ? 'ok' : 'no'}">${cost.s} scrap</span>`);
    for (const k in cost.m) { const have = inv.sackCount((t) => t === k), g = have >= cost.m[k]; if (!g) ok = false; pills.push(`<span class="mat ${g ? 'ok' : 'no'}">${have}/${cost.m[k]} ${ITEMS[k].name}</span>`); }
    const row = el('div', 'trade forgeRow', `<img src="${icons[r.id]}"><div class="grow">${d.name}<small>${r.desc}</small><div class="mats">${pills.join('')}</div></div>`);
    const b = el('button', 'btn green', 'Forge'); b.disabled = !ok; b.onclick = () => { tryForge(r, c, act, canPay, inv.sackCount, inv.removeFromSack); renderForge(); };
    row.appendChild(b); list.appendChild(row);
  }
}
bus.on('openForge', () => { show('forgePanel'); renderForge(); });
bus.on('benchChanged', renderForge); bus.on('inv', renderForge);
// ------------------------------------------------------------------ fishing minigame
{ const btn = () => $('fishBtn'); const on = (v) => (e) => { window.__fishHold = v; btn().classList.toggle('on', v); if (e.cancelable) e.preventDefault(); };
  setTimeout(() => { const b = btn(); if (!b) return; b.addEventListener('pointerdown', on(true)); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, on(false)); addEventListener('keydown', (e) => { if (e.code === 'Space' && Me.fish) { window.__fishHold = true; e.preventDefault(); } }); addEventListener('keyup', (e) => { if (e.code === 'Space') window.__fishHold = false; }); }, 0); }
bus.on('fishUI', (f) => {
  const ui = $('fishUI'); if (!f || f.phase !== 'reel') { ui.classList.add('hidden'); window.__fishHold = false; return; }
  ui.classList.remove('hidden');
  $('fishZone').style.left = ((f.zx - f.zone / 2) * 100) + '%'; $('fishZone').style.width = (f.zone * 100) + '%';
  $('fishHook').style.left = (f.mx * 100) + '%'; $('fishProg').style.width = (f.prog * 100) + '%';
});
bus.on('inv', () => renderShop());

// map (paper map: green forest, grey clearings, icons for what you have seen)
export function drawMap() {
  const cv = $('mapCanvas'), g = cv.getContext('2d'), S = cv.width, N = 80, cell = S / N, R = C.MAP_R, k = (S / 2 - 6) / R;
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const wx = ((i + 0.5) / N - 0.5) * 2 * R * 1.02, wz = ((j + 0.5) / N - 0.5) * 2 * R * 1.02, r = Math.hypot(wx, wz); if (r > R) continue;
    const bb = r > W.fogR ? null : bioAt(wx, wz); g.fillStyle = r > W.fogR ? '#1c1f24' : bb === 'snow' ? '#e4ebf2' : bb === 'corrupt' ? '#4a2a5e' : bb === 'fairy' ? '#d98ad0' : bb === 'jungle' ? (mapShade(wx, wz) < 0.36 ? '#3f6a32' : '#04502a') : (mapShade(wx, wz) < 0.36 ? '#8c8c8c' : '#087a31'); g.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
  }
  const pt = (x, z) => [S / 2 + x * k, S / 2 + z * k];
  const house = (x, z, done) => { const [a, b] = pt(x, z); g.fillStyle = '#8a3b1c'; g.beginPath(); g.moveTo(a - 12, b - 2); g.lineTo(a, b - 13); g.lineTo(a + 12, b - 2); g.fill(); g.fillStyle = '#c9662f'; g.fillRect(a - 9, b - 2, 18, 11); g.strokeStyle = '#5a2a12'; g.lineWidth = 1.5; for (let y = 1; y < 9; y += 3.5) { g.beginPath(); g.moveTo(a - 9, b + y); g.lineTo(a + 9, b + y); g.stroke(); } };
  const cross = (a, b) => { g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(a - 7, b - 7); g.lineTo(a + 7, b + 7); g.moveTo(a + 7, b - 7); g.lineTo(a - 7, b + 7); g.stroke(); };
  for (const c of W.cabins) if (Math.hypot(c.x, c.z) < W.fogR) house(c.x, c.z);
  for (const s of W.barns) if (Math.hypot(s.x, s.z) < W.fogR) { const [a, b] = pt(s.x, s.z); g.fillStyle = '#5a5f68'; g.beginPath(); g.moveTo(a - 14, b - 3); g.lineTo(a - 8, b - 13); g.lineTo(a + 8, b - 13); g.lineTo(a + 14, b - 3); g.fill(); g.fillStyle = '#b23a2e'; g.fillRect(a - 11, b - 3, 22, 13); g.fillStyle = '#f2ece2'; g.fillRect(a - 3.5, b + 1, 7, 9); }
  for (const s of W.sheds) if (Math.hypot(s.x, s.z) < W.fogR) { const [a, b] = pt(s.x, s.z); g.fillStyle = '#7d858f'; g.fillRect(a - 9, b - 8, 18, 4); g.fillStyle = '#8a6238'; g.fillRect(a - 7.5, b - 4, 15, 9); }
  for (const s of W.towers) if (Math.hypot(s.x, s.z) < W.fogR) { const [a, b] = pt(s.x, s.z); g.fillStyle = '#7a4f2b'; g.fillRect(a - 1.5, b - 6, 3, 15); g.fillRect(a - 6, b - 8, 12, 4); g.fillStyle = '#4a5568'; g.beginPath(); g.moveTo(a - 8, b - 8); g.lineTo(a, b - 16); g.lineTo(a + 8, b - 8); g.fill(); }
  for (const s of W.shops) if (Math.hypot(s.x, s.z) < W.fogR) { const [a, b] = pt(s.x, s.z); g.fillStyle = s.kind === 'market' ? '#3f9a4a' : '#c9402e'; g.fillRect(a - 10, b - 9, 20, 6); g.fillStyle = '#b98450'; g.fillRect(a - 8, b - 3, 16, 10); g.fillStyle = '#d6b13c'; g.beginPath(); g.arc(a, b + 2, 3.5, 0, 7); g.fill(); }
  for (const s of W.wells) if (Math.hypot(s.x, s.z) < W.fogR) { const [a, b] = pt(s.x, s.z); g.fillStyle = '#87858c'; g.beginPath(); g.arc(a, b, 5.5, 0, 7); g.fill(); g.fillStyle = '#1746d6'; g.beginPath(); g.arc(a, b, 3, 0, 7); g.fill(); }
  for (const s of W.sites || []) { if (Math.hypot(s.x, s.z) > W.fogR) continue; const [a, b] = pt(s.x, s.z);
    if (s.k === 'tailor') house(s.x, s.z); else if (s.k === 'lake') { g.fillStyle = '#bfe6fa'; g.beginPath(); g.arc(a, b, 22 * k + 2, 0, 7); g.fill(); }
    else if (s.k === 'dome') { g.fillStyle = '#4a4650'; g.beginPath(); g.arc(a, b, 12, Math.PI, 0); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(a, b, 5, Math.PI, 0); g.fill(); }
    else if (s.k === 'sawmill') { g.fillStyle = '#8a5a34'; g.fillRect(a - 10, b - 4, 20, 8); g.fillStyle = '#cfd6dd'; g.beginPath(); g.arc(a, b - 6, 5, 0, 7); g.fill(); }
    else { const col = { shrine: '#8fd8ff', temple: '#c9a44a', grove: '#ff7ad9', voidaltar: '#b04fff' }[s.k]; if (col) { g.fillStyle = col; g.beginPath(); g.moveTo(a, b - 11); g.lineTo(a + 9, b); g.lineTo(a, b + 11); g.lineTo(a - 9, b); g.closePath(); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); } } }
  for (const c of W.chests) { if (Math.hypot(c.x, c.z) > W.fogR) continue; const [a, b] = pt(c.x, c.z), col = { common: '#8a6a3c', good: '#3f8a3a', gold: '#e0b020', ruby: '#d02a4a', corrupt: '#9a3ad0', frost: '#9fd8ff' }[c.tier]; g.fillStyle = '#2a1c10'; g.fillRect(a - 8, b - 6, 16, 12); g.fillStyle = col; g.fillRect(a - 6.5, b - 4.5, 13, 9); g.fillStyle = '#2a1c10'; g.fillRect(a - 6.5, b - 1, 13, 1.5); if (G.chestsOpen.has(c.id)) cross(a, b); }
  for (const cc of W.cultCamps) if (Math.hypot(cc.x, cc.z) < W.fogR) { const [a, b] = pt(cc.x, cc.z); g.fillStyle = '#7a1f2b'; g.beginPath(); g.moveTo(a - 10, b + 7); g.lineTo(a, b - 10); g.lineTo(a + 10, b + 7); g.fill(); }
  if (W.stronghold && Math.hypot(W.stronghold.x, W.stronghold.z) < W.fogR) { const [a, b] = pt(W.stronghold.x, W.stronghold.z); g.fillStyle = '#4a4650'; g.fillRect(a - 13, b - 9, 26, 18); g.fillStyle = '#6f6a72'; for (let i = 0; i < 4; i++) g.fillRect(a - 13 + i * 7.2, b - 13, 4.5, 5); if (G.strongholdClear) cross(a, b); }
  for (const cg of W.cages) { const seen = G.kidFound[cg.id] || (G.built.radar && Math.hypot(cg.x, cg.z) < W.fogR); if (!seen || G.kids[cg.id] === 2) continue; const [a, b] = pt(cg.x, cg.z); g.fillStyle = '#' + cg.def.color.toString(16).padStart(6, '0'); g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); g.fillStyle = '#ffd9b5'; g.beginPath(); g.arc(a, b + 1, 5.5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 10.5, 0, 7); g.stroke(); }
  if (G.built.radar) for (const e of G.ents.values()) { if (e.st === ST.DEAD || e.t === 'bunny' || e.t === 'kid' || e.t === 'trader') continue; const [a, b] = pt(e.x, e.z); g.fillStyle = e.t === 'stalker' ? '#ff2a2a' : '#ff9a2a'; g.beginPath(); g.arc(a, b, 3.5, 0, 7); g.fill(); }
  for (const bd of G.builds.values()) if (bd.t === 'teleporter') { const [a, b] = pt(bd.x, bd.z); g.fillStyle = '#b04fd0'; g.beginPath(); g.arc(a, b, 5, 0, 7); g.fill(); }
  { const [a, b] = pt(0, 0); g.fillStyle = '#f28a1a'; g.beginPath(); g.moveTo(a, b - 15); g.quadraticCurveTo(a + 10, b - 4, a + 6, b + 5); g.lineTo(a - 6, b + 5); g.quadraticCurveTo(a - 10, b - 4, a, b - 15); g.fill(); g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(a, b + 1, 4.5, 0, 7); g.fill(); g.fillStyle = '#7a4326'; g.fillRect(a - 9, b + 5, 18, 3.5); }
  for (const p of G.players.values()) { const [a, b] = pt(p.x, p.z), me = p.id === G.myId; g.save(); g.translate(a, b); g.rotate(-p.ry + Math.PI); g.fillStyle = me ? '#f03a3a' : '#3a9af0'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); if (!me) { g.font = '800 11px Nunito, Arial'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(p.name, a, b - 12); } }
}
let mapT = 0;
export function tickPanels(dt) { if (open.has('mapPanel')) { mapT -= dt; if (mapT <= 0) { mapT = 0.5; drawMap(); } } }
export function toggleMap() { if (!G.unlocked.map) return; if (open.has('mapPanel')) hide('mapPanel'); else { show('mapPanel'); mapT = 0; } }

// pause
export function openPause() {
  show('pausePanel');
  $('inviteBox').classList.toggle('hidden', !netInfo.code); if (netInfo.code) { $('inviteCode').textContent = netInfo.code; $('playersList').textContent = 'In camp: ' + [...G.players.values()].map((p) => p.name).join(', '); }
}

// ------------------------------------------------------------------ wiring
export function initUI(h) {
  const tap = (id, fn) => { const e = $(id); const f = (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(ev); }; e.addEventListener('touchstart', f, { passive: false }); e.addEventListener('mousedown', f); };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => hide(b.dataset.close); });
  tap('btnMenu', () => openPause()); tap('btnBag', () => toggleInv());
  $('invSort').onclick = () => { inv.sortInv(); invSel = null; renderInv(); }; $('invDrop').onclick = () => { if (invSel) { inv.dropInv(invSel.where, invSel.i); invSel = null; renderInv(); } };
  tap('btnMap', toggleMap); $('mapClose').onclick = () => hide('mapPanel');
  $('btnHelp').onclick = () => { hide('pausePanel'); show('helpPanel'); }; $('btnHelp2').onclick = () => { $('helpPanel').style.zIndex = 30; show('helpPanel'); };
  $('btnCredits').onclick = () => { $('creditsPanel').style.zIndex = 30; show('creditsPanel'); };
  $('btnBadges').onclick = () => { renderBadges(); show('badgesPanel'); };
  $('btnLeave').onclick = () => h.leave(); $('btnOverLeave').onclick = () => h.leave(); $('btnRetry').onclick = () => h.retry();
  $('btnCopy').onclick = async () => { const link = inviteLink(); try { if (navigator.share && input.touch) await navigator.share({ title: GAME_TITLE, text: 'Join my camp!', url: link }); else { await navigator.clipboard.writeText(link); toast('Invite link copied', 'good'); } } catch (e) { prompt('Copy this link', link); } };
  tap('btnFreeRevive', () => inv.useFreeRevive()); $('btnOverRevive').onclick = () => inv.useFreeRevive();
  tap('btnPlace', () => inv.confirmPlace()); tap('btnRotate', () => inv.rotatePlace());
  $('btnCancelPlace').classList.add('hidden');
  // settings
  const q = $('segQuality'); q.querySelectorAll('button').forEach((b) => { b.onclick = () => { h.setQuality(b.dataset.v); q.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; });
  h.onQuality = (v) => q.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
  $('volSfx').oninput = (e) => { vol.sfx = e.target.value / 100; setVol(); saveProfile({ volSfx: vol.sfx }); }; $('volMusic').oninput = (e) => { vol.music = e.target.value / 100; setVol(); saveProfile({ volMusic: vol.music }); };
  $('camSens').oninput = (e) => { input.sens = e.target.value / 100; saveProfile({ sens: input.sens }); };
  // touch buttons
  const hold = (id, down, up) => { const e = $(id); e.addEventListener('touchstart', (ev) => { ev.preventDefault(); ev.stopPropagation(); e.classList.add('on'); down(); }, { passive: false }); const u = (ev) => { ev.preventDefault(); e.classList.remove('on'); up && up(); }; e.addEventListener('touchend', u, { passive: false }); e.addEventListener('touchcancel', u, { passive: false }); e.addEventListener('mousedown', (ev) => { ev.stopPropagation(); down(); }); e.addEventListener('mouseup', () => up && up()); };
  hold('tJump', () => { P.jumpHeld = true; }, () => { P.jumpHeld = false; });
  hold('tUse', () => { input.touchUse = true; input.touchUsePressed = true; }, () => { input.touchUse = false; });
  hold('tDrop', () => inv.dropSel());
  hold('tAct', () => inv.doAct(0));
  const sp = $('tSprint'); const tgl = (ev) => { ev.preventDefault(); ev.stopPropagation(); P.sprintToggle = !P.sprintToggle; sp.classList.toggle('on', P.sprintToggle); }; sp.addEventListener('touchstart', tgl, { passive: false }); sp.addEventListener('mousedown', tgl);
  const lk = $('tLock'); const tl = (ev) => { ev.preventDefault(); ev.stopPropagation(); input.mouseLock = !input.mouseLock; lk.classList.toggle('on', input.mouseLock); }; lk.addEventListener('touchstart', tl, { passive: false }); lk.addEventListener('mousedown', tl);
  const fit = () => { const j = Math.min(innerWidth, innerHeight) <= 500 ? 78 : 120; $('tbtns').style.setProperty('--j', j + 'px'); }; fit(); addEventListener('resize', fit);
  $('creditsText').innerHTML = `<p><b>${GAME_TITLE}</b> is an original fan-made survival game. It is not affiliated with Roblox or with the creators of any other game.</p>
  <p><b>Characters, animals and props:</b> Kenney (kenney.nl) Blocky Characters, Nature and Food kits, and Quaternius (quaternius.com) animals: CC0.</p>
  <p><b>Bear and the night Stalker ("Crow-Skull Priest"):</b> by Polyfork (polyfork.dev), CC BY 4.0.</p>
  <p><b>Music and most sound effects:</b> generated for this game with Astrocade. UI sounds: CC0.</p>
  <p><b>Fonts:</b> Gochi Hand, Patrick Hand, Nunito (SIL Open Font License).</p>
  <p><b>Tech:</b> three.js (MIT), PeerJS (MIT).</p>`;
}

// ------------------------------------------------------------------ main menu
let skinI = 0;
export function initMenu(h) {
  const drawSkin = () => { const cv = $('skinCanvas'), g = cv.getContext('2d'), im = new Image(); im.onload = () => { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 20, 300, 300); }; im.src = skinPics[SKINS[skinI]]; Me.skin = SKINS[skinI]; saveProfile(); h.skinChanged && h.skinChanged(); };
  skinI = Math.max(0, SKINS.indexOf(Me.skin)); drawSkin();
  $('skinPrev').onclick = () => { skinI = (skinI + SKINS.length - 1) % SKINS.length; drawSkin(); sfx('ui'); }; $('skinNext').onclick = () => { skinI = (skinI + 1) % SKINS.length; drawSkin(); sfx('ui'); };
  const nm = $('nameInput'); nm.value = Me.name || ''; nm.oninput = () => { Me.name = nm.value.trim().slice(0, 14); saveProfile(); };
  const renderClasses = () => {
    const list = $('classList'); list.innerHTML = ''; $('menuGems').querySelector('b').textContent = Me.diamonds;
    for (const c of CLASSES) {
      const owned = Me.owned.includes(c.id);
      const b = el('button', 'cls' + (Me.cls === c.id ? ' sel' : '') + (owned ? '' : ' locked'), `<div class="grow">${c.name}<small>${c.desc}</small></div>${owned ? '' : `<span class="price">${c.cost} gems</span>`}`);
      b.onclick = () => { if (!owned) { if (Me.diamonds >= c.cost) { Me.diamonds -= c.cost; Me.owned.push(c.id); Me.cls = c.id; sfx('levelup'); } else { $('menuStatus').textContent = `${c.name} costs ${c.cost} gems. Earn gems by rescuing kids, opening gold chests and surviving.`; sfx('click'); return; } } else Me.cls = c.id; saveProfile(); renderClasses(); sfx('ui'); };
      list.appendChild(b);
    }
  };
  renderClasses(); bus.on('gems', renderClasses);
  const status = (t) => { $('menuStatus').textContent = t; };
  const name = () => { if (!Me.name) { Me.name = 'Camper' + Math.floor(Math.random() * 90 + 10); nm.value = Me.name; saveProfile(); } };
  // ---- new world
  const form = { ...defaultCfg() };
  const drawSettings = () => {
    const box = $('wSettings'); box.innerHTML = '';
    for (const k in SETTINGS) {
      const row = el('div', 'row'); row.appendChild(el('label', '', SETTINGS[k].label));
      const seg = el('div', 'seg');
      SETTINGS[k].opts.forEach((o, i) => { const b = el('button', form[k] === i ? 'on' : '', o); b.onclick = () => { form[k] = i; drawSettings(); sfx('ui', 0.4); }; seg.appendChild(b); });
      row.appendChild(seg); box.appendChild(row);
    }
    $('wModeInfo').textContent = form.mode === 1 ? 'Endless Camp: there is no Day 99 ending and you can never lose. If everyone falls you all wake up by the fire. The world is saved on every player\'s device, so you can come back to it hours or days later.' : 'Classic: survive to Day 99. If everyone is down at the same time the run ends (free revives still work).';
  };
  $('btnNew').onclick = () => { name(); drawSettings(); $('wStatus').textContent = ''; show('newPanel'); };
  $('wCreate').onclick = async () => {
    const b = $('wCreate'); if (b.disabled) return; b.disabled = true; $('wStatus').textContent = form.online ? 'Opening your camp...' : '';
    try { await h.create({ ...form, name: ($('wName').value.trim() || 'My Camp').slice(0, 24), seedText: $('wSeed').value.trim() }); }
    catch (e) { $('wStatus').textContent = e.message || String(e); } finally { b.disabled = false; }
  };
  // ---- my worlds
  const drawWorlds = () => {
    const list = $('worldList'); list.innerHTML = ''; const all = listWorlds();
    if (!all.length) list.appendChild(el('p', 'sub', 'No saved worlds yet. Create one with "New world" or join a friend.'));
    for (const w of all) {
      const row = el('div', 'wrow', `<div class="grow"><b>${esc(w.name)}</b><small><span class="tag ${w.mode === 1 ? 'end' : ''}">${w.mode === 1 ? 'Endless' : 'Classic'}</span><span class="tag ${w.online ? 'on' : ''}">${w.online ? 'Friends · ' + (w.code || '') : 'Solo'}</span>Day ${w.day} · ${ago(w.updated)}${w.guest ? ' · copy from a friend' : ''}</small></div>`);
      const pl = el('button', 'btn green', 'Play'), ex = el('button', 'btn', 'Export'), del = el('button', 'btn red', 'Delete');
      pl.onclick = async () => { pl.disabled = true; status('Opening ' + w.name + '...'); try { hide('worldsPanel'); await h.play(w.id); } catch (e) { status(e.message || String(e)); } pl.disabled = false; };
      ex.onclick = () => exportWorld(w.id, input.touch);
      del.onclick = () => { if (del.dataset.sure) { deleteWorld(w.id); drawWorlds(); refreshWorlds(); } else { del.dataset.sure = 1; del.textContent = 'Sure?'; setTimeout(() => { delete del.dataset.sure; del.textContent = 'Delete'; }, 2500); } };
      row.append(pl, ex, del); list.appendChild(row);
    }
  };
  $('btnWorlds').onclick = () => { drawWorlds(); show('worldsPanel'); };
  $('wImport').onclick = () => $('wFile').click();
  $('wFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const w = await importWorldFile(f); toast(`Imported "${w.cfg.name}" (Day ${w.snap.day})`, 'good'); drawWorlds(); refreshWorlds(); } catch (err) { toast(err.message || 'Import failed', 'bad'); } };
  $('btnJoin').onclick = () => { name(); const code = $('codeInput').value.trim().toUpperCase(); if (code.length < 4) { status('Type the room code your friend gave you.'); return; } status('Looking for camp ' + code + '...'); h.join(code).catch((e) => status(e.message || 'Could not join')); };
  $('btnContinue').onclick = () => { name(); status('Opening your camp...'); h.cont().catch((e) => status(e.message || String(e))); };
  $('btnExport').onclick = () => h.exportCurrent();
  const j = new URLSearchParams(location.search).get('join'); if (j) { $('codeInput').value = j.toUpperCase().slice(0, 6); status('Invite code filled in. Pick your camper and press Join.'); }
}
export function renderBadges() {
  const list = $('badgeList'); list.innerHTML = ''; let got = 0;
  for (const b of BADGES) { const ok = !!(Me.badges || {})[b.id]; if (ok) got++; list.appendChild(el('div', 'badge' + (ok ? ' got' : ''), `<span class="bi">${ok ? '★' : '☆'}</span><div><b>${b.name}</b><small>${b.desc}${!ok && b.stat ? ' · ' + badgeProgress(b) : ''}</small></div><span class="gem">+${b.gems}</span>`)); }
  $('badgeCount').textContent = `${got} / ${BADGES.length}`;
}
export function showMenu(v) { $('menu').classList.toggle('hidden', !v); $('hud').classList.toggle('hidden', v); document.body.classList.toggle('ingame', !v); input.locked = v; }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function refreshWorlds() {
  const all = listWorlds(); let last = null; try { last = localStorage.getItem('emberwood.last'); } catch (e) { /* ignore */ }
  const w = all.find((x) => x.id === last) || all[0];
  $('btnContinue').classList.toggle('hidden', !w); if (w) $('contName').textContent = `${w.name} (Day ${w.day})`;
  $('worldCount').textContent = all.length ? `(${all.length})` : '';
}
export function setLoad(frac, text) { $('loadFill').style.width = Math.round(frac * 100) + '%'; if (text) $('loadText').textContent = text; }
export function hideLoading() { const l = $('loading'); l.style.opacity = 0; setTimeout(() => l.classList.add('hidden'), 520); }
