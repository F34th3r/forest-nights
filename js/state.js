// Shared game state. G is the replicated world state (the host owns it), Me is the local player's own state.
import { C, DIFFS } from './config.js';

export const G = {};
export const Me = {};
export function resetState(seed, role = 'solo') {
  Object.assign(G, {
    role, seed, myId: G.myId || 'p' + Math.random().toString(36).slice(2, 8), started: false, cfg: G.cfg || { diff: 1, trees: 1, animals: 1, loot: 1, monster: 1, raids: 1, hunger: 2, mode: 0, dayLen: 1 },
    day: 1, t: 0, night: false, nights: 0, skipNight: false,
    fire: { level: 1, xp: 0, fuel: 55 },
    bench: { tier: 1, wood: 0, scrap: 0, gems: 0, fgems: 0 },
    unlocked: {}, built: {},
    items: new Map(), ents: new Map(), builds: new Map(), players: new Map(),
    chestsOpen: new Set(), bushes: new Map(), deadTrees: new Map(), kids: { dino: 0, kraken: 0, squid: 0, koala: 0 }, kidFound: {},
    nextId: 1, over: false, won: false, traderDay: false, pelt: {}, pot: [], strongholdClear: false, campsCleared: {}, nodes: new Map(), wx: 'clear', evt: null, anvil: { front: false, back: false, base: false }, flame: null, bossDead: {},
  });
  Object.assign(Me, {
    hp: C.HP, hunger: C.HUNGER * 0.72, hotbar: [], bag: [], stack: {}, coins: 0, buys: {}, sel: 0, sack: [], ammo: {}, mag: {}, battery: 1, lightOn: false, down: false,
    cls: Me.cls || 'camper', skin: Me.skin || 'a', name: Me.name || 'Camper', diamonds: Me.diamonds || 0,
    warm: 100, blessDay: -1, useCd: 0, reloadT: 0, placing: null, healT: 0, invuln: 0, dmgFlash: 0, stats: { chopped: 0, kills: 0 },
  });
}
export const isHost = () => G.role !== 'client';
export const kidsSaved = () => Object.values(G.kids).filter((v) => v === 2).length;
export const bedCount = () => ['old_bed', 'bed', 'good_bed', 'giant_bed'].filter((b) => G.built[b]).length;
export const daysPerNight = () => 1 + bedCount() + kidsSaved();

// tiny event bus so logic can talk to UI / audio / fx without importing them
const handlers = {};
export const bus = {
  on(k, f) { (handlers[k] = handlers[k] || []).push(f); },
  emit(k, ...a) { const h = handlers[k]; if (h) for (const f of h) f(...a); },
};
export const toast = (text, cls = '') => bus.emit('toast', text, cls);

// persistent profile (diamonds, look, settings)
const PKEY = 'emberwood.profile.v1';
export function loadProfile() { try { const p = JSON.parse(localStorage.getItem(PKEY) || '{}'); Object.assign(Me, { name: p.name || '', skin: p.skin || 'a', cls: p.cls || 'camper', diamonds: p.diamonds || 0, owned: p.owned || ['camper'], freeReviveAt: p.freeReviveAt || 0, badges: p.badges || {}, life: p.life || {} }); return p; } catch (e) { Me.owned = ['camper']; return {}; } }
export function saveProfile(extra = {}) { try { const old = JSON.parse(localStorage.getItem(PKEY) || '{}'); localStorage.setItem(PKEY, JSON.stringify(Object.assign(old, { name: Me.name, skin: Me.skin, cls: Me.cls, diamonds: Me.diamonds, owned: Me.owned, freeReviveAt: Me.freeReviveAt || 0 }, extra))); } catch (e) { /* storage may be unavailable */ } }

// game-time scheduler (so delays follow the simulation clock, not the wall clock)
const timers = [];
export function later(sec, fn) { timers.push({ t: sec, fn }); }
export function tickTimers(dt) { for (let i = timers.length - 1; i >= 0; i--) { const tm = timers[i]; tm.t -= dt; if (tm.t <= 0) { timers.splice(i, 1); try { tm.fn(); } catch (e) { console.error(e); } } } }

export const diff = () => DIFFS[G.cfg && G.cfg.diff != null ? G.cfg.diff : 1];
export const endless = () => !!(G.cfg && G.cfg.mode === 1);
