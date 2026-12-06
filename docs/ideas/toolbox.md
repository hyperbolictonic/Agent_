# Toolbox — reusable agent-created tools

Status: phases 1–2 and the agent bridge (`search`, `describe`, `run`, `check`,
`propose`) implemented; the proposal review dialog and schedule integration
follow. Last updated: 2026-12-06.

## Goal

Stop paying an agent to re-derive the same small program. A tool is a confirmed,
versioned, runnable script with a short contract, usable from a chat, a schedule,
or another tool. The agent should **find and call** a tool, not carry its
implementation in context.

The second goal is the harder one: keep the toolbox from becoming a hoard of
near-duplicates and unused entries. Discovery, a shared taxonomy,
reuse-before-create, usage telemetry and archiving are part of the feature, not
cleanup work after it.

Non-goals: a package manager, a public marketplace, silent dependency installs,
or a replacement for native app features. Local, user-confirmed tools only.

## Tool model

A tool is a manifest plus code:

```
userData/tools/<id>/
  tool.json
  run.mjs        (or run.ps1 / run.sh)
```

`tool.json`:

```json
{
  "id": "image-resize",
  "name": "Resize an image",
  "description": "Resize one image to exact dimensions and print the output path.",
  "category": "image/transform",
  "tags": ["resize", "image", "thumbnail", "png"],
  "runtime": "node",
  "entry": "run.mjs",
  "inputs": {
    "type": "object",
    "required": ["path", "width", "height"],
    "properties": {
      "path": { "type": "string" },
      "width": { "type": "integer" },
      "height": { "type": "integer" }
    }
  },
  "output": "text",
  "version": 3,
  "hash": "sha256:…",
  "scope": "global",
  "createdBy": { "botID": "…", "sessionID": "…" },
  "dependencies": [],
  "secrets": [],
  "test": { "input": { "path": "…", "width": 64, "height": 64 }, "expectExit": 0 }
}
```

- Metadata and usage counters live in SQLite for search and stats; code stays in
  the tool directory.
- Scope is `global` by default; a project tool can be scoped to a project.
- A tool has one stable id. Every accepted change creates a version; the hash is
  recorded on every run.
- `category` and `tags` are part of the contract, not free decoration: they are
  the browse structure, the filter facets and the concept vocabulary discovery
  uses. See **Taxonomy**.

## Taxonomy

Keywords alone produce either too few hits (the query uses a different word) or
too many (everything mentions "image"). Two axes plus a concept layer fix both,
and they make the synonym problem explicit instead of hoping a model guesses it.

### Categories — one per tool, controlled

Exactly one category per tool, from a small controlled vocabulary. Path-shaped so
the UI can group, filter and grow without renaming:

| Category          | Covers                                              |
| ----------------- | --------------------------------------------------- |
| `image/transform` | resize, crop, convert, rotate, thumbnail            |
| `image/analyze`   | dimensions, dominant colour, EXIF, OCR              |
| `media/convert`   | audio/video transcode, extract frames or audio      |
| `web/fetch`       | HTTP requests, feeds, APIs, scraping one page       |
| `web/extract`     | parse HTML/JSON/RSS into a shape                    |
| `files/convert`   | document/format conversion                          |
| `files/inspect`   | size, hash, listing, diff, encoding                 |
| `data/parse`      | CSV, JSON, logs, structured text in                 |
| `data/format`     | reports, tables, charts, structured text out        |
| `text/transform`  | clean, split, summarise deterministically, template |
| `system/info`     | environment, disk, process, installed binaries      |
| `net/diagnostics` | ping, port check, DNS, certificate                  |

The list is seeded in `toolbox.config.json` and is application data, not code.
Additions are reviewed: a proposal may **suggest** a new category but cannot mint
one. An uncategorised tool is allowed and flagged, never silently placed in
"misc" — a catch-all category is how taxonomies die.

Why one category: it gives a single stable placement for browsing, a hard filter
for "show me the image tools", and a short list the decision model can reason
over. Multiple categories per tool produce tools that appear everywhere and
filter like noise.

### Tags — many per tool, normalised, open with review

Tags carry the specifics a category cannot: `resize`, `png`, `thumbnail`,
`magick`, `exif`, `ocr`, `rss`, `csv`, `markdown`.

- Normalised on write: lowercase, trimmed, kebab-case, plural folded to singular
  (`images` → `image`), and an alias map applied (`img`, `picture` → `image`).
- A proposal suggests 2–5 tags; the user can edit them before confirming.
- An unknown tag is allowed — refusing new words would block new jobs — but it
  enters a **new-tag review** list rather than silently expanding the vocabulary.
- Tag hygiene is part of the lifecycle: tags used once, tags that differ only by
  spelling, and tags embedded close to an existing tag are surfaced with a
  **merge** action that rewrites links and keeps the old word as an alias. This
  is the same anti-hoard treatment as duplicate tools, applied to the vocabulary.

### Concepts — the unit of semantic discovery

A **concept** is a nameable idea with its own vector: each category, each tag,
and each curated alias (`picture`, `shrink`, `thumbnail`, `screenshot`) is a
concept. Tools link to concepts through their category and tags.

That indirection is deliberate. Concept vectors are few, stable and embedded
once; a new tool costs one embedding for its own text, not a re-embedding of the
whole corpus. Concepts also give a place to put a synonym that would otherwise
need a model to infer: "shrink a picture" reaches `image/transform` + `resize`
through the alias concepts even though it shares no word with the description.

Stored alongside the tool metadata:

```sql
tool_concepts(id TEXT PRIMARY KEY, kind TEXT, label TEXT, aliases TEXT,
              vector BLOB, uses INTEGER, updatedAt INTEGER)
tool_concept_links(toolID TEXT, conceptID TEXT, weight REAL)
```

`kind` is `category`, `tag` or `alias`. Links are derived from the manifest, so
they are rebuilt on a version change rather than edited by hand.

### Drift control

Taxonomy without review becomes a second hoard: `image`, `images`, `img`,
`picture`, plus four near-identical categories. The rules that prevent that:

- Category is chosen from the controlled list at proposal time; a new one needs
  review and a parent.
- Tags are normalised and alias-folded before they are written.
- A review view lists singleton tags, near-duplicate tags (embedding similarity
  plus edit distance), unused categories and uncategorised tools.
- Merging keeps the removed word as an alias, so old queries and old manifests
  still resolve; nothing breaks.
- Category and tag assignments are recorded on the version, so a re-tag is a
  visible change, not a silent edit.

## Execution contract

- JSON on stdin; text or JSON on stdout; diagnostics on stderr; non-zero exit on
  failure.
- Runtime: **Node by default**, using Electron's bundled Node
  (`process.execPath` with `ELECTRON_RUN_AS_NODE=1`), so no system Node is
  required. Shell scripts (`.ps1`, `.sh`, `.cmd`, `.bat`) are used where they are
  the better fit, through the platform shell the terminal already prefers.
- Working directory is the project folder for a project tool, else the agent
  workspace. Environment is the cleaned terminal environment plus declared
  secrets.
- Timeout and output cap are fixed per run and recorded.
- Node tools use Node built-ins unless they declare dependencies. No silent
  `npm install`; adding a dependency is an explicit, confirmed change.
- Secrets are declared in the manifest and injected by the app; never stored in
  the code.

## Discovery: lexical, concepts, decision model

The anti-slop reuse finder is the model to copy: free lexical retrieval first,
optional embeddings for recall, a cheap decision model over a shortlist, and a
cache so the same question is not paid for twice.

### 1. Lexical and taxonomy (always on, free)

Search name, description, tags, category, input keys and examples, with field
weights: exact tag and category match highest, then name, then description and
input keys.

- `#resize` filters to a tag; `category:image/transform` filters to a category;
  `image resize` searches the weighted text.
- This is the offline baseline and the fallback when there is no embedding key.
- It is enough for exact or near-exact names, and the category facet answers most
  "show me the image tools" questions without any model call.

### 2. Concepts and embeddings (recall)

Two semantic layers, cheapest first:

- **Concept expansion.** Embed the query, compare it against the concept vectors
  (categories, tags, aliases), and add the tools linked to the top concepts.
  Concepts are few and cached, so this is a cheap similarity search over a small
  matrix.
- **Tool vectors.** Embed the tool's own text (`name + description + input keys +
tags + examples`, plus a short code excerpt when available) for the cases the
  manifest vocabulary does not capture. Rank by cosine and union with the
  lexical and concept pools.

Notes:

- Union, not replace: a lexical hit is never dropped because it embedded weakly.
- Store vectors with the tool version/hash and the embedding model id; re-embed
  only when the embedded text or the model changes.
- Missing key or endpoint failure falls back to taxonomy + lexical with a visible
  marker; it must never block a search or pretend there were no results.

### 3. Decision model (precision)

Only run when there are candidates. Give a small, free-first model the task and
the top 5–8 short manifests (id, name, description, category, tags, input keys),
never the code. Ask for a single choice plus probabilities: one candidate,
`extend`, or `none_of_these`. Category and tags travel with the candidates so the
model judges fit against the same structure the user browses.

Thresholds, borrowed from `find-reuse.mjs` and adjustable after an eval:

| Probability   | Verdict       | Behaviour                                                |
| ------------- | ------------- | -------------------------------------------------------- |
| ≥ 0.70        | **reuse**     | Use the candidate; no new tool.                          |
| 0.35–0.70     | **ambiguous** | Inspect it; reuse/extend requires a deliberate override. |
| < 0.35 / none | **new**       | Proposal may proceed.                                    |

- Cache decisions by task text + candidate ids/versions + model. A repeated
  question in an unchanged toolbox is free.
- Free-first model cascade; a failure falls back to the concept/lexical order and
  marks the result unverified.
- Store the decision with a created tool, so the audit shows why it was not a
  duplicate.

### 4. Runtime routing (the cost win)

`tool_route` is the same machinery used at call time: normalise the query, apply
taxonomy, retrieve a shortlist, and ask the decision model only if the result is
not already decisive. A confident tool match runs the tool and skips the main
agent turn. Anything ambiguous goes to the agent, carrying the candidate list and
its categories/tags so it can choose. This is where a cheap decision call replaces
a large model call.

### 5. Evaluation

Label a set of tasks with the expected tool id (or `none`), plus the category they
should land in. Measure precision@3 for lexical-only, +taxonomy,
+concept-vectors, +tool-vectors and +decision-model arms, plus the cost and
latency per decision. Report category accuracy and tag-suggestion agreement
separately, since poor tagging poisons every later layer. Watch false reuses as
carefully as misses: a wrong tool run is worse than one extra agent turn. Re-run
the eval whenever the thresholds, the embedding model, the cascade or the seeded
taxonomy changes.

## Reuse before create

- `tool_check(task)` runs the discovery pipeline before any proposal.
- A proposal carries the check result and a **suggested category and tags** from
  the same pipeline; the user confirms or edits them.
- `reuse` or `ambiguous` without an explicit override is refused; the override
  records the reason and the closest candidate.
- A high-similarity candidate offers **new version of existing** or **extend**
  before **create new**.
- The agent may propose, but a person confirms the tool, its version and its
  taxonomy. Nothing enters the registry silently.
- Creation itself is a tool call (`tool_propose`), not file editing.
- A proposal is a stored row in `tools.db`, never a write. Approval delegates to
  the same create/update the UI uses, recomputing the check first and recording
  the proposal's reason as the override when the verdict is `reuse`/`ambiguous`.
- A version proposal records the version it was based on. If the tool moved on
  before approval, the proposal still applies on top of the current version
  (last-write-wins, announced in the review dialog) rather than silently
  overwriting a version number. A failed approval leaves the proposal pending.

## Lifecycle: no hoard

Track per tool: call count, last used, success rate, average duration, last
version, category, tags, and the sessions/schedules using it.

- Ranking gets a small boost for recent successful use and a penalty for repeated
  failures.
- A **Toolbox review** lists unused, failing, duplicate-suspect, uncategorised and
  stale tools, plus tag/category drift (singletons, near-duplicates, unused
  categories).
- Unused tools are **archived**, not deleted: hidden from normal search, still
  runnable by id and restorable.
- Duplicate suspects are grouped; the UI offers version/merge/alias/archive.
- Near-duplicate tags and categories offer merge with alias, so history and old
  queries keep resolving.
- Deleting a tool that a schedule references is blocked until the schedule is
  repointed or paused.
- A tool that has not run for a configurable period (for example 90 days) is
  flagged, not auto-deleted.

## Agent bridge

The bridge is **not** a separate MCP server process. The installed
`@opencode/client` already supports **client MCP**:
`connectClientMcp({ url, name: 'toolbox', directory, tools })` opens a WebSocket
to the OpenCode server and exposes our handlers as `<name>_<tool>`. The app is
the server; OpenCode is the client. Each handler receives the calling
`sessionID`. No child process, no local HTTP port, no `opencode.json` entry, and
the existing reconnect-with-backoff is inherited.

### Orthogonal surface

Five tools, one job each. No tool has a mode that changes what it does, and none
exposes files, shell, settings or the database directly.

| Tool (exposed as)  | Job                                                        | Writes?  |
| ------------------ | ---------------------------------------------------------- | -------- |
| `toolbox_search`   | Rank tools for a task. Returns brief rows only.            | no       |
| `toolbox_describe` | One tool's contract: inputs, output, dependencies, tags.   | no       |
| `toolbox_run`      | Execute one tool with JSON input.                          | runs     |
| `toolbox_check`    | Reuse/ambiguous/new verdict plus category/tag suggestions. | no       |
| `toolbox_propose`  | Submit a new tool **or** a new version for confirmation.   | proposal |

`tool_propose` takes `kind: "new" | "version"` and returns a
`pending_confirmation` proposal. It never writes a tool. The same confirmation
surface as the UI approves it, and `sessionID` + the check result are recorded.
`tool_stats` and `toolbox_taxonomy` are deliberately not exposed: usage rides in
search rows, and the vocabulary rides in check suggestions. Fewer tools means
fewer schema tokens on every request.

Rules:

- `search` never executes; `run` never searches; `describe` is the only call that
  returns a full input schema.
- `check` is the only creation gate; `propose` is the only write path.
- The bridge calls the same `ToolboxService` methods the UI does. It does not
  re-rank, re-run or re-validate anywhere else.

### Token and context budget

The bridge pays for its schemas on every request and its results in every
conversation, so both are bounded.

| Call               | Default response                                                                              | Cap                         |
| ------------------ | --------------------------------------------------------------------------------------------- | --------------------------- |
| `toolbox_search`   | 5 rows: id, name (≤60), one-line summary (≤140), category, ≤3 tags, version, last used, score | 10 rows                     |
| `toolbox_describe` | Contract (id, name, description, category, tags, runtime, inputs, output, dependencies, secrets, version) + usage; **no code** | ~400 tokens                 |
| `toolbox_run`      | `ok`, exit, duration, `timedOut`, stdout, stderr, truncated, byte counts                      | 8 KiB stdout + 2 KiB stderr |
| `toolbox_check`    | Verdict, score, best match, ≤3 matches, suggested category/tags                               | ~250 tokens                 |
| `toolbox_propose`  | Proposal id, status, kind, id, next version, verdict, candidate                               | ~100 tokens                 |

- Code is only returned by `describe` with `includeCode: true`, capped at 8k
  characters, because editing is the only reason to carry it.
- Every truncated stream says so and reports the original byte count; the agent
  can rerun with a narrower query or `toolbox_run`'s `tail` option rather than
  asking for the whole thing.
- Responses are compact JSON with short keys where the meaning is obvious
  (`ok`, `exit`, `ms`). No prose wrapping, no echoed input, no stack traces.
- Errors are one of `not_found`, `ambiguous`, `invalid_input`, `timeout`,
  `failed`, with a message and the ids needed to recover.
- Tool annotations mark `search`/`describe`/`check` read-only, `run` open-world
  and mutating, and `propose` non-destructive but requiring confirmation.
- Tool descriptions are one sentence and point at the contract; documentation
  lives in the result, not the schema.

The same bridge is the prerequisite for agent-authored schedules: one client-MCP
connection, several guarded actions.

## Schedule integration

- A schedule's run kind becomes `tool`, with `toolID`, a **pinned version** and
  the JSON `toolInput` a run passes. Pinning, rather than "latest", is what makes
  a silent version change impossible.
- The schedule stores no code. The toolbox owns versions, hashes and edits.
- A tool run creates no session and makes no model call. It loads the manifest,
  refuses when the tool is missing, archived or no longer at the pinned version
  (recorded as `skipped`, with the pin and the current version named), and
  otherwise runs the tool with the project folder as its working directory.
- The run log records kind, tool id, version, hash, exit code, duration and the
  combined output, so a tool run is auditable beside an agent run.
- The estimate is `$0/run` and only states the cadence; the one-time
  creation/test cost is separate.
- Notify and message reports work unchanged; a tool notification carries the
  output line and no session.
- Archiving an enabled schedule's tool is refused with the schedule names; pausing
  the schedule unblocks it.
- A prompt can be “compiled” into a tool: discover, propose, confirm, test, then
  point the schedule at it. An agent can propose a schedule that runs an existing
  tool through `schedules_propose`, but creating the tool itself stays a separate
  `toolbox_propose` approval. (Automatic prompt-to-tool conversion is not
  automated yet; the schedule dialog picks an existing tool or creates one from
  the picker.)

## UI

- **Toolbox** lives in **Settings** by default: search, category filter, tag
  chips, a list with last-used/usage, and a detail pane with description, category,
  tags, inputs/outputs, versions, examples, test run, edit and archive. The
  far-left nav entry is an optional shortcut, off by default.
- **New tool** flow: describe the job, run the reuse check, then either open the
  candidate or confirm a new proposal with its suggested category and tags. A
  close match needs an explicit override, and the reason is recorded.
- **Proposals** queue in the Toolbox header: an agent's pending proposal shows
  its full code, destination (create vs new version), manifest, inputs, discovery
  verdict and reason, and the calling session. Approving is the only write;
  rejecting records the decision and leaves the registry untouched. A proposal
  based on an older version says so before approval, without blocking it. The
  pending count rides on the header button so a waiting proposal is visible
  without opening anything.
- **Taxonomy review** inside the Toolbox: new tags, near-duplicate tags, unused
  categories, uncategorised tools, with merge and alias actions.
- **Schedule dialog**: Run as **Agent** or **Tool**; tool picker with search,
  category filter and a “Find or create a tool” entry.
- A small tool-call card in chat for agent-invoked tools, reusing the existing
  tool/approval rendering if possible.

## Security

- A tool is arbitrary code, like a terminal command. Creation and every edit
  require explicit confirmation; no silent writes.
- Same workspace/project permissions as a scheduled run, no broader.
- Network access and secrets are declared and visible in the manifest.
- Every run records the tool hash, creating session and caller, so a result can
  be tied to exactly what ran.
- A failed tool is visible; optional fallback to the agent is opt-in and recorded.

## Phases

1. **Core registry** — manifest (including `category` and `tags`), storage,
   Node/shell runner, list/detail/run IPC, minimal Toolbox UI. Manual tools only.
   **Implemented:** `src/main/tools/`, the Toolbox view, and archive/restore.
2. **Offline discovery** — the seeded category vocabulary, tag normalisation and
   alias folding, weighted lexical search, category/tag filters, `tool_check`,
   duplicate refusal, versioning and usage counters. No model calls.
   **Implemented:** `src/main/tools/{search,check,catalog}.ts`, the `tools.db`
   usage/decision catalog, and the create-time reuse gate.
3. **Schedule integration** — `runKind: tool`, picker, log fields, $0 estimate.
4. **Agent bridge** — client MCP over the existing OpenCode connection: five
   orthogonal tools (`search`, `describe`, `run`, `check`, `propose`) with bounded
   responses and no code unless asked; this also unlocks agent-authored schedules.
   **Implemented (4a):** `search`, `describe`, `run`, `check` over one client-MCP
   registration per session directory.
   **Implemented (4b):** `propose`, the `tool_proposals` queue, approval via the
   create/update path, rejection, and the review dialog (list + full code,
   destination, discovery verdict, stale-version warning, guarded confirmation).
5. **Semantic discovery** — concept vectors, tool vectors, cached decisions,
   runtime routing, and the eval harness.
6. **Lifecycle** — unused/duplicate/failing reviews, tag and category merge,
   archive/restore, stale schedule markers.

Phase 2 before the bridge is deliberate: a duplicate-creating bridge is worse
than no bridge. Phase 3 can land before the bridge because the registry is already
useful to schedules.

## Acceptance

- A tool can be created, confirmed, run, versioned and inspected without an agent
  editing app files.
- Every tool has one category from the controlled list or is explicitly flagged
  uncategorised; tags are normalised and aliases fold into one concept.
- `tool_check` returns reuse/ambiguous/new with a reason and a suggested category
  and tags; the same question is cached; embedding/decision failures fall back to
  taxonomy + lexical.
- A confirmed duplicate cannot be created without an explicit override.
- A query that shares no words with a tool description (“shrink a picture”) still
  reaches the right tool through concept vectors.
- An agent can search, describe and run a tool with a short context footprint,
  and can read the suggested tags instead of inventing them.
- The bridge exposes exactly five tools, each with one job: search/describe/check
  never write, run is the only executor, propose is the only write path and
  returns `pending_confirmation` without creating anything.
- Bridge responses respect their caps: five search rows, no code unless
  `includeCode`, 8 KiB/2 KiB stream defaults, compact structured errors.
- A schedule runs a tool with no model call, logs version/hash/exit/output, and
  blocks deletion while referenced.
- Unused tools are surfaced and can be archived/restored; duplicate tools, tags
  and categories are grouped and mergeable.
- The eval reports precision@3 and decision cost per arm, including false reuses,
  and category/tag agreement.

## Open questions

- Global vs project scope defaults; whether tools can call other tools.
- Dependency policy for Node packages and native binaries.
- Secret storage (OS keychain vs app settings) and network allow-lists.
- Whether `tool_propose` may auto-create at high confidence with a delayed undo,
  or always requires confirmation.
- Who owns the seeded category list: shipped only, or user-extensible with
  review.
- Threshold values after the first labelled eval.
- Whether the toolbox is local-only forever or exportable/importable later.
