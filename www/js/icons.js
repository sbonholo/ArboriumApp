// One line-icon set, drawn to match the bottom bar (24 px grid, 1.7 stroke, round caps).
const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  fall: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Zm0 0 7-7"/>',
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9.5 4 12 6l2.5-2M9.5 20l2.5-2 2.5 2"/>',
  car: '<path d="M3.5 15.5v-3.2l2.1-4.8h12.8l2.1 4.8v3.2Z"/><circle cx="7.5" cy="17.2" r="1.7"/><circle cx="16.5" cy="17.2" r="1.7"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12.8 8.5 10.6 12.5h2.8l-2.2 4"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M12 8.2l1.3 2.5 2.5 1.3-2.5 1.3-1.3 2.5-1.3-2.5L8.2 12l2.5-1.3Z"/>',
  leaf: '<path d="M20 4C10 4 4 9 4 16c0 1.5.3 2.8.8 4C6 14 10 10 16 8c-4 3-7 7-8.5 12.5.9.3 2.1.5 3.5.5 7 0 9-7 9-17Z"/>',
  release: '<circle cx="12" cy="12" r="8.5"/><path d="M12 15.5v-7m0 0-3 3m3-3 3 3"/>',
  trade: '<path d="M4 8h13m0 0-3.5-3.5M17 8l-3.5 3.5M20 16H7m0 0 3.5-3.5M7 16l3.5 3.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  warn: '<path d="M12 3.5 2.8 19.5h18.4Z"/><path d="M12 10v4.2M12 17.2v.1"/>',
  camera: '<path d="M3.5 8.5a2 2 0 0 1 2-2h2.2L9.3 4h5.4l1.6 2.5h2.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><circle cx="12" cy="13" r="3.6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  tree: '<path d="M12 22v-7m0 0c-4.2 0-7-2.6-7-6.2C5 5 8 2 12 2s7 3 7 6.8c0 3.6-2.8 6.2-7 6.2Zm0 0V9m0 3 3-2.5M12 10.5 9.5 8.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  edit: '<path d="M4 20l1-4.2L15.8 5a2.1 2.1 0 0 1 3 0l.2.2a2.1 2.1 0 0 1 0 3L8.2 19Zm10-13.2 3.2 3.2"/>',
  up: '<path d="M4 17l6-6 4 4 6-7m0 0h-4.5M20 8v4.5"/>',
};

export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

// Whole Leaves plus a ring that fills toward the next one.
export function meterHTML(x, attrs = '') {
  return `<span class="meter" ${attrs}><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle class="fill" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="${frac(x)} 100"/></svg><b>${whole(x)}</b></span>`;
}
export function setMeter(el, x) {
  const b = el.querySelector('b');
  const w = whole(x);
  if (b.textContent !== w) b.textContent = w;
  el.querySelector('.fill').setAttribute('stroke-dasharray', `${frac(x)} 100`);
  el.title = `${(x - Math.floor(x)) * 100 | 0}% of the next Leaf`;
}
const N0 = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const whole = (x) => N0.format(Math.floor(Math.max(0, x)));
const frac = (x) => ((Math.max(0, x) % 1) * 100).toFixed(1);
