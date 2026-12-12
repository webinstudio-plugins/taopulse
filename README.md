# TaoPulse v2.0

[![TaoPulse CI](https://github.com/webinstudio-plugins/taopulse/actions/workflows/ci.yml/badge.svg)](https://github.com/webinstudio-plugins/taopulse/actions/workflows/ci.yml)
[**Open the dashboard**](https://webinstudio-plugins.github.io/taopulse/) · [Yuma lab](https://webinstudio-plugins.github.io/taopulse/#lab) · [Forensics](https://webinstudio-plugins.github.io/taopulse/#forensics) · [CI gate](https://webinstudio-plugins.github.io/taopulse/#gate) · [Verification report](codex_taopulse_v2_report.md)

Probe Bittensor, inspect a scoring topology and turn a policy violation into a failing pull request check. TaoPulse runs on **Node.js 22+** with no runtime npm packages, wallet, keys, TAO, paid API or GPU. The static dashboard computes reports in your browser.

2026 Bittensor Global Hackathon · Track 2 · Developer Tools & Infrastructure

| Data source | What TaoPulse measures |
| --- | --- |
| **Live Finney or testnet JSON-RPC 2.0** | Finalized block, chain time, runtime version, SCALE network count and node health. A dated snapshot is labeled separately. |
| **Deterministic synthetic benchmarks** | Six modeled topologies and five adversarial replays. Named profiles take κ and tempo from a captured Finney block. All stakes, weights, participants, axons and attacks are synthetic. |
| **Local JSON input** | Your own numeric topology, evaluated offline. You supply the data and its provenance. |

The profile names are scenario labels. A failing benchmark provides no evidence of misconduct or of the current security posture of a real subnet.

![Finney snapshot and synthetic subnet gate](assets/01_finney_overview_gate.png)

## Run locally

From the repository root, no install step is needed.

```sh
node bin/taopulse.mjs probe --network finney --require-live --json
node bin/taopulse.mjs probe --network test
node bin/taopulse.mjs audit --netuid 1
node bin/taopulse.mjs audit --input examples/topology.json --format markdown
node bin/taopulse.mjs sim --attack weight-copy --liquid-alpha on
node --test tests/*.test.mjs
node server.mjs
```

Open [127.0.0.1:4318](http://127.0.0.1:4318/). The server binds to loopback. `PORT` overrides the port. The [CLI](bin/taopulse.mjs) also accepts `help` and `--version`. Existing `--json`, `testnet`, `--copier-stake`, `sybil`, `collusion`, `baseline` and the legacy SN64 profile remain available.

| Exit | Meaning |
| --- | --- |
| `0` | Policy passed, checksum matched, probe succeeded or an offline capture was explicitly requested |
| `1` | Policy failed or checksum mismatched. The full report is still emitted. |
| `2` | Invalid CLI input, unreadable file or failed network request |

## Probe a finalized block

`probe` reads `system_chain`, the genesis hash, `system_health` and `chain_getFinalizedHead`. A second batch pins `chain_getHeader`, `state_getRuntimeVersion` and both `state_getStorage` calls to that finalized hash. The client matches response IDs even when a node reorders a batch.

* `SubtensorModule::TotalNetworks` is a **little-endian SCALE u16**. It counts registered networks. It does not establish that every subnet serves traffic.
* `Timestamp::Now` is a **little-endian SCALE u64** in milliseconds. `blockTimestamp` is the chain time. `capturedAt` records when the observation completed in UTC. Peer count and sync state describe the responding node.
* The [RPC client](src/rpc-client.mjs) tries [Finney](https://entrypoint-finney.opentensor.ai:443) then the lite and archive hosts. Testnet uses its own two hosts. Both pools check genesis identity. A missing field rejects that observation, so cached fields never appear in a live result.

When endpoints are unavailable, the dashboard and ordinary CLI probe show the [saved capture](docs/lib/live-snapshot.mjs) and a fallback reason. The CLI exits `2`. Use `--offline` for a deliberate snapshot read or `--require-live` to reject any fallback. Browser probes are user-initiated. RPC rate limits and cross-origin restrictions may prevent them.

`npm run refresh` replaces the capture only after live reads from both networks, canonical hash-by-height checks and a five-minute freshness check. It also reads the named profiles’ tempo and κ at the same Finney hash. Refreshing changes calibration provenance and thus audit checksums.

## Reproduce the lab

```sh
node bin/taopulse.mjs sim --attack weight-copy --liquid-alpha off --json
node bin/taopulse.mjs sim --attack sybil-split --commit-reveal-epochs 2 --format markdown
node bin/taopulse.mjs sim --attack stake-collusion --cartel-stake-share 0.55 --format sarif
node bin/taopulse.mjs sim --attack epoch-oscillation --rho 10 --alpha-low 0.7 --alpha-high 0.9
node bin/taopulse.mjs sim --attack dead-axon-zombie --kappa 0.5 --format junit
```

Every simulation computes two paths over the same deterministic score stream. The unprotected path uses static α = 0.1 and no concealment. The protected path uses per-pair Liquid Alpha and a commit queue. `--liquid-alpha on|off` selects the arm used for `final`, `history` and the gate. JSON includes both arms and all epoch records.

**Default 20-epoch results** use κ = 0.5, ρ = 10, α bounds 0.70–0.90 and a two-epoch reveal delay. The modeled group has 25% stake except in the 55% majority scenario. Leakage is the share of the indicated pool paid to the modeled participants. This synthetic exposure measure cannot quantify actual financial losses.

| Playbook | Pool | Baseline mean | Protected mean | Change | Matched change | Protected epoch 20 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `weight-copy` | Dividends | 21.61% | 8.62% | −12.99 pp | −15.01 pp | 4.38% |
| `sybil-split` | Incentives | 26.28% | 23.71% | −2.57 pp | −2.23 pp | 29.66% |
| `stake-collusion` | Incentives | 89.51% | 80.60% | −8.91 pp | 0.00 pp | 88.94% |
| `epoch-oscillation` | Dividends | 17.61% | 5.18% | −12.43 pp | −15.04 pp | 2.75% |
| `dead-axon-zombie` | Incentives | 19.07% | 17.23% | −1.84 pp | 0.00 pp | 17.17% |

A change is protected minus baseline, in percentage points. **Matched change** compares the same 18 submission epochs after dropping pre-attack reveals and still-pending commits. Majority collusion and stale-axon exposure improve only through delayed onset in this window. The majority scenario fails the default gate. In the Sybil case, the last epoch worsens from 0.03% to 29.66% despite the lower mean.

![Twenty-epoch dual replay](assets/02_yuma_liquid_alpha_lab.png)

## Model and limits

TaoPulse implements an experimental floating-point **Yuma v2 stress model**. It combines classical stake-weighted bonds with a sigmoid incentive factor and a variable-rate EMA. The [current Subtensor epoch algorithm](https://www.bittensor.com/docs/internals/consensus) and [Yuma3 Liquid Alpha path](https://www.bittensor.com/docs/concepts/emissions) have different runtime branches, fixed-point arithmetic, masks and bond rules. Use this lab for reproducible sensitivity tests. It cannot predict live emissions or reproduce the runtime bit for bit.

For normalized stakes `S`, row-normalized weights `W` and a nonzero column rank, [the epoch implementation](src/epoch.mjs) computes

```text
W̄ⱼ       = max { w | Σᵢ Sᵢ · 1[Wᵢⱼ ≥ w] ≥ κ }
W̃ᵢⱼ      = min(Wᵢⱼ, W̄ⱼ)
vTrustᵢ  = Σⱼ W̃ᵢⱼ / Σⱼ Wᵢⱼ
Pⱼ, Rⱼ   = Σᵢ Sᵢ Wᵢⱼ, Σᵢ Sᵢ W̃ᵢⱼ
Tⱼ, Cⱼ   = Rⱼ / Pⱼ, sigmoid(ρ · (Tⱼ − κ))
I        = normalize(R ⊙ C)
ΔBᵢⱼ     = Sᵢ W̃ᵢⱼ / Rⱼ
Bᵢⱼ(t)   = αᵢⱼ ΔBᵢⱼ + (1 − αᵢⱼ) Bᵢⱼ(t−1)
Dᵢ       = normalizeᵢ(Σⱼ Bᵢⱼ(t) Iⱼ)
```

* Zero rows have zero trust. Unsupported columns get no miner reward. If every rank is zero the miner pool remains unallocated, validator dividends fall back to stake and the audit fails.
* The lab sets `α = low + (high − low) × sigmoid(10 × (change − 0.5))`. For a rising bond, change is the positive increase over the prior cap divided by current clipped weight. For a falling bond it is relative bond contraction. Zero denominators yield zero change. The EMA is bounded by its prior and target. Synthetic replays initialize each bond column with stake shares.
* [Commit–reveal](https://guides.learnbittensor.org/concepts/commit-reveal) is modeled by delaying **all** submissions. Copiers can use the last public vector. This is an information-delay simulation without encryption, transactions or access to future scores. The score stream changes over time. In static markets the copying advantage can persist.
* Sybil UIDs follow a modeled five-epoch replacement cycle. Pending weights from the previous occupant are invalidated. The stale-axon playbook assumes three evaluators trust a cached response. Liquid Alpha directly changes dividends. It cannot by itself establish miner identity, detect live endpoints or prevent a majority from coordinating.
* Honest yield retention equals honest dividend share divided by honest stake share. It can exceed 100%. Simulations use eight validators and twelve miners. The six separate dashboard profiles use eight validators and sixteen miners each.

## Forensics and policy

[Forensics](https://webinstudio-plugins.github.io/taopulse/#forensics) supports mouse, touch and arrow keys. Inspect a node or pair, open the validator table, and compare the Lorenz curve with equality. The population Gini measures stake inequality. HHI is `Σ Sᵢ²` on a 0–1 scale. Nakamoto 33% and 51% count the fewest validators needed to reach each threshold.

A pair is flagged only for **cosine > 0.985**. Connected components count each member once. A high cosine can reflect a shared task or similar evidence. It does not prove copying, direction or ownership. The modeled deregistration cliff is 40% of uniform incentive (`0.4 / miner count`). It is a screening heuristic. Axon exposure counts incentive assigned to duplicate or stale sockets once per UID.

![Cosine heatmap, Lorenz curve and cliff risk](assets/03_cartel_cosine_forensics.png)

| Audit rule | Default | Unit |
| --- | ---: | --- |
| `min_nakamoto` | 3 | Validators at 51% of stake |
| `max_gini` | 0.45 | Population Gini |
| `max_cosine_cluster` | 2 | Validators in the largest flagged component, zero without edges |
| `min_vtrust` | 0.75 | Lowest validator trust |
| `max_duplicate_axon_pct` | 15 | Percent of miners sharing an IP and port |
| `max_dead_axon_pct` | 12.5 | Percent with axon age above two tempos |

Thresholds are inclusive and applied before display rounding. The dashboard edits the first four. CLI flags use hyphens, for example `--min-nakamoto 4`. Simulations check both paths’ conservation errors against `1e-9` and the selected path’s mean and final exposure against `--max-leakage 50`.

For your own CI input, adapt [examples/topology.json](examples/topology.json). Provide a numeric `netuid`, `tempo`, optional `kappa`, a nonnegative `stakes` array, and one `weights` row per validator. Column `j` represents `axons[j]` with `ip`, `port` and `ageBlocks`. Row and column indices are local fixture IDs. The offline importer accepts up to 128 validators, 4,096 miners and 16 MiB. It never contacts these addresses. Keep sensitive data out of repositories and uploaded artifacts.

## GitHub Actions and audit packets

The [reusable action](action.yml) runs the same CLI gate on a checked-out topology. Replace the example path with your file. Use a reviewed commit SHA in place of `main` to pin the action. For a built-in benchmark, replace `input` with `netuid: "19"`.

```yaml
name: Subnet policy
on: [pull_request, workflow_dispatch]
permissions:
  contents: read
jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - id: gate
        uses: webinstudio-plugins/taopulse@main
        with:
          input: examples/topology.json
          min_nakamoto: "3"
          max_gini: "0.45"
          max_cosine_cluster: "2"
          min_vtrust: "0.75"
      - uses: actions/upload-artifact@v7
        if: always() && steps.gate.outputs.reports != ''
        with:
          name: taopulse-reports
          path: ${{ steps.gate.outputs.reports }}
```

`audit` and `sim` both accept `--format json|sarif|junit|markdown`. SARIF 2.1.0 emits failed rules and source locations. JUnit emits one test case per invariant. The action writes Markdown to the job summary and retains a report directory on policy failure. It does not post PR comments or open alerts automatically.

```sh
node bin/taopulse.mjs audit --netuid 1 --format json > audit.json
node bin/taopulse.mjs verify --input audit.json
node bin/taopulse.mjs audit --netuid 19 --format sarif > findings.sarif
node bin/taopulse.mjs audit --input examples/topology.json --format junit > junit.xml
```

The **SHA-256 integrity checksum** covers the UTF-8 canonical JSON payload including `checksumAlgorithm` and excluding the top-level `checksum` itself. Keys sort recursively by UTF-16 code units. Arrays retain order and numbers use finite JSON serialization. Wall-clock time stays outside deterministic reports. Reordering keys or changing whitespace preserves the checksum. An editor can recompute a checksum, so it cannot establish authorship. Use `verify --input audit.json --checksum <trusted-hex>` to compare against a separately retained value.

![Policy editor, SARIF preview and integrity verification](assets/04_sarif_ci_audit_packet.png)

## Development and verification

* `npm test` runs offline Node tests. [CI](.github/workflows/ci.yml) runs on Node 22 and 24 and separately requires fresh live probes for both chains.
* `npm run sync` copies browser-safe modules from `src/` to `docs/lib/`. `npm run check:pages` checks byte parity. The local GET routes are `/api/health`, `/api/live-chain?network=finney`, `/api/audit?netuid=1` and `/api/simulate?attack=weight-copy`. GitHub Pages serves static modules and probes directly from the browser.
* For optional browser tests, use installed Google Chrome and run `npm install --prefix .local --no-save --no-package-lock --ignore-scripts playwright-core@1.66.0` then `npm run test:browser`. Set `TAOPULSE_CAPTURE=1` to regenerate the four 1440×900 PNGs, or `TAOPULSE_PAGES=1` to exercise the published site. The tests disable GPU acceleration and WebGL.
* The live probe uses the [Bittensor network endpoints](https://guides.learnbittensor.org/concepts/bittensor-networks) and [Subtensor storage definitions](https://github.com/RaoFoundation/subtensor/blob/91ecc5cc1ee943ff2c783c0cca64ef49795f0ad8/pallets/subtensor/src/lib.rs). The [model](src/yuma-engine.mjs), [profiles](src/topology.mjs) and [gate](src/ci-gate.mjs) are standalone ES modules.

[MIT license](LICENSE) · Self-hosted [Inter](docs/fonts/inter-ofl.txt) and [JetBrains Mono](docs/fonts/jetbrainsmono-ofl.txt) use the SIL Open Font License. The [archived v1 video](https://youtu.be/VAN_iMV2SyM) shows the previous interface.
