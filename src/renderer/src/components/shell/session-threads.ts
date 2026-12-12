import type { SessionSummary } from '../../../../shared/types'

/** One rendered session and the child sessions shown beneath it. */
export interface SessionThreadNode {
  session: SessionSummary
  /** True nesting depth: 0 for a root row, past the visual indent cap deeper down. */
  depth: number
  /** Shown only because a filtered descendant matched, not because it matched itself. */
  context: boolean
  /** Direct children that survive the current filter, in list order. */
  children: SessionThreadNode[]
}

/** The flat session list plus the expansion choices the tree should honour. */
export interface SessionThreadInput {
  /** Every known session, for parent lookups. */
  sessions: SessionSummary[]
  /** Filtered and sorted sessions; only these can match a filter. */
  ordered: SessionSummary[]
  filtering: boolean
  /** The user's ephemeral choices per session id; absent means default collapsed. */
  expanded: Record<string, boolean>
}

/** The visible root rows and the parents that render open. */
export interface SessionThreadResult {
  roots: SessionThreadNode[]
  /** Parents whose children render open, forced paths included while filtering. */
  expanded: Set<string>
}

type ParentLookup = (id: string) => string | null

/** Dedupe sessions by id, preferring the first record seen. */
function sessionIndex(input: SessionThreadInput): Map<string, SessionSummary> {
  const byID = new Map<string, SessionSummary>()
  for (const session of [...input.sessions, ...input.ordered]) {
    if (!byID.has(session.id)) byID.set(session.id, session)
  }
  return byID
}

/** True when following raw parent links from a session leads back to the target. */
function leadsBack(byID: Map<string, SessionSummary>, from: string, target: string): boolean {
  const seen = new Set<string>()
  let current: string | undefined = from
  while (current && !seen.has(current)) {
    if (current === target) return true
    seen.add(current)
    current = byID.get(current)?.parentID
  }
  return false
}

/** Resolve a parent link once, dropping unknown parents, self-links and cycles. */
function resolveParents(byID: Map<string, SessionSummary>): ParentLookup {
  const cache = new Map<string, string | null>()
  return (id) => {
    const cached = cache.get(id)
    if (cached !== undefined) return cached
    const parentID = byID.get(id)?.parentID
    const resolved =
      parentID && parentID !== id && byID.has(parentID) && !leadsBack(byID, parentID, id)
        ? parentID
        : null
    cache.set(id, resolved)
    return resolved
  }
}

/** Every listed session plus the ancestors that must show as context. */
function renderedIDs(ordered: SessionSummary[], parentOf: ParentLookup): string[] {
  const render = new Set<string>()
  const add = (id: string): void => {
    if (render.has(id)) return
    render.add(id)
    const parentID = parentOf(id)
    if (parentID) add(parentID)
  }
  for (const session of ordered) add(session.id)
  return [...render]
}

/** Sort position per session: its own place, or the earliest matching descendant's. */
function threadRanks(ordered: SessionSummary[], parentOf: ParentLookup): Map<string, number> {
  const rank = new Map<string, number>()
  ordered.forEach((session, index) => {
    if (!rank.has(session.id)) rank.set(session.id, index)
    let parentID = parentOf(session.id)
    while (parentID && !rank.has(parentID)) {
      rank.set(parentID, index)
      parentID = parentOf(parentID)
    }
  })
  return rank
}

/** Link each rendered id to its parent, or to the root list, in rank order. */
function threadChildren(
  render: string[],
  parentOf: ParentLookup,
  rank: Map<string, number>
): { roots: string[]; childIDs: Map<string, string[]> } {
  const childIDs = new Map(render.map((id) => [id, [] as string[]]))
  const roots: string[] = []
  const ordered = [...render].sort((left, right) => (rank.get(left) ?? 0) - (rank.get(right) ?? 0))
  for (const id of ordered) {
    const parentID = parentOf(id)
    if (parentID && childIDs.has(parentID)) childIDs.get(parentID)?.push(id)
    else roots.push(id)
  }
  return { roots, childIDs }
}

/** Which parents render open: explicit choices, plus every path to a match while filtering. */
function expandedThreads(
  render: string[],
  childIDs: Map<string, string[]>,
  choices: Record<string, boolean>,
  filtering: boolean
): Set<string> {
  const expanded = new Set<string>()
  for (const id of render) {
    if ((childIDs.get(id) ?? []).length === 0) continue
    const choice = choices[id]
    if (choice === true || (filtering && choice !== false)) expanded.add(id)
  }
  return expanded
}

/** Build static nodes for one id and its descendants. */
function toNode(
  id: string,
  depth: number,
  byID: Map<string, SessionSummary>,
  matched: Set<string>,
  childIDs: Map<string, string[]>
): SessionThreadNode | null {
  const session = byID.get(id)
  if (!session) return null
  const children = (childIDs.get(id) ?? [])
    .map((childID) => toNode(childID, depth + 1, byID, matched, childIDs))
    .filter((child): child is SessionThreadNode => child !== null)
  return { session, depth, context: !matched.has(id), children }
}

/**
 * Turn the filtered, sorted session list into a tree of delegated conversations.
 * A filtered match keeps its ancestors as context rows; orphaned or duplicated
 * sessions are shown once, as roots.
 */
export function buildSessionThreads(input: SessionThreadInput): SessionThreadResult {
  const byID = sessionIndex(input)
  const parentOf = resolveParents(byID)
  const matched = new Set(input.ordered.map((session) => session.id))
  const render = renderedIDs(input.ordered, parentOf)
  const rank = threadRanks(input.ordered, parentOf)
  const { roots, childIDs } = threadChildren(render, parentOf, rank)
  const expanded = expandedThreads(render, childIDs, input.expanded, input.filtering)

  return {
    roots: roots
      .map((id) => toNode(id, 0, byID, matched, childIDs))
      .filter((node): node is SessionThreadNode => node !== null),
    expanded
  }
}
