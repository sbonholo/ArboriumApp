// Runs without a key, a network or a charge: node --test, with a stand-in for the Claude API.
// Needs @anthropic-ai/sdk and @electric-sql/pglite: MODULES=<folder holding node_modules> node --test identify.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import fs from 'node:fs';
import { createRequire } from 'node:module'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { makeHandler, MAX_BODY } from './handler.mjs';
import { readTree, cleanReading, costUSD, NoReading } from './tree.mjs';
const from = createRequire(path.resolve(process.env.MODULES || '.', 'x.js')), load = (m) => import(pathToFileURL(from.resolve(m)));

const PIC = `/9j/${'A'.repeat(4000)}`, photo = `data:image/jpeg;base64,${PIC}`;
const OAK = { isTree: true, common: 'English oak', scientific: 'Quercus robur', type: 'broadleaf', confidence: 0.82, dbhCm: 64.4, heightM: 17.3 };
const ask = (body, { origin = 'capacitor://localhost', method = 'POST', headers = {} } = {}) => new Request('http://x/identify', { method, headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4', ...headers }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
const make = (o = {}) => { const calls = { take: [], read: [], log: [] }; const h = makeHandler({ enabled: true, take: async (ip) => { calls.take.push(ip); return 'ok'; }, read: async (i) => { calls.read.push(i); return { tree: cleanReading(OAK), usage: { input_tokens: 1, output_tokens: 1 } }; }, log: (e) => calls.log.push(e), ...o }); return { h, calls }; };

test('a good photo comes back as clean fields, and nothing private is logged', async () => {
  const { h, calls } = make(), r = await h(ask({ image: photo }));
  assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), 'capacitor://localhost');
  assert.deepEqual(await r.json(), { isTree: true, common: 'English oak', scientific: 'Quercus robur', type: 'broadleaf', confidence: 0.82, dbhCm: 64, heightM: 17.5 });
  assert.equal(calls.read[0], PIC); assert.deepEqual(calls.take, ['1.2.3.4']); assert.ok(!JSON.stringify(calls.log).match(/1\.2\.3\.4|9j|oak/i));
});
test('bad requests never reach the counter or the AI', async () => {
  const { h, calls } = make();
  for (const [req, want] of [[ask({ image: photo }, { origin: 'https://evil.example' }), 403], [ask({ image: photo }, { origin: '' }), 403], [ask('', { method: 'GET' }), 405], [ask('{'), 400], [ask({}), 400], [ask({ image: 5 }), 400], [ask({ image: 'https://x/y.jpg' }), 400], [ask({ image: photo.replace('jpeg', 'png') }), 400], [ask({ image: `${photo}<script>` }), 400], [ask({ image: `data:image/jpeg;base64,/9j/${'A'.repeat(MAX_BODY)}` }), 413]]) assert.equal((await h(req)).status, want);
  assert.equal(calls.take.length + calls.read.length, 0);
});
test('the limits, the switch and a lost counter all stop the AI call', async () => {
  for (const [o, want] of [[{ take: async () => 'busy_you' }, 429], [{ take: async () => 'busy_all' }, 429], [{ take: async () => { throw new Error('down'); } }, 503], [{ enabled: false }, 503]]) { const { h, calls } = make(o); assert.equal((await h(ask({ image: photo }))).status, want); assert.equal(calls.read.length, 0); }
});
test('an AI failure is a plain 502 without details', async () => { const { h } = make({ read: async () => { throw new Error('sk-ant-secret'); } }); const r = await h(ask({ image: photo })); assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('sk-ant')); });
test('odd answers are cleaned', () => {
  assert.deepEqual(cleanReading({ ...OAK, isTree: false }), { isTree: false }); assert.deepEqual(cleanReading(null), { isTree: false });
  const t = cleanReading({ ...OAK, common: '<img src=x> Oak', type: 'x', confidence: 9, dbhCm: 99999, heightM: -3, extra: 1 });
  assert.ok(!/[<>]/.test(t.common)); assert.equal(t.type, 'broadleaf'); assert.equal(t.confidence, 1); assert.equal(t.dbhCm, 900); assert.ok(!('heightM' in t) && !('extra' in t));
});

test('the request to Claude, through the real SDK', async () => {
  const Anthropic = (await load('@anthropic-ai/sdk')).default; let seen, reply;
  const srv = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => { seen = { url: q.url, key: q.headers['x-api-key'], body: JSON.parse(b) }; r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(reply)); }); }).listen(0);
  await new Promise((r) => srv.once('listening', r));
  const client = new Anthropic({ apiKey: 'test', baseURL: `http://127.0.0.1:${srv.address().port}`, maxRetries: 0 });
  const msg = (o) => ({ id: 'm', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: JSON.stringify(OAK) }], stop_reason: 'end_turn', usage: { input_tokens: 1500, output_tokens: 200 }, ...o });
  reply = msg(); const { tree, usage } = await readTree(client, { image: PIC });
  assert.equal(tree.common, 'English oak'); assert.equal(seen.url, '/v1/messages'); assert.equal(seen.body.model, 'claude-haiku-5-5'); assert.equal(seen.body.output_config.effort, 'low'); assert.equal(seen.body.output_config.format.type, 'json_schema'); assert.equal(seen.body.messages[0].content[0].source.data, PIC);
  for (const k of ['temperature', 'top_p', 'metadata', 'lat']) assert.ok(!(k in seen.body)); assert.equal(costUSD('claude-haiku-5-5', usage).toFixed(6), '0.000250');
  for (const stop_reason of ['max_tokens', 'refusal']) { reply = msg({ stop_reason }); await assert.rejects(readTree(client, { image: PIC }), NoReading); }
  reply = msg({ content: [{ type: 'text', text: 'sorry' }] }); await assert.rejects(readTree(client, { image: PIC }), NoReading); srv.close();
});

test('the daily counters in a real Postgres', async () => {
  const { PGlite } = await load('@electric-sql/pglite'), db = new PGlite();
  await db.exec('create schema arborium; create role anon; create role authenticated; create role service_role;'); await db.exec(fs.readFileSync(new URL('../../migrations/20270101000001_arborium_ai_limits.sql', import.meta.url), 'utf8'));
  const a = 'a'.repeat(32), b = 'b'.repeat(32), take = async (w, one = 3, all = 5) => (await db.query('select public.arb_ai_take($1,$2,$3) r', [w, one, all])).rows[0].r, got = [];
  await db.exec("insert into arborium.ai_turns values (current_date - 1, 'old', 4), (current_date - 1, 'all', 4)");
  for (const w of [a, a, a, a, b, b, b]) got.push(await take(w)); assert.deepEqual(got, ['ok', 'ok', 'ok', 'busy_you', 'ok', 'ok', 'busy_all']);
  assert.equal((await db.query("select count(*)::int c from arborium.ai_turns where who = 'old'")).rows[0].c, 0); await assert.rejects(take('1.2.3.4'));
  await db.exec('set role anon'); await assert.rejects(take(a)); await db.exec('reset role; set role service_role'); assert.equal(await take('c'.repeat(32), 3, 9), 'ok');
});
