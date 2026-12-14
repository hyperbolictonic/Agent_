import { resolveModel } from '../../shared/agent-config'
import type { CreateChatInput, UpdateChatParticipantsInput } from '../../shared/chat-contracts'
import type { Chat, ChatParticipant, CreatedChat } from '../../shared/chat-types'
import type { MoveSessionToProjectInput } from '../../shared/project-contracts'
import type { Project } from '../../shared/project-types'
import type { Settings } from '../../shared/settings'
import type { Team } from '../../shared/team-types'
import type { Bot } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import { adoptIntoEmptyProject } from './adopt'
import {
  rosterInstruction,
  teamInstruction,
  writeManagedAgents,
  writeProjectConfig
} from '../projects/config'
import type { ProjectRegistry } from '../projects/registry'
import type { RoleRegistry } from '../roles/registry'
import type { SettingsService } from '../settings'
import type { TeamRegistry } from '../teams/registry'
import type { ImagesFolderResolver } from '../workspaces/images'
import { resolveParticipants } from './participants'
import { requireTeam, resolveProjectPool, teamParticipants } from './project-session'
import type { ChatRegistry, ResolvedParticipant } from './registry'

/** What resolving a project's pool needs, so both writers share one code path. */
interface PoolDeps {
  bots: Pick<BotRegistry, 'list'>
  settings: Pick<SettingsService, 'read'>
  roles: RoleRegistry
  teams?: TeamRegistry
  projects?: Pick<ProjectRegistry, 'setRoster'>
}

/**
 * When to use: resolve a project's roster and record it, which both the sync and
 * the move need. Kept out of the class because `ChatRunner` sits at its method
 * budget and the two callers differ only in what they do next.
 */
async function poolFor(
  deps: PoolDeps,
  project: Project
): Promise<{ teams: Team[]; resolved: ResolvedParticipant[]; updated: Project }> {
  const bots = await deps.bots.list()
  const settings = await deps.settings.read()
  const { teams, resolved } = await resolveProjectPool({
    project,
    bots,
    settings,
    roles: deps.roles,
    teams: deps.teams
  })
  const participants = resolved.map((item) => item.participant)
  const updated = deps.projects
    ? await deps.projects.setRoster(project.id, participants)
    : { ...project, participants }
  return { teams, resolved, updated }
}

/** Whether one resolved participant is an app agent, so it can host a session. */
function isAgent(item: ResolvedParticipant): boolean {
  return item.participant.kind === 'agent'
}

/**
 * The roster a moved session runs with. A team with no agent of its own still
 * needs a host, so the project's own agents join that roster; adopting the
 * session's old agent instead would link a chat the project does not manage.
 * That roster is not the team's own, so the chat is marked custom: project sync
 * would otherwise replace it with the team's agent-less list.
 */
function moveRoster(
  team: Team | undefined,
  resolved: ResolvedParticipant[]
): { roster: ResolvedParticipant[]; custom: boolean } {
  const roster = team ? teamParticipants(team, resolved) : resolved
  if (roster.some(isAgent)) return { roster, custom: false }
  return { roster: [...roster, ...resolved.filter(isAgent)], custom: true }
}

/** Open a chat: materialise its participants and start the coordinating session. */
export class ChatRunner {
  constructor(
    private readonly bots: BotRegistry,
    private readonly chats: ChatRegistry,
    private readonly roles: RoleRegistry,
    private readonly settings: SettingsService,
    private readonly port: OpenCodePort,
    private readonly chatParent?: (override?: string) => Promise<string>,
    private readonly projects?: ProjectRegistry,
    private readonly teams?: TeamRegistry,
    private readonly images?: ImagesFolderResolver
  ) {}

  async create(input: CreateChatInput): Promise<CreatedChat> {
    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const project = input.projectID ? await this.requireProject(input.projectID) : undefined
    if (project && input.teams?.length) {
      throw new Error('Choose either a project or teams, not both')
    }

    let resolved: ResolvedParticipant[]
    let team: Team | undefined
    if (project) {
      const prepared = await this.prepareProject(project, input.teamID, bots, settings)
      resolved = prepared.resolved
      team = prepared.team
    } else {
      resolved = await resolveParticipants(input.participants, settings, bots, this.roles)
    }

    const host = resolved.find(isAgent)
    const hostID = host?.participant.id ?? bots[0]?.id
    if (!hostID) throw new Error('Create an agent before starting a chat')

    const defaults = { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel }
    const hostMode = host?.participant.spendMode ?? settings.defaultSpendMode
    const hostModel = resolveModel(
      bots.find((bot) => bot.id === hostID)?.profile,
      defaults,
      hostMode
    )
    const { name, parent } = await this.target(input, project, resolved)

    const chat = await this.chats.create(
      name,
      hostID,
      resolved,
      project?.brief ?? input.brief,
      input.teams,
      parent,
      project
        ? {
            id: project.id,
            workspace: project.folder,
            teamID: team?.id,
            teamName: team?.name
          }
        : undefined
    )
    let sessionID: string | undefined
    try {
      const session = await this.port.createSession({
        botID: hostID,
        directory: chat.workspace,
        title: name,
        agent: input.primaryAgent,
        model: hostModel
      })
      sessionID = session.id
      if (team) {
        await this.port.setInstruction(
          session.id,
          'team',
          teamInstruction(
            team,
            resolved.map((item) => item.participant)
          )
        )
      }
      const linked = await this.chats.attachSession(chat.id, session.id)
      return { chat: linked, session }
    } catch (error) {
      if (sessionID) await this.port.removeSession(sessionID).catch(() => {})
      await this.chats.remove(chat.id)
      throw error
    }
  }

  /** Resolve the chat name and workspace parent before creating it. */
  private async target(
    input: CreateChatInput,
    project: Project | undefined,
    resolved: ResolvedParticipant[]
  ): Promise<{ name: string; parent?: string }> {
    const name =
      input.name?.trim() ||
      project?.name ||
      `Chat with ${resolved.map((item) => item.participant.name).join(', ')}`
    const parent =
      project || !this.chatParent
        ? input.workspaceParent
        : await this.chatParent(input.workspaceParent)
    return { name, parent: parent || undefined }
  }

  /** Resolve the project pool, write its files, and pick the session team. */
  private async prepareProject(
    project: Project,
    teamID: string | undefined,
    bots: Bot[],
    settings: Settings
  ): Promise<{ resolved: ResolvedParticipant[]; team?: Team }> {
    const info = await resolveProjectPool({
      project,
      bots,
      settings,
      roles: this.roles,
      teams: this.teams
    })
    let resolved = info.resolved
    const team = info.teams.length > 0 ? requireTeam(info.teams, teamID) : undefined
    if (team) resolved = teamParticipants(team, resolved)
    const updated = this.projects
      ? await this.projects.setRoster(
          project.id,
          info.resolved.map((item) => item.participant)
        )
      : project
    await writeProjectConfig(updated, info.teams, info.resolved, this.images)
    return { resolved, team }
  }

  /** Rewrite a project's managed files and return the refreshed union roster. */
  async syncProject(project: Project): Promise<Project> {
    const { teams, resolved, updated } = await poolFor(
      {
        bots: this.bots,
        settings: this.settings,
        roles: this.roles,
        teams: this.teams,
        projects: this.projects
      },
      project
    )
    await writeProjectConfig(updated, teams, resolved, this.images)
    const byTeam = new Map<string, ChatParticipant[]>()
    for (const team of teams) {
      byTeam.set(
        team.id,
        teamParticipants(team, resolved).map((item) => item.participant)
      )
    }
    await this.chats.syncProjectRosters(project.id, byTeam, updated.participants)
    return updated
  }

  /** Move an existing session to a project and adopt one of its teams. */
  async moveToProject(input: MoveSessionToProjectInput): Promise<Chat> {
    const project = await this.requireProject(input.projectID)
    const { teams, resolved, updated } = await poolFor(
      {
        bots: this.bots,
        settings: this.settings,
        roles: this.roles,
        teams: this.teams,
        projects: this.projects
      },
      project
    )
    const team = teams.length > 0 ? requireTeam(teams, input.teamID) : undefined
    const moved = moveRoster(team, resolved)
    const roster = moved.roster
    const host = roster.find(isAgent)
    if (!host) return adoptIntoEmptyProject({ chats: this.chats, port: this.port }, input, project)

    await writeProjectConfig(updated, teams, resolved, this.images)
    await this.port.moveSession(input.sessionID, project.folder)
    if (team) {
      await this.port.setInstruction(
        input.sessionID,
        'team',
        teamInstruction(
          team,
          roster.map((item) => item.participant)
        )
      )
    }
    return this.chats.linkToProject({
      sessionID: input.sessionID,
      name: input.title?.trim() || project.name,
      botID: host.participant.id,
      workspace: project.folder,
      projectID: project.id,
      teamID: team?.id,
      teamName: team?.name,
      participants: roster.map((item) => item.participant),
      ...(moved.custom ? { customRoster: true } : {})
    })
  }

  /** Edit a running chat's roster and rewrite its workspace to match. */
  async updateParticipants(input: UpdateChatParticipantsInput): Promise<Chat> {
    const chats = await this.chats.list()
    const chat = chats.find((item) => item.id === input.chatID)
    if (!chat) throw new Error('Chat not found')

    const bots = await this.bots.list()
    const settings = await this.settings.read()
    const resolved = await resolveParticipants(
      input.participants,
      settings,
      bots,
      this.roles,
      chat.participants
    )
    const host = resolved.find((item) => isAgent(item) && item.participant.id === chat.botID)
    if (!host) throw new Error('The host agent has to stay in the chat')

    const project = chat.projectID ? await this.requireProject(chat.projectID) : undefined
    if (project) await writeManagedAgents(project.folder, resolved)
    const updated = await this.chats.updateParticipants(chat.id, resolved)
    if (project && chat.sessionID) {
      const team =
        chat.projectTeamID && this.teams ? await this.teams.get(chat.projectTeamID) : undefined
      await this.port.setInstruction(
        chat.sessionID,
        'team',
        team ? teamInstruction(team, updated.participants) : rosterInstruction(updated.participants)
      )
    }
    return updated
  }

  private async requireProject(id: string): Promise<Project> {
    if (!this.projects) throw new Error('Projects are unavailable')
    const project = await this.projects.get(id)
    if (!project) throw new Error('Project not found')
    return project
  }

  /**
   * Turn the requested roster into the files the chat needs. Existing
   * participants keep their handle, so mentions already in the thread still
   * resolve after an edit.
   */
}
