import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** Add a line to a file once, preserving existing content and newline style. */
async function ensureLine(file: string, line: string): Promise<void> {
  let content: string
  try {
    content = await readFile(file, 'utf8')
  } catch {
    content = ''
  }
  if (content.split(/\r?\n/).some((entry) => entry.trim() === line)) return
  const separator = content && !content.endsWith('\n') ? '\n' : ''
  await writeFile(file, `${content}${separator}${line}\n`, 'utf8')
}

/** Find the nearest Git worktree that already contains this directory. */
function findGitRoot(start: string): string | undefined {
  let current = resolve(start)
  while (true) {
    if (existsSync(join(current, '.git'))) return current
    const parent = dirname(current)
    if (parent === current) return undefined
    current = parent
  }
}

/** Hide a nested workspace from an enclosing repository, when there is one. */
async function hideFromParentRepo(workspace: string): Promise<void> {
  const root = findGitRoot(dirname(workspace))
  if (!root) return
  const path = relative(root, workspace).split(sep).join('/')
  if (!path || path.startsWith('..')) return
  await ensureLine(join(root, '.gitignore'), `/${path}/`)
}

/**
 * Make a new workspace a Git worktree so OpenCode can snapshot and undo files.
 * No commits are created; OpenCode keeps snapshots in its own object database.
 */
export async function initializeWorkspaceRepo(workspace: string): Promise<void> {
  await ensureLine(join(workspace, '.gitignore'), '.opencode/')
  try {
    await hideFromParentRepo(workspace)
  } catch {
    // A read-only parent must not stop the workspace from being created.
  }
  try {
    await run('git', ['init', '--quiet'], { cwd: workspace })
  } catch {
    // Without Git, OpenCode still runs; only file rollback is unavailable.
  }
}

/**
 * Bring a workspace created before the git requirement up to date. Existing
 * repos keep their history; they only regain the app's ignore entry.
 */
export async function ensureWorkspaceRepo(workspace: string): Promise<void> {
  if (!existsSync(join(workspace, '.git'))) {
    await initializeWorkspaceRepo(workspace)
    return
  }
  await ensureLine(join(workspace, '.gitignore'), '.opencode/')
}
