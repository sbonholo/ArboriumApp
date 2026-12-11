// App shell: navigation, HUD, grove, exchange, wallet and profile screens.
import { store } from './store.js';
import * as game from './game.js';
import { state, level, ripe, ripeAll, ratePerDay, capturedSinceMint, stats, LEVELS } from './game.js';
import { RARITY, seasonNote, equivalents } from './carbon.js';
import { speciesById } from './species.js';
import { initMap, setTrees, setMe, flyTo, resizeMap } from './map.js';
import { openCapture } from './capture.js';
import { cardHTML, bindCard, miniHTML } from './card.js';
import { growTree, flyTo as sparkTo, burst, chime, buzz, setSound } from './fx.js';
import { $, $$, esc, fmtLeaves, fmtTick, fmtKg, fmtInt, ago, toast } from './ui.js';

let stopEmptyTree = null;
let me = null; // last known position
const EXCHANGE = window.ARBORIUM?.exchange !== false;
const IN_APP = window.ARBORIUM?.app === true;
const PRIVACY_URL = window.ARBORIUM?.privacyUrl || 'privacy.html';

// ---------- navigation ----------
function show(view) {
  document.body.dataset.view = view;
  $$('#nav [data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === view));
  if (stopEmptyTree) { stopEmptyTree(); stopEmptyTree = null; }
  if (view === 'grove') renderGrove();
  if (view === 'market') renderMarket();
  if (view === 'wallet') renderWallet();
  if (view === 'me') renderMe();
  if (view === 'map') resizeMap();
  else $(`#view-${view}`).scrollTop = 0;
}

// ---------- HUD ----------
function paintHud() {
  if (!state.profile) return;
  $('#hud-balance').textContent = fmtLeaves(state.profile.balance);
  $('#hud-level').textContent = level().name;
  $('#hud-ripe').hidden = ripeAll() < 0.01;
}

// once a second: everything that ticks
function tick() {
  if (!state.profile || document.hidden) return;
  const now = Date.now();
  $('#hud-ripe').hidden = ripeAll(now) < 0.01;
  for (const el of $$('[data-live="ripe-all"]')) el.textContent = fmtTick(ripeAll(now));
  for (const el of $$('[data-live="captured"]')) el.textContent = fmtKg(capturedSinceMint(now));
  for (const el of $$('[data-ripe]')) {
    const t = state.trees.find((x) => x.id === el.dataset.ripe);
    if (!t) continue;
    const r = ripe(t, now);
    el.hidden = r < 0.001;
    el.textContent = `+${fmtLeaves(r)}`;
  }
  for (const el of $$('[data-live-tree]')) {
    const t = state.trees.find((x) => x.id === el.dataset.liveTree);
    if (t) el.textContent = fmtTick(ripe(t, now));
  }
}

async function gather(ids, fromEl) {
  const total = await game.collect(ids);
  if (total <= 0) { toast(state.trees.length ? 'Still growing: give your trees a little time' : 'Capture a tree first: Leaves grow on your trees'); return; }
  sparkTo(fromEl, $('#hud-wallet'), { count: Math.min(30, 10 + Math.round(total * 4)) });
  chime('gather');
  buzz(20);
  setTimeout(() => {
    paintHud();
    const pill = $('#hud-wallet');
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
  }, 700);
  toast(`+${fmtLeaves(total)} Leaves gathered`, 'gold');
}

// ---------- grove ----------
function renderGrove() {
  const el = $('#view-grove');
  const st = stats();
  if (!st.trees) {
    el.innerHTML = `
      <div class="eyebrow">Your grove</div>
      <h2>No trees yet</h2>
      <div class="empty">
        <canvas id="empty-tree"></canvas>
        <p>Walk up to any tree, photograph it, and it becomes yours to look after. It then grows Leaves for you every day.</p>
        <button class="btn primary" data-capture>Capture your first tree</button>
      </div>`;
    stopEmptyTree = growTree($('#empty-tree'), 20260 + new Date().getDate(), { duration: 3200, depth: 8 });
    $('[data-capture]', el).onclick = startCapture;
    return;
  }
  el.innerHTML = `
    <div class="eyebrow">Your grove</div>
    <h2>${st.trees} ${st.trees === 1 ? 'tree' : 'trees'} in your care</h2>
    <p class="sub">${st.species} ${st.species === 1 ? 'species' : 'species'} · capturing about ${fmtKg(st.perYear)} of CO₂ a year</p>
    <div class="panel growing">
      <div><small>Leaves ready to gather</small><span class="tick" data-live="ripe-all">${fmtTick(ripeAll())}</span></div>
      <button class="btn gold" data-gather>Gather all</button>
    </div>
    <div class="grove-grid">${state.trees.map(miniHTML).join('')}</div>`;
  $('[data-gather]', el).onclick = (e) => gather(null, e.currentTarget);
  $$('[data-tree]', el).forEach((b) => (b.onclick = () => openTree(b.dataset.tree)));
}

// ---------- tree detail ----------
function openTree(id) {
  const t = state.trees.find((x) => x.id === id);
  if (!t) return;
  const sheet = $('#sheet');
  const sn = seasonNote(t.lat, speciesById(t.speciesId));
  sheet.innerHTML = `
    <div class="sheet-body">
      <button class="sheet-close" aria-label="Close">✕</button>
      ${cardHTML(t)}
      <p class="hint-flip">Tap the card to turn it over</p>
      <div class="co2-row">
        <div><b>${fmtKg(t.co2Year / 365.25)}</b><span>CO₂ a day</span></div>
        <div><b>${fmtKg(t.co2Year / 12)}</b><span>a month</span></div>
        <div><b>${fmtKg(t.co2Year)}</b><span>a year</span></div>
      </div>
      <div class="season"><span>${sn.icon}</span><span>${sn.text}</span></div>
      <div class="panel growing">
        <div><small>Leaves on this tree</small><span class="tick" data-live-tree="${esc(t.id)}">${fmtTick(ripe(t))}</span></div>
        <button class="btn gold" data-gather>Gather</button>
      </div>
      <div class="actions${EXCHANGE ? ' two' : ''}">
        <button class="btn" data-map>Show on map</button>
        ${EXCHANGE ? '<button class="btn" data-sell>Trade</button>' : ''}
      </div>
      <div class="actions" style="margin-top:10px"><button class="btn danger small ghost" data-release>Release this tree</button></div>
    </div>`;
  sheet.hidden = false;
  bindCard(sheet, t);
  const close = () => { sheet.hidden = true; sheet.innerHTML = ''; };
  $('.sheet-close', sheet).onclick = close;
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  $('[data-gather]', sheet).onclick = async (e) => { await gather([t.id], e.currentTarget); if (document.body.dataset.view === 'grove') renderGrove(); };
  $('[data-map]', sheet).onclick = () => { close(); show('map'); flyTo(t.lat, t.lng, 18); };
  if (EXCHANGE) $('[data-sell]', sheet).onclick = () => { close(); show('market'); };
  $('[data-release]', sheet).onclick = async () => {
    if (!confirm(`Release ${t.common} (${t.token})? Its Leaves are gathered first, then the tree leaves your grove and can be registered again by anyone.`)) return;
    await game.releaseTree(t.id);
    close();
    setTrees(state.trees);
    paintHud();
    show(document.body.dataset.view);
    toast('Tree released');
  };
}

// ---------- exchange ----------
function renderMarket() {
  const st = stats();
  $('#view-market').innerHTML = `
    <div class="eyebrow">Canopy Exchange</div>
    <h2>Trade trees and Leaves</h2>
    <p class="sub">Whoever holds a tree's card gathers its Leaves. Cards and Leaves can change hands here.</p>
    <div class="panel">
      <span class="tag-soon">Opens with the shared registry</span>
      <p style="color:var(--dim);margin:12px 0 0">Arborium is running on this device only, so there is nobody to trade with yet. Your trees and Leaves are kept and will move into the shared world registry when it is switched on.</p>
    </div>
    <div class="panel">
      <div class="eyebrow">How trading will work</div>
      <ol class="steps">
        <li><b>List a tree card</b>Set a price in Leaves. The card stays yours until someone buys it.</li>
        <li><b>A steward buys it</b>Their Leaves move to you and the card moves to them in one step.</li>
        <li><b>The Leaves follow the card</b>From that moment the new holder gathers what the tree captures.</li>
      </ol>
    </div>
    <div class="statgrid">
      <div class="stat"><b>${st.trees}</b><span>cards you could list</span></div>
      <div class="stat"><b>${fmtLeaves(state.profile.balance)}</b><span>Leaves to spend</span></div>
    </div>
    <p class="fine">Leaves are play credits. They are estimates of carbon captured, not certified carbon credits, and have no money value.</p>`;
}

// ---------- wallet ----------
const LEDGER_ICON = { discovery: '✦', gather: '❧', release: '○' };
async function renderWallet() {
  const el = $('#view-wallet');
  const p = state.profile;
  const ledger = await store.listLedger(40);
  const cap = capturedSinceMint();
  const eq = equivalents(cap);
  el.innerHTML = `
    <div class="eyebrow">Your Leaves</div>
    <div class="panel balance">
      <div class="amount">${fmtLeaves(p.balance)}</div>
      <div class="unit">1 Leaf = 1 kg of CO₂ your trees are estimated to have captured</div>
    </div>
    <div class="panel growing">
      <div><small>Growing on your trees right now</small><span class="tick" data-live="ripe-all">${fmtTick(ripeAll())}</span><small>about ${fmtLeaves(ratePerDay())} a day</small></div>
      <button class="btn gold" data-gather ${state.trees.length ? '' : 'disabled'}>Gather</button>
    </div>
    <div class="panel">
      <div class="eyebrow">Since you became their steward</div>
      <div class="row"><span style="color:var(--dim)">Your trees have captured about</span><b style="font-family:var(--display);font-size:24px" data-live="captured">${fmtKg(cap)}</b></div>
      ${cap > 0.05 ? `<div class="equiv">🚗 <span>the CO₂ from driving <b>${fmtInt(Math.max(1, eq.carKm))} km</b> in a petrol car</span></div>
      <div class="equiv">🔋 <span>or charging a phone <b>${fmtInt(eq.phoneCharges)}</b> times</span></div>` : ''}
    </div>
    <div class="panel">
      <div class="eyebrow">History</div>
      ${ledger.length ? `<ul class="ledger">${ledger.map((l) => `
        <li><span>${LEDGER_ICON[l.kind] || '·'} ${esc(l.note)}<br><span class="when">${ago(l.at)}</span></span>${l.amount ? `<span class="amt">+${fmtLeaves(l.amount)}</span>` : ''}</li>`).join('')}</ul>`
        : '<p style="color:var(--dim);margin:0">Capture a tree to earn your first Leaves.</p>'}
    </div>
    <p class="fine">Leaves are play credits based on estimates. They are not certified carbon credits, cannot be used to claim an offset, and have no money value.</p>`;
  $('[data-gather]', el).onclick = async (e) => { await gather(null, e.currentTarget); renderWallet(); };
}

// ---------- profile ----------
function renderMe() {
  const el = $('#view-me');
  const p = state.profile, lv = level(), st = stats();
  const best = state.trees.reduce((m, t) => Math.max(m, t.rarity), -1);
  el.innerHTML = `
    <div class="eyebrow">Steward</div>
    <h2>${esc(p.name)}</h2>
    <div class="panel" style="margin-top:16px">
      <div class="row"><b style="font-family:var(--display);font-size:22px">${lv.name}</b><span style="color:var(--dim);font-size:13px">${fmtInt(p.xp)} XP</span></div>
      <div class="levelbar"><i style="width:${Math.round(lv.progress * 100)}%"></i></div>
      <span class="fine">${lv.next ? `${fmtInt(lv.toNext)} XP to ${lv.next}` : 'The highest rank in the forest'} · rank ${lv.index + 1} of ${LEVELS.length}</span>
    </div>
    <div class="statgrid">
      <div class="stat"><b>${st.trees}</b><span>trees in your care</span></div>
      <div class="stat"><b>${st.species}</b><span>species found</span></div>
      <div class="stat"><b>${fmtKg(st.stored)}</b><span>CO₂ held in their wood</span></div>
      <div class="stat"><b>${best >= 0 ? RARITY[best].name : '—'}</b><span>rarest find</span></div>
    </div>
    <div class="panel">
      <div class="eyebrow">How we estimate</div>
      <ul class="method" style="padding-left:18px;margin:0">
        <li>Wood mass comes from a published forestry equation using species wood density, trunk width and height: <code>0.0673 × (ρ·D²·H)^0.976</code>.</li>
        <li>Street and garden trees get a 20% reduction, roots add 26%, and 47% of dry wood is carbon.</li>
        <li>Yearly capture is the CO₂ the tree would hold after one more year of typical growth, minus what it holds today.</li>
        <li>Daily and monthly figures are the yearly figure spread evenly, so trees in both hemispheres compare fairly.</li>
        <li>These are estimates from a photo and a few questions. They are good for play, not for carbon accounting.</li>
      </ul>
    </div>
    <div class="panel">
      <div class="setting"><span>Sounds</span><button class="switch" role="switch" aria-checked="${p.sound !== false}" data-sound aria-label="Sounds"></button></div>
      ${IN_APP ? '' : '<div class="setting"><span>Save a copy of my data</span><button class="btn small" data-export>Export</button></div>'}
      <div class="setting"><span>Data lives on <b>this device</b></span><span class="fine">shared registry: not yet on</span></div>
    </div>
    <p class="fine">Map data © OpenStreetMap contributors, tiles by OpenFreeMap. Place names by Nominatim. Arborium sends a tree's position to these services to draw the map and name the street. <a href="${esc(PRIVACY_URL)}" target="_blank" rel="noopener">Privacy policy</a></p>`;
  $('[data-sound]', el).onclick = async (e) => {
    const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
    e.currentTarget.setAttribute('aria-checked', on);
    setSound(on);
    await game.updateProfile({ sound: on });
    if (on) chime('gather');
  };
  if (!IN_APP) $('[data-export]', el).onclick = async () => {
    const blob = new Blob([JSON.stringify(await store.exportAll(), null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'arborium-grove.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// ---------- capture ----------
function startCapture() {
  openCapture({
    onFix: (fix) => { me = fix; setMe(fix.lat, fix.lng); },
    onMinted: () => { setTrees(state.trees); paintHud(); },
    onShowOnMap: (t) => { show('map'); flyTo(t.lat, t.lng, 18); },
    onOpenTree: (id) => openTree(id),
    onClose: () => { paintHud(); show(document.body.dataset.view); },
  });
}

// ---------- location ----------
function locate({ silent = false } = {}) {
  if (!navigator.geolocation) { if (!silent) toast('This device has no location service'); return; }
  const fab = $('#locate');
  fab.classList.add('busy');
  navigator.geolocation.getCurrentPosition(
    (p) => {
      fab.classList.remove('busy');
      me = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
      setMe(me.lat, me.lng);
      flyTo(me.lat, me.lng, 17);
    },
    (err) => {
      fab.classList.remove('busy');
      if (!silent) toast(err.code === 1 ? 'Location is switched off for Arborium' : 'Could not find your position yet');
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}

function hint(html, ms = 6000) {
  const el = $('#map-hint');
  el.innerHTML = html;
  el.hidden = false;
  clearTimeout(hint.t);
  hint.t = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- boot ----------
async function boot() {
  const splash = $('#splash');
  const stopSplashTree = growTree($('#splash-tree'), (Date.now() / 864e5) | 0, { duration: 2800 });
  const shown = Date.now();

  if (!EXCHANGE) {
    const b = $('#nav [data-go="market"]');
    b.dataset.go = 'me';
    b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>You</span>';
  }
  $$('#nav [data-go]').forEach((b) => (b.onclick = () => show(b.dataset.go)));
  $('#capture-btn').onclick = startCapture;
  $('#hud-me').onclick = () => show('me');
  $('#hud-wallet').onclick = () => show('wallet');
  $('#locate').onclick = () => locate();

  try { await game.init(); } catch (err) {
    console.error(err);
    $('.tag', splash).textContent = 'Arborium needs browser storage to keep your grove. Private browsing may be blocking it.';
    return;
  }

  initMap($('#map'), {
    onTree: openTree,
    onWild: (w) => {
      const name = w.tags['species:en'] || w.tags.species || w.tags.genus || 'tree';
      hint(`<b>Wild ${esc(name)}</b> · nobody has registered it yet. Walk up to it and capture it.`);
    },
    onWildCount: (n) => { if (n) hint(`<b>${fmtInt(n)} mapped trees</b> around here are waiting for a steward.`); },
    onReady: () => setTrees(state.trees),
  });

  const enter = async ({ fresh }) => {
    setSound(state.profile.sound !== false);
    paintHud();
    setInterval(tick, 1000);
    await new Promise((r) => setTimeout(r, Math.max(0, (fresh ? 0 : 2300) - (Date.now() - shown))));
    splash.classList.add('gone');
    setTimeout(stopSplashTree, 900);
    if (fresh) {
      locate({ silent: true });
      hint('Tap the glowing button to <b>capture your first tree</b>.', 9000);
    } else {
      try {
        const perm = await navigator.permissions?.query({ name: 'geolocation' });
        if (perm?.state === 'granted') locate({ silent: true });
        else if (state.trees[0]) flyTo(state.trees[0].lat, state.trees[0].lng, 14);
      } catch { /* permissions API is optional */ }
    }
  };

  if (state.profile) return enter({ fresh: false });
  const form = $('#onboard');
  form.hidden = false;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#steward-name').value.trim();
    if (!name) return;
    await game.createProfile(name);
    chime('gather');
    const b = $('button', form).getBoundingClientRect();
    burst(b.left + b.width / 2, b.top, { count: 30 });
    enter({ fresh: true });
  };
}

// Android Back button (app build): close the top layer, then go back to the map.
// Returns false when there is nothing to close, so the app can go to the background.
window.arboriumBack = () => {
  const cap = $('#capture');
  if (cap && !cap.hidden) { $('[data-x]', cap)?.click(); return true; }
  const sheet = $('#sheet');
  if (sheet && !sheet.hidden) { $('.sheet-close', sheet)?.click(); return true; }
  if (!$('#splash')?.classList.contains('gone')) return false;
  if (document.body.dataset.view !== 'map') { show('map'); return true; }
  return false;
};

boot();
