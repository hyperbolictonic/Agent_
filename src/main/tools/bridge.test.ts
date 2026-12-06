import type { ClientMcpTool } from '@opencode/client/mcp'
import { join, resolve, sep } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type {
  ToolCheck,
  ToolDetail,
  ToolManifest,
  ToolMatch,
  ToolProposalSummary,
  ToolRunResult,
  ToolSummary
} from '../../shared/tool-types'
import type { CreateSessionRequest, OpenCodePort } from '../opencode/port'
import { withMcpBridges } from '../opencode/adapter/directory-bridge'
import { buildBridgeTools, type BridgeToolbox } from './bridge-tools'
import { ToolboxBridge } from './bridge'
import { toSummary } from './manifest'
import type { ToolboxService } from './service'

/** A fixed timestamp: 2026-12-05T12:00:00Z. */
const NOW = Date.UTC(2026, 11, 5, 12)

/** How long a failed registration waits before it retries. */
const RETRY_MS = 60_000

/** A manifest with only the fields the payloads read. */
function manifest(patch: Partial<ToolManifest> = {}): ToolManifest {
  return {
    id: 'image-resize',
    name: 'Resize an image',
    description: 'Resize one image to exact pixel dimensions.',
    category: 'image/transform',
    tags: ['resize', 'image', 'thumbnail', 'png'],
    runtime: 'node',
    entry: 'run.mjs',
    inputs: {
      type: 'object',
      required: ['path'],
      properties: { path: { type: 'string' } }
    },
    output: 'text',
    version: 3,
    hash: 'sha256:deadbeef',
    scope: 'global',
    dependencies: [],
    secrets: [],
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    ...patch
  }
}

/** One listed summary carrying the counters `describe` reports. */
const summary: ToolSummary = {
  ...toSummary(manifest()),
  usage: { calls: 4, successes: 3, failures: 1, lastUsedAt: NOW, avgDurationMs: 12 }
}

/** One ranked hit. */
const hit: ToolMatch = { summary, score: 0.76, reasons: ['tag:resize'] }

/** One stored tool plus its code. */
const detail: ToolDetail = { manifest: manifest(), code: "console.log('ok')\n" }

/** One finished run. */
const runResult: ToolRunResult = {
  toolID: 'image-resize',
  version: 3,
  hash: 'sha256:deadbeef',
  ok: true,
  exitCode: 0,
  timedOut: false,
  durationMs: 120,
  stdout: 'done\n',
  stderr: '',
  truncated: false,
  startedAt: NOW
}

/** One reuse check. */
const check: ToolCheck = {
  verdict: 'reuse',
  score: 0.76,
  matches: [hit],
  suggestedCategory: { id: 'image/transform', label: 'Image transform' },
  suggestedTags: ['resize']
}

/** One queued proposal, code-free like the bridge receives it. */
const proposal: ToolProposalSummary = {
  id: 'prop_1',
  kind: 'version',
  toolID: 'image-resize',
  baseVersion: 3,
  name: 'Resize an image',
  description: 'Resize one image to exact pixel dimensions.',
  category: 'image/transform',
  tags: ['resize', 'image'],
  runtime: 'node',
  entry: 'run.mjs',
  inputs: { type: 'object', required: [], properties: {} },
  output: 'text',
  reason: 'Handles thumbnails too',
  verdict: 'reuse',
  candidateID: 'image-resize',
  score: 0.76,
  sessionID: 'ses_1',
  createdAt: NOW,
  status: 'pending',
  decidedAt: null,
  codeBytes: 18
}

/** A Toolbox whose five calls answer with the fixtures above. */
function fakeToolbox(patch: Partial<BridgeToolbox> = {}): BridgeToolbox {
  return {
    search: async () => [hit],
    get: async () => detail,
    list: async () => [summary],
    run: async () => runResult,
    check: async () => check,
    propose: async () => proposal,
    ...patch
  }
}

/** Invoke one tool and parse its JSON payload, with an optional calling session. */
async function call(
  tools: ClientMcpTool[],
  name: string,
  args: Record<string, unknown> = {},
  ctx: { sessionID?: string } = {}
): Promise<Record<string, unknown>> {
  const entry = tools.find((tool) => tool.name === name)
  if (!entry) throw new Error(`Missing tool "${name}".`)
  const result = await entry.handler(args, ctx)
  const [part] = result.content
  if (part.type !== 'text') throw new Error('Expected text content.')
  return JSON.parse(part.text) as Record<string, unknown>
}

/** The fake workspace root, resolved so the test is separator-agnostic. */
const ROOT = resolve('ws')

/** A port that records registration per directory and the calls the wrapper delegates. */
function fakePort(options: { sessionDirectory?: (id: string) => Promise<string | null> } = {}): {
  port: OpenCodePort
  events: string[]
  handles: { close: () => Promise<void> }[]
  clientMcp: ReturnType<typeof vi.fn>
  sessionDirectory: ReturnType<typeof vi.fn>
} {
  const events: string[] = []
  const handles: { close: () => Promise<void> }[] = []
  const clientMcp = vi.fn(async (name: string, tools: ClientMcpTool[], directory: string) => {
    events.push(`register:${name}:${tools.length}:${directory}`)
    const handle = {
      close: vi.fn(async () => {
        events.push(`close:${directory}`)
      })
    }
    handles.push(handle)
    return handle
  })
  const sessionDirectory = vi.fn(options.sessionDirectory ?? (async (id: string) => join(ROOT, id)))
  const port = {
    clientMcp,
    sessionDirectory,
    createSession: async (input: CreateSessionRequest) => {
      events.push('createSession')
      return { id: 'ses_1', botID: input.botID, title: 'new', createdAt: NOW, updatedAt: NOW }
    },
    prompt: async () => {
      events.push('prompt')
    },
    moveSession: async () => {
      events.push('moveSession')
    },
    forkSession: async () => {
      events.push('forkSession')
      return { id: 'ses_child', title: 'child' }
    }
  } as unknown as OpenCodePort
  return { port, events, handles, clientMcp, sessionDirectory }
}

/** A bridge over the fake toolbox and one port. */
function bridgeFor(port: OpenCodePort, now?: () => number): ToolboxBridge {
  return new ToolboxBridge(fakeToolbox() as unknown as ToolboxService, port, now)
}

describe('buildBridgeTools', () => {
  it('exposes exactly five named tools with object schemas', () => {
    const tools = buildBridgeTools(fakeToolbox())

    expect(tools.map((tool) => tool.name)).toEqual([
      'search',
      'describe',
      'run',
      'check',
      'propose'
    ])
    for (const tool of tools) {
      expect(tool.description).toBeTruthy()
      expect(tool.inputSchema).toMatchObject({ type: 'object' })
    }
  })
})

describe('search', () => {
  it('returns brief rows and passes the default limit through', async () => {
    const search = vi.fn(async () => [hit])
    const tools = buildBridgeTools(fakeToolbox({ search }))

    const payload = await call(tools, 'search', { query: 'resize image' })

    expect(search).toHaveBeenCalledWith({
      query: 'resize image',
      category: undefined,
      tags: undefined,
      limit: 5
    })
    expect(payload.tools).toEqual([
      {
        id: 'image-resize',
        name: 'Resize an image',
        summary: 'Resize one image to exact pixel dimensions.',
        category: 'image/transform',
        tags: ['resize', 'image', 'thumbnail'],
        version: 3,
        lastUsed: '2026-12-05',
        score: 0.76
      }
    ])
    expect(payload.truncated).toBe(false)
    expect(JSON.stringify(payload)).not.toContain('"code"')
  })

  it('passes category, tags and a chosen limit', async () => {
    const search = vi.fn(async () => [])
    const tools = buildBridgeTools(fakeToolbox({ search }))

    await call(tools, 'search', {
      query: 'resize',
      category: 'image/transform',
      tags: ['resize', 'image'],
      limit: 3
    })

    expect(search).toHaveBeenCalledWith({
      query: 'resize',
      category: 'image/transform',
      tags: ['resize', 'image'],
      limit: 3
    })
  })

  it('refuses a missing, oversized or over-filtered query', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    await expect(call(tools, 'search')).rejects.toThrow('invalid_input:')
    await expect(call(tools, 'search', { query: 'x'.repeat(501) })).rejects.toThrow(
      'invalid_input:'
    )
    await expect(call(tools, 'search', { query: 'x', limit: 11 })).rejects.toThrow('invalid_input:')
    await expect(
      call(tools, 'search', { query: 'x', tags: Array.from({ length: 21 }, () => 't') })
    ).rejects.toThrow('invalid_input:')
  })
})

describe('describe', () => {
  it('returns the contract without code by default', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    const payload = await call(tools, 'describe', { id: 'image-resize' })

    expect(payload.tool).toMatchObject({ id: 'image-resize', version: 3 })
    expect(payload.usage).toMatchObject({ calls: 4 })
    expect(JSON.stringify(payload)).not.toContain('"code"')
  })

  it('returns code only when asked', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    const payload = await call(tools, 'describe', { id: 'image-resize', includeCode: true })

    expect(payload.code).toBe(detail.code)
  })

  it('reports a missing tool as not_found', async () => {
    const tools = buildBridgeTools(fakeToolbox({ get: async () => null }))

    await expect(call(tools, 'describe', { id: 'missing' })).rejects.toThrow('not_found:')
  })
})

describe('run', () => {
  it('returns the bounded streams', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    const payload = await call(tools, 'run', {
      id: 'image-resize',
      input: { path: 'a.png' },
      timeoutMs: 5_000
    })

    expect(payload).toMatchObject({ ok: true, exit: 0, ms: 120, stdout: 'done\n' })
    expect(JSON.stringify(payload)).not.toContain('"code"')
  })

  it('refuses a missing tool, a bad input and an out-of-range timeout', async () => {
    const tools = buildBridgeTools(fakeToolbox({ get: async () => null }))
    await expect(call(tools, 'run', { id: 'missing' })).rejects.toThrow('not_found:')

    const present = buildBridgeTools(fakeToolbox())
    await expect(call(present, 'run', { id: 'image-resize', input: 'text' })).rejects.toThrow(
      'invalid_input:'
    )
    await expect(call(present, 'run', { id: 'image-resize', timeoutMs: 500 })).rejects.toThrow(
      'invalid_input:'
    )
  })
})

describe('check', () => {
  it('returns the verdict with at most three candidates', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    const payload = await call(tools, 'check', { name: 'resize image' })

    expect(payload).toMatchObject({ verdict: 'reuse', score: 0.76 })
    expect(payload.matches).toHaveLength(1)
    expect(payload.suggestedCategory).toEqual({ id: 'image/transform', label: 'Image transform' })
    expect(JSON.stringify(payload)).not.toContain('"code"')
  })

  it('refuses an empty name', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    await expect(call(tools, 'check', { name: '  ' })).rejects.toThrow('invalid_input:')
  })
})

describe('propose', () => {
  it('passes the proposal and calling session, returning a tiny payload', async () => {
    const propose = vi.fn(async () => proposal)
    const tools = buildBridgeTools(fakeToolbox({ propose }))

    const payload = await call(
      tools,
      'propose',
      {
        kind: 'version',
        id: 'image-resize',
        description: 'Resize and crop an image.',
        reason: 'Adds a crop step',
        code: "console.log('ok')\n"
      },
      { sessionID: 'ses_1' }
    )

    expect(propose).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'version',
        id: 'image-resize',
        description: 'Resize and crop an image.',
        reason: 'Adds a crop step',
        code: "console.log('ok')\n",
        sessionID: 'ses_1'
      })
    )
    expect(payload).toEqual({
      proposalID: 'prop_1',
      status: 'pending_confirmation',
      kind: 'version',
      id: 'image-resize',
      nextVersion: 4,
      verdict: 'reuse',
      candidateID: 'image-resize'
    })
    expect(JSON.stringify(payload)).not.toContain('"code"')
  })

  it('reports a new proposal without a next version', async () => {
    const created: ToolProposalSummary = {
      ...proposal,
      kind: 'new',
      toolID: 'send-email',
      baseVersion: null,
      verdict: 'new',
      candidateID: null
    }
    const tools = buildBridgeTools(fakeToolbox({ propose: async () => created }))

    const payload = await call(tools, 'propose', { kind: 'new', id: 'send-email' })

    expect(payload).toMatchObject({
      kind: 'new',
      id: 'send-email',
      nextVersion: null,
      verdict: 'new'
    })
  })

  it('refuses an unknown kind or a non-slug id', async () => {
    const tools = buildBridgeTools(fakeToolbox())

    await expect(call(tools, 'propose', { kind: 'other', id: 'send-email' })).rejects.toThrow(
      'invalid_input:'
    )
    await expect(call(tools, 'propose', { kind: 'new', id: 'Not A Slug' })).rejects.toThrow(
      'invalid_input:'
    )
  })
})

describe('ToolboxBridge', () => {
  it('opens one socket per directory across concurrent calls and spellings', async () => {
    const { port, clientMcp } = fakePort()
    const bridge = bridgeFor(port)
    const spellings = [ROOT, `${ROOT}${sep}`]
    if (process.platform === 'win32') spellings.push(ROOT.toUpperCase())

    await Promise.all(spellings.map((directory) => bridge.ensure(directory)))

    expect(clientMcp).toHaveBeenCalledTimes(1)
  })

  it('opens a socket for each distinct directory', async () => {
    const { port, clientMcp } = fakePort()
    const bridge = bridgeFor(port)

    await bridge.ensure(ROOT)
    await bridge.ensure(join(ROOT, 'other'))

    expect(clientMcp).toHaveBeenCalledTimes(2)
  })

  it('closes every handle on shutdown', async () => {
    const { port, handles } = fakePort()
    const bridge = bridgeFor(port)
    await bridge.ensure(ROOT)
    await bridge.ensure(join(ROOT, 'other'))

    await bridge.close()

    expect(handles).toHaveLength(2)
    for (const handle of handles) expect(handle.close).toHaveBeenCalledTimes(1)
  })

  it('waits before retrying a failed directory, then delegates', async () => {
    let clock = 0
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const events: string[] = []
    const clientMcp = vi.fn(async () => {
      throw new Error('service offline')
    })
    const port = {
      clientMcp,
      createSession: async (input: CreateSessionRequest) => {
        events.push('createSession')
        return { id: 'ses_1', botID: input.botID, title: 'new', createdAt: NOW, updatedAt: NOW }
      },
      prompt: async () => {
        events.push('prompt')
      }
    } as unknown as OpenCodePort
    const bridge = bridgeFor(port, () => clock)
    const wrapped = withMcpBridges(port, [bridge])

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.prompt('ses_1', 'hello')
    expect(events).toEqual(['createSession', 'prompt'])
    expect(clientMcp).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(1)

    clock += RETRY_MS
    await wrapped.prompt('ses_1', 'again')
    expect(clientMcp).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledTimes(2)

    warn.mockRestore()
  })
})

describe('withMcpBridges', () => {
  it('registers the created session directory and caches it for the prompt', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = withMcpBridges(port, [bridgeFor(port)])

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.prompt('ses_1', 'hello')

    expect(events).toEqual([`register:toolbox:5:${ROOT}`, 'createSession', 'prompt'])
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('resolves an uncached session directory before prompting', async () => {
    const { port, events, sessionDirectory, clientMcp } = fakePort()
    const wrapped = withMcpBridges(port, [bridgeFor(port)])

    await wrapped.prompt('ses_9', 'hello')

    expect(sessionDirectory).toHaveBeenCalledWith('ses_9')
    expect(clientMcp).toHaveBeenCalledWith('toolbox', expect.any(Array), join(ROOT, 'ses_9'))
    expect(events).toEqual([`register:toolbox:5:${join(ROOT, 'ses_9')}`, 'prompt'])

    await wrapped.prompt('ses_9', 'again')
    expect(sessionDirectory).toHaveBeenCalledTimes(1)
  })

  it('still prompts when the session directory cannot be resolved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { port, events } = fakePort({
      sessionDirectory: async () => {
        throw new Error('service offline')
      }
    })
    const wrapped = withMcpBridges(port, [bridgeFor(port)])

    await wrapped.prompt('ses_1', 'hello')
    await wrapped.prompt('ses_1', 'again')

    expect(events).toEqual(['prompt', 'prompt'])
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('registers the new directory after a move', async () => {
    const { port, events, sessionDirectory } = fakePort()
    const wrapped = withMcpBridges(port, [bridgeFor(port)])
    const moved = join(ROOT, 'moved')

    await wrapped.moveSession('ses_1', moved)
    await wrapped.prompt('ses_1', 'hello')

    expect(events).toEqual(['moveSession', `register:toolbox:5:${moved}`, 'prompt'])
    expect(sessionDirectory).not.toHaveBeenCalled()
  })

  it('gives a forked session its parent directory', async () => {
    const { port, events, sessionDirectory, clientMcp } = fakePort()
    const wrapped = withMcpBridges(port, [bridgeFor(port)])

    await wrapped.createSession({ botID: 'bot-1', directory: ROOT })
    await wrapped.forkSession('ses_1')
    await wrapped.prompt('ses_child', 'hello')

    expect(events).toEqual([`register:toolbox:5:${ROOT}`, 'createSession', 'forkSession', 'prompt'])
    expect(clientMcp).toHaveBeenCalledTimes(1)
    expect(sessionDirectory).not.toHaveBeenCalled()
  })
})
