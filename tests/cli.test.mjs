import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyPacket } from '../src/ci-gate.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const offline = 'data:text/javascript,' + encodeURIComponent("globalThis.fetch = async () => { throw new Error('offline fixture'); };");
function cli(args, exit = 0) {
  const child = spawnSync(process.execPath, ['--import', offline, 'bin/taopulse.mjs', ...args], {
    encoding: 'utf8', cwd: root, maxBuffer: 4 * 1024 * 1024, timeout: 20000,
    env: { ...process.env, CUDA_VISIBLE_DEVICES: '' },
  });
  if (child.error) throw child.error;
  assert.equal(child.status, exit, `${args.join(' ')}: ${child.stderr} ${child.stdout.slice(0, 120)}`);
  if (exit !== 2) assert.equal(child.stderr, '');
  return child;
}

test('CLI version, help and v1 standalone aliases', () => {
  assert.equal(cli(['--version']).stdout.trim(), '2.0.0');
  assert.match(cli([]).stdout, /probe.*finney/);
  assert.match(cli(['audit', '--help']).stdout, /--format json\|sarif\|junit\|markdown/);
  assert.match(cli(['audit', '--netuid', '64']).stdout, /SN64 Chutes/);
  assert.match(cli(['sim', '--attack', 'baseline']).stdout, /HEALTHY/);
});
test('offline flag makes the saved testnet observation explicit', () => {
  const out = JSON.parse(cli(['probe', '--network', 'test', '--offline', '--format', 'json']).stdout);
  assert.equal(out.source, 'verified-snapshot');
  assert.equal(out.network, 'testnet');
  assert.ok(out.blockHash && !out.fallbackReason);
});
test('network errors exit 2 with a labeled fallback, strict live mode emits no packet', () => {
  const data = JSON.parse(cli(['probe', '--json'], 2).stdout);
  assert.equal(data.source, 'verified-snapshot');
  assert.match(data.fallbackReason, /offline fixture/);
  const strict = cli(['probe', '--require-live', '--json'], 2);
  assert.equal(strict.stdout, '');
  assert.match(strict.stderr, /No live/);
});

for (const [command, params] of [['audit', ['--netuid', '19']], ['sim', ['--attack', 'stake-collusion']]]) {
  for (const format of ['json', 'sarif', 'junit', 'markdown']) {
    test(`${command} --format ${format} honors PASS and FAIL with complete stdout`, async () => {
      for (const [args, exit] of [[[], 0], [params, 1]]) {
        const { stdout } = cli([command, ...args, '--format', format], exit);
        const status = exit ? 'FAIL' : 'PASS';
        if (format === 'json') {
          const report = JSON.parse(stdout);
          assert.equal(report.exitCode, exit);
          assert.equal(report.status, status);
          assert.ok(await verifyPacket(report));
        }
        if (format === 'sarif') {
          const log = JSON.parse(stdout);
          assert.equal(log.version, '2.1.0');
          assert.equal(Boolean(log.runs[0].results.length), Boolean(exit));
        }
        if (format === 'junit') {
          assert.match(stdout, /<\/testsuite>\s*$/);
          assert.ok(stdout.includes(`failures="${exit ? 2 : 0}"`));
        }
        if (format === 'markdown') assert.ok(stdout.startsWith('## TaoPulse') && stdout.includes(status));
      }
    });
  }
}
test('CLI flags reproduce a custom policy and legacy simulation settings', () => {
  const custom = JSON.parse(cli(['audit', '--netuid=19', '--min-vtrust', '0.7', '--max-cosine-cluster', '5', '--json']).stdout);
  assert.equal(custom.status, 'PASS');
  const out = JSON.parse(cli(['sim', '--attack', 'collusion', '--copier-stake', '0.25', '--liquid-alpha', 'off',
    '--rho', '13', '--kappa', '0.45', '--alpha-low', '0.3', '--alpha-high', '0.8', '--commit-reveal-epochs', '3', '--json']).stdout);
  assert.equal(out.params.attack, 'stake-collusion');
  assert.equal(out.params.rho, 13);
  assert.equal(out.params.kappa, 0.45);
  assert.equal(out.params.commitRevealEpochs, 3);
  assert.equal(out.params.cartelStakeShare, 0.25);
  assert.equal(out.params.liquidAlpha, false);
  assert.deepEqual(out.final, out.baseline.final);
});
test('intentionally strict thresholds fail otherwise healthy profiles and replays', () => {
  assert.match(cli(['audit', '--max-gini', '0.1'], 1).stdout, /FAIL/);
  assert.match(cli(['sim', '--max-leakage', '1'], 1).stdout, /FAIL/);
});
test('external offline topology supports audit and file-specific SARIF findings', () => {
  const args = ['audit', '--input', 'examples/topology.json'];
  assert.equal(JSON.parse(cli([...args, '--json']).stdout).source, 'offline-input');
  const log = JSON.parse(cli([...args, '--min-nakamoto', '5', '--format', 'sarif'], 1).stdout);
  assert.equal(log.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri, 'examples/topology.json');
});
test('verify succeeds on canonical export and fails on tamper or untrusted checksum', t => {
  const data = cli(['audit', '--json']).stdout;
  assert.equal(cli(['audit', '--format', 'json']).stdout, data);
  const body = JSON.parse(data);
  mkdirSync(new URL('../.local/', import.meta.url), { recursive: true });
  const file = new URL(`../.local/check-${process.pid}.json`, import.meta.url);
  writeFileSync(file, data);
  t.after(() => unlinkSync(file));
  const args = ['verify', '--input', fileURLToPath(file)];
  assert.equal(JSON.parse(cli([...args, '--json']).stdout).valid, true);
  assert.match(cli([...args, '--checksum', body.checksum]).stdout, /MATCH/);
  writeFileSync(file, '\uFEFF' + data, 'utf16le');
  assert.equal(JSON.parse(cli([...args, '--json']).stdout).valid, true);
  assert.match(cli([...args, '--checksum', '0'.repeat(64)], 1).stdout, /MISMATCH/);
  body.audit.metrics.nakamoto51++;
  writeFileSync(file, JSON.stringify(body));
  assert.equal(JSON.parse(cli([...args, '--json'], 1).stdout).valid, false);
  writeFileSync(file, '1');
  assert.match(cli(['audit', '--input', fileURLToPath(file)], 2).stderr, /topology/);
});

for (const [title, args] of [
  ['unknown command', ['send']],
  ['missing argument', ['sim', '--kappa']],
  ['unknown profile', ['audit', '--netuid', '404']],
  ['duplicate option', ['audit', '--netuid', '19', '--netuid', '1']],
  ['unsupported format', ['sim', '--format', 'html']],
  ['conflicting formats', ['audit', '--json', '--format', 'junit']],
  ['network typo', ['probe', '--network', 'finnney']],
  ['unknown attack', ['sim', '--attack', 'mystery']],
  ['invalid numeric', ['sim', '--rho', 'NaN']],
  ['out-of-range numeric', ['sim', '--cartel-stake-share', '25']],
  ['misspelled policy', ['audit', '--min-nakomoto', '4']],
  ['malformed switch', ['sim', '--liquid-alpha', 'maybe']],
  ['conflicting probe modes', ['probe', '--offline', '--require-live']],
  ['invalid JSON', ['audit', '--input', 'README.md']],
  ['missing path', ['verify']],
]) test(`CLI exit 2 for ${title}`, () => {
  const result = cli(args, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^taopulse:/);
});
