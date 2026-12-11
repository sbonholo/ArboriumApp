// Game rules: minting trees, Leaves that grow on them, levels.
import { store } from './store.js';
import { speciesById } from './species.js';
import { estimate, RARITY } from './carbon.js';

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

export async function init() {
  state.profile = (await store.getProfile()) || null;
  state.trees = (await store.listTrees()).sort((a, b) => b.mintedAt - a.mintedAt);
  state.ready = true;
  emit('init');
}

export async function createProfile(name) {
  state.profile = {
    id: crypto.randomUUID(),
    name: name.trim().slice(0, 24) || 'Steward',
    createdAt: Date.now(),
    balance: 0,
    xp: 0,
    earned: 0,
    sound: true,
  };
  await store.saveProfile(state.profile);
  emit('profile');
}

export async function updateProfile(patch) {
  Object.assign(state.profile, patch);
  await store.saveProfile(state.profile);
  emit('profile');
}

export function level(xp = state.profile?.xp || 0) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1].xp) i++;
  const cur = LEVELS[i], next = LEVELS[i + 1];
  return { index: i, name: cur.name, next: next?.name, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1, toNext: next ? next.xp - xp : 0 };
}

// Leaves grown on one tree since they were last gathered. 1 Leaf = 1 kg CO₂ (estimated).
export function ripe(tree, now = Date.now()) {
  return Math.max(0, (tree.co2Year / SEC_PER_YEAR) * ((now - tree.lastCollected) / 1000));
}
export const ripeAll = (now = Date.now()) => state.trees.reduce((s, t) => s + ripe(t, now), 0);
export const ratePerDay = () => state.trees.reduce((s, t) => s + t.co2Year / 365.25, 0);
export const capturedSinceMint = (now = Date.now()) =>
  state.trees.reduce((s, t) => s + (t.co2Year / SEC_PER_YEAR) * ((now - t.mintedAt) / 1000), 0);

export function nearbyTrees(lat, lng, radiusM) {
  return state.trees
    .map((t) => ({ tree: t, dist: distanceM(lat, lng, t.lat, t.lng) }))
    .filter((x) => x.dist <= radiusM)
    .sort((a, b) => a.dist - b.dist);
}

// Turn a finished capture into a registered tree and pay the discovery bonus.
export async function mint(capture) {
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
    health: capture.health || '',
    co2Stored: est.stored,
    co2Year: est.year,
    age: est.age,
    rarity: est.rarity,
    osmId: capture.osmId || null,
    photoHash: capture.photoHash,
    thumb: capture.thumb,
    mintedAt: now,
    lastCollected: now,
  };
  const r = RARITY[tree.rarity];
  const firstOfSpecies = !state.trees.some((t) => t.speciesId === tree.speciesId);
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
  const picked = state.trees.filter((t) => !ids || ids.includes(t.id));
  let total = 0;
  for (const t of picked) {
    const amt = ripe(t, now);
    if (amt < MIN_GATHER) continue;
    total += amt;
    t.lastCollected = now;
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
  await collect([id]);
  await store.deleteTree(id);
  state.trees = state.trees.filter((x) => x.id !== id);
  await store.addLedger({ at: Date.now(), kind: 'release', amount: 0, note: `Released ${t.common} (${t.token})` });
  emit('release');
}

export function stats() {
  const species = new Set(state.trees.map((t) => t.speciesId));
  return {
    trees: state.trees.length,
    species: species.size,
    stored: state.trees.reduce((s, t) => s + t.co2Stored, 0),
    perYear: state.trees.reduce((s, t) => s + t.co2Year, 0),
  };
}
