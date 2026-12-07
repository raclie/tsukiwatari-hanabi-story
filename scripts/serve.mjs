import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.ico': 'image/x-icon',
};

const args = process.argv.slice(2);
let port = Number(process.env.PORT || 4173);
let distDir = path.join(ROOT_DIR, 'dist');
let basePath = '';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
  else if (args[i] === '--dir' && args[i + 1]) distDir = path.resolve(args[++i]);
  else if (args[i] === '--base' && args[i + 1]) basePath = args[++i].replace(/\/+$/, '');
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error(`[serve] ${distDir} にビルド成果物がありません。先に npm run build を実行してください。`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  let pathname = decodeURIComponent(urlObj.pathname);

  if (basePath) {
    if (pathname === basePath) {
      res.writeHead(302, { Location: `${basePath}/` });
      res.end();
      return;
    }
    if (!pathname.startsWith(basePath + '/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    pathname = pathname.slice(basePath.length);
  }

  if (pathname.endsWith('/')) pathname += 'index.html';

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(distDir, safePath);

  if (!filePath.startsWith(distDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    res.writeHead(302, { Location: `${urlObj.pathname}/` });
    res.end();
    return;
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  const prefix = basePath ? `${basePath}/` : '/';
  console.log(`[serve] 月渡川花火大会 ドラフト起動: http://127.0.0.1:${port}${prefix}`);
  console.log(`[serve] 鑑賞モード直リンク:       http://127.0.0.1:${port}${prefix}watch/`);
});
