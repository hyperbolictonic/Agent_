/** One uncommitted change in a workspace, as the Changes panel lists it. */
export interface GitChange {
  path: string
  status: 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'conflicted'
}

/** The change list plus whether the workspace is a git repository at all. */
export interface GitChangesResult {
  repo: boolean
  changes: GitChange[]
}

/** One file's diff: unified patch text, or a note when git has none to show. */
export interface GitDiff {
  path: string
  /** The unified diff, empty for a file git cannot diff yet. */
  patch: string
  /** True when the patch was cut at the size limit. */
  truncated: boolean
}

/** One file's change between two OpenCode snapshots, as a reply made it. */
export interface TurnFileDiff {
  file: string
  patch: string
  additions: number
  deletions: number
  status: 'added' | 'deleted' | 'modified'
  /** True when OpenCode cut the list short. */
  more?: true
}
