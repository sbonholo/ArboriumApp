// Capture flow: camera → position lock → registry and world-map checks → field notes → mint.
import { speciesById, matchSpecies, searchSpecies, TYPE_LABEL } from './species.js';
import { estimate, HUG, TALL, RARITY } from './carbon.js';
import { state, RULES, nearbyTrees, treesAround, cloudOn, mint, sha256Hex, MintRefused, aiPhotos, updateProfile } from './game.js';
import { wildNear, placeName } from './map.js';
import { cardHTML, bindCard } from './card.js';
import { growTree, hashSeed, burst, chime, buzz } from './fx.js';
import { $, $$, esc, fmtKg, fmtInt, fmtRate, sleep, toast } from './ui.js';
import { icon } from './icons.js';
import { silhouette } from './silhouette.js';
import { shareTree, SHARE_ICON } from './share.js';

let root, s, opts;
const IDENTIFY_URL = window.ARBORIUM?.identifyUrl;
const READ_MS = 10000; // longest wait for a reading, counted from the photo

const heightWord = (h) => {
  if (h < 2.5) return 'about as tall as you';
  if (h < 4.5) return 'like a single-storey house';
  const floors = Math.round(h / 3);
  return floors > 24 ? 'a true giant' : `like a ${floors}-storey building`;
};

export function openCapture(options = {}) {
  opts = options;
  root = $('#capture');
  s = { fix: null, geoErr: null, stream: null, watchId: null };
  root.hidden = false;
  startGeo();
  cameraStep();
}

function close() {
  stopCamera();
  if (s.watchId != null) navigator.geolocation.clearWatch(s.watchId);
  if (s.stopGrow) s.stopGrow();
  if (s.stillUrl) URL.revokeObjectURL(s.stillUrl);
  root.hidden = true;
  root.innerHTML = '';
  opts.onClose?.();
}

// ---------- position ----------
function startGeo() {
  if (!navigator.geolocation) { s.geoErr = { code: 0 }; return; }
  s.watchId = navigator.geolocation.watchPosition(
    (p) => {
      const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy || 999, at: Date.now() };
      // keep the tightest recent fix rather than the latest one
      if (!s.fix || fix.accuracy <= s.fix.accuracy * 1.4 || fix.at - s.fix.at > 15000) s.fix = fix;
      s.geoErr = null;
      opts.onFix?.(s.fix);
      paintGps();
    },
    (err) => { s.geoErr = err; paintGps(); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  );
}

function gpsState() {
  if (s.fix) {
    const a = Math.round(s.fix.accuracy);
    if (a <= RULES.goodAccuracyM) return ['good', `Position locked ±${a} m`];
    if (a <= RULES.weakAccuracyM) return ['weak', `Position ±${a} m`];
    return ['weak', `Weak signal ±${a < 1000 ? a + ' m' : Math.round(a / 1000) + ' km'}`];
  }
  if (s.geoErr) return ['bad', s.geoErr.code === 1 ? 'Location is switched off' : 'No position yet'];
  return ['wait', 'Finding you…'];
}
const gpsChip = () => { const [c, t] = gpsState(); return `<span class="gps ${c}"><i></i><span>${t}</span></span>`; };
function paintGps() {
  const el = root && $('.gps', root);
  if (!el) return;
  const [c, t] = gpsState();
  el.className = `gps ${c}`;
  el.lastElementChild.textContent = t;
}
async function waitFix(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (s.fix && (s.fix.accuracy <= RULES.goodAccuracyM || Date.now() > end - ms * 0.45)) return s.fix;
    if (s.geoErr?.code === 1) return null;
    await sleep(200);
  }
  return s.fix;
}

// ---------- camera ----------
function stopCamera() {
  s.stream?.getTracks().forEach((t) => t.stop());
  s.stream = null;
}

async function cameraStep() {
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cam">
      <video playsinline muted autoplay></video>
      <div class="frame"><i></i><i></i><i></i><i></i></div>
      <div class="cam-hint">Stand back and fit the whole tree in the frame</div>
      <div class="cam-bar">
        <label class="cam-alt" hidden>Use a photo<input type="file" accept="image/*" capture="environment" hidden></label>
        <button class="shutter" aria-label="Take the photo" disabled></button>
      </div>
    </div>`;
  $('[data-x]', root).onclick = close;
  const video = $('video', root), shutter = $('.shutter', root), alt = $('.cam-alt', root);
  $('input[type=file]', root).onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try { await takeFrom(await createImageBitmap(file, { imageOrientation: 'from-image' })); } catch { toast("That photo couldn't be read"); }
  };
  shutter.onclick = async () => {
    shutter.disabled = true;
    chime('shutter');
    buzz(15);
    await takeFrom(video);
  };
  try {
    if (!s.stream) {
      s.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    }
    if (root.hidden) { stopCamera(); return; }
    video.srcObject = s.stream;
    await video.play().catch(() => {});
    shutter.disabled = false;
  } catch {
    alt.hidden = false;
    video.remove();
    $('.frame', root).remove();
    $('.cam-hint', root).remove();
    $('.cam', root).insertAdjacentHTML('afterbegin', `<div class="cam-msg"><h3>The camera is not available</h3><p>Allow camera access for Arborium in your browser settings, or choose a photo you have just taken of the tree.</p></div>`);
    shutter.remove();
  }
}

function drawScaled(src, maxSide) {
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

async function takeFrom(src) {
  const full = drawScaled(src, 1440);
  s.photo = await new Promise((res) => full.toBlob(res, 'image/jpeg', 0.86));
  s.thumb = drawScaled(full, 420).toDataURL('image/jpeg', 0.72);
  s.cardThumb = drawScaled(full, 256).toDataURL('image/jpeg', 0.7); // shared with the registry
  s.confirmedDistinct = false;
  s.aiImage = drawScaled(full, 1024).toDataURL('image/jpeg', 0.8);
  s.photoHash = await sha256Hex(s.photo);
  if (s.stillUrl) URL.revokeObjectURL(s.stillUrl);
  s.stillUrl = URL.createObjectURL(s.photo);
  s.reading = null;
  stopCamera();
  if (IDENTIFY_URL && aiPhotos() === null) askStep(); else scanStep();
}

// ---------- permission to read photos ----------
// Asked once, before any photo leaves the device. The You tab changes the answer.
function askStep() {
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cam"><img class="still" src="${s.stillUrl}" alt=""><div class="scan-veil"></div>
      <div class="cam-msg ask-ai"><h3>Shall we name your tree?</h3>
      <p>Arborium can also estimate its size. To do that, it sends your tree photos to our server and to Anthropic, whose AI makes a best guess and normally deletes them within 30 days.</p>
      <p>We don’t keep them, and your name and location are not sent.</p>
      <button class="btn primary" data-yes>Yes, read my tree photos</button>
      <button class="btn" data-no>No, I’ll fill it in myself</button>
      <p class="fine">You can change this on the You tab. <a href="${esc(window.ARBORIUM?.privacyUrl || 'privacy.html')}" target="_blank" rel="noopener">Privacy policy</a></p></div>
    </div>`;
  $('[data-x]', root).onclick = close;
  const answer = async (yes) => { await updateProfile({ aiPhotos: yes }).catch(console.error); if (!root.hidden) scanStep(); };
  $('[data-yes]', root).onclick = () => answer(true);
  $('[data-no]', root).onclick = () => answer(false);
}

// ---------- scan ----------
// Sends the photo and nothing else. Null when there is no signal, no answer in time, or no permission.
async function identify(image) {
  if (!IDENTIFY_URL || aiPhotos() !== true || navigator.onLine === false) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), READ_MS);
  try {
    const res = await fetch(IDENTIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }), signal: ctl.signal });
    if (!res.ok) return null;
    const j = await res.json();
    return typeof j === 'object' && j ? j : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

const num = (v, lo, hi) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };

function readWild(w) {
  const t = w.tags;
  const text = [t.species, t['species:en'], t.taxon, t.genus, t['genus:en']].filter(Boolean);
  const sp = matchSpecies(...text);
  let circ = num(t.circumference, 0.05, 3000);
  if (circ && circ > 30) circ /= 100; // some mappers enter centimetres
  return {
    sp,
    label: t['species:en'] || t.species || t.taxon || t['genus:en'] || t.genus || '',
    sci: t.species || t.taxon || t.genus || '',
    fallback: { needleleaved: 'unknown-conifer', palm: 'unknown-palm', broadleaved: 'unknown-broadleaf' }[t.leaf_type] || 'unknown-tree',
    dbh: circ ? (circ / Math.PI) * 100 : null,
    height: num(t.height, 1, 115),
  };
}

async function scanStep() {
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cam">
      <img class="still" src="${s.stillUrl}" alt="">
      <div class="scan-veil"></div><div class="scan-line"></div>
      <div class="scan-rings"><i></i><i></i><i></i></div>
      <div class="scan-log"></div>
    </div>`;
  $('[data-x]', root).onclick = close;
  const logEl = $('.scan-log', root);
  const log = (text) => {
    const el = document.createElement('div');
    el.textContent = text;
    logEl.appendChild(el);
    return { ok: (t) => { el.className = 'ok'; if (t) el.textContent = t; }, warn: (t) => { el.className = 'warn'; if (t) el.textContent = t; } };
  };
  const started = Date.now();
  const alive = () => !root.hidden && logEl.isConnected;
  const asking = IDENTIFY_URL && aiPhotos() === true;
  if (asking) s.reading ||= identify(s.aiImage); // starts now, while the position and the map are checked

  const l1 = log('Locking your position…');
  const fix = await waitFix(12000);
  if (!alive()) return;
  if (!fix) return noLocation();
  const acc = Math.round(fix.accuracy);
  if (acc <= RULES.goodAccuracyM) l1.ok(`Position locked ±${acc} m`); else l1.warn(`Position is rough: ±${acc < 1000 ? acc + ' m' : Math.round(acc / 1000) + ' km'}`);
  Object.assign(s, { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, osmId: null, wild: null });

  const l2 = log('Looking for it on the world map…');
  const claimed = new Set(state.trees.map((t) => t.osmId).filter(Boolean));
  const [wild, place] = await Promise.all([wildNear(fix.lat, fix.lng, 14).catch(() => null), placeName(fix.lat, fix.lng)]);
  if (!alive()) return;
  s.place = place;
  const w = wild?.find((x) => !claimed.has(x.id));
  if (w) {
    s.wild = readWild(w);
    s.osmId = w.id;
    s.lat = w.lat; s.lng = w.lng; // the mapped position beats a phone fix
    l2.ok(s.wild.label ? `A tree is mapped here: ${s.wild.label}` : 'A tree is mapped here');
  } else if (wild) l2.ok('Not on the world map yet');
  else l2.warn('The world map did not answer');

  const l3 = log(cloudOn() ? 'Checking the registry…' : 'Checking your grove…');
  const [near] = await Promise.all([treesAround(s.lat, s.lng, RULES.dupAskM), sleep(450)]);
  if (!alive()) return;
  if (near.length) l3.warn(near.length === 1 ? 'A registered tree is very close' : `${near.length} registered trees are very close`);
  else l3.ok(cloudOn() ? 'No tree is registered on this spot' : 'It is not in your grove yet');

  s.ai = null;
  if (asking) {
    const l4 = log('Reading your photo…');
    s.ai = await s.reading;
    if (!alive()) return;
    if (s.ai?.common) l4.ok(`Best guess: ${s.ai.common}`);
    else l4.warn(s.ai?.isTree === false ? 'No tree found in this photo' : 'No guess this time: you can tell us');
  }

  await sleep(Math.max(0, 2300 - (Date.now() - started)));
  if (!alive()) return;
  const blocked = near.filter((n) => n.dist <= RULES.dupBlockM);
  if (blocked.length) return dupeStep(blocked, true);
  if (near.length) return dupeStep(near, false);
  prefill();
  notesStep();
}

function noLocation() {
  const denied = s.geoErr?.code === 1;
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cam"><img class="still" src="${s.stillUrl}" alt=""><div class="scan-veil"></div>
      <div class="cam-msg"><h3>We couldn't find where you are</h3>
      <p>${denied ? 'Location access is switched off for Arborium. Turn it on in your browser or phone settings: every tree needs a position, so that you don’t register it twice.' : 'Your phone has no position yet. Step out from under cover, wait a moment and try again.'}</p>
      <button class="btn primary" data-retry>Try again</button></div>
    </div>`;
  $('[data-x]', root).onclick = close;
  $('[data-retry]', root).onclick = () => {
    if (s.watchId != null) navigator.geolocation.clearWatch(s.watchId);
    s.geoErr = null;
    startGeo();
    scanStep();
  };
}

// ---------- duplicates ----------
function dupeStep(list, blocked) {
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cap-scroll">
      <div class="eyebrow">${blocked ? 'Already registered' : 'One moment'}</div>
      <h2>${blocked ? cloudOn() ? 'This tree already has a steward' : 'This tree is already in your grove' : 'Is it one of these?'}</h2>
      <p class="sub">${blocked
        ? 'You can’t register two trees on the same spot.'
        : 'These registered trees are within a few steps of you. Phone positions drift, so please check before registering a new one.'}</p>
      <div class="dupe-list">
        ${list.map(({ tree, dist }) => `
          <button class="dupe" data-tree="${esc(tree.id)}">
            <img src="${esc(tree.thumb || silhouette(tree))}" alt="">
            <span><b>${esc(tree.common)}</b><span>${esc(tree.token)} · ${fmtInt(Math.max(1, dist))} m away · steward ${esc(tree.ownerName)}</span></span>
          </button>`).join('')}
      </div>
    </div>
    <div class="cap-foot"><div style="gap:10px;flex-direction:column">
      ${blocked ? '' : '<button class="btn primary wide" data-diff>No, mine is a different tree</button>'}
      <button class="btn wide" data-x2>${blocked ? 'Back to the map' : 'Cancel'}</button>
    </div></div>`;
  $('[data-x]', root).onclick = close;
  $('[data-x2]', root).onclick = close;
  $$('[data-tree]', root).forEach((b) => (b.onclick = () => {
    const id = b.dataset.tree;
    close();
    if (id.startsWith('cloud:')) opts.onOpenWorldTree?.(id.slice(6)); else opts.onOpenTree?.(id);
  }));
  const diff = $('[data-diff]', root);
  if (diff) diff.onclick = () => { s.confirmedDistinct = true; if (s.speciesId) notesStep(); else { prefill(); notesStep(); } };
}

// ---------- field notes ----------
function prefill() {
  const ai = s.ai, w = s.wild;
  let sp = null;
  s.idSource = 'steward';
  s.confidence = null;
  s.customName = null;
  if (ai?.common || ai?.scientific) {
    sp = matchSpecies(ai.scientific, ai.common);
    const sure = num(ai.confidence, 0, 1) >= 0.6, exact = /^\S+ \S/.test(ai.scientific || '') && ai.common;
    // the table groups many species (Oak): keep the exact name (English oak) when the reading is fairly sure
    if (sp && sure && exact && ai.scientific.toLowerCase() !== sp.s.toLowerCase()) s.customName = { common: String(ai.common).slice(0, 40), sci: String(ai.scientific).slice(0, 60) };
    s.idSource = 'ai';
    s.confidence = num(ai.confidence, 0, 1);
    if (!sp) {
      sp = speciesById({ conifer: 'unknown-conifer', palm: 'unknown-palm', broadleaf: 'unknown-broadleaf' }[ai.type] || 'unknown-tree');
      s.customName = { common: String(ai.common || ai.scientific).slice(0, 40), sci: String(ai.scientific || '').slice(0, 60) };
    }
  } else if (w?.sp || w?.label) {
    sp = w.sp || speciesById(w.fallback);
    s.idSource = 'map';
    if (!w.sp) s.customName = { common: String(w.label).slice(0, 40), sci: String(w.sci).slice(0, 60) };
  }
  s.speciesId = (sp || speciesById(w?.fallback || 'unknown-tree')).id;
  s.speciesChosen = !!sp;
  // A size comes from the photo, the map record or the person. With none of them it stays empty, never a made-up number.
  const from = (a, b) => (a != null ? [a, 'ai'] : b != null ? [b, 'map'] : [null, null]);
  [s.dbh, s.dbhFrom] = from(num(ai?.dbhCm, 2, 900), w?.dbh);
  [s.height, s.heightFrom] = from(num(ai?.heightM, 1, 115), w?.height);
  s.health = typeof ai?.health === 'string' ? ai.health.slice(0, 80) : '';
}

function notesStep() {
  const sp = speciesById(s.speciesId);
  const name = s.customName?.common || sp.c;
  const sci = s.customName?.sci || sp.s;
  const srcLine = s.idSource === 'ai'
    ? `<div class="src"><b>${s.confidence != null && s.confidence < 0.5 ? 'A rough guess' : 'Best guess'}</b> from your photo. Tap to correct it.</div>`
    : s.idSource === 'map' ? '<div class="src">From the <b>OpenStreetMap</b> record of a tree mapped here. Tap to correct it.</div>'
    : s.speciesChosen ? '' : '<div class="src">Not sure? Leave it: you can still register the tree.</div>';
  const weak = s.accuracy > RULES.weakAccuracyM && !s.osmId;
  const notTree = s.ai && s.ai.isTree === false;
  const maxD = Math.max(300, Math.ceil((s.dbh || 0) / 50) * 50), maxH = Math.max(60, Math.ceil((s.height || 0) / 10) * 10);
  const guessed = s.dbhFrom === 'ai' || s.heightFrom === 'ai';
  root.innerHTML = `
    <div class="cap-top"><button class="cap-x" data-x aria-label="Close">${icon('close')}</button>${gpsChip()}</div>
    <div class="cap-scroll">
      <div class="notes-head">
        <img src="${s.stillUrl}" alt="Your photo">
        <div><div class="eyebrow">Field notes</div><h3>${s.ai?.common || guessed ? 'Does this look right?' : 'Tell us about your tree'}</h3><p>${esc(s.place || 'Position locked')}</p></div>
      </div>
      ${notTree ? `<div class="note-warn">${icon('warn')} Arborium could not see a tree in this photo. <button class="btn small" data-retake>Retake</button></div>` : ''}
      ${weak ? `<div class="note-warn">${icon('warn')} Your position is only accurate to about ${s.accuracy < 1000 ? fmtInt(s.accuracy) + ' m' : fmtInt(s.accuracy / 1000) + ' km'}. The tree may land in the wrong place on the map.</div>` : ''}
      <div class="field">
        <div class="lbl">Species</div>
        <button class="pick" data-species><span><b>${esc(s.speciesChosen ? name : 'Choose the species')}</b><i>${esc(s.speciesChosen ? sci : 'or leave it as an unidentified tree')}</i></span><span class="chev">›</span></button>
        ${srcLine}
      </div>
      <div class="field">
        <div class="lbl">Trunk <em data-dbh-out></em></div>
        <div class="chips">${HUG.map((h) => `<button class="chip" data-hug="${h.dbh}">${h.label}</button>`).join('')}</div>
        <input type="range" min="3" max="${maxD}" step="1" data-dbh aria-label="Trunk width in centimetres" hidden>
        <div class="src" data-dbh-src></div>
      </div>
      <div class="field">
        <div class="lbl">Height <em data-h-out></em></div>
        <div class="chips">${TALL.map((t) => `<button class="chip" data-tall="${t.h}">${t.label}</button>`).join('')}</div>
        <input type="range" min="1" max="${maxH}" step="0.5" data-h aria-label="Height in metres" hidden>
        <div class="src" data-h-src></div>
      </div>
      <div class="field">
        <div class="lbl">Estimated carbon capture</div>
        <p class="fine" data-e-none style="margin:0 2px">Choose the trunk and the height to see it.</p>
        <div class="est" data-e-box><div><b data-e-day></b><span>CO₂ a day</span></div><div><b data-e-month></b><span>a month</span></div><div><b data-e-year></b><span>a year</span></div></div>
        <p class="fine" data-e-how style="margin:10px 2px 0">Averages across the year, worked out from species, trunk and height. See “How we estimate” in your profile.</p>
      </div>
    </div>
    <div class="cap-foot"><div><button class="btn primary wide" data-mint>Register this tree</button></div></div>`;
  $('[data-x]', root).onclick = close;
  $('[data-retake]', root)?.addEventListener('click', cameraStep);
  $('[data-species]', root).onclick = speciesModal;
  const dbhIn = $('[data-dbh]', root), hIn = $('[data-h]', root);
  const SRC = { ai: '<b>Estimated</b> from your photo. Slide or tap to correct it.', map: 'From the <b>OpenStreetMap</b> record. Slide or tap to correct it.', steward: '' };
  const closest = (list, key, v) => list.reduce((m, x) => (Math.abs(x[key] - v) < Math.abs(m[key] - v) ? x : m))[key];
  const paint = () => {
    const d = s.dbh, h = s.height, both = d != null && h != null;
    $('[data-dbh-out]', root).textContent = d == null ? 'tap the closest' : `about ${fmtInt(d)} cm across`;
    $('[data-h-out]', root).textContent = h == null ? 'tap the closest' : `about ${h % 1 ? h.toFixed(1) : h} m · ${heightWord(h)}`;
    $('[data-dbh-src]', root).innerHTML = SRC[s.dbhFrom] || '';
    $('[data-h-src]', root).innerHTML = SRC[s.heightFrom] || '';
    dbhIn.hidden = d == null;
    hIn.hidden = h == null;
    if (d != null) dbhIn.value = Math.round(d);
    if (h != null) hIn.value = h;
    $$('[data-hug]', root).forEach((c) => c.classList.toggle('on', d != null && +c.dataset.hug === closest(HUG, 'dbh', d)));
    $$('[data-tall]', root).forEach((c) => c.classList.toggle('on', h != null && +c.dataset.tall === closest(TALL, 'h', h)));
    $('[data-e-none]', root).hidden = both;
    $('[data-e-box]', root).hidden = $('[data-e-how]', root).hidden = !both;
    if (both) {
      const e = estimate(d, h, speciesById(s.speciesId));
      for (const k of ['day', 'month', 'year']) $(`[data-e-${k}]`, root).textContent = `~${fmtKg(e[k])}`;
    }
    $('[data-mint]', root).textContent = both ? 'Register this tree' : d == null && h == null ? 'Choose the trunk and height' : d == null ? 'Choose the trunk' : 'Choose the height';
  };
  const setD = (v) => { s.dbh = +v; s.dbhFrom = 'steward'; paint(); };
  const setH = (v) => { s.height = +v; s.heightFrom = 'steward'; paint(); };
  $$('[data-hug]', root).forEach((c) => (c.onclick = () => setD(c.dataset.hug)));
  $$('[data-tall]', root).forEach((c) => (c.onclick = () => setH(c.dataset.tall)));
  dbhIn.oninput = () => setD(dbhIn.value);
  hIn.oninput = () => setH(hIn.value);
  paint();
  // without both sizes the button leads to the missing one instead of registering
  $('[data-mint]', root).onclick = () => {
    const miss = s.dbh == null ? '[data-dbh-out]' : s.height == null ? '[data-h-out]' : null;
    if (!miss) return doMint();
    const field = $(miss, root).closest('.field');
    field.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    field.classList.remove('missing');
    void field.offsetWidth;
    field.classList.add('missing');
  };
}

function speciesModal() {
  const modal = document.createElement('div');
  modal.className = 'sp-modal';
  modal.innerHTML = `
    <div class="sp-head"><input type="search" placeholder="Search: oak, Tilia, ipê…" aria-label="Search species"><button class="btn small ghost" data-cancel>Cancel</button></div>
    <div class="sp-list"></div>`;
  root.appendChild(modal);
  const list = $('.sp-list', modal), input = $('input', modal);
  const row = (sp, label) => `<button data-id="${sp.id}"><b>${esc(label || sp.c)}</b><i>${esc(sp.id === 'unknown-tree' ? 'Leave it unidentified' : label ? TYPE_LABEL[sp.t] : sp.s)}</i></button>`;
  const paint = () => {
    const q = input.value.trim();
    const known = searchSpecies(q).filter((x) => !x.id.startsWith('unknown-')).sort((a, b) => a.c.localeCompare(b.c));
    const unsure = q ? '' : `<div class="grp">Not sure?</div>${row(speciesById('unknown-tree'), 'I can’t tell')}${row(speciesById('unknown-broadleaf'), 'It has flat, broad leaves')}${row(speciesById('unknown-conifer'), 'It has needles or scales')}${row(speciesById('unknown-palm'), 'It is a palm')}`;
    list.innerHTML = `${unsure}<div class="grp">${q ? `${known.length} match${known.length === 1 ? '' : 'es'}` : `All ${known.length} species`}</div>${known.map((x) => row(x)).join('') || '<p class="fine" style="padding:10px 4px">Nothing matches. Pick the closest “Not sure?” option instead: clear the search to see them.</p>'}`;
  };
  paint();
  input.oninput = paint;
  $('[data-cancel]', modal).onclick = () => modal.remove();
  list.onclick = (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    s.speciesId = b.dataset.id;
    s.speciesChosen = true;
    s.customName = null;
    s.idSource = 'steward';
    s.confidence = null;
    modal.remove();
    notesStep();
  };
}

// ---------- mint ----------
async function doMint() {
  const btn = $('[data-mint]', root);
  btn.disabled = true;
  btn.textContent = 'Registering…';
  // someone may have walked on since the scan: re-check the spot before writing
  const clash = nearbyTrees(s.lat, s.lng, RULES.dupBlockM);
  if (clash.length) return dupeStep(clash, true);
  let result;
  try {
    result = await mint({
      lat: s.lat, lng: s.lng, accuracy: s.osmId ? Math.min(s.accuracy, 3) : s.accuracy, place: s.place,
      speciesId: s.speciesId, common: s.customName?.common, sci: s.customName?.sci,
      idSource: s.idSource, confidence: s.confidence, dbh: Math.round(s.dbh * 10) / 10, height: s.height, dbhFrom: s.dbhFrom, heightFrom: s.heightFrom, health: s.health,
      osmId: s.osmId, photo: s.photo, photoHash: s.photoHash, thumb: s.thumb, cardThumb: s.cardThumb,
      confirmedDistinct: s.confirmedDistinct,
    });
  } catch (err) {
    if (err instanceof MintRefused) {
      const near = (err.nearby || []).map((n) => ({
        tree: state.trees.find((t) => t.token === n.token) || { id: `cloud:${n.token}`, token: n.token, common: n.common, ownerName: n.ownerName, thumb: '' },
        dist: Number(n.dist),
      }));
      if (err.reason === 'too_close') return dupeStep(near, true);
      if (err.reason === 'confirm') return dupeStep(near, false);
      toast({
        same_photo: 'This photo is already on another Tree Card. Take a fresh photo of this tree.',
        weak_fix: 'Your position is too rough to register (over 100 m). Step into the open and try again.',
        daily_limit: 'You have registered 100 trees today. The registry opens again tomorrow.',
      }[err.reason] || 'The registry refused this tree.');
    } else {
      console.error(err);
      toast(err.code ? `Could not register the tree: ${err.message}` : 'Could not save the tree. Is your storage full?');
    }
    btn.disabled = false;
    btn.textContent = 'Register this tree';
    return;
  }
  if (s.watchId != null) { navigator.geolocation.clearWatch(s.watchId); s.watchId = null; }
  ceremony(result);
}

function ceremony({ tree, bonus, xp, firstOfSpecies, levelUp }) {
  const r = RARITY[tree.rarity];
  root.innerHTML = `
    <div class="mint" style="--rc:${r.color}">
      <div class="halo"></div>
      <canvas class="seed"></canvas>
      <div class="growing-text">Growing ${esc(tree.token)}…</div>
      <div class="eyebrow">A new tree joins your grove</div>
      ${cardHTML(tree)}
      ${levelUp ? `<div class="levelup">${icon('up')}<span>You are now a <b>${esc(levelUp.name)}</b></span></div>` : ''}
      <div class="reward-row">
        <span class="rw gold">${icon('leaf')}+${bonus} Leaves</span>
        <span class="rw">${icon('spark')}+${xp} XP</span>
        ${firstOfSpecies ? `<span class="rw">${icon('tree')}New species</span>` : ''}
      </div>
      <p class="next-step">New Leaves grow on it ${fmtRate(tree.co2Year / 365.25)}. Come back to gather them.</p>
      <div class="actions two">
        <button class="btn primary" data-map>See it on the map</button>
        <button class="btn" data-share>${SHARE_ICON} Share card</button>
        <button class="linkish" data-again>Capture another tree</button>
      </div>
    </div>`;
  const el = $('.mint', root);
  bindCard(el, tree);
  s.stopGrow = growTree($('.seed', el), hashSeed(tree.token), { duration: 1500, depth: 8, sway: false, colors: { leaf: r.color } });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('revealed');
    chime(levelUp ? 'level' : 'mint');
    buzz([30, 60, 90]);
    const b = $('.tcard', el).getBoundingClientRect();
    burst(b.left + b.width / 2, b.top + b.height / 2, { count: 40 + tree.rarity * 24, colors: [r.color, '#ffe9a3', '#ffffff'], speed: 300 + tree.rarity * 60 });
  }, reduce ? 50 : 1650);
  opts.onMinted?.(tree);
  $('[data-map]', el).onclick = () => { close(); opts.onShowOnMap?.(tree); };
  $('[data-share]', el).onclick = () => shareTree(tree, { firstOfSpecies, levelUp });
  $('[data-again]', el).onclick = () => { if (s.stopGrow) s.stopGrow(); s.fix = null; startGeo(); cameraStep(); };
}
