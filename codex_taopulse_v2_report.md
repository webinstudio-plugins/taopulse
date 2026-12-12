# TaoPulse v2.0 verification report

[Verified code `4a7ec0b`](https://github.com/webinstudio-plugins/taopulse/commit/4a7ec0b7e907e2659131ef38abd4116a092bbd5a) · [CI passed](https://github.com/webinstudio-plugins/taopulse/actions/runs/48996687662) · [Pages deployed](https://github.com/webinstudio-plugins/taopulse/actions/runs/48996686136) · [Dashboard](https://webinstudio-plugins.github.io/taopulse/)

## Live telemetry

The [saved Finney observation](docs/lib/live-snapshot.mjs) was captured at **2026-12-12T16:07:20.496Z**. Finalized block **9,707,279** has chain time `2026-12-12T16:06:48.000Z` and hash `0xb10707733f2e340830f26ac61285bb57fa7322022d44c8fe7b4c045a01b4658d`.

The entrypoint reported 128 peers, runtime `specVersion` 502 and SCALE `TotalNetworks` `0x8a00` (138 registered networks). Finney lite and archive matched the block, state root, runtime, timestamp and count. Testnet block 8,645,620 returned `0xc102` (705) and runtime 502. The deployed browser subsequently fetched Finney 9,707,338 and testnet 8,645,679 directly over HTTPS.

## Synthetic replay results

Only κ and tempo calibrate the named profiles. All six topologies and five attacks use synthetic participants and scores. The [floating-point model](README.md#model-and-limits) measures exposure within a reward pool. It cannot estimate real losses or establish misconduct.

| Playbook | Pool | Baseline mean | Liquid Alpha + reveal mean | Matched Δ, 18 epochs | Matched Δ, 498 epochs |
| --- | --- | ---: | ---: | ---: | ---: |
| Weight copying | Dividends | 21.61% | 8.62% | −15.01 pp | −13.95 pp |
| Sybil splitting | Incentives | 26.28% | 23.71% | −2.23 pp | −2.96 pp |
| Stake collusion | Incentives | 89.51% | 80.60% | 0.00 pp | 0.00 pp |
| Epoch oscillation | Dividends | 17.61% | 5.18% | −15.04 pp | −10.63 pp |
| Stale duplicate axons | Incentives | 19.07% | 17.23% | 0.00 pp | 0.00 pp |

Means cover 20 epochs. Matched changes compare identical submission windows after the two-epoch delay in 20- and 500-epoch runs. Majority collusion failed the gate. Its lower mean and that of stale axons reflect delayed onset. Sybil exposure rose from 0.03% to 29.66% at epoch 20. Maximum pool-sum error across all runs was below `4.45 × 10⁻¹⁶`.

## Delivery checks

- **231/231** core checks passed on each of Node 22 and 24. **22/22** Chromium checks passed locally, in CI and on Pages. The three target sizes produced zero console errors or uncaught exceptions. All 360 extra chart configurations fit. [Four screenshots](assets/) measure 1440×900.
- Pages returned **HTTP 200** at `2026-12-12T16:19:11.334Z`. All 27 deployed files matched `docs/` byte for byte.
- [Example input](examples/topology.json) passed 7/7 rules. The downloaded JSON, SARIF 2.1.0, JUnit and Markdown matched local output. The JSON SHA-256 integrity checksum was `d58da4aa7e3b4e6c0c7ef80cda9f0dbd3dc395e5e3c667d15e8da887c36e4898`. Altered packets failed verification. Checksums cannot establish authorship.
- No runtime npm packages, GPU, wallet or payment required. No credentials, recordings, frame directories or local tooling tracked.
