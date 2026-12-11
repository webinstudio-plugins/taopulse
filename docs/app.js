import { evaluateCiGate, simulateAdversarialScenario } from './lib/engine.mjs';
import { probeChainInBrowser, VERIFIED_CHAIN_SNAPSHOTS } from './lib/live-snapshot.mjs';

const state = {
  network: 'finney',
  netuid: 1,
  attack: 'weight-copy',
  liquidAlpha: true,
  kappa: 0.5,
  copierStakePct: 0.25,
  chainData: VERIFIED_CHAIN_SNAPSHOTS.finney,
  gateData: null,
  simData: null,
};

const el = (id) => document.getElementById(id);

function renderChainHeader(data) {
  state.chainData = data;
  el('chainSourceBadge').textContent = data.source === 'live-rpc' ? 'LIVE RPC' : 'VERIFIED SNAPSHOT';
  el('chainBlock').textContent = `Block #${Number(data.blockNumber || 0).toLocaleString('en-US')}`;
  el('chainSubnets').textContent = `${data.activeSubnetsCount ?? 137} Subnets`;
  el('chainPeers').textContent = `${data.peers ?? 0} Peers`;
  el('chainMetaLine').textContent = `Chain: ${data.chain} (${data.specName} v${data.specVersion ?? 502}) • ${data.endpoint} • ${data.capturedAt}`;
  el('footerTimestamp').textContent = `Latest Block #${Number(data.blockNumber || 0).toLocaleString('en-US')} (${data.source})`;
}

async function handleProbeRpc() {
  const btn = el('probeRpcBtn');
  btn.disabled = true;
  btn.textContent = 'Probing...';
  try {
    const data = await probeChainInBrowser(state.network);
    renderChainHeader(data);
  } finally {
    btn.disabled = false;
    btn.textContent = state.network === 'finney' ? 'Probe Finney RPC' : 'Probe Testnet RPC';
  }
}

function renderAuditPanels() {
  const gate = evaluateCiGate(state.netuid);
  state.gateData = gate;
  const { audit } = gate;
  const m = audit.metrics;

  // Panel 1 KPIs
  el('kpiGini').textContent = m.stakeGini.toFixed(3);
  el('kpiGiniNote').textContent = m.stakeGini <= 0.45 ? 'Healthy stake spread' : 'High whale concentration';
  el('kpiNakamoto').textContent = `${m.nakamoto51} vals`;
  el('kpiVtrust').textContent = m.avgVtrust.toFixed(3);
  el('kpiVtrustMin').textContent = `Min vTrust: ${m.minVtrust.toFixed(3)}`;
  el('kpiCopyAlerts').textContent = `${m.copierClusterAlerts} pairs`;
  el('kpiCopyStake').textContent = `Copier stake: ${m.copierStakePct}%`;
  el('kpiCliff').textContent = `${m.deregCliffCount} UIDs`;
  el('kpiAxonHygiene').textContent = `Dup: ${m.duplicateAxonPct}% | Dead: ${m.deadAxonPct}%`;

  // Validator Table
  const tbody = el('validatorTableBody');
  tbody.innerHTML = audit.validators
    .map((v) => {
      const statusBadge = v.isSuspectedCopier
        ? '<span class="pill pill-fail">COPIER RISK</span>'
        : v.vtrust < 0.9
          ? '<span class="pill pill-warn">CLIPPED</span>'
          : '<span class="pill pill-pass">HONEST</span>';
      return `<tr>
        <td class="mono">${v.uid}</td>
        <td>${v.label}</td>
        <td class="num mono">${(v.stakeShare * 100).toFixed(1)}%</td>
        <td class="num mono">${v.vtrust.toFixed(4)}</td>
        <td class="num mono">${(v.dividendShare * 100).toFixed(1)}%</td>
        <td>${statusBadge}</td>
      </tr>`;
    })
    .join('');

  // Panel 2: Cosine Similarity Heatmap
  renderHeatmap(audit);

  // Panel 4: CI Gate Policy Checker
  const badge = el('ciOverallBadge');
  badge.textContent = `${gate.status} (exit ${gate.exitCode})`;
  badge.className = `pill ${gate.passed ? 'pill-pass' : 'pill-fail'}`;

  el('ciChecklist').innerHTML = gate.checks
    .map(
      (c) => `<div class="ci-row">
        <div>
          <strong>${c.label}</strong>
          <div class="muted mono">Threshold ${c.threshold}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="mono"><strong>${c.actual}</strong></span>
          <span class="pill ${c.passed ? 'pill-pass' : 'pill-fail'}">${c.passed ? 'PASS' : 'FAIL'}</span>
        </div>
      </div>`
    )
    .join('');

  el('cliPreview').textContent = `node bin/taopulse.mjs audit --netuid ${state.netuid}   # returns exit ${gate.exitCode} (${gate.status})`;
}

function similarityColor(sim, isSelf) {
  if (isSelf) return '#0f172a';
  if (sim >= 0.985) return '#dc2626';
  const norm = Math.max(0, Math.min(1, (sim - 0.75) / 0.235));
  const r = Math.round(224 - norm * 200);
  const g = Math.round(242 - norm * 105);
  const b = Math.round(254 - norm * 75);
  return `rgb(${r}, ${g}, ${b})`;
}

function renderHeatmap(audit) {
  const svg = el('heatmapSvg');
  const mat = audit.similarityMatrix;
  const n = mat.length;
  const pad = 34;
  const size = (360 - pad - 12) / n;

  const badge = el('heatmapAlertCount');
  badge.textContent = `${audit.similarityAlerts.length} Cartel Pairs`;
  badge.className = `pill ${audit.similarityAlerts.length > 0 ? 'pill-fail' : 'pill-pass'}`;

  let html = '';
  for (let i = 0; i < n; i++) {
    html += `<text x="${pad + i * size + size / 2}" y="22" text-anchor="middle" font-size="11" font-family="monospace" fill="#475569">V${i}</text>`;
    html += `<text x="24" y="${pad + i * size + size / 2 + 4}" text-anchor="end" font-size="11" font-family="monospace" fill="#475569">V${i}</text>`;
    for (let j = 0; j < n; j++) {
      const sim = mat[i][j];
      const fill = similarityColor(sim, i === j);
      const alertStroke = i !== j && sim >= 0.985 ? 'stroke="#7f1d1d" stroke-width="1.8"' : 'stroke="#ffffff" stroke-width="1"';
      html += `<rect data-i="${i}" data-j="${j}" x="${pad + j * size}" y="${pad + i * size}" width="${size}" height="${size}" rx="3" fill="${fill}" ${alertStroke} style="cursor:pointer" />`;
    }
  }
  svg.innerHTML = html;

  svg.querySelectorAll('rect').forEach((rect) => {
    rect.addEventListener('click', () => {
      const i = Number(rect.dataset.i);
      const j = Number(rect.dataset.j);
      const valA = audit.validators[i];
      const valB = audit.validators[j];
      const sim = mat[i][j];
      const flagged = i !== j && sim >= 0.985;
      el('inspectorBody').innerHTML = `
        <div class="mono"><strong>V${i} (${valA.label}) &harr; V${j} (${valB.label})</strong></div>
        <div style="margin-top:4px;">Cosine Similarity: <strong class="mono">${sim.toFixed(5)}</strong> ${flagged ? '<span class="pill pill-fail">MIRRORED</span>' : '<span class="pill pill-pass">NORMAL</span>'}</div>
        <div style="margin-top:4px;">Combined Stake Share: <strong class="mono">${((valA.stakeShare + (i === j ? 0 : valB.stakeShare)) * 100).toFixed(1)}%</strong></div>
      `;
    });
  });

  const alertsList = el('similarityAlertsList');
  if (audit.similarityAlerts.length === 0) {
    alertsList.innerHTML = '<div class="pill pill-pass">No validator pairs exceed cosine 0.985</div>';
  } else {
    alertsList.innerHTML = audit.similarityAlerts
      .map(
        (a) => `<div class="alert-item mono">V${a.valA} (${a.labelA}) &harr; V${a.valB} (${a.labelB}): cos=${a.similarity} | stake=${(a.combinedStakeShare * 100).toFixed(1)}%</div>`
      )
      .join('');
  }
}

function renderSimulation() {
  const sim = simulateAdversarialScenario({
    attack: state.attack,
    liquidAlpha: state.liquidAlpha,
    kappa: state.kappa,
    copierStakePct: state.copierStakePct,
  });
  state.simData = sim;

  const badge = el('simVerdictBadge');
  badge.textContent = sim.verdict;
  const isSafe = ['HEALTHY', 'MITIGATED', 'CLIPPED_BY_KAPPA', 'NON_SYBIL_SAFE'].includes(sim.verdict);
  badge.className = `pill ${isSafe ? 'pill-pass' : 'pill-fail'}`;

  el('simSummaryBanner').textContent = sim.defenseSummary;
  el('simHonestDiv').textContent = `${sim.final.honestDividendPct}%`;
  el('simAttackerDiv').textContent = `${sim.final.attackerDividendPct}%`;
  el('simAttackerVtrust').textContent = sim.final.avgAttackerVtrust.toFixed(4);
  el('simConservation').textContent = `${sim.final.incentivesSum} / ${sim.final.dividendsSum}`;

  renderSimChart(sim.history);
}

function renderSimChart(history) {
  const svg = el('simChartSvg');
  const W = 640;
  const H = 220;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xFor = (idx) => padL + (idx / Math.max(1, history.length - 1)) * plotW;
  const yFor = (val) => padT + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  const poly = (key) => history.map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt[key]).toFixed(1)}`).join(' ');

  let grid = '';
  for (const pct of [0, 25, 50, 75, 100]) {
    const y = yFor(pct).toFixed(1);
    grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${Number(y) + 4}" text-anchor="end" font-size="10" font-family="monospace" fill="#64748b">${pct}%</text>`;
  }
  for (const ep of [1, 5, 10, 15, 20]) {
    const x = xFor(ep - 1).toFixed(1);
    grid += `<text x="${x}" y="${H - 8}" text-anchor="middle" font-size="10" font-family="monospace" fill="#64748b">E${ep}</text>`;
  }

  svg.innerHTML = `
    ${grid}
    <polyline fill="none" stroke="#059669" stroke-width="2.5" points="${poly('honestDividendPct')}" />
    <polyline fill="none" stroke="#dc2626" stroke-width="2.5" points="${poly('attackerDividendPct')}" />
    <polyline fill="none" stroke="#0891b2" stroke-width="2" stroke-dasharray="5,3" points="${poly('targetMinerIncentivePct')}" />
  `;
}

function bindEvents() {
  document.querySelectorAll('.net-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.net-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.network = btn.dataset.network;
      renderChainHeader(VERIFIED_CHAIN_SNAPSHOTS[state.network]);
      el('probeRpcBtn').textContent = state.network === 'finney' ? 'Probe Finney RPC' : 'Probe Testnet RPC';
    });
  });

  el('probeRpcBtn').addEventListener('click', handleProbeRpc);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.netuid = Number(btn.dataset.netuid);
      renderAuditPanels();
    });
  });

  el('attackSelect').addEventListener('change', (e) => {
    state.attack = e.target.value;
    renderSimulation();
  });

  el('liquidAlphaBtn').addEventListener('click', () => {
    state.liquidAlpha = !state.liquidAlpha;
    const btn = el('liquidAlphaBtn');
    btn.textContent = `Liquid Alpha: ${state.liquidAlpha ? 'ON' : 'OFF'}`;
    btn.className = `toggle-btn ${state.liquidAlpha ? 'on' : 'off'}`;
    btn.setAttribute('aria-pressed', String(state.liquidAlpha));
    renderSimulation();
  });

  el('kappaSlider').addEventListener('input', (e) => {
    state.kappa = Number(e.target.value);
    el('kappaVal').textContent = state.kappa.toFixed(2);
    renderSimulation();
  });

  el('copierStakeSlider').addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.copierStakePct = pct / 100;
    el('copierStakeVal').textContent = `${pct}%`;
    renderSimulation();
  });

  el('copyYamlBtn').addEventListener('click', async () => {
    const yaml = `name: TaoPulse Subnet CI Gate\non: [pull_request]\njobs:\n  audit:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with: { node-version: '22' }\n      - run: node bin/taopulse.mjs audit --netuid ${state.netuid}\n`;
    await navigator.clipboard?.writeText(yaml).catch(() => {});
    el('actionToast').textContent = 'Copied GitHub Action YAML';
    setTimeout(() => { el('actionToast').textContent = ''; }, 2400);
  });

  el('exportJsonBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ chain: state.chainData, ciGate: state.gateData, simulation: state.simData }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taopulse-sn${state.netuid}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
    el('actionToast').textContent = `Exported taopulse-sn${state.netuid}-audit.json`;
    setTimeout(() => { el('actionToast').textContent = ''; }, 2400);
  });
}

bindEvents();
renderChainHeader(VERIFIED_CHAIN_SNAPSHOTS.finney);
renderAuditPanels();
renderSimulation();
