import { describe, expect, it } from 'vitest'
import type { ProposeScheduleInput } from '../../shared/schedule-proposal-types'
import type { CreateScheduleInput, Schedule } from '../../shared/schedule-types'
import {
  ScheduleProposalService,
  type ProposalAgents,
  type ProposalProjects,
  type ProposalSessionAgent
} from './proposals'
import { ScheduleProposalStore } from './proposals-store'

const NOW = new Date(2026, 11, 6, 9, 0, 0).getTime()

/** Agents the proposal path can resolve by id. */
function agents(ids: string[]): ProposalAgents {
  return {
    list: async () => ids.map((id) => ({ id })),
    get: async (id) => (ids.includes(id) ? { id } : undefined)
  }
}

/** Projects the proposal path can check. */
function projects(ids: string[]): ProposalProjects {
  return { get: async (id) => (ids.includes(id) ? { id } : undefined) }
}

/** Session ownership links from a session to the agent that owns it. */
function owners(links: Record<string, string> = {}): ProposalSessionAgent {
  return async (sessionID) => links[sessionID] ?? null
}

/** An agent request with the required fields filled in. */
function request(patch: Partial<ProposeScheduleInput> = {}): ProposeScheduleInput {
  return {
    name: 'Nightly review',
    prompt: 'Review the workspace.',
    cron: '0 9 * * *',
    reason: 'The brief asks for a morning check.',
    ...patch
  }
}

/** The schedule the fake create returns, shaped like the scheduler's view. */
function createdFrom(input: CreateScheduleInput): Schedule {
  return {
    id: 'schedule-1',
    name: input.name,
    botID: input.botID ?? '',
    runKind: 'agent',
    toolID: null,
    toolVersion: null,
    toolInput: null,
    projectID: input.projectID ?? null,
    reportSessionID: input.reportSessionID ?? null,
    reportMode: input.reportMode ?? 'none',
    lastReportStatus: null,
    lastReportError: null,
    notifications: [],
    sessionRotationDays: input.sessionRotationDays ?? 0,
    sessionStartedAt: null,
    retiredSessionIDs: [],
    sessionRetention: input.sessionRetention ?? 3,
    prompt: input.prompt ?? '',
    cron: input.cron,
    enabled: true,
    createdAt: NOW,
    createdBy: input.createdBy ?? null,
    updatedAt: NOW,
    lastRunAt: null,
    lastStatus: null,
    lastError: null,
    lastSessionID: null,
    nextRunAt: NOW + 60_000,
    running: false
  }
}

/** A service over an in-memory queue and a create that records its input. */
function build(
  options: {
    agents?: ProposalAgents
    projects?: ProposalProjects
    sessionAgent?: ProposalSessionAgent
    fail?: string
  } = {}
): {
  service: ScheduleProposalService
  store: ScheduleProposalStore
  drafts: CreateScheduleInput[]
} {
  const store = new ScheduleProposalStore(':memory:')
  const drafts: CreateScheduleInput[] = []
  const service = new ScheduleProposalService(
    store,
    async (input) => {
      if (options.fail) throw new Error(options.fail)
      drafts.push(input)
      return createdFrom(input)
    },
    options.agents ?? agents(['bot-1']),
    options.projects ?? projects([]),
    options.sessionAgent ?? owners(),
    () => NOW
  )
  return { service, store, drafts }
}

describe('ScheduleProposalService', () => {
  it('stores a pending proposal with the only agent resolved', async () => {
    const { service, store } = build({ agents: agents(['bot-1']) })

    const proposal = await service.propose(request())

    expect(proposal).toMatchObject({
      name: 'Nightly review',
      botID: 'bot-1',
      status: 'pending',
      createdAt: NOW,
      decidedAt: null
    })
    expect(store.list('pending')).toHaveLength(1)
  })

  it('lets an explicit agent win over the asking session', async () => {
    const { service } = build({
      agents: agents(['bot-1', 'bot-2']),
      sessionAgent: owners({ 'session-1': 'bot-1' })
    })

    const proposal = await service.propose(request({ botID: 'bot-2', sessionID: 'session-1' }))

    expect(proposal.botID).toBe('bot-2')
  })

  it('falls back to the agent that owns the asking session', async () => {
    const { service } = build({
      agents: agents(['bot-1', 'bot-2']),
      sessionAgent: owners({ 'session-2': 'bot-2' })
    })

    const proposal = await service.propose(request({ sessionID: 'session-2' }))

    expect(proposal).toMatchObject({ botID: 'bot-2', sessionID: 'session-2' })
  })

  it('refuses when no agent exists and none was named', async () => {
    const { service } = build({ agents: agents([]) })

    await expect(service.propose(request())).rejects.toThrow(/pass botID/)
  })

  it('refuses several agents when neither the request nor the session names one', async () => {
    const { service } = build({
      agents: agents(['bot-1', 'bot-2']),
      sessionAgent: owners({ 'session-9': 'deleted-agent' })
    })

    await expect(service.propose(request({ sessionID: 'session-9' }))).rejects.toThrow(/pass botID/)
  })

  it('refuses an unknown project', async () => {
    const { service } = build()

    await expect(service.propose(request({ projectID: 'gone' }))).rejects.toThrow(
      'Project not found'
    )
  })

  it('refuses a bad cron and an empty reason', async () => {
    const { service } = build()

    await expect(service.propose(request({ cron: 'nope' }))).rejects.toThrow(/five-field/)
    await expect(service.propose(request({ reason: '   ' }))).rejects.toThrow('Reason is required')
  })

  it('creates the schedule on approval, with the asking session as author', async () => {
    const { service, store, drafts } = build({
      agents: agents(['bot-1']),
      sessionAgent: owners({ 'session-1': 'bot-1' })
    })
    const proposal = await service.propose(request({ sessionID: 'session-1' }))

    const schedule = await service.decide({ id: proposal.id, decision: 'approve' })

    expect(drafts).toEqual([
      {
        name: 'Nightly review',
        botID: 'bot-1',
        projectID: null,
        prompt: 'Review the workspace.',
        cron: '0 9 * * *',
        reportSessionID: null,
        reportMode: 'none',
        sessionRotationDays: 0,
        sessionRetention: 3,
        createdBy: { sessionID: 'session-1' }
      }
    ])
    expect(schedule?.id).toBe('schedule-1')
    expect(store.get(proposal.id)).toMatchObject({ status: 'approved', decidedAt: NOW })
  })

  it('rejects without writing a schedule and refuses a second decision', async () => {
    const { service, store, drafts } = build()
    const proposal = await service.propose(request())

    await expect(service.decide({ id: proposal.id, decision: 'reject' })).resolves.toBeNull()
    expect(drafts).toHaveLength(0)
    expect(store.get(proposal.id)).toMatchObject({ status: 'rejected' })
    await expect(service.decide({ id: proposal.id, decision: 'approve' })).rejects.toThrow(
      'Schedule proposal already decided'
    )
  })

  it('leaves a proposal pending when the create fails', async () => {
    const { service, store } = build({ fail: 'cron refused' })
    const proposal = await service.propose(request())

    await expect(service.decide({ id: proposal.id, decision: 'approve' })).rejects.toThrow(
      'cron refused'
    )
    expect(store.get(proposal.id)).toMatchObject({ status: 'pending', decidedAt: null })
  })
})
