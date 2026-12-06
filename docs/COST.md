# Cost notes

Measurements and follow-ups from the 2026-12 cost review. The rule lives in
`AGENTS.md` (_Where work runs_); this file holds the numbers and the parked work.

## Order of levers

1. **Model cached-read price.** First order. Two flash-tier models differed by
   **4.5x** per 1M of context purely on cache price ($0.0024 vs $0.03); input and
   output were close.
2. **Context per request.** First order, same magnitude. ~332k average costs 20%
   more than ~265k, with nothing else changed.
3. **Third order:** gate runs, output flags, delegation tweaks. Real, but
   single-digit dollars a month at measured rates.

Every dollar figure here comes from the usage export
(`GET /console/api/v2/usage/export?range=30d`, summing `cost_usd` per row). None
is derived from list prices.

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

## What the levers were worth (third-order — model-derived, ratios only)

| Lever                                  | Measured                                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Concurrent long chats                  | burst-only: $10.25 in a 105-minute window, 91% in 3 chats. Does not change a monthly total, only when it arrives |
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

## Not yet taken: a toolbox instead of rewritten scripts

The largest remaining saving is to stop running a model at all for work that is
really a small program. There are two layers to it.

**Reuse.** An agent currently re-derives the same code — resize this image,
remove that background, fetch this feed — every time it needs it, and pays the
context and the tokens again. A **toolbox** of confirmed, versioned tools turns
that into one short description plus a call. A chat pays for the description; a
schedule pays nothing, because a tool-backed run makes no model call.

**Deterministic schedules.** A prompt that is "fetch this, parse it, format it,
report it" can become a tool once and run at ~`$0`/run. The schedule references
the tool instead of storing a copy of its code.

The feature is only worth having if discovery is good, otherwise the toolbox
becomes a hoard of near-duplicates and unused tools. So the design copies the
anti-slop reuse finder:

- **Taxonomy first.** One controlled category per tool plus normalised,
  alias-folded tags. Cheap, precise, and it gives the browse UI and the filters
  something stable to work with.
- **Concepts as vectors.** Every category, tag and curated alias is a concept
  with its own embedding, so a query with no shared words ("shrink a picture")
  still reaches `image/transform` + `resize`. Concept vectors are few and cached;
  per-tool vectors are a second layer, not the first.
- **Lexical always on**, with embeddings adding recall and a small free-first
  decision model adding precision over the top 5–8 short manifests.
- **Cached decisions**, reuse/ambiguous/new thresholds (0.70 / 0.35), and a
  lexical fallback that never blocks a search.
- **Usage and lifecycle.** Call counts, last used and success rate drive review;
  unused tools are archived, duplicate tools and tags are grouped and merged, and
  a tool a schedule references cannot be deleted.

Runtime: **Node by default** — Electron already ships its own Node, so tools run
through `process.execPath` with `ELECTRON_RUN_AS_NODE`, with plain shell scripts
(`.ps1`, `.sh`, `.cmd`, `.bat`) where they are the better fit. Creation and every
edit are user-visible decisions.

The design, phases and acceptance criteria are in `docs/ideas/toolbox.md`; the
schedule side is phase 6 of `docs/ideas/schedules-roadmap.md`.

## Baseline comparison (re-priced)

The 39-commit pre-0.7.0 window, priced from the export's own daily rate rather
than the old assumed rates:

| | old model | measured |
| --- | --- | --- |
| total, 39 commits | $61.63 | **$19.10** |
| per commit | $1.58 | **$0.49** |
| per turn | $0.0103 | **$0.0032** |

Post-0.7.0, the same join over 34 commits: **$6.80**, 4,522 turns — **$0.20 per
commit**, **$0.0015 per turn**. About 2.1x cheaper per turn and 2.4x per commit,
but the post window also contains the GLM-to-DeepSeek switch and the 480k
ceiling, so treat it as the combined effect, not the kit alone.

Cross-check: the export totals $25.30 for 2-4 December across all usage. This
window covers part of those days and prices at $19.10, so the two reconcile.
