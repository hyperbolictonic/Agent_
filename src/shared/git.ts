/** One uncommitted change in a workspace, as the Changes panel lists it. */
export interface GitChange {
  path: string
  status: 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'conflicted'
}

/** One file's diff: unified patch text, or a note when git has none to show. */
export interface GitDiff {
  path: string
  /** The unified diff, empty for a file git cannot diff yet. */
  patch: string
  /** True when the patch was cut at the size limit. */
  truncated: boolean
}
