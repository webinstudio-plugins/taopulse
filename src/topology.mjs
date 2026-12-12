import { VERIFIED_CHAIN_SNAPSHOTS } from './live-snapshot.mjs';
import { runYumaEpoch } from './epoch.mjs';
import {
  computeGini, computeHHI, computeNakamoto, detectWeightCopying, inRange, lorenzCurve, mean, normalizeVector, sum,
} from './metrics.mjs';

const calibration = VERIFIED_CHAIN_SNAPSHOTS.finney;
export const VISIBLE_NETUIDS = [1, 19, 8, 18, 9, 999];

export function createPrng(seed = 42) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function profile(netuid, name, stakes, mirrors, duplicateCount, staleCount, spread) {
  const params = calibration.calibration[netuid];
  return {
    netuid, name, network: 'synthetic', category: 'Deterministic subnet stress topology',
    calibration: params ? { ...params, blockNumber: calibration.blockNumber, blockHash: calibration.blockHash } : null,
    tempo: params?.tempo ?? 100, kappa: params ? params.kappaU16 / 65535 : 0.5,
    validators: stakes.map((stake, uid) => ({ uid, label: `V${uid}`, stake })),
    minersCount: 16, mirrors, duplicateCount, staleCount, spread,
  };
}

// Only κ and tempo come from Finney. All participants and conditions are fixtures.
export const SUBNET_PROFILES = {
  1: profile(1, 'SN1 Text', [142, 118, 94, 86, 69, 54, 46, 38], [], 0, 0, 1),
  19: profile(19, 'SN19 Vision', [185, 98, 91, 76, 64, 42, 31, 19], [1, 2, 3], 1, 1, 1.4),
  8: profile(8, 'SN8 Proprietary Trading', [135, 109, 62, 59, 78, 67, 44, 36], [2, 3], 1, 1, 1.16),
  18: profile(18, 'SN18 Cortex', [120, 112, 106, 94, 79, 66, 59, 52], [], 0, 1, 0.85),
  9: profile(9, 'SN9 Pretraining', [164, 120, 85, 70, 58, 50, 48, 22], [], 0, 0, 0.9),
  999: profile(999, 'Vulnerable Custom SN-Test', [400, 140, 110, 42, 31, 22, 14, 9], [1, 2, 3, 4], 4, 4, 1.64),
  64: profile(64, 'SN64 Chutes', [121, 112, 99, 89, 78, 64, 55, 48], [], 0, 0, 0.85),
};

export function buildSubnetSnapshot(netuid = 1) {
  if (!Object.hasOwn(SUBNET_PROFILES, netuid)) throw new RangeError('Unknown subnet profile');
  const p = SUBNET_PROFILES[netuid];
  const random = createPrng(1000 + p.netuid * 37);
  const base = Array.from({ length: p.minersCount }, (_, j) => 0.04 + 0.96 * Math.exp(-0.18 * j));
  const weights = p.validators.map(() => normalizeVector(base.map(q => q * (1 + p.spread * (random() - 0.5)))));
  for (const idx of p.mirrors) {
    weights[idx] = normalizeVector(weights[0].map(w => w * (0.94 + random() * 0.12)));
  }
  const axons = base.map((_, uid) => ({
    ip: `192.0.2.${uid > 0 && uid <= p.duplicateCount ? 1 : uid + 1}`, port: 8091,
    ageBlocks: uid >= p.minersCount - p.staleCount ? p.tempo * 3 + uid : Math.floor(random() * p.tempo),
  }));
  return { ...p, stakes: p.validators.map(v => v.stake), weights, axons };
}

// Use exact dotted quads and canonical IPv6, so equivalent spellings cannot
// split a single socket across several duplicate groups.
function canonicalIp(ip) {
  if (typeof ip !== 'string' || !/^[\da-f.:]{2,45}$/i.test(ip)) throw new TypeError('Invalid axon IP');
  if (ip.includes(':')) {
    try { return new URL('https://[' + ip + ']/').hostname.slice(1, -1); }
    catch { throw new TypeError('Invalid axon IPv6 address'); }
  }
  const octets = ip.split('.');
  if (octets.length !== 4 || octets.some(n => !/^(0|[1-9]\d{0,2})$/.test(n) || Number(n) > 255)) {
    throw new TypeError('Invalid axon IPv4 address');
  }
  return ip;
}

/** Offline, numeric CI input. Do not echo user-provided labels or endpoints in exported packets. */
export function importTopology(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Expected a topology object');
  const { stakes, weights, axons, tempo, netuid, kappa = 0.5 } = input;
  inRange(netuid, 'netuid', 0, 65535, true);
  inRange(tempo, 'tempo', 1, 65535, true);
  inRange(kappa, 'kappa', Number.MIN_VALUE, 1);
  if (!Array.isArray(stakes) || !Array.isArray(weights) || !Array.isArray(axons)) throw new Error('Provide stakes, weights and axons');
  inRange(stakes.length, 'validator count', 1, 128, true);
  inRange(axons.length, 'miner count', 1, 4096, true);
  if (weights.length !== stakes.length || weights.some(row => !Array.isArray(row) || row.length !== axons.length)) {
    throw new RangeError('Expected one weight per validator and miner');
  }
  const sockets = axons.map(axon => {
    const ip = canonicalIp(axon?.ip);
    inRange(axon.port, 'port', 1, 65535, true);
    inRange(axon.ageBlocks, 'ageBlocks', 0, Number.MAX_SAFE_INTEGER, true);
    return { ip, port: axon.port, ageBlocks: axon.ageBlocks };
  });
  return {
    netuid, name: `SN${netuid} local input`, category: 'User-supplied topology', network: 'offline-input',
    calibration: null, stakes, weights, tempo, kappa, axons: sockets, minersCount: axons.length,
    validators: stakes.map((stake, uid) => ({ uid, label: `V${uid}`, stake })),
  };
}

/** A duplicate flags every UID sharing a socket. Stale means older than two full tempos. */
export function inspectAxons(axons, tempo) {
  const keys = axons.map(a => `${a.ip.toLowerCase()}|${a.port}`);
  const counts = new Map();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return axons.map(({ ageBlocks }, uid) => ({
    uid, ageBlocks, duplicate: counts.get(keys[uid]) > 1, stale: ageBlocks > 2 * tempo,
  }));
}

export function auditSubnet(netuid = 1, options = {}) {
  const p = typeof netuid === 'object' ? importTopology(netuid) : buildSubnetSnapshot(netuid);
  const kappa = options.kappa ?? p.kappa;
  const epoch = runYumaEpoch({ stakes: p.stakes, weights: p.weights, kappa, rho: options.rho ?? 10 });
  const report = detectWeightCopying(epoch.normalizedWeights, p.validators);
  const clustered = new Set(report.clusters.flatMap(c => c.members));
  const cliff = 0.4 / p.minersCount;
  const miners = inspectAxons(p.axons, p.tempo).map((axon, j) => ({
    ...axon, incentive: epoch.incentives[j], serverTrust: epoch.serverTrust[j], consensus: epoch.consensus[j],
    deregRisk: epoch.incentives[j] < cliff, gap: epoch.incentives[j] - cliff,
  })).sort((a, b) => a.incentive - b.incentive || a.uid - b.uid);
  return {
    netuid: p.netuid, name: p.name, category: p.category, network: p.network, calibration: p.calibration,
    kappa, tempo: p.tempo, cliff, noConsensus: epoch.noConsensus,
    validators: p.validators.map((v, i) => ({
      ...v, stakeShare: epoch.normalizedStakes[i], vtrust: epoch.vtrust[i],
      dividendShare: epoch.dividends[i], inCluster: clustered.has(i),
    })),
    metrics: {
      stakeGini: computeGini(p.stakes), incentiveGini: computeGini(epoch.incentives),
      nakamoto51: computeNakamoto(p.stakes), nakamoto33: computeNakamoto(p.stakes, 0.33), hhi: computeHHI(p.stakes),
      avgVtrust: mean(epoch.vtrust), minVtrust: Math.min(...epoch.vtrust),
      copierClusterAlerts: report.alerts.length, maxCosineCluster: Math.max(0, ...report.clusters.map(c => c.members.length)),
      copierStakePct: 100 * sum(report.clusters.map(c => c.stakeShare)),
      duplicateAxonPct: 100 * miners.filter(m => m.duplicate).length / miners.length,
      deadAxonPct: 100 * miners.filter(m => m.stale).length / miners.length,
      emissionLeakagePct: 100 * sum(miners.filter(m => m.duplicate || m.stale).map(m => m.incentive)),
      deregCliffCount: miners.filter(m => m.deregRisk).length,
    },
    lorenz: lorenzCurve(p.stakes), similarityMatrix: report.matrix, similarityAlerts: report.alerts,
    clusters: report.clusters, miners,
  };
}
