/** Only write after both networks pass live, height and freshness checks. */
import { writeFile } from 'node:fs/promises';
import { probeChainTelemetry, rpcBatch, decodeScaleU16 } from '../src/rpc-client.mjs';

const netuids = [1, 8, 9, 18, 19, 64];
// Twox128(SubtensorModule) || Twox128(item) || Identity(SCALE u16 netuid)
const prefix = '0x658faa385070e074c85bf6b568cf0555';
const fields = {
  tempo: '7641384bb339f3758acddfd7053d3317',
  kappaU16: '06d22dc781f44e506e51707fab5eea4d',
};

async function capture(network) {
  const data = await probeChainTelemetry({ network, requireLive: true, timeoutMs: 12000 });
  const { endpoint, blockHash, blockNumber, blockTimestamp, isSyncing } = data;
  if (isSyncing || Math.abs(Date.now() - Date.parse(blockTimestamp)) > 300000) {
    throw new Error(`Refusing stale or syncing ${network} snapshot`);
  }
  const calls = [['chain_getBlockHash', [blockNumber]]];
  if (network === 'finney') {
    for (const id of netuids) {
      const uid = Buffer.alloc(2);
      uid.writeUInt16LE(id);
      for (const key of Object.values(fields)) calls.push(['state_getStorage', [prefix + key + uid.toString('hex'), blockHash]]);
    }
  }
  const [canonical, ...values] = await rpcBatch(endpoint, calls, AbortSignal.timeout(12000));
  if (blockHash !== canonical) throw new Error('Finalized height/hash mismatch');
  if (network === 'finney') {
    data.calibration = Object.fromEntries(netuids.map(id => [
      id, Object.fromEntries(Object.keys(fields).map(key => [key, decodeScaleU16(values.shift())])),
    ]));
  }
  console.log(network, blockNumber, blockHash, data.capturedAt, data.activeSubnetsCount, data.specVersion);
  return { ...data, source: 'verified-snapshot' };
}

const finney = await capture('finney');
const testnet = await capture('testnet');
const output = '// Read-only HTTPS captures. Regenerate with node scripts/refresh-snapshot.mjs.\n' +
  'export const VERIFIED_CHAIN_SNAPSHOTS = ' + JSON.stringify({ finney, testnet }, null, 2) + ';\n';
await writeFile(new URL('../docs/lib/live-snapshot.mjs', import.meta.url), output);
