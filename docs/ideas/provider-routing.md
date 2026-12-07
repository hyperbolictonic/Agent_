# Provider routing (idea)

Status: **not scheduled**. The intended home is Agent_'s provider settings. This
file records the constraints the measurements impose, so the feature is designed
around them rather than rediscovered later.

## What the usage data says

From 58,113 assistant turns and the 30-day usage export:

| Segment | p50 context | p90 | Share of turns |
| --- | --- | --- | --- |
| Main sessions | 310k | 619k | 89% |
| Subagent sessions | 100k | 196k | 11% |

| Window | Main requests that fit | Main context that fits |
| --- | --- | --- |
| 32k | 1.0% | 0.1% |
| 128k | 17.2% | 4.4% |
| 200k | 32.6% | 11.8% |

So **a small-window model cannot carry main-session traffic**, and small-window
models are exactly what "free" means. Only subagents fit: 66.5% of their requests
inside 128k, 90.5% inside 200k — which is why the free tier is already where
subagent work runs (5,869 turns on `opencode/*-free`).

## Why a time-based switch does not pay

Measured on this account: cached read **$0.0023/M**, uncached input **~$0.29/M** —
a cache miss costs **~130x** a hit.

Switching a live conversation away from its provider and back re-writes the whole
prefix at the uncached rate:

- one re-write of a 310k prefix: **~$0.09**
- an hour of *staying* on the paid model, ~10 turns at 330k: **~$0.025**

The switch costs ~3.7x the hour it was meant to avoid, so it only breaks even if
the peak window carries 3.7x the normal volume — and no window does. The busiest
hour in the recorded history holds 9.9% of context; work is spread evenly from
05:00 to 20:00 UTC. There is also no time-varying rate to exploit: re-testing
peak-pricing across 276 windows gave r ~ 0.00.

## What a free or cheap route can actually serve

- **Fresh, bounded subagent work.** Fits the window, starts cold (so no cache is
  lost), and its cost is already near zero.
- **Never a live main session.** Both the window and the cache say no.

## Free-tier limits that constrain the design

OpenRouter's `:free` variants are capped at 20 requests/minute and, per UTC day,
**50 requests** below ~10 credits purchased all-time or **1,000** above it.
Subagent traffic here runs ~213 requests/day, so the free tier needs the paid
credit tier to be usable at all. Free endpoints are also gated behind a
data-policy toggle, which is a consent question for proprietary code, not a
default.

## Shape for Agent_'s provider settings

1. **Constraints first, price second.** Window, tools, modality and role policy
   filter the list; cost sorts what survives.
2. **Decide at task start, never mid-session.** A session has one model per task;
   switching is a new task, not a continuation.
3. **Show effective cost, not list price.** The dominant line is the cached read,
   so the picker should estimate `$ per 1M of context at this session's cache
   share` — the number that actually decides the bill — rather than quoting input
   and output rates.
4. **Quota-aware fallback, escalating only.** On exhaustion: wait, or restart the
   task on the paid route. Never continue on a different model and call it the
   same run.
5. **Explicit worktree/session relocation, not an implicit provider change.** Same
   principle as the coordination rule: move the thing, say so, keep continuity.

## Open questions

1. Is provider choice per role, per project, or per session?
2. Does the app surface quota, or infer it from failures?
3. Should the free route be preferred automatically for subagents when quota
   remains, or stay a manual choice?
4. What is measured to decide a default: cost per feature and rework rate, as with
   model routing.
