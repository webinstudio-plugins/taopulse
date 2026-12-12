/** GitHub composite action. Inputs are argv values, never interpolated into a shell. */
import { spawnSync } from 'node:child_process';
import { appendFile, mkdtemp, writeFile, realpath } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_POLICY, formatReport, verifyPacket } from '../src/ci-gate.mjs';

const cli = fileURLToPath(new URL('../bin/taopulse.mjs', import.meta.url));

async function run(env) {
  const args = [cli, 'audit', '--json'];
  let uri;
  if (env.TAOPULSE_INPUT) {
    if (env.TAOPULSE_NETUID) throw new Error('Choose input or netuid');
    const file = await realpath(env.TAOPULSE_INPUT);
    const rel = relative(await realpath(process.cwd()), file);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Topology must be in the checked-out repository');
    args.push('--input', file);
    uri = rel.split(/[\\/]/).map(encodeURIComponent).join('/');
  } else {
    args.push('--netuid', env.TAOPULSE_NETUID || '1');
  }
  for (const name of Object.keys(DEFAULT_POLICY)) {
    const value = env['TAOPULSE_' + name.toUpperCase()];
    if (value) args.push('--' + name.replaceAll('_', '-'), value);
  }
  const cliResult = spawnSync(process.execPath, args, {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 60000, windowsHide: true,
  });
  if (cliResult.error) throw cliResult.error;
  if (![0, 1].includes(cliResult.status)) throw new Error(cliResult.stderr.trim() || 'Audit failed');
  const report = JSON.parse(cliResult.stdout);
  if (!await verifyPacket(report) || report.exitCode !== cliResult.status) throw new Error('Invalid CLI packet');
  const dir = await mkdtemp(join(env.RUNNER_TEMP, 'taopulse-'));
  const files = { 'audit.json': 'json', 'audit.sarif': 'sarif', 'junit.xml': 'junit', 'summary.md': 'markdown' };
  for (const [file, format] of Object.entries(files)) {
    await writeFile(join(dir, file), formatReport(report, format, uri) + '\n');
  }
  await appendFile(env.GITHUB_STEP_SUMMARY, formatReport(report, 'markdown') + '\n');
  await appendFile(env.GITHUB_OUTPUT, `reports=${dir}\nchecksum=${report.checksum}\nstatus=${report.status}\n`);
  console.log(formatReport(report, 'text'));
  return report.exitCode;
}

try {
  process.exitCode = await run(process.env);
} catch (error) {
  console.error('TaoPulse action failed', error.message);
  process.exitCode = 2;
}
