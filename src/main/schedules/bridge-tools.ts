import type { ClientMcpTool, ClientMcpToolResult } from '@opencode/client/mcp'
import type { ProposeScheduleInput, ScheduleProposal } from '../../shared/schedule-proposal-types'
import type { ReportMode, ScheduleRunKind } from '../../shared/schedule-types'
import {
  type BridgeArgs,
  readOptionalEnum,
  readOptionalInteger,
  readOptionalObject,
  readOptionalString,
  readString
} from '../tools/bridge-args'
import { fail, messageOf, text } from '../tools/bridge-format'
import { assertCron, nextRunAfter } from './cron'
import type { ScheduleProposalService } from './proposals'

/** The queue the schedule bridge writes to: one proposal, nothing scheduled. */
export type ScheduleProposePort = Pick<ScheduleProposalService, 'propose'>

/** The report modes a proposed schedule may ask for. */
const REPORT_MODES: readonly ReportMode[] = ['notify', 'message', 'none']

/** The run kinds a proposal may ask for. */
const RUN_KINDS: readonly ScheduleRunKind[] = ['agent', 'tool']

/** Character budgets the tool contract and the review queue both enforce. */
const NAME_CHARS = 80
const PROMPT_CHARS = 20_000
const CRON_CHARS = 100
const REASON_CHARS = 2_000
const ID_CHARS = 200

/** Days between session rotations, and how many rotated sessions may be kept. */
const MAX_ROTATION_DAYS = 365
const MAX_RETENTION = 20

/** The largest tool version a proposal may name. */
const MAX_TOOL_VERSION = 1_000_000

/** Schema of `propose`: the job, its cadence, and why it is wanted. */
const PROPOSE_INPUT = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 1,
      maxLength: NAME_CHARS,
      description: 'Short name for the schedule, shown in the list.'
    },
    prompt: {
      type: 'string',
      maxLength: PROMPT_CHARS,
      description: 'The agent prompt each run sends; required in agent mode, omitted for a tool.'
    },
    runKind: {
      type: 'string',
      enum: RUN_KINDS,
      description: 'Prompt an agent (the default) or run a toolbox tool.'
    },
    toolID: {
      type: 'string',
      maxLength: ID_CHARS,
      description: 'Toolbox tool to run; required when runKind is tool.'
    },
    toolVersion: {
      type: 'integer',
      minimum: 1,
      maximum: MAX_TOOL_VERSION,
      description: 'Tool version to pin; omitted uses the current version.'
    },
    toolInput: {
      type: 'object',
      description: 'JSON object handed to the tool; tool mode only.'
    },
    cron: {
      type: 'string',
      minLength: 1,
      maxLength: CRON_CHARS,
      description: 'Five-field cron in local time, e.g. 0 9 * * 1 for Monday 9am.'
    },
    reason: {
      type: 'string',
      minLength: 1,
      maxLength: REASON_CHARS,
      description: 'Why this job is wanted; shown to the reviewer.'
    },
    projectID: { type: 'string', description: 'Project the schedule belongs to, when one applies.' },
    reportSessionID: {
      type: 'string',
      description: "Session that should receive each run's reply."
    },
    reportMode: {
      type: 'string',
      enum: REPORT_MODES,
      description: 'How a run reports back: notify quietly, post a message, or not at all.'
    },
    sessionRotationDays: {
      type: 'integer',
      minimum: 0,
      maximum: MAX_ROTATION_DAYS,
      description: '0 starts a fresh session every run; N rotates after N days.'
    },
    sessionRetention: {
      type: 'integer',
      minimum: 0,
      maximum: MAX_RETENTION,
      description: 'Rotated sessions to keep before the oldest are pruned.'
    },
    botID: {
      type: 'string',
      description: 'Agent to run; omitted infers it from the asking chat, then the only agent.'
    }
  },
  required: ['name', 'cron', 'reason']
}

/** What `propose` returns: where the request is queued, never its prompt or input. */
interface ProposePayload {
  proposalID: string
  status: 'pending_confirmation'
  name: string
  cron: string
  nextRunAt: number | null
  runKind: ScheduleRunKind
  botID: string
  toolID?: string
  toolVersion?: number | null
}

/** Read a cron the scheduler could actually run, refusing it as invalid input. */
function readCron(args: BridgeArgs): string {
  const cron = readString(args, 'cron', CRON_CHARS)
  try {
    assertCron(cron)
  } catch (error) {
    throw fail('invalid_input', messageOf(error))
  }
  return cron
}

/** The request the review queue reads, recording the session that asked. */
function readProposal(args: BridgeArgs, sessionID?: string): ProposeScheduleInput {
  return {
    name: readString(args, 'name', NAME_CHARS),
    prompt: readOptionalString(args, 'prompt', PROMPT_CHARS),
    cron: readCron(args),
    reason: readString(args, 'reason', REASON_CHARS),
    runKind: readOptionalEnum(args, 'runKind', RUN_KINDS),
    toolID: readOptionalString(args, 'toolID', ID_CHARS),
    toolVersion: readOptionalInteger(args, 'toolVersion', 1, MAX_TOOL_VERSION),
    toolInput: readOptionalObject(args, 'toolInput'),
    projectID: readOptionalString(args, 'projectID', ID_CHARS),
    reportSessionID: readOptionalString(args, 'reportSessionID', ID_CHARS),
    reportMode: readOptionalEnum(args, 'reportMode', REPORT_MODES),
    sessionRotationDays: readOptionalInteger(args, 'sessionRotationDays', 0, MAX_ROTATION_DAYS),
    sessionRetention: readOptionalInteger(args, 'sessionRetention', 0, MAX_RETENTION),
    botID: readOptionalString(args, 'botID', ID_CHARS),
    sessionID
  }
}

/** Queue one proposal for review and report only where it now sits. */
async function proposeSchedule(
  proposals: ScheduleProposePort,
  args: BridgeArgs,
  ctx: { sessionID?: string }
): Promise<ClientMcpToolResult> {
  const input = readProposal(args, ctx.sessionID)
  let proposal: ScheduleProposal
  try {
    proposal = await proposals.propose(input)
  } catch (error) {
    // The queue refuses a bad request with a plain Error, so its message is the
    // caller's to fix; anything else thrown is an internal fault, not bad input.
    throw error instanceof Error
      ? fail('invalid_input', messageOf(error))
      : fail('failed', messageOf(error))
  }
  const payload: ProposePayload = {
    proposalID: proposal.id,
    status: 'pending_confirmation',
    name: proposal.name,
    cron: proposal.cron,
    nextRunAt: nextRunAfter(proposal.cron, Date.now()),
    runKind: proposal.runKind,
    botID: proposal.botID,
    ...(proposal.runKind === 'tool'
      ? { toolID: proposal.toolID ?? undefined, toolVersion: proposal.toolVersion }
      : {})
  }
  return text(payload)
}

/** The one schedule tool: queue a recurring agent or tool job for approval. */
export function buildScheduleTools(proposals: ScheduleProposePort): ClientMcpTool[] {
  return [
    {
      name: 'propose',
      description:
        'Propose a recurring agent or tool schedule for the user to review. Nothing is created until approved.',
      inputSchema: PROPOSE_INPUT,
      handler: (args, ctx) => proposeSchedule(proposals, args, ctx)
    }
  ]
}
