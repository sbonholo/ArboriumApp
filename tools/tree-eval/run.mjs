// Accuracy and cost of reading species and size from one photo, on openly licensed photos of recorded trees (photos.json).
// PAID: every photo is one Claude call per model. Stops before BUDGET_USD. Without ANTHROPIC_API_KEY it only prints the plan.
//   node run.mjs "claude-haiku-5-5:low claude-sonnet-5-6:low"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { readTree, costUSD, PRICES } from '../../supabase/functions/identify/tree.mjs';
import { matchSpecies, speciesById } from '../../www/js/species.js'; import { co2StoredKg } from '../../www/js/carbon.js';
const photos = JSON.parse(fs.readFileSync(new URL('./photos.json', import.meta.url))), runs = (process.argv[2] || 'claude-haiku-5-5:low claude-sonnet-5-6:low').split(/\s+/).map((x) => x.split(':'));
const BUDGET = Math.min(0.9, Number(process.env.BUDGET_USD) || 0.8), TYPICAL = { input_tokens: 2100, output_tokens: 500 };
const plan = runs.reduce((a, [m]) => a + costUSD(m, TYPICAL) * photos.length, 0);
console.log(`PLAN ${photos.length} photos, ${runs.map((r) => r.join(' ')).join(' and ')}: about US$${plan.toFixed(2)}, stops at US$${BUDGET}`);
if (plan > BUDGET || runs.some(([m]) => !PRICES[m])) { console.log('STOP: over the budget, or a model without a known price.'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), UA = { 'User-Agent': 'ArboriumTreeTest/1.0 (https://github.com/sbonholo/ArboriumApp)' }, dir = 'pics'; fs.mkdirSync(dir, { recursive: true });
for (const [i, x] of photos.entries()) { // the same size and quality the phone sends
  const f = path.join(dir, `${i}.jpg`); for (let t = 0; t < 4 && !x.b64; t++) { const r = await fetch(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(x.file)}?width=1280`, { headers: UA }).catch(() => null);
    if (r?.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); execFileSync('convert', [f, '-auto-orient', '-resize', '1024x1024>', '-strip', '-quality', '80', f]); x.b64 = fs.readFileSync(f).toString('base64'); } else await sleep(2000 * (t + 1)); } await sleep(120); }
const ready = photos.filter((x) => x.b64); console.log(`PHOTOS ${ready.length} of ${photos.length} ready`);
if (!process.env.ANTHROPIC_API_KEY) { console.log('NO KEY: nothing was sent and nothing was spent.'); process.exit(0); }
const { default: Anthropic } = await import('@anthropic-ai/sdk'); const client = new Anthropic({ timeout: 60000, maxRetries: 0 });
let spent = 0, held = 0; const all = [];
for (const [model, effort] of runs) {
  const todo = [...ready], worst = costUSD(model, { input_tokens: 4000, output_tokens: 3000 });
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = todo.shift());) {
    if (spent + held + worst > BUDGET) { console.log(`BUDGET reached, ${model} stops`); todo.length = 0; break; }
    held += worst; const at = Date.now(), row = { model, effort, sci: x.sci, dbh: x.dbh, h: x.h, none: x.none };
    try { const { tree, usage } = await readTree(client, { image: x.b64, model, effort }); Object.assign(row, { got: tree, usage }); } catch (e) { row.err = e.status || e.message; row.usage = e.usage; }
    held -= worst; row.ms = Date.now() - at; row.usd = row.usage ? costUSD(model, row.usage) : 0; spent += row.usd; all.push(row);
    console.log(`ROW ${model} ${effort} | ${x.none ? 'not a tree' : x.sci}${x.dbh ? ` ${x.dbh}cm ${x.h}m` : ''} | ${row.err ? `ERROR ${row.err}` : row.got.isTree ? `${row.got.common} (${row.got.scientific}) ${Math.round(row.got.confidence * 100)}% ${row.got.dbhCm}cm ${row.got.heightM}m` : 'no tree'} | ${row.ms}ms $${row.usd.toFixed(5)}`);
  } }));
}
const sort = (a) => [...a].sort((x, y) => x - y), q = (a, p) => { const s = sort(a); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; }, pct = (a) => `${Math.round(100 * a.filter(Boolean).length / (a.length || 1))}%`, genus = (s) => String(s || '').toLowerCase().replace('× ', '').split(' ')[0], two = (s) => String(s || '').toLowerCase().replace('× ', '').split(' ').slice(0, 2).join(' ');
for (const [model, effort] of runs) {
  const r = all.filter((x) => x.model === model && x.effort === effort), t = r.filter((x) => !x.none && x.got), sized = t.filter((x) => x.dbh && x.got.dbhCm && x.got.heightM), err = (g, w) => Math.abs(g - w) / w;
  const co2 = (d, h, sci) => co2StoredKg(d, h, matchSpecies(sci) || speciesById('unknown-broadleaf'));
  const same = (x) => { const a = matchSpecies(x.sci), b = matchSpecies(x.got.scientific, x.got.common); return a ? a === b : genus(x.sci) === genus(x.got.scientific); };
  console.log(`\nSUMMARY ${model} ${effort}: ${r.length} photos, ${r.filter((x) => x.err).length} errors`);
  console.log(`  species exactly right ${pct(t.map((x) => two(x.sci) === two(x.got.scientific)))}, kind right (oak, pine...) ${pct(t.map((x) => genus(x.sci) === genus(x.got.scientific)))}, right entry in the app ${pct(t.map(same))}`);
  for (const [lo, hi] of [[0, .5], [.5, .6], [.6, .8], [.8, 1.01]]) { const b = t.filter((x) => x.got.confidence >= lo && x.got.confidence < hi); console.log(`  says ${lo} to ${hi}: ${b.length} photos, kind right ${pct(b.map(same))}`); }
  console.log(`  trunk: typical error ${Math.round(100 * q(sized.map((x) => err(x.got.dbhCm, x.dbh)), .5))}%, within a third ${pct(sized.map((x) => err(x.got.dbhCm, x.dbh) <= .34))}, typical guess/real ${q(sized.map((x) => x.got.dbhCm / x.dbh), .5).toFixed(2)} (${sized.length} trees)`);
  console.log(`  height: typical error ${Math.round(100 * q(sized.map((x) => err(x.got.heightM, x.h)), .5))}%, within a third ${pct(sized.map((x) => err(x.got.heightM, x.h) <= .34))}, typical guess/real ${q(sized.map((x) => x.got.heightM / x.h), .5).toFixed(2)}`);
  console.log(`  CO2 held, guess/real: typical ${q(sized.map((x) => co2(x.got.dbhCm, x.got.heightM, x.sci) / co2(x.dbh, x.h, x.sci)), .5).toFixed(2)}; without a guess (30 cm, 8 m) ${q(sized.map((x) => co2(30, 8, x.sci) / co2(x.dbh, x.h, x.sci)), .5).toFixed(2)}`);
  console.log(`  not a tree: ${r.filter((x) => x.none && x.got && !x.got.isTree).length} of ${r.filter((x) => x.none).length} spotted; real trees missed ${t.filter((x) => !x.got.isTree).length}`);
  console.log(`  answer time: typical ${(q(r.map((x) => x.ms), .5) / 1000).toFixed(1)} s, slowest tenth ${(q(r.map((x) => x.ms), .9) / 1000).toFixed(1)} s, over 10 s ${pct(r.map((x) => x.ms > 10000))}`);
  console.log(`  cost: US$${(r.reduce((a, x) => a + x.usd, 0) / (r.length || 1) * 1000).toFixed(2)} per 1,000 photos`);
}
console.log(`\nSPENT US$${spent.toFixed(4)} in total`);
