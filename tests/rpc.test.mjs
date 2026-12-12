import test from 'node:test';
import assert from 'node:assert/strict';
import {
  callJsonRpc, decodeScaleCompact, decodeScaleU16, decodeScaleU64, decodeTotalNetworks, ENDPOINT_POOLS, GENESIS,
  networkName, parseRpcResponse, probeChainTelemetry, rpcBatch, TIMESTAMP_KEY, TOTAL_NETWORKS_KEY, VERIFIED_CHAIN_SNAPSHOTS,
} from '../src/rpc-client.mjs';

for (const [title, bytes, expected] of [
  ['zero', [0], 0], ['single-byte maximum', [252], 63], ['two-byte minimum', [1, 1], 64],
  ['vector prefix ignores the following payload', [37, 2, 71], 137], ['two-byte maximum', [253, 255], 16383],
  ['four-byte minimum', [2, 0, 1, 0], 16384], ['30-bit maximum', [254, 255, 255, 255], 2 ** 30 - 1],
  ['large mode minimum', [3, 0, 0, 0, 64], 2 ** 30], ['five value bytes', [7, 0, 0, 0, 0, 1], 2 ** 32],
  ['safe limit', new Uint8Array([15, 255, 255, 255, 255, 255, 255, 31]), Number.MAX_SAFE_INTEGER],
  ['unsafe integer', [15, 0, 0, 0, 0, 0, 0, 32], null], ['overwide integer', [19, 1, 1, 1, 1, 1, 1, 1, 1], null],
  ['missing bytes', null, null], ['empty', [], null], ['truncated two-byte', [1], null],
  ['truncated four-byte', [2, 0, 1], null], ['truncated large mode', [3, 0, 0], null],
  ['nonminimal two-byte', [5, 0], null], ['nonminimal four-byte', [6, 0, 0, 0], null],
  ['leading zero in large mode', [7, 0, 0, 0, 64, 0], null], ['negative byte', [-4], null],
  ['non-byte', [256], null], ['fractional byte', [1, 2.2], null], ['string input', '0x00', null],
]) test(`SCALE compact · ${title}`, () => assert.equal(decodeScaleCompact(bytes), expected));

test('TotalNetworks reads a little-endian u16, never a compact prefix', () => {
  assert.equal(decodeTotalNetworks('0x8a00'), 138);
  assert.equal(decodeTotalNetworks('0xc102'), 705);
  assert.equal(decodeScaleU16('0x1234'), 0x3412);
  assert.equal(decodeScaleU16('0x0000'), 0);
  assert.equal(decodeScaleU16('0xFFFF'), 65535);
});
test('SCALE u64 preserves millisecond precision and rejects unsafe integers', () => {
  assert.equal(decodeScaleU64('0xffffffffffff1f00'), Number.MAX_SAFE_INTEGER);
  assert.throws(() => decodeScaleU64('0x0000000000002000'), /safe/);
  assert.throws(() => decodeScaleU64('0xffff'), /8 SCALE/);
});
for (const hex of [null, 'ffff', '0x123', '0x000000', '0x11_g', 1234]) {
  test(`SCALE u16 rejects malformed storage ${hex}`, () => assert.throws(() => decodeScaleU16(hex)));
}

const HASH = '0x' + '12'.repeat(32);
const ROOT = '0x' + '34'.repeat(32);
const success = (id, result) => ({ jsonrpc: '2.0', id, result });
const respond = data => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });

function mockRpc({ network = 'finney', mutate, unavailable = 0 } = {}) {
  const log = [];
  const fetchFn = async (url, req) => {
    const batch = JSON.parse(req.body);
    log.push({ url, batch, req });
    if (log.length <= unavailable) return new Response('limited', { status: 429 });
    const answers = batch.map(({ id, method, params }) => {
      const results = {
        system_chain: 'Bittensor', system_health: { isSyncing: false, peers: 43 },
        chain_getBlockHash: GENESIS[network], chain_getFinalizedHead: HASH,
        chain_getHeader: { number: '0x1A2B', parentHash: ROOT, stateRoot: ROOT },
        state_getRuntimeVersion: { specName: 'mock-runtime', specVersion: 765 },
        state_getStorage: params[0] === TOTAL_NETWORKS_KEY ? '0x0101' : '0x40a1d36aa2010000',
      };
      return success(id, mutate ? mutate(method, results[method], params) : results[method]);
    });
    return respond(answers.reverse());
  };
  return { fetchFn, log };
}

test('v1 single call uses HTTPS POST, correct params, id and version', async () => {
  const value = await callJsonRpc('https://example.test', 'chain_getHeader', [HASH], 500, async (endpoint, req) => {
    assert.equal(req.method, 'POST');
    assert.equal(req.credentials, 'omit');
    assert.equal(req.redirect, 'error');
    assert.ok(req.signal instanceof AbortSignal);
    assert.deepEqual(JSON.parse(req.body), { jsonrpc: '2.0', id: 1, method: 'chain_getHeader', params: [HASH] });
    return respond(success(1, 0));
  });
  assert.equal(value, 0);
});
test('JSON-RPC preserves explicit null results', () => assert.equal(parseRpcResponse(success(1, null)), null));
test('JSON-RPC propagates service errors', () => {
  assert.throws(() => parseRpcResponse({ jsonrpc: '2.0', id: 1, error: { code: -32601, message: 'missing method' } }), /-32601/);
});
for (const [title, payload] of [
  ['empty body', null], ['wrong protocol', { jsonrpc: '1.0', id: 1, result: true }],
  ['wrong id', success('1', 0)], ['both result and error', { ...success(1, 0), error: { code: 42 } }],
  ['neither result nor error', { jsonrpc: '2.0', id: 1 }],
]) test(`JSON-RPC rejects ${title}`, () => assert.throws(() => parseRpcResponse(payload), /Malformed/));

test('batch rejects duplicate ids even when count is correct', async () => {
  await assert.rejects(rpcBatch('https://example.test', [['a'], ['b']], undefined,
    async () => respond([success(1, 'x'), success(1, 'y')])), /mismatched/);
});
test('batch rejects missing responses', async () => {
  await assert.rejects(rpcBatch('https://example.test', [['a']], undefined, async () => respond([])), /Incomplete/);
});
test('live result is assembled by id, with all state pinned to a single finalized hash', async () => {
  const { fetchFn, log } = mockRpc();
  const result = await probeChainTelemetry({ fetchFn, requireLive: true });
  assert.equal(log.length, 2);
  assert.deepEqual(log[0].batch[1].params, [0]);
  assert.deepEqual(log[1].batch.map(x => x.params), [[HASH], [HASH], [TOTAL_NETWORKS_KEY, HASH], [TIMESTAMP_KEY, HASH]]);
  assert.equal(result.source, 'live-rpc');
  assert.equal(result.blockHash, HASH);
  assert.equal(result.parentHash, ROOT);
  assert.equal(result.blockNumber, 0x1a2b);
  assert.equal(result.activeSubnetsCount, 257);
  assert.equal(result.blockTimestamp, '2026-12-12T15:16:24.000Z');
  assert.equal(result.specVersion, 765);
  assert.equal(result.peers, 43);
  assert.equal(new Date(result.capturedAt).toISOString(), result.capturedAt);
});
for (const network of ['finney', 'testnet']) {
  test(`${network} fails over within the same network on HTTP 429`, async () => {
    const { fetchFn, log } = mockRpc({ network, unavailable: 1 });
    const data = await probeChainTelemetry({ network, fetchFn, requireLive: true });
    assert.equal(data.endpoint, ENDPOINT_POOLS[network][1]);
    assert.equal(data.genesisHash, GENESIS[network]);
    assert.equal(log.length, 3);
  });
  test(`${network} checked-in capture has consistent raw storage, hash and times`, () => {
    const s = VERIFIED_CHAIN_SNAPSHOTS[network];
    assert.equal(s.source, 'verified-snapshot');
    assert.equal(s.network, network);
    assert.equal(s.genesisHash, GENESIS[network]);
    assert.match(s.blockHash, /^0x[0-9a-f]{64}$/);
    assert.notEqual(s.blockHash, s.parentHash);
    assert.equal(s.blockNumber, Number(s.blockHex));
    assert.equal(s.activeSubnetsCount, Buffer.from(s.scale.totalNetworks.slice(2), 'hex').readUInt16LE());
    assert.equal(BigInt(Date.parse(s.blockTimestamp)), Buffer.from(s.scale.timestampNow.slice(2), 'hex').readBigUInt64LE());
    assert.ok(Date.parse(s.capturedAt) >= Date.parse(s.blockTimestamp));
  });
  test(`${network} fallback preserves the original capture including its timestamp`, async () => {
    const { log, fetchFn } = mockRpc({ network, unavailable: 20 });
    const { latencyMs, fallbackReason, ...snapshot } = await probeChainTelemetry({ network, fetchFn });
    const { latencyMs: original, ...expected } = VERIFIED_CHAIN_SNAPSHOTS[network];
    assert.deepEqual(snapshot, expected);
    assert.match(fallbackReason, /HTTP 429/);
    assert.deepEqual(log.map(entry => entry.url), ENDPOINT_POOLS[network]);
    assert.ok(latencyMs >= 0 && original >= 0);
  });
}

test('test alias resolves to testnet and cannot be mistaken for Finney', async () => {
  assert.equal(networkName('test'), 'testnet');
  const data = await probeChainTelemetry({ network: 'test', ...mockRpc({ network: 'testnet' }) });
  assert.equal(data.genesisHash, GENESIS.testnet);
  assert.notEqual(data.genesisHash, GENESIS.finney);
});
test('unsupported network and unreasonable timeout fail before transport', async () => {
  await assert.rejects(probeChainTelemetry({ network: 'other' }), /network/);
  await assert.rejects(probeChainTelemetry({ timeoutMs: 0 }), /timeout/);
});
test('requireLive rejects an offline probe instead of passing cached evidence', async () => {
  await assert.rejects(probeChainTelemetry({ requireLive: true, fetchFn: async () => { throw new Error('offline'); } }), /No live/);
});
test('a timed-out endpoint is aborted and the next one is used', async () => {
  const rpc = mockRpc();
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    const data = await probeChainTelemetry({ timeoutMs: 40, fetchFn: (url, req) => {
      if (url !== ENDPOINT_POOLS.finney[0]) return rpc.fetchFn(url, req);
      return new Promise((_, reject) => req.signal.addEventListener('abort', () => reject(req.signal.reason)));
    } });
    assert.equal(data.endpoint, ENDPOINT_POOLS.finney[1]);
  } finally { clearTimeout(keepAlive); }
});
for (const [title, method, invalid] of [
  ['wrong chain', 'system_chain', 'Other'], ['testnet genesis on mainnet', 'chain_getBlockHash', GENESIS.testnet],
  ['malformed hash', 'chain_getFinalizedHead', '0x01'], ['bad peer count', 'system_health', { peers: -1, isSyncing: false }],
  ['malformed height', 'chain_getHeader', { number: '0x1x', parentHash: ROOT, stateRoot: ROOT }],
  ['missing root', 'chain_getHeader', { number: '0x10', parentHash: ROOT }],
  ['missing specVersion', 'state_getRuntimeVersion', { specName: 'x' }],
  ['truncated storage', 'state_getStorage', '0x89'], ['unavailable storage', 'state_getStorage', null],
]) test(`${title} cannot leak partial live fields into a fallback`, async () => {
  const { fetchFn } = mockRpc({ mutate: (name, result) => name === method ? invalid : result });
  const data = await probeChainTelemetry({ fetchFn });
  assert.equal(data.source, 'verified-snapshot');
  assert.equal(data.blockHash, VERIFIED_CHAIN_SNAPSHOTS.finney.blockHash);
  assert.equal(data.specVersion, VERIFIED_CHAIN_SNAPSHOTS.finney.specVersion);
  assert.ok(data.fallbackReason);
});
