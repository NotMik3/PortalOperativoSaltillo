// Núcleo de la API de estado compartido (independiente de dónde se hospede).
// Contrato:
//   GET    /api/state          -> { versions: { [key]: number }, serverTime }
//   GET    /api/state?key=K    -> { key, value, version, updatedAt } (404 si no existe)
//   PUT    /api/state?key=K    -> body { value, clientId } => { key, version, updatedAt }
//   POST   /api/state?key=K    -> igual que PUT
//   DELETE /api/state?key=K    -> { key, deleted: true }

export const KEY_PATTERN = /^[A-Za-z0-9_.:-]{1,120}$/;
export const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB (límite de funciones de Vercel ≈ 4.5 MB)

const json = (status, body) => ({ status, body });

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export async function handleState({ method, query = {}, body }, store) {
  try {
    const normalizedMethod = String(method || '').toUpperCase();
    const rawKey = typeof query?.key === 'string' ? query.key.trim() : '';

    if (normalizedMethod === 'GET' && !rawKey) {
      const versions = await store.versions();
      return json(200, {
        versions,
        serverTime: new Date().toISOString(),
      });
    }

    if (!rawKey || !KEY_PATTERN.test(rawKey)) {
      return json(400, { error: 'Parámetro "key" inválido.' });
    }

    if (normalizedMethod === 'GET') {
      const item = await store.get(rawKey);
      if (!item) {
        return json(404, { error: 'No existe.' });
      }
      return json(200, { key: rawKey, ...item });
    }

    if (normalizedMethod === 'PUT' || normalizedMethod === 'POST') {
      if (!isPlainObject(body) || !Object.prototype.hasOwnProperty.call(body, 'value')) {
        return json(400, { error: 'Se esperaba un objeto con { value }.' });
      }

      const serialized = JSON.stringify(body.value);
      if (serialized === undefined) {
        return json(400, { error: 'El campo "value" no es serializable a JSON.' });
      }

      const size = Buffer.byteLength(serialized, 'utf8');
      if (size > MAX_BODY_BYTES) {
        return json(413, {
          error: `Valor demasiado grande (${size} bytes; máximo ${MAX_BODY_BYTES} bytes).`,
        });
      }

      const saved = await store.set(rawKey, body.value);
      return json(200, { key: rawKey, ...saved });
    }

    if (normalizedMethod === 'DELETE') {
      await store.del(rawKey);
      return json(200, { key: rawKey, deleted: true });
    }

    return json(405, { error: 'Método no permitido.' });
  } catch (err) {
    console.error('[handleState error]', err);
    return json(500, { error: String(err?.message || err) });
  }
}
