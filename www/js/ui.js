// Small shared helpers for rendering.
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const nf = (min, max) => new Intl.NumberFormat(undefined, { minimumFractionDigits: min, maximumFractionDigits: max });
const N0 = nf(0, 0), N1 = nf(1, 1), N2 = nf(2, 2), N3 = nf(3, 3), N6 = nf(6, 6);

export function fmtLeaves(x) {
  if (x >= 1000) return N0.format(x);
  if (x >= 10) return N1.format(x);
  if (x >= 1) return N2.format(x);
  return x === 0 ? '0' : N3.format(x);
}
export const fmtTick = (x) => N6.format(x);

// CO₂ mass with a sensible unit.
export function fmtKg(kg) {
  if (kg >= 10000) return `${N0.format(kg / 1000)} t`;
  if (kg >= 1000) return `${N1.format(kg / 1000)} t`;
  if (kg >= 100) return `${N0.format(kg)} kg`;
  if (kg >= 1) return `${N1.format(kg)} kg`;
  return `${N0.format(kg * 1000)} g`;
}
export const fmtInt = (x) => N0.format(x);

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
