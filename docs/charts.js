import { COSINE_LIMIT } from './lib/engine.mjs';

const cyan = '#38bdf8', red = '#f43f5e';
const fmt = n => Number(n.toFixed(2));
const line = (x1, y1, x2, y2, attrs = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs}/>`;
const text = (x, y, value, anchor = 'middle', attrs = '') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" ${attrs}>${value}</text>`;
const areaGradient = (id, color) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="${color}" stop-opacity=".23"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/>
  </linearGradient>`;

export function topologySvg(audit) {
  const points = audit.validators.map((v, i) => {
    const angle = Math.PI * (i - 2.5) / 4;
    const x = fmt(220 + 128 * Math.cos(angle)), y = fmt(124 + 95 * Math.sin(angle));
    return { ...v, x, y, r: fmt(4 + 16 * Math.sqrt(v.stakeShare)), color: v.inCluster ? red : cyan };
  });
  const edges = [], flagged = [];
  for (const [i, a] of points.entries()) {
    for (const b of points.slice(i + 1)) {
      const cos = audit.similarityMatrix[a.uid][b.uid];
      const alert = cos > COSINE_LIMIT;
      const style = alert ? `stroke="${red}" stroke-width="1.7" opacity=".88"`
        : `stroke="${cyan}" opacity="${Math.max(0.1, (cos - 0.65) * 1.15)}"`;
      (alert ? flagged : edges).push(line(a.x, a.y, b.x, b.y, style));
    }
  }
  const nodes = points.map(v => {
    const sign = v.x > 220 ? 1 : -1, anchor = sign === 1 ? 'start' : 'end';
    const labelX = v.x + sign * (v.r + 11);
    const percent = (100 * v.stakeShare).toFixed(1) + '%';
    return `<g class="graph-node" tabindex="0" role="link" data-uid="${v.uid}" aria-label="Inspect ${v.label}, ${percent} stake">
      <circle cx="${v.x}" cy="${v.y}" r="${v.r + 6}" fill="${v.color}" opacity=".12"/>
      <circle cx="${v.x}" cy="${v.y}" r="${v.r + 1}" fill="#0c1722" stroke="${v.color}" stroke-width="1.3"/>
      <circle cx="${v.x}" cy="${v.y}" r="${v.r - 2}" fill="${v.color}"/>
      ${text(labelX, v.y - 1, v.label, anchor, 'class="node-id"')}
      ${text(labelX, v.y + 13, percent, anchor, 'class="node-share"')}
    </g>`;
  }).join('');
  return `<svg viewBox="0 0 440 248" role="group" aria-label="Eight stake-sized validator nodes. Red links exceed the cosine threshold.">
    <g fill="none" stroke="#293e53" stroke-dasharray="2 5" opacity=".65">
    <ellipse cx="220" cy="124" rx="147" ry="112"/><ellipse cx="220" cy="124" rx="96" ry="70"/></g>
    ${edges.join('')}${flagged.join('')}${nodes}</svg>`;
}

export function heatColor(cos) {
  const t = Math.max(0, Math.min(1, (cos - 0.70) / 0.285));
  return `rgb(${Math.round(17 + 9 * t)},${Math.round(40 + 77 * t)},${Math.round(63 + 93 * t)})`;
}

export function heatmapSvg(audit, compact) {
  const left = 33, top = 27, dx = 63, dy = 48;
  const center = 'dominant-baseline="central"';
  let markup = `<defs><pattern id="self" width="6" height="6" patternUnits="userSpaceOnUse">
    <path d="M0,6L6,0" stroke="#243342" stroke-width="1"/></pattern></defs>`;
  for (const [i, row] of audit.similarityMatrix.entries()) {
    markup += text(left + dx * (i + 0.5), 13, `V${i}`, 'middle', center);
    markup += text(13, top + dy * (i + 0.5), `V${i}`, 'middle', center);
    for (const [j, cos] of row.entries()) {
      const self = i === j, alert = !self && cos > COSINE_LIMIT;
      const fill = self ? 'url(#self)' : alert ? '#a52143' : heatColor(cos);
      const x = left + j * dx, y = top + i * dy;
      const digits = cos.toFixed(alert ? 4 : 3);
      const val = self ? '—' : compact ? digits.replace(/^0/, '') : digits;
      markup += `<g data-pair="${i},${j}" role="button" tabindex="-1"
          aria-label="V${i} and V${j}, cosine ${cos.toFixed(5)}${alert ? ', flagged' : ''}" class="cell${alert ? ' flagged' : ''}">
        <rect x="${x + 2}" y="${y + 2}" width="${dx - 4}" height="${dy - 4}" rx="5" fill="${fill}"/>
        ${text(x + dx / 2, y + dy / 2, val, 'middle', center)}
      </g>`;
    }
  }
  return markup;
}

function viewport(svg, pad) {
  const width = svg.clientWidth, height = svg.clientHeight;
  const [left, top, right, bottom] = pad;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  return {
    left, top, width, bottom: height - bottom, right: width - right,
    x: fraction => fmt(left + fraction * (width - left - right)),
    y: fraction => fmt(height - bottom - fraction * (height - bottom - top)),
  };
}

export function drawLorenz(svg, points) {
  const { left, bottom, right, x, y } = viewport(svg, [38, 12, 18, 24]);
  let grid = '';
  for (let n = 0; n <= 100; n += 25) {
    const row = y(n / 100);
    grid += line(left, row, right, row, 'class="grid-line"') + text(left - 7, row + 3, n + '%', 'end');
    grid += text(x(n / 100), bottom + 19, n + '%');
  }
  const coords = points.map(([a, b]) => `${x(a)},${y(b)}`).join(' ');
  svg.innerHTML = `<defs>${areaGradient('lorenzGradient', cyan)}</defs>${grid}
    ${line(left, bottom, right, y(1), 'stroke="#8b9daf" stroke-width="1.4" stroke-dasharray="4 5"')}
    <polygon points="${coords} ${right},${bottom}" fill="url(#lorenzGradient)"/>
    <polyline points="${coords}" fill="none" stroke="${cyan}" stroke-width="2.3"/>
    ${points.map(([a, b]) => `<circle cx="${x(a)}" cy="${y(b)}" r="3.1" fill="#101a26" stroke="${cyan}" stroke-width="1.8">
      <title>Bottom ${a * 100}% of validators hold ${(100 * b).toFixed(2)}% of stake</title></circle>`).join('')}`;
}

function scale(values) {
  const low = Math.min(...values), high = Math.max(...values);
  const span = Math.max(high - low, 1);
  const unit = [0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 250, 500, 1000, 2500]
    .find(v => v * 5 >= span);
  const min = low < span ? 0 : Math.floor((low - 0.08 * span) / unit) * unit;
  const max = Math.max(min + 4 * unit, Math.ceil((high + 0.08 * span) / unit) * unit);
  return { min, max, unit };
}

export function drawReplay(svg, sim, key) {
  const rows = [sim.baseline.history, sim.mitigated.history];
  const { min, max, unit } = scale(rows.flat().map(row => row[key]));
  const ticks = [];
  for (let p = min; p <= max; p += unit) ticks.push(p);
  // Flat replays can show 100.25% instead of whole percentages. Reserve
  // eight pixels per monospace character plus the axis gap and outer inset.
  const digits = Math.max(...ticks.map(p => String(p).length + 1));
  const { left, width, top, bottom, right, x, y } = viewport(svg, [Math.max(46, 8 * digits + 14), 16, 17, 30]);
  const xAt = i => x(i / (rows[0].length - 1));
  const yAt = value => y((value - min) / (max - min));
  let grid = '';
  for (const p of ticks) {
    const pos = yAt(p);
    grid += line(left, pos, right, pos, 'class="grid-line"') + text(left - 10, pos + 4, p + '%', 'end');
  }
  for (const [i, row] of rows[0].entries()) {
    const tick = i === 0 || row.epoch % (width < 500 ? 5 : 2) === 0;
    if (tick) grid += text(xAt(i), bottom + 21, `E${row.epoch}`);
  }
  const areas = [], lines = [];
  rows.forEach((data, series) => {
    const color = series ? cyan : red;
    const coords = data.map((row, i) => `${xAt(i)},${yAt(row[key])}`).join(' ');
    areas.push(`<polygon fill="url(#series${series})" points="${left},${bottom} ${coords} ${right},${bottom}"/>`);
    lines.push(`<polyline data-series="${series}" points="${coords}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      ${data.map((row, i) => `<circle cx="${xAt(i)}" cy="${yAt(row[key])}" r="${i === data.length - 1 ? 4.3 : 2.5}"
        fill="#0f1822" stroke="${color}" stroke-width="1.8"/>`).join('')}`);
  });
  svg.innerHTML = `<defs>${areaGradient('series0', red)}${areaGradient('series1', cyan)}</defs>
    ${grid}${areas.join('')}${lines.join('')}<g id="cursor"></g>`;
  const cursor = svg.querySelector('#cursor');
  const tip = document.getElementById('chartTooltip');
  let selected = rows[0].length - 1;
  function inspect(index) {
    selected = Math.max(0, Math.min(index, rows[0].length - 1));
    const xpos = xAt(selected);
    cursor.innerHTML = line(xpos, top, xpos, bottom, 'stroke="#a4b2c3" stroke-dasharray="3 4"') +
      rows.map((data, i) => `<circle cx="${xpos}" cy="${yAt(data[selected][key])}" r="5" fill="${i ? cyan : red}" stroke="white"/>`).join('');
    tip.innerHTML = `<strong>Epoch ${selected + 1}</strong><span class="crimson">Baseline ${rows[0][selected][key].toFixed(2)}%</span>
      <span class="cyan">Protected ${rows[1][selected][key].toFixed(2)}%</span>`;
    tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(width - tip.offsetWidth, xpos > width / 2 ? xpos - tip.offsetWidth - 10 : xpos + 10)) + 'px';
  }
  function clear() {
    cursor.replaceChildren();
    tip.hidden = true;
  }
  clear();
  svg.onpointermove = svg.onpointerdown = e => {
    const offset = e.clientX - svg.getBoundingClientRect().left - left;
    inspect(Math.round(offset / (right - left) * (rows[0].length - 1)));
  };
  svg.onkeydown = e => {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      inspect(selected + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Escape') clear();
  };
  svg.onfocus = () => inspect(selected);
  svg.onpointerleave = svg.onblur = clear;
}
