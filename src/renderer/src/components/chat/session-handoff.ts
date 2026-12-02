import type { CreateChatParticipant } from '../../../../shared/chat-contracts'
import type { Project } from '../../../../shared/project-types'
import type { Bot } from '../../../../shared/types'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { SessionLink } from '@/stores/link-store'
import { withOrigin, type RelayOrigin } from '@/stores/session-relay'

/** Everything a handoff needs from the composer and the stores. */
export interface HandoffRequest {
  args: string
  projects: Project[]
  bots: Bot[]
  activeBotID: string | null
  links: Record<string, SessionLink>
  ownerID: string | null
  origin?: RelayOrigin
}

/** A created handoff session and the project that owns it. */
export interface HandoffResult {
  sessionID: string
  title: string
  projectID: string
}

/** A checked handoff: the project, the goal and who will work on it. */
export interface HandoffPlan {
  project: Project
  goal: string
  /** The project team to scope the session to, when the project has teams. */
  teamID?: string
  participants: CreateChatParticipant[]
}

/** Either a plan to carry out, or the reason nothing was created. */
export type HandoffDecision = { plan: HandoffPlan } | { refusal: string }

/** The longest name in `items` that starts `text`, and the text after it. */
function takePrefix<T extends { name: string }>(
  text: string,
  items: T[]
): { item: T; rest: string } | null {
  const lower = text.toLowerCase()
  const match = items
    .filter((item) => {
      const name = item.name.toLowerCase()
      return lower === name || lower.startsWith(`${name} `)
    })
    .sort((left, right) => right.name.length - left.name.length)[0]
  return match ? { item: match, rest: text.slice(match.name.length).trim() } : null
}

/** Match the longest project name prefix; the rest of the text is the goal. */
export function matchHandoff(
  args: string,
  projects: Project[]
): { project: Project; goal: string } | null {
  const match = takePrefix(args.trim(), projects)
  return match?.rest ? { project: match.item, goal: match.rest } : null
}

/** The HANDOFF.md body written into the target project. */
export function handoffBrief(project: Project, goal: string, origin?: RelayOrigin): string {
  return [
    `# Handoff: ${project.name}`,
    '',
    origin ? `From ${origin.title} (${origin.id}) via Agent_.` : 'Started from Agent_.',
    '',
    '## Goal',
    '',
    goal,
    '',
    '## Reply',
    '',
    origin
      ? `Send the result to the origin session: tell_session({ session: "${origin.id}", text }) or /tell ${origin.id} <message>.`
      : 'Reply in this session.',
    '',
    '## Done means',
    '',
    '- A branch, commit or PR named in the reply.',
    '- Tests run, with the result quoted.',
    ''
  ].join('\n')
}

/** The project roster, or the active agent when the project has none. */
function participantsOf(request: HandoffRequest, project: Project): CreateChatParticipant[] {
  if (project.participants.length > 0) {
    return project.participants.map(({ kind, id, name, description, spendMode }) => ({
      kind,
      id,
      name,
      description,
      spendMode
    }))
  }
  const bot = request.bots.find((item) => item.id === request.activeBotID) ?? request.bots[0]
  return bot ? [{ kind: 'agent' as const, id: bot.id, name: bot.name }] : []
}

/** The link, owned by someone else, that already holds this project. */
function blockingLink(request: HandoffRequest, project: Project): SessionLink | undefined {
  return Object.values(request.links).find(
    (link) => link.projectID === project.id && link.ownerID !== request.ownerID
  )
}

/** The project team named after the project, when the project has teams. */
function teamOf(
  project: Project,
  goal: string
): { teamID?: string; goal: string } | { refusal: string } {
  const teams = project.teams ?? []
  if (teams.length === 0) return { goal }
  const match = takePrefix(goal, teams)
  if (!match) {
    const names = teams.map((team) => team.name).join(', ')
    return {
      refusal: `${project.name} has teams (${names}). Put one after the project name.`
    }
  }
  if (!match.rest) return { refusal: `Add a goal after ${match.item.name}.` }
  return { teamID: match.item.id, goal: match.rest }
}

/** Decide whether a handoff can start, and why not when it cannot. */
export function planHandoff(request: HandoffRequest): HandoffDecision {
  const match = matchHandoff(request.args, request.projects)
  if (!match) {
    return { refusal: 'Use /handoff <project> <goal>, with a project name that exists.' }
  }
  const blocking = blockingLink(request, match.project)
  if (blocking) {
    return {
      refusal: `${match.project.name} is already handed to ${blocking.title}. Unlink it there first.`
    }
  }
  const scoped = teamOf(match.project, match.goal)
  if ('refusal' in scoped) return scoped
  const participants = participantsOf(request, match.project)
  if (participants.length === 0) {
    return { refusal: 'Create an agent first; a handoff needs one to run it.' }
  }
  return {
    plan: {
      project: match.project,
      goal: scoped.goal,
      teamID: scoped.teamID,
      participants
    }
  }
}

/** Create the session, write HANDOFF.md and send the goal. */
export async function startHandoff(
  request: HandoffRequest
): Promise<{ result: HandoffResult } | { refusal: string }> {
  const decision = planHandoff(request)
  if ('refusal' in decision) return decision
  const { project, goal, teamID, participants } = decision.plan
  try {
    const created = await useChatStore.getState().create({
      projectID: project.id,
      teamID,
      name: `Handoff: ${goal}`.slice(0, 80),
      brief: goal.slice(0, 4000),
      participants
    })
    if (!created) return { refusal: 'Handoff failed: the project chat could not be created.' }
    await window.api.writeHandoff({
      directory: project.folder,
      content: handoffBrief(project, goal, request.origin).slice(0, 20000)
    })
    await window.api.prompt({
      sessionID: created.chat.sessionID,
      text: withOrigin(goal, request.origin),
      delivery: 'queue'
    })
    void useAppStore.getState().refreshSessions()
    return {
      result: {
        sessionID: created.chat.sessionID,
        title: created.chat.name,
        projectID: project.id
      }
    }
  } catch (error) {
    return { refusal: `Handoff failed: ${error instanceof Error ? error.message : String(error)}` }
  }
}

/** Start a handoff, link the new session, or report why it did not start. */
export async function handoffFromComposer(
  request: HandoffRequest & {
    link: (
      ownerID: string,
      sessionID: string,
      title: string,
      delivery?: 'queue' | 'steer',
      projectID?: string
    ) => void
    fail: (message: string) => void
  }
): Promise<void> {
  const outcome = await startHandoff(request)
  if ('refusal' in outcome) {
    request.fail(outcome.refusal)
    return
  }
  const { result } = outcome
  if (request.ownerID) {
    request.link(request.ownerID, result.sessionID, result.title, 'queue', result.projectID)
  }
}
