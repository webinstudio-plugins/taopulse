import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runYumaEpoch, sigmoid, weightedClippedMedian, normalizeVector, sum, computeGini, computeNakamoto, computeHHI,
  lorenzCurve, cosineSimilarity, detectWeightCopying, createPrng, liquidAlphaRate,
} from '../src/yuma-engine.mjs';

const near = (a, b, tolerance = 1e-12) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
function equalVector(actual, expected) {
  assert.equal(actual.length, expected.length);
  actual.forEach((v, i) => near(v, expected[i]));
}
const base = { stakes: [60, 40], weights: [[8, 2], [4, 6]], rho: 0 };
const positive = row => row.every(x => Number.isFinite(x) && x >= 0 && x <= 1);

test('upper weighted median selects the largest supported value on an exact tie', () => {
  assert.equal(weightedClippedMedian([0.1, 0.99, 0.3], [0.2, 0.5, 0.3], 0.5), 0.99);
  assert.equal(weightedClippedMedian([0.1, 0.99, 0.3], [0.2, 0.5, 0.3], 0.50000000001), 0.3);
});
test('weighted median is invariant under stake units and repeated bids', () => {
  for (const factor of [1e-9, 1, 1e9]) {
    assert.equal(weightedClippedMedian([0.8, 0.1, 0.8], [25, 48, 27].map(s => s * factor)), 0.8);
  }
});
test('total stake cutoff ignores zero stake with lower bids', () => {
  assert.equal(weightedClippedMedian([1, 0.4, 0], [3, 7, 0], 1), 0.4);
});
test('decimal cutoff is independent of validator order and distinguishes the next representable threshold', () => {
  for (const stake of [[0.7, 0.2, 0.1], [0.1, 0.2, 0.7], [0.2, 0.7, 0.1]]) {
    assert.equal(weightedClippedMedian(stake, stake, 0.9), 0.2);
    assert.equal(weightedClippedMedian(stake, stake, 0.9000000000000001), 0.1);
    assert.equal(computeNakamoto(stake, 0.9), 2);
    assert.equal(computeNakamoto(stake, 0.9000000000000001), 3);
  }
});
test('analytical two-validator model normalizes raw weights and clips only the excess', () => {
  const epoch = runYumaEpoch(base);
  assert.deepEqual(epoch.normalizedStakes, [0.6, 0.4]);
  assert.deepEqual(epoch.normalizedWeights, [[0.8, 0.2], [0.4, 0.6]]);
  assert.deepEqual(epoch.clippedMedian, [0.8, 0.2]);
  assert.deepEqual(epoch.clippedWeights, [[0.8, 0.2], [0.4, 0.2]]);
  equalVector(epoch.vtrust, [1, 0.6]);
});
test('analytic prerank, post-clip rank and retained server trust', () => {
  const e = runYumaEpoch(base);
  equalVector(e.prerank, [0.64, 0.36]);
  equalVector(e.rank, [0.64, 0.2]);
  equalVector(e.serverTrust, [1, 5 / 9]);
});
test('at rho zero, normalized incentives reduce to clipped ranks', () => {
  const e = runYumaEpoch(base);
  equalVector(e.consensus, [0.5, 0.5]);
  equalVector(e.incentives, [16 / 21, 5 / 21]);
});
test('sigmoid consensus is applied before normalization for nonzero rho', () => {
  const e = runYumaEpoch({ ...base, rho: 9 });
  const c0 = 1 / (1 + Math.exp(-4.5)), c1 = 1 / (1 + Math.exp(-0.5));
  equalVector(e.consensus, [c0, c1]);
  equalVector(e.incentives, normalizeVector([0.64 * c0, 0.2 * c1]));
});
test('sigmoid is stable, symmetric and monotone even at extreme inputs', () => {
  assert.equal(sigmoid(-1e8), 0);
  assert.equal(sigmoid(1e8), 1);
  for (const x of [0, 0.1, 0.3, 1, 4, 8, 30]) {
    near(sigmoid(x) + sigmoid(-x), 1);
    assert.ok(sigmoid(x) < sigmoid(x + 1));
  }
});
test('instantaneous bonds normalize each active column by stake-weighted rank', () => {
  const e = runYumaEpoch(base);
  equalVector(e.deltaBonds[0], [0.75, 0.6]);
  equalVector(e.deltaBonds[1], [0.25, 0.4]);
  equalVector(e.dividends, [5 / 7, 2 / 7]);
});
test('static EMA has the expected closed form over multiple epochs', () => {
  let prevBonds = [[0.5, 0.5], [0.5, 0.5]];
  for (let t = 1; t <= 20; t++) {
    const e = runYumaEpoch({ ...base, prevBonds, staticAlpha: 0.25 });
    near(e.bonds[0][0], 0.75 - 0.25 * 0.75 ** t);
    near(e.bonds[1][1], 0.4 + 0.1 * 0.75 ** t);
    prevBonds = e.bonds;
  }
});
test('fixed endpoints of liquid alpha freeze or fully replace previous bonds', () => {
  const old = [[0.3, 0.7], [0.7, 0.3]];
  const run = a => runYumaEpoch({ ...base, prevBonds: old, liquidAlpha: true, alphaLow: a, alphaHigh: a });
  assert.deepEqual(run(0).bonds, old);
  assert.deepEqual(run(1).bonds, run(1).deltaBonds);
});
test('liquid EMA updates accelerate with relative discovery and bond contraction', () => {
  const rate = (w, cap, delta, prior) => liquidAlphaRate(w, cap, delta, prior, 0.2, 0.9);
  near(rate(0.4, 0.2, 0.3, 0.1), 0.55);
  near(rate(0.3, 0.2, 0.2, 0.4), 0.55);
  assert.ok(rate(0.4, 0, 0.3, 0) > rate(0.4, 0.4, 0.3, 0));
  assert.ok(rate(0, 0, 0, 1) > rate(0, 0, 0.9, 1));
});
test('an empty support column has zero bonds, trust and incentives', () => {
  const e = runYumaEpoch({ stakes: [4, 1], weights: [[1, 0], [1, 0]] });
  assert.equal(e.serverTrust[1], 0);
  assert.equal(e.incentives[1], 0);
  assert.ok(e.deltaBonds.every(row => row[1] === 0));
});
test('an abstaining validator has zero trust and no initial dividend', () => {
  const e = runYumaEpoch({ stakes: [8, 1], weights: [[1, 2], [0, 0]] });
  assert.deepEqual(e.vtrust, [1, 0]);
  assert.deepEqual(e.dividends, [1, 0]);
});
test('no shared support leaves miner rewards unallocated and dividends stake-proportional', () => {
  const e = runYumaEpoch({ stakes: [1, 1], weights: [[1, 0], [0, 1]], kappa: 0.6 });
  assert.equal(e.noConsensus, true);
  assert.deepEqual(e.incentives, [0, 0]);
  assert.deepEqual(e.dividends, [0.5, 0.5]);
});
test('every cap, clipped weight and trust is nonincreasing as kappa increases', () => {
  const stakes = [8, 2, 3, 1, 5];
  const weights = [[1, 3, 2], [2, 4, 5], [8, 1, 1], [2, 3, 1], [1, 2, 4]];
  let prev = null;
  for (let step = 1; step <= 100; step++) {
    const e = runYumaEpoch({ stakes, weights, kappa: step / 100 });
    const values = [...e.clippedMedian, ...e.clippedWeights.flat(), ...e.vtrust];
    if (prev) values.forEach((v, i) => assert.ok(v <= prev[i] + 1e-15));
    prev = values;
  }
});
test('random dense and sparse matrices satisfy simplexes, clipping, bounded EMA and independent median enumeration', () => {
  const random = createPrng(91);
  for (let k = 0; k < 160; k++) {
    const n = 2 + k % 9, m = 1 + k % 13;
    const stakes = Array.from({ length: n }, () => 1 + Math.floor(random() * 100));
    const weights = stakes.map(() => Array.from({ length: m }, (_, i) => i && k % 2 && random() < 0.35 ? 0 : random()));
    const prevBonds = weights.map(row => row.map(random));
    const params = { stakes, weights, prevBonds, kappa: 0.12 + 0.82 * random(), liquidAlpha: true, alphaLow: 0.13, alphaHigh: 0.87 };
    const original = structuredClone(params);
    const e = runYumaEpoch(params);
    assert.deepEqual(params, original);
    for (const row of [e.normalizedStakes, e.incentives, e.dividends, ...e.normalizedWeights]) {
      near(sum(row), 1);
      assert.ok(positive(row));
    }
    for (const row of [e.vtrust, e.serverTrust, e.consensus, ...e.bonds]) assert.ok(positive(row));
    e.clippedMedian.forEach((cap, j) => {
      const col = e.normalizedWeights.map(row => row[j]);
      const candidates = col.filter(w => sum(stakes.filter((_, i) => col[i] >= w)) >= params.kappa * sum(stakes));
      assert.equal(cap, Math.max(...candidates));
      near(sum(e.deltaBonds.map(row => row[j])), cap ? 1 : 0);
      for (let i = 0; i < n; i++) {
        assert.equal(e.clippedWeights[i][j], Math.min(col[i], cap));
        const a = e.alphaMatrix[i][j], d = e.deltaBonds[i][j], b = prevBonds[i][j];
        assert.ok(a >= 0.13 && a <= 0.87);
        near(e.bonds[i][j], a * d + (1 - a) * b);
        assert.ok(e.bonds[i][j] >= Math.min(d, b) - 1e-14 && e.bonds[i][j] <= Math.max(d, b) + 1e-14);
      }
    });
  }
});
for (const [name, overrides] of [
  ['zero mass', { stakes: [0, 0] }], ['negative stake', { stakes: [10, -1] }], ['NaN weights', { weights: [[1, NaN], [1, 0]] }],
  ['ragged weights', { weights: [[1], [0, 1]] }], ['missing row', { weights: [[1, 1]] }],
  ['empty columns', { weights: [[], []] }], ['out-of-range previous bonds', { prevBonds: [[1.5, 0], [0, 1]] }],
  ['bad previous cap length', { prevMedian: [] }], ['inverted alpha', { alphaLow: 0.95, alphaHigh: 0.4 }],
  ['zero kappa', { kappa: 0 }], ['negative rho', { rho: -1 }], ['overflow', { stakes: [Number.MAX_VALUE, Number.MAX_VALUE] }],
]) test(`epoch rejects ${name}`, () => assert.throws(() => runYumaEpoch({ ...base, ...overrides })));

test('Gini matches pairwise differences and remains invariant to replication', () => {
  for (const v of [[1, 1, 1], [0, 0, 4], [4, 1, 2, 12, 18]]) {
    const expected = sum(v.flatMap(x => v.map(y => Math.abs(x - y)))) / (2 * v.length * sum(v));
    near(computeGini(v), expected);
    near(computeGini([...v, ...v]), expected);
  }
  assert.equal(computeGini([0, 0]), 0);
});
test('Nakamoto uses the minimum coalition at 33% and 51%', () => {
  assert.equal(computeNakamoto([16, 17, 34, 33], 0.33), 1);
  assert.equal(computeNakamoto([16, 17, 34, 33]), 2);
  assert.equal(computeNakamoto([1, 1, 1, 1]), 3);
  assert.equal(computeNakamoto([0, 0]), 0);
});
test('HHI uses fractional shares, bounded by equal allocation and monopoly', () => {
  near(computeHHI([2, 2, 2, 2]), 0.25);
  near(computeHHI([0, 8, 0, 0]), 1);
  near(computeHHI([3, 1]), 0.625);
});
test('Lorenz coordinates sort smallest first and agree with the Gini via integration', () => {
  const v = [90, 60, 10, 20];
  const curve = lorenzCurve(v);
  assert.deepEqual(curve[0], [0, 0]);
  near(curve[1][1], 1 / 18);
  near(curve.at(-1)[1], 1);
  const twiceArea = sum(curve.slice(1).map(([x, y], i) => (x - curve[i][0]) * (y + curve[i][1])));
  near(computeGini(v), 1 - twiceArea);
});
test('cosine handles scale, parallel, orthogonal and empty vectors', () => {
  near(cosineSimilarity([2, 4], [5, 10]), 1);
  near(cosineSimilarity([1, 0], [1, 1]), Math.SQRT1_2);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 1]), 0);
  assert.throws(() => cosineSimilarity([1], [1, 2]));
});

test('cosine is invariant under extreme independent score scaling', () => {
  for (const [a, b] of [[1e100, 1e100], [1e-100, 1e-100], [1e-160, 1e150],
    [Number.MAX_VALUE, Number.MIN_VALUE], [Number.MIN_VALUE, Number.MIN_VALUE]]) {
    near(cosineSimilarity([a, 0], [b, b]), Math.SQRT1_2);
    near(cosineSimilarity([a, a], [-b, -b]), -1);
    assert.equal(cosineSimilarity([a, a], [0, 0]), 0);
  }
});
test('strict cosine comparison excludes equality and self-pairs', () => {
  const weights = [[1, 0], [1, 1], [0, 0]];
  const t = cosineSimilarity(weights[0], weights[1]);
  assert.equal(detectWeightCopying(weights, [], t).alerts.length, 0);
  assert.equal(detectWeightCopying(weights, [], t - 1e-7).alerts.length, 1);
  assert.equal(detectWeightCopying(weights).matrix[2][2], 0);
});
test('connected similarity clusters count transitive members and their stakes once', () => {
  const weights = [0, 0.15, 0.3, 1.5].map(a => [Math.cos(a), Math.sin(a)]);
  const r = detectWeightCopying(weights, [1, 2, 3, 4].map(stake => ({ stake })));
  assert.deepEqual(r.alerts.map(a => [a.valA, a.valB]), [[0, 1], [1, 2]]);
  assert.deepEqual(r.clusters[0].members, [0, 1, 2]);
  near(r.clusters[0].stakeShare, 0.6);
  near(r.alerts[0].combinedStakeShare, 0.3);
});
