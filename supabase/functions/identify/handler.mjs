// The request side of the "identify" function, kept apart from the platform so it can be tested anywhere.
// Nothing about the photo is stored or logged. Location, name and device identity are never asked for.

export const MAX_BODY = 900_000; // characters; the app sends about 100 to 300 thousand
const PREFIX = 'data:image/jpeg;base64,';

// The app's own addresses inside the iPhone and Android shells, and a local test server.
const ORIGINS = [/^capacitor:\/\/localhost$/, /^https:\/\/localhost$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];

async function readLimited(req, max) {
  if (Number(req.headers.get('content-length') || 0) > max) return null;
  const reader = req.body?.getReader();
  if (!reader) return '';
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  return new Blob(parts).text();
}

// deps: { enabled, take(ip) → 'ok' | 'busy_you' | 'busy_all', read(base64) → { tree, usage }, log(entry) }
export function makeHandler({ enabled, take, read, log = () => {} }) {
  return async (req) => {
    const origin = req.headers.get('origin') || '';
    const allowed = ORIGINS.some((r) => r.test(origin));
    const headers = {
      'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' } : {}),
    };
    const reply = (status, body) => new Response(body ? JSON.stringify(body) : null, { status, headers });

    if (req.method === 'OPTIONS') return reply(allowed ? 204 : 403);
    if (req.method !== 'POST') return reply(405, { error: 'method' });
    if (!allowed) return reply(403, { error: 'origin' });
    if (!enabled) return reply(503, { error: 'off' });

    const body = await readLimited(req, MAX_BODY);
    if (body == null) return reply(413, { error: 'too_big' });
    let image;
    try { image = JSON.parse(body).image; } catch { return reply(400, { error: 'body' }); }
    // a JPEG in base64 always starts with /9j/
    if (typeof image !== 'string' || !image.startsWith(`${PREFIX}/9j/`) || image.length < 2000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.slice(PREFIX.length))) return reply(400, { error: 'image' });

    // Counted before the AI call, and closed when the counter can't be reached: the daily ceiling always holds.
    let turn;
    try { turn = await take(req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'); } catch { return reply(503, { error: 'counter' }); }
    if (turn !== 'ok') return reply(429, { error: turn });

    const started = Date.now();
    try {
      const { tree, usage } = await read(image.slice(PREFIX.length));
      log({ ok: true, ms: Date.now() - started, in: usage?.input_tokens, out: usage?.output_tokens });
      return reply(200, tree);
    } catch (err) {
      log({ ok: false, ms: Date.now() - started, why: err?.status || err?.name || 'error' });
      return reply(502, { error: 'no_reading' });
    }
  };
}
