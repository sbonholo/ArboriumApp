// Supabase Edge Function "identify": the app sends one tree photo, Claude names the tree and estimates its size.
// Settings (Edge Function secrets): ANTHROPIC_API_KEY. Optional: TREE_AI_MODEL, TREE_AI_EFFORT,
// TREE_AI_DAILY (everyone together), TREE_AI_DAILY_IP (one connection), TREE_AI_OFF=1 (switch).
import Anthropic from '@anthropic-ai/sdk';
import { makeHandler } from './handler.mjs';
import { DEFAULT_EFFORT, DEFAULT_MODEL, readTree } from './tree.mjs';

const env = (name: string) => Deno.env.get(name) || '';
const apiKey = env('ANTHROPIC_API_KEY');
// The phone stops waiting after 10 seconds, so a slow answer is not worth a second, paid try.
const client = new Anthropic({ apiKey: apiKey || 'missing', timeout: 12_000, maxRetries: 0 });
const model = env('TREE_AI_MODEL') || DEFAULT_MODEL;
const effort = env('TREE_AI_EFFORT') || DEFAULT_EFFORT;

const secret = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default || env('SUPABASE_SERVICE_ROLE_KEY');

// An internet address is only ever kept as a one-day fingerprint, for counting.
async function fingerprint(ip: string) {
  const day = new Date().toISOString().slice(0, 10);
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}|${ip}|${secret}`));
  return [...new Uint8Array(d)].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function take(ip: string) {
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/arb_ai_take`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: secret, Authorization: `Bearer ${secret}` },
    body: JSON.stringify({ p_who: await fingerprint(ip), p_who_max: Number(env('TREE_AI_DAILY_IP')) || 100, p_all_max: Number(env('TREE_AI_DAILY')) || 1000 }),
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw new Error(`counter ${r.status}`);
  return await r.json();
}

Deno.serve(makeHandler({
  enabled: Boolean(apiKey && secret) && env('TREE_AI_OFF') !== '1',
  take,
  read: (image: string) => readTree(client, { image, model, effort }),
  log: (entry: unknown) => console.log(JSON.stringify(entry)),
}));
