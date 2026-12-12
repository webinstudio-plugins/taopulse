import {
  DEFAULT_POLICY, evaluateCiGate, createPacket, verifyPacket, canonicalJson, formatReport, toWorkflow,
} from './lib/engine.mjs';
import { el, all, safe, icon, tag, copy, download, pressed } from './ui.js';
import { showValidators } from './forensics.js';

const editor = [
  ['min_nakamoto', 'Nakamoto 51%', 1, 8],
  ['max_gini', 'Stake Gini', 0.01, 1],
  ['max_cosine_cluster', 'Cosine cluster size', 1, 8],
  ['min_vtrust', 'Validator trust', 0.01, 1],
];
const types = {
  sarif: ['sarif', 'application/sarif+json'], yaml: ['yml', 'text/yaml'],
  markdown: ['md', 'text/markdown'], junit: ['xml', 'application/xml'],
};
let generation = 0, packet, tampered = false, format = 'sarif', previewText = '';

// Escape every token before coloring the preview. The copy and download paths
// use the original unmodified report, never the rendered HTML.
function highlight(line) {
  return line.split(/("(?:[^"\\]|\\.)*"(?=\s*:)|"(?:[^"\\]|\\.)*"|\b(?:true|false|null|\d+(?:\.\d+)?)\b|^[\s-]*[\w-]+:)/g)
    .map((token, i) => {
      if (i % 2 === 0) return safe(token);
      const style = token === '"error"' ? 'error' : token.endsWith(':') || /^\s*:/.test(line.slice(line.indexOf(token) + token.length))
        ? 'key' : token.startsWith('"') ? 'str' : 'num';
      return `<span class="${style}">${safe(token)}</span>`;
    }).join('');
}

function renderPreview() {
  pressed('#previewTabs button', 'format', format);
  if (!packet) return;
  previewText = format === 'yaml' ? toWorkflow(packet) : formatReport(packet, format);
  const lines = previewText.split('\n');
  el('preview').innerHTML = lines.map((line, i) =>
    `<span class="code-line" data-line="${i + 1}">${highlight(line) || ' '}</span>`).join('\n');
  el('preview').parentNode.scrollTop = 0;
  el('preview').parentNode.scrollLeft = 0;
  el('previewFoot').innerHTML = `<span>${icon('code', 15)} ${fileName()}</span><span>${lines.length} lines</span>`;
}

function fileName() {
  return format === 'yaml' ? 'taopulse-gate.yml' : `taopulse-sn${packet.netuid}.${types[format][0]}`;
}

function verified(valid, note) {
  el('verifyStatus').innerHTML = valid ? tag('Checksum matches', 'pass', 'check') : tag('Mismatch detected', 'fail', 'fail');
  el('verifyNote').textContent = note;
}

async function verifyCurrent() {
  if (!packet) return;
  const original = packet, altered = tampered;
  const candidate = structuredClone(original);
  if (altered) candidate.audit.metrics.nakamoto51 += 1;
  const valid = await verifyPacket(candidate);
  if (packet !== original || tampered !== altered) return;
  el('tamperBtn').textContent = altered ? 'Restore original' : 'Simulate tamper';
  verified(valid, altered
    ? 'A test copy changed one Nakamoto value. The original export is unchanged.'
    : 'SHA-256 covers canonical JSON excluding the checksum field. It checks integrity only. Compare against a trusted digest for provenance.');
}

function disableActions(disabled) {
  for (const id of ['exportJsonBtn', 'loadPacket', 'verifyBtn', 'tamperBtn', 'copyHash', 'downloadPreview', 'copyPreview']) {
    el(id).disabled = disabled;
  }
}

export async function renderGate(state) {
  const token = ++generation;
  packet = null;
  tampered = false;
  disableActions(true);
  el('gateProfile').value = state.netuid;
  const report = evaluateCiGate(state.netuid, state.policy);
  const total = report.checks.length, failed = report.checks.filter(c => !c.passed).length;
  el('gateVerdict').className = report.passed ? 'passing' : 'failing';
  el('gateVerdict').innerHTML = `${icon(report.passed ? 'shield' : 'alert', 20)}
    <strong>${report.status}</strong><span>${total - failed} of ${total} checks passed</span><code>exit ${report.exitCode}</code>`;
  for (const [id] of editor) {
    const check = report.checks.find(c => c.id === id);
    const control = el(id);
    if (document.activeElement !== control) control.value = check.limit;
    const output = el(id + 'Reading');
    output.className = check.passed ? 'green' : 'crimson';
    output.innerHTML = icon(check.passed ? 'check' : 'fail', 15) + Number(check.actual.toFixed(4));
  }
  const fixed = report.checks.slice(editor.length);
  const leastTrusted = report.audit.validators.find(v => v.vtrust === report.audit.metrics.minVtrust);
  el('trustDetail').textContent = leastTrusted.label;
  el('trustDetail').title = 'Inspect the validator with the lowest trust';
  el('fixedChecks').querySelector('summary').textContent =
    `${fixed.filter(c => c.passed).length}/${fixed.length} fixed checks passed`;
  el('fixedChecks').querySelector('div').innerHTML = fixed.map(c =>
    `<p>${safe(c.label)} · ${c.actual} ${safe(c.threshold)} ${tag(c.passed ? 'Pass' : 'Fail', c.passed ? 'pass' : 'fail')}</p>`).join('');
  if (!globalThis.crypto?.subtle) {
    el('verifyNote').textContent = 'Open on HTTPS or localhost to use Web Crypto and export reports.';
    return;
  }
  const created = await createPacket(report);
  if (token !== generation) return;
  packet = created;
  el('checksum').textContent = packet.checksum;
  renderPreview();
  await verifyCurrent();
  if (token === generation) disableActions(false);
}

export function initGate(state) {
  el('ruleEditor').innerHTML = editor.map(([name, label, step, max]) => `<div class="policy-rule">
    <div class="rule-name"><div><label for="${name}">${label}</label>${name === 'min_vtrust' ? ' <button type="button" class="text-link" id="trustDetail" aria-label="Inspect minimum trust validator"></button>' : ''}</div><small>${name}</small></div>
    <span id="${name}Reading"></span>
    <b>${name.startsWith('min') ? '≥' : '≤'}</b>
    <input id="${name}" type="number" min="0" max="${max}" step="${step}" required>
  </div>`).join('');
  el('trustDetail').onclick = () => showValidators(state);
  el('ruleEditor').oninput = e => {
    const field = e.target;
    if (!field.validity.valid) {
      disableActions(true);
      el('verifyNote').textContent = 'Enter a valid threshold to update the packet.';
      ++generation;
      return;
    }
    state.policy[field.id] = field.valueAsNumber;
    renderGate(state);
  };
  el('ruleEditor').onfocusout = e => {
    if (!e.target.validity.valid) {
      e.target.value = state.policy[e.target.id];
      renderGate(state);
    }
  };
  el('resetPolicy').onclick = () => {
    state.policy = { ...DEFAULT_POLICY };
    renderGate(state);
  };
  all('#previewTabs button').forEach(btn => {
    btn.onclick = () => { format = btn.dataset.format; renderPreview(); };
  });
  el('copyPreview').onclick = () => copy(previewText, 'Preview copied');
  el('downloadPreview').onclick = () => download(fileName(), previewText, types[format][1]);
  el('exportJsonBtn').onclick = () => download(`taopulse-sn${packet.netuid}.json`, canonicalJson(packet), 'application/json');
  el('copyHash').onclick = () => copy(packet.checksum, 'Checksum copied');
  el('verifyBtn').onclick = verifyCurrent;
  el('tamperBtn').onclick = () => { tampered = !tampered; verifyCurrent(); };
  el('loadPacket').onclick = () => el('packetFile').click();
  el('packetFile').onchange = async e => {
    const [file] = e.target.files;
    if (!file) return;
    e.target.value = '';
    const original = packet;
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error('File too large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const candidate = JSON.parse(new TextDecoder(bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes));
      const valid = await verifyPacket(candidate);
      if (packet !== original) return;
      verified(valid, valid
        ? `File is internally consistent. Its checksum ${candidate.checksum === packet.checksum ? 'matches' : 'differs from'} the current audit.`
        : 'The selected file failed its integrity check. The current audit is unchanged.');
    } catch {
      if (packet === original) verified(false, 'Choose a valid JSON packet up to 16 MiB. Files stay in this browser.');
    }
  };
}
