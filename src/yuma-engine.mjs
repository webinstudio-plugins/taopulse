/** Public simulation API. The same source runs on Node and GitHub Pages. */
import { runYumaEpoch } from './epoch.mjs';
import { cosineSimilarity, inRange, mean, normalizeVector, sum } from './metrics.mjs';
import { inspectAxons } from './topology.mjs';
export * from './metrics.mjs';
export * from './epoch.mjs';
export * from './topology.mjs';

export const PLAYBOOKS = {
  'weight-copy': {
    name: 'Weight copying', pool: 'dividends', stake: 0.25,
    description: 'Two validators mirror the last public score vector as miner quality rotates. Longer concealment leaves them with older scores.',
  },
  'sybil-split': {
    name: 'Sybil split', pool: 'incentives', stake: 0.25,
    description: 'Three UIDs reuse one service. A five-epoch quality cycle ends at the pruning cliff. Replacements invalidate pending weights.',
  },
  'stake-collusion': {
    name: 'Stake collusion', pool: 'incentives', stake: 0.55,
    description: 'Two validators direct 88% of their weights to one low-quality UID. Delay postpones a majority breach but cannot prevent it.',
  },
  'epoch-oscillation': {
    name: 'Epoch oscillation', pool: 'dividends', stake: 0.25,
    description: 'Two validators flip between miner groups out of phase with demand. A slow EMA preserves old bonds through each reversal.',
  },
  'dead-axon-zombie': {
    name: 'Dead axons', pool: 'incentives', stake: 0.25,
    description: 'Two UIDs share a stale socket. Three evaluators accept cached scores alongside the cartel. Delay alone cannot establish liveness.',
  },
};
export const LAB_DEFAULTS = {
  kappa: 0.5, rho: 10, alphaLow: 0.7, alphaHigh: 0.9, commitRevealEpochs: 2, cartelStakeShare: 0.25, epochs: 20,
};

const indices = Array.from({ length: 12 }, (_, j) => j);
const stakeUnits = 1e12;
const honest = [0, 1, 2, 3, 4, 5];
const cartel = [6, 7];
const legacy = { sybil: 'sybil-split', collusion: 'stake-collusion' };
const sybilCycle = [1, 0.82, 0.5, 0.23, 0.02];

function parameters(input) {
  const requested = input.attack ?? 'weight-copy';
  const attack = Object.hasOwn(legacy, requested) ? legacy[requested] : requested;
  if (attack !== 'baseline' && !Object.hasOwn(PLAYBOOKS, attack)) throw new RangeError('Unknown attack');
  const share = input.cartelStakeShare ?? input.copierStakePct ?? PLAYBOOKS[attack]?.stake ?? 0;
  const p = {
    attack, liquidAlpha: input.liquidAlpha ?? true, kappa: input.kappa ?? LAB_DEFAULTS.kappa,
    rho: input.rho ?? LAB_DEFAULTS.rho, alphaLow: input.alphaLow ?? LAB_DEFAULTS.alphaLow,
    alphaHigh: input.alphaHigh ?? LAB_DEFAULTS.alphaHigh, commitRevealEpochs: input.commitRevealEpochs ?? LAB_DEFAULTS.commitRevealEpochs,
    cartelStakeShare: attack === 'baseline' ? 0 : share, epochs: input.epochs ?? LAB_DEFAULTS.epochs,
  };
  if (typeof p.liquidAlpha !== 'boolean') throw new TypeError('liquidAlpha must be boolean');
  inRange(p.cartelStakeShare, 'cartelStakeShare', 0, 0.99);
  p.cartelStakeShare = Math.round(p.cartelStakeShare * stakeUnits) / stakeUnits;
  inRange(p.epochs, 'epochs', 1, 500, true);
  inRange(p.commitRevealEpochs, 'commitRevealEpochs', 0, 50, true);
  inRange(p.kappa, 'kappa', Number.MIN_VALUE, 1);
  inRange(p.rho, 'rho', 0, 100);
  inRange(p.alphaLow, 'alphaLow', 0, 1);
  inRange(p.alphaHigh, 'alphaHigh', p.alphaLow, 1);
  return { ...p, copierStakePct: p.cartelStakeShare };
}

// V8 versions may differ by an ulp in sin/cos. Quantize the synthetic
// observations at generation time, never the gate comparison or checksum.
const sample = value => Math.round(value * 1e10) / 1e10;

// Common, deterministic information stream for both arms. t < 0 is an
// attack-free prehistory. No PRNG state or private future weights are shared.
function observations(t, attack) {
  const quality = indices.map(j => {
    const rotating = (1 + Math.sin(t * 0.79 + j * 1.51 + 0.42 * Math.sin(t * 0.58 + j))) / 2;
    let q = 0.045 + rotating ** 3 * (1.2 + 0.5 * Math.cos(j * 0.73 + t * 0.26));
    if (attack === 'epoch-oscillation') q = (t + j) % 2 === 0 ? q + 1.1 : 0.06 + 0.08 * q;
    if (attack === 'sybil-split' && j >= 9) q = t < 0 ? 0 : sybilCycle[t % sybilCycle.length];
    if (attack === 'stake-collusion' && j === 11) q = 0.012;
    if (attack === 'dead-axon-zombie' && j >= 10) q = 0;
    return q;
  });
  return honest.map(i => normalizeVector(quality.map((q, j) => {
    const cached = attack === 'dead-axon-zombie' && j >= 10 && t >= 0 && i < 3;
    return sample((cached ? 0.94 : q) * (1 + 0.16 * Math.sin(j * 2.1 + i * 3.75 + t * 0.57)));
  })));
}

const averageRow = rows => indices.map(j => mean(rows.map(row => row[j])));

function commit(t, delay, attack) {
  const rows = observations(t, attack);
  const scores = averageRow(rows);
  const active = t >= 0 && attack !== 'baseline';
  let reference = scores;
  if (active && attack === 'weight-copy') reference = averageRow(observations(t - delay - 1, attack));
  const extra = cartel.map(i => {
    if (!active) return scores;
    if (attack === 'stake-collusion') return indices.map(j => j === 11 ? 0.88 : 0.12 / 11);
    if (attack === 'epoch-oscillation') {
      return normalizeVector(indices.map(j => (j + t) % 2 === 0 ? 0.02 : 1));
    }
    if (attack === 'sybil-split') return normalizeVector(scores.map((v, j) => j >= 9 ? 0.36 : v));
    if (attack === 'dead-axon-zombie') return normalizeVector(scores.map((v, j) => j >= 10 ? 0.6 : v));
    return normalizeVector(reference.map((v, j) => v * sample(1 + 0.018 * Math.sin(j + i + t))));
  });
  return {
    t, weights: [...rows, ...extra],
    copierCosine: active && attack === 'weight-copy' ? cosineSimilarity(extra[0], reference) : 0,
  };
}

function attackedMiners(attack) {
  if (attack === 'sybil-split') return [9, 10, 11];
  if (attack === 'stake-collusion') return [11];
  if (attack === 'dead-axon-zombie') {
    const sockets = indices.map(j => ({ ip: `192.0.2.${Math.min(j, 10) + 1}`, port: 8091, ageBlocks: j >= 10 ? 990 : 10 }));
    return inspectAxons(sockets, 360).filter(a => a.duplicate && a.stale).map(a => a.uid);
  }
  return [];
}

function summarize(history) {
  const avg = field => mean(history.map(row => row[field]));
  return {
    attackerDividendPct: avg('attackerDividendPct'), honestYieldRetentionPct: avg('honestYieldRetentionPct'),
    emissionLeakagePct: avg('emissionLeakagePct'), targetMinerIncentivePct: avg('targetMinerIncentivePct'),
  };
}

/** Commit at t, use only after t + delay. The attack starts at t = 0 in both arms. */
function replay(params, liquidAlpha, delay) {
  const { attack, epochs, cartelStakeShare: share } = params;
  const targets = attackedMiners(attack);
  // Integer stakes prevent a six-way division from moving a cartel across κ.
  const part = Math.round(share * stakeUnits);
  const stakes = attack === 'baseline' ? Array(8).fill(1) : [
    ...honest.map(() => stakeUnits - part), ...cartel.map(() => 3 * part),
  ];
  const pipeline = Array.from({ length: delay }, (_, i) => commit(i - delay, delay, attack));
  const history = [];
  let prevBonds = normalizeVector(stakes).map(s => indices.map(() => s));
  let prevMedian = null;
  let maxCopierCosine = 0;
  for (let t = 0; t < epochs; t++) {
    pipeline.push(commit(t, delay, attack));
    const revealed = pipeline.shift();
    let weights = revealed.weights;
    const split = attack === 'sybil-split';
    const age = t % sybilCycle.length;
    // A new UID owner cannot inherit weights committed for a previous owner.
    if (split && age === 0) prevBonds = prevBonds.map(row => row.map((b, j) => j >= 9 ? 0 : b));
    if (split && revealed.t < t - age) weights = weights.map(row => row.map((w, j) => j >= 9 ? 0 : w));
    const result = runYumaEpoch({ ...params, weights, stakes, liquidAlpha, prevBonds, prevMedian });
    prevBonds = result.bonds;
    prevMedian = result.clippedMedian;
    maxCopierCosine = Math.max(maxCopierCosine, revealed.copierCosine);
    const captured = attack === 'baseline' ? 0 : sum(cartel.map(i => result.dividends[i]));
    const target = sum(targets.map(j => result.incentives[j]));
    history.push({
      epoch: t + 1, committedEpoch: revealed.t + 1, attackerDividendPct: captured * 100,
      honestDividendPct: (1 - captured) * 100, honestYieldRetentionPct: 100 * (1 - captured) / (1 - share),
      avgHonestVtrust: mean(result.vtrust.slice(0, attack === 'baseline' ? 8 : 6)),
      avgAttackerVtrust: mean(result.vtrust.slice(6)), targetMinerIncentivePct: 100 * target,
      topMinerIncentivePct: 100 * Math.max(...result.incentives),
      emissionLeakagePct: 100 * (targets.length ? target : captured),
      targetCap: targets.length ? result.clippedMedian[targets[0]] : null,
      incentivesSum: sum(result.incentives), dividendsSum: sum(result.dividends),
    });
  }
  return {
    liquidAlpha, commitRevealEpochs: delay, maxCopierCosine, history, final: history.at(-1), mean: summarize(history),
  };
}

export function simulateAdversarialScenario(input = {}) {
  const params = parameters(input);
  const { attack, liquidAlpha, cartelStakeShare: share } = params;
  const baseline = replay(params, false, 0);
  const mitigated = replay(params, true, params.commitRevealEpochs);
  const selected = liquidAlpha ? mitigated : baseline;
  // Align by submission time, excluding the pre-attack queue and pending tail.
  // In particular, delayed onset is not a defense against a permanent majority.
  const matched = Math.max(0, params.epochs - params.commitRevealEpochs);
  const matchedBaseline = summarize(baseline.history.slice(0, matched));
  const matchedProtected = summarize(mitigated.history.slice(params.commitRevealEpochs));
  const delta = {
    dividendCapturePp: mitigated.mean.attackerDividendPct - baseline.mean.attackerDividendPct,
    honestYieldPp: mitigated.mean.honestYieldRetentionPct - baseline.mean.honestYieldRetentionPct,
    leakagePp: mitigated.mean.emissionLeakagePct - baseline.mean.emissionLeakagePct,
    finalLeakagePp: mitigated.final.emissionLeakagePct - baseline.final.emissionLeakagePct,
    matchedEpochs: matched,
    matchedLeakagePp: matched ? matchedProtected.emissionLeakagePct - matchedBaseline.emissionLeakagePct : null,
  };
  const pool = PLAYBOOKS[attack]?.pool ?? 'dividends';
  const breach = attack === 'stake-collusion' && selected.final.targetMinerIncentivePct > 50;
  const verdict = attack === 'baseline' ? 'HEALTHY' : breach ? 'CARTEL_BREACH'
    : !liquidAlpha ? 'UNPROTECTED' : delta.leakagePp >= -1e-9 ? 'NO_REDUCTION'
    : !matched ? 'AWAITING_REVEAL' : delta.matchedLeakagePp >= -1e-9 ? 'DELAY_ONLY'
    : delta.finalLeakagePp >= -1e-9 ? 'PARTIAL' : 'MITIGATED';
  const defenseSummary = `Mean exposed ${pool}: ${baseline.mean.emissionLeakagePct.toFixed(2)}% baseline, ${mitigated.mean.emissionLeakagePct.toFixed(2)}% protected. ${PLAYBOOKS[attack]?.description ?? 'Honest control.'}`;
  return {
    params, source: 'synthetic', pool, verdict, defenseSummary, baseline, mitigated, delta,
    history: selected.history, final: selected.final, maxCopierCosine: selected.maxCopierCosine,
    dividendCaptureRatio: share ? selected.final.attackerDividendPct / (100 * share) : 0,
  };
}
