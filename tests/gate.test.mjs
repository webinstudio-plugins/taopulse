import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  evaluateCiGate, evaluateSimulationGate, canonicalJson, createPacket, sha256, verifyPacket,
  toSarif, toJUnit, toMarkdown, toWorkflow, formatReport, DEFAULT_POLICY,
} from '../src/ci-gate.mjs';

const sample = JSON.parse(readFileSync(new URL('../examples/topology.json', import.meta.url)));
const fail = evaluateCiGate(19);
const pass = evaluateCiGate(1);

test('no clock or live request in a repeated audit', () => {
  assert.deepEqual(pass, evaluateCiGate(1));
  assert.equal(pass.source, 'synthetic');
  assert.equal(pass.exitCode, 0);
  assert.ok(pass.checks.every(c => c.passed));
  assert.ok(!('generatedAt' in pass));
});
test('thresholds are inclusive and applied to raw metrics, not rounded display values', () => {
  const gini = pass.audit.metrics.stakeGini;
  assert.equal(evaluateCiGate(1, { max_gini: gini }).passed, true);
  assert.equal(evaluateCiGate(1, { max_gini: gini - 1e-10 }).passed, false);
  assert.equal(evaluateCiGate(1, { min_vtrust: pass.audit.metrics.minVtrust + 1e-10 }).passed, false);
});
test('all four policy editor settings change their intended checks', () => {
  for (const [key, value] of Object.entries({ min_nakamoto: 4, max_gini: 0.1, max_cosine_cluster: 0, min_vtrust: 0.95 })) {
    const r = evaluateCiGate(key === 'max_cosine_cluster' ? 19 : 1, { [key]: value });
    assert.equal(r.checks.find(c => c.id === key).passed, false);
    assert.equal(r.exitCode, 1);
  }
  assert.equal(evaluateCiGate(19, { min_vtrust: 0.7, max_cosine_cluster: 4 }).passed, true);
  assert.deepEqual(pass.policy, DEFAULT_POLICY);
});
test('legacy JS policy fields are still recognized', () => {
  assert.equal(evaluateCiGate(1, { minAvgVtrust: 1 }).passed, false);
  assert.equal(evaluateCiGate(1, { minNakamoto51: 4 }).passed, false);
  assert.equal(evaluateCiGate(1, { maxStakeGini: 0.2 }).passed, false);
  assert.equal(evaluateCiGate(8, { maxCopierStakePct: 15 }).checks.at(-2).passed, false);
});
test('unknown, nonfinite, out-of-range and fractional count overrides are rejected', () => {
  for (const policy of [{ typo: 1 }, { max_gini: 1.1 }, { min_nakamoto: 1.5 }, { min_vtrust: NaN }, { min_vtrust: '0' }]) {
    assert.throws(() => evaluateCiGate(1, policy));
  }
  assert.throws(() => evaluateSimulationGate({}, { max_leakage: 101 }));
});
test('real CI inputs can be supplied as local numeric arrays without exporting sockets', () => {
  const r = evaluateCiGate(sample);
  assert.equal(r.source, 'offline-input');
  assert.equal(r.netuid, 42);
  assert.equal(r.passed, true);
  assert.equal(r.audit.validators.length, 4);
  assert.equal(r.audit.miners.length, 6);
  assert.ok(!JSON.stringify(r).includes('192.0.2.'));
});
test('expanded IPv6 and compressed IPv6 representations identify the same axon', () => {
  const s = structuredClone(sample);
  s.axons[0].ip = '2001:db8:0:0:0:0:0:1';
  s.axons[1].ip = '2001:db8::1';
  const r = evaluateCiGate(s);
  assert.equal(r.audit.metrics.duplicateAxonPct, 100 * 2 / 6);
  assert.equal(r.passed, false);
});
test('unsupported topology shapes, non-numeric mass and malformed IPs do not generate passing packets', () => {
  for (const change of [
    { weights: [] }, { stakes: ['unknown', 1, 1, 1] }, { axons: [] }, { netuid: -1 }, { tempo: 0 },
    { weights: sample.weights.map(row => row.slice(1)) }, { stakes: Array(129).fill(1) },
  ]) assert.throws(() => evaluateCiGate({ ...sample, ...change }));
  for (const ip of [':::', 'username', 'a.b.c.d', '0.0.0.256', '01.02.00.0', null]) {
    const s = structuredClone(sample);
    s.axons[0].ip = ip;
    assert.throws(() => evaluateCiGate(s), /IP/);
  }
});
test('empty miner pool is a critical invariant even with the trust policy relaxed', () => {
  const r = evaluateCiGate({ ...sample, weights: sample.weights.map(row => row.map(() => 0)) }, { min_vtrust: 0 });
  assert.equal(r.exitCode, 1);
  assert.equal(r.checks.at(-1).passed, false);
});
test('simulation gate rejects a persistent majority breach and enforces the selected arm', () => {
  const r = evaluateSimulationGate({ attack: 'stake-collusion' });
  assert.equal(r.status, 'FAIL');
  assert.equal(r.exitCode, 1);
  assert.deepEqual(r.checks.filter(c => !c.passed).map(c => c.id), ['max_leakage', 'max_final_leakage']);
  assert.equal(evaluateSimulationGate({}, { max_leakage: 15 }).passed, true);
  assert.equal(evaluateSimulationGate({ liquidAlpha: false }, { max_leakage: 15 }).passed, false);
});
test('canonicalization is recursive, preserves array order and emits JSON escaping', () => {
  assert.equal(canonicalJson({ z: null, a: ['τ', { q: '\n', b: true }], c: -0 }), '{"a":["τ",{"b":true,"q":"\\n"}],"c":0,"z":null}');
  assert.equal(canonicalJson({ '2': 1, '10': 2 }), '{"10":2,"2":1}');
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
});
test('unsupported JSON values cannot collide through silent coercion', () => {
  for (const v of [Infinity, -Infinity, NaN, 1n, undefined, new Date(), new Map(), () => {}, Array(1)]) {
    assert.throws(() => canonicalJson({ v }));
  }
});
test('SHA-256 UTF-8 test vectors agree with the Node crypto implementation', async () => {
  assert.equal(await sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const content = 'κ · ρ · 합의';
  assert.equal(await sha256(content), createHash('sha256').update(content).digest('hex'));
});
test('packet is isolated from input mutation while the checksum is pending', async () => {
  const original = evaluateCiGate(1);
  const pending = createPacket(original);
  original.checks[0].actual++;
  const packet = await pending;
  assert.ok(await verifyPacket(packet));
  assert.notEqual(packet.checks[0].actual, original.checks[0].actual);
  await assert.rejects(createPacket(packet));
});
test('whitespace and object key order have no effect on a verified packet', async () => {
  const packet = await createPacket(fail);
  const reverse = Object.fromEntries(Object.entries(packet).reverse());
  assert.equal(await verifyPacket(JSON.parse(JSON.stringify(reverse, null, 4))), true);
  assert.equal(packet.checksum, (await createPacket(evaluateCiGate(19))).checksum);
  assert.ok(await verifyPacket(packet, packet.checksum));
});
test('tampering with payload, policy, algorithm, metadata or checksum fails verification', async () => {
  const packet = await createPacket(fail);
  for (const mutate of [
    p => (p.audit.validators[0].stake += 1), p => (p.policy.max_gini = 1), p => (p.checks[0].passed = false),
    p => (p.checksumAlgorithm = 'SHA-1'), p => (p.checksum = 'a'.repeat(64)), p => delete p.checksum,
    p => (p.extra = 1), p => (p.status = 'PASS'), p => p.audit.similarityMatrix.reverse(),
  ]) {
    const copy = structuredClone(packet);
    mutate(copy);
    assert.equal(await verifyPacket(copy), false);
  }
  assert.equal(await verifyPacket(packet, 'b'.repeat(64)), false);
  assert.equal(await verifyPacket(null), false);
});

for (const r of [pass, fail, evaluateSimulationGate(), evaluateSimulationGate({ attack: 'stake-collusion' })]) {
  const label = r.kind + ' ' + r.status;
  const packet = await createPacket(r);
  const failed = r.checks.filter(c => !c.passed);
  test(`${label} · SARIF 2.1.0 links findings to ordered rules and a file`, () => {
    const log = toSarif(packet);
    assert.equal(log.version, '2.1.0');
    const [run] = log.runs;
    assert.equal(run.tool.driver.semanticVersion, '2.0.0');
    assert.equal(run.results.length, failed.length);
    assert.equal(run.properties.checksum, packet.checksum);
    for (const result of run.results) {
      assert.equal(result.level, 'error');
      assert.equal(run.tool.driver.rules[result.ruleIndex].id, result.ruleId);
      assert.ok(failed.some(c => c.id === result.ruleId));
      assert.match(result.locations[0].physicalLocation.artifactLocation.uri, /^src\/.*mjs$/);
    }
    assert.deepEqual(JSON.parse(formatReport(packet, 'sarif')), log);
  });
  test(`${label} · JUnit contains one testcase per rule with exact failure counts`, () => {
    const xml = toJUnit(packet);
    assert.match(xml, /^<\?xml version="1.0"/);
    assert.ok(xml.includes(`tests="${r.checks.length}" failures="${failed.length}"`));
    assert.equal(xml.match(/<testcase /g)?.length, r.checks.length);
    assert.equal(xml.match(/<failure /g)?.length ?? 0, failed.length);
    assert.ok(xml.includes(packet.checksum));
    assert.ok(xml.endsWith('</testsuite>'));
  });
  test(`${label} · Markdown carries provenance, failed checks and the same digest`, () => {
    const md = toMarkdown(packet);
    assert.match(md, /^## TaoPulse/);
    assert.ok(md.includes(r.status) && md.includes(packet.checksum));
    assert.match(md, /synthetic benchmark/);
    assert.equal(md.match(/\*\*FAIL\*\*/g)?.length ?? 0, failed.length);
    for (const c of packet.checks) assert.ok(md.includes(c.label));
  });
  test(`${label} · JSON is canonical and checksum independently reconstructs`, () => {
    const { checksum, ...body } = packet;
    assert.equal(formatReport(packet, 'json'), canonicalJson(packet));
    assert.equal(checksum, createHash('sha256').update(canonicalJson(body)).digest('hex'));
  });
}
test('replay summaries separate a shorter exposure window from a benefit on matched submissions', async () => {
  const delayed = await createPacket(evaluateSimulationGate({ attack: 'dead-axon-zombie' }));
  const control = await createPacket(evaluateSimulationGate({ attack: 'weight-copy' }));
  for (const format of ['text', 'markdown']) {
    const summary = formatReport(delayed, format);
    assert.match(summary, /mean exposure -1\.84 pp/);
    assert.match(summary, /Matched exposure 0\.00 pp across 18 shared submission epochs/);
    assert.match(formatReport(control, format), /cartel dividends -12\.99 pp · honest yield \+17\.32 pp/);
  }
});
test('replay summaries do not invent an improvement before any matched reveal', async () => {
  const waiting = await createPacket(evaluateSimulationGate({ epochs: 1, commitRevealEpochs: 2 }));
  for (const format of ['text', 'markdown']) {
    assert.match(formatReport(waiting, format), /No matched submissions have been revealed yet/);
  }
});
test('JUnit escapes XML punctuation in failure messages and suite metadata', () => {
  const xml = toJUnit({ ...fail, name: '<bad & "quotes">', checks: [{ ...fail.checks[0], label: '<&>', passed: false }] });
  assert.match(xml, /&lt;bad &amp; &quot;quotes&quot;&gt;/);
  assert.ok(!xml.includes('<&>'));
});
test('Actions workflow includes the live editor policy and preserves a failed exit', () => {
  const yaml = toWorkflow(evaluateCiGate(19, { max_gini: 0.26, min_nakamoto: 4 }));
  for (const str of ['netuid: "19"', 'max_gini: "0.26"', 'min_nakamoto: "4"', 'steps.gate.outputs.reports', 'if: always()', 'CUDA_VISIBLE_DEVICES: ""']) {
    assert.ok(yaml.includes(str));
  }
  assert.ok(!yaml.includes('continue-on-error'));
  assert.throws(() => toWorkflow(evaluateCiGate(sample)));
  assert.throws(() => formatReport(pass, 'pdf'));
});
