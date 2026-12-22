// Función serverless de Vercel (demo en la nube). Usa Upstash Redis.
import { handleState } from '../server/core.js';
import { createRedisStore } from '../server/stores/redisStore.js';

let store;
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    store = store || createRedisStore();
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
  const out = await handleState({ method: req.method, query: req.query, body: req.body }, store);
  res.status(out.status).json(out.body);
}
