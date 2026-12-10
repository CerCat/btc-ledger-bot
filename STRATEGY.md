# Strategy: Steady Ledger

## v5 (2026-12-10): SOL stop 5% → 4% (stops now ETH 3% / SOL 4% / RAY 5%)

v4 scaled the trailing stop per asset (ETH 3%, SOL 5%, RAY 5%). v5 changes only SOL's stop, 5% to 4%.
Weights 55/20/25, no re-entry, protocol handling unchanged.

Why: SOL is the middle pair (15-minute return sd 0.37%, worst practice drawdown 3.60%), so a 4% stop is
about eleven sigma of single-step noise and sits just above its worst practice drawdown -- it never fires
on the practice window, so v5 scores exactly 1.0641 there, identical to v4/v3. The same discipline as
v4's ETH choice: SOL 4.5% scores a smaller gain, and SOL 3.5% scores a touch more on bootstrap means
but fires on the practice window itself (score 1.0453, 4 trades), so 4% is the middle of the slope.

Verified (kit local grader, exact integers; sweep harness in ~/workspace/btc-ledger-sweep/,
sim10.mjs for the screen, sim11.mjs for the holdout):

| Strategy | Practice score | Final | Drawdown | Mirror selloff | Flat | Rally→crash | Crash→rally |
|---|---|---|---|---|---|---|---|
| v5 55/20/25, stops 3/4/5 | **1.0641** | 1.0846 | **1.90%** | 0.9562 | 0.9179 | 0.9502 | 1.0408 |
| v4 55/20/25, stops 3/5/5 | **1.0641** | 1.0846 | **1.90%** | 0.9485 | 0.9147 | 0.9427 | 1.0408 |

Out-of-sample (fresh-drift block-bootstrap windows, drift redrawn per window; 1,000 windows seed 2026 +
200/200/400-window replication sets seeds 7/99/123 + 1,000-window holdout seed 555, never used in selection):

| Strategy | 1000w mean | Win rate vs v4 | Seed 7 | Seed 99 | Seed 123 | Holdout 555 | Kept-drift |
|---|---|---|---|---|---|---|---|
| v5 stops 3/4/5 | 1.0031 | 538/1,000 | +0.10% | +0.04% | +0.09% | +0.08% | −0.08%/−0.11% |
| v4 stops 3/5/5 | 1.0018 | — | — | — | — | — | — |

v5 beats v4 on all five fresh-drift sets, with a better 10th percentile on every one, and on three of
four stress windows (identical on crash-then-rally); its only cost anywhere is −0.08% to −0.11% of mean
on rally-preserving bootstrap windows. The gain is small (+0.04–0.12% mean) but consistent -- the same
kind of validated edge as v4's, one step further along the same slope.

Rejected in the same sweep: SOL 3.5% (fires on practice, 1.0453), RAY 4% and 4.5% (both fire on
practice, 1.0379 / 1.0349), ETH 2.5% (better bootstrap means, +0.82% on 1,000 windows, but fails the
stress windows -- mirror 0.9191 and rally-crash 0.9100 vs 0.9485 / 0.9427 for the 3% stop, so the
tighter stop whipsaws in rallies), stop-on-low instead of stop-on-close (practice 0.9993, crash-rally
0.9846), weight moves to 55/25/20, 50/20/30 and 55/15/30 (practice gains that do not replicate out of
sample; 55/15/30 scores 1.0659 on practice but −0.18% mean on fresh drift).

## v4 (2026-12-10): volatility-scaled trailing stops — ETH 3% / SOL 5% / RAY 5%

v3 used a flat 5% trailing stop for all three assets. v4 keeps everything else identical
(weights 55/20/25, no re-entry) and scales the stop to how violently each pair moves against
BTC: ETH 3%, SOL 5%, RAY 5%.

Why: ETH is the quietest pair (15-minute return sd 0.31%, worst practice drawdown 1.81%), so a
3% stop is about ten sigma of single-step noise and only fires on a real multi-step breakdown,
while SOL (sd 0.37%, worst drawdown 3.60%) and RAY (sd 0.46%, worst drawdown 4.73%) keep the
5% stop v1–v3 validated. The stop is the only crash protection once re-entry is gone, so
selling 2% earlier on the asset that is 55% of the portfolio is worth more than the extra
whipsaw it costs — but only for the quiet asset. A flat 4% stop for all three was tested and
rejected: it fires on the practice window itself (score 1.0379 vs 1.0641) and loses on
rally-preserving bootstrap windows (−0.71% mean). Widening RAY's stop to 6–6.5% was tested and
dropped: it costs −1.2 to −1.5 points on crash-then-rally stress with no fresh-drift gain.

Verified (kit local grader, exact integers; sweep harness in ~/workspace/btc-ledger-sweep/,
a faithful float port of the house engine validated to reproduce v1's 1.0544, v2's 1.0618 and
v3's 1.0641 exactly):

| Strategy | Practice score | Final | Drawdown | Mirror selloff | Flat | Rally→crash | Crash→rally |
|---|---|---|---|---|---|---|---|
| v4 55/20/25, stops 3/5/5 | **1.0641** | 1.0846 | **1.90%** | 0.9485 | 0.9147 | 0.9427 | 1.0408 |
| v3 55/20/25, stop 5% | **1.0641** | 1.0846 | **1.90%** | 0.9128 | 0.8938 | 0.9037 | 1.0408 |
| v2 50/25/24, re-entry | 1.0618 | 1.0825 | 1.91% | 0.9142 | 0.9200 | 0.9031 | 1.0413 |
| v1 33/33/33, re-entry | 1.0544 | 1.0809 | 2.45% | 0.8965 | 0.8972 | 0.8981 | 1.0439 |

Out-of-sample (fresh-drift block-bootstrap windows built from practice returns, drift redrawn
per window; 1,000 windows seed 2026 + 200/200/400-window replication sets seeds 7/99/123):

| Strategy | 1000w mean | Win rate vs v3 | Seed 7 | Seed 99 | Seed 123 | Kept-drift |
|---|---|---|---|---|---|---|
| v4 stops 3/5/5 | 1.0018 | 553/1,000 | +0.71% | +0.67% | +0.74% | −0.15% |
| v3 stop 5% | 0.9949 | — | — | — | — | — |

The gain is a smooth slope, not a cliff: ETH stops of 3.5% and 2.5% score +0.48% and +0.82%
on the same 1,000 windows, so 3% sits in the middle of it (the same discipline as v2's weight
choice). v4's only cost anywhere is −0.15% of mean on rally-preserving bootstrap windows, and
it is identical to v3 on the practice window and on crash-then-rally stress — the improvement
is crash protection that costs nothing in a rally.

## v3 (2026-12-08): no re-entry after a stop-out; weights ETH 55% / SOL 20% / RAY 25%

v2 bought 50/25/24 and, after a 5% trailing stop fired, re-entered at 33% on a new 12-close high
at least 1% above the exit price. v3 keeps the 5% stop and changes two things:

1. **No re-entry.** Once stopped out, an asset stays in BTC for the rest of the window.
2. **Weights 55/20/25** (100% invested, same risk-weighting logic as v2, one step further along
   the slope v2 found).

Why no re-entry: the trigger fires on dead-cat bounces as often as on real recoveries, so the
re-entered position re-exposes the portfolio to the very drawdown the stop just cut, plus another
0.3% fee. On 1,000 fresh-drift block-bootstrap windows (drift redrawn per window, so nothing
relies on the practice rally repeating) no-re-entry beats v2's re-entry by **+0.76% mean score
(0.9949 vs 0.9873), winning 612/1,000 paired windows, 10th percentile 0.912 vs 0.892**; the gain
replicates on two further independent seed sets (200 windows: +0.65% and +0.79% mean, winning
120/200 each) and on a 400-window set (+0.80%). A stricter re-entry (24-close high, +2%/+3%
above the exit) keeps only about half the gain, and re-entering ETH alone keeps even less, so the
clean rule is: once out, stay out. The one scenario where re-entry pays is a flat, mean-reverting
market (artificial flat stress: v2 0.9200 vs v3 0.8938) — accepted, because in the V-shaped
crash-then-rally stress the re-entry never even fires (both score 1.0413, 4 trades each).

Verified (kit local grader, exact integers; sweep harness in ~/workspace/btc-ledger-sweep/,
a faithful float port of the house engine validated to reproduce v1's 1.0544 and v2's 1.0618
exactly):

| Strategy | Practice score | Final | Drawdown | Mirror selloff | Flat | Rally→crash | Crash→rally |
|---|---|---|---|---|---|---|---|
| v3 55/20/25, no re-entry | **1.0641** | 1.0846 | **1.90%** | 0.9128 | 0.8938 | 0.9037 | 1.0408 |
| v2 50/25/24, re-entry | 1.0618 | 1.0825 | 1.91% | 0.9142 | 0.9200 | 0.9031 | 1.0413 |
| v1 33/33/33, re-entry | 1.0544 | 1.0809 | 2.45% | 0.8965 | 0.8972 | 0.8981 | 1.0439 |

Rejected in the same sweep (all moved along the tradeoff curve or failed the holdout): heavier
ETH alone without the re-entry change (60/20/20: kept-drift +0.31% but fresh-drift −0.10% mean --
the weight slope does not survive a fresh drift; v3's weights were picked for the practice +
bootstrap combination, not for the slope alone), 100% ETH (+0.82% kept-drift, −0.73%
fresh-drift), cash buffers below 100% invested (mean worse on both fresh and kept drift, only the
10th percentile better), partial stops (sell half at 5%, rest at 10%: fresh-drift −2.3% mean),
low-triggered stops (practice 1.0385), re-entry at 50%/66%/100% or at the first-buy weights
(all slightly worse than 33% on fresh drift). The banned directions were not retried: 4%
circuit breaker, wider stops, no stop, momentum gates, ATR stops, scale-outs, profit locks,
momentum rotation.

## v2 (2026-12-07): risk-weighted sizes — ETH 50% / SOL 25% / RAY 24%

v1 bought 33% of total holdings in each asset. v2 keeps everything else identical (5% trailing
stop, 12-close-high + 1% re-entry at 33%) and only changes the first-buy sizes to ETH 50%,
SOL 25%, RAY 24% (99% invested, 1% BTC left).

Why: the score is final BTC times (1 − worst drawdown), so a quieter portfolio is worth more
than a louder one with the same final. The three pairs do not move equally against BTC: on the
practice window the mean 15-minute move was ETH 0.21%, SOL 0.24%, RAY 0.35%, and the worst
per-asset drawdown was ETH 1.81%, SOL 3.60%, RAY 4.73%. Weighting toward the quietest pair
cuts the portfolio drawdown without giving up the rally. The gain is a volatility effect, not
return-chasing: RAY actually had the highest practice return (+9.86% vs ETH +9.51%), and
overweighting RAY (25/25/49) scores *worse* than equal weight, while overweighting ETH scores
better — and on the drift-free flat window, where every asset returns ~0 and only the drawdown
term differs, 50/25/25 scores 0.9237 vs 0.8972 for equal weight.

Verified (kit local grader, exact integers; sweep harness in /tmp/btc-sweep/sim.mjs, a faithful
float port of the house engine validated to reproduce v1's 1.0544 exactly):

| Strategy | Practice score | Final | Drawdown | Mirror selloff | Flat | Rally→crash |
|---|---|---|---|---|---|---|
| v2 50/25/25 | **1.0618** | 1.0825 | **1.91%** | 0.9142 | 0.9237 | 0.8998 |
| v1 33/33/33 | 1.0544 | 1.0809 | 2.45% | 0.8965 | 0.8972 | 0.8981 |

Out-of-sample (fresh-drift block-bootstrap windows built from practice returns, drift redrawn
per window; 200 windows + a separate 100-window holdout):

| Strategy | 200-window mean | Win rate vs v1 | Holdout mean | Holdout win rate |
|---|---|---|---|---|
| v2 50/25/25 | 1.0461 | 130/200 | 1.0755 | 63/100 |
| v1 33/33/33 | 1.0397 | — | 1.0694 | — |

Smooth in the weight (same 200 windows, avg diff vs v1): 40/35/24 +0.27%, 45/30/25 +0.43%,
50/25/25 +0.64%, 60/20/20 +1.07%. 50/25/25 is the middle of the slope, deliberately not the
top: it keeps real diversification instead of becoming a single-asset ETH bet.

Rejected in the same sweep (all moved along the tradeoff curve instead of shifting it, or failed
to replicate on the holdout): portfolio circuit breaker 4% (crash windows +3.6 points, but honest
mean −0.13% and wins only 9/200 paired windows), wider stops 6–7% (honest mean +0.5–0.6% but
mirror selloff 0.83–0.87 vs 0.90), no stop at all (honest mean +0.86% but mirror 0.8220),
entry momentum gates (practice +0.5% but honest mean −1%), ATR-scaled stops, scale-outs,
profit locks, momentum rotation (practice up to 1.0680 but honest mean −1.3% and worst-decile
0.959 vs 0.966). v1's 5% stop and slow re-entry were kept exactly as validated.

## How the bot decides

The bot trades ETH, SOL and RAY against BTC on 15-minute candles. It is deliberately almost a
buy-and-hold bot, because the score — final BTC times (1 − worst drawdown) — punishes trading more
than it rewards it: every trade pays a 0.3% fee and fills at the next candle's open, and 15-minute
BTC-quoted prices are noisy enough that fast signals whipsaw.

1. **Enter once, early.** On its first line for an asset it buys its risk-weighted share of
   total holdings: **ETH 55%, SOL 20%, RAY 25%**. The three assets together take 100%. One trade
   per asset, at the start, captures the whole window when the assets rise against BTC. (v1 bought
   33% each; v2 bought 50/25/24; see the v2/v3 notes above for why the weights changed.)
2. **Trailing stop, volatility-scaled (v5).** While holding it tracks the highest close since entry.
   If the close falls below that peak by the asset's stop -- **ETH 3%, SOL 4%, RAY 5%** -- it sells
   the whole position. ETH's stop is tighter because it is the quietest pair: a 3% drop is about ten
   sigma of its 15-minute noise, so it only fires on a real breakdown, and it never fired on the
   practice window (worst per-asset drawdown there was 1.81% for ETH, 4.73% for RAY), so it costs
   nothing in a rally -- but it caps the damage in a selloff, earlier than the old flat 5% stop.
   SOL's 4% stop is the same idea one step further: about eleven sigma of its 15-minute noise, just
   above its worst practice drawdown (3.60%), so it never fires on practice either.
3. **No re-entry after a stop-out (v3).** After selling, the asset stays in BTC for the rest of
   the window. v2 re-entered at 33% on a new 12-close high at least 1% above the exit price; the
   sweep showed that loses on average (see the v3 note above), so v3 drops it.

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
