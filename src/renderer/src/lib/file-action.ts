/** What the file viewer can ask the open session to do with the file in front. */
export type FileAction = 'review' | 'explain' | 'document'

/** One thing the viewer can ask the open session to do with the file in front. */
export interface FileActionSpec {
  id: FileAction
  label: string
  /** The instruction sent to the session, naming the workspace-relative path. */
  prompt: (path: string) => string
}

/** Grammars whose files take comments, so auto-commenting them makes sense. */
const COMMENTABLE = new Set([
  'bash',
  'c',
  'cpp',
  'csharp',
  'css',
  'dockerfile',
  'go',
  'html',
  'ini',
  'java',
  'javascript',
  'jsx',
  'kotlin',
  'makefile',
  'php',
  'python',
  'ruby',
  'rust',
  'scss',
  'sql',
  'svelte',
  'swift',
  'toml',
  'tsx',
  'typescript',
  'vue',
  'xml',
  'yaml'
])

/**
 * Whether a language is code or a script whose files take comments. Markdown,
 * JSON, diffs and plain text are not, so they never offer auto-commenting.
 */
export function canAutoComment(language: string | null): boolean {
  return language !== null && COMMENTABLE.has(language)
}

/** The actions, in the order the viewer shows them. */
export const FILE_ACTIONS: FileActionSpec[] = [
  {
    id: 'review',
    label: 'Review this file',
    prompt: (path) =>
      `Review \`${path}\` in this workspace. Report correctness, security, regressions and missing tests, cite file:line, and rank the findings by impact. Do not change files unless I ask.`
  },
  {
    id: 'explain',
    label: 'Explain this file',
    prompt: (path) =>
      `Explain \`${path}\`: what it does, how it fits with the rest of the workspace, and anything surprising or risky. Keep it short.`
  },
  {
    id: 'document',
    label: 'Auto-comment this file',
    prompt: (path) =>
      `Add or improve the documentation comments in \`${path}\` without changing behaviour, then summarise what you changed.`
  }
]

/**
 * The actions that suit one file: review and explain always, auto-comment only
 * for code and scripts.
 */
export function actionsFor(language: string | null): FileActionSpec[] {
  return FILE_ACTIONS.filter((action) => action.id !== 'document' || canAutoComment(language))
}
