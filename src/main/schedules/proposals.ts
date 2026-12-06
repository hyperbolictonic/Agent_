import { randomUUID } from 'node:crypto'
import type {
  DecideScheduleProposalInput,
  ProposeScheduleInput,
  ScheduleProposal,
  ScheduleProposalStatus
} from '../../shared/schedule-proposal-types'
import type { CreateScheduleInput, Schedule } from '../../shared/schedule-types'
import { assertCron } from './cron'
import type { ScheduleProposalStore } from './proposals-store'

/** The agent lookup a proposal needs: name one, or infer the only one. */
export interface ProposalAgents {
  list(): Promise<{ id: string }[]>
  get(id: string): Promise<{ id: string } | undefined>
}

/** The project lookup a proposal needs, so it cannot name a deleted project. */
export interface ProposalProjects {
  get(id: string): Promise<{ id: string } | undefined>
}

/** The chat lookup a proposal needs, to infer the agent from the asking session. */
export interface ProposalChats {
  list(): Promise<{ sessionID: string; botID: string }[]>
}

/** The schedule create path an approval goes through; the scheduler owns it. */
export type CreateSchedule = (input: CreateScheduleInput) => Promise<Schedule>

/** Read a required free-text field, trimmed, refusing an empty one. */
function required(value: string, field: string): string {
  const text = value.trim()
  if (!text) throw new Error(`${field} is required`)
  return text
}

/** The agent to run: explicit, then the asking chat's, then the only agent. */
async function resolveBot(
  input: ProposeScheduleInput,
  agents: ProposalAgents,
  chats: ProposalChats
): Promise<string> {
  if (input.botID) return input.botID
  if (input.sessionID) {
    const chat = (await chats.list()).find((item) => item.sessionID === input.sessionID)
    if (chat && (await agents.get(chat.botID))) return chat.botID
  }
  const bots = await agents.list()
  if (bots.length === 1) return bots[0].id
  throw new Error('Could not tell which agent should run this; pass botID.')
}

/** The create request an approved proposal represents, audit author included. */
function createInput(proposal: ScheduleProposal): CreateScheduleInput {
  return {
    name: proposal.name,
    botID: proposal.botID,
    projectID: proposal.projectID,
    prompt: proposal.prompt,
    cron: proposal.cron,
    reportSessionID: proposal.reportSessionID,
    reportMode: proposal.reportMode,
    sessionRotationDays: proposal.sessionRotationDays,
    sessionRetention: proposal.sessionRetention,
    createdBy: { sessionID: proposal.sessionID ?? undefined }
  }
}

/**
 * The stored review queue for agent-authored schedules. A proposal never
 * schedules anything; `decide` is the only write path that can, and it calls
 * the scheduler's own create so cron, name and agent validation stay
 * authoritative. Mirrors the tool proposal queue for a different domain.
 */
export class ScheduleProposalService {
  constructor(
    private readonly store: ScheduleProposalStore,
    private readonly create: CreateSchedule,
    private readonly agents: ProposalAgents,
    private readonly projects: ProposalProjects,
    private readonly chats: ProposalChats,
    private readonly now: () => number = () => Date.now()
  ) {}

  /** Validate an agent's request and store it pending; schedule nothing yet. */
  async propose(input: ProposeScheduleInput): Promise<ScheduleProposal> {
    const name = required(input.name, 'Name')
    const prompt = required(input.prompt, 'Prompt')
    const reason = required(input.reason, 'Reason')
    assertCron(input.cron)
    const botID = await resolveBot(input, this.agents, this.chats)
    if (!(await this.agents.get(botID))) throw new Error('Agent not found')
    if (input.projectID && !(await this.projects.get(input.projectID))) {
      throw new Error('Project not found')
    }
    const proposal: ScheduleProposal = {
      id: `prop_${randomUUID()}`,
      name,
      botID,
      projectID: input.projectID ?? null,
      prompt,
      cron: input.cron.trim(),
      reportSessionID: input.reportSessionID ?? null,
      reportMode: input.reportMode ?? (input.reportSessionID ? 'notify' : 'none'),
      sessionRotationDays: input.sessionRotationDays ?? 0,
      sessionRetention: input.sessionRetention ?? 3,
      reason,
      sessionID: input.sessionID ?? null,
      createdAt: this.now(),
      status: 'pending',
      decidedAt: null
    }
    this.store.insert(proposal)
    return proposal
  }

  /** Proposals newest first; the review UI asks for pending ones by default. */
  async list(status: ScheduleProposalStatus = 'pending'): Promise<ScheduleProposal[]> {
    return this.store.list(status)
  }

  /** One proposal, or null when the id is unknown. */
  async get(id: string): Promise<ScheduleProposal | null> {
    return this.store.get(id)
  }

  /** Approve through the scheduler's create, or reject without scheduling. */
  async decide(input: DecideScheduleProposalInput): Promise<Schedule | null> {
    const proposal = this.store.get(input.id)
    if (!proposal) throw new Error('Schedule proposal not found')
    if (proposal.status !== 'pending') throw new Error('Schedule proposal already decided')
    if (input.decision === 'reject') {
      this.store.setStatus(proposal.id, 'rejected', this.now())
      return null
    }
    // The reviewer may approve days later: the agent, project and cron must
    // still hold, or the approval would write a schedule that cannot run.
    if (!(await this.agents.get(proposal.botID))) throw new Error('Agent not found')
    if (proposal.projectID && !(await this.projects.get(proposal.projectID))) {
      throw new Error('Project not found')
    }
    assertCron(proposal.cron)
    const schedule = await this.create(createInput(proposal))
    this.store.setStatus(proposal.id, 'approved', this.now())
    return schedule
  }
}
