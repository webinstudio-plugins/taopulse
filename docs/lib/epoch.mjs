import { checkVector, inRange, normalizeVector, stakeThresholdIndex, sum, unit } from './metrics.mjs';

export function sigmoid(x) {
  if (x >= 0) return 1 / (1 + Math.exp(-x));
  const e = Math.exp(x);
  return e / (1 + e);
}

/** Largest submitted value whose weak upper level set carries at least κ of total stake. */
export function weightedClippedMedian(column, stakes, kappa = 0.5) {
  inRange(kappa, 'kappa', Number.MIN_VALUE, 1);
  const total = checkVector(stakes);
  checkVector(column, stakes.length, 'column');
  if (!total) throw new RangeError('Stake must have positive mass');
  const order = column.map((_, i) => i).filter(i => stakes[i] > 0).sort((a, b) => column[b] - column[a]);
  return column[order[stakeThresholdIndex(stakes, order, total, kappa)]];
}

// Experimental per-pair update speed. Rise relative to previous consensus, or
// contraction relative to previous bond. No validator identity enters the rule.
export function liquidAlphaRate(weight, lastMedian, delta, previous, low, high) {
  const change = delta >= previous
    ? (weight > 0 ? unit((weight - lastMedian) / weight) : 0)
    : (previous - delta) / previous;
  return low + (high - low) * sigmoid(10 * (change - 0.5));
}

/** Floating-point Yuma v2 stress model with explicit sigmoid and optional variable-rate EMA. */
export function runYumaEpoch({
  stakes, weights, prevBonds = null, prevMedian = null, kappa = 0.5, rho = 10,
  liquidAlpha = false, alphaLow = 0.7, alphaHigh = 0.9, staticAlpha = 0.1,
}) {
  inRange(kappa, 'kappa', Number.MIN_VALUE, 1);
  inRange(rho, 'rho', 0, 100);
  inRange(alphaLow, 'alphaLow', 0, 1);
  inRange(alphaHigh, 'alphaHigh', alphaLow, 1);
  inRange(staticAlpha, 'staticAlpha', 0, 1);
  if (typeof liquidAlpha !== 'boolean') throw new TypeError('liquidAlpha must be boolean');
  if (!checkVector(stakes)) throw new RangeError('Stake must have positive mass');
  const n = stakes.length;
  const m = weights?.[0]?.length;
  if (!m || !Array.isArray(weights) || weights.length !== n) throw new RangeError('Invalid weight matrix');
  for (const row of weights) checkVector(row, m, 'weights');
  if (prevMedian !== null) checkVector(prevMedian, m, 'prevMedian');
  if (prevBonds !== null) {
    if (!Array.isArray(prevBonds) || prevBonds.length !== n) throw new RangeError('Invalid bond matrix');
    for (const row of prevBonds) {
      checkVector(row, m, 'prevBonds');
      if (row.some(b => b > 1)) throw new RangeError('Previous bonds must be ≤ 1');
    }
  }
  const S = normalizeVector(stakes);
  const W = weights.map(normalizeVector);
  const clippedMedian = W[0].map((_, j) => weightedClippedMedian(W.map(row => row[j]), stakes, kappa));
  const clippedWeights = W.map(row => row.map((w, j) => Math.min(w, clippedMedian[j])));
  const vtrust = clippedWeights.map((row, i) => unit(sum(row) / (sum(W[i]) || 1)));

  const ranks = matrix => clippedMedian.map((_, j) => sum(matrix.map((row, i) => S[i] * row[j])));
  const prerank = ranks(W);
  const rank = ranks(clippedWeights);
  const serverTrust = rank.map((r, j) => prerank[j] > 0 ? unit(r / prerank[j]) : 0);
  const consensus = serverTrust.map(t => sigmoid(rho * (t - kappa)));
  const incentives = normalizeVector(rank.map((r, j) => r * consensus[j]));
  const deltaBonds = clippedWeights.map((row, i) => row.map((w, j) => rank[j] ? S[i] * w / rank[j] : 0));
  const old = prevBonds ?? deltaBonds;
  const priorCap = prevMedian ?? clippedMedian;
  const alphaMatrix = deltaBonds.map((row, i) => row.map((d, j) => liquidAlpha
    ? liquidAlphaRate(clippedWeights[i][j], priorCap[j], d, old[i][j], alphaLow, alphaHigh)
    : staticAlpha));
  const bonds = deltaBonds.map((row, i) => row.map((d, j) => {
    const a = alphaMatrix[i][j];
    return a * d + (1 - a) * old[i][j];
  }));
  const scores = bonds.map(row => sum(row.map((bond, j) => bond * incentives[j])));
  // Without any shared support the miner pool remains unallocated. Never invent miner rewards.
  const noConsensus = !sum(incentives);
  const dividends = sum(scores) ? normalizeVector(scores) : S.slice();
  return {
    normalizedStakes: S, normalizedWeights: W, clippedMedian, clippedWeights, vtrust, prerank, rank,
    serverTrust, consensus, incentives, deltaBonds, bonds, alphaMatrix, dividends, noConsensus,
  };
}
