// Node.js HTTP wrapper around the TanStack Start fetch handler.
// Copied to resources/frontend/ by electron-builder; imported by Electron main.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dir = fileURLToPath(new URL('.', import.meta.url));
const PORT = parseInt(process.env.PORT || '3456', 10);
const HOST = process.env.HOST || '127.0.0.1';
const clientDir = join(__dir, 'client');

// Import the SSR fetch handler (dist/server/server.js exports { default: { fetch } })
// pathToFileURL converts the Windows path to a file:// URL so the ESM loader accepts it.
const ssrModule = await import(pathToFileURL(join(__dir, 'server', 'server.js')).href);
const ssrHandler = ssrModule.default;

const MIME = {
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

async function tryStatic(urlPath, res) {
  const filePath = join(clientDir, urlPath);
  if (!existsSync(filePath)) return false;
  try {
    const data = await readFile(filePath);
    const mime = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
    return true;
  } catch {
    return false;
  }
}

const httpServer = createServer(async (req, res) => {
  try {
    const urlPath = new URL(req.url, `http://${HOST}`).pathname;

    // Serve static client assets directly (avoids unnecessary SSR round-trip)
    if (await tryStatic(urlPath, res)) return;

    // Collect body for non-GET requests
    const chunks = [];
    await new Promise((resolve, reject) => {
      req.on('data', c => chunks.push(c));
      req.on('end', resolve);
      req.on('error', reject);
    });
    const body = ['GET', 'HEAD'].includes(req.method?.toUpperCase())
      ? undefined
      : Buffer.concat(chunks);

    // Bridge Node.js request → Web Fetch API → Node.js response
    const fetchReq = new Request(`http://${HOST}:${PORT}${req.url}`, {
      method: req.method,
      headers: req.headers,
      body,
    });

    const fetchRes = await ssrHandler.fetch(fetchReq, {}, {});

    const headers = {};
    fetchRes.headers.forEach((v, k) => { headers[k] = v; });
    res.writeHead(fetchRes.status, headers);

    if (fetchRes.body) {
      const reader = fetchRes.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
    res.end();
  } catch (err) {
    console.error('[frontend]', err);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

httpServer.listen(PORT, HOST, () => {
  process.stdout.write(`VoiceBox frontend: http://${HOST}:${PORT}\n`);
});
