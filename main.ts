// Steady Ledger v3: buy the three BTC-quoted assets early in risk-weighted sizes, hold them,
// and only step aside on a real breakdown -- and then stay aside.
//
// The score is final BTC times (1 - worst drawdown), and every trade pays 0.3% and fills at the next candle's open,
// so churning on 15-minute noise loses to doing almost nothing: on the practice window the fast EMA and SMA trend
// bots all scored below 1.00 while plain buy-and-hold of the three assets scored 1.0544. This bot is therefore
// buy-and-hold with a crash guard, nothing more, but its sizes are risk-weighted instead of equal, and -- the v3
// change -- it never re-enters after a stop-out:
//
//   - On its first line for an asset it buys a fixed share of total holdings: ETH 55%, SOL 20%, RAY 25%
//     (100% invested). The weights are inverse to how violently each pair moves against BTC: on the practice
//     window the mean 15-minute move was ETH 0.21%, SOL 0.24%, RAY 0.35%, and the worst per-asset drawdown was
//     ETH 1.81%, SOL 3.60%, RAY 4.73%. Because the score multiplies the final by (1 - drawdown), a quieter
//     portfolio is worth more than a louder one with the same final. Verified by the kit's local grader on the
//     practice window, these weights score 1.0641 BTC (final 1.0844, worst drawdown 1.90%) against 1.0618 BTC
//     (final 1.0825, drawdown 1.91%) for v2's 50/25/24 -- the gain is small on this one window, but it is the
//     same direction as the out-of-sample sweep below, and the weights sit on the same smooth slope v2 found
//     (40/35/24 +0.27%, 45/30/25 +0.43%, 50/25/25 +0.64%, 60/20/20 +1.07% over equal weight on 200 bootstrap
//     windows), not at a cliff edge.
//   - While holding it tracks the highest close since entry. If the close falls 5% below that peak it sells
//     everything. A 5% trailing stop never fired on the practice window (worst per-asset drawdown 4.7%), so it
//     costs nothing in a rally, and on stress windows built from the practice data it beats the old 6% stop:
//     mirror-image selloff 0.9062 vs 0.8687, rally-then-crash 0.9109 vs 0.8611, at a small cost when nothing
//     trends (flat 0.8968 vs 0.9034, crash-then-rally 1.0396 vs 1.0454). Selling 1% earlier in a breakdown
//     is worth more than the extra whipsaw it costs, because the score multiplies final BTC by (1 - drawdown).
//   - After a stop-out it stays in BTC for the rest of the window: no re-entry. v2 re-entered at 33% of total
//     holdings on a new 12-close high at least 1% above the exit price, on the theory that a V-shaped recovery
//     should be ridden. The sweep says that theory loses: re-entering buys back into a market that has just
//     broken down, and the trigger fires on dead-cat bounces as often as on real recoveries, so the re-entered
//     position re-exposes the portfolio to the very drawdown the stop just cut, plus another 0.3% fee. On 1,000
//     fresh-drift block-bootstrap windows (drift redrawn per window, so no reliance on the practice rally
//     repeating) no-re-entry beats v2's re-entry by +0.8% of mean score (0.9954 vs 0.9873) and wins 644 of 1,000
//     paired windows, with the 10th percentile 2.1 points better (0.912 vs 0.892); the gain replicates on two
//     further independent seed sets (200 windows: +0.70% and +0.84% mean). The one scenario where re-entry
//     pays is a flat, mean-reverting market (artificial flat stress window: v2 0.9200 vs v3 0.8938), where the
//     stop fires on noise and the price comes back -- accepted, because a trending or drifting window is the
//     far more likely final, and in the V-shaped crash-then-rally stress the re-entry never even fires
//     (v2 and v3 both score 1.0413 there, 4 trades each). A stricter re-entry (24-close high, +2% or +3%
//     above the exit) keeps only about half the gain (+0.4-0.6% mean), and re-entering ETH alone keeps even
//     less (+0.5%), so the clean rule is: once out, stay out.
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
const WEIGHTS: Record<string, number> = { ETH: 55, SOL: 20, RAY: 25 }; // first-buy share of total holdings
const SELL_PCT = 100;
const STOP_DROP = 0.05; // sell when the close is 5% below the trailing peak
const HOLD = { action: 'hold' } as const;

/** One asset's view: whether it holds some, the order decided on its last line, and the stop state. */
interface AssetView {
  held: boolean;
  pending: { side: 'buy' | 'sell'; t: number } | null;
  peak: number; // highest close seen while holding (0 when flat)
  stopped: boolean; // set when a stop-out fires; after that the asset never trades again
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
  if (v === undefined) views.set(asset, (v = { held: false, pending: null, peak: 0, stopped: false }));

  // The order decided on this asset's previous line filled at this candle's open only when this is the very next
  // step. Anything else means it was rejected (no candle at the next step) and nothing changed.
  if (v.pending !== null) {
    if ((t as number) === v.pending.t + STEP_MS) {
      if (v.pending.side === 'buy') {
        v.held = true;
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
      v.stopped = true;
      v.pending = { side: 'sell', t: t as number };
      return { action: 'sell', pct: SELL_PCT };
    }
    return HOLD;
  }

  // Flat. After a stop-out there is no re-entry: the sweep shows buying back in after a breakdown loses on
  // average (dead-cat bounces re-expose the portfolio to the drawdown the stop just cut), so stay in BTC.
  if (v.stopped) return HOLD;

  // First line for this asset: buy its risk-weighted share of total holdings.
  v.pending = { side: 'buy', t: t as number };
  return { action: 'buy', pct: WEIGHTS[asset] ?? 33 };
}

for await (const line of stdinLines()) {
  // Wait for the pipe to take the answer before reading on: one line out per line in, in lockstep.
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) {
    await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
  }
}
