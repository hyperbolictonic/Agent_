import type { GitChange } from '../../shared/git'

/** Map porcelain status codes onto the words the panel shows. */
function statusOf(code: string): GitChange['status'] {
  if (code === '??') return 'untracked'
  if (code.includes('U') || code === 'AA' || code === 'DD') return 'conflicted'
  if (code.includes('R')) return 'renamed'
  if (code.includes('A')) return 'added'
  if (code.includes('D')) return 'deleted'
  return 'modified'
}

/** Decode the C-style quoting git uses for paths with spaces or unicode. */
function unquotePath(path: string): string {
  if (!path.startsWith('"') || !path.endsWith('"')) return path
  const inner = path.slice(1, -1)
  const bytes: number[] = []
  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index]
    if (char !== '\\') {
      bytes.push(...Buffer.from(char, 'utf8'))
      continue
    }
    const next = inner[index + 1]
    if (next === undefined) break
    if (next === '\\' || next === '"') {
      bytes.push(next.charCodeAt(0))
      index += 1
      continue
    }
    if (next === 't' || next === 'n' || next === 'r') {
      bytes.push(next === 't' ? 9 : next === 'n' ? 10 : 13)
      index += 1
      continue
    }
    const octal = inner.slice(index + 1, index + 4)
    if (/^[0-7]{3}$/.test(octal)) {
      bytes.push(parseInt(octal, 8))
      index += 3
      continue
    }
    bytes.push(next.charCodeAt(0))
    index += 1
  }
  return Buffer.from(bytes).toString('utf8')
}

/** Turn `git status --porcelain=v1` output into the change list the tree shows. */
export function parseChanges(output: string): GitChange[] {
  return output
    .split('\n')
    .filter((line) => line.trim().length > 3)
    .map((line) => {
      const code = line.slice(0, 2)
      const rest = line.slice(3)
      const path = rest.includes(' -> ') ? (rest.split(' -> ').pop() ?? rest) : rest
      return { path: unquotePath(path), status: statusOf(code) }
    })
    .sort((left, right) => left.path.localeCompare(right.path))
}
