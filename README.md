# TaoPulse ??Zero-Wallet Bittensor Subnet Security Auditor, Yuma Consensus Simulator & CI Gate

**2026 Bittensor Global Hackathon ??Track 2: Developer Tools & Infrastructure**  
Live Standalone Dashboard: `https://webinstudio-plugins.github.io/taopulse/`

> Audit subnet decentralization, catch validator weight-copying cartels (`cosine > 0.985`), stress-test **Yuma Consensus v2 + Liquid Alpha** against adversarial exploits, and enforce GitHub Actions CI invariants ??with **$0 cost, zero wallet keys, and zero external npm dependencies**.

---

## Why TaoPulse?

Bittensor subnet owners lock substantial TAO before discovering subtle incentive mechanism bugs:
1. **Validator Weight-Copying Cartels** free-ride on honest validators' scoring work and capture validator dividends without running inference/evals.
2. **Sybil Miner Splitting & Stake Collusion** exploit non-monotonic reward curves or cross the Yuma $\kappa$ clipping threshold.
3. **Silent Decentralization Decay** (high Stake Gini, Nakamoto `< 3`, duplicate/dead axons, deregistration cliffs) degrades subnet emission efficiency.

**TaoPulse** provides:
- **Zero-Wallet Finney Mainnet & Testnet RPC Prober** (`POST https://entrypoint-finney.opentensor.ai:443`) decoding live block headers, peer health, runtime `specVersion`, and SCALE-encoded active subnet counts (`137` on Finney Mainnet at block `#9,698,964`).
- **Mathematically Faithful Yuma Consensus v2 + Liquid-Alpha Engine** (`src/yuma-engine.mjs`).
- **CI Invariant Gate** (`src/ci-gate.mjs` & `bin/taopulse.mjs`) returning deterministic `PASS` (`0`) / `FAIL` (`1`) exit codes for Pull Requests.
- **Standalone Quant DevTools Dashboard** (`docs/`) ready for GitHub Pages and local Node serving.

---

## Quick Start (Node.js `>= 22`, Zero `npm install`)

```bash
# 1. Probe live Bittensor Finney Mainnet via zero-wallet JSON-RPC 2.0
node bin/taopulse.mjs probe --network finney

# 2. Run CI security invariant audit on a subnet (exits 0 on PASS, 1 on FAIL)
node bin/taopulse.mjs audit --netuid 1
node bin/taopulse.mjs audit --netuid 19

# 3. Run 20-epoch Yuma Consensus adversarial replay (Liquid Alpha ON vs OFF)
node bin/taopulse.mjs sim --attack weight-copy --liquid-alpha on --kappa 0.5
node bin/taopulse.mjs sim --attack weight-copy --liquid-alpha off --kappa 0.5

# 4. Run full verification test suite
npm test

# 5. Launch local dashboard + REST API server
npm start
```

---

## Yuma Consensus Math Implemented

For validators $i \in \{1..V\}$ with normalized stake $S_i$ and row-normalized weights $W_{ij}$:

1. **Stake-Weighted Clipped Median**: $\bar{W}_j = \max \{ w : \sum_{i: W_{ij} \ge w} S_i \ge \kappa \}$
2. **Weight Clipping**: $\tilde{W}_{ij} = \min(W_{ij}, \bar{W}_j)$
3. **Validator Trust**: $\text{vtrust}_i = \frac{\sum_j \tilde{W}_{ij}}{\sum_j W_{ij}}$
4. **Server Consensus & Incentives**: $C_j = \sigma(\rho(T_j - \kappa))$, $I_j = \text{norm}(R_j \cdot C_j)$ where $R_j = \sum_i S_i \tilde{W}_{ij}$
5. **Liquid-Alpha Bonds EMA**: $B_{ij}^{(t)} = \alpha_{ij} \Delta B_{ij} + (1 - \alpha_{ij}) B_{ij}^{(t-1)}$ with dynamic $\alpha_{ij} \in [\alpha_{\text{low}}, \alpha_{\text{high}}]$
6. **Validator Dividends**: $D_i = \text{norm}\left(\sum_j B_{ij}^{(t)} I_j\right)$

---

## Repository Structure

```text
taopulse/
?쒋?? bin/taopulse.mjs                  # Developer CLI (probe, audit, sim)
?쒋?? src/
??  ?쒋?? rpc-client.mjs                # Zero-wallet Substrate JSON-RPC 2.0 + SCALE decoder
??  ?쒋?? yuma-engine.mjs               # Yuma v2 + Liquid-Alpha + 4 adversarial simulators
??  ?붴?? ci-gate.mjs                   # GitHub Actions invariant gate evaluator
?쒋?? docs/                             # Standalone GitHub Pages Dashboard
??  ?쒋?? index.html
??  ?쒋?? styles.css
??  ?쒋?? app.js
??  ?붴?? lib/
??      ?쒋?? engine.mjs
??      ?붴?? live-snapshot.mjs
?쒋?? server.mjs                        # Zero-dependency local HTTP + API server
?쒋?? tests/taopulse.test.mjs           # Built-in node:test verification suite
?붴?? .github/workflows/taopulse-ci-example.yml
```

## License

MIT License ??see [LICENSE](./LICENSE).

## Live Demo & Video
- **Live Interactive Dashboard (GitHub Pages):** https://webinstudio-plugins.github.io/taopulse/
- **Live Demo Video (YouTube):** https://youtu.be/VAN_iMV2SyM

