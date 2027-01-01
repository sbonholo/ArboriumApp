// Small shared helpers for rendering.
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const nf = (min, max) => new Intl.NumberFormat(undefined, { minimumFractionDigits: min, maximumFractionDigits: max });
const N0 = nf(0, 0), N1 = nf(0, 1);

// Leaves always read as whole numbers; part-Leaves show as a ring (icons.js meterHTML).
export function fmtLeaves(x) {
  x = Number(x) || 0;
  if (x <= 0) return '0';
  return x < 1 ? 'under 1' : N0.format(Math.floor(x + 1e-9));
}
// A gathered or traded amount: whole from 10 up, one decimal below, never trailing zeros.
export function fmtAmount(x) {
  x = Math.abs(Number(x) || 0);
  if (x >= 10) return N0.format(Math.round(x));
  if (x < 0.05) return x > 0 ? 'under 0.1' : '0';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(x);
}
// Earning pace in plain words: "about 3 a day" or "about 1 every 4 days".
export function fmtRate(perDay) {
  if (perDay <= 0) return 'not growing yet';
  if (perDay >= 1) return `about ${N0.format(perDay)} a day`;
  const days = Math.round(1 / perDay);
  return days <= 1 ? 'about 1 a day' : `about 1 every ${N0.format(days)} days`;
}

// CO₂ mass with a sensible unit.
export function fmtKg(kg) {
  if (kg >= 10000) return `${N0.format(kg / 1000)} t`;
  if (kg >= 1000) return `${N1.format(kg / 1000)} t`;
  if (kg >= 100) return `${N0.format(kg)} kg`;
  if (kg >= 1) return `${N1.format(kg)} kg`;
  return `${N0.format(kg * 1000)} g`;
}
export const fmtInt = (x) => N0.format(x);
// Estimates: two meaningful digits and a ~, so a rough figure never looks exact.
const rough = (x) => Number(Number(x).toPrecision(2));
export const fmtEst = (kg) => `~${fmtKg(rough(kg))}`;
export const fmtAge = (years) => `~${N0.format(rough(years))}`;

export function fmtCoords(lat, lng) {
  const f = (v, pos, neg) => `${Math.abs(v).toFixed(5)}° ${v >= 0 ? pos : neg}`;
  return `${f(lat, 'N', 'S')}, ${f(lng, 'E', 'W')}`;
}

export function fmtDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return fmtDate(ts);
}

export function toast(msg, cls = '') {
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
