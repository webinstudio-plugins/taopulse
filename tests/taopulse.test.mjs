import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  runYumaEpoch,
  detectWeightCopying,
  simulateAdversarialScenario,
  auditSubnet,
} from '../src/yuma-engine.mjs';
import { evaluateCiGate } from '../src/ci-gate.mjs';
import { decodeScaleCompact } from '../src/rpc-client.mjs';
import {
  evaluateCiGate as docsEvaluateCiGate,
  simulateAdversarialScenario as docsSimulate,
} from '../docs/lib/engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'taopulse.mjs');

test('Yuma Consensus satisfies conservation and clipping invariants', () => {
  const stakes = [0.4, 0.3, 0.2, 0.1];
  const weights = [
    [0.5, 0.3, 0.2],
    [0.45, 0.35, 0.2],
    [0.48, 0.32, 0.2],
    [0.05, 0.05, 0.9], // outlier trying to boost miner 2
  ];
  const res = runYumaEpoch({ stakes, weights, kappa: 0.5, liquidAlpha: true });

  const sumI = res.incentives.reduce((a, b) => a + b, 0);
  const sumD = res.dividends.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumI - 1) < 1e-9, `Expected sum(I)=1, got ${sumI}`);
  assert.ok(Math.abs(sumD - 1) < 1e-9, `Expected sum(D)=1, got ${sumD}`);

  for (let i = 0; i < stakes.length; i++) {
    assert.ok(res.vtrust[i] >= 0 && res.vtrust[i] <= 1, `vtrust[${i}] out of range`);
    for (let j = 0; j < 3; j++) {
      assert.ok(
        res.clippedWeights[i][j] <= res.clippedMedian[j] + 1e-12,
        `clipped weight exceeded median at [${i}][${j}]`
      );
    }
  }
  assert.ok(res.vtrust[3] < res.vtrust[0], 'Outlier validator should have lower vtrust after clipping');
});

test('Weight-copying detector flags mirrored validators and Liquid Alpha suppresses copier capture', () => {
  const weights = [
    [0.5, 0.3, 0.15, 0.05],
    [0.499, 0.301, 0.15, 0.05], // copied from 0
    [0.1, 0.4, 0.3, 0.2],
  ];
  const vals = [{ label: 'V0' }, { label: 'V1-Copy' }, { label: 'V2' }];
  const report = detectWeightCopying(weights, vals, 0.985);
  assert.equal(report.alerts.length, 1);
  assert.ok(report.alerts[0].similarity > 0.99);

  const offSim = simulateAdversarialScenario({ attack: 'weight-copy', liquidAlpha: false, copierStakePct: 0.25 });
  const onSim = simulateAdversarialScenario({ attack: 'weight-copy', liquidAlpha: true, copierStakePct: 0.25 });

  assert.ok(
    onSim.final.attackerDividendPct < offSim.final.attackerDividendPct,
    `Liquid Alpha (${onSim.final.attackerDividendPct}%) should reduce copier capture vs static (${offSim.final.attackerDividendPct}%)`
  );
  assert.equal(onSim.verdict, 'MITIGATED');
});

test('CI Gate returns PASS (exit 0) for healthy SN1 and FAIL (exit 1) for compromised SN19 / SN999', () => {
  const sn1 = evaluateCiGate(1);
  assert.equal(sn1.passed, true);
  assert.equal(sn1.exitCode, 0);

  const sn19 = evaluateCiGate(19);
  assert.equal(sn19.passed, false);
  assert.equal(sn19.exitCode, 1);

  const sn999 = evaluateCiGate(999);
  assert.equal(sn999.passed, false);
  assert.equal(sn999.exitCode, 1);
});

test('Browser standalone engine matches Node engine parity and legacy SCALE compact decodes 137', () => {
  assert.equal(decodeScaleCompact([37, 2]), 137);
  const nodeGate = evaluateCiGate(8);
  const webGate = docsEvaluateCiGate(8);
  assert.deepEqual(webGate.checks, nodeGate.checks);

  const nodeSim = simulateAdversarialScenario({ attack: 'collusion', kappa: 0.5, liquidAlpha: true });
  const webSim = docsSimulate({ attack: 'collusion', kappa: 0.5, liquidAlpha: true });
  assert.equal(webSim.verdict, nodeSim.verdict);
  assert.equal(webSim.final.attackerDividendPct, nodeSim.final.attackerDividendPct);
});

test('CLI probe, audit, and sim execute cleanly with expected exit codes', () => {
  const probeOut = execFileSync(process.execPath, [CLI, 'probe', '--network', 'finney', '--offline', '--json'], { encoding: 'utf8' });
  const probeJson = JSON.parse(probeOut);
  assert.equal(probeJson.chain, 'Bittensor');
  assert.ok(probeJson.blockNumber > 9000000);

  const auditOut = execFileSync(process.execPath, [CLI, 'audit', '--netuid', '1', '--json'], { encoding: 'utf8' });
  const auditJson = JSON.parse(auditOut);
  assert.equal(auditJson.status, 'PASS');

  let failedExit = 0;
  try {
    execFileSync(process.execPath, [CLI, 'audit', '--netuid', '19'], { encoding: 'utf8' });
  } catch (err) {
    failedExit = err.status;
  }
  assert.equal(failedExit, 1);

  const simOut = execFileSync(process.execPath, [CLI, 'sim', '--attack', 'weight-copy', '--liquid-alpha', 'on', '--json'], { encoding: 'utf8' });
  const simJson = JSON.parse(simOut);
  assert.equal(simJson.verdict, 'MITIGATED');
});
