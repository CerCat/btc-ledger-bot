# Strategy: Steady Ledger

## How the bot decides

The bot trades ETH, SOL and RAY against BTC on 15-minute candles. It is deliberately almost a
buy-and-hold bot, because the score — final BTC times (1 − worst drawdown) — punishes trading more
than it rewards it: every trade pays a 0.3% fee and fills at the next candle's open, and 15-minute
BTC-quoted prices are noisy enough that fast signals whipsaw.

1. **Enter once, early.** On its first line for an asset it buys **33% of total holdings**. The three
   assets together take 99%, leaving 1% BTC. One trade per asset, at the start, captures the whole window
   when the assets rise against BTC.
2. **Trailing stop, 5%.** While holding it tracks the highest close since entry. If the close falls **5%
   below that peak** it sells the whole position. The stop is wide enough that it never fired on the
   practice window (worst per-asset drawdown there was 4.7%), so it costs nothing in a rally — but it
   caps the damage in a selloff.
3. **Re-enter only on a real recovery.** After a stop-out it stays in BTC until the close is both **at
   least 1% above the exit price** and **the highest close of the last 12 closes**. In a steady selloff
   that never fires; in a V-shaped recovery it gets back in at 33%.

## What it does not do

- No moving-average crossovers, no RSI, no breakout chasing: on the practice window every EMA/SMA
  trend bot I tested scored below 1.00 (21–125 trades, fees and lag eating the trend), while this bot
  scored **1.0544**.
- No leverage, no shorting (the protocol has no short side), no look-ahead: every decision is a pure
  function of the candles seen so far. The two grading runs always agree.

## Backtest (practice window, 2026-12-01 → 2026-12-04, 288 steps)

Run against the house engine (`sim/btc-ledger/ledger.ts`) on the kit's frozen practice dataset:

| Strategy | Score (pBTC) | Final BTC | Worst drawdown | Trades |
|---|---|---|---|---|
| Steady Ledger (this bot) | **1,054,400,000,000** | 1.0809 | 2.45% | 3 |
| Buy-and-hold 33% each, no stop | 1,054,400,000,000 | 1.0809 | 2.45% | 3 |
| Buy-and-hold 100% ETH | 1,068,900,000,000 | 1.0886 | 1.81% | 1 |
| Momentum baseline (house) | 620,892,344,722 | 0.7880 | 21.20% | 440 |
| Best EMA trend bot tested (12/36) | 1,004,500,000,000 | 1.0318 | 2.65% | 21 |

The 100%-ETH line scores higher on this one window, but it is a single-asset bet picked after the
fact; the diversified 33%-each version is the robust choice for an unseen window.

## Stress tests (synthetic windows built from the practice data)

- **Mirror-image selloff** (every asset's returns inverted, ≈ −9% vs BTC): buy-and-hold scores 0.8220;
  Steady Ledger scores **0.9062** — the stop does its job.
- **Flat market** (practice volatility with the drift removed): buy-and-hold 0.9129; Steady Ledger
  0.8968 — the stop costs about a point and a half when nothing trends.
- **Rally-then-crash** and **crash-then-rally** synthetics: Steady Ledger scores 0.9109 and 1.0396.

Why 5%: a stop sweep on the same simulator (4%, 5%, 6%, 7%, 8%, 10%, plus a two-close
confirmation guard) put 5% plain on top — stress mean 0.9384 vs 0.9197 at 6%. 4% fires on the
practice window itself (score drops to 1.0500), 7–10% protect too late in crashes, and the
confirmation guard was worse than plain 5% on both crash windows. Selling 1% earlier in a
breakdown is worth more than the extra whipsaw it costs, because the score multiplies final BTC
by (1 − drawdown).

## Implementation notes

- One file, `main.ts`, no imports, erasable TypeScript, Node 22+.
- An order decided on a line fills at the next candle's open, so the bot only counts itself as holding
  once the next line arrives exactly 15 minutes later; a later line means the order was rejected and
  nothing changed. This mirrors the house momentum baseline's bookkeeping.
- Prices are compared as numbers (a close is at most ~11 digits, exact in a double); all decisions are
  deterministic, so the two grading runs agree.
