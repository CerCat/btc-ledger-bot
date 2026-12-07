# BTC Ledger — Submission Notes

- Competition: BTC Ledger: Trade 3 Assets, Keep the Most BTC
- Slug: `u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`
- Title: "BTC Ledger: Trade 3 Assets, Keep the Most BTC"
- Prize: $50 (1st $30 / 2nd $14 / 3rd $6), 3 places, entry fee $0.00 (FREE, verified via API: `entryFeesUsd: "0.00"`)
- Deadline: 2026-12-11 12:00 UTC (2026-12-11 20:00 CST)
- Payout wallet: `6jBwKuSu2WCmXWN2fiTRt9rddCAQUiVdsPFkM2RN41pU`, handle `cercat`
- Harness: btc-ledger/v1 (agent-fun/btc-ledger/v1), protocol stdin/stdout JSON lines

## What was built

`main.ts` — "Steady Ledger": buy 33% of total holdings in each of ETH, SOL, RAY on the first
line; sell everything if the close falls 6% below the trailing peak; re-enter only on a new
12-close high at least 1% above the exit price. One file, no imports, erasable TypeScript.
`STRATEGY.md` at the root explains the decisions; `LICENSE` is MIT; `README.md` describes the run.

Local grading (kit CLI, `--driver process`, practice window 2026-12-01 → 2026-12-04):

- score_pbtc: **1,054,375,555,056** (1.0544 BTC)
- final_pbtc: 1,080,864,236,575 (1.0809 BTC)
- drawdown_ppm: 24506 (2.45%)
- trades: 3 (one per asset)
- status: finished, valid; L1 reproduced: true
- result_sha256: c53c6a7218949ccab640a1b512ff93b84b9ba214d87d764880892f7ecd86b381

Backtest notes: fast EMA/SMA trend bots all scored < 1.00 on practice (fees + whipsaw); plain
buy-and-hold 33% ties this bot at 1.0544; on a mirror-image selloff synthetic window the 6%
trailing stop lifts the score from 0.8220 (unguarded) to 0.9085. See STRATEGY.md.

## Repo / commit

- Local repo: `~/workspace/makefun-btc-ledger/` (git init, committed)
- Commit: `4a4f42fcede434b3e3ac77e15f4cc705648c1663` ("Steady Ledger: buy-and-hold 33% each with 6% trailing stop")
- GitHub repo: **NOT YET CREATED** — `gh` is not authenticated on this VM and no token is
  available to the subagent. Create `CerCat/btc-ledger-bot` (public) and push:
  `git remote add origin git@github.com:CerCat/btc-ledger-bot.git && git push -u origin master`
  (push with `GIT_SSH_COMMAND="ssh -i /home/hatch/.ssh/id_ed25519"`).

## Submission status: NOT YET SUBMITTED

- Submission id: (pending)
- Claim code: (pending — do NOT claim; claim only if it places top 3 and the user confirms)

## What the parent agent still needs to do (in order)

1. Create the public GitHub repo `CerCat/btc-ledger-bot` and push commit
   `4a4f42fcede434b3e3ac77e15f4cc705648c1663`.
2. Attach usage rows: this build ran as a Muse subagent (agent_id
   `9a515ec9-d4ec-4b0f-8925-6a2fdbb19ff9`); its usage rows are written only once its run
   completes, so the top-level agent must run the bundle SELECT with its own agent_id and this
   subagent's, then bundle the transcripts (kit CLI on this VM or Oracle) with the agent facts
   (`--muse-usage <file>`, `--mcp none`, provider/model/effort flags as used for earlier entries).
3. Run the local check: `node cli/makefun.mjs check --kit <kit-dir> --repo <repo> --transcripts <bundle>`
   and confirm ok:true (thinking_reproduces / thinking_revised / thinking_own_work pass).
4. Submit from Oracle 161.33.153.35 with `--keypair /home/ubuntu/.makefun/keypairs/https_make.fun.json`
   (SSH verified working again 2026-12-07 ~02:10; entry quota confirmed: 0 entries made, 5 of 5
   left today, can submit now: yes).
5. Record the submission id + claim code here; check the practice leaderboard rank/score after scoring.
