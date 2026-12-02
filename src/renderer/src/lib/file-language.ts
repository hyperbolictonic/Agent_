/** Extensions the bundled Shiki grammars can colour. */
const BY_EXTENSION: Record<string, string> = {
  bash: 'bash',
  c: 'c',
  cc: 'cpp',
  cjs: 'javascript',
  cs: 'csharp',
  css: 'css',
  cpp: 'cpp',
  diff: 'diff',
  go: 'go',
  h: 'c',
  hpp: 'cpp',
  htm: 'html',
  html: 'html',
  ini: 'ini',
  java: 'java',
  js: 'javascript',
  json: 'json',
  jsonc: 'json',
  jsx: 'jsx',
  kt: 'kotlin',
  kts: 'kotlin',
  less: 'css',
  markdown: 'markdown',
  md: 'markdown',
  mdx: 'markdown',
  mjs: 'javascript',
  patch: 'diff',
  php: 'php',
  properties: 'ini',
  py: 'python',
  rb: 'ruby',
  rs: 'rust',
  scss: 'scss',
  sh: 'bash',
  sql: 'sql',
  svelte: 'svelte',
  swift: 'swift',
  toml: 'toml',
  ts: 'typescript',
  tsx: 'tsx',
  vue: 'vue',
  xml: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
  zsh: 'bash'
}

/** Files whose whole name names a language, not just its extension. */
const BY_NAME: Record<string, string> = {
  dockerfile: 'dockerfile',
  makefile: 'makefile'
}

/**
 * When to use: choose the Shiki language id for syntax highlighting; Markdown
 * returns null because the viewer renders it instead.
 */
export function languageForPath(path: string): string | null {
  const name = path.split('/').pop() ?? path
  const named = BY_NAME[name.toLowerCase()]
  if (named) return named
  const extension = name.includes('.') ? name.split('.').pop()?.toLowerCase() : undefined
  return extension ? (BY_EXTENSION[extension] ?? null) : null
}
