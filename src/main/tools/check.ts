import type { ToolCheck, ToolManifest, ToolMatch, ToolVerdict } from '../../shared/tool-types'
import { toSummary } from './manifest'
import { searchTools, type SearchHit } from './search'
import { SEED_CATEGORIES, normaliseTag, searchTerms } from './taxonomy'

/** At or above this score the closest tool should be reused. */
const REUSE_SCORE = 0.7

/** At or above this score the decision needs a deliberate choice. */
const AMBIGUOUS_SCORE = 0.35

/** How many candidates a check shows the caller. */
const CANDIDATE_LIMIT = 8

/** Normalised category vocabulary, tokenised once for suggestion scoring. */
const CATEGORY_TOKENS = SEED_CATEGORIES.map((category) => ({
  category,
  tokens: new Set([...searchTerms(category.id), ...searchTerms(category.label)])
}))

/** The verdict a top score implies. */
function verdictFor(score: number): ToolVerdict {
  if (score >= REUSE_SCORE) return 'reuse'
  if (score >= AMBIGUOUS_SCORE) return 'ambiguous'
  return 'new'
}

/** Keep each tool once, at its best score, ranked best first. */
function mergeHits(hits: SearchHit[]): ToolMatch[] {
  const best = new Map<string, ToolMatch>()
  for (const hit of hits) {
    const existing = best.get(hit.manifest.id)
    if (existing && existing.score >= hit.score) continue
    best.set(hit.manifest.id, {
      summary: toSummary(hit.manifest),
      score: hit.score,
      reasons: hit.reasons
    })
  }
  return [...best.values()].sort(
    (a, b) =>
      b.score - a.score ||
      b.summary.updatedAt - a.summary.updatedAt ||
      a.summary.id.localeCompare(b.summary.id)
  )
}

/** The seeded category that shares the most task terms, if any. */
function suggestCategory(terms: string[]): { id: string; label: string } | null {
  let best: { id: string; label: string } | null = null
  let bestScore = 0
  for (const entry of CATEGORY_TOKENS) {
    const score = terms.filter((term) => entry.tokens.has(term)).length
    if (score > bestScore) {
      best = entry.category
      bestScore = score
    }
  }
  return best
}

/** Task terms that already belong to the toolbox vocabulary, most used first. */
function suggestTags(terms: string[], manifests: ToolManifest[]): string[] {
  const counts = new Map<string, number>()
  for (const manifest of manifests) {
    if (manifest.archivedAt !== null) continue
    for (const tag of new Set(manifest.tags.map(normaliseTag))) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return terms
    .filter((term) => counts.has(term))
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b))
    .slice(0, 5)
}

/**
 * Decide whether a proposed tool already exists: rank the offline lexical hits,
 * turn the top score into reuse/ambiguous/new, and suggest a category and tags
 * from the same vocabulary the manifests use. The name is scored on its own so a
 * long description cannot dilute a duplicate name below the reuse threshold.
 * Suggestions ignore archived tools.
 */
export function checkTool(
  name: string,
  description: string | undefined,
  manifests: ToolManifest[],
  options: { category?: string } = {}
): ToolCheck {
  const text = `${name} ${description ?? ''}`.trim()
  const matches = mergeHits([
    ...searchTools(name, manifests, { category: options.category, limit: CANDIDATE_LIMIT }),
    ...searchTools(text, manifests, { category: options.category, limit: CANDIDATE_LIMIT })
  ])
  const score = matches[0]?.score ?? 0
  const terms = [...new Set(searchTerms(text))]

  return {
    verdict: verdictFor(score),
    score,
    matches,
    suggestedCategory: suggestCategory(terms),
    suggestedTags: suggestTags(terms, manifests)
  }
}
