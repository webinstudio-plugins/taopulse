// Read-only HTTPS captures. Regenerate with node scripts/refresh-snapshot.mjs.
export const VERIFIED_CHAIN_SNAPSHOTS = {
  "finney": {
    "network": "finney",
    "endpoint": "https://entrypoint-finney.opentensor.ai:443",
    "chain": "Bittensor",
    "genesisHash": "0x2f0555cc76fc2840a25a6ea3b9637146806f1f44b090c175ffde2a7e5ab36c03",
    "blockHash": "0xb10707733f2e340830f26ac61285bb57fa7322022d44c8fe7b4c045a01b4658d",
    "blockNumber": 9707279,
    "blockHex": "0x941f0f",
    "parentHash": "0xa83786684fe80cbb3b86357965b57c06b76b074dd795edc8dd02fc1d793d7c04",
    "stateRoot": "0x1be256d1fb3cfe103631418bb57d6618b9f18bf5cc5b918aca4985c94cc8d6e9",
    "blockTimestamp": "2026-12-12T16:06:48.000Z",
    "specName": "node-subtensor",
    "specVersion": 502,
    "peers": 128,
    "isSyncing": false,
    "activeSubnetsCount": 138,
    "scale": {
      "totalNetworks": "0x8a00",
      "timestampNow": "0xc0c5016ba2010000"
    },
    "capturedAt": "2026-12-12T16:07:20.496Z",
    "source": "verified-snapshot",
    "latencyMs": 1821,
    "calibration": {
      "1": {
        "tempo": 99,
        "kappaU16": 32767
      },
      "8": {
        "tempo": 360,
        "kappaU16": 32767
      },
      "9": {
        "tempo": 360,
        "kappaU16": 32767
      },
      "18": {
        "tempo": 1800,
        "kappaU16": 32767
      },
      "19": {
        "tempo": 7200,
        "kappaU16": 32767
      },
      "64": {
        "tempo": 360,
        "kappaU16": 32767
      }
    }
  },
  "testnet": {
    "network": "testnet",
    "endpoint": "https://test.finney.opentensor.ai:443",
    "chain": "Bittensor",
    "genesisHash": "0x8f9cf856bf558a14440e75569c9e58594757048d7b3a84b5d25f6bd978263105",
    "blockHash": "0xe3fa99e9469bf40a0246208f428e84d00580d5aeb2dbaa560d80389c69870df8",
    "blockNumber": 8645620,
    "blockHex": "0x83ebf4",
    "parentHash": "0x5914537dcaab8500cd4d57a8a7a83679742ce20166fd2f7826e4ab6d86dac650",
    "stateRoot": "0x389304191936aef85d4104451b5c9b080b677a5940cf8a2b9c7ed3e02ab0de81",
    "blockTimestamp": "2026-12-12T16:06:48.000Z",
    "specName": "node-subtensor",
    "specVersion": 502,
    "peers": 26,
    "isSyncing": false,
    "activeSubnetsCount": 705,
    "scale": {
      "totalNetworks": "0xc102",
      "timestampNow": "0xc0c5016ba2010000"
    },
    "capturedAt": "2026-12-12T16:07:22.592Z",
    "source": "verified-snapshot",
    "latencyMs": 1773
  }
};
