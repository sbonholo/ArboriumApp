// The Tree Card: the collectible face of a registered tree.
import { RARITY } from './carbon.js';
import { store } from './store.js';
import { ripe, cloudOn, sized } from './game.js';
import { buildTree, drawTree, hashSeed, sigilSVG } from './fx.js';
import { silhouette } from './silhouette.js';
import { esc, fmtEst, fmtAge, fmtCoords, fmtDate, fmtLeaves, fmtInt } from './ui.js';

const photoUrls = new Map();
export async function photoUrl(tree) {
  if (photoUrls.has(tree.id)) return photoUrls.get(tree.id);
  const blob = await store.getPhoto(tree.id);
  const url = blob ? URL.createObjectURL(blob) : (tree.thumb || silhouette(tree));
  photoUrls.set(tree.id, url);
  return url;
}

const SOURCE = { map: 'OpenStreetMap record', steward: 'Steward field notes' };
const namedBy = (t) => (t.speciesId?.startsWith('unknown-') && t.idSource !== 'ai' && t.idSource !== 'map' ? 'Nobody yet'
  : t.idSource === 'ai' ? `AI ${t.confidence != null && t.confidence < 0.5 ? 'rough' : 'best'} guess` : SOURCE[t.idSource] || SOURCE.steward);
const SIZED = { ai: 'AI, from the photo', map: 'OpenStreetMap', steward: 'the steward' };
// Trees registered before 2.2.0 have no record of who gave the size: then the line is left out.
const sizedBy = (t) => { const a = SIZED[t.dbhFrom], b = SIZED[t.heightFrom]; return !a || !b ? '' : a === b ? a : `${a} (trunk), ${b} (height)`; };

export function cardHTML(t) {
  const r = RARITY[t.rarity];
  return `
  <div class="tcard-wrap">
    <div class="tcard r-${r.key}" data-card="${esc(t.id)}" style="--rc:${r.color}" role="button" tabindex="0" aria-label="${esc(t.common)} card. Tap to turn over.">
      <div class="tcard-inner">
        <div class="tcard-face tcard-front">
          <img class="tcard-photo" src="${esc(t.thumb || silhouette(t))}" alt="${t.thumb ? 'Photo' : 'Drawing'} of the ${esc(t.common)}">
          <div class="tcard-foil"></div><div class="tcard-glare"></div>
          <div class="tcard-shade"></div>
          <div class="tcard-top"><span class="badge">${r.name}</span><span class="token">${esc(t.token)}</span></div>
          <div class="tcard-sigil">${sigilSVG(t.token, Math.sqrt(t.age || 30) * 2.2, r.color)}</div>
          <div class="tcard-bottom">
            <div class="tcard-name">${esc(t.common)}</div>
            <div class="tcard-sci">${esc(t.sci)}</div>
            ${sized(t) ? `<div class="tcard-stats">
              <div><b>${fmtEst(t.co2Year)}</b><span>CO₂ a year</span></div>
              <div><b>~${fmtInt(t.height)} m</b><span>tall</span></div>
              ${t.age ? `<div><b>${fmtAge(t.age)}</b><span>years old</span></div>` : `<div><b>${fmtEst(t.co2Stored)}</b><span>CO₂ held</span></div>`}
            </div>
            <div class="tcard-est">Estimates, not measurements</div>` : '<div class="tcard-stats none">Size not set yet</div>'}
          </div>
        </div>
        <div class="tcard-face tcard-back">
          <canvas></canvas>
          <div class="back-title">Spirit of ${esc(t.token)}</div>
          <dl>
            ${sized(t) ? `<dt>CO₂ in wood</dt><dd>${fmtEst(t.co2Stored)}</dd>` : ''}
            <dt>Trunk</dt><dd>${t.dbh ? `about ${fmtInt(t.dbh)} cm across` : 'not set yet'}</dd>
            ${sizedBy(t) ? `<dt>Size by</dt><dd>${sizedBy(t)}</dd>` : ''}
            <dt>Where</dt><dd>${esc(t.place || fmtCoords(t.lat, t.lng))}</dd>
            <dt>Position</dt><dd>${fmtCoords(t.lat, t.lng)}${t.osmId ? '' : ` ±${fmtInt(t.accuracy)} m`}</dd>
            <dt>Identified by</dt><dd>${namedBy(t)}</dd>
            <dt>Registered</dt><dd>${fmtDate(t.mintedAt)}</dd>
            <dt>Steward</dt><dd>${esc(t.ownerName)}</dd>
            ${t.photoHash ? `<dt>Photo ID</dt><dd>${esc(t.photoHash.slice(0, 10))}…${esc(t.photoHash.slice(-6))}</dd>` : ''}
            ${cloudOn() || t.cloud ? `<dt>Registry</dt><dd>${t.conflict ? 'Not registered: another tree holds this spot' : t.cloud ? 'Shared world registry' : 'Waiting to sync'}</dd>` : ''}
          </dl>
        </div>
      </div>
    </div>
  </div>`;
}

// Tilt, foil shimmer, flip, and the generative spirit tree on the back.
export function bindCard(root, t) {
  const card = root.querySelector('.tcard');
  if (!card) return;
  photoUrl(t).then((u) => { const img = card.querySelector('.tcard-photo'); if (img && u) img.src = u; });
  let drawn = false;
  const drawBack = () => {
    if (drawn) return;
    drawn = true;
    const cv = card.querySelector('canvas');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const rect = cv.getBoundingClientRect();
    cv.width = Math.round(rect.width * dpr);
    cv.height = Math.round(rect.height * dpr);
    const ctx = cv.getContext('2d');
    const tree = buildTree(hashSeed(t.token), { depth: 8 });
    const size = Math.min(cv.width, cv.height) * 1.02;
    const r = RARITY[t.rarity];
    const t0 = performance.now();
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / 1600);
      ctx.clearRect(0, 0, cv.width, cv.height);
      drawTree(ctx, tree, { x: (cv.width - size) / 2, y: cv.height - size, size, progress: p, leaf: r.color, time: now });
      if (p < 1 && card.isConnected) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  const flip = () => { card.classList.toggle('flipped'); if (card.classList.contains('flipped')) setTimeout(drawBack, 120); };
  card.addEventListener('click', flip);
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  card.addEventListener('pointermove', (e) => {
    const b = card.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    card.classList.add('held');
    card.style.setProperty('--mx', (x * 100).toFixed(1));
    card.style.setProperty('--my', (y * 100).toFixed(1));
    card.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - y) * 12).toFixed(2)}deg`);
  });
  const rest = () => {
    card.classList.remove('held');
    for (const p of ['--mx', '--my', '--ry', '--rx']) card.style.removeProperty(p);
  };
  card.addEventListener('pointerleave', rest);
  card.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') rest(); });
}

export function miniHTML(t, i = 0) {
  const r = RARITY[t.rarity];
  const rp = ripe(t);
  return `
  <button class="mini" data-tree="${esc(t.id)}" style="--rc:${r.color};animation-delay:${Math.min(i, 10) * 45}ms">
    <img src="${esc(t.thumb || silhouette(t))}" alt="" loading="lazy">
    <span class="m-rar">${r.name}</span>
    ${t.price ? `<span class="m-flag">For trade · ${fmtLeaves(t.price)}</span>` : t.conflict ? '<span class="m-flag bad">Not registered</span>' : t.cloud === false && cloudOn() ? '<span class="m-flag">Syncing…</span>' : ''}
    <span class="m-ripe" data-ripe="${esc(t.id)}"${rp < 1 ? ' hidden' : ''}>+${fmtLeaves(rp)}</span>
    <span class="m-info"><span class="m-name">${esc(t.common)}</span><br><span class="m-co2">${sized(t) ? `${fmtEst(t.co2Year)} CO₂ a year` : 'Size not set yet'}</span></span>
  </button>`;
}
