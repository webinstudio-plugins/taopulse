import { icon } from './graphics.js';
export { icon };

export const el = id => document.getElementById(id);
export const all = selector => document.querySelectorAll(selector);
export const fmt = n => n.toLocaleString('en-US');
export const safe = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
export const tag = (text, type = '', symbol = '') =>
  `<span class="tag ${type}">${symbol ? icon(symbol, 14) : ''}${safe(text)}</span>`;
export const verdict = passed => tag(passed ? 'Pass' : 'Fail', passed ? 'pass' : 'fail', passed ? 'check' : 'fail');
export const stat = (label, value, style = '') =>
  `<div><span>${safe(label)}</span><strong class="${style}">${safe(value)}</strong></div>`;
export const pp = value => `${value > 0.00001 ? '+' : ''}${value.toFixed(2)} pp`;
export const pct = value => value.toFixed(2) + '%';
export const tone = value => Math.abs(value) < 0.000001 ? '' : value > 0 ? 'green' : 'crimson';
export function pressed(selector, attr, value) {
  all(selector).forEach(node => node.setAttribute('aria-pressed', String(node.dataset[attr] === value)));
}

let timer;
export function toast(message) {
  clearTimeout(timer);
  el('toast').textContent = message;
  el('toast').hidden = false;
  timer = setTimeout(() => { el('toast').hidden = true; }, 2500);
}
export async function copy(value, success) {
  try {
    await navigator.clipboard.writeText(value);
    toast(success);
  } catch {
    toast('Clipboard unavailable. Select the text to copy it.');
  }
}
export function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
