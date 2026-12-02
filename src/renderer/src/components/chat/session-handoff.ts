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
  participants: CreateChatParticipant[]
}

/** Either a plan to carry out, or the reason nothing was created. */
export type HandoffDecision = { plan: HandoffPlan } | { refusal: string }

/** Match the longest project name prefix; the rest of the text is the goal. */
export function matchHandoff(
  args: string,
  projects: Project[]
): { project: Project; goal: string } | null {
  const text = args.trim()
  const match = projects
    .filter((project) => text.toLowerCase().startsWith(`${project.name.toLowerCase()} `))
    .sort((left, right) => right.name.length - left.name.length)[0]
  if (!match) return null
  const goal = text.slice(match.name.length).trim()
  return goal ? { project: match, goal } : null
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
  const bot = request.bots.find((item) => item.id === request.activeBotID)
  return bot ? [{ kind: 'agent' as const, id: bot.id, name: bot.name }] : []
}

/** The link, owned by someone else, that already holds this project. */
function blockingLink(request: HandoffRequest, project: Project): SessionLink | undefined {
  return Object.values(request.links).find(
    (link) => link.projectID === project.id && link.ownerID !== request.ownerID
  )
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
  const participants = participantsOf(request, match.project)
  if (participants.length === 0) {
    return { refusal: `Add a participant to ${match.project.name}, or select an agent first.` }
  }
  return { plan: { project: match.project, goal: match.goal, participants } }
}

/** Create the session, write HANDOFF.md and send the goal. */
export async function startHandoff(
  request: HandoffRequest
): Promise<{ result: HandoffResult } | { refusal: string }> {
  const decision = planHandoff(request)
  if ('refusal' in decision) return decision
  const { project, goal, participants } = decision.plan
  try {
    const created = await useChatStore.getState().create({
      projectID: project.id,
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
