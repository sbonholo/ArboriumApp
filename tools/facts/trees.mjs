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
console.log('FREE ' + free.length);
// second source and state of each tree: end date in Wikidata, and every size or loss its own Wikipedia pages mention
const fixed = (e, p) => (e.claims?.[p] ?? []).map((c) => c.mainsnak?.datavalue?.value).map((v) => v?.time || v?.id || (v?.amount ? v.amount + ' ' + v.unit.split('/').pop() : v)).join(',');
for (let i = 0; i < free.length; i += 50) { const part = free.slice(i, i + 50), j = await (await get('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', ids: part.map((x) => x.item).join('|'), props: 'claims|sitelinks' }))).json();
  for (const x of part) { const e = j.entities[x.item]; x.end = [fixed(e, 'P576'), fixed(e, 'P582'), fixed(e, 'P570')].filter(Boolean).join(); x.girths = fixed(e, 'P2547'); x.heights = fixed(e, 'P2048'); x.said = [];
    for (const s of Object.values(e.sitelinks ?? {})) { const m = s.site.match(/^(cs|de|en|fr|es|pt|ca|nl|da|pl|it|sk)wiki$/); if (!m) continue; const w = await get(`https://${m[1]}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2', titles: s.title })); const t = ((await w?.json())?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content ?? '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\s+/g, ' ');
      for (const k of t.matchAll(/obvod|výška|výšk|umfang|höhe|girth|circumfer|circonf|perímetr|perimetr|omkreds|omtrek|obwód|wysoko|zanikl|pokácen|padl|uhynul|gefällt|abgestorben|umgestürzt|felled|died|fell |mort |mor[ií] |abattu|tombé|omgewaaid|gekapt/gi)) x.said.push(m[1] + ': ' + t.slice(Math.max(0, k.index - 35), k.index + 75)); await sleep(120); } } }
free.sort((a, b) => a.sci.localeCompare(b.sci) || b.girth - a.girth);
for (const x of free) console.log(`TREE ${x.item} | ${x.sci} | ${x.name} | ${x.place}, ${x.country} | h ${x.heights} | g ${x.girths} | dbh ${(x.girth / Math.PI * 100).toFixed(0)} | end ${x.end || '-'} | ${x.license} ${x.size} ${x.by} | ${x.lat},${x.lng} | ${x.file} | ${x.thumb}\n` + x.said.slice(0, 9).map((l) => '    ' + l).join('\n'));
