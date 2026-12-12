// Hand-drawn, local SVG icons share a 24-unit grid.
const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  flask: 'M8 3h8 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 13h8',
  scan: 'M3 8V4q0-1 1-1h4 M16 3h4q1 0 1 1v4 M21 16v4q0 1-1 1h-4 M8 21H4q-1 0-1-1v-4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M15 15l3 3',
  shield: 'M12 2 3.8 5v6.4Q4 18 12 22q8-4 8.2-10.6V5z M8.5 12l2.4 2.5 4.8-5.3',
  network: 'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M8 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M22 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M10 8l-4 7m8-7 4 7M8 18h8',
  down: 'm6 9 6 6 6-6',
  external: 'M7 17 18 6 M7 6h11v11',
  refresh: 'M20.5 9A9 9 0 0 0 5 6L3 9 M3 3v6h6 M3.5 15A9 9 0 0 0 19 18l2-3 M21 21v-6h-6',
  reset: 'M3 4v6h6 M3.5 10a8.5 8.5 0 1 1 2 8',
  terminal: 'M4 6l6 6-6 6 M13 18h7',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  sliders: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 4h4v4H7z M13 10h4v4h-4z M9 16h4v4H9z',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7.5v.3',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  upload: 'M12 15V3m-5 5 5-5 5 5 M4 15v5h16v-5',
  fingerprint: 'M3 12C2 0 21-1 21 12M6 18c1-3-1-10 4-11q8-2 8 7l1 4 M3 16v-1M9 21q1-3 1-8c0-4 4-4 4 0q0 5 2 7 M12 21v-3',
  text: 'M4 6h16M4 12h12M4 18h9',
  eye: 'M2 12Q12-4 22 12 12 28 2 12 M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  trend: 'm3 18 6-7 4 4 8-10 M15 5h6v6',
  cortex: 'M9 3H6v3H3v12h3v3h3M15 3h3v3h3v12h-3v3h-3M8 12h2l2-5 2 10 2-5',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
  alert: 'M12 3 2 21h20z M12 9v5m0 3v.3',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  box: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',
  hash: 'M10 3 6 21M18 3l-4 18M3 9h18M2 15h18',
  check: 'm5 12 4 4 10-10',
  fail: 'M6 6l12 12M18 6 6 18',
  wave: 'M2 12h5l3-9 4 18 3-9h5',
  users: 'M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 3q7 4 0 8M18 14q4 1 4 7',
  radio: 'M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M8 7q-5 5 0 10M16 7q5 5 0 10M5 4q-8 8 0 16M19 4q8 8 0 16',
  chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  code: 'm8 5-6 7 6 7m8-14 6 7-6 7M14 3l-4 18',
  github: 'M9 21v-3c-4 1-4-2-6-2M15 21v-3q0-2-1-2.5c7-.5 8-7 5-9 0-1 .5-2 0-4q-2 0-4 1.5a13 13 0 0 0-6 0Q7 2.5 5 2.5q-.5 2 0 4c-3 2-2 8.5 5 9Q9 16 9 18',
};

export function icon(name, size = 17) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const point = (x, y, r = 2) => `<circle cx="${x}" cy="${y}" r="${r + 3}" opacity=".14" fill="currentColor" stroke="none"/>
  <circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;

function blocks() {
  return repeat(3, i => `<g transform="translate(0 ${31 - i * 15})" opacity="${0.53 + 0.22 * i}">
    <path d="M22 28 58 10 94 28 58 46Z" fill="#10354e"/>
    <path d="M22 28v8l36 18 36-18v-8L58 46Z" fill="#0e2234"/><path d="M58 46v8"/>
    <path d="M31 23.5 67 41.5M40 19 76 37M49 14.5 85 32.5M31 32.5l36-18M40 37l36-18M49 41.5l36-18" opacity=".36"/>
  </g>`) + point(58, 10) + point(94, 28) + point(22, 28);
}

function processor() {
  return `<g transform="translate(58 47) rotate(30) skewX(-11)">
    ${repeat(4, side => `<g transform="rotate(${side * 90})" opacity=".78">
      ${repeat(5, k => `<path d="M${k * 8 - 16} -21v-6l${(k - 2) * 4} -5v-${4 + k % 3 * 3}" opacity=".8"/>
      ${point(k * 12 - 24, -36 - k % 3 * 3, 1.45)}`)}
    </g>`)}
    <rect x="-22" y="-22" width="44" height="44" rx="4" fill="currentColor" fill-opacity=".11"/>
    <rect x="-16" y="-16" width="32" height="32" rx="2" opacity=".5"/>
    ${repeat(3, i => repeat(3, j => `<rect x="${i * 8 - 11}" y="${j * 8 - 11}" width="6" height="6" stroke="none" fill="currentColor" opacity="${0.28 + 0.13 * (i + j)}"/>`))}
  </g>`;
}

function globe() {
  return `<g transform="translate(58 47) rotate(-23)">
    <circle r="34" fill="currentColor" fill-opacity=".045"/>
    <g opacity=".62"><ellipse rx="25" ry="34"/><ellipse rx="12" ry="34"/>
    <ellipse rx="34" ry="12"/><path d="M-31-14 Q0 2 31-14M-31 14Q0 32 31 14 M-31-14Q0-32 31-14M-31 14Q0-2 31 14"/></g>
    <path d="M-25-23Q-70-8-36 3T39 6Q59-2 30-13" stroke-dasharray="2 2"/>
    ${point(-31, 14)}${point(25, -23)}${point(-10, -17)}${point(11, 10)}${point(35, 7)}${point(-45, -8)}
  </g>`;
}

function nodes() {
  const coordinates = [[13, 50], [38, 19], [65, 11], [91, 31], [100, 63], [69, 81], [33, 71], [57, 46], [68, 27], [78, 60], [32, 43]];
  return coordinates.map(([x, y], i) => coordinates.slice(i + 1).map(([a, b]) => {
    const d = Math.hypot(a - x, b - y);
    if (d > 56) return '';
    return `<path d="M${x} ${y}L${a} ${b}" opacity="${1 - d / 74}"/>`;
  }).join('')).join('') + coordinates.map(([x, y], i) => point(x, y, i === 7 ? 4 : 2.35)).join('');
}

// Illustrations indicate the kind of reading. They do not encode historical samples.
export function telemetryArt(index) {
  return `<svg class="telemetry-art" viewBox="0 0 116 94" fill="none" aria-hidden="true" stroke="currentColor"
    stroke-linejoin="round" stroke-width="1.15">${[blocks, processor, globe, nodes][index]()}</svg>`;
}
