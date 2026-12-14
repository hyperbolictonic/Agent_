import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Project } from '../../shared/project-types'
import type { ChatParticipant } from '../../shared/chat-types'
import type { Team } from '../../shared/team-types'
import {
  buildChatDocument,
  buildParticipantAgent,
  type ResolvedParticipant
} from '../chats/registry'
import type { ImagesFolderResolver } from '../workspaces/images'

const BEGIN = '<!-- agent-platform:begin -->'
const END = '<!-- agent-platform:end -->'
const MANAGED = '<!-- agent-platform:managed -->'

/** One roster line: the handle, the name, and how to reach them. */
function rosterLines(participants: ChatParticipant[]): string {
  return participants
    .map(
      (member) =>
        `- \`@${member.handle}\` - ${member.name} (${member.kind === 'agent' ? 'app agent' : 'OpenCode agent'}): ${member.description}`
    )
    .join('\n')
}

/** The per-session instruction that scopes a project session to one team. */
export function teamInstruction(team: Team, participants: ChatParticipant[]): string {
  const brief = team.brief.trim() ? `\n\n${team.brief.trim()}` : ''
  return `# Active team: ${team.name}${brief}\n\nDelegate only to these participants:\n\n${rosterLines(participants)}\n\nOther teams in this project belong to other sessions. Do not delegate to their handles.`
}

/** The per-session instruction for a project session with an edited roster. */
export function rosterInstruction(participants: ChatParticipant[]): string {
  return `# Active participants\n\nDelegate only to these participants:\n\n${rosterLines(participants)}\n\nOther agents in this project belong to other sessions. Do not delegate to them.`
}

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

/** One team's section inside the project's managed AGENTS.md block. */
function teamSection(team: Team, project: Project): string {
  const participants = new Map(
    project.participants.map((member) => [`${member.kind}:${member.id}`, member])
  )
  const roster = team.members
    .map((member) => {
      const participant = participants.get(`${member.kind}:${member.id}`)
      return `- \`@${participant?.handle ?? member.name}\` - ${member.name}`
    })
    .join('\n')
  const brief = team.brief.trim() ? `\n\n${team.brief.trim()}` : ''
  return `### ${team.name}${brief}\n\n${roster || '- No members yet.'}`
}

/** The project's managed block, including every team and its brief. */
function projectDocument(project: Project, teams: Team[], imagesFolder?: string): string {
  const base = `${buildChatDocument(project.name, project.participants, project.brief, imagesFolder)}
This project owns \`${project.folder}\`. Work in another repo belongs to that repo's session.
`
  if (teams.length === 0) return base
  const sections = teams.map((team) => teamSection(team, project)).join('\n\n')
  return `${base}\n## Teams\n\n${sections}\n\nEach session names the team it belongs to. Delegate only to that team's handles.`
}

/** Write the project's AGENTS.md block and managed subagent files in place. */
export async function writeProjectConfig(
  project: Project,
  teams: Team[],
  resolved: ResolvedParticipant[],
  images?: ImagesFolderResolver
): Promise<void> {
  const agentsDir = join(project.folder, '.opencode', 'agents')
  await mkdir(agentsDir, { recursive: true })
  // The project's own folder is the override candidate: an `images` folder
  // inside it wins over the saved setting.
  const imagesFolder = images ? await images(project.folder) : undefined

  const document = applyManagedBlock(
    existsSync(join(project.folder, 'AGENTS.md'))
      ? await readFile(join(project.folder, 'AGENTS.md'), 'utf8')
      : '',
    `${BEGIN}\n${projectDocument(project, teams, imagesFolder)}${END}`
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

  await writeManagedAgents(project.folder, resolved)
}

/**
 * Write the managed agent files for a roster without deleting anything: a project
 * session can add participants, but the pool's files are shared by its peers.
 */
export async function writeManagedAgents(
  folder: string,
  resolved: ResolvedParticipant[]
): Promise<void> {
  const agentsDir = join(folder, '.opencode', 'agents')
  await mkdir(agentsDir, { recursive: true })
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
