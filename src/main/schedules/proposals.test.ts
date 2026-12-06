import { describe, expect, it } from 'vitest'
import type { ProposeScheduleInput } from '../../shared/schedule-proposal-types'
import type { CreateScheduleInput, Schedule } from '../../shared/schedule-types'
import {
  ScheduleProposalService,
  type ProposalAgents,
  type ProposalProjects,
  type ProposalSessionAgent,
  type ProposalTools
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

/** Tools the proposal path can pin, keyed by id. */
function tools(
  entries: Record<string, { name?: string; version: number; archived?: boolean }> = {}
): ProposalTools {
  return {
    get: async (id) => {
      const entry = entries[id]
      if (!entry) return null
      return { name: entry.name ?? id, version: entry.version, archived: entry.archived ?? false }
    }
  }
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

/** A tool proposal that pins a named tool instead of prompting an agent. */
function toolRequest(patch: Partial<ProposeScheduleInput> = {}): ProposeScheduleInput {
  return request({
    runKind: 'tool',
    prompt: '',
    toolID: 'tool-1',
    reason: 'The same job should run as a tool.',
    ...patch
  })
}

/** The schedule the fake create returns, shaped like the scheduler's view. */
function createdFrom(input: CreateScheduleInput): Schedule {
  return {
    id: 'schedule-1',
    name: input.name,
    botID: input.botID ?? '',
    runKind: input.runKind ?? 'agent',
    toolID: input.toolID ?? null,
    toolVersion: input.toolVersion ?? null,
    toolInput: input.toolInput ?? null,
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
    tools?: ProposalTools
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
    options.tools ?? tools(),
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
        runKind: 'agent',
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

  it('stores a tool proposal at the current pin without resolving an agent', async () => {
    const { service, store } = build({
      agents: agents(['bot-1', 'bot-2']),
      tools: tools({ 'tool-1': { name: 'Digest', version: 4 } })
    })

    const proposal = await service.propose(toolRequest({ toolInput: { path: 'README.md' } }))

    expect(proposal).toMatchObject({
      runKind: 'tool',
      botID: '',
      prompt: '',
      toolID: 'tool-1',
      toolVersion: 4,
      toolInput: { path: 'README.md' }
    })
    expect(store.get(proposal.id)).toEqual(proposal)
  })

  it('refuses a missing, archived or moved tool before storing', async () => {
    const missing = build({ tools: tools() })
    await expect(missing.service.propose(toolRequest())).rejects.toThrow(
      'Propose the tool first through toolbox_propose.'
    )

    const archived = build({ tools: tools({ 'tool-1': { version: 2, archived: true } }) })
    await expect(archived.service.propose(toolRequest())).rejects.toThrow(/archived/)

    const moved = build({ tools: tools({ 'tool-1': { version: 4 } }) })
    await expect(moved.service.propose(toolRequest({ toolVersion: 3 }))).rejects.toThrow(
      /at version 4/
    )
  })

  it('refuses a tool prompt or a non-object input', async () => {
    const { service } = build({ tools: tools({ 'tool-1': { version: 1 } }) })

    await expect(service.propose(toolRequest({ prompt: 'Do the work.' }))).rejects.toThrow(
      'A tool schedule cannot carry a prompt.'
    )
    await expect(service.propose(toolRequest({ toolInput: [1, 2] }))).rejects.toThrow(
      'Tool input must be a JSON object.'
    )
  })

  it('creates a tool schedule with the pin and input on approval', async () => {
    const { service, store, drafts } = build({
      tools: tools({ 'tool-1': { name: 'Digest', version: 4 } })
    })
    const proposal = await service.propose(toolRequest({ toolInput: { path: 'README.md' } }))

    await service.decide({ id: proposal.id, decision: 'approve' })

    expect(drafts[0]).toMatchObject({
      name: 'Nightly review',
      botID: '',
      runKind: 'tool',
      toolID: 'tool-1',
      toolVersion: 4,
      toolInput: { path: 'README.md' },
      prompt: '',
      createdBy: { sessionID: undefined }
    })
    expect(store.get(proposal.id)).toMatchObject({ status: 'approved' })
  })

  it('blocks approval when the tool moved and lets a repin update the pending pin', async () => {
    let version = 4
    const current: ProposalTools = {
      get: async () => ({ name: 'Digest', version, archived: false })
    }
    const { service, store, drafts } = build({ tools: current })
    const proposal = await service.propose(toolRequest())

    version = 5
    await expect(service.decide({ id: proposal.id, decision: 'approve' })).rejects.toThrow(
      /moved to version 5/
    )
    expect(store.get(proposal.id)).toMatchObject({ status: 'pending' })
    await expect(service.repin({ id: proposal.id, toolVersion: 4 })).rejects.toThrow(
      /at version 5/
    )

    const updated = await service.repin({ id: proposal.id, toolVersion: 5 })
    expect(updated.toolVersion).toBe(5)
    await service.decide({ id: proposal.id, decision: 'approve' })
    expect(drafts[0].toolVersion).toBe(5)
  })

  it('refuses to repin an agent proposal or a decided one', async () => {
    const { service } = build()
    const agent = await service.propose(request())
    await expect(service.repin({ id: agent.id, toolVersion: 2 })).rejects.toThrow(
      'Only a tool proposal has a pin'
    )
    await service.decide({ id: agent.id, decision: 'reject' })
    await expect(service.repin({ id: agent.id, toolVersion: 2 })).rejects.toThrow(
      'Schedule proposal already decided'
    )
  })
})
