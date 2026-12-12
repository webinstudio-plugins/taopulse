import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { GENESIS, networkName } from '../src/rpc-client.mjs';

const [path, chain] = process.argv.slice(2);
const data = JSON.parse(await readFile(path, 'utf8'));
assert.equal(data.network, networkName(chain));
assert.equal(data.source, 'live-rpc');
assert.equal(data.genesisHash, GENESIS[data.network]);
assert.equal(data.isSyncing, false);
assert.ok(data.specVersion > 0);
assert.match(data.blockHash, /^0x[0-9a-f]{64}$/);
assert.notEqual(data.blockHash, data.parentHash);
assert.equal(Number(data.blockHex), data.blockNumber);
assert.equal(Buffer.from(data.scale.totalNetworks.slice(2), 'hex').readUInt16LE(), data.activeSubnetsCount);
assert.equal(Buffer.from(data.scale.timestampNow.slice(2), 'hex').readBigUInt64LE(), BigInt(Date.parse(data.blockTimestamp)));
for (const utc of [data.blockTimestamp, data.capturedAt]) assert.ok(Math.abs(Date.now() - Date.parse(utc)) < 300_000);
console.log(data.network, data.endpoint, data.blockNumber, data.blockHash, data.blockTimestamp,
  'specVersion', data.specVersion, 'TotalNetworks', data.activeSubnetsCount, 'peers', data.peers);
