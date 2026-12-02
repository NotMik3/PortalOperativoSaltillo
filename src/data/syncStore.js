// Store de estado con caché local (localStorage) y sincronización opcional con la API compartida.
//  - Sin servidor disponible: funciona 100% local, igual que antes.
//  - Con servidor: cada cambio local se envía (con pequeña espera para agrupar) y se consulta
//    cada pocos segundos si otro dispositivo cambió algo ("última escritura gana").
// Las claves de localStorage son las mismas que usaba la app, así que los datos ya guardados se conservan.

const DEFAULTS = {
  baseUrl: '/api/state',
  intervalMs: 5000,
  hiddenIntervalMs: 20000,
  retryIntervalMs: 15000,
  debounceMs: 600,
  gzipThresholdChars: 100_000,
};

// ---------- codificación (gzip opcional para valores grandes) ----------
function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function pipeThrough(bytes, stream) {
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(out);
}
export async function encodeValue(value, threshold = DEFAULTS.gzipThresholdChars) {
  const json = JSON.stringify(value === undefined ? null : value);
  if (json.length > threshold && typeof CompressionStream !== 'undefined') {
    try {
      const gz = await pipeThrough(new TextEncoder().encode(json), new CompressionStream('gzip'));
      return { __gz: 1, d: bytesToBase64(gz) };
    } catch { /* si falla, se envía sin comprimir */ }
  }
  return value === undefined ? null : value;
}
export async function decodeValue(value) {
  if (value && typeof value === 'object' && value.__gz === 1 && typeof value.d === 'string') {
    const bytes = await pipeThrough(base64ToBytes(value.d), new DecompressionStream('gzip'));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return value;
}

// ---------- codecs del caché local (compatibles con lo que ya guardaba la app) ----------
const CODECS = {
  json: { parse: (s) => JSON.parse(s), stringify: (v) => JSON.stringify(v) },
  string: { parse: (s) => s, stringify: (v) => String(v) },
  bool: { parse: (s) => s === 'true', stringify: (v) => String(Boolean(v)) },
};

export function createSyncStore(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const storage = options.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  const fetchImpl = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  const clientId = options.clientId || `c_${Math.random().toString(36).slice(2, 10)}`;

  const raw = new Map();            // key -> valor (JSON ya parseado, sin normalizar)
  const meta = new Map();           // key -> { shared, codec }
  const listeners = new Map();      // key -> Set<fn>
  const statusListeners = new Set();
  const remoteVersion = new Map();  // key -> última versión conocida del servidor
  const reconciled = new Set();
  const dirty = new Set();          // claves con cambios locales sin enviar
  const timers = new Map();         // key -> debounce timer
  let started = false;
  let stopped = false;
  let tickTimer = null;
  let status = { connected: false, everConnected: false, pending: 0, lastSyncAt: null, error: null };

  const setStatus = (patch) => {
    const next = { ...status, ...patch, pending: dirty.size };
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    statusListeners.forEach((fn) => fn());
  };

  // ----- caché local -----
  function readLocal(key, codec) {
    try {
      if (!storage) return undefined;
      const s = storage.getItem(key);
      if (s === null || s === undefined) return undefined;
      return CODECS[codec].parse(s);
    } catch { return undefined; }
  }
  function writeLocal(key, codec, value) {
    try {
      if (!storage) return;
      if (value === null || value === undefined) storage.removeItem(key);
      else storage.setItem(key, CODECS[codec].stringify(value));
    } catch { /* cuota llena o modo privado: se ignora, sigue en memoria */ }
  }

  const notify = (key) => listeners.get(key)?.forEach((fn) => fn());

  // ----- API pública de datos -----
  function declareKey(key, { shared = true, codec = 'json' } = {}) {
    if (meta.has(key)) return;
    meta.set(key, { shared, codec });
    raw.set(key, readLocal(key, codec));
    if (shared && started && status.connected) queueMicrotask(() => reconcile(key).catch(() => {}));
  }
  const getRaw = (key) => raw.get(key);

  function setRaw(key, next) {
    const m = meta.get(key) || { shared: false, codec: 'json' };
    raw.set(key, next);
    writeLocal(key, m.codec, next);
    notify(key);
    if (m.shared) scheduleFlush(key);
  }

  function subscribe(key, fn) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return () => listeners.get(key)?.delete(fn);
  }
  const subscribeStatus = (fn) => { statusListeners.add(fn); return () => statusListeners.delete(fn); };
  const getStatus = () => status;

  // ----- red -----
  async function api(method, query, body, extra = {}) {
    const qs = query ? `?${new URLSearchParams(query)}` : '';
    const res = await fetchImpl(`${cfg.baseUrl}${qs}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      ...extra,
    });
    const ctype = res.headers?.get?.('content-type') || '';
    if (!ctype.includes('json')) throw new Error('Sin API (respuesta no JSON)');
    const data = await res.json();
    if (!res.ok) { const e = new Error(data?.error || `HTTP ${res.status}`); e.status = res.status; throw e; }
    return data;
  }

  function scheduleFlush(key) {
    dirty.add(key);
    setStatus({});
    clearTimeout(timers.get(key));
    if (!started) return;
    timers.set(key, setTimeout(() => flush(key).catch(() => {}), cfg.debounceMs));
  }

  async function flush(key, { keepalive = false } = {}) {
    if (!dirty.has(key)) return;
    clearTimeout(timers.get(key));
    timers.delete(key);
    const valueAtSend = raw.get(key);
    try {
      const body = { value: keepalive ? (valueAtSend === undefined ? null : valueAtSend) : await encodeValue(valueAtSend, cfg.gzipThresholdChars), clientId };
      const out = await api('PUT', { key }, body, keepalive ? { keepalive: true } : {});
      remoteVersion.set(key, out.version);
      // Si mientras tanto hubo otro cambio local, la clave sigue pendiente.
      if (raw.get(key) === valueAtSend) dirty.delete(key);
      else scheduleFlush(key);
      setStatus({ connected: true, everConnected: true, error: null, lastSyncAt: new Date().toISOString() });
    } catch (err) {
      setStatus({ connected: false, error: String(err.message || err) });
      throw err;
    }
  }

  async function pull(key) {
    const item = await api('GET', { key });
    if (dirty.has(key)) return; // el cambio local pendiente se enviará y prevalece
    const value = await decodeValue(item.value);
    if (dirty.has(key)) return;
    remoteVersion.set(key, item.version);
    raw.set(key, value);
    const m = meta.get(key);
    writeLocal(key, m?.codec || 'json', value);
    notify(key);
  }

  async function reconcile(key, versions) {
    const v = versions ? versions[key] : (await api('GET')).versions[key];
    if (v === undefined) {
      // El servidor aún no tiene esta clave: el primer dispositivo con datos la "siembra".
      if (!reconciled.has(key) && raw.get(key) !== undefined && raw.get(key) !== null) scheduleFlush(key);
    } else if (remoteVersion.get(key) !== v && !dirty.has(key)) {
      await pull(key);
    }
    reconciled.add(key);
  }

  async function tick() {
    if (stopped) return;
    let nextIn = cfg.intervalMs;
    try {
      const { versions } = await api('GET');
      setStatus({ connected: true, everConnected: true, error: null, lastSyncAt: new Date().toISOString() });
      for (const [key, m] of meta) {
        if (!m.shared) continue;
        try { await reconcile(key, versions); } catch (e) { setStatus({ error: String(e.message || e) }); }
      }
      for (const key of [...dirty]) { try { await flush(key); } catch { /* se reintenta en el próximo ciclo */ } }
    } catch (err) {
      setStatus({ connected: false, error: String(err.message || err) });
      nextIn = status.everConnected ? cfg.intervalMs : cfg.retryIntervalMs;
    }
    if (typeof document !== 'undefined' && document.hidden) nextIn = Math.max(nextIn, cfg.hiddenIntervalMs);
    if (!stopped) tickTimer = setTimeout(tick, nextIn);
  }

  function start() {
    if (started || !fetchImpl) return;
    started = true; stopped = false;
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onHide);
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('online', onVisible);
    }
    for (const key of dirty) scheduleFlush(key);
    tick();
  }
  function stop() {
    stopped = true; started = false;
    clearTimeout(tickTimer);
    timers.forEach((t) => clearTimeout(t)); timers.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    }
  }
  function onHide() { for (const key of [...dirty]) flush(key, { keepalive: true }).catch(() => {}); }
  function onVisible() {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!started) return;
    clearTimeout(tickTimer); tick();
  }
  async function flushAll() { for (const key of [...dirty]) await flush(key).catch(() => {}); }

  return { declareKey, getRaw, setRaw, subscribe, subscribeStatus, getStatus, start, stop, flushAll, clientId, _internals: { remoteVersion, dirty } };
}

// Instancia única para la app. En desarrollo sin API simplemente queda en modo local.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
export const store = createSyncStore({
  baseUrl: env.VITE_API_BASE || DEFAULTS.baseUrl,
  intervalMs: Number(env.VITE_SYNC_INTERVAL_MS) || DEFAULTS.intervalMs,
});
if (typeof window !== 'undefined' && env.VITE_SYNC !== 'off') store.start();
