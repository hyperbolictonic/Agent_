/** The first letter or digit of one word, uppercased, or empty when it has none. */
function firstLetter(word: string): string {
  const match = word.match(/[\p{L}\p{N}]/u)
  return match ? match[0].toUpperCase() : ''
}

/**
 * Up to two initials for a chip too narrow for a title: the first letter of the
 * title's first and last word, so "dgsg: describe capabilities" reads "DC". A
 * single word gives one letter, and a title with no letters at all gives "?".
 */
export function sessionInitials(title: string): string {
  const letters = title
    .split(/\s+/)
    .map(firstLetter)
    .filter((letter) => letter !== '')
  if (letters.length === 0) return '?'
  if (letters.length === 1) return letters[0]
  return letters[0] + letters[letters.length - 1]
}
