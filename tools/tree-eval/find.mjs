// Finds openly licensed photos of trees whose species, and where possible size, somebody has recorded.
// Prints candidates and a contact sheet to choose from; the chosen ones are listed in photos.json. Costs nothing.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const UA = { 'User-Agent': 'ArboriumTreeTest/1.0 (https://github.com/sbonholo/ArboriumApp)' }, out = 'found'; fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u, o = {}) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { ...o, headers: { ...UA, ...o.headers } }).catch(() => null); if (r?.ok) return r; console.log('retry', r?.status, String(u).slice(0, 90)); await sleep(3000 * (i + 1)); } return null; };

// 1. Individual trees in Wikidata with a photo, a species, a height and a girth.
const q = `SELECT ?t ?tLabel ?taxon ?img ?h ?hu ?c ?cu WHERE { ?t wdt:P10241 ?tx; wdt:P18 ?img. ?tx wdt:P225 ?taxon. ?t p:P2048/psv:P2048 ?hv. ?hv wikibase:quantityAmount ?h; wikibase:quantityUnit ?hu. ?t p:P2547/psv:P2547 ?cv. ?cv wikibase:quantityAmount ?c; wikibase:quantityUnit ?cu. SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr,de,nl,pt,es". } } LIMIT 3000`;
const r = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)); const rows = r ? (await r.json()).results.bindings : [];
const unit = { Q11573: 1, Q174728: 0.01, Q3710: 0.3048 }, u = (x) => unit[x.value.split('/').pop()] || 0, seen = new Set(), sized = [];
for (const b of rows) { const h = +b.h.value * u(b.hu), c = +b.c.value * u(b.cu); if (!h || !c || h > 90 || seen.has(b.t.value)) continue; seen.add(b.t.value); sized.push({ sci: b.taxon.value, file: decodeURIComponent(b.img.value.split('/').pop()), h: +h.toFixed(1), dbh: Math.round(c * 100 / Math.PI), name: b.tLabel.value, item: b.t.value.split('/').pop() }); }
const bySpecies = {}; for (const s of sized) (bySpecies[s.sci] ||= []).push(s);
console.log(`WIKIDATA ${rows.length} rows, ${sized.length} trees with photo, species, height and girth; ${Object.keys(bySpecies).length} species`);
console.log('SPECIES ' + Object.entries(bySpecies).sort((a, b) => b[1].length - a[1].length).map(([k, v]) => `${k}:${v.length}`).join(', '));
console.log('GIRTH ' + [20, 40, 60, 80, 100, 150, 200].map((m) => `<${m}cm:${sized.filter((s) => s.dbh < m).length}`).join(' '));
// Big trees: one per species, believable proportions, picked by a fixed shuffle. (A first run took the smallest trunks.)
const mix = (t) => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const list = Object.values(bySpecies).flatMap((v) => v.filter((s) => s.dbh >= 85 && s.dbh <= 200 && s.h / (s.dbh / 100) < 45 && / /.test(s.sci)).sort((a, b) => mix(a.item) - mix(b.item)).slice(0, 1)).sort((a, b) => mix(a.item) - mix(b.item)).slice(0, 30);

// 2. Everyday trees without a size: whole-tree photos from Commons, by the species named in the file title.
const COMMON = ['Platanus × hispanica', 'Acer platanoides', 'Betula pendula', 'Ginkgo biloba', 'Liquidambar styraciflua', 'Magnolia grandiflora', 'Lagerstroemia indica', 'Quercus virginiana', 'Pinus pinea', 'Cedrus libani', 'Picea abies', 'Taxodium distichum', 'Cupressus sempervirens', 'Washingtonia robusta', 'Phoenix canariensis', 'Cocos nucifera', 'Syagrus romanzoffiana', 'Delonix regia', 'Jacaranda mimosifolia', 'Handroanthus impetiginosus', 'Mangifera indica', 'Ficus benjamina', 'Terminalia catappa', 'Eucalyptus globulus', 'Olea europaea', 'Salix babylonica', 'Aesculus hippocastanum', 'Robinia pseudoacacia', 'Araucaria angustifolia', 'Cassia fistula', 'Prunus serrulata', 'Tilia cordata'];
if (process.env.EVERYDAY) for (const sci of COMMON) {
  const p = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `intitle:"${sci.replace('× ', '')}" filetype:bitmap`, gsrnamespace: '6', gsrlimit: '40', prop: 'imageinfo', iiprop: 'size|extmetadata' });
  const j = await (await get('https://commons.wikimedia.org/w/api.php?' + p))?.json().catch(() => null); let n = 0;
  for (const g of Object.values(j?.query?.pages ?? {}).sort((a, b) => a.index - b.index)) { const i = g.imageinfo?.[0]; if (!i || n >= 3 || !/\.jpe?g$/i.test(g.title) || Math.min(i.width, i.height) < 700 || /leaf|leaves|bark|flower|fruit|seed|cone|bud|herbar|illustr|plate|specimen|blatt|blüte|frucht|rinde|flor|folha|fruto|feuille|wood|trunk|bonsai|seedling|MHNT|bloem|hoja|stamm/i.test(g.title)) continue; n++; list.push({ sci, file: g.title.replace(/^File:/, '') }); }
  await sleep(300);
}

// 3. Licence check, download at the app's size, contact sheets.
const ok = [];
for (let i = 0; i < list.length; i += 40) {
  const part = list.slice(i, i + 40), p = new URLSearchParams({ action: 'query', format: 'json', titles: part.map((x) => 'File:' + x.file).join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1024' });
  const j = await (await get('https://commons.wikimedia.org/w/api.php?' + p))?.json().catch(() => null); const norm = Object.fromEntries((j?.query?.normalized ?? []).map((n) => [n.to, n.from])), info = {};
  for (const g of Object.values(j?.query?.pages ?? {})) { info[g.title] = g.imageinfo?.[0]; if (norm[g.title]) info[norm[g.title]] = g.imageinfo?.[0]; }
  for (const x of part) { const d = info['File:' + x.file] || info['File:' + x.file.replace(/_/g, ' ')], lic = d?.extmetadata?.LicenseShortName?.value || ''; if (!d || !/^(cc|public domain|pd)/i.test(lic) || /-nc|-nd/i.test(lic) || !/\.jpe?g$/i.test(x.file)) continue;
    const pic = await get(d.thumburl || d.url); if (!pic) continue; const n = ok.length, f = path.join(out, `${String(n).padStart(3, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(await pic.arrayBuffer()));
    ok.push({ n, ...x, license: lic, by: (d.extmetadata?.Artist?.value || '').replace(/<[^>]*>/g, '').trim().slice(0, 60) }); await sleep(150); }
}
console.log('FOUND ' + Buffer.from(JSON.stringify(ok)).toString('base64'));
for (let s = 0; s * 30 < ok.length; s++) { const part = ok.slice(s * 30, s * 30 + 30), f = path.join(out, `sheet${s}.jpg`);
  execFileSync('montage', [...part.flatMap((x) => ['-label', `${x.n} ${x.sci.slice(0, 24)}${x.dbh ? ` ${x.dbh}cm ${x.h}m` : ''}`, path.join(out, `${String(x.n).padStart(3, '0')}.jpg`)]), '-tile', '6x', '-geometry', '230x250+4+4', '-pointsize', '12', '-quality', '62', f]); console.log(`IMG sheet${s}.jpg ${fs.readFileSync(f).toString('base64')}`); }
