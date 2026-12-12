import { canonicalJson } from './integrity.mjs';

export const FORMATS = ['json', 'sarif', 'junit', 'markdown'];
const source = r => r.source === 'synthetic' ? 'Deterministic synthetic benchmark' : 'User-supplied offline input';
const number = n => Number(n.toPrecision(6)).toString();
const xml = value => String(value).replace(/[<>&"']/g, c => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
})[c]);
const issue = check => `${check.label} is ${number(check.actual)}. Required ${check.threshold}.`;
const summary = report => `TaoPulse ${report.kind} · ${report.name} · ${report.status}`;

function replayChanges({ delta }) {
  const points = value => {
    const rounded = Number(value.toFixed(2));
    return (rounded > 0 ? '+' : '') + rounded.toFixed(2) + ' pp';
  };
  const aligned = delta.matchedEpochs
    ? `Matched exposure ${points(delta.matchedLeakagePp)} across ${delta.matchedEpochs} shared submission epochs.`
    : 'No matched submissions have been revealed yet.';
  return [
    `Protected minus baseline · mean exposure ${points(delta.leakagePp)} · cartel dividends ${points(delta.dividendCapturePp)} · honest yield ${points(delta.honestYieldPp)}.`,
    aligned,
  ];
}

export function toSarif(report, inputUri) {
  const uri = inputUri ?? (report.kind === 'sim' ? 'src/yuma-engine.mjs' : 'src/topology.mjs');
  const rules = report.checks.map(c => ({
    id: c.id, shortDescription: { text: c.label }, defaultConfiguration: { level: 'error' },
    fullDescription: { text: `Require ${c.label} ${c.threshold} for this ${report.kind}.` },
    properties: { tags: ['security', 'bittensor', report.source] },
  }));
  const results = report.checks.flatMap((c, ruleIndex) => c.passed ? [] : [{
    ruleId: c.id, ruleIndex, level: 'error',
    message: { text: `${source(report)} · ${report.name}. ${issue(c)}` },
    locations: [{ physicalLocation: { artifactLocation: { uri } } }],
    properties: { actual: c.actual, threshold: c.threshold },
  }]);
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0',
    runs: [{
      results,
      tool: { driver: {
        name: 'TaoPulse', semanticVersion: report.version,
        informationUri: 'https://github.com/webinstudio-plugins/taopulse', rules,
      } },
      automationDetails: { id: `taopulse/${report.kind}/${report.netuid ?? report.name}/` },
      properties: { source: report.source, status: report.status, checksum: report.checksum },
    }],
  };
}

export function toJUnit(report) {
  const failures = report.checks.filter(c => !c.passed).length;
  const cases = report.checks.map(c => {
    const tag = `  <testcase classname="taopulse.${report.kind}" name="${xml(c.id)}" time="0"`;
    return c.passed ? tag + '/>' :
      tag + `><failure type="InvariantViolation" message="${xml(issue(c))}">${xml(issue(c))}</failure></testcase>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuite name="${xml(summary(report))}" tests="${cases.length}" failures="${failures}" errors="0" skipped="0" time="0">`,
    '  <properties>', `    <property name="source" value="${xml(source(report))}"/>`,
    `    <property name="sha256" value="${xml(report.checksum)}"/>`, '  </properties>',
    ...cases, '</testsuite>',
  ].join('\n');
}

export function toMarkdown(report) {
  const lines = [
    `## ${summary(report)}`, '', `${source(report)} · Exit ${report.exitCode}`, '',
    '| Invariant | Observed | Required | Result |', '| --- | ---: | ---: | --- |',
    ...report.checks.map(c => `| ${c.label} | ${number(c.actual)} | ${c.threshold} | ${c.passed ? 'PASS' : '**FAIL**'} |`),
  ];
  if (report.kind === 'sim') {
    lines.push('', `**${report.verdict}** · ${report.defenseSummary}`,
      `The gate uses the ${report.params.liquidAlpha ? 'Liquid Alpha + commit–reveal' : 'unprotected baseline'} arm.`,
      '', ...replayChanges(report),
      `Final exposure was ${report.baseline.final.emissionLeakagePct.toFixed(2)}% → ${report.mitigated.final.emissionLeakagePct.toFixed(2)}%.`);
  } else {
    const m = report.audit.metrics;
    lines.push('', `Nakamoto 33% = ${m.nakamoto33} · HHI = ${m.hhi.toFixed(4)} · ${m.copierClusterAlerts} pairs above 0.985 cosine.`);
  }
  lines.push('', 'SHA-256 integrity checksum \x60' + report.checksum + '\x60');
  return lines.join('\n');
}

export function toWorkflow(report) {
  if (report.kind !== 'audit' || report.source !== 'synthetic') throw new Error('Select a subnet profile');
  const args = Object.entries(report.policy).map(([key, value]) => `          ${key}: "${value}"`);
  return [
    'name: TaoPulse gate', 'on: [pull_request, workflow_dispatch]', 'permissions:', '  contents: read',
    'jobs:', '  audit:', '    runs-on: ubuntu-latest', '    env:', '      CUDA_VISIBLE_DEVICES: ""', '    steps:',
    '      - uses: actions/checkout@v7', '        with:', '          persist-credentials: false',
    '      - uses: actions/setup-node@v7', '        with:', '          node-version: 22',
    '      - name: Check synthetic subnet policy', '        id: gate',
    '        uses: webinstudio-plugins/taopulse@main', '        with:', `          netuid: "${report.netuid}"`,
    ...args, '      - uses: actions/upload-artifact@v7',
    "        if: always() && steps.gate.outputs.reports != ''", '        with:',
    '          name: taopulse-reports', '          path: ${{ steps.gate.outputs.reports }}',
  ].join('\n');
}

export function formatReport(report, format, inputUri) {
  switch (format) {
    case 'json': return canonicalJson(report);
    case 'sarif': return JSON.stringify(toSarif(report, inputUri), null, 2);
    case 'junit': return toJUnit(report);
    case 'markdown': return toMarkdown(report);
    case 'text': return [
      `${summary(report)} (exit ${report.exitCode})`, source(report),
      ...report.checks.map(c => `  [${c.passed ? 'PASS' : 'FAIL'}] ${c.label} = ${number(c.actual)} (${c.threshold})`),
      ...(report.kind === 'sim' ? [
        `${report.verdict} · ${report.defenseSummary}`,
        ...replayChanges(report),
        `Epoch ${report.params.epochs} · ${report.params.liquidAlpha ? 'Liquid Alpha + commit–reveal' : 'baseline'} · honest ${report.final.honestDividendPct.toFixed(2)}% · cartel ${report.final.attackerDividendPct.toFixed(2)}%`,
      ] : [`HHI ${report.audit.metrics.hhi.toFixed(4)} · Nakamoto 33% ${report.audit.metrics.nakamoto33} · cliff UIDs ${report.audit.metrics.deregCliffCount}`]),
      `SHA-256 integrity checksum  ${report.checksum}`,
    ].join('\n');
    default: throw new RangeError('Unknown report format');
  }
}
