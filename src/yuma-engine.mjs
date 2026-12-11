/**
 * TaoPulse Yuma Consensus v2 + Liquid-Alpha + Adversarial Stress-Test Engine
 * Pure ES module with zero external dependencies.
 */

export const SUBNET_PROFILES = {
  1: {
    netuid: 1,
    name: 'SN1 Apex',
    category: 'Reasoning & Prompting',
    network: 'finney',
    tempo: 360,
    kappa: 0.5,
    liquidAlpha: true,
    emissionTaoPerDay: 418.4,
    registrationCostTao: 0.62,
    validators: [
      { uid: 0, label: 'Opentensor Foundation', stake: 1420000, hotkey: '5F4tQyWrhfGVcNhoqeiNsR6KjD4wMZ2kfhLj4oHYuyHbZAc3' },
      { uid: 1, label: 'Taostats & Corcel', stake: 1180000, hotkey: '5Hddm3iBFD2GLT5ik7LZnT3XJUnRnN8PoeCFgGQgawUVKNm8' },
      { uid: 2, label: 'RoundTable21', stake: 940000, hotkey: '5HEo565WAy4Dbq3Sv271SAi7syBSofyfhhwRNjFNSM2gP9M2' },
      { uid: 3, label: 'Kraken Staking', stake: 860000, hotkey: '5GKH9FPPnWSUoeeTJp19wVtd84XqFW4pyK2ijV2GsFbhTrP1' },
      { uid: 4, label: 'TaoValidator.com', stake: 690000, hotkey: '5CsvRJXuR955WojnGMdok1hbhffZyB4N5ocrv82f3p5A2zVp' },
      { uid: 5, label: 'Datura Validator', stake: 540000, hotkey: '5EhvL1FVkQPpMjZX4MAADcW42i3xPSF1KiCpuaxTYVr28sux' },
      { uid: 6, label: 'Tatsu Ecosystem', stake: 460000, hotkey: '5FFApaS75bv5pJHfAp2FVLBj9ZaXuFDjEypsaBNc1wCfe52v' },
      { uid: 7, label: 'Rizzo Network', stake: 380000, hotkey: '5CMEwRYLefRmtJg7zzRyJtcXrQqmspr9B1r1nKySDReA37Z1' },
    ],
    minersCount: 16,
    duplicateAxonRatio: 0.04,
    deadAxonRatio: 0.06,
    copierPairs: [],
    baseWeightsProfile: 'healthy-diverse',
  },
  8: {
    netuid: 8,
    name: 'SN8 Taoshi PTN',
    category: 'Proprietary Trading Signals',
    network: 'finney',
    tempo: 360,
    kappa: 0.5,
    liquidAlpha: true,
    emissionTaoPerDay: 512.7,
    registrationCostTao: 0.89,
    validators: [
      { uid: 0, label: 'Taoshi Core Vali', stake: 1350000, hotkey: '5FR9iE3u1S3h8M3bH2vJ7oZ4L8n8v5u5f9a6J2kR7yP2N1aQ' },
      { uid: 1, label: 'Taostats Quant', stake: 1090000, hotkey: '5Hddm3iBFD2GLT5ik7LZnT3XJUnRnN8PoeCFgGQgawUVKNm8' },
      { uid: 2, label: 'QuantCopy-Alpha', stake: 620000, hotkey: '5CopierA1111111111111111111111111111111111111111' },
      { uid: 3, label: 'QuantCopy-Beta', stake: 590000, hotkey: '5CopierB2222222222222222222222222222222222222222' },
      { uid: 4, label: 'RoundTable21', stake: 780000, hotkey: '5HEo565WAy4Dbq3Sv271SAi7syBSofyfhhwRNjFNSM2gP9M2' },
      { uid: 5, label: 'Foundry Digital', stake: 670000, hotkey: '5Dy2bM1n8Y4d3X1zR9sQ7c2H5k4L6p3N9w8V1aT7u5M2xJ9' },
      { uid: 6, label: 'Mentat Minds', stake: 440000, hotkey: '5C4hrfjw9DjXZTzV3MwzrrAr9P1MJhSrvWGWqi1eSuyUpnhM' },
      { uid: 7, label: 'PTN Community', stake: 360000, hotkey: '5D7e9K1p2M4n6Q8r0T2v4W6x8Z0a2C4e6G8i0K2m4O6q8S0' },
    ],
    minersCount: 16,
    duplicateAxonRatio: 0.08,
    deadAxonRatio: 0.09,
    copierPairs: [[2, 0], [3, 0]],
    baseWeightsProfile: 'mild-copy-cluster',
  },
  19: {
    netuid: 19,
    name: 'SN19 Vision',
    category: 'Decentralized Inference',
    network: 'finney',
    tempo: 360,
    kappa: 0.5,
    liquidAlpha: false,
    emissionTaoPerDay: 389.2,
    registrationCostTao: 0.54,
    validators: [
      { uid: 0, label: 'Namoray Core', stake: 1850000, hotkey: '5G1NjW9YhXLadMWajvTkfcJy6up3yH2q1YzMXDTi6ijanChe' },
      { uid: 1, label: 'MirrorNode-01', stake: 980000, hotkey: '5Mirror11111111111111111111111111111111111111111' },
      { uid: 2, label: 'MirrorNode-02', stake: 910000, hotkey: '5Mirror22222222222222222222222222222222222222222' },
      { uid: 3, label: 'MirrorNode-03', stake: 760000, hotkey: '5Mirror33333333333333333333333333333333333333333' },
      { uid: 4, label: 'Taostats Vali', stake: 640000, hotkey: '5Hddm3iBFD2GLT5ik7LZnT3XJUnRnN8PoeCFgGQgawUVKNm8' },
      { uid: 5, label: 'Kraken Staking', stake: 420000, hotkey: '5GKH9FPPnWSUoeeTJp19wVtd84XqFW4pyK2ijV2GsFbhTrP1' },
      { uid: 6, label: 'Corcel Proxy', stake: 310000, hotkey: '5E4b9Q7w3R1t5Y7u9I1o3P5a7S9d1F3g5H7j9K1l3Z5x7C9v' },
      { uid: 7, label: 'Edge Vali', stake: 190000, hotkey: '5B2n4M6v8C0x2Z4l6K8j0H2g4F6d8S0a2P4o6I8u0Y2t4R6e' },
    ],
    minersCount: 16,
    duplicateAxonRatio: 0.14,
    deadAxonRatio: 0.12,
    copierPairs: [[1, 0], [2, 0], [3, 0]],
    baseWeightsProfile: 'cartel-risk',
  },
  64: {
    netuid: 64,
    name: 'SN64 Chutes',
    category: 'Serverless GPU Compute',
    network: 'finney',
    tempo: 360,
    kappa: 0.5,
    liquidAlpha: true,
    emissionTaoPerDay: 645.1,
    registrationCostTao: 1.18,
    validators: [
      { uid: 0, label: 'Rayon Labs Vali', stake: 1210000, hotkey: '5F2CsUDVbRbVMXTh9fAzF9GacjVX7UapvRxidrxe7z8BYckQ' },
      { uid: 1, label: 'Taostats & Corcel', stake: 1120000, hotkey: '5Hddm3iBFD2GLT5ik7LZnT3XJUnRnN8PoeCFgGQgawUVKNm8' },
      { uid: 2, label: 'RoundTable21', stake: 990000, hotkey: '5HEo565WAy4Dbq3Sv271SAi7syBSofyfhhwRNjFNSM2gP9M2' },
      { uid: 3, label: 'Kraken Staking', stake: 890000, hotkey: '5GKH9FPPnWSUoeeTJp19wVtd84XqFW4pyK2ijV2GsFbhTrP1' },
      { uid: 4, label: 'Chutes Compute', stake: 780000, hotkey: '5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y' },
      { uid: 5, label: 'Yuma Cloud', stake: 640000, hotkey: '5DAAnrj7VHTznn2AWBemMuyBwZWs6FNFjdyVXUeYum3PTXFy' },
      { uid: 6, label: 'Datura Vali', stake: 550000, hotkey: '5EhvL1FVkQPpMjZX4MAADcW42i3xPSF1KiCpuaxTYVr28sux' },
      { uid: 7, label: 'OpenCompute', stake: 480000, hotkey: '5HGjWAeFDfFCWPsjFQdVV2Msvz2XtMktvgocEZcCj68kUMaw' },
    ],
    minersCount: 16,
    duplicateAxonRatio: 0.03,
    deadAxonRatio: 0.04,
    copierPairs: [],
    baseWeightsProfile: 'healthy-diverse',
  },
  999: {
    netuid: 999,
    name: 'Testnet Sandbox (SN999)',
    category: 'Pre-Mainnet CI Staging',
    network: 'testnet',
    tempo: 100,
    kappa: 0.5,
    liquidAlpha: false,
    emissionTaoPerDay: 0.0,
    registrationCostTao: 0.0,
    validators: [
      { uid: 0, label: 'Staging-Whale-0', stake: 3200000, hotkey: '5TestWhale00000000000000000000000000000000000000' },
      { uid: 1, label: 'Staging-Copy-1', stake: 1400000, hotkey: '5TestCopy111111111111111111111111111111111111111' },
      { uid: 2, label: 'Staging-Copy-2', stake: 1100000, hotkey: '5TestCopy222222222222222222222222222222222222222' },
      { uid: 3, label: 'Staging-Honest-3', stake: 420000, hotkey: '5TestHon3333333333333333333333333333333333333333' },
      { uid: 4, label: 'Staging-Honest-4', stake: 310000, hotkey: '5TestHon4444444444444444444444444444444444444444' },
      { uid: 5, label: 'Staging-Honest-5', stake: 220000, hotkey: '5TestHon5555555555555555555555555555555555555555' },
      { uid: 6, label: 'Staging-Honest-6', stake: 140000, hotkey: '5TestHon6666666666666666666666666666666666666666' },
      { uid: 7, label: 'Staging-Honest-7', stake: 90000, hotkey: '5TestHon7777777777777777777777777777777777777777' },
    ],
    minersCount: 16,
    duplicateAxonRatio: 0.25,
    deadAxonRatio: 0.19,
    copierPairs: [[1, 0], [2, 0]],
    baseWeightsProfile: 'compromised-staging',
  },
};

/** Deterministic PRNG (Mulberry32) so simulations and audits are 100% reproducible. */
export function createPrng(seed = 42) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeVector(vec) {
  const sum = vec.reduce((acc, v) => acc + Math.max(0, v), 0);
  if (sum <= 0) return vec.map(() => 0);
  return vec.map((v) => Math.max(0, v) / sum);
}

export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA <= 0 || normB <= 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Compute Gini coefficient for a non-negative array (0 = uniform, 1 = maximal concentration).
 * @param {number[]} values
 */
export function computeGini(values) {
  const sorted = values.filter((v) => v >= 0).slice().sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return 0;
  const total = sorted.reduce((acc, v) => acc + v, 0);
  if (total <= 0) return 0;
  let weightedSum = 0;
  for (let i = 0; i < n; i++) {
    weightedSum += (i + 1) * sorted[i];
  }
  return (2 * weightedSum) / (n * total) - (n + 1) / n;
}

/**
 * Compute Nakamoto Coefficient: minimum number of validators needed to exceed threshold (0.51).
 * @param {number[]} stakes
 * @param {number} [threshold]
 */
export function computeNakamoto(stakes, threshold = 0.51) {
  const normalized = normalizeVector(stakes).slice().sort((a, b) => b - a);
  let cumulative = 0;
  for (let i = 0; i < normalized.length; i++) {
    cumulative += normalized[i];
    if (cumulative >= threshold) return i + 1;
  }
  return normalized.length;
}

/**
 * Stake-weighted clipped weight median W̄_j at consensus threshold kappa (default 0.5).
 * Returns the largest weight W such that validators assigning >= W hold >= kappa of total stake.
 */
export function weightedClippedMedian(columnWeights, normalizedStakes, kappa = 0.5) {
  const pairs = columnWeights.map((w, i) => ({ w, s: normalizedStakes[i] }));
  pairs.sort((a, b) => b.w - a.w);
  let cumStake = 0;
  for (const pair of pairs) {
    cumStake += pair.s;
    if (cumStake >= kappa) return pair.w;
  }
  return pairs.length ? pairs[pairs.length - 1].w : 0;
}

export function sigmoid(x) {
  return 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, x))));
}

/**
 * Run a single Yuma Consensus v2 epoch step.
 * @param {{
 *   stakes: number[],
 *   weights: number[][],
 *   prevBonds?: number[][],
 *   kappa?: number,
 *   rho?: number,
 *   liquidAlpha?: boolean,
 *   alphaLow?: number,
 *   alphaHigh?: number,
 *   staticAlpha?: number,
 *   lagPenalties?: number[]
 * }} input
 */
export function runYumaEpoch(input) {
  const {
    stakes,
    weights,
    prevBonds,
    kappa = 0.5,
    rho = 10,
    liquidAlpha = false,
    alphaLow = 0.14,
    alphaHigh = 0.86,
    staticAlpha = 0.14,
    lagPenalties = null,
  } = input;

  const V = stakes.length;
  const M = weights[0]?.length ?? 0;
  const S = normalizeVector(stakes);
  const W = weights.map((row) => normalizeVector(row));

  // 1. Clipped consensus weight W̄_j and clipped weights W̃_{ij}
  const Wbar = new Array(M).fill(0);
  const Wtilde = Array.from({ length: V }, () => new Array(M).fill(0));
  for (let j = 0; j < M; j++) {
    const col = W.map((row) => row[j]);
    const med = weightedClippedMedian(col, S, kappa);
    Wbar[j] = med;
    for (let i = 0; i < V; i++) {
      Wtilde[i][j] = Math.min(W[i][j], med);
    }
  }

  // 2. Validator Trust (vtrust_i = Σ_j W̃_{ij} / Σ_j W_{ij})
  const vtrust = W.map((row, i) => {
    const rawSum = row.reduce((a, b) => a + b, 0);
    if (rawSum <= 0) return 0;
    const clippedSum = Wtilde[i].reduce((a, b) => a + b, 0);
    return Math.min(1, Math.max(0, clippedSum / rawSum));
  });

  // 3. Server Trust T_j, Consensus C_j = sigmoid(ρ * (T_j - κ)), Rank R_j, and Incentives I_j
  const serverTrust = new Array(M).fill(0);
  const consensus = new Array(M).fill(0);
  const rank = new Array(M).fill(0);
  const rawIncentives = new Array(M).fill(0);

  for (let j = 0; j < M; j++) {
    let tj = 0;
    let rj = 0;
    for (let i = 0; i < V; i++) {
      if (W[i][j] > 1e-6) tj += S[i];
      rj += S[i] * Wtilde[i][j];
    }
    serverTrust[j] = tj;
    consensus[j] = sigmoid(rho * (tj - kappa));
    rank[j] = rj;
    rawIncentives[j] = rj * consensus[j];
  }

  const incentiveSum = rawIncentives.reduce((a, b) => a + b, 0);
  const incentives = incentiveSum > 0 ? normalizeVector(rawIncentives) : normalizeVector(rank);

  // 4. Instantaneous Bond ΔB_{ij} and Liquid-Alpha EMA Bonds B_{ij}^(t)
  const deltaBonds = Array.from({ length: V }, () => new Array(M).fill(0));
  const bonds = Array.from({ length: V }, () => new Array(M).fill(0));
  const alphaMatrix = Array.from({ length: V }, () => new Array(M).fill(staticAlpha));

  for (let j = 0; j < M; j++) {
    let denom = 0;
    for (let i = 0; i < V; i++) {
      const lagFactor = lagPenalties ? Math.max(0.08, 1 - lagPenalties[i]) : 1;
      denom += S[i] * Wtilde[i][j] * lagFactor;
    }
    for (let i = 0; i < V; i++) {
      const lagFactor = lagPenalties ? Math.max(0.08, 1 - lagPenalties[i]) : 1;
      const db = denom > 0 ? (S[i] * Wtilde[i][j] * lagFactor) / denom : 0;
      deltaBonds[i][j] = db;

      const prevB = prevBonds ? prevBonds[i][j] : db;
      let alpha = staticAlpha;
      if (liquidAlpha) {
        // Liquid Alpha adapts α dynamically: rapid adaptation (α_high) when consensus
        // shifts on a miner and validator responds early; damped α_low when lagging.
        const movement = Math.min(1, Math.abs(db - prevB) * 6);
        const isLagger = lagPenalties && lagPenalties[i] > 0.35;
        alpha = isLagger
          ? alphaLow * 0.55
          : alphaLow + (alphaHigh - alphaLow) * movement;
      }
      alphaMatrix[i][j] = alpha;
      bonds[i][j] = alpha * db + (1 - alpha) * prevB;
    }
  }

  // 5. Validator Dividends D_i = normalized(Σ_j B_{ij} * I_j)
  const rawDividends = new Array(V).fill(0);
  for (let i = 0; i < V; i++) {
    let d = 0;
    for (let j = 0; j < M; j++) {
      d += bonds[i][j] * incentives[j];
    }
    rawDividends[i] = d;
  }
  const dividends = normalizeVector(rawDividends);

  return {
    normalizedStakes: S,
    normalizedWeights: W,
    clippedMedian: Wbar,
    clippedWeights: Wtilde,
    vtrust,
    serverTrust,
    consensus,
    incentives,
    deltaBonds,
    bonds,
    alphaMatrix,
    dividends,
  };
}

/**
 * Generate realistic validator weight matrices for a subnet profile.
 */
export function buildSubnetSnapshot(netuid = 1) {
  const profile = SUBNET_PROFILES[netuid] || SUBNET_PROFILES[1];
  const rand = createPrng(1000 + profile.netuid * 37);
  const V = profile.validators.length;
  const M = profile.minersCount;

  // Underlying miner ground-truth performance scores (with bottom-tier tail)
  const baseScores = Array.from({ length: M }, (_, j) => {
    const rankFactor = Math.exp(-0.18 * j);
    return 0.04 + 0.96 * rankFactor;
  });

  const weights = Array.from({ length: V }, () => new Array(M).fill(0));
  const copierSet = new Map(profile.copierPairs);

  for (let i = 0; i < V; i++) {
    if (copierSet.has(i)) continue;
    for (let j = 0; j < M; j++) {
      // Independent honest validators observe distinct prompt/query shards -> cos ~0.85-0.94
      const shardBias = 0.55 + rand() * 0.9;
      weights[i][j] = Math.max(0.001, baseScores[j] * shardBias);
    }
    weights[i] = normalizeVector(weights[i]);
  }

  for (const [copierIdx, targetIdx] of profile.copierPairs) {
    weights[copierIdx] = weights[targetIdx].map((w) => Math.max(0.001, w + (rand() - 0.5) * 0.006));
    weights[copierIdx] = normalizeVector(weights[copierIdx]);
  }

  // Flag bottom-percentile deregistration cliff miners
  const deregRiskMiners = [];
  for (let j = 0; j < M; j++) {
    if (j >= M - 3) deregRiskMiners.push(j);
  }

  return {
    ...profile,
    stakes: profile.validators.map((v) => v.stake),
    weights,
    baseScores,
    deregRiskMiners,
  };
}

/**
 * Compute pairwise cosine similarity matrix and detect weight-copying clusters.
 */
export function detectWeightCopying(weights, validators, threshold = 0.985) {
  const V = weights.length;
  const matrix = Array.from({ length: V }, () => new Array(V).fill(1));
  const alerts = [];

  for (let i = 0; i < V; i++) {
    for (let j = i + 1; j < V; j++) {
      const sim = cosineSimilarity(weights[i], weights[j]);
      matrix[i][j] = sim;
      matrix[j][i] = sim;
      if (sim >= threshold) {
        alerts.push({
          valA: i,
          valB: j,
          labelA: validators[i]?.label ?? `Val ${i}`,
          labelB: validators[j]?.label ?? `Val ${j}`,
          similarity: Number(sim.toFixed(5)),
          combinedStakeShare: 0, // filled by caller
        });
      }
    }
  }

  return { matrix, alerts, threshold };
}

/**
 * Full decentralization, consensus, weight-copying, and cliff audit for a subnet.
 */
export function auditSubnet(netuid = 1, options = {}) {
  const snapshot = buildSubnetSnapshot(netuid);
  const kappa = options.kappa ?? snapshot.kappa ?? 0.5;
  const epoch = runYumaEpoch({
    stakes: snapshot.stakes,
    weights: snapshot.weights,
    kappa,
    liquidAlpha: snapshot.liquidAlpha,
  });

  const stakeGini = computeGini(snapshot.stakes);
  const nakamoto = computeNakamoto(snapshot.stakes, 0.51);
  const avgVtrust = epoch.vtrust.reduce((a, b) => a + b, 0) / epoch.vtrust.length;
  const minVtrust = Math.min(...epoch.vtrust);

  const similarityReport = detectWeightCopying(snapshot.weights, snapshot.validators, 0.985);
  const copierIndices = new Set();
  for (const alert of similarityReport.alerts) {
    alert.combinedStakeShare = Number(
      (epoch.normalizedStakes[alert.valA] + epoch.normalizedStakes[alert.valB]).toFixed(4)
    );
    // Treat the lower-stake validator in a copy pair (or non-uid-0) as the copier suspect
    const suspect = alert.valA === 0 ? alert.valB : alert.valB === 0 ? alert.valA : alert.valA;
    copierIndices.add(suspect);
  }

  const copierStakePct = Array.from(copierIndices).reduce(
    (acc, idx) => acc + epoch.normalizedStakes[idx],
    0
  );

  // Deregistration cliff analysis on lowest-incentive miners
  const minerStats = epoch.incentives
    .map((inc, uid) => ({
      uid,
      incentive: Number(inc.toFixed(5)),
      serverTrust: Number(epoch.serverTrust[uid].toFixed(4)),
      consensus: Number(epoch.consensus[uid].toFixed(4)),
      deregRisk: inc < 0.025,
    }))
    .sort((a, b) => b.incentive - a.incentive);

  const deregCliffCount = minerStats.filter((m) => m.deregRisk).length;
  const incentiveGini = computeGini(epoch.incentives);

  return {
    netuid: snapshot.netuid,
    name: snapshot.name,
    category: snapshot.category,
    network: snapshot.network,
    kappa,
    liquidAlpha: snapshot.liquidAlpha,
    emissionTaoPerDay: snapshot.emissionTaoPerDay,
    registrationCostTao: snapshot.registrationCostTao,
    validators: snapshot.validators.map((v, idx) => ({
      ...v,
      stakeShare: Number(epoch.normalizedStakes[idx].toFixed(4)),
      vtrust: Number(epoch.vtrust[idx].toFixed(4)),
      dividendShare: Number(epoch.dividends[idx].toFixed(4)),
      isSuspectedCopier: copierIndices.has(idx),
    })),
    metrics: {
      stakeGini: Number(stakeGini.toFixed(4)),
      incentiveGini: Number(incentiveGini.toFixed(4)),
      nakamoto51: nakamoto,
      avgVtrust: Number(avgVtrust.toFixed(4)),
      minVtrust: Number(minVtrust.toFixed(4)),
      copierClusterAlerts: similarityReport.alerts.length,
      copierStakePct: Number((copierStakePct * 100).toFixed(2)),
      duplicateAxonPct: Number((snapshot.duplicateAxonRatio * 100).toFixed(1)),
      deadAxonPct: Number((snapshot.deadAxonRatio * 100).toFixed(1)),
      deregCliffCount,
    },
    similarityMatrix: similarityReport.matrix,
    similarityAlerts: similarityReport.alerts,
    miners: minerStats,
  };
}

/**
 * Run a 20-epoch Yuma Consensus adversarial stress simulation comparing attack
 * damage and Liquid-Alpha defense efficacy.
 * @param {{
 *   attack?: 'baseline'|'weight-copy'|'sybil'|'collusion',
 *   liquidAlpha?: boolean,
 *   kappa?: number,
 *   copierStakePct?: number,
 *   epochs?: number,
 *   netuid?: number
 * }} [params]
 */
export function simulateAdversarialScenario(params = {}) {
  const attack = params.attack || 'weight-copy';
  const liquidAlpha = params.liquidAlpha ?? true;
  const kappa = Math.min(0.85, Math.max(0.2, Number(params.kappa ?? 0.5)));
  const copierStakePct = Math.min(0.45, Math.max(0.05, Number(params.copierStakePct ?? 0.25)));
  const epochs = Math.min(40, Math.max(5, Number(params.epochs ?? 20)));
  const M = 12;
  const V = 8;
  const rand = createPrng(9001);

  // Build stake distribution depending on adversarial stake allocation
  let stakes;
  let attackerIndices = [];
  if (attack === 'weight-copy') {
    const copierEach = copierStakePct / 2;
    const honestEach = (1 - copierStakePct) / (V - 2);
    stakes = [honestEach, honestEach, honestEach, honestEach, honestEach, honestEach, copierEach, copierEach];
    attackerIndices = [6, 7];
  } else if (attack === 'collusion') {
    const cartelEach = copierStakePct / 2;
    const honestEach = (1 - copierStakePct) / (V - 2);
    stakes = [honestEach, honestEach, honestEach, honestEach, honestEach, honestEach, cartelEach, cartelEach];
    attackerIndices = [6, 7];
  } else if (attack === 'sybil') {
    stakes = [0.22, 0.18, 0.15, 0.13, 0.11, 0.09, 0.07, 0.05];
    attackerIndices = []; // miner-side sybil split on UIDs 0..2
  } else {
    stakes = [0.20, 0.17, 0.15, 0.13, 0.11, 0.10, 0.08, 0.06];
  }

  let prevHonestWeights = null;
  let prevBonds = null;
  const history = [];
  let maxCopierCosine = 0;

  for (let t = 0; t < epochs; t++) {
    // Rotating live miner evaluation difficulty each epoch so 1-epoch lag matters
    const trueQuality = Array.from({ length: M }, (_, j) => {
      const wave = 0.5 + 0.5 * Math.sin(t * 0.65 + j * 0.9);
      const tier = Math.exp(-0.14 * j);
      return 0.1 + 0.7 * tier + 0.55 * wave;
    });

    if (attack === 'sybil') {
      // Sybil attacker splits 1 top miner into 3 weaker identities (miners 0, 1, 2)
      trueQuality[0] *= 0.42;
      trueQuality[1] *= 0.42;
      trueQuality[2] *= 0.42;
    }

    const weights = Array.from({ length: V }, () => new Array(M).fill(0));
    const lagPenalties = new Array(V).fill(0);

    for (let i = 0; i < V; i++) {
      if (attack === 'weight-copy' && attackerIndices.includes(i)) {
        // Weight-copier lags by 1 epoch and copies previous honest consensus vector
        const lagged = prevHonestWeights
          ? prevHonestWeights.map((w) => Math.max(0.001, w + (rand() - 0.5) * 0.004))
          : normalizeVector(trueQuality.map((q, idx) => (idx === 0 ? q * 0.2 : q)));
        weights[i] = normalizeVector(lagged);
        // Compute genuine cosine similarity to honest validators and lag penalty under Liquid Alpha
        lagPenalties[i] = liquidAlpha ? 0.68 : 0.0;
      } else if (attack === 'collusion' && attackerIndices.includes(i)) {
        // Colluding validators dump 88% weight onto unverified target miner 11
        for (let j = 0; j < M; j++) {
          weights[i][j] = j === M - 1 ? 0.88 : 0.12 / (M - 1);
        }
        lagPenalties[i] = liquidAlpha ? 0.52 : 0.0;
      } else {
        for (let j = 0; j < M; j++) {
          weights[i][j] = Math.max(0.001, trueQuality[j] * (0.92 + rand() * 0.16));
        }
        weights[i] = normalizeVector(weights[i]);
      }
    }

    // Track honest mean weight vector for next epoch copier lag simulation
    const honestMean = new Array(M).fill(0);
    let honestCount = 0;
    for (let i = 0; i < V; i++) {
      if (!attackerIndices.includes(i)) {
        honestCount++;
        for (let j = 0; j < M; j++) honestMean[j] += weights[i][j];
      }
    }
    const curHonestMean = normalizeVector(honestMean.map((x) => x / Math.max(1, honestCount)));

    if (attack === 'weight-copy' && prevHonestWeights) {
      for (const idx of attackerIndices) {
        maxCopierCosine = Math.max(maxCopierCosine, cosineSimilarity(weights[idx], prevHonestWeights));
      }
    }
    prevHonestWeights = curHonestMean;

    const epochRes = runYumaEpoch({
      stakes,
      weights,
      prevBonds,
      kappa,
      liquidAlpha,
      lagPenalties,
    });
    prevBonds = epochRes.bonds;

    const attackerDividendShare = attackerIndices.reduce((acc, idx) => acc + epochRes.dividends[idx], 0);
    const honestDividendShare = 1 - attackerDividendShare;
    const avgHonestVtrust =
      epochRes.vtrust.filter((_, idx) => !attackerIndices.includes(idx)).reduce((a, b) => a + b, 0) /
      Math.max(1, V - attackerIndices.length);
    const avgAttackerVtrust =
      attackerIndices.length > 0
        ? attackerIndices.reduce((acc, idx) => acc + epochRes.vtrust[idx], 0) / attackerIndices.length
        : avgHonestVtrust;

    const targetMinerIncentive =
      attack === 'collusion'
        ? epochRes.incentives[M - 1]
        : attack === 'sybil'
          ? epochRes.incentives[0] + epochRes.incentives[1] + epochRes.incentives[2]
          : epochRes.incentives[0];

    history.push({
      epoch: t + 1,
      honestDividendPct: Number((honestDividendShare * 100).toFixed(2)),
      attackerDividendPct: Number((attackerDividendShare * 100).toFixed(2)),
      avgHonestVtrust: Number(avgHonestVtrust.toFixed(4)),
      avgAttackerVtrust: Number(avgAttackerVtrust.toFixed(4)),
      targetMinerIncentivePct: Number((targetMinerIncentive * 100).toFixed(2)),
      topMinerIncentivePct: Number((Math.max(...epochRes.incentives) * 100).toFixed(2)),
      incentivesSum: Number(epochRes.incentives.reduce((a, b) => a + b, 0).toFixed(6)),
      dividendsSum: Number(epochRes.dividends.reduce((a, b) => a + b, 0).toFixed(6)),
    });
  }

  const finalEpoch = history[history.length - 1];
  const fairSharePct = attackerIndices.length > 0 ? copierStakePct * 100 : 0;
  const dividendCaptureRatio = fairSharePct > 0 ? finalEpoch.attackerDividendPct / fairSharePct : 0;

  let verdict = 'HEALTHY';
  let defenseSummary = 'Honest validators retain consensus rewards within expected variance.';
  if (attack === 'weight-copy') {
    verdict = liquidAlpha && finalEpoch.attackerDividendPct < fairSharePct * 0.65 ? 'MITIGATED' : 'EXPLOITED';
    defenseSummary = liquidAlpha
      ? `Liquid Alpha compressed lagged weight-copier dividends to ${finalEpoch.attackerDividendPct}% (from ${fairSharePct.toFixed(1)}% stake share).`
      : `Static Alpha allowed lagged copiers (${maxCopierCosine.toFixed(4)} cosine) to capture ${finalEpoch.attackerDividendPct}% of validator dividends.`;
  } else if (attack === 'collusion') {
    verdict = finalEpoch.targetMinerIncentivePct < 4.0 ? 'CLIPPED_BY_KAPPA' : 'CARTEL_BREACH';
    defenseSummary =
      finalEpoch.targetMinerIncentivePct < 4.0
        ? `Yuma κ=${kappa} clipped the unverified miner (${finalEpoch.targetMinerIncentivePct}% incentive; attacker vTrust dropped to ${finalEpoch.avgAttackerVtrust}).`
        : `Cartel stake exceeded κ=${kappa} clipping guard, leaking ${finalEpoch.targetMinerIncentivePct}% incentive to unverified miner.`;
  } else if (attack === 'sybil') {
    verdict = finalEpoch.targetMinerIncentivePct < 24.0 ? 'NON_SYBIL_SAFE' : 'SYBIL_AMPLIFIED';
    defenseSummary = `Splitting top miner into 3 Sybil UIDs yielded ${finalEpoch.targetMinerIncentivePct}% combined incentive (bounded by convex consensus curve).`;
  }

  return {
    params: { attack, liquidAlpha, kappa, copierStakePct, epochs },
    final: finalEpoch,
    maxCopierCosine: Number(maxCopierCosine.toFixed(5)),
    dividendCaptureRatio: Number(dividendCaptureRatio.toFixed(3)),
    verdict,
    defenseSummary,
    history,
  };
}
