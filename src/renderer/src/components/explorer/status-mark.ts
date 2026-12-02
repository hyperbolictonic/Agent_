import type { GitChange } from '../../../../shared/git'

/** The short mark a changed file shows, shared by the tree and the Changed list. */
export function statusMark(status: GitChange['status']): string {
  if (status === 'untracked') return '?'
  if (status === 'conflicted') return '!'
  return status.slice(0, 1).toUpperCase()
}

/** The words that mark stands for, read out after the path. */
export function statusLabel(status: GitChange['status']): string {
  if (status === 'untracked') return 'untracked'
  if (status === 'conflicted') return 'conflicted'
  return status
}

/** The mark's colour: additions green, deletions red, the rest neutral. */
export function statusTone(status: GitChange['status']): string {
  if (status === 'added') return 'text-emerald-600 dark:text-emerald-300'
  if (status === 'deleted' || status === 'conflicted') return 'text-rose-600 dark:text-rose-300'
  if (status === 'renamed') return 'text-sky-600 dark:text-sky-300'
  return 'text-muted-foreground'
}
