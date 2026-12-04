---
description: Design, build and review a UI change through the design pipeline
---

Scope: $ARGUMENTS. If no scope was given, ask for one before starting.

Run the UI pipeline in order. Each step feeds the next; do not merge them.

**Light path.** For copy, spacing, colour/token, or a single-component tweak that
keeps the existing layout, skip the designer and the critic: hand the change to
`ui-builder` and review its diff. The full pipeline is for a new surface, a new
layout, or a change to how an existing surface is organised.

1. **Usage.** Run `node scripts/codex-usage.mjs` and keep the output. It is the
   pacing budget for the Codex-backed agents.
2. **Design.** Ask `ui-designer` for a spec for the scope. Give it the task, the
   files and constraints you know, and the usage line. It returns layout,
   hierarchy, components to reuse (with paths), states, tokens, copy and
   accessibility notes. Ask for a concept image only when the visual direction
   is genuinely unclear, and keep the saved paths.
3. **Build.** Hand that spec (and any concept image paths) to `ui-builder` (or
   `ui-builder-workhorse` when the change is long or touches many files). The
   builder follows the spec; gaps go back to the designer rather than being
   invented. It verifies with the project's checks and screenshots where it can.
   **The builder owns every `.tsx`/`.css` edit in the scope.** This chat hands
   over the spec and the file list, then reviews the diff — it does not edit UI
   files itself, because an edit here costs a full-context turn and the same
   edit inside the builder costs a fraction of one.
4. **Review.** Give `ui-critic` the spec, the implemented files and any
   screenshots or renders. It reports P0/P1/P2 findings and spec drift.
5. **Fix and re-check.** Apply the must-fix findings with the builder, then ask
   the critic to confirm **once**. Stop at no P0/P1 left; do not re-run the
   critic for P2s — report them instead.
6. **Report.** Return: the spec in brief, what was built, the critic's final
   findings, and the Codex usage after the run.

If a step is unavailable (agent not loaded, no screenshot tooling), say which
one and continue with the next best option — never pretend it ran.
