import type { ClientMcpTool } from '@opencode/client/mcp'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { ScheduleProposal } from '../../shared/schedule-proposal-types'
import type { OpenCodePort } from '../opencode/port'
import { ScheduleBridge } from './bridge'
import { buildScheduleTools, type ScheduleProposePort } from './bridge-tools'
import { nextRunAfter } from './cron'

/** A fixed timestamp: 2026-12-06T09:00:00Z. */
const NOW = Date.UTC(2026, 11, 6, 9)

/** The fake workspace root, resolved so the test is separator-agnostic. */
const ROOT = resolve('ws')

/** One stored proposal, shaped like the queue returns it. */
function proposal(patch: Partial<ScheduleProposal> = {}): ScheduleProposal {
  return {
    id: 'prop_1',
    name: 'Nightly review',
    botID: 'bot-1',
    runKind: 'agent',
    toolID: null,
    toolVersion: null,
    toolInput: null,
    projectID: null,
    prompt: 'Review the workspace.',
    cron: '0 9 * * *',
    reportSessionID: null,
    reportMode: 'none',
    sessionRotationDays: 0,
    sessionRetention: 3,
    reason: 'A morning check.',
    sessionID: null,
    createdAt: NOW,
    status: 'pending',
    decidedAt: null,
    ...patch
  }
}

/** A queue whose propose answers with the fixture above. */
function fakeProposals(patch: Partial<ScheduleProposePort> = {}): ScheduleProposePort {
  return { propose: async () => proposal(), ...patch }
}

/** A request with every required field filled in. */
const VALID = {
  name: 'Nightly review',
  prompt: 'Review the workspace.',
  cron: '0 9 * * *',
  reason: 'A morning check.'
}

/** Invoke one tool and parse its JSON payload, with an optional calling session. */
async function call(
  tools: ClientMcpTool[],
  name: string,
  args: Record<string, unknown> = VALID,
  ctx: { sessionID?: string } = {}
): Promise<Record<string, unknown>> {
  const entry = tools.find((tool) => tool.name === name)
  if (!entry) throw new Error(`Missing tool "${name}".`)
  const result = await entry.handler(args, ctx)
  const [part] = result.content
  if (part.type !== 'text') throw new Error('Expected text content.')
  return JSON.parse(part.text) as Record<string, unknown>
}

describe('buildScheduleTools', () => {
  it('exposes exactly one propose tool with the required fields', () => {
    const tools = buildScheduleTools(fakeProposals())

    expect(tools.map((tool) => tool.name)).toEqual(['propose'])
    expect(tools[0].description).toBe(
      'Propose a recurring agent or tool schedule for the user to review. Nothing is created until approved.'
    )
    expect(tools[0].inputSchema).toMatchObject({
      type: 'object',
      required: ['name', 'cron', 'reason']
    })
  })
})

describe('propose', () => {
  it('queues the request with the calling session and returns a prompt-free payload', async () => {
    const propose = vi.fn(async () => proposal())
    const tools = buildScheduleTools(fakeProposals({ propose }))

    const payload = await call(tools, 'propose', VALID, { sessionID: 'ses_1' })

    expect(propose).toHaveBeenCalledWith({
      name: 'Nightly review',
      prompt: 'Review the workspace.',
      cron: '0 9 * * *',
      reason: 'A morning check.',
      runKind: undefined,
      toolID: undefined,
      toolVersion: undefined,
      toolInput: undefined,
      projectID: undefined,
      reportSessionID: undefined,
      reportMode: undefined,
      sessionRotationDays: undefined,
      sessionRetention: undefined,
      botID: undefined,
      sessionID: 'ses_1'
    })
    expect(payload).toEqual({
      proposalID: 'prop_1',
      status: 'pending_confirmation',
      name: 'Nightly review',
      cron: '0 9 * * *',
      nextRunAt: nextRunAfter('0 9 * * *', Date.now()),
      runKind: 'agent',
      botID: 'bot-1'
    })
    expect(JSON.stringify(payload)).not.toContain('Review the workspace.')
  })

  it('queues a tool proposal and returns its pin without the input', async () => {
    const propose = vi.fn(async () =>
      proposal({
        runKind: 'tool',
        botID: '',
        prompt: '',
        toolID: 'tool-1',
        toolVersion: 4,
        toolInput: { path: 'README.md' }
      })
    )
    const tools = buildScheduleTools(fakeProposals({ propose }))

    const payload = await call(tools, 'propose', {
      name: 'Digest',
      cron: '0 9 * * *',
      reason: 'Run the digest as a tool.',
      runKind: 'tool',
      toolID: 'tool-1',
      toolInput: { path: 'README.md' }
    })

    expect(propose).toHaveBeenCalledWith(
      expect.objectContaining({
        runKind: 'tool',
        toolID: 'tool-1',
        toolInput: { path: 'README.md' },
        prompt: undefined
      })
    )
    expect(payload).toMatchObject({
      runKind: 'tool',
      toolID: 'tool-1',
      toolVersion: 4,
      botID: ''
    })
    expect(JSON.stringify(payload)).not.toContain('README.md')
  })

  it('passes the optional report, project and session settings through', async () => {
    const propose = vi.fn(async () => proposal({ reportMode: 'message', reportSessionID: 'ses_2' }))
    const tools = buildScheduleTools(fakeProposals({ propose }))

    await call(tools, 'propose', {
      ...VALID,
      projectID: 'proj-1',
      reportSessionID: 'ses_2',
      reportMode: 'message',
      sessionRotationDays: 7,
      sessionRetention: 5,
      botID: 'bot-2'
    })

    expect(propose).toHaveBeenCalledWith(
      expect.objectContaining({
        projectID: 'proj-1',
        reportSessionID: 'ses_2',
        reportMode: 'message',
        sessionRotationDays: 7,
        sessionRetention: 5,
        botID: 'bot-2'
      })
    )
  })

  it('refuses a bad cron before the queue is asked', async () => {
    const propose = vi.fn(async () => proposal())
    const tools = buildScheduleTools(fakeProposals({ propose }))

    await expect(call(tools, 'propose', { ...VALID, cron: 'nope' })).rejects.toThrow(
      'invalid_input:'
    )
    await expect(call(tools, 'propose', { ...VALID, cron: '0 9 * * * 1' })).rejects.toThrow(
      'invalid_input:'
    )
    expect(propose).not.toHaveBeenCalled()
  })

  it('refuses a missing name, cron or reason', async () => {
    const tools = buildScheduleTools(fakeProposals())

    await expect(call(tools, 'propose', { ...VALID, name: '' })).rejects.toThrow('invalid_input:')
    await expect(call(tools, 'propose', { ...VALID, reason: '   ' })).rejects.toThrow(
      'invalid_input:'
    )
  })

  it('maps a queue refusal to invalid_input without a stack trace', async () => {
    const thrower = async (): Promise<ScheduleProposal> => {
      throw new Error('Agent not found')
    }
    const tools = buildScheduleTools({ propose: thrower })

    await expect(call(tools, 'propose')).rejects.toThrow('invalid_input: Agent not found')
  })

  it('reports a non-Error throw as failed', async () => {
    const tools = buildScheduleTools({ propose: () => Promise.reject('queue offline') })

    await expect(call(tools, 'propose')).rejects.toThrow('failed: queue offline')
  })
})

describe('ScheduleBridge', () => {
  it('registers the propose tool under the schedules name', async () => {
    const clientMcp = vi.fn<
      (
        name: string,
        tools: ClientMcpTool[],
        directory: string
      ) => Promise<{ close(): Promise<void> }>
    >(async () => ({ close: async () => {} }))
    const bridge = new ScheduleBridge(fakeProposals(), { clientMcp } as unknown as OpenCodePort)

    await bridge.ensure(ROOT)

    const [name, tools] = clientMcp.mock.calls[0]
    expect(name).toBe('schedules')
    expect(tools.map((tool) => tool.name)).toEqual(['propose'])
  })
})
