import type { ClientMcpTool, ClientMcpToolResult } from '@opencode/client/mcp'
import type { ProposeToolInput, ToolManifest } from '../../shared/tool-types'
import {
  type BridgeArgs,
  readOptionalEnum,
  readOptionalInteger,
  readOptionalString,
  readString
} from './bridge-args'
import {
  checkPayload,
  describePayload,
  fail,
  messageOf,
  proposePayload,
  runPayload,
  searchPayload,
  text
} from './bridge-format'
import type { ToolboxService } from './service'

/** The Toolbox reads, one run, one review queue the five bridge tools are built from. */
export type BridgeToolbox = Pick<
  ToolboxService,
  'search' | 'get' | 'list' | 'run' | 'check' | 'propose'
>

/** One tool call's arguments, as the MCP client sends them. */
type Args = BridgeArgs

/** Rows a search returns when the caller does not choose. */
const DEFAULT_ROWS = 5

/** Tags one search may filter by. */
const MAX_TAGS = 20

/** Characters of entry code a proposal may carry. */
const MAX_CODE = 200_000

/** The slug shape a proposed tool id must use. */
const TOOL_ID_RULE = /^[a-z0-9][a-z0-9-]{1,63}$/

/** Schema of `search`: a task, optional taxonomy filters and a row count. */
const SEARCH_INPUT = {
  type: 'object',
  properties: {
    query: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
      description: 'The job to find a tool for, in a few words.'
    },
    category: { type: 'string', description: 'Exact category id, e.g. image/transform.' },
    tags: {
      type: 'array',
      items: { type: 'string' },
      maxItems: MAX_TAGS,
      description: 'Tags a result must carry.'
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 10,
      description: 'Rows to return; defaults to 5.'
    }
  },
  required: ['query']
}

/** Schema of `describe`: a tool id and whether its code is wanted. */
const DESCRIBE_INPUT = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Tool id from search.' },
    includeCode: {
      type: 'boolean',
      description: 'Return the entry code, capped at 8000 characters.'
    }
  },
  required: ['id']
}

/** Schema of `run`: a tool id, its JSON input and an optional timeout. */
const RUN_INPUT = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Tool id from search.' },
    input: { type: 'object', description: 'JSON object matching the tool inputs.' },
    timeoutMs: {
      type: 'integer',
      minimum: 1_000,
      maximum: 300_000,
      description: 'Run timeout in milliseconds; defaults to 60000.'
    }
  },
  required: ['id']
}

/** Schema of `check`: the proposed tool's name, description and category. */
const CHECK_INPUT = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 120, description: 'Proposed tool name.' },
    description: {
      type: 'string',
      maxLength: 1_000,
      description: 'What the proposed tool should do.'
    },
    category: { type: 'string', description: 'Proposed category id, when one is chosen.' }
  },
  required: ['name']
}

/** Schema of `propose`: a new tool or a version, with its code and reason. */
const PROPOSE_INPUT = {
  type: 'object',
  properties: {
    kind: {
      type: 'string',
      enum: ['new', 'version'],
      description: 'Create a new tool or change the tool named by id.'
    },
    id: { type: 'string', description: 'A new slug, or the existing tool id for a version.' },
    name: { type: 'string', maxLength: 120, description: 'Display name; defaults on a version.' },
    description: {
      type: 'string',
      maxLength: 1_000,
      description: 'What the tool does; defaults on a version.'
    },
    category: { type: 'string', maxLength: 120, description: 'One category id.' },
    tags: {
      type: 'array',
      items: { type: 'string' },
      maxItems: MAX_TAGS,
      description: 'Two to five specific tags.'
    },
    runtime: { type: 'string', enum: ['node', 'shell'], description: 'Entry runtime.' },
    entry: { type: 'string', maxLength: 120, description: 'Entry file name, e.g. run.mjs.' },
    code: { type: 'string', maxLength: MAX_CODE, description: 'The entry code a reviewer reads.' },
    inputs: { type: 'object', description: 'JSON-schema object for the tool input.' },
    output: { type: 'string', enum: ['text', 'json'], description: 'Output shape.' },
    reason: {
      type: 'string',
      maxLength: 1_000,
      description: 'Why this tool is needed; shown to the reviewer.'
    }
  },
  required: ['kind', 'id']
}

/** Read an optional boolean argument. */
function readOptionalBoolean(args: Args, key: string): boolean | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'boolean') throw fail('invalid_input', `"${key}" must be a boolean.`)
  return value
}

/** Read an optional tag list, dropping blanks and refusing a noisy one. */
function readOptionalTags(args: Args): string[] | undefined {
  const value = args.tags
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value) || value.length > MAX_TAGS) {
    throw fail('invalid_input', `"tags" must be an array of at most ${MAX_TAGS} strings.`)
  }
  if (!value.every((tag) => typeof tag === 'string')) {
    throw fail('invalid_input', '"tags" must be an array of strings.')
  }
  return value.map((tag) => tag.trim()).filter(Boolean)
}

/** Read an optional plain-object argument for a tool's input. */
function readOptionalObject(args: Args, key: string): Record<string, unknown> | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw fail('invalid_input', `"${key}" must be a JSON object.`)
  }
  return value as Record<string, unknown>
}

/** Read a proposal's inputs object; the service checks its JSON-schema shape. */
function readOptionalInputs(args: Args): ToolManifest['inputs'] | undefined {
  return readOptionalObject(args, 'inputs') as ToolManifest['inputs'] | undefined
}

/** Read proposal code as written: never trimmed, capped at the contract limit. */
function readOptionalCode(args: Args): string | undefined {
  const value = args.code
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw fail('invalid_input', '"code" must be a string.')
  if (value.length > MAX_CODE) {
    throw fail('invalid_input', `"code" must be at most ${MAX_CODE} characters.`)
  }
  return value
}

/** Read the proposal kind, refusing anything but new or version. */
function readKind(args: Args): ProposeToolInput['kind'] {
  const value = args.kind
  if (value !== 'new' && value !== 'version') {
    throw fail('invalid_input', '"kind" must be "new" or "version".')
  }
  return value
}

/** Read a proposed tool id and refuse anything that is not a slug. */
function readToolID(args: Args): string {
  const id = readString(args, 'id', 64)
  if (!TOOL_ID_RULE.test(id)) {
    throw fail('invalid_input', '"id" must be a lowercase slug of 2-64 letters, digits or dashes.')
  }
  return id
}

/** Rank tools for a task and return brief rows only. */
async function searchToolsFor(toolbox: BridgeToolbox, args: Args): Promise<ClientMcpToolResult> {
  const query = readString(args, 'query', 500)
  const category = readOptionalString(args, 'category', 120)
  const tags = readOptionalTags(args)
  const limit = readOptionalInteger(args, 'limit', 1, 10) ?? DEFAULT_ROWS
  const matches = await toolbox.search({ query, category, tags, limit })
  return text(searchPayload(matches, limit))
}

/** Read one tool's contract, adding code only when it was asked for. */
async function describeTool(toolbox: BridgeToolbox, args: Args): Promise<ClientMcpToolResult> {
  const id = readString(args, 'id', 64)
  const includeCode = readOptionalBoolean(args, 'includeCode') ?? false
  const detail = await toolbox.get(id)
  if (!detail) throw fail('not_found', `No tool with id "${id}".`)
  const listed = await toolbox.list({ includeArchived: true })
  const usage = listed.find((row) => row.id === id)?.usage ?? null
  return text(describePayload(detail, usage, includeCode))
}

/** Execute one tool and return its bounded streams. */
async function runTool(toolbox: BridgeToolbox, args: Args): Promise<ClientMcpToolResult> {
  const id = readString(args, 'id', 64)
  const input = readOptionalObject(args, 'input')
  const timeoutMs = readOptionalInteger(args, 'timeoutMs', 1_000, 300_000)
  const detail = await toolbox.get(id)
  if (!detail) throw fail('not_found', `No tool with id "${id}".`)
  try {
    return text(runPayload(await toolbox.run({ id, input, timeoutMs })))
  } catch (error) {
    throw fail('failed', messageOf(error))
  }
}

/** Judge a proposed tool and return the verdict with taxonomy hints. */
async function checkProposal(toolbox: BridgeToolbox, args: Args): Promise<ClientMcpToolResult> {
  const name = readString(args, 'name', 120)
  const description = readOptionalString(args, 'description', 1_000)
  const category = readOptionalString(args, 'category', 120)
  return text(checkPayload(await toolbox.check({ name, description, category })))
}

/** Queue a proposal for review, recording the calling session but never the code. */
async function proposeTool(
  toolbox: BridgeToolbox,
  args: Args,
  ctx: { sessionID?: string }
): Promise<ClientMcpToolResult> {
  const input: ProposeToolInput = {
    kind: readKind(args),
    id: readToolID(args),
    name: readOptionalString(args, 'name', 120),
    description: readOptionalString(args, 'description', 1_000),
    category: readOptionalString(args, 'category', 120),
    tags: readOptionalTags(args),
    runtime: readOptionalEnum(args, 'runtime', ['node', 'shell'] as const),
    entry: readOptionalString(args, 'entry', 120),
    code: readOptionalCode(args),
    inputs: readOptionalInputs(args),
    output: readOptionalEnum(args, 'output', ['text', 'json'] as const),
    reason: readOptionalString(args, 'reason', 1_000),
    sessionID: ctx.sessionID
  }
  return text(proposePayload(await toolbox.propose(input)))
}

/** The five Toolbox tools, each with one job and a bounded response. */
export function buildBridgeTools(toolbox: BridgeToolbox): ClientMcpTool[] {
  return [
    {
      name: 'search',
      description: 'Find reusable local tools for a task. Returns brief rows, not code.',
      inputSchema: SEARCH_INPUT,
      handler: (args) => searchToolsFor(toolbox, args)
    },
    {
      name: 'describe',
      description: "Read one tool's inputs, output and usage. Code only with includeCode.",
      inputSchema: DESCRIBE_INPUT,
      handler: (args) => describeTool(toolbox, args)
    },
    {
      name: 'run',
      description: 'Run one tool with a JSON object input. Output is capped.',
      inputSchema: RUN_INPUT,
      handler: (args) => runTool(toolbox, args)
    },
    {
      name: 'check',
      description:
        'Check whether a tool already exists before creating one; suggests category and tags.',
      inputSchema: CHECK_INPUT,
      handler: (args) => checkProposal(toolbox, args)
    },
    {
      name: 'propose',
      description:
        'Propose a new tool or a new version for the user to review. Nothing is created until approved.',
      inputSchema: PROPOSE_INPUT,
      handler: (args, ctx) => proposeTool(toolbox, args, ctx)
    }
  ]
}
