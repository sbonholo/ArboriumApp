// A drawn stand-in for trees without a photo: the species' growth form, tinted by rarity.
import { speciesById, matchSpecies } from './species.js';
import { RARITY } from './carbon.js';

const FORM = {
  wide: 'oak live-oak fig rain-tree flamboyant tipu acacia jacaranda sibipiruna tamarind golden-rain honey-locust pohutukawa',
  tall: 'poplar hornbeam ginkgo tulip-tree sweetgum eucalyptus pear jequitiba brazil-nut mahogany teak kapok kauri birch alder casuarina',
  small: 'cherry apple hawthorn rowan dogwood redbud crape-myrtle magnolia holly olive citrus frangipani japanese-maple yew',
  weep: 'willow',
  baobab: 'baobab',
  column: 'cypress juniper',
  tiers: 'cedar pine araucaria',
};
const BY_SPECIES = Object.fromEntries(Object.entries(FORM).flatMap(([f, ids]) => ids.split(' ').map((id) => [id, f])));
const BY_TYPE = { bd: 'round', be: 'round', co: 'cone', pa: 'palm' };

const c = (x, y, r) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
const trunk = (w, top) => `<path d="M${150 - w * 1.7} 312Q${150 - w * 0.7} 296 ${150 - w * 0.6} ${top}h${w * 1.2}Q${150 + w * 0.7} 296 ${150 + w * 1.7} 312Z"/>`;

// Leafy crown: overlapping lobes inside an ellipse, slightly different for each species.
function crown(rnd, cx, cy, rx, ry, n = 15) {
  let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.8}" ry="${ry * 0.8}"/>`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 0.68 + rnd() * 0.12;
    s += c(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, Math.min(rx, ry) * (0.26 + rnd() * 0.1));
  }
  return s;
}

function cone(w, top, base, steps) {
  let s = '';
  for (let i = 0; i < steps; i++) {
    const y0 = top + ((base - top) * i) / (steps + 0.6), y1 = top + ((base - top) * (i + 1.6)) / (steps + 0.6);
    const half = (w * (i + 1.4)) / (steps + 0.4);
    s += `<path d="M150 ${y0.toFixed(1)}Q${150 + half * 0.35} ${(y1 - 14).toFixed(1)} ${150 + half} ${y1.toFixed(1)}Q150 ${(y1 + 9).toFixed(1)} ${150 - half} ${y1.toFixed(1)}Q${150 - half * 0.35} ${(y1 - 14).toFixed(1)} 150 ${y0.toFixed(1)}Z"/>`;
  }
  return s;
}

const DRAW = {
  round: (r) => trunk(9, 200) + crown(r, 150, 150, 92, 84),
  wide: (r) => trunk(12, 195) + crown(r, 150, 152, 122, 62, 19),
  tall: (r) => trunk(8, 215) + crown(r, 150, 144, 60, 104, 17),
  small: (r) => trunk(6, 225) + `<path d="M147 262 112 210l6-4 34 46ZM153 262l35-52-6-4-34 46Z"/>` + crown(r, 150, 186, 78, 58, 14),
  weep: (r) => {
    let s = trunk(10, 180) + crown(r, 150, 128, 92, 54, 15);
    for (let x = 67; x <= 233; x += 11) s += `<rect x="${x - 4}" y="125" width="8" height="${(95 + r() * 60 + Math.abs(x - 150) * 0.15).toFixed(0)}" rx="4"/>`;
    return s;
  },
  baobab: (r) => '<path d="M108 312Q122 296 118 236 114 190 128 168l-44-30 5-6 50 24 4-46h8l3 46 52-26 5 6-45 32Q188 190 183 236q-4 60 10 76Z"/>' + [[82, 128], [118, 104], [148, 92], [182, 104], [216, 126]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${28 + r() * 8}" ry="16"/>`).join(''),
  column: (r) => trunk(6, 270) + `<path d="M150 42Q${186 + r() * 8} 150 182 240 178 288 150 290 122 288 118 240 ${106 + r() * 8} 150 150 42Z"/>`,
  tiers: (r) => trunk(9, 70) + [[70, 46], [112, 74], [158, 98], [206, 112]].map(([y, w]) => `<ellipse cx="${(150 + (r() - 0.5) * 16).toFixed(1)}" cy="${y}" rx="${w}" ry="17"/>`).join(''),
  cone: () => trunk(8, 250) + cone(88, 44, 288, 6),
  palm: (r) => {
    let s = '<path d="M139 312Q150 210 145 124h10Q162 214 161 312Z"/>';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + (i / 8) * Math.PI, len = 92 + r() * 14;
      const x = 150 + Math.cos(a) * len, y = 118 + Math.sin(a) * len * 0.62 + 34, mx = 150 + Math.cos(a) * len * 0.55, my = 118 + Math.sin(a) * len * 0.95 - 8;
      s += `<path d="M150 116Q${mx.toFixed(1)} ${(my - 9).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} ${mx.toFixed(1)} ${(my + 13).toFixed(1)} 150 126Z"/>`;
    }
    return s + c(143, 128, 7) + c(157, 128, 7);
  },
};

const cache = new Map();
export function silhouette({ speciesId, common, rarity = 0 }) {
  const sp = speciesId ? speciesById(speciesId) : matchSpecies(common) || speciesById('');
  const key = `${sp.id}:${rarity}`;
  if (cache.has(key)) return cache.get(key);
  let h = 7;
  for (const ch of sp.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const color = (RARITY[rarity] || RARITY[0]).color;
  const shape = DRAW[BY_SPECIES[sp.id] || BY_TYPE[sp.t]](rnd);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" width="600" height="840"><defs>
<radialGradient id="b" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#1b5a42"/><stop offset=".55" stop-color="#0c2a1f"/><stop offset="1" stop-color="#05100c"/></radialGradient>
<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="312"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#1c6b4c"/></linearGradient></defs>
<rect width="300" height="420" fill="url(#b)"/><circle cx="150" cy="150" r="128" fill="${color}" opacity=".07"/>
<ellipse cx="150" cy="313" rx="118" ry="9" fill="#020806" opacity=".55"/><g fill="url(#t)">${shape}</g></svg>`;
  const uri = `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}`;
  cache.set(key, uri);
  return uri;
}
