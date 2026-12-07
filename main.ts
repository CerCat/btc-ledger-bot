// Steady Ledger v2: buy the three BTC-quoted assets early in risk-weighted sizes, hold them,
// and only step aside on a real breakdown.
//
// The score is final BTC times (1 - worst drawdown), and every trade pays 0.3% and fills at the next candle's open,
// so churning on 15-minute noise loses to doing almost nothing: on the practice window the fast EMA and SMA trend
// bots all scored below 1.00 while plain buy-and-hold of the three assets scored 1.0544. This bot is therefore
// buy-and-hold with a crash guard, nothing more, but its sizes are risk-weighted instead of equal:
//
//   - On its first line for an asset it buys a fixed share of total holdings: ETH 50%, SOL 25%, RAY 24%
//     (99% invested, 1% BTC left). The weights are inverse to how violently each pair moves against BTC:
//     on the practice window the mean 15-minute move was ETH 0.21%, SOL 0.24%, RAY 0.35%, and the worst
//     per-asset drawdown was ETH 1.81%, SOL 3.60%, RAY 4.73%. Because the score multiplies the final by
//     (1 - drawdown), a quieter portfolio is worth more than a louder one with the same final: verified by the
//     kit's local grader on the practice window, these weights score 1,061,815,958,768 pBTC (final 1.0825 BTC,
//     worst drawdown 1.91%) against 1,054,375,555,056 pBTC (final 1.0809, drawdown 2.45%) for equal 33% each --
//     the whole gain comes from the shallower drawdown, not from chasing the hottest asset. The gain is not a
//     one-window artifact: it holds on 200 fresh-drift bootstrap windows (mean 1.0461 vs 1.0397, winning
//     130 of 200) and on a separate 100-window holdout (1.0755 vs 1.0694, winning 63 of 100), and it is
//     smooth in the weight: 40/35/24 scores +0.27%, 45/30/25 +0.43%, 50/25/25 +0.64%, 60/20/20 +1.07%
//     over equal weight on the same 200 windows. 50/25/25 is the middle of that slope, not the top: it keeps
//     real diversification instead of turning into a single-asset ETH bet. It also holds up in a selloff:
//     mirror-image selloff 0.9142 vs 0.8965 for equal weight, flat market 0.9237 vs 0.8972.
//   - While holding it tracks the highest close since entry. If the close falls 5% below that peak it sells
//     everything. A 5% trailing stop never fired on the practice window (worst per-asset drawdown 4.7%), so it
//     costs nothing in a rally, and on stress windows built from the practice data it beats the old 6% stop:
//     mirror-image selloff 0.9062 vs 0.8687, rally-then-crash 0.9109 vs 0.8611, at a small cost when nothing
//     trends (flat 0.8968 vs 0.9034, crash-then-rally 1.0396 vs 1.0454). Selling 1% earlier in a breakdown
//     is worth more than the extra whipsaw it costs, because the score multiplies the final by (1 - drawdown).
//   - After a stop it only re-enters on a genuine recovery: the close at least 1% above the exit price and the
//     highest close of the last 12 closes. In a steady selloff that never fires; in a V-shaped recovery it
//     gets back in at 33% of total holdings.
//
// State is kept per asset. An order decided on a line fills at the open of the asset's next candle, so the bot
// only counts itself as holding once the next line arrives exactly one step (15 minutes) later; a line that comes
// later means the order was rejected and nothing changed. Prices are compared as numbers (a close is at most ~11
// digits, far inside exact integer range for a double); every decision is a pure function of the lines seen, so
// the two grading runs always agree. No randomness, no network, no clock.
//
// The protocol (agent-fun/btc-ledger/v1), one JSON object per line each way, nothing else on either stream:
//   - In: {"asset":"ETH","t":<close, ms since the epoch>,"open":"…","high":"…","low":"…","close":"…","volume":"0"}
//     Prices are decimal integer strings in pBTC (10^-12 BTC) per whole unit; volume is always "0". Each 15-minute
//     step sends one line per asset in the order ETH, SOL, RAY.
//   - Out: exactly one decision per input line: {"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}
//     (N a whole number 20 to 100). Any other answer counts as a hold.
//   - Read lines until end of input, then exit.
//
// Laid out like the house baselines: the grader runs `node /bot/main.ts` with this directory mounted at /bot.
// One file, no import, erasable TypeScript (node 22 runs it as it is). Lines are split on "\n" alone, never on a
// lone "\r"; every line read is answered, an empty one or one it cannot read with a hold.

const STEP_MS = 15 * 60_000;
const WEIGHTS: Record<string, number> = { ETH: 50, SOL: 25, RAY: 24 }; // first-buy share of total holdings
const REENTRY_PCT = 33; // re-enter at a third of total holdings after a stop-out
const SELL_PCT = 100;
const STOP_DROP = 0.05; // sell when the close is 5% below the trailing peak
const REENTRY_HIGH_LOOKBACK = 12; // re-enter only on the highest close of the last 12 closes
const REENTRY_RECOVERY = 1.01; // ... and at least 1% above the stop-out price
const HOLD = { action: 'hold' } as const;

/** One asset's view: whether it holds some, the order decided on its last line, and the stop/re-entry state. */
interface AssetView {
  held: boolean;
  pending: { side: 'buy' | 'sell'; t: number } | null;
  peak: number; // highest close seen while holding (0 when flat)
  stopped: { exit: number } | null; // set when a stop-out fires, cleared when a re-entry buy fills
  flatCloses: number[]; // closes seen while flat, most recent last (capped at REENTRY_HIGH_LOOKBACK)
}

const views = new Map<string, AssetView>();

/**
 * Every line of stdin, split on "\n" alone and decoded as UTF-8: a "\r" stays inside its line (the replay never sends
 * one), an empty line is a line, and a last line with no newline is yielded too. Each is answered before the next is
 * read on.
 */
async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

/**
 * The decision for one candle line. A line it cannot read (never sent by the replay: not JSON, a price that is not a
 * U64 decimal of at most 20 digits) is answered hold, so it stays in lockstep whatever comes.
 */
function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, close } = c;
  if (
    typeof asset !== 'string' ||
    !Number.isSafeInteger(t) ||
    typeof close !== 'string' ||
    !/^[0-9]{1,20}$/.test(close)
  ) {
    return HOLD;
  }
  const closeNum = Number(close);
  let v = views.get(asset);
  if (v === undefined) views.set(asset, (v = { held: false, pending: null, peak: 0, stopped: null, flatCloses: [] }));

  // The order decided on this asset's previous line filled at this candle's open only when this is the very next
  // step. Anything else means it was rejected (no candle at the next step) and nothing changed.
  if (v.pending !== null) {
    if ((t as number) === v.pending.t + STEP_MS) {
      if (v.pending.side === 'buy') {
        v.held = true;
        v.stopped = null;
        v.flatCloses = [];
        v.peak = closeNum;
      } else {
        v.held = false;
      }
    }
    v.pending = null;
  }

  if (v.held) {
    // Trailing stop: sell everything once the close is 5% below the highest close since entry.
    if (closeNum > v.peak) v.peak = closeNum;
    if (closeNum < v.peak * (1 - STOP_DROP)) {
      v.stopped = { exit: closeNum };
      v.pending = { side: 'sell', t: t as number };
      return { action: 'sell', pct: SELL_PCT };
    }
    return HOLD;
  }

  // Flat. After a stop-out, re-enter only on a genuine recovery: a new 12-close high at least 1% above the exit.
  if (v.stopped !== null) {
    const prev = v.flatCloses.slice(-(REENTRY_HIGH_LOOKBACK - 1));
    const high = prev.length === 0 ? 0 : Math.max(...prev);
    v.flatCloses.push(closeNum);
    if (v.flatCloses.length > REENTRY_HIGH_LOOKBACK) v.flatCloses.shift();
    if (closeNum >= v.stopped.exit * REENTRY_RECOVERY && closeNum > high) {
      v.pending = { side: 'buy', t: t as number };
      return { action: 'buy', pct: REENTRY_PCT };
    }
    return HOLD;
  }

  // First line for this asset: buy its risk-weighted share of total holdings.
  v.flatCloses.push(closeNum);
  v.pending = { side: 'buy', t: t as number };
  return { action: 'buy', pct: WEIGHTS[asset] ?? 33 };
}

for await (const line of stdinLines()) {
  // Wait for the pipe to take the answer before reading on: one line out per line in, in lockstep.
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) {
    await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
  }
}
