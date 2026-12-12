export const COSINE_LIMIT = 0.985;
export const sum = values => values.reduce((a, b) => a + b, 0);
export const mean = values => values.length ? sum(values) / values.length : 0;
export const unit = value => Math.min(1, Math.max(0, value));

export function inRange(value, label, min, max, integer = false) {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new RangeError(`${label} must be ${integer ? 'an integer' : 'a number'} in [${min}, ${max}]`);
  }
  return value;
}

export function checkVector(values, length = values?.length, label = 'vector') {
  if (!Array.isArray(values) || values.length !== length) throw new TypeError(`Invalid ${label} dimensions`);
  for (const value of values) {
    if (!Number.isFinite(value) || value < 0) throw new TypeError(`${label} must be finite and non-negative`);
  }
  const total = sum(values);
  if (!Number.isFinite(total)) throw new RangeError(`${label} sum exceeds numeric range`);
  return total;
}

export function normalizeVector(values) {
  const total = checkVector(values);
  return values.map(value => total ? value / total : 0);
}

export function cosineSimilarity(a, b) {
  if (a.length !== b.length) throw new RangeError('Cosine vectors must have the same length');
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) throw new TypeError('Invalid cosine input');
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  const product = aa * bb;
  // Keep the usual normalized-weight path allocation-free. For extreme raw
  // scores the squared norms or their product can underflow or overflow.
  if (!Number.isFinite(product) || Math.min(aa, bb, product) < 2 ** -1022) {
    let peakA = 0, peakB = 0;
    for (let i = 0; i < a.length; i++) {
      peakA = Math.max(peakA, Math.abs(a[i]));
      peakB = Math.max(peakB, Math.abs(b[i]));
    }
    if (!peakA || !peakB) return 0;
    return cosineSimilarity(Array.from(a, x => x / peakA), Array.from(b, x => x / peakB));
  }
  return Math.max(-1, Math.min(1, dot / Math.sqrt(product)));
}

// Population Gini. The finite-sample maximum is (n-1)/n.
export function computeGini(values) {
  const total = checkVector(values);
  if (!total) return 0;
  const n = values.length;
  return unit(values.slice().sort((a, b) => a - b)
    .reduce((acc, x, i) => acc + (2 * i + 1 - n) * (x / total), 0) / n);
}

export function computeHHI(stakes) {
  return sum(normalizeVector(stakes).map(s => s * s));
}

export function lorenzCurve(stakes) {
  const shares = normalizeVector(stakes).sort((a, b) => a - b);
  let cumulative = 0;
  return [[0, 0], ...shares.map((s, i) => [(i + 1) / shares.length, unit(cumulative += s)])];
}

// Decimal tie-break for thresholds within the floating-point summation error
// bound. Comparing 0.7 + 0.2 with 0.9 directly can depend on input order.
function decimal(value) {
  const [raw, exponent = '0'] = String(value).split('e');
  const [whole, fraction = ''] = raw.split('.');
  return { digits: BigInt(whole + fraction), places: fraction.length - Number(exponent) };
}

function exactIndex(stakes, order, threshold) {
  const values = stakes.map(decimal);
  const places = Math.max(...values.map(v => v.places));
  const units = values.map(v => v.digits * 10n ** BigInt(places - v.places));
  const fraction = decimal(threshold);
  const limit = units.reduce((a, b) => a + b, 0n) * fraction.digits;
  const scale = 10n ** BigInt(fraction.places);
  let count = 0n;
  return order.findIndex(i => (count += units[i]) * scale >= limit);
}

export function stakeThresholdIndex(stakes, order, total, threshold) {
  const cutoff = total * threshold;
  const roundoff = Number.EPSILON * total * (2 * stakes.length + 2);
  let cumulative = 0;
  for (let i = 0; i < order.length; i++) {
    cumulative += stakes[order[i]];
    if (Math.abs(cumulative - cutoff) <= roundoff) return exactIndex(stakes, order, threshold);
    if (cumulative > cutoff) return i;
  }
  return order.length - 1;
}

export function computeNakamoto(stakes, threshold = 0.51) {
  inRange(threshold, 'threshold', Number.MIN_VALUE, 1);
  const total = checkVector(stakes);
  if (!total) return 0;
  const order = stakes.map((_, i) => i).sort((a, b) => stakes[b] - stakes[a]);
  return stakeThresholdIndex(stakes, order, total, threshold) + 1;
}

/** Connected components of the strict, undirected threshold graph. No direction of copying is inferred. */
export function detectWeightCopying(weights, validators = [], threshold = COSINE_LIMIT) {
  inRange(threshold, 'threshold', 0, 1);
  const shares = normalizeVector(weights.map((_, i) => validators[i]?.stake ?? 0));
  const matrix = weights.map(row => weights.map(() => 0));
  const adjacent = weights.map(() => []);
  const alerts = [];
  for (let i = 0; i < weights.length; i++) {
    matrix[i][i] = weights[i].some(Boolean) ? 1 : 0;
    for (let j = i + 1; j < weights.length; j++) {
      const similarity = cosineSimilarity(weights[i], weights[j]);
      matrix[i][j] = matrix[j][i] = similarity;
      if (similarity > threshold) {
        adjacent[i].push(j);
        adjacent[j].push(i);
        alerts.push({
          valA: i, valB: j, labelA: validators[i]?.label ?? `V${i}`, labelB: validators[j]?.label ?? `V${j}`,
          similarity, combinedStakeShare: shares[i] + shares[j],
        });
      }
    }
  }
  const seen = new Set();
  const clusters = [];
  for (let i = 0; i < weights.length; i++) {
    if (seen.has(i) || !adjacent[i].length) continue;
    const members = [i];
    seen.add(i);
    for (const current of members) {
      for (const next of adjacent[current]) {
        if (!seen.has(next)) {
          seen.add(next);
          members.push(next);
        }
      }
    }
    clusters.push({ members, stakeShare: sum(members.map(idx => shares[idx])) });
  }
  return { matrix, alerts, clusters, threshold };
}
