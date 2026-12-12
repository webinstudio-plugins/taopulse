import { DEFAULT_POLICY, FORMATS } from './ci-gate.mjs';

export const auditFlags = Object.keys(DEFAULT_POLICY).map(key => key.replaceAll('_', '-'));
export const simFlags = [
  'attack', 'liquid-alpha', 'kappa', 'rho', 'alpha-low', 'alpha-high', 'epochs', 'commit-reveal-epochs',
  'cartel-stake-share', 'copier-stake', 'max-leakage',
];

export function numeric(value, label) {
  if (typeof value !== 'string' || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value))) {
    throw new TypeError(`Expected numeric ${label}`);
  }
  return Number(value);
}

export function parsePolicy(values) {
  return Object.fromEntries(auditFlags.filter(k => values[k] !== undefined)
    .map(key => [key.replaceAll('-', '_'), numeric(values[key], key)]));
}

export function parseSimulation(values) {
  const params = {};
  if (values.attack !== undefined) params.attack = values.attack;
  if (values['liquid-alpha'] !== undefined) {
    const flag = values['liquid-alpha'].toLowerCase();
    if (!['true', 'false', 'on', 'off'].includes(flag)) throw new Error('Expected --liquid-alpha on or off');
    params.liquidAlpha = flag === 'true' || flag === 'on';
  }
  if ('copier-stake' in values && 'cartel-stake-share' in values) throw new Error('Provide one stake share');
  for (const flag of simFlags.slice(2)) {
    if (values[flag] === undefined || flag === 'max-leakage') continue;
    const key = flag === 'copier-stake' ? 'cartelStakeShare' : flag.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    params[key] = numeric(values[flag], flag);
  }
  const policy = values['max-leakage'] === undefined ? {} : { max_leakage: numeric(values['max-leakage'], 'max-leakage') };
  return [params, policy];
}

export function outputFormat(values, fallback) {
  if (values.json && values.format && values.format !== 'json') throw new Error('Choose either --json or --format');
  if (values.format !== undefined && !FORMATS.includes(values.format)) throw new Error(`Expected --format ${FORMATS.join('|')}`);
  return values.json ? 'json' : values.format ?? fallback;
}
