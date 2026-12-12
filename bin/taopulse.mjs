#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { relative, isAbsolute } from 'node:path';
import { probeChainTelemetry, networkName, VERIFIED_CHAIN_SNAPSHOTS } from '../src/rpc-client.mjs';
import { createPacket, evaluateCiGate, evaluateSimulationGate, formatReport, verifyPacket, VERSION } from '../src/ci-gate.mjs';
import { auditFlags, simFlags, numeric, outputFormat, parsePolicy, parseSimulation } from '../src/options.mjs';

const help = `TaoPulse v${VERSION} · Bittensor security toolkit

  taopulse probe [--network finney|test|testnet] [--offline | --require-live] [--timeout-ms 6000] [--json]
  taopulse audit [--netuid 1|8|9|18|19|64|999 | --input topology.json]
        [--min-nakamoto 3] [--max-gini 0.45] [--max-cosine-cluster 2] [--min-vtrust 0.75]
        [--max-duplicate-axon-pct 15] [--max-dead-axon-pct 12.5]
  taopulse sim [--attack weight-copy|sybil-split|stake-collusion|epoch-oscillation|dead-axon-zombie]
        [--liquid-alpha on|off] [--kappa 0.5] [--rho 10] [--alpha-low 0.7] [--alpha-high 0.9]
        [--commit-reveal-epochs 2] [--cartel-stake-share 0.25] [--epochs 20] [--max-leakage 50]
  taopulse verify --input packet.json [--checksum <trusted SHA-256 hex>] [--json]

  audit and sim accept --format json|sarif|junit|markdown or --json
  v1 aliases include sybil, collusion, baseline and --copier-stake.
  Only probe reads the chain. Built-in audits and replays are synthetic.
  Exit 0 pass, 1 policy or checksum failure, 2 input or network error.`;

const flags = {
  probe: ['network', 'timeout-ms', 'offline', 'require-live'],
  audit: ['netuid', 'input', ...auditFlags],
  sim: simFlags,
  verify: ['input', 'checksum'],
};
function parse(command, args) {
  if (!Object.hasOwn(flags, command)) throw new Error(`Unknown command ${command}. Run taopulse help`);
  const options = Object.fromEntries([...flags[command], 'json', 'format'].map(name => [
    name, { type: ['json', 'offline', 'require-live'].includes(name) ? 'boolean' : 'string' },
  ]));
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  if (tokens.filter(t => t.kind === 'option').length !== Object.keys(values).length) throw new Error('Duplicate CLI option');
  return values;
}

async function readJson(path) {
  if (!path) throw new Error('An --input JSON file is required');
  const file = await stat(path);
  if (!file.isFile() || file.size > 16 * 1024 * 1024) throw new Error('Expected a regular JSON file up to 16 MiB');
  try {
    const bytes = await readFile(path);
    // Windows PowerShell 5 redirects native stdout as UTF-16LE with a BOM.
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8';
    return JSON.parse(bytes.toString(encoding).replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Unable to read valid JSON from --input');
  }
}

function reportUri(file) {
  if (!file) return undefined;
  const rel = relative(process.cwd(), file);
  return rel.startsWith('..') || isAbsolute(rel) ? 'input.json' : rel.split(/[\\/]/).map(encodeURIComponent).join('/');
}

async function auditInput(values) {
  if (values.input === undefined) return numeric(values.netuid ?? '1', 'netuid');
  const topology = await readJson(values.input);
  if (!topology || typeof topology !== 'object' || Array.isArray(topology)) throw new Error('Expected a topology object');
  return topology;
}

async function main([command = 'help', ...args]) {
  if (command === 'help' || command === '--help' || command === '-h' || args.includes('--help')) {
    console.log(help);
    return 0;
  }
  if (command === '--version' || command === '-v') {
    console.log(VERSION);
    return 0;
  }
  const values = parse(command, args);
  const format = outputFormat(values, 'text');
  if (['verify', 'probe'].includes(command) && !['text', 'json'].includes(format)) throw new Error('Use --json for this command');

  if (command === 'probe') {
    if (values.offline && values['require-live']) throw new Error('Conflicting probe modes');
    const network = networkName(values.network);
    const timeoutMs = numeric(values['timeout-ms'] ?? '6000', 'timeout-ms');
    const data = values.offline ? VERIFIED_CHAIN_SNAPSHOTS[network] : await probeChainTelemetry({
      network, timeoutMs, requireLive: values['require-live'],
    });
    if (format === 'json') console.log(JSON.stringify(data, null, 2));
    else console.log([
      `TaoPulse · ${network} · ${data.source} · ${data.endpoint}`,
      `${data.chain} #${data.blockNumber} · ${data.specName} specVersion ${data.specVersion}`,
      `Finalized hash  ${data.blockHash}`, `Block time      ${data.blockTimestamp}`,
      `Captured        ${data.capturedAt}`,
      `TotalNetworks   ${data.activeSubnetsCount} (${data.scale.totalNetworks}) · ${data.peers} peers · syncing=${data.isSyncing}`,
      ...(data.fallbackReason ? [`Snapshot fallback · ${data.fallbackReason}`] : []),
    ].join('\n'));
    return data.fallbackReason ? 2 : 0;
  }

  if (command === 'verify') {
    if (values.checksum !== undefined && !/^[0-9a-f]{64}$/.test(values.checksum)) throw new Error('Expected a lowercase SHA-256 checksum');
    const valid = await verifyPacket(await readJson(values.input), values.checksum);
    console.log(format === 'json' ? JSON.stringify({ valid }) : `SHA-256 integrity checksum · ${valid ? 'MATCH' : 'MISMATCH'}`);
    return valid ? 0 : 1;
  }

  if (values.input !== undefined && values.netuid !== undefined) throw new Error('Choose either --input or --netuid');
  const report = command === 'audit'
    ? evaluateCiGate(await auditInput(values), parsePolicy(values))
    : evaluateSimulationGate(...parseSimulation(values));
  console.log(formatReport(await createPacket(report), format, reportUri(values.input)));
  return report.exitCode;
}

// Allow stdout to drain even for large JSON and failing gates.
try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`taopulse: ${error.message}`);
  process.exitCode = 2;
}
