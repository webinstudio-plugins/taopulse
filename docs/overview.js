import { VISIBLE_NETUIDS, evaluateCiGate } from './lib/engine.mjs';
import { probeChainInBrowser, VERIFIED_CHAIN_SNAPSHOTS } from './lib/rpc-client.mjs';
import { telemetryArt } from './graphics.js';
import { topologySvg } from './charts.js';
import { el, fmt, icon, safe, stat, verdict, copy, toast } from './ui.js';

const profileIcons = { 1: 'text', 8: 'trend', 19: 'eye', 9: 'layers', 18: 'cortex', 999: 'alert' };
const date = iso => iso.replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
let network = 'finney', filter = 'all';
const readings = { ...VERIFIED_CHAIN_SNAPSHOTS };
const pending = new Set();

function renderChain() {
  const data = readings[network];
  const live = data.source === 'live-rpc';
  const loading = pending.has(network);
  const button = el('probeRpcBtn');
  const chainName = network === 'finney' ? 'Finney' : 'Testnet';
  button.disabled = loading;
  button.querySelector('span').textContent = loading ? 'Probing…' : `Probe ${chainName} RPC`;
  const status = loading ? 'Probing' : live ? 'Live RPC' : data.fallbackReason ? 'Offline snapshot' : 'Snapshot';
  el('telemetryStatus').innerHTML = `<span class="source-badge ${live && !loading ? 'live' : ''}"><b></b>${status}</span>
    <time title="${safe(data.capturedAt)}" datetime="${safe(data.capturedAt)}">${safe(date(data.capturedAt))}</time>`;
  const cards = [
    ['Block height', fmt(data.blockNumber), 'Finalized block', 'box'],
    ['Runtime', data.specVersion, 'specVersion', 'chip'],
    ['Active subnets', fmt(data.activeSubnetsCount), 'TotalNetworks · ' + data.scale.totalNetworks, 'globe'],
    ['Connected peers', fmt(data.peers), data.isSyncing ? 'Node syncing' : 'Node synced', 'network'],
  ];
  el('chainCards').innerHTML = cards.map(([label, value, detail, type], i) =>
    `<article class="panel telemetry ${type}"><h3>${label}</h3><strong>${safe(value)}</strong>
      <span>${i === 3 ? '<b class="dot ' + (data.isSyncing ? 'syncing' : '') + '"></b>' : ''}${safe(detail)}</span>
      ${telemetryArt(i)}</article>`).join('');
  const hash = data.blockHash;
  el('chainMeta').innerHTML = `<span title="Finalized block hash" class="block-id">${icon('hash', 15)}
    <span title="${safe(hash)}">${safe(hash.slice(0, 12))}…${safe(hash.slice(-10))}</span>
    <button id="copyBlock" class="icon-button" aria-label="Copy full block hash">${icon('copy', 14)}</button></span>
    <span>${icon('clock', 14)} Block time ${safe(date(data.blockTimestamp))}</span>
    <span class="endpoint">${icon('radio', 15)} ${safe(new URL(data.endpoint).hostname)} <b>·</b> JSON-RPC 2.0</span>`;
  el('copyBlock').onclick = () => copy(hash, 'Finalized block hash copied');
  const note = el('probeNote');
  note.hidden = !data.fallbackReason;
  note.textContent = 'Live RPC unavailable. Showing the saved capture at ' + data.capturedAt + '.';
  note.title = data.fallbackReason ?? '';
}

function profileRow(gate, selected) {
  const { audit, netuid, passed } = gate;
  const m = audit.metrics;
  const label = netuid === 999 ? 'SN-Test' : 'SN' + netuid;
  const name = netuid === 999 ? 'Vulnerable custom' : audit.name.slice(label.length + 1);
  return `<tr data-profile="${netuid}" class="${selected ? 'selected' : ''}">
    <td><button class="profile-name" aria-pressed="${selected}">
      <span class="avatar sn${netuid}">${icon(profileIcons[netuid], 18)}</span>
      <span><strong>${label}</strong> ${name}</span></button>
    </td>
    <td>${m.stakeGini.toFixed(3)}</td>
    <td>${m.nakamoto51}</td>
    <td>${m.minVtrust.toFixed(3)}</td>
    <td class="${m.copierClusterAlerts ? 'crimson' : 'dim'}">${m.copierClusterAlerts}</td>
    <td>${verdict(passed)}</td></tr>`;
}

export function renderProfiles(state) {
  const gates = VISIBLE_NETUIDS.map(id => evaluateCiGate(id, state.policy));
  const failing = gates.filter(gate => !gate.passed);
  const visible = filter === 'all' ? gates : gates.filter(g => g.passed === (filter === 'pass'));
  el('profileFilter').innerHTML = [
    ['all', 'All', gates.length], ['pass', 'Passing', gates.length - failing.length], ['fail', 'Failing', failing.length],
  ].map(([key, title, n]) => `<button data-filter="${key}" aria-pressed="${key === filter}" ${!n ? 'disabled' : ''}>${title} <span>${n}</span></button>`).join('');
  el('profileRows').innerHTML = visible.map(gate => profileRow(gate, gate.netuid === state.netuid)).join('');
  const { audit } = gates.find(gate => gate.netuid === state.netuid);
  const m = audit.metrics;
  el('tableFoot').innerHTML = `<span>${icon('users', 15)} 8 validators × 16 miners</span>
    <a class="text-link" href="#gate">Edit CI policy ${icon('arrow', 15)}</a>`;
  el('graphTitle').innerHTML = `${safe(audit.name)} <span>·</span> Validators`;
  el('graph').innerHTML = topologySvg(audit);
  el('graphStats').innerHTML = stat('Flagged pairs', m.copierClusterAlerts, m.copierClusterAlerts ? 'crimson' : 'green')
    + stat('Cluster stake', m.copierStakePct.toFixed(1) + '%') + stat('Cliff risk', m.deregCliffCount + ' UIDs');
}

export function initOverview(state) {
  renderChain();
  el('network').onchange = e => {
    network = e.target.value;
    renderChain();
    if (location.hash !== '#overview') location.hash = 'overview';
  };
  el('probeRpcBtn').onclick = async () => {
    const requested = network;
    pending.add(requested);
    renderChain();
    try {
      readings[requested] = await probeChainInBrowser(requested);
    } catch {
      readings[requested] = { ...VERIFIED_CHAIN_SNAPSHOTS[requested], fallbackReason: 'Connection failed' };
    } finally {
      pending.delete(requested);
      if (requested === network) {
        renderChain();
        if (readings[network].source === 'live-rpc') toast(`Finalized block #${fmt(readings[network].blockNumber)} received`);
      }
    }
  };
  el('profileFilter').onclick = e => {
    const key = e.target.closest('button')?.dataset.filter;
    if (!key) return;
    filter = key;
    const matches = id => filter === 'all' || evaluateCiGate(id, state.policy).passed === (filter === 'pass');
    if (!matches(state.netuid)) state.select(VISIBLE_NETUIDS.find(matches));
    renderProfiles(state);
    if (!e.detail) el('profileFilter').querySelector('[aria-pressed="true"]').focus();
  };
  el('profileRows').onclick = e => {
    const row = e.target.closest('tr');
    if (!row) return;
    state.select(Number(row.dataset.profile));
    renderProfiles(state);
    if (!e.detail) el('profileRows').querySelector('.selected button').focus();
  };
  const inspect = e => {
    const node = e.target.closest('[data-uid]');
    if (!node) return;
    const i = Number(node.dataset.uid);
    const scores = evaluateCiGate(state.netuid).audit.similarityMatrix[i];
    const j = scores.indexOf(Math.max(...scores.filter((_, k) => k !== i)));
    state.pair = [i, j === i ? (i + 1) % scores.length : j];
    location.hash = 'forensics';
  };
  el('graph').onclick = inspect;
  el('graph').onkeydown = e => {
    if (['Enter', ' '].includes(e.key)) { e.preventDefault(); inspect(e); }
  };
  return () => {
    filter = 'all';
    renderProfiles(state);
  };
}
