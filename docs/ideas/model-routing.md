# Model routing (idea)

Status: **not scheduled**. Needs a design discussion. When it lands it is a
managed feature with a toggle, and the toggle is off by default until it has been
measured against the current static config.

## What it is

Pick the model per task from a capability-and-price table instead of one fixed
model per role, with an optional cheap classifier for the one axis a table cannot
decide.

## The deterministic core (must work with the classifier off)

| Constraint | Source |
| --- | --- |
| Context window fits the task | model metadata |
| Tools, vision, modality | model metadata |
| Cost per turn at this conversation's shape | measured rates, not list prices |
| Free-tier availability right now | quota state |
| Role policy (builder, designer, explainer) | config |

That is constraint satisfaction plus a sort. It should be a table, and the table
is the product.

## Routing signal: expected length, not a difficulty score

The routing call is ~$0.0002. Being wrong is not: a cheap model that needs three
times the turns costs more than the rate difference, and a rejected diff pays for
the task twice. So route on **expected turns and cost of failure**, both estimable
from the brief (files named, acceptance criteria, "refactor" in the wording), not
on a model's guess at difficulty.

## Free and paid

- Decide at **task start**, not per turn.
- Escalate on **evidence** (tests red, repeated failure, the brief turning out
  bigger than it looked).
- **Never de-escalate silently** mid-task.
- If free fails mid-task: wait out the cooldown, or restart the task on paid. Do
  not continue on a different model and call it the same run — it invalidates the
  prompt cache and changes behaviour.

## Where the classifier fits, if at all

One `noul` at task creation: *"does this brief need the strong model?"* Asked only
when the table says ambiguous, cached by brief signature, skipped when the quota is
dead, and degrading to the table on any failure. Never used to assign work — only
to choose the model for work already assigned.

RICE is not the tool: it orders the board, and it answers "how much does this
matter", not "how expensive is this to run". Impact justifies spending more, not
less.

## Open questions for the discussion

1. Per task or per session? Per-turn switching is almost certainly wrong.
2. Who owns the policy — the app, the role, the project, or the user?
3. How is quota exposed, and what happens when the provider does not report it?
4. What is the measurement that turns the toggle on: cost per feature, and rework
   rate, against the static config.
5. Does any mid-task switch ever make sense outside an explicit user action?
