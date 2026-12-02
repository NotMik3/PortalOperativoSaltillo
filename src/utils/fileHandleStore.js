const DB_NAME = 'portal_operaciones_file_handles_v1';
const STORE_NAME = 'handles';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFileHandle(slotKey, handle) {
  if (!slotKey || !handle) return;
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(handle, slotKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignorar si no se puede guardar handle
  }
}

export async function getFileHandle(slotKey) {
  if (!slotKey) return null;
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slotKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function supportsFileSystemAccess() {
  return typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function';
}

export async function pickExcelWithHandle(slotKey) {
  if (!supportsFileSystemAccess()) return null;
  const [handle] = await window.showOpenFilePicker({
    multiple: false,
    types: [
      {
        description: 'Archivos Excel',
        accept: {
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx', '.xlsm'],
          'application/vnd.ms-excel': ['.xls'],
          'text/csv': ['.csv'],
        },
      },
    ],
  });
  if (!handle) return null;
  await saveFileHandle(slotKey, handle);
  const file = await handle.getFile();
  return { file, handle };
}

export async function readFileFromSavedHandle(slotKey) {
  const handle = await getFileHandle(slotKey);
  if (!handle) return null;
  try {
    if (typeof handle.queryPermission === 'function') {
      let perm = await handle.queryPermission({ mode: 'read' });
      if (perm !== 'granted' && typeof handle.requestPermission === 'function') {
        perm = await handle.requestPermission({ mode: 'read' });
      }
      if (perm !== 'granted') return null;
    }
    const file = await handle.getFile();
    return file || null;
  } catch {
    return null;
  }
}

export async function removeFileHandle(slotKey) {
  if (!slotKey) return;
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slotKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignorar
  }
}
