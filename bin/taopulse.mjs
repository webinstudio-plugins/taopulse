#!/usr/bin/env node
import { probeChainTelemetry } from '../src/rpc-client.mjs';
import { simulateAdversarialScenario, SUBNET_PROFILES } from '../src/yuma-engine.mjs';
import { evaluateCiGate } from '../src/ci-gate.mjs';

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function printHelp() {
  console.log(`
TaoPulse v1.0.0 — Zero-Wallet Bittensor Subnet Security & Yuma Consensus CLI

USAGE:
  taopulse probe [--network finney|testnet] [--json]
  taopulse audit --netuid <1|8|19|64|999> [--json]
  taopulse sim   --attack <weight-copy|sybil|collusion|baseline> [--liquid-alpha on|off] [--kappa 0.5] [--copier-stake 0.25] [--json]
  taopulse help
`);
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  const cmd = parsed._[0] || 'help';
  const asJson = Boolean(parsed.json);

  if (cmd === 'help' || parsed.help) {
    printHelp();
    process.exit(0);
  }

  if (cmd === 'probe') {
    const network = parsed.network === 'testnet' ? 'testnet' : 'finney';
    const data = await probeChainTelemetry({ network });
    if (asJson) {
      console.log(JSON.stringify(data, null, 2));
    } else {
      console.log(`\n[TaoPulse Zero-Wallet RPC Probe]`);
      console.log(`  Network         : ${data.network.toUpperCase()} (${data.endpoint})`);
      console.log(`  Chain / Runtime : ${data.chain} (${data.specName} v${data.specVersion ?? '?'})`);
      console.log(`  Block Height    : #${data.blockNumber.toLocaleString('en-US')} (${data.blockHex})`);
      console.log(`  Peers / Syncing : ${data.peers} peers | syncing=${data.isSyncing}`);
      console.log(`  Active Subnets  : ${data.activeSubnetsCount}`);
      console.log(`  Source / Latency: ${data.source} (${data.latencyMs ?? 0}ms) @ ${data.capturedAt}\n`);
    }
    process.exit(0);
  }

  if (cmd === 'audit') {
    const netuid = Number(parsed.netuid ?? 1);
    if (!SUBNET_PROFILES[netuid]) {
      console.error(`Unknown --netuid ${netuid}. Available profiles: ${Object.keys(SUBNET_PROFILES).join(', ')}`);
      process.exit(2);
    }
    const gate = evaluateCiGate(netuid);
    if (asJson) {
      console.log(JSON.stringify(gate, null, 2));
    } else {
      const m = gate.audit.metrics;
      console.log(`\n[TaoPulse Subnet Security Audit — ${gate.name} (netuid=${gate.netuid})]`);
      console.log(`  CI Gate Verdict : ${gate.status} (exit=${gate.exitCode})`);
      console.log(`  Stake Gini      : ${m.stakeGini} | Nakamoto 51%: ${m.nakamoto51} validators`);
      console.log(`  Avg / Min vTrust: ${m.avgVtrust} / ${m.minVtrust}`);
      console.log(`  Weight Copiers  : ${m.copierClusterAlerts} pairs (${m.copierStakePct}% stake)`);
      console.log(`  Axon Hygiene    : ${m.duplicateAxonPct}% duplicate | ${m.deadAxonPct}% dead | ${m.deregCliffCount} cliff UIDs`);
      console.log(`  Invariant Checks:`);
      for (const c of gate.checks) {
        console.log(`    [${c.passed ? 'PASS' : 'FAIL'}] ${c.label}: ${c.actual} (policy ${c.threshold})`);
      }
      console.log('');
    }
    process.exit(gate.exitCode);
  }

  if (cmd === 'sim') {
    const attack = String(parsed.attack || 'weight-copy');
    const liquidAlpha = String(parsed['liquid-alpha'] ?? 'on').toLowerCase() !== 'off';
    const kappa = Number(parsed.kappa ?? 0.5);
    const copierStakePct = Number(parsed['copier-stake'] ?? 0.25);
    const sim = simulateAdversarialScenario({ attack, liquidAlpha, kappa, copierStakePct });
    if (asJson) {
      console.log(JSON.stringify(sim, null, 2));
    } else {
      console.log(`\n[TaoPulse Yuma Adversarial Simulation]`);
      console.log(`  Attack / Defense: ${attack} | Liquid Alpha=${liquidAlpha ? 'ON' : 'OFF'} | kappa=${kappa}`);
      console.log(`  Verdict         : ${sim.verdict}`);
      console.log(`  Summary         : ${sim.defenseSummary}`);
      console.log(`  Final Epoch (20): Honest Div=${sim.final.honestDividendPct}% | Attacker Div=${sim.final.attackerDividendPct}% | Target Miner Inc=${sim.final.targetMinerIncentivePct}%`);
      console.log(`  Conservation    : sum(I)=${sim.final.incentivesSum} | sum(D)=${sim.final.dividendsSum}\n`);
    }
    process.exit(0);
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(2);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
