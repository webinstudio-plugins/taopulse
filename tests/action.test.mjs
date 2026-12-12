import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { mkdir, mkdtemp, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { verifyPacket } from '../src/ci-gate.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = join(root, '.local');
const read = path => readFile(path, 'utf8');

async function action(t, inputs, code) {
  await mkdir(local, { recursive: true });
  const scratch = await mkdtemp(join(local, 'gate-test-'));
  const output = join(scratch, 'output'), summary = join(scratch, 'summary');
  const env = {
    ...process.env, CUDA_VISIBLE_DEVICES: '', RUNNER_TEMP: scratch, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary,
  };
  for (const key of Object.keys(env)) if (key.startsWith('TAOPULSE_')) delete env[key];
  const child = spawnSync(process.execPath, ['scripts/action.mjs'], {
    cwd: root, env: { ...env, ...inputs }, encoding: 'utf8', timeout: 20000,
  });
  assert.equal(child.status, code, child.stderr + child.stdout);
  if (code === 2) {
    assert.deepEqual(await readdir(scratch), []);
    await rmdir(scratch);
    return child.stderr;
  }
  const values = Object.fromEntries((await read(output)).trim().split('\n').map(line => {
    const i = line.indexOf('=');
    return [line.slice(0, i), line.slice(i + 1)];
  }));
  const dir = values.reports;
  assert.equal(dirname(dir), scratch);
  const files = ['audit.json', 'audit.sarif', 'junit.xml', 'summary.md'];
  t.after(async () => {
    for (const name of files) await unlink(join(dir, name));
    await rmdir(dir);
    await unlink(summary);
    await unlink(output);
    await rmdir(scratch);
  });
  assert.deepEqual((await readdir(dir)).sort(), files);
  const report = JSON.parse(await read(join(dir, 'audit.json')));
  assert.equal(report.exitCode, code);
  assert.equal(report.checksum, values.checksum);
  assert.equal(report.status, values.status);
  assert.ok(await verifyPacket(report));
  assert.equal(await read(summary), await read(join(dir, 'summary.md')));
  assert.ok((await read(join(dir, 'junit.xml'))).includes(report.checksum));
  const run = JSON.parse(await read(join(dir, 'audit.sarif'))).runs[0];
  assert.equal(run.properties.checksum, report.checksum);
  return { report, run };
}

test('composite action consumes a checked-out topology and emits a summary plus four artifacts', async t => {
  const { report } = await action(t, { TAOPULSE_INPUT: 'examples/topology.json' }, 0);
  assert.equal(report.source, 'offline-input');
});
test('action keeps actionable file findings even when the gate exits 1', async t => {
  const { run } = await action(t, { TAOPULSE_INPUT: 'examples/topology.json', TAOPULSE_MIN_NAKAMOTO: '5' }, 1);
  assert.equal(run.results[0].locations[0].physicalLocation.artifactLocation.uri, 'examples/topology.json');
  assert.equal(run.results[0].ruleId, 'min_nakamoto');
});
test('action respects thresholds for the selected benchmark', async t => {
  const { report } = await action(t, { TAOPULSE_NETUID: '19', TAOPULSE_MAX_COSINE_CLUSTER: '4', TAOPULSE_MIN_VTRUST: '0.70' }, 0);
  assert.equal(report.netuid, 19);
  assert.equal(report.policy.max_cosine_cluster, 4);
});
test('action input and synthetic netuid are mutually exclusive', async t => {
  const error = await action(t, { TAOPULSE_INPUT: 'examples/topology.json', TAOPULSE_NETUID: '1' }, 2);
  assert.match(error, /Choose input or netuid/);
});
