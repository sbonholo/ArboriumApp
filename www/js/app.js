// App shell: navigation, HUD, grove, exchange, wallet and profile screens.
import { store } from './store.js';
import * as game from './game.js';
import { state, level, ripe, ripeAll, ratePerDay, capturedSinceMint, stats, sized, LEVELS } from './game.js';
import { RARITY, HUG, TALL, seasonNote, equivalents } from './carbon.js';
import { speciesById, matchSpecies } from './species.js';
import { initMap, setTrees, setMe, flyTo, resizeMap, refreshWorld, forgetWorldTree, guideFrom, stopGuide } from './map.js';
import { openCapture } from './capture.js';
import { cardHTML, bindCard, miniHTML } from './card.js';
import { growTree, flyTo as sparkTo, burst, chime, buzz, setSound } from './fx.js';
import { $, $$, esc, fmtLeaves, fmtAmount, fmtRate, fmtKg, fmtEst, fmtInt, ago, toast } from './ui.js';
import { icon, meterHTML, setMeter } from './icons.js';
import { enabled as registryOn } from './cloud.js';
import { shareApp, shareTree, SHARE_ICON } from './share.js';

let stopEmptyTree = null;
let me = null; // last known position
const EXCHANGE = window.ARBORIUM?.exchange !== false;
const IN_APP = window.ARBORIUM?.app === true;
const READS_PHOTOS = Boolean(window.ARBORIUM?.identifyUrl);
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
  const lv = level();
  $('#hud-level').textContent = lv.name;
  $('#hud-initial').textContent = ([...(state.profile.name || '').trim()][0] || 'A').toUpperCase();
  $('#hud-ring').setAttribute('stroke-dasharray', `${(lv.next ? lv.progress * 100 : 100).toFixed(1)} 100`);
  $('#hud-ripe').hidden = ripeAll() < 0.01;
}

// once a second: everything that ticks
function tick() {
  if (!state.profile || document.hidden) return;
  const now = Date.now();
  $('#hud-ripe').hidden = ripeAll(now) < 0.01;
  for (const el of $$('[data-live="ripe-all"]')) setMeter(el, ripeAll(now));
  for (const el of $$('[data-live="captured"]')) el.textContent = fmtKg(capturedSinceMint(now));
  for (const el of $$('[data-ripe]')) {
    const t = state.trees.find((x) => x.id === el.dataset.ripe);
    if (!t) continue;
    const r = ripe(t, now);
    el.hidden = r < 1;
    el.textContent = `+${fmtLeaves(r)}`;
  }
  for (const el of $$('[data-live-tree]')) {
    const t = state.trees.find((x) => x.id === el.dataset.liveTree);
    if (t) setMeter(el, ripe(t, now));
  }
}

async function gather(ids, fromEl) {
  let total;
  try { total = await game.collect(ids); } catch (err) {
    toast(err.offline ? 'Offline: your Leaves stay safe on the tree until you reconnect' : 'Could not gather right now. Try again in a moment.');
    return;
  }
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
  toast(`+${fmtAmount(total)} ${total > 0.95 && total < 1.05 ? 'Leaf' : 'Leaves'} gathered`, 'gold');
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
    <p class="sub">${st.species} ${st.species === 1 ? 'species' : 'species'} · capturing ${fmtEst(st.perYear).replace('~', 'about ')} of CO₂ a year</p>
    <div class="panel growing">
      <div><small>Leaves ready to gather</small>${meterHTML(ripeAll(), 'data-live="ripe-all"')}</div>
      <button class="btn gold" data-gather>Gather all</button>
    </div>
    <div class="grove-grid">${state.trees.map(miniHTML).join('')}</div>`;
  $('[data-gather]', el).onclick = (e) => gather(null, e.currentTarget);
  $$('[data-tree]', el).forEach((b) => (b.onclick = () => openTree(b.dataset.tree)));
}

// ---------- tree detail ----------
// Trees registered before 2.2.0 may hold a size nobody gave. It was emptied: two taps set it.
const sizeAsk = (t) => `
      <div class="panel size-ask">
        <div class="eyebrow">How big is this tree?</div>
        <p class="fine" style="margin:6px 0 12px">Nobody told Arborium its real size, so no CO₂ is shown and no new Leaves grow. Tap the closest. Leaves already on it are yours.</p>
        ${t.dbh ? '' : `<div class="lbl">Trunk</div><div class="chips">${HUG.map((h) => `<button class="chip" data-set-dbh="${h.dbh}">${h.label}</button>`).join('')}</div>`}
        ${t.height ? '' : `<div class="lbl">Height</div><div class="chips">${TALL.map((h) => `<button class="chip" data-set-h="${h.h}">${h.label}</button>`).join('')}</div>`}
      </div>`;
function openTree(id) {
  const t = state.trees.find((x) => x.id === id);
  if (!t) return;
  const sheet = $('#sheet');
  const sn = seasonNote(t.lat, speciesById(t.speciesId));
  sheet.innerHTML = `
    <div class="sheet-body">
      <button class="sheet-close" aria-label="Close">${icon('close')}</button>
      ${cardHTML(t)}
      <p class="hint-flip">Tap the card to turn it over</p>
      ${sized(t) ? `<div class="co2-row">
        <div><b>${fmtEst(t.co2Year / 365.25)}</b><span>CO₂ a day</span></div>
        <div><b>${fmtEst(t.co2Year / 12)}</b><span>a month</span></div>
        <div><b>${fmtEst(t.co2Year)}</b><span>a year</span></div>
      </div>` : sizeAsk(t)}
      ${sn ? `<div class="season">${icon(sn.icon)}<span>${sn.text}</span></div>` : ''}
      <div class="panel growing">
        <div><small>Leaves on this tree</small>${meterHTML(ripe(t), `data-live-tree="${esc(t.id)}"`)}</div>
        <button class="btn gold" data-gather>Gather</button>
      </div>
      <div class="actions two">
        <button class="btn" data-map>Show on map</button>
        <button class="btn" data-share>${SHARE_ICON} Share card</button>
        ${EXCHANGE ? `<button class="btn" data-sell ${game.cloudOn() && !t.cloud ? 'disabled' : ''}>${t.price ? `Listed · ${fmtLeaves(t.price)}` : 'Trade'}</button>` : ''}
      </div>
      <div data-trade-box></div>
      <div class="actions" style="margin-top:10px"><button class="btn danger small ghost" data-release>Release this tree</button></div>
    </div>`;
  sheet.hidden = false;
  bindCard(sheet, t);
  $$('[data-set-dbh], [data-set-h]', sheet).forEach((b) => (b.onclick = async () => {
    await game.setSize(t.id, { dbh: +b.dataset.setDbh || 0, height: +b.dataset.setH || 0 });
    const at = sheet.scrollTop;
    openTree(t.id);
    sheet.scrollTop = at;
    if (document.body.dataset.view === 'grove') renderGrove();
    paintHud();
  }));
  const close = () => { sheet.hidden = true; sheet.innerHTML = ''; };
  $('.sheet-close', sheet).onclick = close;
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  $('[data-gather]', sheet).onclick = async (e) => { await gather([t.id], e.currentTarget); if (document.body.dataset.view === 'grove') renderGrove(); };
  $('[data-map]', sheet).onclick = () => { close(); show('map'); flyTo(t.lat, t.lng, 18); };
  $('[data-share]', sheet).onclick = () => shareTree(t);
  if (EXCHANGE) $('[data-sell]', sheet).onclick = () => {
    if (!game.cloudOn()) { close(); show('market'); return; }
    const box = $('[data-trade-box]', sheet);
    const suggested = Math.max(5, Math.round(t.co2Year * 2 + RARITY[t.rarity].bonus));
    box.innerHTML = `<div class="panel" style="margin-top:12px">
      <div class="eyebrow">${t.price ? 'On the Canopy Exchange' : 'List on the Canopy Exchange'}</div>
      <p class="fine" style="margin:6px 0 0">The buyer pays in Leaves and gathers this tree from then on. Leaves already grown here are yours.</p>
      <div class="price-row"><input type="number" inputmode="decimal" min="1" step="1" value="${t.price || suggested}" aria-label="Price in Leaves"><button class="btn gold" data-list>${t.price ? 'Update' : 'List'}</button></div>
      ${t.price ? '<button class="btn small ghost" data-unlist style="margin-top:10px">Take it off the Exchange</button>' : ''}
    </div>`;
    $('[data-list]', box).onclick = async () => {
      const price = Number($('input', box).value);
      if (!(price > 0)) return toast('Set a price above zero');
      try { await game.listTree(t.id, price); toast(`${t.common} is on the Exchange for ${fmtLeaves(price)} Leaves`, 'gold'); close(); }
      catch (err) { toast(err.offline ? 'You are offline' : err.message); }
    };
    const un = $('[data-unlist]', box);
    if (un) un.onclick = async () => {
      try { await game.unlistTree(t.id); toast('Taken off the Exchange'); close(); } catch (err) { toast(err.message); }
    };
  };
  $('[data-release]', sheet).onclick = async () => {
    if (!confirm(`Release ${t.common} (${t.token})? Its Leaves are gathered first, then the tree leaves your grove and can be registered again.`)) return;
    try { await game.releaseTree(t.id); } catch (err) { toast(err.offline ? 'Releasing needs a connection' : err.message); return; }
    close();
    setTrees(state.trees);
    paintHud();
    show(document.body.dataset.view);
    toast('Tree released');
  };
}

// ---------- another steward's tree ----------
async function openWorldTree(token, listing = null) {
  const sheet = $('#sheet');
  sheet.innerHTML = '<div class="sheet-body"><p class="sub" style="text-align:center;padding:40px 0">Opening the card…</p></div>';
  sheet.hidden = false;
  const close = () => { sheet.hidden = true; sheet.innerHTML = ''; };
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  let t;
  try { t = await game.worldTree(token); } catch { t = null; }
  if (!t) { close(); toast('That tree is no longer registered'); forgetWorldTree(token); return; }
  const mine = state.trees.find((x) => x.token === t.token);
  if (mine) { close(); openTree(mine.id); return; }
  const price = t.price ? Number(t.price) : null;
  sheet.innerHTML = `
    <div class="sheet-body">
      <button class="sheet-close" aria-label="Close">${icon('close')}</button>
      ${cardHTML(t)}
      <p class="hint-flip">Looked after by <b>${esc(t.ownerName)}</b> · tap the card to turn it over</p>
      <div class="co2-row">
        <div><b>${fmtEst(t.co2Year / 365.25)}</b><span>CO₂ a day</span></div>
        <div><b>${fmtEst(t.co2Year / 12)}</b><span>a month</span></div>
        <div><b>${fmtEst(t.co2Year)}</b><span>a year</span></div>
      </div>
      ${price ? `<div class="panel growing"><div><small>On the Canopy Exchange</small><span class="tick">${fmtLeaves(price)} Leaves</span><small>you have ${fmtLeaves(state.profile.balance)}</small></div>
        <button class="btn gold" data-buy ${state.profile.balance < price ? 'disabled' : ''}>Buy</button></div>`
        : '<p class="fine" style="text-align:center">This tree already has a steward. Find an uncharted one nearby to start your own grove.</p>'}
      <div class="actions"><button class="btn" data-map>Show on map</button></div>
    </div>`;
  bindCard(sheet, t);
  $('.sheet-close', sheet).onclick = close;
  $('[data-map]', sheet).onclick = () => { close(); show('map'); flyTo(t.lat, t.lng, 18); };
  const buyBtn = $('[data-buy]', sheet);
  if (buyBtn) buyBtn.onclick = async (e) => {
    if (!confirm(`Buy ${t.common} (${t.token}) for ${fmtLeaves(price)} Leaves? From now on you gather its Leaves.`)) return;
    e.currentTarget.disabled = true;
    try {
      const r = await game.buy(t.listingId, price);
      if (!r.ok) {
        toast({ gone: 'Someone else got there first', funds: 'Not enough Leaves yet', own: 'That card is already yours' }[r.reason] || 'The trade did not go through');
        close(); if (document.body.dataset.view === 'market') renderMarket();
        return;
      }
      close();
      chime('mint'); buzz([30, 60, 90]);
      burst(innerWidth / 2, innerHeight / 2, { count: 60, colors: [RARITY[t.rarity].color, '#ffe9a3', '#ffffff'] });
      setTrees(state.trees); forgetWorldTree(t.token); paintHud();
      toast(`${t.common} joins your grove`, 'gold');
      show('grove');
    } catch (err) { toast(err.offline ? 'You are offline' : err.message); e.currentTarget.disabled = false; }
  };
}

// ---------- exchange ----------
async function renderMarket() {
  const el = $('#view-market');
  const fine = '<p class="fine">Leaves are play credits. They are estimates of carbon captured, not certified carbon credits, and have no money value.</p>';
  if (!game.cloudOn()) {
    el.innerHTML = `
      <div class="eyebrow">Canopy Exchange</div>
      <h2>Trade trees and Leaves</h2>
      <div class="panel"><span class="tag-soon">Needs the shared registry</span>
      <p style="color:var(--dim);margin:12px 0 0">This copy of Arborium runs on this device only, so there is nobody to trade with.</p></div>${fine}`;
    return;
  }
  el.innerHTML = `
    <div class="eyebrow">Canopy Exchange</div>
    <h2>Trade trees and Leaves</h2>
    <p class="sub">Whoever holds a tree's card gathers its Leaves. Buy a card with Leaves, or list one of yours.</p>
    <div class="world-pulse" data-pulse><div><b>·</b><span>trees registered</span></div><div><b>·</b><span>stewards</span></div><div><b>·</b><span>CO₂ a year</span></div></div>
    <div data-offers><p class="sub">Loading the Exchange…</p></div>
    <div class="panel"><div class="eyebrow">How trading works</div>
      <ol class="steps">
        <li><b>List a tree card</b>Open one of your trees, tap Trade and set a price in Leaves.</li>
        <li><b>A steward buys it</b>Their Leaves move to you and the card moves to them in one step.</li>
        <li><b>The Leaves follow the card</b>What grew before the sale is paid to the seller. From then on the buyer gathers.</li>
      </ol></div>${fine}`;
  game.worldStats().then((w) => {
    const p = $('[data-pulse]', el); if (!p) return;
    p.innerHTML = `<div><b>${fmtInt(w.trees)}</b><span>trees registered</span></div><div><b>${fmtInt(w.stewards)}</b><span>stewards</span></div><div><b>${fmtKg(w.co2Year)}</b><span>CO₂ a year</span></div>`;
  }).catch(() => {});
  let offers;
  try { offers = await game.market(); } catch (err) {
    const box = $('[data-offers]', el); if (box) box.innerHTML = `<div class="panel"><p style="margin:0;color:var(--dim)">${err.offline ? 'You are offline. The Exchange opens again when you reconnect.' : 'The Exchange could not be loaded.'}</p></div>`;
    return;
  }
  const box = $('[data-offers]', el);
  if (!box) return;
  const myId = state.profile.cloudId;
  const theirs = offers.filter((o) => o.seller !== myId), mine = offers.filter((o) => o.seller === myId);
  const card = (o, i) => `<div class="offer">${miniHTML({ ...o.tree, price: null }, i).replace('class="mini"', `class="mini" data-offer="${esc(o.tree.token)}"`)}
      <div class="o-row"><span>${esc(o.sellerName)} · ${ago(o.listedAt)}</span><span class="o-price">${fmtLeaves(o.price)}</span></div></div>`;
  box.innerHTML = `
    <div class="eyebrow">${theirs.length ? `${theirs.length} ${theirs.length === 1 ? 'card' : 'cards'} for trade` : 'For trade'}</div>
    ${theirs.length ? `<div class="grove-grid">${theirs.map(card).join('')}</div>` : '<div class="panel"><p style="margin:0;color:var(--dim)">Nothing is listed right now. Be the first: open one of your trees and tap Trade.</p></div>'}
    ${mine.length ? `<div class="eyebrow" style="margin-top:18px">Your listings</div><div class="grove-grid">${mine.map(card).join('')}</div>` : ''}`;
  $$('[data-offer]', box).forEach((b) => (b.onclick = () => {
    const own = state.trees.find((x) => x.token === b.dataset.offer);
    if (own) openTree(own.id); else openWorldTree(b.dataset.offer);
  }));
}

// ---------- wallet ----------
const LEDGER_ICON = { discovery: 'spark', gather: 'leaf', release: 'release', buy: 'trade', sale: 'trade' };
async function renderWallet() {
  const el = $('#view-wallet');
  const p = state.profile;
  let ledger;
  if (game.cloudOn() && p.cloudId) ledger = await game.cloudLedger(40).catch(() => null);
  ledger ||= await store.listLedger(40);
  const cap = capturedSinceMint();
  const eq = equivalents(cap);
  el.innerHTML = `
    <div class="eyebrow">Your Leaves</div>
    <div class="panel balance">
      <div class="amount">${fmtLeaves(p.balance)}</div>
      <div class="unit">1 Leaf grown on a tree = about 1 kg of CO₂ it is estimated to have captured. Finding a tree adds bonus Leaves.</div>
    </div>
    <div class="panel growing">
      <div><small>Growing on your trees right now</small>${meterHTML(ripeAll(), 'data-live="ripe-all"')}<small>${fmtRate(ratePerDay())}</small></div>
      <button class="btn gold" data-gather ${state.trees.length ? '' : 'disabled'}>Gather</button>
    </div>
    <div class="panel">
      <div class="eyebrow">Since you became their steward</div>
      <div class="row"><span style="color:var(--dim)">Your trees have captured about</span><b style="font-family:var(--display);font-size:var(--fs-3)" data-live="captured">${fmtKg(cap)}</b></div>
      ${cap >= 0.25 ? `<div class="equiv">${icon('car')}<span>the CO₂ from driving <b>${fmtInt(eq.carKm)} km</b> in an average US petrol car</span></div>
      <div class="equiv">${icon('phone')}<span>or charging a phone <b>${fmtInt(eq.phoneCharges)}</b> times</span></div>
      <p class="fine" style="margin:8px 0 0">Comparison figures: US Environmental Protection Agency.</p>` : ''}
    </div>
    <div class="panel">
      <div class="eyebrow">History</div>
      ${ledger.length ? `<ul class="ledger">${ledger.map((l) => `
        <li>${icon(LEDGER_ICON[l.kind] || 'leaf', 'led')}<span class="what">${esc(l.note)}<br><span class="when">${ago(l.at)}</span></span>${Number(l.amount) ? `<span class="amt${l.amount < 0 ? ' neg' : ''}">${l.amount < 0 ? '−' : '+'}${fmtAmount(l.amount)}</span>` : ''}</li>`).join('')}</ul>`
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
    <div id="me-name"></div>
    <div class="panel" style="margin-top:16px">
      <div class="row"><b style="font-family:var(--display);font-size:var(--fs-3)">${lv.name}</b><span style="color:var(--dim);font-size:var(--fs-2)">${fmtInt(p.xp)} XP</span></div>
      <div class="levelbar"><i style="width:${Math.round(lv.progress * 100)}%"></i></div>
      <span class="fine">${lv.next ? `${fmtInt(lv.toNext)} XP to ${lv.next}` : 'The highest rank in the forest'} · rank ${lv.index + 1} of ${LEVELS.length}</span>
    </div>
    <div class="statgrid">
      <div class="stat"><b>${st.trees}</b><span>trees in your care</span></div>
      <div class="stat"><b>${st.species}</b><span>species found</span></div>
      <div class="stat"><b>${st.stored ? fmtEst(st.stored) : '—'}</b><span>CO₂ held in their wood</span></div>
      <div class="stat"><b>${best >= 0 ? RARITY[best].name : '—'}</b><span>rarest find</span></div>
    </div>
    <div class="panel">
      <div class="eyebrow">How we estimate</div>
      <ul class="method" style="padding-left:18px;margin:0">
        <li>Wood mass comes from a published equation for tropical trees (Chave and others, 2014), using wood density, trunk width and height: <code>0.0673 × (ρ·D²·H)^0.976</code>.</li>
        <li>Wood density comes from the Global Wood Density Database (v2.2, CC BY 4.0).</li>
        <li>Trees in the open get a 20% reduction and roots add 26%, as in the US Forest Service’s i-Tree method. 47% of dry wood is carbon (IPCC).</li>
        <li>Yearly capture is the CO₂ the tree would hold after one more year of growth, minus what it holds today. All trees use i-Tree’s average for street trees, 0.84 cm of trunk a year, so yearly capture and age are rough. Palms use 12.5 cm of height a year, from a coconut manual.</li>
        <li>Daily and monthly figures are the yearly figure spread evenly, so trees in both hemispheres compare fairly.</li>
        <li>An unidentified tree uses the average wood of broadleaf trees.</li>
        <li>Rarity is a game score from the kind of tree and its size. It does not say how rare a species is in nature.</li>
        <li>These are estimates from a photo and a few questions. They are good for play, not for carbon accounting.</li>
      </ul>
    </div>
    <div class="panel">
      <div class="setting"><span>Sounds</span><button class="switch" role="switch" aria-checked="${p.sound !== false}" data-sound aria-label="Sounds"></button></div>
      ${READS_PHOTOS ? `<div class="setting"><span>Name trees from my photos</span><button class="switch" role="switch" aria-checked="${p.aiPhotos === true}" data-ai aria-label="Name trees from my photos"></button></div>` : ''}
      <div class="setting"><span>How Arborium works</span><button class="btn small" data-howto>Show me</button></div>
      ${IN_APP ? '' : '<div class="setting"><span>Save a copy of my data</span><button class="btn small" data-export>Export</button></div>'}
      ${game.cloudOn()
        ? `<div class="setting"><span><i class="sync-dot${p.syncedAt ? '' : ' off'}"></i>Shared world registry</span><span class="fine">${p.syncedAt ? `synced ${ago(p.syncedAt)}` : 'waiting for a connection'}</span></div>`
        : '<div class="setting"><span>Data lives on <b>this device</b></span><span class="fine">shared registry: off</span></div>'}
    </div>
    <p class="fine">${game.cloudOn() && !IN_APP ? 'Your Export file holds your steward key: keep it private, it is what proves these trees are yours. ' : ''}Map data © OpenStreetMap contributors, tiles by OpenFreeMap. Place names by Nominatim. Arborium sends a tree's position to these services to draw the map and name the street. <a href="${esc(PRIVACY_URL)}" target="_blank" rel="noopener">Privacy policy</a></p>
    <div class="brandmark"><img src="img/logo-192.webp" alt=""><div><b>Arborium</b><span>Every tree is a treasure</span></div></div>`;
  showName();
  $('[data-sound]', el).onclick = async (e) => {
    const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
    e.currentTarget.setAttribute('aria-checked', on);
    setSound(on);
    await game.updateProfile({ sound: on });
    if (on) chime('gather');
  };
  if (READS_PHOTOS) $('[data-ai]', el).onclick = async (e) => {
    const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
    e.currentTarget.setAttribute('aria-checked', on);
    await game.updateProfile({ aiPhotos: on });
  };
  $('[data-howto]', el).onclick = () => openIntro({ replay: true });
  if (!IN_APP) $('[data-export]', el).onclick = async () => {
    const blob = new Blob([JSON.stringify(await store.exportAll(), null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'arborium-grove.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}

// The name at the top of the profile: shown with an Edit button, or as a small form in its place.
function showName({ focus = false } = {}) {
  const box = $('#me-name');
  box.innerHTML = `<div class="name-row"><h2>${esc(state.profile.name)}</h2><button class="btn small" data-rename aria-label="Edit your name">${icon('edit')} Edit</button></div>`;
  const edit = $('[data-rename]', box);
  edit.onclick = editName;
  if (focus) edit.focus({ preventScroll: true, focusVisible: false });
}
function editName() {
  const box = $('#me-name');
  box.innerHTML = `
    <form id="rename">
      <label for="new-name">What should the forest call you?</label>
      <input id="new-name" maxlength="${game.NAME_MAX}" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" placeholder="Your steward name">
      <div class="name-actions"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn primary" type="submit">Save</button></div>
      <p class="fine">Shown here and on your Tree Cards. Your trees, XP and Leaves stay the same.</p>
    </form>`;
  const form = $('#rename'), input = $('#new-name'), save = $('[type="submit"]', form);
  input.value = state.profile.name;
  input.oninput = () => { save.disabled = !input.value.trim(); };
  $('[data-cancel]', form).onclick = () => showName({ focus: true });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    const before = state.profile.name;
    try { await game.renameSteward(input.value); } catch (err) {
      console.error(err);
      save.disabled = false;
      toast('Your name could not be saved. Please try again.');
      return;
    }
    paintHud();
    showName({ focus: true });
    if (state.profile.name !== before) toast('Your name is updated');
  };
  input.focus({ preventScroll: true });
  input.select();
}

// ---------- capture ----------
function startCapture() {
  pauseGuide();
  openCapture({
    onFix: (fix) => { me = fix; setMe(fix.lat, fix.lng); },
    onMinted: () => { setTrees(state.trees); guide(); paintHud(); refreshWorld(); },
    onShowOnMap: (t) => { show('map'); flyTo(t.lat, t.lng, 18); },
    onOpenTree: (id) => openTree(id),
    onOpenWorldTree: (token) => openWorldTree(token),
    onClose: () => { paintHud(); show(document.body.dataset.view); guide(); },
  });
}

// ---------- location ----------
function locate({ silent = false, fresh = false } = {}) {
  if (!navigator.geolocation) { if (!silent) toast('This device has no location service'); return; }
  const fab = $('#locate');
  fab.classList.add('busy');
  navigator.geolocation.getCurrentPosition(
    (p) => {
      fab.classList.remove('busy');
      me = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
      setMe(me.lat, me.lng);
      flyTo(me.lat, me.lng, 17);
      guide();
    },
    (err) => {
      fab.classList.remove('busy');
      // no arrow without a position: say what to do instead
      if (fresh) hint('<b>Any tree you can see counts</b>: walk up and tap the glowing button.', 9000);
      if (!silent) toast(err.code === 1 ? 'Location is switched off for Arborium' : 'Could not find your position yet');
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}

// Until the first tree is captured, an arrow leads to the nearest mapped tree.
let guideWatch = null, guideId = null;
function wildName(tags) {
  if (tags['species:en']) return tags['species:en'];
  const m = matchSpecies(tags.species, tags.genus);
  return m && (tags.species || !m.s.includes(' ')) ? m.c : tags.species || tags.genus || 'tree';
}
// Two position watches at once can starve each other, so the guide rests while the capture runs its own.
function pauseGuide() {
  if (guideWatch != null) navigator.geolocation.clearWatch(guideWatch);
  guideWatch = null;
}
function guide() {
  if (state.trees.length || !me) {
    pauseGuide();
    guideId = null;
    stopGuide();
    return;
  }
  if (!$('#capture').hidden) return; // it resumes when the capture closes
  guideWatch ??= navigator.geolocation.watchPosition((p) => {
    me = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
    setMe(me.lat, me.lng);
    guide();
  }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
  const near = guideFrom(me.lat, me.lng);
  if (!near || near.id === guideId) return;
  guideId = near.id;
  hint(`Nearest mapped tree: <b>${esc(wildName(near.tags))}</b>. Follow the arrow, then tap the glowing button.`, 12000);
}

function hint(html, ms = 6000) {
  const el = $('#map-hint');
  el.innerHTML = html;
  el.hidden = false;
  clearTimeout(hint.t);
  hint.t = setTimeout(() => { el.hidden = true; }, ms);
}

// ---------- first-visit tutorial ----------
// Three steps on the splash screen. New stewards see them once and give their name on the last one;
// the profile screen opens them again (replay), without the name.
const introAt = () => { const sl = $('.slides'); return Math.round(sl.scrollLeft / sl.clientWidth); };
function introGo(i) { const sl = $('.slides'); sl.scrollTo({ left: i * sl.clientWidth, behavior: 'smooth' }); }
function openIntro({ replay = false } = {}) {
  const splash = $('#splash'), intro = $('#intro'), slides = $('.slides', intro), dots = $$('.dots i', intro), next = $('[data-next]', intro);
  splash.classList.toggle('replay', replay);
  splash.classList.add('onboarding');
  splash.classList.remove('gone', 'asking');
  intro.hidden = false;
  $('#share-intro').hidden = replay;
  $('#intro-done').hidden = !replay;
  $('#intro-done').onclick = closeIntro;
  slides.onscroll = () => {
    const i = introAt();
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    splash.classList.toggle('asking', !replay && i === dots.length - 1);
    next.style.visibility = i >= dots.length - 1 ? 'hidden' : '';
  };
  slides.scrollLeft = 0;
  slides.onscroll();
  next.onclick = () => introGo(introAt() + 1);
}
function closeIntro() { $('#splash').classList.add('gone'); }

// ---------- boot ----------
async function boot() {
  const splash = $('#splash');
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
  $$('[data-share-app]').forEach((b) => (b.onclick = shareApp));

  game.onChange((what) => {
    if (what !== 'sync') return;
    setTrees(state.trees);
    guide();
    paintHud();
    const v = document.body.dataset.view;
    if (v && v !== 'map' && $('#sheet').hidden && !(v === 'me' && $('#rename'))) show(v); // never wipes a name being typed
  });
  addEventListener('online', () => game.sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state.profile) game.sync(); });

  try { await game.init(); } catch (err) {
    console.error(err);
    $('.tag', splash).textContent = 'Arborium needs browser storage to keep your grove. Private browsing may be blocking it.';
    return;
  }

  initMap($('#map'), {
    onTree: openTree,
    onWorldTree: (token) => openWorldTree(token),
    fetchWorld: registryOn ? (...box) => game.worldTrees(...box) : null,
    onWild: (w) => {
      const name = wildName(w.tags);
      hint(`<b>Wild ${esc(name)}</b> · nobody has registered it yet. Walk up to it and capture it.`);
    },
    onWildCount: (n) => {
      if (!state.trees.length && me) {
        guide();
        if (!guideId) hint('No mapped trees here yet. <b>Any tree you can see counts</b>: walk up and capture it.', 9000);
      } else if (n) hint(n === 1 ? '<b>1 mapped tree</b> around here is waiting for a steward.' : `<b>${fmtInt(n)} mapped trees</b> around here are waiting for a steward.`);
    },
    onReady: () => setTrees(state.trees),
  });

  const enter = async ({ fresh }) => {
    setSound(state.profile.sound !== false);
    paintHud();
    setInterval(tick, 1000);
    await new Promise((r) => setTimeout(r, Math.max(0, (fresh ? 0 : 2300) - (Date.now() - shown))));
    splash.classList.add('gone');
    if (fresh) {
      locate({ silent: true, fresh: true });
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
  openIntro();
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
  // the new card has no close button: Back shows the tree on the map
  if (cap && !cap.hidden) { ($('[data-x]', cap) || $('[data-map]', cap))?.click(); return true; }
  const sheet = $('#sheet');
  if (sheet && !sheet.hidden) { $('.sheet-close', sheet)?.click(); return true; }
  const splash = $('#splash');
  if (!splash?.classList.contains('gone')) {
    if (splash.classList.contains('replay')) { closeIntro(); return true; }
    if (splash.classList.contains('onboarding') && introAt() > 0) { introGo(introAt() - 1); return true; }
    return false;
  }
  if (document.body.dataset.view === 'me' && $('#rename')) { showName(); return true; }
  if (document.body.dataset.view !== 'map') { show('map'); return true; }
  return false;
};

boot();
