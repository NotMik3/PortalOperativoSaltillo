// Store en archivo JSON: ideal para el servidor privado de la empresa (sin dependencias).
// Escritura atómica (archivo temporal + rename) y cola para no corromper con peticiones simultáneas.
import fs from 'node:fs';
import path from 'node:path';

export function createFileStore(filePath) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
  } catch {
    data = {};
  }

  let writing = Promise.resolve();
  const persist = () => {
    writing = writing.then(async () => {
      const tmp = `${filePath}.${process.pid}.tmp`;
      await fs.promises.writeFile(tmp, JSON.stringify(data));
      await fs.promises.rename(tmp, filePath);
    }).catch((e) => console.error('[fileStore] error al guardar:', e));
    return writing;
  };

  return {
    async versions() {
      const out = {};
      for (const [k, v] of Object.entries(data)) out[k] = v.version;
      return out;
    },
    async get(key) {
      const item = data[key];
      return item ? { value: item.value, version: item.version, updatedAt: item.updatedAt } : null;
    },
    async set(key, value) {
      const version = (data[key]?.version || 0) + 1;
      const updatedAt = new Date().toISOString();
      data[key] = { value, version, updatedAt };
      await persist();
      return { version, updatedAt };
    },
    async del(key) {
      delete data[key];
      await persist();
    },
  };
}
