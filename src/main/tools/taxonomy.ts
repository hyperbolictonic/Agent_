import { SEED_CATEGORIES, isKnownCategory } from '../../shared/tool-categories'

export { SEED_CATEGORIES, isKnownCategory }

/** Words where a trailing "s" is part of the word, not a plural marker. */
const PROTECTED = new Set([
  'analysis',
  'atlas',
  'bias',
  'bus',
  'canvas',
  'chaos',
  'class',
  'gas',
  'lens',
  'news',
  'process',
  'series',
  'species',
  'status'
])

/** Synonyms folded into one concept before a tag is stored or compared. */
const ALIASES: Record<string, string> = {
  img: 'image',
  imgs: 'image',
  picture: 'image',
  pictures: 'image',
  photos: 'image',
  pics: 'image',
  vid: 'video',
  vids: 'video',
  video: 'video',
  pdfs: 'pdf'
}

/** Words that carry no tool meaning; matching on them would rank everything. */
const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'for',
  'to',
  'of',
  'and',
  'or',
  'with',
  'in',
  'on',
  'my',
  'this',
  'that',
  'is',
  'are'
])

/** Drop a plural "s" unless the word uses it as part of its own ending. */
function foldPlural(tag: string): string {
  if (tag.length <= 3 || !tag.endsWith('s')) return tag
  if (PROTECTED.has(tag)) return tag
  if (/(ss|us|is)$/.test(tag)) return tag
  return tag.slice(0, -1)
}

/** Normalise one tag so spelling variants resolve to the same concept. */
export function normaliseTag(tag: string): string {
  const cleaned = tag
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  if (!cleaned) return ''
  return foldPlural(ALIASES[cleaned] ?? cleaned)
}

/** Normalise a tag list, dropping empties and duplicates while keeping order. */
export function normaliseTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const tag of tags) {
    const normalised = normaliseTag(tag)
    if (!normalised || seen.has(normalised)) continue
    seen.add(normalised)
    result.push(normalised)
  }
  return result
}

/**
 * Split free text into comparable search terms: lowercase, split camelCase and
 * punctuation, fold plurals and aliases, then drop one-letter words and
 * stopwords. Discovery tokenises with this so a query and a manifest agree.
 */
export function searchTerms(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map(normaliseTag)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token))
}
