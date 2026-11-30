import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Project } from '../../shared/project-types'
import {
  buildChatDocument,
  buildParticipantAgent,
  type ResolvedParticipant
} from '../chats/registry'

const BEGIN = '<!-- agent-platform:begin -->'
const END = '<!-- agent-platform:end -->'
const MANAGED = '<!-- agent-platform:managed -->'

/** Remove the managed AGENTS.md block and managed agent files from a project. */
export async function removeProjectConfig(project: Project): Promise<void> {
  const agentsDir = join(project.folder, '.opencode', 'agents')
  if (existsSync(agentsDir)) {
    for (const name of await readdir(agentsDir)) {
      if (!name.endsWith('.md')) continue
      const file = join(agentsDir, name)
      if ((await readFile(file, 'utf8')).includes(MANAGED)) await rm(file, { force: true })
    }
  }

  const document = join(project.folder, 'AGENTS.md')
  if (!existsSync(document)) return
  const content = await readFile(document, 'utf8')
  const start = content.indexOf(BEGIN)
  const end = content.indexOf(END)
  if (start === -1 || end <= start) return
  const next = `${content.slice(0, start)}${content.slice(end + END.length)}`.trimEnd()
  await writeFile(document, next ? `${next}\n` : '', 'utf8')
}

/** Replace the managed block, preserving anything the project already had. */
export function applyManagedBlock(existing: string, block: string): string {
  const start = existing.indexOf(BEGIN)
  const end = existing.indexOf(END)
  if (start !== -1 && end > start) {
    return `${existing.slice(0, start)}${block}${existing.slice(end + END.length)}`
  }
  const separator = existing.trim() ? '\n\n' : ''
  return `${existing.trimEnd()}${separator}${block}\n`
}

/** Write the project's AGENTS.md block and managed subagent files in place. */
export async function writeProjectConfig(
  project: Project,
  resolved: ResolvedParticipant[]
): Promise<void> {
  const agentsDir = join(project.folder, '.opencode', 'agents')
  await mkdir(agentsDir, { recursive: true })

  const document = applyManagedBlock(
    existsSync(join(project.folder, 'AGENTS.md'))
      ? await readFile(join(project.folder, 'AGENTS.md'), 'utf8')
      : '',
    `${BEGIN}\n${buildChatDocument(project.name, project.participants, project.brief)}${END}`
  )
  await writeFile(join(project.folder, 'AGENTS.md'), document, 'utf8')

  const config = join(project.folder, '.opencode', 'opencode.json')
  if (!existsSync(config)) {
    await writeFile(
      config,
      `${JSON.stringify({ $schema: 'https://opencode.ai/config.json' }, null, 2)}\n`,
      'utf8'
    )
  }

  const kept = new Set(
    resolved
      .filter((item) => item.participant.kind === 'agent')
      .map((item) => item.participant.handle)
  )
  for (const name of await readdir(agentsDir)) {
    if (!name.endsWith('.md')) continue
    const handle = name.slice(0, -3)
    if (kept.has(handle)) continue
    const file = join(agentsDir, name)
    if ((await readFile(file, 'utf8')).includes(MANAGED)) await rm(file, { force: true })
  }

  for (const item of resolved) {
    if (item.participant.kind !== 'agent') continue
    const file = join(agentsDir, `${item.participant.handle}.md`)
    if (existsSync(file) && !(await readFile(file, 'utf8')).includes(MANAGED)) {
      throw new Error(`Agent handle "${item.participant.handle}" already exists in this project`)
    }
    const body = buildParticipantAgent(item.participant, item.instructions, {
      model: item.model,
      permissions: item.permissions,
      steps: item.steps
    })
    await writeFile(file, `${body}\n${MANAGED}\n`, 'utf8')
  }
}
