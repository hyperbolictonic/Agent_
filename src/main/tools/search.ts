import type { ToolManifest } from '../../shared/tool-types'
import { SEED_CATEGORIES, normaliseTag, searchTerms } from './taxonomy'

/** How much each field contributes when it holds a query term. */
const WEIGHT = {
  tag: 4,
  category: 4,
  name: 3,
  label: 2,
  input: 1.5,
  description: 1
} as const

/** The strongest field a term landed in, named for the match reasons. */
type Field = keyof typeof WEIGHT

/** One manifest's searchable text, tokenised once per query. */
interface IndexedFields {
  name: Set<string>
  nameSlug: string
  tags: Set<string>
  categoryParts: Set<string>
  categoryLabel: Set<string>
  inputKeys: Set<string>
  description: Set<string>
}

/** One ranked manifest and the fields that matched. */
export interface SearchHit {
  manifest: ToolManifest
  score: number
  reasons: string[]
}

/** Filters and paging for a discovery query. */
export interface SearchOptions {
  category?: string
  tags?: string[]
  includeArchived?: boolean
  limit?: number
}

/** A query split into weighted terms and explicit taxonomy filters. */
interface ParsedQuery {
  terms: string[]
  tags: string[]
  categories: string[]
}

/** The default number of ranked hits a search returns. */
const DEFAULT_LIMIT = 20

/** Keep the first occurrence of each value. */
function unique(values: string[]): string[] {
  return [...new Set(values)]
}

/** Split a query into terms, `#tag` filters and `category:` filters. */
function parseQuery(query: string): ParsedQuery {
  const terms: string[] = []
  const tags: string[] = []
  const categories: string[] = []
  for (const word of query.split(/\s+/)) {
    if (!word) continue
    if (word.startsWith('#')) {
      const tag = normaliseTag(word.slice(1).replace(/[^A-Za-z0-9_-]/g, ''))
      if (tag) tags.push(tag)
      continue
    }
    const category = /^category:(.+)$/i.exec(word)
    if (category) {
      const id = category[1].trim().toLowerCase()
      if (id) categories.push(id)
      continue
    }
    terms.push(...searchTerms(word))
  }
  return {
    terms: unique(terms),
    tags: unique(tags),
    categories: unique(categories)
  }
}

/** Tokenise a manifest's searchable fields once. */
function indexManifest(manifest: ToolManifest): IndexedFields {
  const name = searchTerms(manifest.name)
  const label = SEED_CATEGORIES.find((category) => category.id === manifest.category)?.label ?? ''
  return {
    name: new Set(name),
    nameSlug: name.join('-'),
    tags: new Set(manifest.tags.map(normaliseTag)),
    categoryParts: new Set(searchTerms(manifest.category)),
    categoryLabel: new Set(searchTerms(label)),
    inputKeys: new Set(Object.keys(manifest.inputs.properties).flatMap(searchTerms)),
    description: new Set(searchTerms(manifest.description))
  }
}

/** The highest-weight field holding one term, or null when none does. */
function bestField(term: string, fields: IndexedFields): Field | null {
  if (fields.tags.has(term)) return 'tag'
  if (fields.categoryParts.has(term)) return 'category'
  if (fields.name.has(term)) return 'name'
  if (fields.categoryLabel.has(term)) return 'label'
  if (fields.inputKeys.has(term)) return 'input'
  if (fields.description.has(term)) return 'description'
  return null
}

/** Whether a manifest passes the archive, category and tag filters. */
function passes(
  manifest: ToolManifest,
  fields: IndexedFields,
  categories: string[],
  tags: string[],
  includeArchived: boolean
): boolean {
  if (manifest.archivedAt !== null && !includeArchived) return false
  if (categories.length > 0 && !categories.every((category) => manifest.category === category)) {
    return false
  }
  if (tags.length > 0 && !tags.some((tag) => fields.tags.has(tag))) return false
  return true
}

/** Score one manifest against the parsed query, or null when it is no hit. */
function hitFor(
  parsed: ParsedQuery,
  fields: IndexedFields
): { score: number; reasons: string[] } | null {
  const matched = parsed.terms
    .map((term) => ({ term, field: bestField(term, fields) }))
    .filter((entry): entry is { term: string; field: Field } => entry.field !== null)

  const weight = matched.reduce((total, entry) => total + WEIGHT[entry.field], 0)
  let score = parsed.terms.length > 0 ? Math.min(1, weight / (parsed.terms.length * 4)) : 0

  const normalisedQuery = parsed.terms.join('-')
  if (
    normalisedQuery &&
    (normalisedQuery === fields.nameSlug || fields.tags.has(normalisedQuery))
  ) {
    score = 1
  }
  if (parsed.terms.length > 0 && score === 0) return null

  const reasons = unique(matched.map((entry) => `${entry.field}:${entry.term}`)).slice(0, 5)
  return { score, reasons }
}

/**
 * Rank manifests against a query using only their metadata: exact tags and
 * category ids first, then the name, the category label, input keys and the
 * description. The files stay authoritative; usage is attached by the caller.
 */
export function searchTools(
  query: string,
  manifests: ToolManifest[],
  options: SearchOptions = {}
): SearchHit[] {
  const parsed = parseQuery(query)
  const categories = unique(
    [...parsed.categories, options.category?.trim().toLowerCase()].filter(
      (category): category is string => Boolean(category)
    )
  )
  const tags = unique([
    ...parsed.tags,
    ...(options.tags ?? []).map(normaliseTag).filter(Boolean)
  ])
  const includeArchived = options.includeArchived ?? false
  const limit = options.limit ?? DEFAULT_LIMIT

  if (parsed.terms.length === 0 && categories.length === 0 && tags.length === 0) return []

  const hits: SearchHit[] = []
  for (const manifest of manifests) {
    const fields = indexManifest(manifest)
    if (!passes(manifest, fields, categories, tags, includeArchived)) continue
    const hit = hitFor(parsed, fields)
    if (!hit) continue
    hits.push({ manifest, score: hit.score, reasons: hit.reasons })
  }

  return hits
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.manifest.updatedAt - a.manifest.updatedAt ||
        a.manifest.id.localeCompare(b.manifest.id)
    )
    .slice(0, limit)
}
