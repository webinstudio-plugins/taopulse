/**
 * TaoPulse CI Invariant Gate
 * Evaluates subnet health & security invariants for GitHub Actions / PR checks.
 */

import { auditSubnet } from './yuma-engine.mjs';

export const DEFAULT_POLICY = {
  maxStakeGini: 0.45,
  minNakamoto51: 3,
  minAvgVtrust: 0.90,
  maxCopierStakePct: 15.0,
  maxDuplicateAxonPct: 15.0,
};

/**
 * Evaluate a subnet audit against CI security invariants.
 * @param {number} netuid
 * @param {Partial<typeof DEFAULT_POLICY>} [policyOverrides]
 */
export function evaluateCiGate(netuid = 1, policyOverrides = {}) {
  const policy = { ...DEFAULT_POLICY, ...policyOverrides };
  const audit = auditSubnet(netuid);
  const m = audit.metrics;

  const checks = [
    {
      id: 'max-stake-gini',
      label: 'Max Stake Gini Coefficient',
      actual: m.stakeGini,
      threshold: `<= ${policy.maxStakeGini}`,
      passed: m.stakeGini <= policy.maxStakeGini,
    },
    {
      id: 'min-nakamoto-51',
      label: 'Min Nakamoto 51% Validators',
      actual: m.nakamoto51,
      threshold: `>= ${policy.minNakamoto51}`,
      passed: m.nakamoto51 >= policy.minNakamoto51,
    },
    {
      id: 'min-avg-vtrust',
      label: 'Min Mean Validator vTrust',
      actual: m.avgVtrust,
      threshold: `>= ${policy.minAvgVtrust}`,
      passed: m.avgVtrust >= policy.minAvgVtrust,
    },
    {
      id: 'max-copier-stake',
      label: 'Max Weight-Copier Stake (%)',
      actual: m.copierStakePct,
      threshold: `<= ${policy.maxCopierStakePct}%`,
      passed: m.copierStakePct <= policy.maxCopierStakePct,
    },
    {
      id: 'max-dup-axon',
      label: 'Max Duplicate Axon Endpoints (%)',
      actual: m.duplicateAxonPct,
      threshold: `<= ${policy.maxDuplicateAxonPct}%`,
      passed: m.duplicateAxonPct <= policy.maxDuplicateAxonPct,
    },
  ];

  const passed = checks.every((c) => c.passed);

  return {
    passed,
    exitCode: passed ? 0 : 1,
    status: passed ? 'PASS' : 'FAIL',
    netuid: audit.netuid,
    name: audit.name,
    network: audit.network,
    policy,
    checks,
    audit,
    generatedAt: new Date().toISOString(),
  };
}
