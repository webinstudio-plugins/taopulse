/** Canonical JSON for the packet's JSON-only data model. UTF-16 key order, UTF-8 bytes. */
export function canonicalJson(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value)) {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + Array.from(value, canonicalJson).join(',') + ']';
  if (typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError('Only finite, plain JSON values can be checksummed');
  }
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

export async function sha256(data) {
  const bytes = new TextEncoder().encode(data);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export async function createPacket(report) {
  if (Object.hasOwn(report, 'checksum')) throw new Error('Expected an unchecksummed report');
  const body = { ...report, checksumAlgorithm: 'SHA-256' };
  const canonical = canonicalJson(body);
  // Snapshot before yielding to Web Crypto. A mutable UI must not race the digest.
  return { ...JSON.parse(canonical), checksum: await sha256(canonical) };
}

export async function verifyPacket(packet, expected = undefined) {
  if (!packet || typeof packet !== 'object' || packet.checksumAlgorithm !== 'SHA-256' ||
      typeof packet.checksum !== 'string' || !/^[0-9a-f]{64}$/.test(packet.checksum)) return false;
  const { checksum, ...body } = packet;
  if (expected !== undefined && checksum !== expected) return false;
  return (await sha256(canonicalJson(body))) === checksum;
}
