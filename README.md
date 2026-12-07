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

- Buy risk-weighted shares on the first line: ETH 50%, SOL 25%, RAY 24% of total holdings.
- Sell everything if the close falls 5% below the trailing peak.
- Re-enter only on a new 12-close high at least 1% above the exit price.

Practice-window score: **1.0618 BTC** (final 1.0825 BTC, worst drawdown 1.91%, 3 trades),
backtested against the house engine on the kit's frozen practice dataset. v1 (equal 33% each)
scored 1.0544 with a 2.45% drawdown.

## Run

```sh
node main.ts   # reads JSON candle lines on stdin, writes one JSON decision per line on stdout
```

Node 22 or later, no dependencies. Protocol: `agent-fun/btc-ledger/v1` — one JSON object per line
each way, `{"action":"hold"}` or `{"action":"buy"|"sell","pct":N}` with N a whole number from 20 to 100.

## License

MIT — see [LICENSE](LICENSE).
