// Local-only fixture to compare the two Pages builds with identical gzip settings.
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = resolve(process.argv[2] || 'dist');
const port = Number(process.argv[3] || 4210);
const cache = new Map();
const types = {
  '.css': 'text/css', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.html': 'text/html', '.txt': 'text/plain'
};
http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { return res.writeHead(400).end(); }
  let target = join(dir, pathname);
  if (!target.startsWith(dir + '/') && target !== dir) return res.writeHead(400).end();
  let code = 200;
  try {
    if (statSync(target).isDirectory()) {
      if (!pathname.endsWith('/')) return res.writeHead(301, { Location: encodeURI(pathname) + '/' }).end();
      target = join(target, 'index.html');
    }
    if (!statSync(target).isFile()) throw new Error('Not a file');
  } catch {
    code = 404;
    target = join(dir, '404.html');
  }
  const type = types[extname(target)] ?? 'application/octet-stream';
  const gzip = (type.startsWith('text') || type.endsWith('xml')) && req.headers['accept-encoding']?.includes('gzip');
  const key = target + gzip;
  if (!cache.has(key)) {
    const file = readFileSync(target);
    cache.set(key, gzip ? gzipSync(file, { level: 6 }) : file);
  }
  const file = cache.get(key);
  res.writeHead(code, {
    'Content-Type': type + (type.startsWith('text') ? '; charset=utf-8' : ''),
    'Cache-Control': 'public, max-age=600',
    'Content-Length': file.length,
    ...(gzip ? { 'Content-Encoding': 'gzip' } : {})
  });
  res.end(file);
}).listen(port, '127.0.0.1', () => console.log('Pages fixture at http://127.0.0.1:' + port));
