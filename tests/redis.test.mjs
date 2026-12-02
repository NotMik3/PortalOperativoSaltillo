// Valida api/state.js + redisStore contra un servidor que imita la API REST de Upstash.
import assert from 'node:assert/strict';
import http from 'node:http';
const hashes = new Map();
const mock = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    if (req.headers.authorization !== 'Bearer tok') { res.writeHead(401); return res.end(JSON.stringify({ error: 'unauthorized' })); }
    const [cmd, h, f, v] = JSON.parse(b); const H = hashes.get(h) || new Map(); hashes.set(h, H);
    let result;
    if (cmd === 'HGETALL') result = [...H].flat();
    else if (cmd === 'HGET') result = H.get(f) ?? null;
    else if (cmd === 'HSET') { H.set(f, v); result = 1; }
    else if (cmd === 'HINCRBY') { const n = Number(H.get(f) || 0) + Number(v); H.set(f, String(n)); result = n; }
    else if (cmd === 'HDEL') { result = H.delete(f) ? 1 : 0; }
    else { res.writeHead(400); return res.end(JSON.stringify({ error: 'ERR unknown ' + cmd })); }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ result }));
  });
});
await new Promise((r) => mock.listen(0, '127.0.0.1', r));
process.env.KV_REST_API_URL = `http://127.0.0.1:${mock.address().port}`; process.env.KV_REST_API_TOKEN = 'tok';
const { default: handler } = await import('../api/state.js');
const call = (method, query = {}, body) => new Promise((resolve) => {
  const res = { _h: {}, setHeader(k, v) { this._h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { resolve({ code: this.code, body: o, headers: this._h }); } };
  handler({ method, query, body }, res);
});
let n = 0; const ok = (m) => console.log(`  ✔ ${++n}. ${m}`);
let r = await call('GET'); assert.equal(r.code, 200); assert.deepEqual(r.body.versions, {}); assert.equal(r.headers['Cache-Control'], 'no-store'); ok('GET vacío -> versiones {} y sin caché');
r = await call('GET', { key: 'k1' }); assert.equal(r.code, 404); ok('clave inexistente -> 404');
r = await call('PUT', { key: 'k1' }, { value: { a: 1 } }); assert.equal(r.code, 200); assert.equal(r.body.version, 1);
r = await call('PUT', { key: 'k1' }, { value: { a: 2 } }); assert.equal(r.body.version, 2); ok('PUT incrementa versión (1 -> 2)');
r = await call('GET', { key: 'k1' }); assert.deepEqual(r.body.value, { a: 2 }); assert.equal(r.body.version, 2); ok('GET devuelve valor y versión');
r = await call('GET'); assert.deepEqual(r.body.versions, { k1: 2 }); ok('sondeo de versiones ligero correcto');
r = await call('PUT', { key: 'mal key!' }, { value: 1 }); assert.equal(r.code, 400); ok('clave inválida -> 400');
r = await call('PUT', { key: 'k2' }, { value: 'x'.repeat(4.2 * 1024 * 1024) }); assert.equal(r.code, 413); ok('valor > 4 MB -> 413');
r = await call('PUT', { key: 'k3' }, { value: null }); assert.equal(r.code, 200); r = await call('GET', { key: 'k3' }); assert.equal(r.body.value, null); ok('se puede guardar null (limpiar datos)');
r = await call('DELETE', { key: 'k1' }); assert.equal(r.code, 200); r = await call('GET'); assert.ok(!('k1' in r.body.versions)); ok('DELETE elimina la clave');
delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN;
console.log(`\n${n} comprobaciones OK`); mock.close(); process.exit(0);
