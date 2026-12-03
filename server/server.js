// Servidor para uso interno (servidor privado de la empresa). Sin dependencias externas.
//   npm run build && npm run serve
// Sirve la app (carpeta dist/) y la API /api/state con persistencia en un archivo JSON.
//   PORT=8080  DATA_FILE=./data/state.json  node server/server.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleState, MAX_BODY_BYTES } from './core.js';
import { createFileStore } from './stores/fileStore.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;
const defaultDataFile = () => path.resolve(process.env.DATA_FILE || path.join(root, 'data', 'state.json'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json', '.webmanifest': 'application/manifest+json',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES + 1024) { reject(Object.assign(new Error('Cuerpo demasiado grande'), { code: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createServer({ store = createFileStore(defaultDataFile()), distDir } = {}) {
  const DIST = path.resolve(distDir || process.env.DIST_DIR || path.join(root, 'dist'));
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/api/state') {
        let body;
        if (req.method === 'PUT' || req.method === 'POST') {
          try { body = JSON.parse((await readBody(req)) || 'null'); }
          catch (e) {
            const code = e.code === 413 ? 413 : 400;
            res.writeHead(code, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ error: code === 413 ? 'Demasiado grande' : 'JSON inválido' }));
          }
        }
        const out = await handleState({ method: req.method, query: Object.fromEntries(url.searchParams), body }, store);
        res.writeHead(out.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify(out.body));
      }

      // Archivos estáticos con fallback a index.html
      let rel = decodeURIComponent(url.pathname);
      let file = path.join(DIST, rel);
      if (!file.startsWith(DIST)) { res.writeHead(403); return res.end('Forbidden'); }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Ejecuta "npm run build" primero.'); }
      const ext = path.extname(file).toLowerCase();
      const immutable = rel.startsWith('/assets/');
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      });
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(e.message || e) }));
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, '0.0.0.0', () => console.log(`Portal operaciones en http://0.0.0.0:${PORT}  (datos: ${process.env.DATA_FILE || 'data/state.json'})`));
}
