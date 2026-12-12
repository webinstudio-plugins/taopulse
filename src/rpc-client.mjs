/** Read-only Substrate JSON-RPC. A live result is all-or-nothing at a finalized hash. */
import { VERIFIED_CHAIN_SNAPSHOTS } from './live-snapshot.mjs';
export { VERIFIED_CHAIN_SNAPSHOTS };

export const RPC_ENDPOINTS = Object.freeze({
  finney: 'https://entrypoint-finney.opentensor.ai:443',
  testnet: 'https://test.finney.opentensor.ai:443',
  test: 'https://test.finney.opentensor.ai:443',
});
export const ENDPOINT_POOLS = {
  finney: [RPC_ENDPOINTS.finney, 'https://lite.chain.opentensor.ai:443', 'https://archive.chain.opentensor.ai:443'],
  testnet: [RPC_ENDPOINTS.testnet, 'https://test.chain.opentensor.ai:443'],
};
export const GENESIS = {
  finney: '0x2f0555cc76fc2840a25a6ea3b9637146806f1f44b090c175ffde2a7e5ab36c03',
  testnet: '0x8f9cf856bf558a14440e75569c9e58594757048d7b3a84b5d25f6bd978263105',
};
// Twox128(pallet) || Twox128(storage item). Both are StorageValue, not Vec.
export const TOTAL_NETWORKS_KEY = '0x658faa385070e074c85bf6b568cf05555f3bb7bcd0a076a48abf8c256d221721';
export const TIMESTAMP_KEY = '0xf0c365c3cf59d671eb72da0e7a4113c49f1f0515f462cdcf84e0f1d6045dfcbb';

export function networkName(name = 'finney') {
  if (name === 'test') return 'testnet';
  if (name !== 'finney' && name !== 'testnet') throw new RangeError('Expected network finney, test or testnet');
  return name;
}

function readLE(hex, bytes) {
  if (typeof hex !== 'string' || !/^0x[0-9a-f]+$/i.test(hex) || hex.length !== 2 + 2 * bytes) {
    throw new TypeError(`Expected exactly ${bytes} SCALE bytes`);
  }
  const n = Number(BigInt('0x' + hex.slice(2).match(/../g).reverse().join('')));
  if (!Number.isSafeInteger(n)) throw new RangeError('SCALE value exceeds safe integer precision');
  return n;
}
export const decodeScaleU16 = hex => readLE(hex, 2);
export const decodeScaleU64 = hex => readLE(hex, 8);
export const decodeTotalNetworks = decodeScaleU16;

/** Decode only the compact prefix (v1 compatibility). Reject truncation and noncanonical encodings. */
export function decodeScaleCompact(bytes) {
  if (!(bytes instanceof Uint8Array || Array.isArray(bytes)) || !bytes.length) return null;
  const mode = bytes[0] & 3;
  const size = mode === 3 ? (bytes[0] >>> 2) + 4 : 1 << mode;
  const offset = mode === 3 ? 1 : 0;
  if (size > 7 || bytes.length < size + offset) return null;
  let value = 0n;
  for (let i = size + offset - 1; i >= 0; i--) {
    if (!Number.isInteger(bytes[i]) || bytes[i] < 0 || bytes[i] > 255) return null;
    if (i >= offset) value = value * 256n + BigInt(bytes[i]);
  }
  if (mode !== 3) value >>= 2n;
  else if (!bytes[size]) return null;
  if (value < [0n, 64n, 16384n, 1n << 30n][mode] || value > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(value);
}

export function parseRpcResponse(payload, id = 1) {
  if (!payload || payload.jsonrpc !== '2.0' || payload.id !== id ||
      Object.hasOwn(payload, 'result') === Object.hasOwn(payload, 'error')) {
    throw new TypeError('Malformed JSON-RPC 2.0 response or mismatched id');
  }
  if (payload.error !== undefined) {
    throw new Error(`RPC error ${payload.error?.code}: ${String(payload.error?.message).slice(0, 160)}`);
  }
  return payload.result;
}

async function post(endpoint, body, signal, fetchFn) {
  const response = await fetchFn(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal, redirect: 'error', credentials: 'omit', cache: 'no-store',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export async function callJsonRpc(endpoint, method, params = [], timeoutMs = 5000, fetchFn = fetch) {
  const payload = await post(endpoint, { jsonrpc: '2.0', id: 1, method, params }, AbortSignal.timeout(timeoutMs), fetchFn);
  return parseRpcResponse(payload);
}

// A node may reorder batch responses. Never associate a result with its array position.
export async function rpcBatch(endpoint, calls, signal, fetchFn = fetch) {
  const requests = calls.map(([method, params = []], i) => ({ jsonrpc: '2.0', id: i + 1, method, params }));
  const replies = await post(endpoint, requests, signal, fetchFn);
  if (!Array.isArray(replies) || replies.length !== requests.length) throw new Error('Incomplete RPC batch');
  const indexed = new Map(replies.map(item => [item?.id, item]));
  return requests.map(({ id }) => parseRpcResponse(indexed.get(id), id));
}

function hash(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-f]{64}$/i.test(value)) throw new Error('Invalid block hash or state root');
  return value.toLowerCase();
}

async function readFinalized(network, endpoint, timeoutMs, fetchFn) {
  const signal = AbortSignal.timeout(timeoutMs);
  const [chain, genesis, head, health] = await rpcBatch(endpoint, [
    ['system_chain'], ['chain_getBlockHash', [0]], ['chain_getFinalizedHead'], ['system_health'],
  ], signal, fetchFn);
  if (chain !== 'Bittensor' || hash(genesis) !== GENESIS[network]) throw new Error('Chain identity mismatch');
  if (!Number.isSafeInteger(health?.peers) || health.peers < 0 || typeof health.isSyncing !== 'boolean') {
    throw new Error('Invalid system_health response');
  }
  const blockHash = hash(head);
  const [header, runtime, totalNetworks, timestampNow] = await rpcBatch(endpoint, [
    ['chain_getHeader', [blockHash]], ['state_getRuntimeVersion', [blockHash]],
    ['state_getStorage', [TOTAL_NETWORKS_KEY, blockHash]], ['state_getStorage', [TIMESTAMP_KEY, blockHash]],
  ], signal, fetchFn);
  if (typeof header?.number !== 'string' || !/^0x[0-9a-f]{1,8}$/i.test(header.number)) throw new Error('Invalid block height');
  if (typeof runtime?.specName !== 'string' || !runtime.specName ||
      !Number.isSafeInteger(runtime.specVersion) || runtime.specVersion < 0) throw new Error('Invalid runtime version');
  const blockNumber = Number(header.number);
  const activeSubnetsCount = decodeTotalNetworks(totalNetworks);
  const blockTimeMs = decodeScaleU64(timestampNow);
  if (!blockNumber || !activeSubnetsCount || !blockTimeMs) throw new Error('Missing finalized state');
  return {
    network, endpoint, chain, genesisHash: genesis, blockHash, blockNumber, blockHex: header.number,
    parentHash: hash(header.parentHash), stateRoot: hash(header.stateRoot),
    blockTimestamp: new Date(blockTimeMs).toISOString(),
    specName: runtime.specName, specVersion: runtime.specVersion, peers: health.peers, isSyncing: health.isSyncing,
    activeSubnetsCount, scale: { totalNetworks, timestampNow },
    capturedAt: new Date().toISOString(), source: 'live-rpc',
  };
}

export async function probeChainTelemetry({ network = 'finney', timeoutMs = 6000, fetchFn = fetch, requireLive = false } = {}) {
  network = networkName(network);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new RangeError('Invalid timeout in ms');
  const start = Date.now();
  const errors = [];
  for (const endpoint of ENDPOINT_POOLS[network]) {
    try {
      const data = await readFinalized(network, endpoint, timeoutMs, fetchFn);
      return { ...data, latencyMs: Date.now() - start };
    } catch (error) {
      errors.push(`${new URL(endpoint).hostname} — ${error.message}`);
    }
  }
  const fallbackReason = errors.join(' / ');
  if (requireLive) throw new Error(`No live ${network} data. ${fallbackReason}`);
  return { ...VERIFIED_CHAIN_SNAPSHOTS[network], latencyMs: Date.now() - start, fallbackReason };
}

export async function probeChainInBrowser(network = 'finney') {
  network = networkName(network);
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    try {
      const response = await fetch(`./api/live-chain?network=${network}`, { signal: AbortSignal.timeout(20000) });
      if (response.ok) {
        const data = await response.json();
        if (data.network === network && data.genesisHash === GENESIS[network]) return data;
      }
    } catch { /* A local static server may not have a proxy. */ }
  }
  return probeChainTelemetry({ network, timeoutMs: 4500 });
}
