// Game rules: minting trees, Leaves that grow on them, levels.
import { store } from './store.js';
import { speciesById } from './species.js';
import { estimate, RARITY } from './carbon.js';
import * as cloud from './cloud.js';

export const RULES = {
  dupBlockM: 4, // no second tree within this distance of a registered one
  dupAskM: 14, // inside this distance the steward must confirm it is a different tree
  goodAccuracyM: 25,
  weakAccuracyM: 60,
};

export const LEVELS = [
  { xp: 0, name: 'Seedling' },
  { xp: 30, name: 'Sapling' },
  { xp: 90, name: 'Tree Friend' },
  { xp: 200, name: 'Grove Keeper' },
  { xp: 420, name: 'Canopy Ranger' },
  { xp: 800, name: 'Forest Guardian' },
  { xp: 1500, name: 'Elder Steward' },
  { xp: 3000, name: 'Arborium' },
];

export const state = { profile: null, trees: [], ready: false };

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => listeners.forEach((fn) => fn(what));

const SEC_PER_YEAR = 365.25 * 86400;
export const MIN_GATHER = 0.001; // smaller amounts stay on the tree and keep growing

export function distanceM(lat1, lng1, lat2, lng2) {
  const R = 6371008.8, r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Crockford base32 without look-alike letters, grouped for reading aloud.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  let s = '';
  for (const x of b) s += B32[x & 31];
  return `ARB-${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function sha256Hex(blob) {
  const buf = await blob.arrayBuffer();
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Since 2.2.0 every figure has a source. Trees registered before get the new figures; Leaves already grown are kept.
// A size of exactly 30 cm or 8 m with no record of who gave it is most likely the old starting value, not something
// anybody saw, so it is emptied until the owner sets it.
export const MODEL = 2;
export const sized = (t) => t.dbh > 0 && t.height > 0;
function figures(t) {
  const e = sized(t) ? estimate(t.dbh, t.height, speciesById(t.speciesId)) : { stored: 0, year: 0, age: null, rarity: t.rarity };
  Object.assign(t, { co2Stored: e.stored, co2Year: e.year, age: e.age, rarity: e.rarity, model: MODEL });
}
async function reviseTrees(now = Date.now()) {
  for (const t of state.trees.filter((x) => x.model !== MODEL && !x.cloud)) {
    t.kept = ripe(t, now);
    t.lastCollected = now;
    if (!t.dbhFrom && !t.heightFrom) {
      if (t.dbh === 30) t.dbh = null;
      if (t.height === 8) t.height = null;
    }
    if (t.idSource === 'steward' && t.speciesId === 'unknown-broadleaf') {
      const sp = speciesById('unknown-tree');
      Object.assign(t, { speciesId: sp.id, common: sp.c, sci: sp.s });
    }
    figures(t);
    await store.putTree(t);
  }
}

// The owner gives a missing size. Leaves, XP and the card stay.
export async function setSize(id, size) {
  const t = state.trees.find((x) => x.id === id);
  if (!t) return;
  if (size.dbh > 0) Object.assign(t, { dbh: size.dbh, dbhFrom: 'steward' });
  if (size.height > 0) Object.assign(t, { height: size.height, heightFrom: 'steward' });
  if (sized(t)) { t.kept = ripe(t); t.lastCollected = Date.now(); figures(t); }
  await store.putTree(t);
  emit('size');
}

export async function init() {
  state.profile = (await store.getProfile()) || null;
  state.trees = (await store.listTrees()).sort((a, b) => b.mintedAt - a.mintedAt);
  await reviseTrees();
  state.ready = true;
  emit('init');
  if (state.profile) sync();
}

// ---------- shared registry ----------
// The server is the source of truth for balances, ownership and carbon once a tree is
// registered there. Local-only trees (made offline) are pushed on the next sync.
export const cloudOn = () => cloud.enabled && Boolean(state.profile?.key);
let syncing = null;

function applySteward(st) {
  if (!st) return;
  Object.assign(state.profile, { cloudId: st.id, balance: Number(st.balance), earned: Number(st.earned), xp: st.xp });
}

function mergeServerTree(local, srv) {
  return Object.assign(local || {}, srv, {
    id: local?.id || srv.id,
    thumb: srv.thumb || local?.thumb || '',
    cloud: true,
    price: srv.price == null ? null : Number(srv.price),
  });
}

export function sync() {
  if (!cloudOn()) return Promise.resolve(false);
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  const p = state.profile;
  if (!p.key) { p.key = cloud.newKey(); await store.saveProfile(p); }
  try {
    if (!p.cloudId || p.renamed) { // joining again with the same key updates the name there
      const name = p.name;
      applySteward(await cloud.rpc('arb_join', { p_key: p.key, p_name: name }));
      if (p.name === name) delete p.renamed;
    }
    for (const t of state.trees.filter((x) => !x.cloud && !x.conflict)) {
      const r = await pushMint(t, Boolean(t.confirmedDistinct));
      if (r.ok) { mergeServerTree(t, r.tree); delete t.cardThumb; } else t.conflict = r.reason;
      await store.putTree(t);
    }
    const me = await cloud.rpc('arb_me', { p_key: p.key });
    applySteward(me.steward);
    const seen = new Set();
    for (const srv of me.trees) {
      seen.add(srv.token);
      // look up at each step: a purchase or mint may land while this sync is running
      let t = state.trees.find((x) => x.token === srv.token);
      if (!t) {
        const full = await cloud.rpc('arb_tree', { p_token: srv.token }).catch(() => null);
        t = state.trees.find((x) => x.token === srv.token);
        if (!t) { t = mergeServerTree(null, { ...srv, thumb: full?.thumb || '' }); state.trees.push(t); }
      } else mergeServerTree(t, srv);
      await store.putTree(t);
    }
    // registered trees that are no longer ours (sold, or released on another device)
    for (const t of state.trees.filter((x) => x.cloud && !seen.has(x.token))) await store.deleteTree(t.id);
    const keep = new Map();
    for (const x of state.trees) if ((!x.cloud || seen.has(x.token)) && !keep.has(x.token)) keep.set(x.token, x);
    state.trees = [...keep.values()].sort((a, b) => b.mintedAt - a.mintedAt);
    p.syncedAt = Date.now();
    await store.saveProfile(p);
    emit('sync');
    return true;
  } catch (err) {
    if (!err.offline) console.warn('sync', err);
    return false;
  }
}

function mintPayload(t) {
  const { token, speciesId, common, sci, lat, lng, accuracy, place, dbh, height, health, idSource, confidence, photoHash, osmId, thumb } = t;
  return { token, speciesId, common, sci, lat, lng, accuracy, place, dbh, height, health, idSource, confidence, photoHash, osmId, thumb: t.cardThumb || thumb };
}

async function pushMint(t, confirm) {
  for (let i = 0; i < 3; i++) {
    const r = await cloud.rpc('arb_mint', { p_key: state.profile.key, p_tree: mintPayload(t), p_confirm: confirm });
    if (r.ok || r.reason !== 'token_taken') return r;
    t.token = newToken();
  }
  return { ok: false, reason: 'token_taken' };
}

// Registered trees around a spot, from everyone (falls back to this device's grove offline).
export async function treesAround(lat, lng, radiusM = RULES.dupAskM) {
  const local = nearbyTrees(lat, lng, radiusM).map(({ tree, dist }) => ({ tree, dist }));
  if (!cloudOn()) return local;
  try {
    const remote = await cloud.rpc('arb_check_spot', { p_lat: lat, p_lng: lng }, { timeout: 8000 });
    const have = new Set(local.map((x) => x.tree.token));
    for (const r of remote) {
      if (have.has(r.token) || r.dist > radiusM) continue;
      local.push({ tree: { id: `cloud:${r.token}`, token: r.token, common: r.common, thumb: r.thumb || '', ownerName: r.ownerName, rarity: r.rarity }, dist: Number(r.dist) });
    }
    return local.sort((a, b) => a.dist - b.dist);
  } catch { return local; }
}

export class MintRefused extends Error {
  constructor(reason, nearby = []) { super(reason); this.reason = reason; this.nearby = nearby; }
}

export const NAME_MAX = 24;
const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

export async function createProfile(name) {
  state.profile = {
    id: crypto.randomUUID(),
    name: cleanName(name) || 'Steward',
    createdAt: Date.now(),
    balance: 0,
    xp: 0,
    earned: 0,
    sound: true,
    key: cloud.newKey(),
  };
  await store.saveProfile(state.profile);
  emit('profile');
  sync();
}

// Changes only the name: trees, XP, rank and Leaves stay. False when there is no name to save.
export async function renameSteward(raw) {
  const name = cleanName(raw), p = state.profile;
  if (!name) return false;
  if (name === p.name) return true;
  const renamed = { ...p, name };
  if (cloudOn()) renamed.renamed = true; // told to the shared registry on the next sync
  const trees = state.trees.map((t) => ({ ...t, ownerName: name }));
  await store.saveNamed(renamed, trees);
  Object.assign(p, renamed);
  state.trees.forEach((t) => { t.ownerName = name; });
  emit('profile');
  sync();
  return true;
}

export async function updateProfile(patch) {
  Object.assign(state.profile, patch);
  await store.saveProfile(state.profile);
  emit('profile');
}

// Reading photos with AI: null until the person is asked, then their answer.
export const aiPhotos = () => state.profile?.aiPhotos ?? null;

export function level(xp = state.profile?.xp || 0) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return { index: i, name: cur.name, next: next?.name, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1, toNext: next ? next.xp - xp : 0 };
}

// Leaves grown on one tree since they were last gathered. 1 Leaf = 1 kg CO₂ (estimated).
export function ripe(tree, now = Date.now()) {
  if (!earning(tree)) return 0;
  return (tree.kept || 0) + Math.max(0, (tree.co2Year / SEC_PER_YEAR) * ((now - tree.lastCollected) / 1000));
}
export const ripeAll = (now = Date.now()) => state.trees.reduce((s, t) => s + ripe(t, now), 0);
// With the registry on, only registered trees earn; offline captures start once they sync.
export const earning = (t) => !(cloud.enabled && state.profile?.key) || t.cloud === true;
export const ratePerDay = () => state.trees.filter(earning).reduce((s, t) => s + t.co2Year / 365.25, 0);
export const capturedSinceMint = (now = Date.now()) =>
  state.trees.filter(earning).reduce((s, t) => s + (t.co2Year / SEC_PER_YEAR) * ((now - t.mintedAt) / 1000), 0);

export function nearbyTrees(lat, lng, radiusM) {
  return state.trees
    .map((t) => ({ tree: t, dist: distanceM(lat, lng, t.lat, t.lng) }))
    .filter((x) => x.dist <= radiusM)
    .sort((a, b) => a.dist - b.dist);
}

// Turn a finished capture into a registered tree and pay the discovery bonus.
export async function mint(capture) {
  if (!(capture.dbh > 0 && capture.height > 0)) throw new Error('A tree needs a trunk size and a height'); // never made up
  const sp = speciesById(capture.speciesId);
  const est = estimate(capture.dbh, capture.height, sp);
  const now = Date.now();
  const tree = {
    id: crypto.randomUUID(),
    token: newToken(),
    owner: state.profile.id,
    ownerName: state.profile.name,
    lat: capture.lat,
    lng: capture.lng,
    accuracy: capture.accuracy,
    place: capture.place || '',
    speciesId: sp.id,
    common: capture.common || sp.c,
    sci: capture.sci || sp.s,
    idSource: capture.idSource, // 'ai' | 'map' | 'steward'
    confidence: capture.confidence ?? null,
    dbh: capture.dbh,
    height: capture.height,
    dbhFrom: capture.dbhFrom, // who gave each size: 'ai' | 'map' | 'steward'
    heightFrom: capture.heightFrom,
    health: capture.health || '',
    co2Stored: est.stored,
    co2Year: est.year,
    age: est.age,
    rarity: est.rarity,
    model: MODEL,
    osmId: capture.osmId || null,
    photoHash: capture.photoHash,
    thumb: capture.thumb,
    cardThumb: capture.cardThumb,
    confirmedDistinct: Boolean(capture.confirmedDistinct),
    mintedAt: now,
    lastCollected: now,
    cloud: false,
  };
  if (cloudOn()) {
    try {
      if (!state.profile.cloudId) applySteward(await cloud.rpc('arb_join', { p_key: state.profile.key, p_name: state.profile.name }));
      const r = await pushMint(tree, tree.confirmedDistinct);
      if (!r.ok) throw new MintRefused(r.reason, r.nearby || []);
      const before = level();
      mergeServerTree(tree, r.tree);
      delete tree.cardThumb;
      await store.putTree(tree, capture.photo);
      state.trees.unshift(tree);
      applySteward(r.steward);
      await store.saveProfile(state.profile);
      await store.addLedger({ at: now, kind: 'discovery', amount: r.bonus, treeId: tree.id, note: `Discovered ${tree.common} · ${RARITY[tree.rarity].name}` });
      const after = level();
      emit('mint');
      return { tree, bonus: r.bonus, xp: r.xp, firstOfSpecies: r.firstOfSpecies, levelUp: after.index > before.index ? after : null };
    } catch (err) {
      if (!err.offline) throw err; // refused or server error: tell the steward
      // offline: register on the device now, push to the registry on the next sync
    }
  }
  const r = RARITY[tree.rarity];
  const firstOfSpecies = !sp.id.startsWith('unknown-') && !state.trees.some((t) => t.speciesId === tree.speciesId);
  const xp = r.xp + (firstOfSpecies ? 15 : 0);
  const before = level();
  await store.putTree(tree, capture.photo);
  state.trees.unshift(tree);
  state.profile.balance += r.bonus;
  state.profile.earned += r.bonus;
  state.profile.xp += xp;
  await store.saveProfile(state.profile);
  await store.addLedger({ at: now, kind: 'discovery', amount: r.bonus, treeId: tree.id, note: `Discovered ${tree.common} · ${r.name}` });
  const after = level();
  emit('mint');
  return { tree, bonus: r.bonus, xp, firstOfSpecies, levelUp: after.index > before.index ? after : null };
}

// Gather the Leaves from some or all trees into the wallet.
export async function collect(ids = null) {
  const now = Date.now();
  if (cloudOn()) {
    const picked = state.trees.filter((t) => t.cloud && (!ids || ids.includes(t.id)) && ripe(t, now) >= MIN_GATHER);
    if (!picked.length) return 0;
    const r = await cloud.rpc('arb_gather', { p_key: state.profile.key, p_tokens: picked.map((t) => t.token) });
    const at = new Map(r.trees.map((x) => [x.token, x.lastCollected]));
    for (const t of picked) if (at.has(t.token)) { t.lastCollected = Math.min(now, at.get(t.token)); t.kept = 0; await store.putTree(t); }
    applySteward(r.steward);
    await store.saveProfile(state.profile);
    const total = Number(r.amount);
    if (total > 0) {
      await store.addLedger({ at: now, kind: 'gather', amount: total, note: picked.length === 1 ? `Gathered from ${picked[0].common}` : `Gathered from ${picked.length} trees` });
      emit('collect');
    }
    return total;
  }
  const picked = state.trees.filter((t) => !ids || ids.includes(t.id));
  let total = 0;
  for (const t of picked) {
    const amt = ripe(t, now);
    if (amt < MIN_GATHER) continue;
    total += amt;
    t.lastCollected = now;
    t.kept = 0;
    await store.putTree(t);
  }
  if (total > 0) {
    state.profile.balance += total;
    state.profile.earned += total;
    await store.saveProfile(state.profile);
    await store.addLedger({ at: now, kind: 'gather', amount: total, note: picked.length === 1 ? `Gathered from ${picked[0].common}` : `Gathered from ${picked.length} trees` });
    emit('collect');
  }
  return total;
}

export async function releaseTree(id) {
  const t = state.trees.find((x) => x.id === id);
  if (!t) return;
  if (cloudOn() && t.cloud) {
    const r = await cloud.rpc('arb_release', { p_key: state.profile.key, p_token: t.token });
    applySteward(r.steward);
    await store.saveProfile(state.profile);
  } else await collect([id]);
  await store.deleteTree(id);
  state.trees = state.trees.filter((x) => x.id !== id);
  await store.addLedger({ at: Date.now(), kind: 'release', amount: 0, note: `Released ${t.common} (${t.token})` });
  emit('release');
}

export function stats() {
  const species = new Set(state.trees.map((t) => t.speciesId).filter((id) => !id.startsWith('unknown-')));
  return {
    trees: state.trees.length,
    species: species.size,
    stored: state.trees.reduce((s, t) => s + t.co2Stored, 0),
    perYear: state.trees.reduce((s, t) => s + t.co2Year, 0),
  };
}

// ---------- Canopy Exchange ----------
export const market = () => cloud.rpc('arb_market', { p_limit: 80 });
export const worldStats = () => cloud.rpc('arb_stats', {});
export const worldTree = (token) => cloud.rpc('arb_tree', { p_token: token });
export const worldTrees = (s, w, n, e) => cloud.rpc('arb_world', { p_south: s, p_west: w, p_north: n, p_east: e, p_limit: 800 }, { timeout: 10000 });

export async function listTree(id, price) {
  const t = state.trees.find((x) => x.id === id);
  const r = await cloud.rpc('arb_list', { p_key: state.profile.key, p_token: t.token, p_price: price });
  t.price = Number(r.price); t.listingId = r.listingId;
  await store.putTree(t);
  emit('market');
}

export async function unlistTree(id) {
  const t = state.trees.find((x) => x.id === id);
  await cloud.rpc('arb_unlist', { p_key: state.profile.key, p_token: t.token });
  t.price = null; t.listingId = null;
  await store.putTree(t);
  emit('market');
}

export async function buy(listingId, price) {
  if (!state.profile.cloudId) applySteward(await cloud.rpc('arb_join', { p_key: state.profile.key, p_name: state.profile.name }));
  const r = await cloud.rpc('arb_buy', { p_key: state.profile.key, p_listing: listingId });
  if (!r.ok) return r;
  const tree = mergeServerTree(state.trees.find((x) => x.token === r.tree.token) || null, r.tree);
  await store.putTree(tree);
  if (!state.trees.includes(tree)) state.trees.unshift(tree);
  applySteward(r.steward);
  await store.saveProfile(state.profile);
  await store.addLedger({ at: Date.now(), kind: 'buy', amount: -Number(price || 0), treeId: tree.id, note: `Bought ${tree.common} (${tree.token})` });
  emit('buy');
  return { ok: true, tree };
}

export async function cloudLedger(limit = 60) {
  return cloud.rpc('arb_ledger', { p_key: state.profile.key, p_limit: limit });
}
