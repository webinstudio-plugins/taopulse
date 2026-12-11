import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeChainTelemetry } from './src/rpc-client.mjs';
import { simulateAdversarialScenario, SUBNET_PROFILES } from './src/yuma-engine.mjs';
import { evaluateCiGate } from './src/ci-gate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.join(__dirname, 'docs');
const PORT = Number(process.env.PORT || 4318);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

      if (url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, service: 'taopulse', version: '1.0.0' });
      }

      if (url.pathname === '/api/live-chain') {
        const network = url.searchParams.get('network') === 'testnet' ? 'testnet' : 'finney';
        const data = await probeChainTelemetry({ network });
        return sendJson(res, 200, data);
      }

      if (url.pathname === '/api/audit') {
        const netuid = Number(url.searchParams.get('netuid') || 1);
        const profile = SUBNET_PROFILES[netuid] ? netuid : 1;
        return sendJson(res, 200, evaluateCiGate(profile));
      }

      if (url.pathname === '/api/simulate') {
        const attack = url.searchParams.get('attack') || 'weight-copy';
        const liquidAlpha = url.searchParams.get('liquidAlpha') !== 'false';
        const kappa = Number(url.searchParams.get('kappa') || 0.5);
        const copierStakePct = Number(url.searchParams.get('copierStakePct') || 0.25);
        return sendJson(
          res,
          200,
          simulateAdversarialScenario({ attack, liquidAlpha, kappa, copierStakePct })
        );
      }

      // Serve static files from docs/
      const reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.join(DOCS_DIR, safePath);
      if (!fullPath.startsWith(DOCS_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      const content = await fs.readFile(fullPath);
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'content-type': MIME_TYPES[ext] || 'application/octet-stream' });
      return res.end(content);
    } catch (err) {
      if (err?.code === 'ENOENT') {
        res.writeHead(404);
        return res.end('Not found');
      }
      return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`TaoPulse dashboard running at http://localhost:${PORT}`);
  });
}
