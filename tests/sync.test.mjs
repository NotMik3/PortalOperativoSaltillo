// Prueba de integración: servidor real (fileStore) + dos "dispositivos" con su propio localStorage.
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createServer as createApp } from '../server/server.js';
import { createFileStore } from '../server/stores/fileStore.js';
import { createSyncStore, encodeValue, decodeValue } from '../src/data/syncStore.js';

const dataFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'portal-')), 'state.json');
const createServer = () => createApp({ store: createFileStore(dataFile) }); // cada arranque relee el archivo
const server = createServer();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/api/state`;

const fakeStorage = (init = {}) => { const m = new Map(Object.entries(init)); return {
  getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(20); } return false; };
const mk = (storage) => createSyncStore({ baseUrl: base, storage, intervalMs: 60, retryIntervalMs: 60, debounceMs: 30 });
let n = 0; const ok = (m) => console.log(`  ✔ ${++n}. ${m}`);

// 1) Compresión ida y vuelta con un valor grande
const big = { rows: Array.from({ length: 20000 }, (_, i) => ({ id: i, texto: 'LINEA ELIMINADA ' + i })) };
const enc = await encodeValue(big, 1000);
assert.ok(enc.__gz === 1 && JSON.stringify(enc).length < JSON.stringify(big).length / 3);
assert.deepEqual(await decodeValue(enc), big);
ok(`gzip: ${(JSON.stringify(big).length/1024)|0} KB -> ${(JSON.stringify(enc).length/1024)|0} KB, ida y vuelta correcta`);

// 2) Dispositivo A tiene datos locales previos (de antes de la nube) y siembra al servidor
const stA = fakeStorage({ staff: JSON.stringify([{ n: 'Ana' }]), darkMode: 'true' });
const A = mk(stA);
A.declareKey('staff', { shared: true }); A.declareKey('darkMode', { shared: false, codec: 'bool' });
assert.deepEqual(A.getRaw('staff'), [{ n: 'Ana' }]); assert.equal(A.getRaw('darkMode'), true);
A.start();
const stB = fakeStorage(); const B = mk(stB);
B.declareKey('staff', { shared: true }); B.declareKey('darkMode', { shared: false, codec: 'bool' });
B.start();
assert.ok(await waitFor(() => JSON.stringify(B.getRaw('staff')) === '[{"n":"Ana"}]'));
ok('los datos locales previos de A se siembran en la nube y B los recibe');
assert.equal(B.getRaw('darkMode'), undefined); ok('claves locales (modo oscuro) NO se comparten');

// 3) B edita -> A lo ve (tiempo real) y no hay eco infinito
B.setRaw('staff', [{ n: 'Ana' }, { n: 'Beto' }]);
assert.ok(await waitFor(() => A.getRaw('staff')?.length === 2));
ok('un cambio en B aparece en A');
const vAntes = (await (await fetch(base)).json()).versions.staff;
await sleep(400);
const vDespues = (await (await fetch(base)).json()).versions.staff;
assert.equal(vAntes, vDespues); ok(`sin eco: la versión se mantiene estable (v${vAntes}) tras 400 ms de sondeo`);
assert.equal(A._internals.dirty.size + B._internals.dirty.size, 0);

// 4) Ráfaga de cambios en una clave: se agrupan y el último gana
A.declareKey('contador', { shared: true });
for (let i = 1; i <= 25; i++) A.setRaw('contador', i);
A.setRaw('contador', 99);
B.declareKey('contador', { shared: true });
assert.ok(await waitFor(() => B.getRaw('contador') === 99));
const vC = (await (await fetch(base)).json()).versions.contador;
assert.ok(vC <= 2, `ráfaga agrupada (v${vC})`); ok(`25+ cambios seguidos se agrupan (sólo ${vC} escrituras al servidor) y llega el último`);

// 5) Valor grande (comprimido) viaja entre dispositivos
A.declareKey('historial', { shared: true }); B.declareKey('historial', { shared: true });
A.setRaw('historial', big);
assert.ok(await waitFor(() => B.getRaw('historial')?.rows?.length === 20000, 5000));
ok('un histórico de 20,000 filas viaja comprimido de A a B intacto');

// 6) Sin conexión: A edita con el servidor caído, luego se recupera y se sincroniza
const port = server.address().port;
await new Promise((r) => server.close(r));
A.setRaw('staff', [{ n: 'Ana' }, { n: 'Beto' }, { n: 'Carla' }]);
await sleep(250);
assert.equal(A.getStatus().connected, false); assert.ok(A.getStatus().pending >= 1);
assert.equal(JSON.parse(stA._m.get('staff')).length, 3);
ok('servidor caído: A sigue funcionando, guarda local y marca pendiente');
const server2 = createServer(); await new Promise((r) => server2.listen(port, '127.0.0.1', r));
assert.ok(await waitFor(() => B.getRaw('staff')?.length === 3, 5000));
assert.equal(A.getStatus().pending, 0); assert.equal(A.getStatus().connected, true);
ok('al volver el servidor, el cambio pendiente de A llega a B (datos persistidos en archivo)');

// 7) Reinicio completo del servidor: los datos sobreviven (archivo)
await new Promise((r) => server2.close(r));
A.stop(); B.stop();
const server3 = createServer(); await new Promise((r) => server3.listen(port, '127.0.0.1', r));
const C = mk(fakeStorage()); C.declareKey('staff', { shared: true }); C.start();
assert.ok(await waitFor(() => C.getRaw('staff')?.length === 3));
ok('un dispositivo nuevo (C) recibe todo tras reiniciar el servidor');
C.stop(); server3.close();

// 8) Respuestas no-JSON (p. ej. vite dev sin API) => modo local, sin romper
const html = (await import('node:http')).createServer((q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end('<html/>'); });
await new Promise((r) => html.listen(0, '127.0.0.1', r));
const D = createSyncStore({ baseUrl: `http://127.0.0.1:${html.address().port}/api/state`, storage: fakeStorage(), intervalMs: 50, retryIntervalMs: 50 });
D.declareKey('x', { shared: true }); D.start(); D.setRaw('x', 1);
await sleep(200); assert.equal(D.getRaw('x'), 1); assert.equal(D.getStatus().connected, false); D.stop(); html.close();
ok('sin API (HTML en vez de JSON): la app sigue en modo local');

console.log(`\n${n} comprobaciones OK`);
process.exit(0);
