// Núcleo de la API de estado compartido (independiente de dónde se hospede).
// Contrato:
//   GET  /api/state                -> { versions: { [key]: number } }      (ligero, para sondeo)
//   GET  /api/state?key=K          -> { key, value, version, updatedAt }   (404 si no existe)
//   PUT  /api/state?key=K          -> body { value, clientId } => { key, version, updatedAt }
//   DELETE /api/state?key=K        -> { key, deleted: true }
// Estrategia de conflictos: "última escritura gana" (last-write-wins); la versión sólo
// sirve para que los demás clientes detecten que hay algo nuevo que descargar.
//
// Un "store" es cualquier objeto con:
//   async versions()            -> { [key]: number }
//   async get(key)              -> { value, version, updatedAt } | null
//   async set(key, value)       -> { version, updatedAt }
//   async del(key)              -> void

export const KEY_PATTERN = /^[A-Za-z0-9_.:-]{1,120}$/;
export const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB (límite de funciones de Vercel ≈ 4.5 MB)

const json = (status, body) => ({ status, body });

export async function handleState({ method, query = {}, body }, store) {
  try {
    const key = query.key;

    if (method === 'GET' && !key) {
      return json(200, { versions: await store.versions(), serverTime: new Date().toISOString() });
    }

    if (!key || !KEY_PATTERN.test(key)) {
      return json(400, { error: 'Parámetro "key" inválido.' });
    }

    if (method === 'GET') {
      const item = await store.get(key);
      if (!item) return json(404, { error: 'No existe.' });
      return json(200, { key, ...item });
    }

    if (method === 'PUT' || method === 'POST') {
      if (!body || typeof body !== 'object' || !('value' in body)) {
        return json(400, { error: 'Se esperaba { value }.' });
      }
      const size = Buffer.byteLength(JSON.stringify(body.value) ?? 'null');
      if (size > MAX_BODY_BYTES) {
        return json(413, { error: `Valor demasiado grande (${size} bytes).` });
      }
      const saved = await store.set(key, body.value);
      return json(200, { key, ...saved });
    }

    if (method === 'DELETE') {
      await store.del(key);
      return json(200, { key, deleted: true });
    }

    return json(405, { error: 'Método no permitido.' });
  } catch (err) {
    return json(500, { error: String(err?.message || err) });
  }
}
