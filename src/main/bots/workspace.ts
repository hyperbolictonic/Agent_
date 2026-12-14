import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Bot } from '../../shared/types'
import { imagesRule } from '../workspaces/images'

/** Compose the starter AGENTS.md, including standing instructions and the images folder. */
export function buildAgentsDocument(
  bot: Bot,
  instructions?: string,
  imagesFolder?: string
): string {
  const standing = instructions?.trim()
  const section = standing ? `\n## Standing instructions\n\n${standing}\n` : ''
  return `# ${bot.name}

You are ${bot.name}, the user's desktop assistant. You work inside this
workspace, which is your own folder.
${section}
## Working rules

- Ask before changing files or running commands.
- Keep answers concise and specific.
- When you produce a file, say where it is.
${imagesRule(imagesFolder)}- Work that belongs to another repo or session is not yours to start. Name where
  it belongs and which session should take it, then wait for the user.
- When you are unsure, say so instead of guessing.
`
}

const ASSISTANT = (bot: Bot): string => `---
description: ${bot.name}, a general-purpose desktop assistant.
mode: primary
permissions:
  - action: read
    resource: "*"
    effect: allow
  - action: glob
    resource: "*"
    effect: allow
  - action: grep
    resource: "*"
    effect: allow
  - action: webfetch
    resource: "*"
    effect: allow
  - action: websearch
    resource: "*"
    effect: allow
  - action: edit
    resource: "*"
    effect: ask
  - action: shell
    resource: "*"
    effect: ask
  - action: external_directory
    resource: "*"
    effect: ask
---

You are ${bot.name}. Work inside your workspace. Ask before changing files or
running commands. Report what you did and where the result is.
`

async function writeIfMissing(file: string, content: string): Promise<void> {
  if (existsSync(file)) return
  await writeFile(file, content, 'utf8')
}

/** Create the files a new bot needs without overwriting user edits. */
export async function scaffoldWorkspace(
  bot: Bot,
  instructions?: string,
  imagesFolder?: string
): Promise<void> {
  const home = bot.workspace
  await mkdir(join(home, '.opencode', 'agents'), { recursive: true })
  await mkdir(join(home, 'notes'), { recursive: true })
  await mkdir(join(home, 'downloads'), { recursive: true })
  await mkdir(join(home, 'outputs'), { recursive: true })

  await writeIfMissing(
    join(home, 'AGENTS.md'),
    buildAgentsDocument(bot, instructions, imagesFolder)
  )
  await writeIfMissing(
    join(home, '.opencode', 'opencode.json'),
    `${JSON.stringify(
      {
        $schema: 'https://opencode.ai/config.json',
        default_agent: 'assistant'
      },
      null,
      2
    )}\n`
  )
  await writeIfMissing(join(home, '.opencode', 'agents', 'assistant.md'), ASSISTANT(bot))
}

/** Markers around the images rule, so an existing AGENTS.md can be updated in place. */
const IMAGES_BEGIN = '<!-- agent-platform:images:begin -->'
const IMAGES_END = '<!-- agent-platform:images:end -->'

/**
 * Put the images rule into an AGENTS.md that already exists.
 *
 * A bot's AGENTS.md is the user's file: `scaffoldWorkspace` only writes one when
 * it is missing, so an existing workspace would never learn where its images
 * belong. The rule lives in a marked block instead, replaced when the folder
 * changes and appended otherwise, leaving the rest of the file untouched.
 */
export async function upsertImagesRule(file: string, folder?: string): Promise<void> {
  const rule = imagesRule(folder).trim()
  if (!rule) return
  const block = `${IMAGES_BEGIN}\n${rule}\n${IMAGES_END}`
  if (!existsSync(file)) return
  const existing = await readFile(file, 'utf8')
  const start = existing.indexOf(IMAGES_BEGIN)
  const end = existing.indexOf(IMAGES_END)
  if (start !== -1 && end > start) {
    const next = `${existing.slice(0, start)}${block}${existing.slice(end + IMAGES_END.length)}`
    if (next !== existing) await writeFile(file, next, 'utf8')
    return
  }
  const separator = existing.trimEnd() ? '\n\n' : ''
  await writeFile(file, `${existing.trimEnd()}${separator}${block}\n`, 'utf8')
}

/** Rewrite AGENTS.md when the agent's role or skills change. */
export async function writeAgentsDocument(
  bot: Bot,
  instructions: string,
  imagesFolder?: string
): Promise<void> {
  await mkdir(bot.workspace, { recursive: true })
  await writeFile(
    join(bot.workspace, 'AGENTS.md'),
    buildAgentsDocument(bot, instructions, imagesFolder),
    'utf8'
  )
}
