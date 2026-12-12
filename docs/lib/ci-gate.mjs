import { auditSubnet, inRange, simulateAdversarialScenario } from './yuma-engine.mjs';
export * from './integrity.mjs';
export * from './formats.mjs';

export const VERSION = '2.0.0';
export const DEFAULT_POLICY = Object.freeze({
  min_nakamoto: 3, max_gini: 0.45, max_cosine_cluster: 2, min_vtrust: 0.75,
  max_duplicate_axon_pct: 15, max_dead_axon_pct: 12.5,
});
const aliases = {
  minNakamoto51: 'min_nakamoto', maxStakeGini: 'max_gini', minVtrust: 'min_vtrust',
  maxCosineCluster: 'max_cosine_cluster', maxDuplicateAxonPct: 'max_duplicate_axon_pct',
  minAvgVtrust: 'min_avg_vtrust', maxCopierStakePct: 'max_copier_stake_pct',
};

// Fields are policy key, label, metric, upper bound and integer constraint.
const rules = [
  ['min_nakamoto', 'Nakamoto 51%', 'nakamoto51', 128, true],
  ['max_gini', 'Stake Gini', 'stakeGini', 1],
  ['max_cosine_cluster', 'Largest cosine cluster', 'maxCosineCluster', 128, true],
  ['min_vtrust', 'Minimum validator trust', 'minVtrust', 1],
  ['max_duplicate_axon_pct', 'Duplicate axons (%)', 'duplicateAxonPct', 100],
  ['max_dead_axon_pct', 'Stale axons (%)', 'deadAxonPct', 100],
  ['min_avg_vtrust', 'Mean validator trust', 'avgVtrust', 1],
  ['max_copier_stake_pct', 'Clustered stake (%)', 'copierStakePct', 100],
];

function check(id, label, actual, limit) {
  const minimum = id.startsWith('min_');
  const op = minimum ? '>=' : '<=';
  const passed = Number.isFinite(actual) && (minimum ? actual >= limit : actual <= limit);
  return { id, label, actual, threshold: `${op} ${limit}`, limit, op, passed };
}

function verdict(kind, name, source, policy, checks) {
  const passed = checks.every(c => c.passed);
  return {
    version: VERSION, kind, name, source, passed, exitCode: passed ? 0 : 1,
    status: passed ? 'PASS' : 'FAIL', policy, checks,
  };
}

export function evaluateCiGate(netuid = 1, overrides = {}) {
  const policy = { ...DEFAULT_POLICY };
  for (const [rawKey, value] of Object.entries(overrides)) {
    const id = Object.hasOwn(aliases, rawKey) ? aliases[rawKey] : rawKey;
    const rule = rules.find(([key]) => key === id);
    if (!rule) throw new RangeError(`Unknown policy field ${rawKey}`);
    policy[id] = inRange(value, id, 0, rule[3], rule[4]);
  }
  const audit = auditSubnet(netuid);
  const checks = rules.filter(([key]) => Object.hasOwn(policy, key))
    .map(([id, label, metric]) => check(id, label, audit.metrics[metric], policy[id]));
  checks.push(check('max_unallocated_pools', 'Unallocated miner pools', Number(audit.noConsensus), 0));
  return {
    ...verdict('audit', audit.name, audit.network, policy, checks),
    netuid: audit.netuid, network: audit.network, audit,
  };
}

export function evaluateSimulationGate(params = {}, { max_leakage = 50 } = {}) {
  inRange(max_leakage, 'max_leakage', 0, 100);
  const sim = simulateAdversarialScenario(params);
  const selected = sim.params.liquidAlpha ? sim.mitigated : sim.baseline;
  const history = [...sim.baseline.history, ...sim.mitigated.history];
  const deviation = field => Math.max(...history.map(row => Math.abs(row[field] - 1)));
  const checks = [
    check('max_incentive_error', 'Incentive conservation error', deviation('incentivesSum'), 1e-9),
    check('max_dividend_error', 'Dividend conservation error', deviation('dividendsSum'), 1e-9),
    check('max_leakage', `Mean exposed ${sim.pool} (%)`, selected.mean.emissionLeakagePct, max_leakage),
    check('max_final_leakage', `Final exposed ${sim.pool} (%)`, selected.final.emissionLeakagePct, max_leakage),
  ];
  return {
    ...sim, ...verdict('sim', sim.params.attack, sim.source, { max_leakage }, checks),
  };
}
