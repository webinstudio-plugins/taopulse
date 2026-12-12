import { SUBNET_PROFILES, VISIBLE_NETUIDS, DEFAULT_POLICY } from './lib/engine.mjs';
import { all, el, icon } from './ui.js';
import { initOverview } from './overview.js';
import { initLab, renderLab, resizeLab } from './lab.js';
import { initForensics, renderForensics } from './forensics.js';
import { initGate, renderGate } from './gate.js';

const state = {
  netuid: 19, pair: null, policy: { ...DEFAULT_POLICY },
  select(id) {
    if (id !== this.netuid) this.pair = null;
    this.netuid = id;
  },
};
all('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
const overview = initOverview(state);
initLab();
initForensics(state);
initGate(state);
const render = {
  overview, lab: renderLab, forensics: () => renderForensics(state), gate: () => renderGate(state),
};
let view;
function route() {
  if (el('validatorsDialog').open) el('validatorsDialog').close();
  const key = location.hash.slice(1);
  view = Object.hasOwn(render, key) ? key : 'overview';
  all('main > section').forEach(section => { section.hidden = section.id !== view; });
  all('[data-view]').forEach(a => {
    if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.title = el(view).querySelector('h1').textContent + ' · TaoPulse';
  render[view]();
  window.scrollTo(0, 0);
}

all('.profile-select select').forEach(select => {
  select.innerHTML = VISIBLE_NETUIDS.map(id => `<option value="${id}">${SUBNET_PROFILES[id].name}</option>`).join('');
  select.onchange = () => { state.select(Number(select.value)); render[view](); };
});
window.addEventListener('hashchange', () => {
  if (location.hash !== '#content') {
    route();
    el('content').focus({ preventScroll: true });
  }
});
let frame;
window.addEventListener('resize', () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (view === 'lab') resizeLab();
    if (view === 'forensics') renderForensics(state);
  });
});
route();
