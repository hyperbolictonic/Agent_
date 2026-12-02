/** One parsed table: the header row and the rows under it. */
export interface ParsedTable {
  header: string[]
  rows: string[][]
  /** True when rows or columns were cut for the viewer. */
  truncated: boolean
}

/** How much of a table the viewer will parse before trimming. */
const MAX_ROWS = 5000
const MAX_COLUMNS = 200

/**
 * Split delimited text into cells, honouring quoted fields with embedded
 * delimiters, quotes and newlines. Rows are padded to the widest row.
 */
export function parseDelimited(text: string, delimiter: string): ParsedTable {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, ''))
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ''))
    rows.push(row)
  }

  const nonEmpty = rows.filter((entry) => entry.some((value) => value.length > 0))
  const width = Math.min(
    MAX_COLUMNS,
    nonEmpty.reduce((widest, entry) => Math.max(widest, entry.length), 0)
  )
  const trimmed = nonEmpty.slice(0, MAX_ROWS).map((entry) => {
    const cells = entry.slice(0, width)
    while (cells.length < width) cells.push('')
    return cells
  })

  return {
    header: trimmed[0] ?? [],
    rows: trimmed.slice(1),
    truncated: nonEmpty.length > MAX_ROWS || nonEmpty.some((entry) => entry.length > MAX_COLUMNS)
  }
}
