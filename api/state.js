// Función serverless de Vercel. Usa Upstash Redis vía REST.
import { handleState } from '../server/core.js';
import { createRedisStore } from '../server/stores/redisStore.js';

function parseBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
  return body;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  let store;
  try {
    store = createRedisStore();
  } catch (e) {
    return res.status(500).json({
      error: 'Error de configuración de Redis',
      detail: String(e?.message || e),
    });
  }

  try {
    const out = await handleState(
      {
        method: req.method,
        query: req.query || {},
        body: parseBody(req.body),
      },
      store
    );
    return res.status(out?.status || 200).json(out?.body ?? {});
  } catch (e) {
    return res.status(500).json({
      error: 'Error interno al procesar el estado',
      detail: String(e?.message || e),
    });
  }
}
