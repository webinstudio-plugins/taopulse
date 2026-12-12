import { auditSubnet, COSINE_LIMIT } from './lib/engine.mjs';
import { drawLorenz, heatColor, heatmapSvg } from './charts.js';
import { el, all, fmt, pct, pp, stat, tag } from './ui.js';

let audit, showAll = false;

export function showValidators(state) {
  const profile = auditSubnet(state.netuid);
  el('validatorsTitle').textContent = profile.name;
  const origin = profile.calibration ? 'Finney calibration at #' + fmt(profile.calibration.blockNumber) : 'Custom settings';
  el('calibration').textContent = `Synthetic topology · ${origin} · κ ${profile.kappa.toFixed(5)} · ${fmt(profile.tempo)} blocks per tempo`;
  el('validatorRows').innerHTML = profile.validators.map(v => {
    const matches = profile.similarityAlerts.filter(a => a.valA === v.uid || a.valB === v.uid).length;
    return `<tr><td>${v.label}</td><td>${pct(100 * v.stakeShare)}</td>
      <td class="${v.vtrust < state.policy.min_vtrust ? 'crimson' : ''}">${v.vtrust.toFixed(4)}</td>
      <td>${pct(100 * v.dividendShare)}</td><td class="${matches ? 'crimson' : 'dim'}">${matches}</td></tr>`;
  }).join('');
  el('validatorNote').textContent = `Red values flag trust below ${state.policy.min_vtrust} or a pair above ${COSINE_LIMIT} cosine. Each pair appears for both validators.`;
  el('validatorsDialog').showModal();
}

function inspect(state, focus = false) {
  const [i, j] = state.pair;
  const cos = audit.similarityMatrix[i][j];
  const flagged = i !== j && cos > COSINE_LIMIT;
  const share = audit.validators[i].stakeShare + (i === j ? 0 : audit.validators[j].stakeShare);
  all('#heatmapSvg .cell').forEach(cell => {
    const selected = cell.dataset.pair === state.pair.join(',');
    cell.setAttribute('aria-pressed', String(selected));
    cell.setAttribute('tabindex', selected ? '0' : '-1');
    if (selected && focus) cell.focus({ preventScroll: true });
  });
  el('pairInspector').innerHTML = stat('Selected pair', `V${i} ↔ V${j}`) +
    stat('Cosine', cos.toFixed(5), flagged ? 'crimson' : 'cyan') + stat('Combined stake', pct(share * 100));
}

function minerTable() {
  const count = audit.metrics.deregCliffCount;
  el('toggleMiners').textContent = showAll ? 'Show risk only' : `All ${audit.miners.length} UIDs`;
  el('toggleMiners').setAttribute('aria-expanded', String(showAll));
  el('cliffNote').textContent = `${count} UIDs below ${pct(audit.cliff * 100)} incentive · Age in blocks · Δ in percentage points`;
  el('cliffRows').innerHTML = audit.miners.filter(m => showAll || m.deregRisk).map(m =>
    `<tr><td>${m.uid}</td><td>${pct(m.incentive * 100)}</td>
      <td class="${m.deregRisk ? 'amber' : 'dim'}">${pp(m.gap * 100).replace(' pp', '')}</td>
      <td>${m.ageBlocks}</td><td>${m.stale ? tag('Stale', 'fail') : m.duplicate ? tag('Duplicate', 'fail') :
        m.deregRisk ? tag('Cliff', 'warn') : tag('Clear', 'pass')}</td></tr>`).join('');
}

export function renderForensics(state) {
  const changed = audit?.netuid !== state.netuid;
  if (changed) showAll = false;
  audit = auditSubnet(state.netuid);
  const m = audit.metrics;
  el('forensicProfile').value = state.netuid;
  el('pairBadge').innerHTML = tag(`${m.copierClusterAlerts} flagged pairs`, m.copierClusterAlerts ? 'fail' : 'pass');
  el('heatmapSvg').innerHTML = heatmapSvg(audit, el('heatmapSvg').clientWidth < 425);
  el('heatScale').innerHTML = Array.from({ length: 6 }, (_, i) =>
    `<i style="background:${heatColor(0.70 + 0.057 * i)}"></i>`).join('');
  const first = audit.similarityAlerts[0];
  state.pair ??= first ? [first.valA, first.valB] : [0, 1];
  inspect(state);
  el('stakeStats').innerHTML = stat('Gini', m.stakeGini.toFixed(3)) + stat('Nakamoto 51%', m.nakamoto51) +
    stat('Nakamoto 33%', m.nakamoto33) + stat('HHI', m.hhi.toFixed(4));
  minerTable();
  drawLorenz(el('lorenzSvg'), audit.lorenz);
}

export function initForensics(state) {
  el('viewValidators').onclick = () => showValidators(state);
  el('toggleMiners').onclick = () => {
    showAll = !showAll;
    minerTable();
    drawLorenz(el('lorenzSvg'), audit.lorenz);
  };
  el('heatmapSvg').onclick = event => {
    const cell = event.target.closest('.cell');
    if (!cell) return;
    state.pair = cell.dataset.pair.split(',').map(Number);
    inspect(state, true);
  };
  el('heatmapSvg').onkeydown = event => {
    const offset = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[event.key];
    if (!offset) return;
    event.preventDefault();
    state.pair = state.pair.map((v, i) => Math.max(0, Math.min(audit.validators.length - 1, v + offset[i])));
    inspect(state, true);
  };
}
