# token-launch-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Kahfinity/token-launch-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Kahfinity/token-launch-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Ledger is an offline-first quantitative pre-token valuation and airdrop farming radar over the sealed 758-protocol DefiLlama snapshot. It reconciles all 758 protocols transparently across six mutually exclusive cohorts, ranks 178 eligible standalone protocols that record no token on DefiLlama (100% of the 40-slug house watchlist floor plus 138 sub-$50M early discoveries) using a ridge-stabilized Huber IRLS size-curve model calibrated on priced live-token peers with Leave-One-Out, Walk-Forward, and 240-draw deterministic bootstrap intervals, separates conditional launch valuation from Bayes cure-mixture survival launch odds (validated out-of-sample by Brier score and ROC-AUC), and derives chain- and category-specific pro-rata farming plans with T-bill carry opportunity cost and break-even airdrop math.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=hwcraqtx&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
