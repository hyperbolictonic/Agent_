import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PermissionRule } from '../../shared/agent-config'
import type { Chat, ChatParticipant, ChatTeamRef } from '../../shared/chat-types'
import type { ModelRef } from '../../shared/types'
import { initializeWorkspaceRepo } from '../workspaces/git'
import { imagesRule, type ImagesFolderResolver } from '../workspaces/images'
import { workspaceFolder } from '../workspaces/locations'
import type { ChatStore } from './store'

/** One participant plus the body its subagent file should carry. */
export interface ResolvedParticipant {
  participant: ChatParticipant
  instructions: string
  model?: ModelRef
  permissions?: PermissionRule[]
  steps?: number
}

/** Turn a display name into the handle and file stem used for delegation. */
export function chatHandle(name: string, taken: Set<string> = new Set()): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'agent'
  let handle = base
  let suffix = 2
  while (taken.has(handle)) {
    handle = `${base}-${suffix}`
    suffix += 1
  }
  taken.add(handle)
  return handle
}

/** The AGENTS.md brief that tells the coordinator who it can delegate to. */
export function buildChatDocument(
  name: string,
  participants: ChatParticipant[],
  brief?: string,
  imagesFolder?: string
): string {
  const roster = participants
    .map(
      (item) =>
        `- \`@${item.handle}\` - ${item.name} (${item.kind === 'agent' ? 'app agent' : 'OpenCode agent'}, ${item.spendMode ?? 'free'} models): ${item.description}`
    )
    .join('\n')
  const purpose = brief?.trim() ? `## Brief\n\n${brief.trim()}\n\n` : ''

  return `# ${name}

${purpose}You coordinate this chat. These participants can be handed work:

${roster}

## How this chat works

- When the human mentions a participant (\`@handle\` or their name), delegate that
  work to them rather than doing it yourself.
- Bring their result back into the thread, in your own words, including any
  files or paths they produced.
- If nobody is named, answer yourself or ask who should take it.
${imagesRule(imagesFolder)}
## Where work runs

A turn costs the whole conversation, not just what it produces, so mechanical work
belongs with a participant rather than in this session:

- Multi-file edits, test-and-fix loops, bulk reads and gate runs go to a
  participant. This session keeps the conversation, the decisions, and reviews the
  diff.
- Prefer a participant on free models for bounded work: it costs nothing and cannot
  hold a long conversation, so keep that work small and self-contained.
- Do not suggest starting a new chat to save cost. The conversation stays here;
  only the mechanical execution moves out.
- If you are a subagent yourself, do the work: this rule is for the session that
  talks to the human.

## Other sessions

Work that belongs to another repo or session is not yours to start. When you
notice it, say so in one line: what belongs where, and which session should take
it. Then wait for the user to hand it over.
`
}

/**
 * The managed agent file that makes an app agent callable from the chat.
 *
 * `mode: all` rather than `subagent`: a team member must be able to answer as a
 * session's own agent for an in-session specialist turn, and must still be
 * callable by delegation. `subagent` allows only the second.
 */
export function buildParticipantAgent(
  participant: ChatParticipant,
  instructions: string,
  options: { model?: ModelRef; permissions?: PermissionRule[]; steps?: number } = {}
): string {
  const body =
    instructions.trim() ||
    `You are ${participant.name}. Do the work delegated to you and report back.`
  const modelLine = options.model
    ? options.model.variant
      ? `model:\n  providerID: ${options.model.providerID}\n  model: ${options.model.id}\n  variant: ${options.model.variant}\n`
      : `model: ${options.model.providerID}/${options.model.id}\n`
    : ''
  const stepsLine = options.steps ? `steps: ${options.steps}\n` : ''
  const permissionBlock = options.permissions?.length
    ? `permissions:\n${options.permissions
        .map(
          (rule) =>
            `  - action: ${rule.action}\n    resource: "${rule.resource}"\n    effect: ${rule.effect}`
        )
        .join('\n')}\n`
    : ''
  return `---
description: ${participant.description.replace(/\r?\n/g, ' ')}
mode: all
${modelLine}${stepsLine}${permissionBlock}---

${body}
`
}

/** The images folder a chat document should name, when a resolver is wired. */
async function docImages(
  images: ImagesFolderResolver | undefined,
  projectFolder?: string
): Promise<string | undefined> {
  return images ? await images(projectFolder) : undefined
}

/** Store chats and materialise their workspace into callable agents. */
export class ChatRegistry {
  constructor(
    private readonly store: ChatStore,
    private readonly images?: ImagesFolderResolver
  ) {}

  async list(): Promise<Chat[]> {
    return this.store.read()
  }

  async create(
    name: string,
    botID: string,
    resolved: ResolvedParticipant[],
    brief?: string,
    teams?: ChatTeamRef[],
    workspaceParent?: string,
    project?: { id: string; workspace: string; teamID?: string; teamName?: string }
  ): Promise<Chat> {
    const id = randomUUID()
    const participants = resolved.map((item) => item.participant)
    const workspace = project
      ? project.workspace
      : join(workspaceParent?.trim() || join(this.store.root, 'chats'), workspaceFolder(name, id))

    if (!project) {
      const agentsDir = join(workspace, '.opencode', 'agents')
      await mkdir(agentsDir, { recursive: true })
      await writeFile(
        join(workspace, 'AGENTS.md'),
        buildChatDocument(name, participants, brief, await docImages(this.images)),
        'utf8'
      )
      await writeFile(
        join(workspace, '.opencode', 'opencode.json'),
        `${JSON.stringify({ $schema: 'https://opencode.ai/config.json' }, null, 2)}\n`,
        'utf8'
      )
      for (const item of resolved) {
        if (item.participant.kind !== 'agent') continue
        await writeFile(
          join(agentsDir, `${item.participant.handle}.md`),
          buildParticipantAgent(item.participant, item.instructions, {
            model: item.model,
            permissions: item.permissions,
            steps: item.steps
          }),
          'utf8'
        )
      }
      await initializeWorkspaceRepo(workspace)
    }

    const chat: Chat = {
      id,
      name,
      workspace,
      sessionID: '',
      botID,
      brief: brief?.trim() || undefined,
      teams: teams?.length ? teams : undefined,
      projectID: project?.id,
      projectTeamID: project?.teamID,
      projectTeamName: project?.teamName,
      participants,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    const chats = await this.store.read()
    await this.store.write([...chats, chat])
    return chat
  }

  /**
   * Point a session at a project. Existing chats keep their name and owner;
   * a plain session gets a chat record so the project roster can drive it.
   */
  async linkToProject(input: {
    sessionID: string
    name: string
    botID: string
    workspace: string
    projectID: string
    teamID?: string
    teamName?: string
    participants: ChatParticipant[]
    /** True when the roster is not the team's own, so project sync leaves it alone. */
    customRoster?: boolean
  }): Promise<Chat> {
    const chats = await this.store.read()
    const index = chats.findIndex((chat) => chat.sessionID === input.sessionID)
    const now = Date.now()
    if (index !== -1) {
      const chat: Chat = {
        ...chats[index],
        workspace: input.workspace,
        projectID: input.projectID,
        projectTeamID: input.teamID,
        projectTeamName: input.teamName,
        participants: input.participants,
        customRoster: input.customRoster ?? chats[index].customRoster,
        updatedAt: now
      }
      const next = [...chats]
      next[index] = chat
      await this.store.write(next)
      return chat
    }

    const chat: Chat = {
      id: randomUUID(),
      name: input.name,
      workspace: input.workspace,
      sessionID: input.sessionID,
      botID: input.botID,
      projectID: input.projectID,
      projectTeamID: input.teamID,
      projectTeamName: input.teamName,
      participants: input.participants,
      ...(input.customRoster ? { customRoster: true } : {}),
      createdAt: now,
      updatedAt: now
    }
    await this.store.write([...chats, chat])
    return chat
  }

  /** Keep every linked chat's header in step with its project team. */
  async syncProjectRosters(
    projectID: string,
    byTeam: Map<string, ChatParticipant[]>,
    fallback: ChatParticipant[]
  ): Promise<void> {
    const chats = await this.store.read()
    const now = Date.now()
    await this.store.write(
      chats.map((chat) => {
        if (chat.projectID !== projectID || chat.customRoster) return chat
        const teamRoster = chat.projectTeamID ? byTeam.get(chat.projectTeamID) : undefined
        return { ...chat, participants: teamRoster ?? fallback, updatedAt: now }
      })
    )
  }

  async attachSession(id: string, sessionID: string): Promise<Chat> {
    const chats = await this.store.read()
    const index = chats.findIndex((chat) => chat.id === id)
    if (index === -1) throw new Error('Chat not found')

    const chat: Chat = { ...chats[index], sessionID, updatedAt: Date.now() }
    const next = [...chats]
    next[index] = chat
    await this.store.write(next)
    return chat
  }

  /**
   * Replace a chat's roster and rewrite the workspace it runs from.
   * Removed app agents lose their subagent file; everyone left keeps theirs.
   */
  async updateParticipants(id: string, resolved: ResolvedParticipant[]): Promise<Chat> {
    const chats = await this.store.read()
    const index = chats.findIndex((chat) => chat.id === id)
    if (index === -1) throw new Error('Chat not found')

    const current = chats[index]
    const projectChat = Boolean(current.projectID)
    const participants = resolved.map((item) => item.participant)
    if (!projectChat) {
      const agentsDir = join(current.workspace, '.opencode', 'agents')
      await mkdir(agentsDir, { recursive: true })

      const kept = new Set(
        resolved
          .filter((item) => item.participant.kind === 'agent')
          .map((item) => item.participant.handle)
      )
      for (const old of current.participants) {
        if (old.kind !== 'agent' || kept.has(old.handle)) continue
        await rm(join(agentsDir, `${old.handle}.md`), { force: true })
      }
      for (const item of resolved) {
        if (item.participant.kind !== 'agent') continue
        await writeFile(
          join(agentsDir, `${item.participant.handle}.md`),
          buildParticipantAgent(item.participant, item.instructions, {
            model: item.model,
            permissions: item.permissions,
            steps: item.steps
          }),
          'utf8'
        )
      }

      await writeFile(
        join(current.workspace, 'AGENTS.md'),
        buildChatDocument(current.name, participants, current.brief, await docImages(this.images)),
        'utf8'
      )
    }

    const chat: Chat = {
      ...current,
      participants,
      customRoster: projectChat ? true : current.customRoster,
      updatedAt: Date.now()
    }
    const next = [...chats]
    next[index] = chat
    await this.store.write(next)
    return chat
  }

  /** Rename the chat that owns a session and keep its AGENTS.md heading in step. */
  async renameBySession(sessionID: string, name: string): Promise<Chat | undefined> {
    const chats = await this.store.read()
    const index = chats.findIndex((chat) => chat.sessionID === sessionID)
    if (index === -1) return undefined

    const current = chats[index]
    const trimmed = name.trim()
    if (!trimmed || trimmed === current.name) return current

    const chat: Chat = { ...current, name: trimmed, updatedAt: Date.now() }
    if (!current.projectID) {
      await writeFile(
        join(current.workspace, 'AGENTS.md'),
        buildChatDocument(
          trimmed,
          current.participants,
          current.brief,
          await docImages(this.images)
        ),
        'utf8'
      )
    }
    const next = [...chats]
    next[index] = chat
    await this.store.write(next)
    return chat
  }

  /** Remove the chat a session belonged to, including its workspace. */
  async removeBySession(sessionID: string): Promise<Chat[]> {
    const chats = await this.store.read()
    const chat = chats.find((item) => item.sessionID === sessionID)
    return chat ? this.remove(chat.id) : chats
  }

  async remove(id: string): Promise<Chat[]> {
    const chats = await this.store.read()
    const chat = chats.find((item) => item.id === id)
    const next = chats.filter((item) => item.id !== id)
    await this.store.write(next)
    if (!chat || chat.projectID) return next
    // The record is the source of truth; a locked file must not resurrect it.
    await rm(chat.workspace, { recursive: true, force: true }).catch(() => {})
    return next
  }
}
