// Optional, isolated development tool. Core, CLI, API and Pages never import Playwright.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '../.local/node_modules/playwright-core/index.mjs';
import { createServer } from '../server.mjs';
import { createPacket, evaluateCiGate, verifyPacket, canonicalJson } from '../src/ci-gate.mjs';
import { VERIFIED_CHAIN_SNAPSHOTS } from '../src/rpc-client.mjs';
import { PLAYBOOKS, VISIBLE_NETUIDS } from '../src/yuma-engine.mjs';

const sizes = [[1440, 900], [1280, 800], [390, 844]];
const views = {
  overview: '01_finney_overview_gate', lab: '02_yuma_liquid_alpha_lab',
  forensics: '03_cartel_cosine_forensics', gate: '04_sarif_ci_audit_packet',
};
const errors = [];
let server, browser, base;
const capture = process.env.TAOPULSE_CAPTURE === '1';
const deployed = process.env.TAOPULSE_PAGES === '1';

before(async () => {
  const temp = resolve('.local');
  for (const key of ['TMPDIR', 'TEMP', 'TMP']) process.env[key] = temp;
  process.env.CUDA_VISIBLE_DEVICES = '';
  if (capture) await mkdir('assets', { recursive: true });
  if (deployed) {
    base = 'https://webinstudio-plugins.github.io/taopulse/';
  } else {
    server = createServer({ probe: async ({ network }) => ({
      ...VERIFIED_CHAIN_SNAPSHOTS[network], fallbackReason: 'Forced offline for browser regression',
    }) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port + '/';
  }
  browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--disable-gpu', '--disable-webgl', '--disable-accelerated-2d-canvas', '--disable-gpu-compositing',
      '--disable-software-rasterizer', '--disable-lcd-text', '--font-render-hinting=none'],
  });
});

after(async () => {
  await browser?.close();
  server?.close();
  assert.deepEqual(errors, [], 'Chromium exceptions, console errors or failed resources');
});

async function open(t, width = 1440, height = 900, hash = '') {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce', hasTouch: width <= 500 });
  page.setDefaultTimeout(8000);
  t.after(() => page.close());
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url() + ' ' + r.failure().errorText));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' HTTP ' + r.status()); });
  // The test never replaces the user's system clipboard.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async value => { window.copied = value; } },
  }));
  const response = await page.goto(base + hash, { waitUntil: 'load', timeout: 25000 });
  assert.equal(response.status(), 200);
  await page.waitForSelector('nav [aria-current="page"]');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function view(page, name) {
  await page.locator(`nav [data-view="${name}"]`).click();
  await page.waitForSelector('#' + name + ':visible');
  if (name === 'gate') await packetReady(page);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function packetReady(page) {
  await page.waitForFunction(() => !document.getElementById('exportJsonBtn').disabled && document.getElementById('checksum').textContent.length === 64);
}

async function nonOverlapping(page) {
  const issues = await page.evaluate(() => {
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth) problems.push('page overflow');
    for (const node of document.querySelectorAll('body *:not(svg *)')) {
      if (!node.clientWidth || node.matches('.sr-only,.skip, input, select, [hidden]')) continue;
      if (node.scrollWidth > node.clientWidth + 2) problems.push(`${node.id || node.className || node.tagName} clipped horizontally`);
      if (node.scrollHeight > node.clientHeight + 2 && !node.matches('pre,html,body')) {
        problems.push(`${node.id || node.className || node.tagName} clipped vertically`);
      }
    }
    const selectors = ['.mast-inner', 'nav', '.toolbar', '.chain-cards', '.stat-strip', '.overview-layout', '.page-head',
      '.panel-head', '.policy-rule', '.preview-head', '#previewTabs', '.segmented', '.attack-buttons', '.source-row', '.heading-group',
      '.lab-layout', '.forensic-layout', '.gate-layout', 'footer'];
    for (const container of document.querySelectorAll(selectors.join(','))) {
      const boxes = [...container.children].map(n => n.getBoundingClientRect()).filter(r => r.width && r.height);
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) {
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) problems.push('overlap in ' + container.className);
        }
      });
    }
    for (const chart of document.querySelectorAll('main svg:not(.icon)')) {
      const bounds = chart.getBoundingClientRect();
      if (!bounds.width) continue;
      const labels = [...chart.querySelectorAll('text')].map(n => n.getBoundingClientRect());
      for (const a of labels) {
        if (a.x < bounds.x - 1 || a.right > bounds.right + 1 || a.top < bounds.top - 1 || a.bottom > bounds.bottom + 1) {
          problems.push('chart label clipped ' + (chart.id || chart.parentNode.id));
        }
      }
      for (const cell of chart.querySelectorAll('.cell')) {
        const label = cell.querySelector('text').getBoundingClientRect();
        const tile = cell.querySelector('rect').getBoundingClientRect();
        if (label.width > tile.width || label.height > tile.height) problems.push('heatmap label too large');
      }
    }
    return problems;
  });
  assert.deepEqual(issues, []);
}

for (const [width, height] of sizes) {
  test(`${width}×${height} · four dashboard views fit, render and have no uncaught errors`, async t => {
    const page = await open(t, width, height);
    for (const [id, filename] of Object.entries(views)) {
      await t.test(id, async () => {
        await view(page, id);
        assert.equal(await page.locator('main > section:visible').count(), 1);
        await nonOverlapping(page);
        const info = await page.evaluate(() => ({
          width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
          fonts: document.fonts.check('14px Inter') && document.fonts.check('14px "JetBrains Mono"'),
          current: document.querySelector('nav [aria-current]').dataset.view,
        }));
        assert.equal(info.current, id);
        assert.equal(info.width, width);
        assert.ok(info.fonts);
        if (width > 1000) assert.ok(info.height <= height + 5, `${id} extends to ${info.height} px`);
        if (capture && width === 1440) {
          await page.mouse.move(0, 0);
          const png = await page.screenshot({ path: `assets/${filename}.png`, animations: 'disabled' });
          assert.equal(png.readUInt32BE(16), 1440);
          assert.equal(png.readUInt32BE(20), 900);
        }
      });
    }
  });
}

test('telemetry is explicitly cached on load and network switch preserves identity', async t => {
  const page = await open(t);
  assert.match(await page.locator('#telemetryStatus').innerText(), /Snapshot/);
  const data = VERIFIED_CHAIN_SNAPSHOTS;
  assert.match(await page.locator('#chainCards').innerText(), new RegExp(data.finney.blockNumber.toLocaleString('en-US')));
  await page.locator('#copyBlock').click();
  assert.equal(await page.evaluate(() => window.copied), data.finney.blockHash);
  await page.locator('#network').selectOption('testnet');
  assert.equal(await page.locator('#probeRpcBtn').innerText(), 'Probe Testnet RPC');
  assert.match(await page.locator('#chainCards').innerText(), new RegExp(data.testnet.blockNumber.toLocaleString('en-US')));
  if (!deployed) {
    await page.locator('#probeRpcBtn').click();
    await page.waitForSelector('#probeNote:visible');
    assert.match(await page.locator('#telemetryStatus').innerText(), /Offline snapshot/);
    assert.equal(await page.locator('#telemetryStatus time').getAttribute('datetime'), data.testnet.capturedAt);
  }
  await page.locator('#network').selectOption('finney');
  assert.equal(await page.locator('#probeRpcBtn').innerText(), 'Probe Finney RPC');
});

test('select, filter and inspect profiles without confusing live observations with synthetic rows', async t => {
  const page = await open(t);
  assert.equal(await page.locator('#profileRows tr').count(), 6);
  for (const id of VISIBLE_NETUIDS) {
    await page.locator(`[data-profile="${id}"] button`).click();
    assert.equal(await page.locator('#graph .graph-node').count(), 8);
    assert.ok((await page.locator('#graphTitle').innerText()).includes(evaluateCiGate(id).name));
    await nonOverlapping(page);
  }
  await page.locator('[data-filter=pass]').click();
  assert.equal(await page.locator('#profileRows tr').count(), 3);
  await page.locator('[data-filter=fail]').click();
  assert.equal(await page.locator('#profileRows tr').count(), 3);
  await page.locator('#graph [data-uid="2"] circle').last().click();
  await page.waitForSelector('#heatmapSvg:visible');
  assert.match(await page.locator('#pairInspector').innerText(), /V2/);
});

test('five playbooks, three chart metrics and all six sliders update both series', async t => {
  const page = await open(t, 1280, 800, '#lab');
  for (const id of Object.keys(PLAYBOOKS)) {
    await page.locator(`[data-attack="${id}"]`).click();
    assert.equal(await page.locator('#simChartSvg polyline').count(), 2);
    assert.equal(await page.locator('#simChartSvg circle').count(), 40);
    assert.match(await page.locator('#outcome').innerText(), /20-epoch/);
    await nonOverlapping(page);
  }
  await page.locator('#resetLab').click();
  for (const [id, title] of [['honestYieldRetentionPct', 'Honest yield retention'], ['emissionLeakagePct', 'Emission leakage'], ['attackerDividendPct', 'Cartel dividends']]) {
    await page.locator(`[data-metric="${id}"]`).click();
    assert.equal(await page.locator('#chartTitle').innerText(), title);
  }
  for (const slider of await page.locator('#sliders input').all()) {
    const id = await slider.getAttribute('id');
    const value = await slider.inputValue();
    await slider.press('ArrowLeft');
    assert.notEqual(await slider.inputValue(), value, id);
    assert.ok((await page.locator('#' + id + 'Value').innerText()).length);
  }
  await page.locator('#alphaLow').press('End');
  assert.equal(await page.locator('#alphaHigh').inputValue(), '1');
  await page.locator('#copySim').click();
  assert.match(await page.evaluate(() => window.copied), /--alpha-high 1/);
  await page.locator('#simChartSvg').press('ArrowLeft');
  assert.match(await page.locator('#chartTooltip').innerText(), /Epoch 19/);
  await page.locator('#simChartSvg').press('Escape');
  assert.ok(await page.locator('#chartTooltip').isHidden());
});

test('a narrow yield range leaves room for fractional percentage ticks at all three widths', async t => {
  const page = await open(t, 1440, 900, '#lab');
  for (const id of ['kappa', 'rho', 'alphaLow', 'alphaHigh', 'commitRevealEpochs', 'cartelStakeShare']) {
    await page.locator('#' + id).press('Home');
  }
  await page.locator('[data-metric="honestYieldRetentionPct"]').click();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const chart = document.getElementById('simChartSvg');
      return chart.viewBox.baseVal.width === chart.clientWidth;
    });
    const labels = await page.locator('#simChartSvg text').allTextContents();
    assert.ok(labels.includes('99.75%'));
    await nonOverlapping(page);
  }
});

test('mobile matrix supports touch inspection, keyboard movement and full miner table', async t => {
  const page = await open(t, 390, 844, '#forensics');
  assert.equal(await page.locator('.cell').count(), 64);
  assert.equal(await page.locator('.cell.flagged').count(), 12);
  await page.locator('#viewValidators').tap();
  await nonOverlapping(page);
  await page.getByLabel('Close validator table').tap();
  await page.locator('[data-pair="2,6"]').tap();
  assert.match(await page.locator('#pairInspector').innerText(), /V2 ↔ V6/);
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('#pairInspector').innerText(), /V2 ↔ V7/);
  await page.locator('#toggleMiners').click();
  assert.equal(await page.locator('#cliffRows tr').count(), 16);
  await nonOverlapping(page);
  for (const id of VISIBLE_NETUIDS) {
    await page.locator('#forensicProfile').selectOption(String(id));
    assert.equal(await page.locator('#cliffRows tr').count(), evaluateCiGate(id).audit.metrics.deregCliffCount);
    await nonOverlapping(page);
  }
});

test('policy edits, preview formats, export, SHA-256 verification and reversible tamper simulation', async t => {
  const page = await open(t, 1440, 900, '#gate');
  await packetReady(page);
  const baseAudit = await createPacket(evaluateCiGate(19));
  assert.equal(await page.locator('#checksum').innerText(), baseAudit.checksum);
  assert.equal(await page.locator('#trustDetail').innerText(), 'V4');
  await page.locator('#trustDetail').click();
  assert.equal(await page.locator('#validatorRows tr').count(), 8);
  assert.match(await page.locator('#validatorRows tr').nth(4).innerText(), /0.7200/);
  await page.keyboard.press('Escape');
  assert.match(await page.locator('#gateVerdict').innerText(), /FAIL/);
  assert.equal(JSON.parse(await page.locator('#preview').textContent()).runs[0].results.length, 2);
  for (const [id, pattern] of [['yaml', /webinstudio-plugins\/taopulse@main[\s\S]*netuid: "19"/], ['markdown', /## TaoPulse audit/], ['junit', /<testsuite/], ['sarif', /"2.1.0"/]]) {
    await page.locator(`[data-format="${id}"]`).click();
    await page.locator('#copyPreview').click();
    const copied = await page.evaluate(() => window.copied);
    assert.match(copied, pattern);
    if (id === 'junit') {
      const parsed = await page.evaluate(() => {
        const doc = new DOMParser().parseFromString(window.copied, 'application/xml');
        return [doc.querySelectorAll('parsererror').length, doc.querySelectorAll('testcase').length, doc.querySelectorAll('failure').length];
      });
      assert.deepEqual(parsed, [0, 7, 2]);
    }
  }
  await page.locator('#min_vtrust').fill('0.70');
  await page.locator('#max_cosine_cluster').fill('4');
  await packetReady(page);
  assert.match(await page.locator('#gateVerdict').innerText(), /PASS/);
  assert.equal(JSON.parse(await page.locator('#preview').textContent()).runs[0].results.length, 0);
  const custom = await createPacket(evaluateCiGate(19, { min_vtrust: 0.7, max_cosine_cluster: 4 }));
  assert.equal(await page.locator('#checksum').innerText(), custom.checksum);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportJsonBtn').click()]);
  const contents = await readFile(await download.path(), 'utf8');
  assert.equal(contents, canonicalJson(custom));
  assert.ok(await verifyPacket(JSON.parse(contents)));
  await page.locator('#tamperBtn').click();
  await page.getByText('Mismatch detected').waitFor();
  assert.equal(await page.locator('#checksum').innerText(), custom.checksum);
  await page.locator('#verifyBtn').click();
  assert.match(await page.locator('#verifyStatus').innerText(), /Mismatch/);
  await page.locator('#tamperBtn').click();
  await page.getByText('Checksum matches').waitFor();
  await page.locator('#packetFile').setInputFiles({ name: 'packet.json', mimeType: 'application/json', buffer: Buffer.from(contents) });
  await page.getByText(/File is internally consistent/).waitFor();
  await page.locator('#packetFile').setInputFiles({ name: 'edited.json', mimeType: 'application/json',
    buffer: Buffer.from(contents.replace('"status":"PASS"', '"status":"FAIL"')) });
  await page.getByText('Mismatch detected').waitFor();
  await page.locator('#min_nakamoto').fill('4');
  await packetReady(page);
  assert.match(await page.locator('#gateVerdict').innerText(), /FAIL/);
  await page.locator('#max_gini').fill('0.10');
  await packetReady(page);
  assert.deepEqual(JSON.parse(await page.locator('#preview').textContent()).runs[0].results.map(r => r.ruleId), ['min_nakamoto', 'max_gini']);
  await page.locator('#resetPolicy').click();
  await packetReady(page);
  assert.equal(await page.locator('#checksum').innerText(), baseAudit.checksum);
  await page.locator('#gateProfile').selectOption('1');
  await packetReady(page);
  assert.match(await page.locator('#gateVerdict').innerText(), /PASS/);
});

test('mobile previews wrap long fields inside the code panel', async t => {
  const page = await open(t, 390, 844, '#gate');
  await packetReady(page);
  for (const format of ['sarif', 'junit', 'yaml', 'markdown']) {
    await page.locator(`[data-format="${format}"]`).click();
    await nonOverlapping(page);
  }
  await page.locator('#gateProfile').selectOption('999');
  await packetReady(page);
  await page.locator('#tamperBtn').click();
  await page.getByText('Mismatch detected').waitFor();
  await nonOverlapping(page);
});
