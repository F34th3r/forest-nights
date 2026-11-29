// Saved worlds: several per device, each one a full world snapshot plus this player's own inventory.
// Online worlds keep their room code, so whoever opens the world first becomes the host again.
const IDX = 'emberwood.worlds.v1';
const key = (id) => 'emberwood.world.' + id;
export const morningKey = (id) => 'emberwood.world.' + id + '.morning';

export const SETTINGS = {
  mode: { label: 'Mode', opts: ['Classic (99 days)', 'Endless Camp'] },
  online: { label: 'Players', opts: ['Solo', 'With friends'] },
  diff: { label: 'Difficulty', opts: ['Easy', 'Normal', 'Hard', 'Nightmare'] },
  dayLen: { label: 'Day length', opts: ['Short', 'Normal', 'Long'] },
  trees: { label: 'Trees', opts: ['Few', 'Normal', 'Many'] },
  animals: { label: 'Animals', opts: ['Few', 'Normal', 'Many'] },
  loot: { label: 'Loot', opts: ['Scarce', 'Normal', 'Plenty'] },
  monster: { label: 'Night monster', opts: ['Off', 'On'] },
  raids: { label: 'Cultist raids', opts: ['Off', 'On'] },
  hunger: { label: 'Hunger', opts: ['Off', 'Slow', 'Normal'] },
};
export const defaultCfg = () => ({ name: 'My Camp', mode: 0, online: 1, diff: 1, dayLen: 1, trees: 1, animals: 1, loot: 1, monster: 1, raids: 1, hunger: 2, gen: 2 });
export const newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function readIdx() { try { return JSON.parse(localStorage.getItem(IDX) || '[]'); } catch (e) { return []; } }
function writeIdx(l) { try { localStorage.setItem(IDX, JSON.stringify(l)); } catch (e) { /* full */ } }
export function listWorlds() { return readIdx().sort((a, b) => b.updated - a.updated); }
export function loadWorld(id) { try { const w = JSON.parse(localStorage.getItem(key(id)) || 'null'); return w && w.v === 2 ? w : null; } catch (e) { return null; } }
export function loadMorning(id) { try { const w = JSON.parse(localStorage.getItem(morningKey(id)) || 'null'); return w && w.v === 2 ? w : null; } catch (e) { return null; } }
export function saveWorld(w, morning = false) {
  w.v = 2; w.updated = Date.now();
  const s = JSON.stringify(w);
  try { localStorage.setItem(key(w.id), s); if (morning) localStorage.setItem(morningKey(w.id), s); }
  catch (e) { // storage full: drop the oldest morning copies and try once more
    for (const m of listWorlds().reverse()) localStorage.removeItem(morningKey(m.id));
    try { localStorage.setItem(key(w.id), s); } catch (e2) { return false; }
  }
  const l = readIdx().filter((x) => x.id !== w.id);
  l.push({ id: w.id, name: w.cfg.name, mode: w.cfg.mode, online: w.cfg.online, code: w.cfg.code, day: w.snap ? w.snap.day : 1, updated: w.updated, guest: !!w.guest });
  writeIdx(l); return true;
}
export function deleteWorld(id) { localStorage.removeItem(key(id)); localStorage.removeItem(morningKey(id)); writeIdx(readIdx().filter((x) => x.id !== id)); }

export async function exportWorld(id, share) {
  const w = loadWorld(id); if (!w) return false;
  const name = (w.cfg.name || 'world').replace(/[^a-z0-9 _-]/gi, '').trim().replace(/\s+/g, '_') || 'world';
  const blob = new Blob([JSON.stringify({ format: 'emberwood-world', ...w })], { type: 'application/json' });
  const file = `${name}_day${w.snap ? w.snap.day : 1}.emberwood.json`;
  try { if (share && navigator.canShare && navigator.canShare({ files: [new File([blob], file, { type: 'application/json' })] })) { await navigator.share({ files: [new File([blob], file, { type: 'application/json' })], title: w.cfg.name }); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  return true;
}
export async function importWorldFile(f) {
  const txt = await f.text(); const w = JSON.parse(txt);
  if (!w || w.format !== 'emberwood-world' || w.v !== 2 || !w.cfg || !w.snap) throw new Error('That is not an Emberwood world file');
  delete w.format; w.guest = false;
  if (!saveWorld(w)) throw new Error('Not enough storage space on this device');
  return w;
}
// v1.x kept a single save. Turn it into a world in the list once (with the old, denser forest so it loads unchanged).
export function migrateOld() {
  for (const k of ['emberwood.save.v2', 'emberwood.save.v1']) {
    let s = null; try { s = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { /* ignore */ }
    if (!s || !s.snap) continue;
    const cfg = { ...defaultCfg(), name: 'My first camp', trees: 3, gen: 1, seed: s.snap.seed, code: s.code || undefined, id: newId() };
    s.snap.cfg = cfg;
    saveWorld({ id: cfg.id, cfg, snap: s.snap, me: s.me });
    try { const m = JSON.parse(localStorage.getItem(k.replace('save', 'morning')) || 'null'); if (m && m.snap) { m.snap.cfg = cfg; localStorage.setItem(morningKey(cfg.id), JSON.stringify({ v: 2, id: cfg.id, cfg, snap: m.snap, me: m.me })); } } catch (e) { /* ignore */ }
    localStorage.removeItem(k); localStorage.removeItem(k.replace('save', 'morning'));
  }
}
export function ago(t) { const s = (Date.now() - t) / 1000; if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400 * 2) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' days ago'; }
