// Finds trees somebody has recorded (place, species, height, girth) in Wikidata whose photo is free of any condition (CC0 or public domain).
// For the store pictures. Costs nothing, publishes nothing.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const UA = { 'User-Agent': 'ArboriumFacts/1.0 (https://github.com/sbonholo/ArboriumApp)' }, out = 'found'; fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: UA }).catch(() => null); if (r?.ok) return r; console.log('retry', r?.status, String(u).slice(0, 90)); await sleep(3000 * (i + 1)); } return null; };
const q = `SELECT ?t ?tLabel ?taxon ?img ?h ?hu ?c ?cu ?xy ?placeLabel ?countryLabel WHERE { ?t wdt:P10241 ?tx; wdt:P18 ?img; wdt:P625 ?xy. ?tx wdt:P225 ?taxon. ?t p:P2048/psv:P2048 ?hv. ?hv wikibase:quantityAmount ?h; wikibase:quantityUnit ?hu. ?t p:P2547/psv:P2547 ?cv. ?cv wikibase:quantityAmount ?c; wikibase:quantityUnit ?cu. OPTIONAL { ?t wdt:P131 ?place } OPTIONAL { ?t wdt:P17 ?country } SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,pt,es,fr,de,cs,ca,nl,pl". } } LIMIT 20000`;
const r = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)), rows = r ? (await r.json()).results.bindings : [];
const unit = { Q11573: 1, Q174728: 0.01, Q3710: 0.3048 }, u = (x) => unit[x.value.split('/').pop()] || 0, seen = new Map();
for (const b of rows) { const h = +b.h.value * u(b.hu), c = +b.c.value * u(b.cu); if (!h || !c) continue; const id = b.t.value.split('/').pop(), xy = b.xy.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!xy) continue;
  const e = seen.get(id) || { item: id, name: b.tLabel.value, sci: b.taxon.value, file: decodeURIComponent(b.img.value.split('/').pop()), lat: +xy[2], lng: +xy[1], place: b.placeLabel?.value, country: b.countryLabel?.value, sizes: [] }; const z = `${h.toFixed(1)}m x ${c.toFixed(2)}m`; if (!e.sizes.includes(z)) e.sizes.push(z); Object.assign(e, { h, girth: c }); seen.set(id, e); }
const all = [...seen.values()]; console.log(`WIKIDATA ${rows.length} rows, ${all.length} trees`);
const free = [];
for (let i = 0; i < all.length; i += 50) { const part = all.slice(i, i + 50), p = new URLSearchParams({ action: 'query', format: 'json', titles: part.map((x) => 'File:' + x.file).join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1280' });
  const j = await (await get('https://commons.wikimedia.org/w/api.php?' + p))?.json().catch(() => null), norm = Object.fromEntries((j?.query?.normalized ?? []).map((n) => [n.to, n.from])), info = {};
  for (const g of Object.values(j?.query?.pages ?? {})) { info[g.title] = g.imageinfo?.[0]; if (norm[g.title]) info[norm[g.title]] = g.imageinfo?.[0]; }
  for (const x of part) { const d = info['File:' + x.file] || info['File:' + x.file.replace(/_/g, ' ')], lic = d?.extmetadata?.LicenseShortName?.value || ''; if (!d || !/^(cc0|public domain|pd)/i.test(lic) || !/\.jpe?g$/i.test(x.file) || Math.min(d.width, d.height) < 900) continue;
    free.push({ ...x, license: lic, size: `${d.width}x${d.height}`, thumb: d.thumburl, page: d.descriptionurl, by: (d.extmetadata?.Artist?.value || '').replace(/<[^>]*>/g, '').trim().slice(0, 60) }); }
  await sleep(250); }
console.log('FREE ' + free.length); const keep = [];
for (const x of free) { if (keep.length >= 90) break; const pic = await get(x.thumb); if (!pic) continue; const f = path.join(out, `${String(keep.length).padStart(3, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(await pic.arrayBuffer())); keep.push({ n: keep.length, ...x }); await sleep(120); }
console.log('FOUND ' + Buffer.from(JSON.stringify(keep)).toString('base64'));
for (let s = 0; s * 30 < keep.length; s++) { const f = path.join(out, `sheet${s}.jpg`); execFileSync('montage', [...keep.slice(s * 30, s * 30 + 30).flatMap((x) => ['-label', `${x.n} ${x.sci.slice(0, 24)} ${x.h.toFixed(0)}m g${x.girth.toFixed(1)}`, path.join(out, `${String(x.n).padStart(3, '0')}.jpg`)]), '-tile', '6x', '-geometry', '230x250+4+4', '-pointsize', '12', '-quality', '62', f]); console.log(`IMG sheet${s}.jpg ${fs.readFileSync(f).toString('base64')}`); }
