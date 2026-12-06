import type { ClientMcpToolResult } from '@opencode/client/mcp'
import type {
  ToolCheck,
  ToolDetail,
  ToolMatch,
  ToolProposalSummary,
  ToolRunResult,
  ToolUsage
} from '../../shared/tool-types'

/** The failure codes a bridge caller can recover from. */
export type BridgeFailure = 'not_found' | 'ambiguous' | 'invalid_input' | 'timeout' | 'failed'

/** Characters of a row name before it is shortened; the id stays exact. */
const NAME_CHARS = 60

/** Characters of the one-line summary a row carries. */
const SUMMARY_CHARS = 140

/** Tags a row shows; the manifest keeps the full list. */
const ROW_TAGS = 3

/** Candidates a check hands back beside its best match. */
const CHECK_ROWS = 3

/** Characters of entry code `describe` returns when it is asked for. */
const CODE_CHARS = 8_000

/** Bytes of stdout a run returns before it is cut. */
const STDOUT_BYTES = 8 * 1024

/** Bytes of stderr a run returns before it is cut. */
const STDERR_BYTES = 2 * 1024

/** Marks text that was cut; appended at most once. */
const MARKER = '\n…[truncated]'

/** The fields every candidate row shares, whatever call produced it. */
interface BaseRow {
  id: string
  name: string
  summary: string
  category: string
  tags: string[]
  version: number
}

/** One search row: a candidate plus when it was last used and its score. */
interface SearchRow extends BaseRow {
  lastUsed: string | null
  score: number
}

/** The bounded answer to one search. */
interface SearchPayload {
  tools: SearchRow[]
  count: number
  truncated: boolean
}

/** The contract fields a description carries; no hash, paths or author. */
interface DescribedTool {
  id: string
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolDetail['manifest']['runtime']
  inputs: ToolDetail['manifest']['inputs']
  output: ToolDetail['manifest']['output']
  dependencies: string[]
  secrets: string[]
  version: number
}

/** What `describe` returns, with code only when it was asked for. */
interface DescriptionPayload {
  tool: DescribedTool
  usage: ToolUsage | null
  code?: string
  codeBytes?: number
}

/** The bounded answer to one run: streams are cut, never re-fetched. */
interface RunPayload {
  ok: boolean
  exit: number | null
  ms: number
  timedOut: boolean
  stdout: string
  stderr: string
  truncated: boolean
  stdoutBytes: number
  stderrBytes: number
}

/** What `check` returns: a verdict, its best candidate and taxonomy hints. */
interface CheckPayload {
  verdict: ToolCheck['verdict']
  score: number
  best: BaseRow | null
  matches: BaseRow[]
  suggestedCategory: ToolCheck['suggestedCategory']
  suggestedTags: string[]
}

/** What `propose` returns: where the proposal is queued, never its code. */
interface ProposePayload {
  proposalID: string
  status: 'pending_confirmation'
  kind: ToolProposalSummary['kind']
  id: string
  nextVersion: number | null
  verdict: ToolProposalSummary['verdict']
  candidateID: string | null
}

/** UTF-8 size of a string, in bytes. */
function byteSize(text: string): number {
  return Buffer.byteLength(text, 'utf8')
}

/** The longest prefix that fits a byte budget without splitting a character. */
function cutBytes(text: string, max: number): string {
  const buffer = Buffer.from(text, 'utf8')
  return buffer
    .subarray(0, max)
    .toString('utf8')
    .replace(/\uFFFD+$/, '')
}

/** Cut text to a byte budget, reporting its full size and whether it was cut. */
function byBytes(text: string, max: number): { text: string; bytes: number; truncated: boolean } {
  const size = byteSize(text)
  if (size <= max) return { text, bytes: size, truncated: false }
  return { text: `${cutBytes(text, max)}${MARKER}`, bytes: size, truncated: true }
}

/** Cut text to a character budget, marking it once. */
function byChars(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false }
  return { text: `${text.slice(0, max)}${MARKER}`, truncated: true }
}

/** Collapse whitespace so a description fits on one line. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Collapse and shorten to a character budget, ending in an ellipsis when cut. */
function short(text: string, max: number): string {
  const line = oneLine(text)
  return line.length <= max ? line : `${line.slice(0, max - 1)}…`
}

/** Round a score to the two decimals the bridge reports. */
function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** The UTC day a timestamp fell on, or null when the tool never ran. */
function day(at: number | null | undefined): string | null {
  if (typeof at !== 'number' || !Number.isFinite(at)) return null
  return new Date(at).toISOString().slice(0, 10)
}

/** Project one ranked hit onto the fields every row shares. */
function baseRow(match: ToolMatch): BaseRow {
  return {
    id: match.summary.id,
    name: short(match.summary.name, NAME_CHARS),
    summary: short(match.summary.description, SUMMARY_CHARS),
    category: match.summary.category,
    tags: match.summary.tags.slice(0, ROW_TAGS),
    version: match.summary.version
  }
}

/** Project one ranked hit onto its search row. */
function searchRow(match: ToolMatch): SearchRow {
  return {
    ...baseRow(match),
    lastUsed: day(match.summary.usage?.lastUsedAt),
    score: round2(match.score)
  }
}

/** Shape ranked matches into brief rows; `truncated` means more may exist. */
export function searchPayload(matches: ToolMatch[], limit: number): SearchPayload {
  const tools = matches.slice(0, limit).map(searchRow)
  return { tools, count: tools.length, truncated: matches.length >= limit }
}

/** Shape a reuse check, keeping only the closest three candidates. */
export function checkPayload(check: ToolCheck): CheckPayload {
  const matches = check.matches.slice(0, CHECK_ROWS).map(baseRow)
  return {
    verdict: check.verdict,
    score: round2(check.score),
    best: matches[0] ?? null,
    matches,
    suggestedCategory: check.suggestedCategory,
    suggestedTags: check.suggestedTags
  }
}

/** Shape a queued proposal: the next version and verdict, without the code. */
export function proposePayload(proposal: ToolProposalSummary): ProposePayload {
  return {
    proposalID: proposal.id,
    status: 'pending_confirmation',
    kind: proposal.kind,
    id: proposal.toolID,
    nextVersion:
      proposal.kind === 'version' && proposal.baseVersion !== null
        ? proposal.baseVersion + 1
        : null,
    verdict: proposal.verdict,
    candidateID: proposal.candidateID
  }
}

/** Shape one tool for `describe`, capping code and never exposing its hash. */
export function describePayload(
  detail: ToolDetail,
  usage: ToolUsage | null,
  includeCode: boolean
): DescriptionPayload {
  const manifest = detail.manifest
  const payload: DescriptionPayload = {
    tool: {
      id: manifest.id,
      name: manifest.name,
      description: manifest.description,
      category: manifest.category,
      tags: manifest.tags,
      runtime: manifest.runtime,
      inputs: manifest.inputs,
      output: manifest.output,
      dependencies: manifest.dependencies,
      secrets: manifest.secrets,
      version: manifest.version
    },
    usage: usage === null ? null : { ...usage, avgDurationMs: Math.round(usage.avgDurationMs) }
  }
  if (!includeCode) return payload
  const code = byChars(detail.code, CODE_CHARS)
  payload.code = code.text
  if (code.truncated) payload.codeBytes = byteSize(detail.code)
  return payload
}

/** Shape one finished run, capping each stream and reporting its full size. */
export function runPayload(result: ToolRunResult): RunPayload {
  const stdout = byBytes(result.stdout, STDOUT_BYTES)
  const stderr = byBytes(result.stderr, STDERR_BYTES)
  return {
    ok: result.ok,
    exit: result.exitCode,
    ms: result.durationMs,
    timedOut: result.timedOut,
    stdout: stdout.text,
    stderr: stderr.text,
    truncated: result.truncated || stdout.truncated || stderr.truncated,
    stdoutBytes: stdout.bytes,
    stderrBytes: stderr.bytes
  }
}

/** The message of an unknown error, without a stack trace. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Wrap a payload as the single text part an MCP result carries. */
export function text(payload: unknown): ClientMcpToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(payload) }] }
}

/** A bridge failure whose message names the code first, so callers can branch. */
export function fail(code: BridgeFailure, message: string): Error {
  return new Error(`${code}: ${message}`)
}
