import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from '../server.mjs';
import { createPacket, evaluateCiGate, evaluateSimulationGate, formatReport, VERSION } from '../src/ci-gate.mjs';
import { PLAYBOOKS, VISIBLE_NETUIDS } from '../src/yuma-engine.mjs';
import { VERIFIED_CHAIN_SNAPSHOTS } from '../src/rpc-client.mjs';
import * as browser from '../docs/lib/engine.mjs';

let server, base, probes = 0;
before(async () => {
  server = createServer({ probe: async ({ network }) => {
    probes++;
    await new Promise(r => setTimeout(r, 30));
    return { ...VERIFIED_CHAIN_SNAPSHOTS[network], fallbackReason: 'test fixture' };
  } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(async () => {
  server.close();
  await once(server, 'close');
});
const get = (resource, init) => fetch(base + resource, init);

test('health endpoint, CLI package and browser module agree on v2', async () => {
  const health = await (await get('/api/health')).json();
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
  assert.deepEqual(health, { ok: true, service: 'taopulse', version: '2.0.0' });
  assert.equal(pkg.version, VERSION);
  assert.equal(browser.VERSION, VERSION);
  assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0);
});
test('Pages publishes byte-identical copies of all shared computation modules', async () => {
  for (const name of ['epoch', 'ci-gate', 'metrics', 'topology', 'formats', 'integrity', 'yuma-engine', 'rpc-client']) {
    const lib = await readFile(new URL(`../docs/lib/${name}.mjs`, import.meta.url));
    const src = await readFile(new URL(`../src/${name}.mjs`, import.meta.url));
    assert.deepEqual(lib, src, 'Run npm run sync for ' + name);
  }
});
test('local HTTP serves every dashboard asset byte-for-byte with the expected MIME type', async () => {
  const dir = new URL('../docs/', import.meta.url);
  const files = await readdir(dir, { recursive: true, withFileTypes: true });
  const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
    svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };
  for (const file of files.filter(f => f.isFile() && !f.name.startsWith('.'))) {
    const folder = file.name.endsWith('.mjs') ? 'lib/' : /\.(woff2|txt)$/.test(file.name) ? 'fonts/' : '';
    const asset = folder + file.name;
    const response = await get(asset === 'index.html' ? '/' : '/' + asset);
    assert.equal(response.status, 200, asset);
    assert.equal(response.headers.get('content-type').split(';')[0], types[file.name.split('.').at(-1)]);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(new URL(asset, dir)));
  }
});
test('asset paths stay relative to GitHub Pages project URLs and need no external CDN', async () => {
  const html = await (await get('/')).text();
  const assets = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), m => m[1]).filter(href => !href.startsWith('#'));
  for (const asset of assets) assert.ok(asset.startsWith('./') || asset.startsWith('https://github.com/webinstudio-plugins/taopulse'));
  const style = await (await get('/styles.css')).text();
  assert.ok(!style.includes('https://'));
});
for (const id of VISIBLE_NETUIDS) {
  test(`SN${id} packets identical across server, Node and static browser imports`, async () => {
    const expected = await createPacket(evaluateCiGate(id));
    assert.deepEqual(await browser.createPacket(browser.evaluateCiGate(id)), expected);
    const response = await get('/api/audit?netuid=' + id);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), expected);
  });
}
for (const attack of Object.keys(PLAYBOOKS)) {
  test(`${attack} packets identical across server, Node and static browser imports`, async () => {
    const options = { attack, rho: 9, kappa: 0.6, alphaLow: 0.4, alphaHigh: 0.98, commitRevealEpochs: 3 };
    const expected = await createPacket(evaluateSimulationGate(options));
    const actual = await (await get('/api/simulate?' + new URLSearchParams(options))).json();
    assert.deepEqual(actual, expected);
    assert.deepEqual(await browser.createPacket(browser.evaluateSimulationGate(options)), expected);
  });
}
test('server v1 simulation keys still select the unprotected path', async () => {
  const response = await get('/api/simulate?attack=sybil&copierStakePct=0.35&liquidAlpha=false');
  const sim = await response.json();
  assert.equal(sim.params.attack, 'sybil-split');
  assert.equal(sim.params.cartelStakeShare, 0.35);
  assert.deepEqual(sim.history, sim.baseline.history);
});
test('API supports all four CI report types and exact policy overrides', async () => {
  const expected = await createPacket(evaluateCiGate(1, { max_gini: 0.15 }));
  for (const [format, mime] of [['json', 'application/json'], ['sarif', 'application/sarif+json'],
    ['junit', 'application/xml'], ['markdown', 'text/markdown']]) {
    const r = await get(`/api/audit?max_gini=0.15&format=${format}`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type').split(';')[0], mime);
    assert.equal(await r.text(), formatReport(expected, format));
  }
});
test('simultaneous probes coalesce per network while preserving fallback provenance', async () => {
  const multiple = await Promise.all(['finney', 'finney', 'test'].map(async n => (await get('/api/live-chain?network=' + n)).json()));
  assert.equal(probes, 2);
  assert.deepEqual(multiple[0], multiple[1]);
  assert.notEqual(multiple[1].genesisHash, multiple[2].genesisHash);
  assert.equal(multiple[0].source, 'verified-snapshot');
  assert.equal(multiple[2].network, 'testnet');
});
test('malformed API queries never silently use a default subnet or network', async () => {
  for (const route of ['/api/audit?netuid=0', '/api/audit?netuid=1&netuid=19', '/api/audit?min_vturst=0',
    '/api/simulate?attack=foo', '/api/simulate?epochs=1e99', '/api/live-chain?network=main', '/api/audit?format=html']) {
    const r = await get(route);
    assert.equal(r.status, 400, route);
    assert.ok((await r.json()).error);
  }
});
test('server supports HEAD and restricts reads to public assets', async () => {
  const head = await get('/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal((await get('/api/audit', { method: 'POST' })).status, 405);
  for (const path of ['/package.json', '/server.mjs', '/.git/config', '/lib/', '/%2e%2e%2fpackage.json', '/.local/preview.mjs']) {
    assert.equal((await get(path)).status, 404, path);
  }
});
