// Store sobre Upstash Redis (REST) para la demo en Vercel. No requiere dependencias: usa fetch.
// Variables de entorno (la integración "Upstash Redis" de Vercel las crea automáticamente):
//   KV_REST_API_URL + KV_REST_API_TOKEN      (o)      UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
const HASH = 'portal:state';

export function createRedisStore(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error('Faltan variables de entorno de Redis (KV_REST_API_URL / KV_REST_API_TOKEN).');
  }

  async function cmd(args) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.error) throw new Error(out.error || `Redis HTTP ${res.status}`);
    return out.result;
  }

  return {
    async versions() {
      // Guardamos las versiones en un hash aparte para que el sondeo sea diminuto.
      const flat = (await cmd(['HGETALL', `${HASH}:v`])) || [];
      const out = {};
      for (let i = 0; i < flat.length; i += 2) out[flat[i]] = Number(flat[i + 1]);
      return out;
    },
    async get(key) {
      const raw = await cmd(['HGET', HASH, key]);
      return raw ? JSON.parse(raw) : null;
    },
    async set(key, value) {
      const version = Number(await cmd(['HINCRBY', `${HASH}:v`, key, 1]));
      const updatedAt = new Date().toISOString();
      await cmd(['HSET', HASH, key, JSON.stringify({ value, version, updatedAt })]);
      return { version, updatedAt };
    },
    async del(key) {
      await cmd(['HDEL', HASH, key]);
      await cmd(['HDEL', `${HASH}:v`, key]);
    },
  };
}
