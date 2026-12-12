import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditSubnet, buildSubnetSnapshot, inspectAxons, simulateAdversarialScenario as replay,
  PLAYBOOKS, VISIBLE_NETUIDS, sum, COSINE_LIMIT, SUBNET_PROFILES,
} from '../src/yuma-engine.mjs';
import { VERIFIED_CHAIN_SNAPSHOTS } from '../src/rpc-client.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} differs from ${b}`);
const cases = [
  ['weight-copy', 'dividends', 'MITIGATED'], ['sybil-split', 'incentives', 'PARTIAL'],
  ['stake-collusion', 'incentives', 'CARTEL_BREACH'], ['epoch-oscillation', 'dividends', 'MITIGATED'],
  ['dead-axon-zombie', 'incentives', 'DELAY_ONLY'],
];
for (const [attack, pool, verdict] of cases) {
  const result = replay({ attack });
  const { baseline, mitigated, params, delta } = result;
  test(`${attack} · lower 20-epoch mean exposed ${pool} without assuming a terminal improvement`, () => {
    assert.equal(result.pool, pool);
    assert.equal(result.verdict, verdict);
    assert.ok(delta.leakagePp < 0);
    near(delta.leakagePp, mitigated.mean.emissionLeakagePct - baseline.mean.emissionLeakagePct);
    near(delta.finalLeakagePp, mitigated.final.emissionLeakagePct - baseline.final.emissionLeakagePct);
    near(delta.dividendCapturePp, mitigated.mean.attackerDividendPct - baseline.mean.attackerDividendPct);
    near(delta.honestYieldPp, -delta.dividendCapturePp / (1 - params.cartelStakeShare));
    if (attack === 'stake-collusion' || attack === 'dead-axon-zombie') near(delta.matchedLeakagePp, 0);
  });
  test(`${attack} · equal observation horizon, correct queue and conserved pools`, () => {
    for (const arm of [baseline, mitigated]) {
      assert.equal(arm.history.length, 20);
      assert.equal(arm.final, arm.history[19]);
      let exposed = 0;
      for (const [i, row] of arm.history.entries()) {
        assert.equal(row.committedEpoch, i + 1 - arm.commitRevealEpochs);
        near(row.incentivesSum, 1);
        near(row.dividendsSum, 1);
        near(row.honestDividendPct + row.attackerDividendPct, 100);
        near(row.honestYieldRetentionPct, row.honestDividendPct / (1 - params.cartelStakeShare));
        assert.ok([row.avgHonestVtrust, row.avgAttackerVtrust].every(x => x >= 0 && x <= 1));
        near(row.emissionLeakagePct, pool === 'incentives' ? row.targetMinerIncentivePct : row.attackerDividendPct);
        exposed += row.emissionLeakagePct;
      }
      near(arm.mean.emissionLeakagePct, exposed / 20);
    }
  });
  test(`${attack} · replay is deterministic and legacy arm selection leaves both paths intact`, () => {
    assert.deepEqual(replay({ attack }), result);
    const off = replay({ attack, liquidAlpha: false });
    assert.deepEqual(off.baseline, baseline);
    assert.deepEqual(off.mitigated, mitigated);
    assert.deepEqual(off.final, baseline.final);
    assert.deepEqual(result.final, mitigated.final);
  });
}
test('exactly five named adversarial playbooks plus an honest control', () => {
  assert.deepEqual(Object.keys(PLAYBOOKS).sort(), cases.map(([id]) => id).sort());
  const control = replay({ attack: 'baseline' });
  assert.equal(control.verdict, 'HEALTHY');
  assert.equal(control.final.honestDividendPct, 100);
  assert.equal(control.delta.leakagePp, 0);
  assert.equal(control.dividendCaptureRatio, 0);
});
test('weight copies have a matching reference above 0.985 and a changing concealment interval changes the result', () => {
  const delayed = replay();
  const immediate = replay({ commitRevealEpochs: 0 });
  assert.ok(delayed.maxCopierCosine > COSINE_LIMIT);
  assert.ok(delayed.mitigated.mean.attackerDividendPct < immediate.mitigated.mean.attackerDividendPct);
  assert.deepEqual(delayed.baseline, immediate.baseline);
});
test('static and dynamic paths coincide at equal rate and zero reveal delay', () => {
  for (const [attack] of cases) {
    const s = replay({ attack, alphaLow: 0.1, alphaHigh: 0.1, commitRevealEpochs: 0 });
    assert.deepEqual(s.baseline.history, s.mitigated.history);
    assert.equal(s.delta.leakagePp, 0);
  }
});
test('liquid alpha alone cannot change the miner incentive vector in a fixed-weight epoch', () => {
  for (const [attack, pool] of cases) {
    if (pool !== 'incentives') continue;
    const s = replay({ attack, commitRevealEpochs: 0 });
    near(s.delta.leakagePp, 0);
    near(s.delta.finalLeakagePp, 0);
  }
});
test('sybil churn prevents new owners from receiving an old owner’s queued scores', () => {
  const { baseline, mitigated, delta } = replay({ attack: 'sybil-split' });
  for (const i of [0, 5, 10, 15]) {
    assert.equal(mitigated.history[i].targetMinerIncentivePct, 0);
    assert.equal(mitigated.history[i + 1].targetMinerIncentivePct, 0);
    assert.ok(mitigated.history[i + 2].targetMinerIncentivePct > 0);
    assert.ok(baseline.history[i + 4].targetMinerIncentivePct < 3);
  }
  assert.ok(delta.finalLeakagePp > 0, 'cliff risk can increase at the end of the window');
});
test('the cartel crosses the cap exactly at κ with no hard-coded suppression', () => {
  for (const kappa of [0.3, 0.4, 0.5, 0.51, 0.55, 0.6, 0.75]) {
    const attack = 'stake-collusion';
    const at = replay({ attack, kappa, cartelStakeShare: kappa });
    const below = replay({ attack, kappa, cartelStakeShare: kappa - 0.00001 });
    near(at.final.targetCap, 0.88);
    assert.ok(below.final.targetCap < 0.05);
  }
});
test('matched epochs expose the persistent stale-endpoint problem', () => {
  const result = replay({ attack: 'dead-axon-zombie', commitRevealEpochs: 4 });
  const leakage = rows => rows.map(row => row.emissionLeakagePct);
  assert.deepEqual(leakage(result.baseline.history.slice(0, 16)), leakage(result.mitigated.history.slice(4)));
  assert.equal(result.delta.matchedEpochs, 16);
});
test('no paired observations are invented when the queue exceeds the run', () => {
  const result = replay({ epochs: 3, commitRevealEpochs: 8 });
  assert.equal(result.delta.matchedEpochs, 0);
  assert.equal(result.delta.matchedLeakagePp, null);
});
test('all six lab controls affect the synthetic model', () => {
  const ref = replay();
  for (const [key, value] of Object.entries({
    kappa: 0.75, rho: 0, alphaLow: 0.45, alphaHigh: 1, commitRevealEpochs: 0, cartelStakeShare: 0.4,
  })) assert.notDeepEqual(replay({ [key]: value }).final, ref.final, key);
});
test('old attack names and copierStakePct remain supported', () => {
  assert.deepEqual(replay({ attack: 'collusion', copierStakePct: 0.2 }), replay({ attack: 'stake-collusion', cartelStakeShare: 0.2 }));
  assert.deepEqual(replay({ attack: 'sybil' }), replay({ attack: 'sybil-split' }));
});
test('invalid parameters cannot silently select a healthy control', () => {
  for (const bad of [{ attack: 'x' }, { attack: 'toString' }, { epochs: 0 }, { epochs: 12.1 }, { cartelStakeShare: 1 },
    { commitRevealEpochs: -1 }, { alphaHigh: 0.45 }, { liquidAlpha: 'off' }]) assert.throws(() => replay(bad));
});

test('six displayed benchmarks are synthetic and legacy SN64 is CLI-accessible', () => {
  assert.deepEqual(VISIBLE_NETUIDS, [1, 19, 8, 18, 9, 999]);
  assert.equal(auditSubnet(64).name, 'SN64 Chutes');
  assert.equal(auditSubnet(999).calibration, null);
  assert.throws(() => buildSubnetSnapshot(500));
});
for (const { netuid } of Object.values(SUBNET_PROFILES)) {
  test(`SN${netuid} · deterministic topology, numeric matrix, concentration and calibration`, () => {
    const a = auditSubnet(netuid);
    assert.deepEqual(a, auditSubnet(netuid));
    assert.equal(a.network, 'synthetic');
    if (netuid !== 999) {
      const { calibration, blockHash } = VERIFIED_CHAIN_SNAPSHOTS.finney;
      assert.equal(a.calibration.blockHash, blockHash);
      assert.equal(a.tempo, calibration[netuid].tempo);
      near(a.kappa, calibration[netuid].kappaU16 / 65535);
    }
    assert.equal(a.validators.length, 8);
    assert.equal(a.miners.length, 16);
    assert.equal(a.similarityMatrix.length, a.validators.length);
    for (const [i, row] of a.similarityMatrix.entries()) {
      assert.equal(row.length, a.validators.length);
      assert.equal(row[i], 1);
      row.forEach((cos, j) => near(cos, a.similarityMatrix[j][i]));
    }
    assert.equal(a.metrics.deregCliffCount, a.miners.filter(m => m.incentive < a.cliff).length);
    near(a.metrics.emissionLeakagePct, sum(a.miners.filter(m => m.duplicate || m.stale).map(m => m.incentive * 100)));
    near(sum(a.validators.map(v => v.dividendShare)), 1);
    assert.ok(a.metrics.nakamoto33 <= a.metrics.nakamoto51);
    assert.ok(a.validators.every(v => !('hotkey' in v)));
  });
}
test('the synthetic SN19 mirror component includes all six undirected pairs exactly once', () => {
  const a = auditSubnet(19);
  assert.equal(a.similarityAlerts.length, 6);
  assert.deepEqual(a.clusters[0].members, [0, 1, 2, 3]);
  near(a.metrics.copierStakePct, 100 * (185 + 98 + 91 + 76) / 606);
});
test('socket deduplication uses both address and port, stale starts after two complete tempos', () => {
  const r = inspectAxons([1, 1, 2].map((port, i) => ({ ip: '192.0.2.10', port, ageBlocks: 719 + i })), 360);
  assert.deepEqual(r.map(a => a.duplicate), [true, true, false]);
  assert.deepEqual(r.map(a => a.stale), [false, false, true]);
});
