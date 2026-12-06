import { randomUUID } from 'node:crypto'
import type {
  DecideScheduleProposalInput,
  ProposeScheduleInput,
  RepinScheduleProposalInput,
  ScheduleProposal,
  ScheduleProposalStatus
} from '../../shared/schedule-proposal-types'
import type { CreateScheduleInput, Schedule, ScheduleRunKind } from '../../shared/schedule-types'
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

/** The toolbox facts a tool proposal needs, without depending on the toolbox. */
export interface ProposalTool {
  name: string
  version: number
  archived: boolean
}

/** The tool lookup a tool proposal needs. */
export interface ProposalTools {
  get(id: string): Promise<ProposalTool | null>
}

/** Resolve the bot that owns a session, or null when it cannot be told. */
export type ProposalSessionAgent = (sessionID: string) => Promise<string | null>

/** The schedule create path an approval goes through; the scheduler owns it. */
export type CreateSchedule = (input: CreateScheduleInput) => Promise<Schedule>

/** The largest tool input a proposal may carry, so review stays readable. */
const MAX_TOOL_INPUT_CHARS = 20_000

/** Read a required free-text field, trimmed, refusing an empty one. */
function required(value: string, field: string): string {
  const text = value.trim()
  if (!text) throw new Error(`${field} is required`)
  return text
}

/** The agent to run: explicit, then the asking session's owner, then the only agent. */
async function resolveBot(
  input: ProposeScheduleInput,
  agents: ProposalAgents,
  sessionAgent: ProposalSessionAgent
): Promise<string> {
  if (input.botID) return input.botID
  if (input.sessionID) {
    const botID = await sessionAgent(input.sessionID)
    if (botID && (await agents.get(botID))) return botID
  }
  const bots = await agents.list()
  if (bots.length === 1) return bots[0].id
  throw new Error('Could not tell which agent should run this; pass botID.')
}

/** The tool a proposal names, refusing a missing or archived one. */
async function requireTool(id: string, tools: ProposalTools): Promise<ProposalTool> {
  const tool = await tools.get(id)
  if (!tool) throw new Error('Propose the tool first through toolbox_propose.')
  if (tool.archived) throw new Error(`Tool "${tool.name}" is archived.`)
  return tool
}

/** The pin to store: the current version, or the one the agent named if it matches. */
function pinFor(input: ProposeScheduleInput, tool: ProposalTool): number {
  if (input.toolVersion != null && input.toolVersion !== tool.version) {
    throw new Error(
      `Tool "${tool.name}" is at version ${tool.version}; omit the pin to use it, or propose that version.`
    )
  }
  return tool.version
}

/** Read a tool input as a plain JSON object, refusing an array or oversized value. */
function plainInput(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Tool input must be a JSON object.')
  }
  const text = JSON.stringify(value)
  if (text.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error(`Tool input must be at most ${MAX_TOOL_INPUT_CHARS} characters.`)
  }
  return value as Record<string, unknown>
}

/** The create request an approved proposal represents, audit author included. */
function createInput(proposal: ScheduleProposal): CreateScheduleInput {
  const shared = {
    name: proposal.name,
    projectID: proposal.projectID,
    reportSessionID: proposal.reportSessionID,
    reportMode: proposal.reportMode,
    sessionRotationDays: proposal.sessionRotationDays,
    sessionRetention: proposal.sessionRetention,
    cron: proposal.cron,
    createdBy: { sessionID: proposal.sessionID ?? undefined }
  }
  if (proposal.runKind === 'tool') {
    return {
      ...shared,
      botID: '',
      runKind: 'tool',
      toolID: proposal.toolID,
      toolVersion: proposal.toolVersion,
      toolInput: proposal.toolInput,
      prompt: ''
    }
  }
  return {
    ...shared,
    botID: proposal.botID,
    runKind: 'agent',
    prompt: proposal.prompt
  }
}

/** Validate the tool half of a request and return the stored tool facts. */
async function toolRequest(
  input: ProposeScheduleInput,
  tools: ProposalTools
): Promise<{ toolID: string; toolVersion: number; toolInput: unknown }> {
  if ((input.prompt ?? '').trim()) throw new Error('A tool schedule cannot carry a prompt.')
  const toolID = required(input.toolID ?? '', 'Tool')
  const tool = await requireTool(toolID, tools)
  return {
    toolID,
    toolVersion: pinFor(input, tool),
    toolInput: plainInput(input.toolInput)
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
    private readonly tools: ProposalTools,
    private readonly sessionAgent: ProposalSessionAgent,
    private readonly now: () => number = () => Date.now()
  ) {}

  /** Validate an agent's request and store it pending; schedule nothing yet. */
  async propose(input: ProposeScheduleInput): Promise<ScheduleProposal> {
    const name = required(input.name, 'Name')
    const reason = required(input.reason, 'Reason')
    assertCron(input.cron)
    if (input.projectID && !(await this.projects.get(input.projectID))) {
      throw new Error('Project not found')
    }
    const runKind: ScheduleRunKind = input.runKind ?? 'agent'
    const tool = runKind === 'tool' ? await toolRequest(input, this.tools) : null
    if (runKind === 'agent' && (input.toolID || input.toolVersion != null || input.toolInput)) {
      throw new Error('An agent schedule cannot carry a tool.')
    }
    const prompt = runKind === 'tool' ? '' : required(input.prompt ?? '', 'Prompt')
    const botID =
      runKind === 'tool' ? '' : await resolveBot(input, this.agents, this.sessionAgent)
    if (runKind === 'agent' && !(await this.agents.get(botID))) throw new Error('Agent not found')
    const proposal: ScheduleProposal = {
      id: `prop_${randomUUID()}`,
      name,
      botID,
      runKind,
      toolID: tool?.toolID ?? null,
      toolVersion: tool?.toolVersion ?? null,
      toolInput: tool?.toolInput ?? null,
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

  /** Move a pending tool proposal onto the tool's current version. */
  async repin(input: RepinScheduleProposalInput): Promise<ScheduleProposal> {
    const proposal = this.store.get(input.id)
    if (!proposal) throw new Error('Schedule proposal not found')
    if (proposal.status !== 'pending') throw new Error('Schedule proposal already decided')
    if (proposal.runKind !== 'tool') throw new Error('Only a tool proposal has a pin')
    const tool = await requireTool(proposal.toolID ?? '', this.tools)
    if (input.toolVersion !== tool.version) {
      throw new Error(`Tool "${tool.name}" is at version ${tool.version}.`)
    }
    this.store.setToolVersion(proposal.id, tool.version)
    return { ...proposal, toolVersion: tool.version }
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
    // The reviewer may approve days later: the agent, project, cron and tool
    // must still hold, or the approval would write a schedule that cannot run.
    if (proposal.runKind === 'tool') {
      const tool = await requireTool(proposal.toolID ?? '', this.tools)
      if (proposal.toolVersion !== tool.version) {
        throw new Error(
          `Tool "${tool.name}" moved to version ${tool.version}; update the pin before approving.`
        )
      }
      plainInput(proposal.toolInput)
    } else {
      if (!(await this.agents.get(proposal.botID))) throw new Error('Agent not found')
    }
    if (proposal.projectID && !(await this.projects.get(proposal.projectID))) {
      throw new Error('Project not found')
    }
    assertCron(proposal.cron)
    const schedule = await this.create(createInput(proposal))
    this.store.setStatus(proposal.id, 'approved', this.now())
    return schedule
  }
}
