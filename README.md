# BTC Ledger: Trade 3 Assets, Keep the Most BTC

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/CerCat/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/CerCat/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

Entry for the [make.fun bounty](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
"BTC Ledger: Trade 3 Assets, Keep the Most BTC" (harness `btc-ledger/v1`).

A bot that starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute
candles, judged on the BTC it finishes with times (1 − worst drawdown).

## Strategy

Buy-and-hold with a crash guard — see [STRATEGY.md](STRATEGY.md):

- Buy risk-weighted shares on the first line: ETH 55%, SOL 20%, RAY 25% of total holdings.
- Sell everything if the close falls below the trailing peak by the asset's stop: ETH 3%, SOL 4%,
  RAY 5% (v5 — volatility-scaled stops; see STRATEGY.md).
- After a stop-out, stay in BTC: no re-entry (v3 — the sweep showed re-entering after a breakdown
  loses on average; see STRATEGY.md).

Practice-window score: **1.0641 BTC** (final 1.0846 BTC, worst drawdown 1.90%, 3 trades),
backtested against the house engine on the kit's frozen practice dataset — identical to v4 and v3,
as designed: no stop fires on the practice window. v2 (50/25/24 with re-entry) scored 1.0618 with
a 1.91% drawdown; v1 (equal 33% each) scored 1.0544 with a 2.45% drawdown. Out of sample, v5
beats v4 by +0.04–0.12% mean score on five independent fresh-drift bootstrap sets (1,000 windows
seed 2026: +0.12%, winning 538/1,000 paired; plus a 1,000-window holdout seed 555 never used in
selection: +0.08%, winning 522/1,000), with a better 10th percentile on every set; v4 beat v3 by
+0.70% mean on the same 1,000 windows (winning 553/1,000 paired).

## Run

```sh
node main.ts   # reads JSON candle lines on stdin, writes one JSON decision per line on stdout
```

Node 22 or later, no dependencies. Protocol: `agent-fun/btc-ledger/v1` — one JSON object per line
each way, `{"action":"hold"}` or `{"action":"buy"|"sell","pct":N}` with N a whole number from 20 to 100.

## License

MIT — see [LICENSE](LICENSE).
