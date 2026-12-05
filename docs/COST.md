# Cost notes

Measurements and follow-ups from the 2026-12 cost review. The rule lives in
`AGENTS.md` (_Where work runs_); this file holds the numbers and the parked work.

## How a turn is priced

Priced from the provider's usage export — 30 days, one row per day and model.
These are bills, not models:

| Model               | Requests | Cached tokens | Cost        | $ per 1M context |
| ------------------- | -------- | ------------- | ----------- | ---------------- |
| deepseek-v4.1-flash | 30,906   | 11.4B         | $87.26      | $0.0075          |
| glm-5.3-flash       | 7,948    | 2.37B         | $82.08      | **$0.0338**      |
| glm-5.3             | 206      | 43M           | $12.12      | $0.28            |
| everything else     | —        | —             | $0.06       | —                |
| **total**           |          |               | **$181.53** |                  |

**Model mix is the driver, not time of day.** GLM-5.3-flash costs 4.5x more per
token than DeepSeek V4.1 Flash because cached reads are $0.03/M against $0.0024/M
— 12.5x — while input and output are close. GLM ran 7,948 requests at an average
298k of context, which made it the second-largest line at $82, clustered on
11-10..11-22, the expensive days.

Peak pricing: tested against 25 days of daily cost, the correlation between
$/1M and the share of tokens in any hour window is ~0.00 across all 276 windows.
No peak effect is detectable here; any claim about one is withdrawn.

Earlier drafts of this file priced cached reads at $0.03/M, derived $0.0134 per
turn and ~$150 per week, and were wrong by roughly 4x. A turn at 332k context
costs about **$0.003**, and a heavy month is **$180**, not $600.

## What the levers were worth (model-derived — ratios only, not dollars)

| Lever                                  | Measured                                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Concurrent long chats                  | $10.25 in a 105-minute burst, 91% in 3 main chats; the scheduled-session feature itself $0.91      |
| UI edits done in the coordinating chat | 1,294 at $0.0134 vs 166 in a subagent at $0.0044                                                   |
| Gate runs                              | ~652 gate-family + ~430 reuse-family turns/week; 91% alone in their turn; 58% on an unchanged tree |
| Compaction ceiling                     | reverted at the user's decision to `buffer` 35% (650k of 1M)                                       |

## Delegation threshold

Delegating is cheaper once the job needs two or more mechanical turns in a large
chat. In cached dollars, with the subagent's first turn at full price:

```
N* = 1 + 5 * C_sub / (C_main - C_sub)
```

| C_main | C_sub | Delegate from |
| ------ | ----- | ------------- |
| 300k   | 20k   | N ≈ 1.4       |
| 300k   | 40k   | N ≈ 1.8       |
| 50k    | 20k   | N ≈ 4.3       |

Robust to a subagent being slow (its turns cost ~15× less). Not robust to it
being wrong — that is why the worker returns a diff. The brief points at files,
it does not paste them.

## Scheduled sessions

**Shipped.** A schedule runs in its own session, and that session is where the
cost accumulates. The default is now **fresh every run** (`sessionRotationDays:
0`): the run reads only its own prompt, so spend stays flat and does not pay for
history. `null` keeps one session for prompts that genuinely build on earlier
runs, and a positive number rotates after that many days.

- The form offers **Every run (cheapest) / Keep one session / 7 / 30 / 90 days**;
  new schedules default to every run.
- Retention keeps the active session plus the last N retired transcripts for
  inspection and prunes the rest. The run rows stay in `schedule_runs`; pruning
  only removes the transcript.
- Why fresh wins: provider cache is short-lived (about 5 minutes). An hourly or
  daily schedule resumes a cold session, so reusing it bills the whole history at
  the uncached input rate. A fresh run bills only the fixed prompt. For a cadence
  under 5 minutes the cache stays warm, so reuse can be cheaper — that is the only
  case where **Keep one session** is the economical choice.
- Every run now records `cost`, `inputTokens`, `outputTokens` and
  `cachedTokens` from OpenCode's assistant messages in `schedule_runs`.
- The create dialog estimates **per run** and **per month** before saving:
  history first (average of the agent's latest 20 priced runs), then the model's
  standard price tier with a 12k-token base prompt, 500 output tokens, and cache
  only for sub-5-minute cadences. A message report's target turn is excluded and
  called out separately.

Pruning is disk hygiene, not spend: the tokens are billed while the session is
live. The saving comes from the fresh session. The run's outcome survives in
`schedule_runs`; only the transcript is lost.

The remaining follow-up is a **warm mode for sub-5-minute schedules**: reuse only
while the last run is inside the cache window and the session is still small,
then start fresh. It is not implemented because the fresh default is cheaper for
all normal cadences; add it if frequent schedules become common.

## Not yet taken: deterministic schedules as scripts

The largest remaining saving is to stop running a model at all for deterministic
work. If a schedule's prompt is really "fetch this, parse it, format it, report
it", the agent can write a small script once, the user confirms it, and every
later run executes the script with **zero model tokens**. The prompt stays the
intent; the script is the compiled implementation, with a hash and version
recorded per run.

This is a bigger feature than the session policy because it needs a storage
location, a runtime, edit/version confirmation, and a fallback story for script
failures. **Node is the default runtime** — Electron already ships its own Node,
so the runner uses `process.execPath` with `ELECTRON_RUN_AS_NODE`, with plain
shell scripts (`.ps1`, `.sh`, `.cmd`, `.bat`) where they are the better fit. The
design and acceptance criteria are in `docs/ideas/schedules-roadmap.md` (phase
6). It should not be silent: converting a prompt to code, or changing that code,
is a user-visible decision.

## Baseline for the 0.7.0 comparison

Captured 2026-12-04, before upgrading. Re-run the same join over the next 39
commits and compare, because a cheaper turn that needs more turns shows up in
`$/commit`, not `$/turn`:

```
39 commits   $57.09   5,296 turns   $1.46/commit   136 turns/commit
```

JSON: `%LOCALAPPDATA%\Temp\opencode\baseline-0.7.0.json` (temp — re-capture if
it is gone). Watch first-run gate failures, `turns/commit`, and rework (the next
commit touching the same files) alongside cost.
