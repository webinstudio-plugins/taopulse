import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkName, probeChainTelemetry } from './src/rpc-client.mjs';
import { createPacket, evaluateCiGate, evaluateSimulationGate, formatReport, VERSION } from './src/ci-gate.mjs';
import { auditFlags, simFlags, numeric, outputFormat, parsePolicy, parseSimulation } from './src/options.mjs';

const docs = new URL('./docs/', import.meta.url);
const mime = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.woff2': 'font/woff2', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', json: 'application/json', junit: 'application/xml',
  sarif: 'application/sarif+json', markdown: 'text/markdown',
};
const routes = {
  '/api/health': [],
  '/api/live-chain': ['network'],
  '/api/audit': ['netuid', 'format', ...auditFlags],
  '/api/simulate': ['format', ...simFlags],
};

function options(url) {
  const values = Object.create(null);
  for (const [key, value] of url.searchParams) {
    const option = key === 'copierStakePct' ? 'copier-stake' :
      key.replaceAll('_', '-').replace(/[A-Z]/g, c => '-' + c.toLowerCase());
    if (!routes[url.pathname].includes(option) || Object.hasOwn(values, option)) throw new Error('Unknown or repeated parameter');
    values[option] = value;
  }
  return values;
}

export function createServer({ probe = probeChainTelemetry } = {}) {
  const inFlight = new Map();
  return http.createServer(async (req, res) => {
    const send = (status, body, type = 'json') => {
      res.writeHead(status, {
        'content-type': mime[type] + (type === '.woff2' ? '' : '; charset=utf-8'), 'cache-control': 'no-store',
        'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      });
      res.end(req.method === 'HEAD' ? undefined : typeof body === 'object' && !Buffer.isBuffer(body) ? JSON.stringify(body) : body);
    };
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, { error: 'Read-only service' });
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return send(400, { error: 'Invalid URL' });
    }
    const route = url.pathname;
    if (Object.hasOwn(routes, route)) {
      try {
        const args = options(url);
        if (route === '/api/health') return send(200, { ok: true, service: 'taopulse', version: VERSION });
        if (route === '/api/live-chain') {
          const network = networkName(args.network);
          if (!inFlight.has(network)) {
            inFlight.set(network, probe({ network }).finally(() => inFlight.delete(network)));
          }
          return send(200, await inFlight.get(network));
        }
        const format = outputFormat(args, 'json');
        const report = route === '/api/audit'
          ? evaluateCiGate(numeric(args.netuid ?? '1', 'netuid'), parsePolicy(args))
          : evaluateSimulationGate(...parseSimulation(args));
        return send(200, formatReport(await createPacket(report), format), format);
      } catch (error) {
        return send(400, { error: error.message });
      }
    }
    // Serve the Pages tree only. Exclude hidden files, encoded separators and directory reads.
    const file = route === '/' ? 'index.html' : route.slice(1);
    if (!/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:html|css|js|mjs|svg|woff2|txt)$/i.test(file)) {
      return send(404, { error: 'Not found' });
    }
    try {
      return send(200, await readFile(new URL(file, docs)), extname(file));
    } catch (error) {
      return send(error.code === 'ENOENT' ? 404 : 500, { error: 'Resource unavailable' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4318);
  createServer().listen(port, '127.0.0.1', () => console.log(`TaoPulse running at http://127.0.0.1:${port}`));
}
