import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { isAbsolute, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { ipcMain } from 'electron'
import type { GitChange, GitChangesResult, GitDiff } from '../../../shared/git'
import { workspaceListSchema } from '../../../shared/contracts'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

const run = promisify(execFile)

/** The most patch text the panel receives; longer diffs arrive truncated. */
const MAX_PATCH = 400_000
/** The most of an untracked file a synthetic diff will describe. */
const MAX_UNTRACKED = 200_000

async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await run('git', ['-C', cwd, ...args], {
    timeout: 10_000,
    maxBuffer: 8 * 1024 * 1024
  })
  return stdout
}

/** Map porcelain status codes onto the words the panel shows. */
function statusOf(code: string): GitChange['status'] {
  if (code === '??') return 'untracked'
  if (code.includes('U') || code === 'AA' || code === 'DD') return 'conflicted'
  if (code.includes('R')) return 'renamed'
  if (code.includes('A')) return 'added'
  if (code.includes('D')) return 'deleted'
  return 'modified'
}

function parseChanges(output: string): GitChange[] {
  return output
    .split('\n')
    .filter((line) => line.trim().length > 3)
    .map((line) => {
      const code = line.slice(0, 2)
      const rest = line.slice(3)
      const path = rest.includes(' -> ') ? (rest.split(' -> ').pop() ?? rest) : rest
      return { path, status: statusOf(code) }
    })
    .sort((left, right) => left.path.localeCompare(right.path))
}

/** A workspace directory for the agent or chat an IPC input names. */
async function directoryFor(
  services: Services,
  input: { botID?: string; chatID?: string }
): Promise<string> {
  if (input.chatID) {
    const chat = (await services.chats.list()).find((item) => item.id === input.chatID)
    if (!chat) throw new Error('Chat not found')
    return chat.workspace
  }
  if (!input.botID) throw new Error('Provide botID or chatID')
  const bot = await requireBot(services, input.botID)
  return bot.workspace
}

/** Refuse paths that would leave the workspace. */
function insideWorkspace(root: string, path: string): string {
  const target = resolve(root, path)
  if (isAbsolute(path) || (target !== root && !target.startsWith(`${root}${sep}`))) {
    throw new Error('Path escapes the workspace')
  }
  return path
}

/**
 * An all-added patch for a file git does not track yet, so a fresh workspace's
 * new files still read as diffs.
 */
async function untrackedDiff(root: string, path: string): Promise<GitDiff> {
  const text = await readFile(resolve(root, path), 'utf8')
  const body = text.length > MAX_UNTRACKED ? text.slice(0, MAX_UNTRACKED) : text
  const lines = body.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const patch = [
    '--- /dev/null',
    `+++ b/${path}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map((line) => `+${line}`)
  ].join('\n')
  return { path, patch, truncated: text.length > MAX_UNTRACKED }
}

/** Register the read-only git surface behind the Changes panel. */
export function registerGitHandlers(services: Services): void {
  ipcMain.handle('git:changes', async (_event, input: unknown): Promise<GitChangesResult> => {
    const parsed = workspaceListSchema.parse(input)
    const root = await directoryFor(services, parsed)
    // Agent workspaces are not always repositories; say so instead of failing.
    const inside = await git(root, ['rev-parse', '--is-inside-work-tree']).catch(() => '')
    if (inside.trim() !== 'true') return { repo: false, changes: [] }
    return {
      repo: true,
      changes: parseChanges(await git(root, ['status', '--porcelain=v1', '--untracked-files=all']))
    }
  })

  ipcMain.handle('git:diff', async (_event, input: unknown): Promise<GitDiff> => {
    const parsed = workspaceListSchema.parse(input)
    if (!parsed.path) throw new Error('Provide a file path')
    const root = await directoryFor(services, parsed)
    const path = insideWorkspace(root, parsed.path)
    const inside = await git(root, ['rev-parse', '--is-inside-work-tree']).catch(() => '')
    if (inside.trim() !== 'true') return { path, patch: '', truncated: false }
    const status = await git(root, ['status', '--porcelain=v1', '--', path]).catch(() => '')
    if (status.startsWith('??')) return untrackedDiff(root, path)
    // A repository without commits has no HEAD to diff against.
    const patch = await git(root, ['diff', 'HEAD', '--no-color', '--', path]).catch(() =>
      git(root, ['diff', '--no-color', '--', path])
    )
    const truncated = patch.length > MAX_PATCH
    return { path, patch: truncated ? patch.slice(0, MAX_PATCH) : patch, truncated }
  })
}
