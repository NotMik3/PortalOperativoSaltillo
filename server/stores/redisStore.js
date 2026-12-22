// Store sobre Upstash Redis (REST) para Vercel. No requiere dependencias externas: usa fetch.
// Variables de entorno soportadas:
//   KV_REST_API_URL + KV_REST_API_TOKEN  |  UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
const HASH = 'portal:state';

export function createRedisStore(env = process.env) {
  const rawUrl = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;

  if (!rawUrl || !token) {
    throw new Error(
      'Faltan variables de entorno de Redis (KV_REST_API_URL / KV_REST_API_TOKEN o UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).'
    );
  }

  const url = rawUrl.replace(/\/+$/, '');

  async function cmd(args) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    });

    const out = await res.json().catch(() => ({}));
    if (!res.ok || out?.error) {
      throw new Error(out?.error || `Redis HTTP ${res.status}`);
    }
    return out.result;
  }

  return {
    async versions() {
      const flat = (await cmd(['HGETALL', `${HASH}:v`])) || [];
      const out = {};
      for (let i = 0; i < flat.length; i += 2) {
        const key = flat[i];
        const ver = Number(flat[i + 1]);
        if (key !== undefined && !Number.isNaN(ver)) {
          out[key] = ver;
        }
      }
      return out;
    },

    async get(key) {
      if (!key) return null;
      const raw = await cmd(['HGET', HASH, key]);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },

    async set(key, value) {
      if (!key) throw new Error('La clave (key) es obligatoria para guardar estado.');
      const version = Number(await cmd(['HINCRBY', `${HASH}:v`, key, 1]));
      const updatedAt = new Date().toISOString();
      const payload = JSON.stringify({ value, version, updatedAt });

      try {
        await cmd(['HSET', HASH, key, payload]);
      } catch (e) {
        // Revertir incremento de versión si falla el guardado del valor
        await cmd(['HINCRBY', `${HASH}:v`, key, -1]).catch(() => {});
        throw e;
      }

      return { version, updatedAt };
    },

    async del(key) {
      if (!key) return;
      await cmd(['HDEL', HASH, key]);
      await cmd(['HDEL', `${HASH}:v`, key]);
    },
  };
}
