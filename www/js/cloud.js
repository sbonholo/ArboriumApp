// Shared registry client (Supabase RPCs in the `arborium` schema). The app stays fully
// usable without it: when it's not configured or the network is down, trees live on the device.
const cfg = window.ARBORIUM || {};
export const enabled = Boolean(cfg.registry && cfg.supabaseUrl && cfg.supabaseKey);

export class CloudError extends Error {
  constructor(message, { offline = false, code = null } = {}) {
    super(message);
    this.offline = offline;
    this.code = code;
  }
}

export async function rpc(name, args = {}, { timeout = 15000 } = {}) {
  if (!enabled) throw new CloudError('Registry not configured', { offline: true });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: ctl.signal,
    });
  } catch {
    throw new CloudError('The registry could not be reached', { offline: true });
  } finally {
    clearTimeout(timer);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new CloudError(body?.message || `Registry error ${res.status}`, { code: body?.code || String(res.status) });
  return body;
}

// A random secret that identifies this steward to the registry (the server keeps only its hash).
export function newKey() {
  const b = crypto.getRandomValues(new Uint8Array(36));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
