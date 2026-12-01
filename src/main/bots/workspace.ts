import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Bot } from '../../shared/types'

/** Compose the starter AGENTS.md, including optional standing instructions. */
export function buildAgentsDocument(bot: Bot, instructions?: string): string {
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
- Work that belongs to another repo or session is not yours to start. Name where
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
export async function scaffoldWorkspace(bot: Bot, instructions?: string): Promise<void> {
  const home = bot.workspace
  await mkdir(join(home, '.opencode', 'agents'), { recursive: true })
  await mkdir(join(home, 'notes'), { recursive: true })
  await mkdir(join(home, 'downloads'), { recursive: true })
  await mkdir(join(home, 'outputs'), { recursive: true })

  await writeIfMissing(join(home, 'AGENTS.md'), buildAgentsDocument(bot, instructions))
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

/** Rewrite AGENTS.md when the agent's role or skills change. */
export async function writeAgentsDocument(bot: Bot, instructions: string): Promise<void> {
  await mkdir(bot.workspace, { recursive: true })
  await writeFile(join(bot.workspace, 'AGENTS.md'), buildAgentsDocument(bot, instructions), 'utf8')
}
