import { PLAYBOOKS, LAB_DEFAULTS, simulateAdversarialScenario } from './lib/engine.mjs';
import { drawReplay } from './charts.js';
import { el, all, pct, pp, tone, icon, stat, pressed, tag, copy } from './ui.js';

const controls = [
  ['kappa', 'Clipping threshold', 'κ', 0.25, 0.85, 0.01],
  ['rho', 'Sigmoid steepness', 'ρ', 0, 30, 1],
  ['alphaLow', 'Alpha low', 'αₗ', 0, 1, 0.01],
  ['alphaHigh', 'Alpha high', 'αₕ', 0, 1, 0.01],
  ['commitRevealEpochs', 'Commit–reveal', '', 0, 8, 1],
  ['cartelStakeShare', 'Cartel stake', '', 0.05, 0.85, 0.01],
];
const titles = {
  attackerDividendPct: 'Cartel dividends', honestYieldRetentionPct: 'Honest yield retention', emissionLeakagePct: 'Emission leakage',
};
const symbols = ['copy', 'users', 'network', 'wave', 'radio'];
const outcomes = {
  MITIGATED: ['Mitigated', 'pass'], PARTIAL: ['Partial reduction', 'warn'], DELAY_ONLY: ['Delay only', 'warn'],
  NO_REDUCTION: ['No reduction', 'fail'], CARTEL_BREACH: ['Cartel breach', 'fail'],
};
let params = { ...LAB_DEFAULTS, attack: 'weight-copy' };
let sim, metric = 'attackerDividendPct';

export function resizeLab() {
  if (sim) drawReplay(el('simChartSvg'), sim, metric);
}

export function renderLab() {
  const playbook = PLAYBOOKS[params.attack];
  sim = simulateAdversarialScenario(params);
  pressed('#playbooks button', 'attack', params.attack);
  pressed('#metricTabs button', 'metric', metric);
  for (const [id, , , min, max] of controls) {
    const slider = el(id), value = params[id];
    slider.value = value;
    slider.style.setProperty('--fill', ((value - min) / (max - min)) * 100 + '%');
    el(id + 'Value').value = id === 'cartelStakeShare' ? Math.round(value * 100) + '%' :
      id === 'commitRevealEpochs' ? value + (value === 1 ? ' epoch' : ' epochs') : id === 'rho' ? value : value.toFixed(2);
  }
  el('chartTitle').textContent = titles[metric];
  resizeLab();
  const a = sim.baseline.mean[metric], b = sim.mitigated.mean[metric];
  const higher = metric === 'honestYieldRetentionPct';
  const change = b - a, aligned = sim.delta.matchedLeakagePp;
  el('simStats').innerHTML = stat('Baseline mean', pct(a)) + stat('Protected mean', pct(b), 'cyan')
    + stat('Mean change', pp(change), tone(higher ? change : -change))
    + (higher ? stat('Cartel capture Δ', pp(sim.delta.dividendCapturePp), tone(-sim.delta.dividendCapturePp))
      : stat('Honest yield Δ', pp(sim.delta.honestYieldPp), tone(sim.delta.honestYieldPp)));
  const [label, severity] = outcomes[sim.verdict];
  el('outcome').innerHTML = `<div class="outcome-title">${tag(label, severity)} <strong>20-epoch exposure</strong>
    <span class="mono">${pct(sim.baseline.mean.emissionLeakagePct)} → ${pct(sim.mitigated.mean.emissionLeakagePct)}</span></div>
    <p>${playbook.description}</p>
    <div class="outcome-data"><span>Matched leakage Δ <strong>${pp(aligned)}</strong></span>
    <span>Epoch 20 leakage <strong>${pct(sim.mitigated.final.emissionLeakagePct)}</strong></span>
    <span>ΣI / ΣD <strong>${sim.final.incentivesSum.toFixed(2)} / ${sim.final.dividendsSum.toFixed(2)}</strong></span></div>`;
  el('simNote').innerHTML = icon('info', 16) + `<span>Exposure measures the share of ${sim.pool} paid to the modeled group. Matched Δ compares the same ${sim.delta.matchedEpochs} submissions. Honest yield is relative to honest stake and can exceed 100%.</span>`;
}

export function initLab() {
  el('playbooks').innerHTML = Object.entries(PLAYBOOKS).map(([key, playbook], i) =>
    `<button data-attack="${key}">${icon(symbols[i], 18)}${playbook.name}</button>`).join('');
  el('sliders').innerHTML = controls.map(([id, label, symbol, min, max, step]) =>
    `<div class="slider"><label for="${id}"><span>${label} <b>${symbol}</b></span><output id="${id}Value" for="${id}"></output></label>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}"></div>`).join('');
  el('sliders').oninput = e => {
    const id = e.target.id;
    params[id] = Number(e.target.value);
    if (id === 'alphaLow') params.alphaHigh = Math.max(params.alphaHigh, params.alphaLow);
    if (id === 'alphaHigh') params.alphaLow = Math.min(params.alphaLow, params.alphaHigh);
    renderLab();
  };
  all('#playbooks button').forEach(btn => {
    btn.onclick = () => {
      const attack = btn.dataset.attack;
      params = { ...params, attack, cartelStakeShare: PLAYBOOKS[attack].stake };
      metric = PLAYBOOKS[attack].pool === 'incentives' ? 'emissionLeakagePct' : 'attackerDividendPct';
      renderLab();
    };
  });
  all('#metricTabs button').forEach(btn => {
    btn.onclick = () => { metric = btn.dataset.metric; renderLab(); };
  });
  el('resetLab').onclick = () => {
    params = { ...LAB_DEFAULTS, attack: 'weight-copy' };
    metric = 'attackerDividendPct';
    renderLab();
  };
  el('copySim').onclick = () => {
    const command = 'node bin/taopulse.mjs sim ' + Object.entries(params).map(([key, value]) =>
      `--${key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())} ${value}`).join(' ');
    copy(command, 'Replay command copied');
  };
}
