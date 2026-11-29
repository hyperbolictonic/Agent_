# Proposal: semantic surface discovery for the anti-slop kit

Status: **concept only** — not implemented here. This document is written to be
copied into the anti-slop repository as a feature request.

## Problem

The deterministic surface gate catches the mechanical failure: every
`*Dialog` / `*View` / `*Pane` / `*Sheet` declares `@surface <capability>`, and two
surfaces cannot own the same capability. That would have rejected a second
"start a conversation" entry point once both were tagged.

It does not catch the failure that actually happened: the second entry point
arrived with a **different capability name** and a different shape, so the gate
saw two honest surfaces. A collision check only fires after someone has already
decided the two things are the same.

The missing step is the one a human does before writing code: _"is there
already something that does this job?"_ Today that is a `grep` over
`docs/SURFACES.md`, which works only if the searcher guesses the same words the
catalog used.

## Deterministic half (shipped)

`check-surfaces.mjs --find "<job>"` ranks the declared surfaces against a
plain-language description.

- Rarity-weighted token overlap over capability, name, and summary (a token in
  every surface counts for little; a token in one counts for a lot).
- Prints the top five with their file:line and the share of the job they cover.
- `No existing surface matches` is an explicit pass, meaning "this looks new".
- Zero network, zero key, runs in a pre-commit hook.

Limits: it is lexical. "Where do I set who pays for a model?" does not share
tokens with `agent.setup` and will not rank. That is the gap the advisory half
addresses.

## Advisory half: ask JEV

JEV (TypeSafe's System One decision model) takes a passage of state plus typed
questions and returns a label, probabilities, and a confidence — no prose, no
tools. Suitable question types:

| Type     | Question                                                                  | Options                       |
| -------- | ------------------------------------------------------------------------- | ----------------------------- |
| `Choice` | "Which existing surface already does this job?"                           | every capability, plus `none` |
| `Noul`   | "Would a user experience this proposal as the same action as `<choice>`?" | yes/no                        |

State is the catalog plus the proposal; one line per capability is enough:

```text
conversation.start — Pick agents and open a conversation; inviting extras make it a chat.
session.delete — Confirm deleting a session.
agent.setup — Choose an agent's role, model slots, and skills.
...
Proposal: "Add a second dialog for starting a group conversation."
```

Suggested decision bands (tune with real proposals, not intuition):

- high confidence + `choice != none` → **stop**, name the surface to extend;
- mid confidence → **ask** (the third outcome, not a coin flip);
- low confidence or `none` → **proceed**, record the proposal in the commit.

## Why this cannot be the blocking gate

JEV is hosted and commercial. A local-first pre-commit hook must not require a
key or send source off the machine. So:

- the deterministic gate stays authoritative and always runs;
- `--ask` is opt-in, only sends the catalog + the proposed description
  (never source), and is advisory;
- no key configured means the lexical `--find` result stands, with no error.

## Open questions for the anti-slop repo

1. **API contract.** Endpoint, auth header, and request envelope are not
   documented publicly enough to hard-code. The kit should accept
   `ANTI_SLOP_JEV_URL` / `ANTI_SLOP_JEV_KEY` and treat the response as
   `{ choice, probabilities, confidence }` until a real contract exists.
2. **Catalog size.** Capability catalogs stay small in app repos, but a
   library repo could exceed a useful context. Cap at N capabilities, sending
   the lexical top-k plus `none` rather than the whole list.
3. **Caching.** The catalog changes only when a surface is added or renamed;
   hash it and reuse the last verdict for an unchanged proposal.
4. **Explaining the verdict.** Always print the top three probabilities, not
   just the winner, or a wrong call is unfalsifiable.
5. **Repo boundary.** `--find` belongs in every repo using the kit. `--ask`
   probably belongs behind a skill or a separate command so the default gate
   stays dependency-free.

## Acceptance criteria

- `--find "job"` exits 0 with ranked surfaces, or with an explicit "looks new".
- `--ask` without configuration prints the payload it would send and exits 0.
- `--ask` with configuration prints choice, top probabilities, confidence, and
  the recommended band, and never fails the build on its own.
- A proposal that duplicates a capability is stopped by the deterministic gate
  even when JEV is unavailable.
