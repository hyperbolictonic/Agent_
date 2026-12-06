import { randomUUID } from 'node:crypto'
import type {
  CreateToolInput,
  DecideToolProposalInput,
  ProposeToolInput,
  ToolManifest,
  ToolProposal,
  ToolProposalSummary,
  ToolRuntime,
  UpdateToolInput
} from '../../shared/tool-types'
import type { ToolCatalog } from './catalog'
import { checkTool } from './check'
import { assertEntryRuntime, assertToolID } from './manifest'
import type { ToolStore } from './store'
import { normaliseTags } from './taxonomy'

/** The inputs a proposal gets when it declares none. */
const EMPTY_INPUTS: ToolManifest['inputs'] = { type: 'object', required: [], properties: {} }

/** Matches the create/update contract and the bridge schema. */
const MAX_CODE = 200_000

/** The proposal fields that map one-to-one onto a manifest. */
interface ProposalFields {
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolRuntime
  entry: string
  inputs: ToolManifest['inputs']
  output: ToolManifest['output']
}

/** A validated proposal draft, before the reuse check and storage id exist. */
interface ProposalDraft {
  baseVersion: number | null
  fields: ProposalFields
  code: string
}

/** One refusal the reviewer or bridge can act on, with a stable code. */
function invalid(message: string): Error {
  return new Error(`invalid_input: ${message}`)
}

/** The message of an unknown error, without a stack trace. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Refuse a tool id that is not a slug, reporting it as invalid input. */
function assertSlug(id: string): void {
  try {
    assertToolID(id)
  } catch (error) {
    throw invalid(messageOf(error))
  }
}

/** Refuse an entry whose extension disagrees with the runtime. */
function assertEntry(entry: string, runtime: ToolRuntime): void {
  try {
    assertEntryRuntime(entry, runtime)
  } catch (error) {
    throw invalid(messageOf(error))
  }
}

/** Read a required non-empty string within a character budget. */
function requiredString(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string') throw invalid(`"${field}" is required`)
  const text = value.trim()
  if (!text) throw invalid(`"${field}" is required`)
  if (text.length > max) throw invalid(`"${field}" must be at most ${max} characters`)
  return text
}

/** Read an optional non-empty string within a character budget. */
function optionalString(value: unknown, field: string, max: number): string | undefined {
  if (value === undefined || value === null) return undefined
  return requiredString(value, field, max)
}

/** Read a runtime, falling back to the current manifest's value on a version. */
function readRuntime(value: unknown, fallback: ToolRuntime | null): ToolRuntime {
  const runtime = value ?? fallback
  if (runtime !== 'node' && runtime !== 'shell') {
    throw invalid('"runtime" must be "node" or "shell"')
  }
  return runtime
}

/** Read an output shape, defaulting to text for a new tool. */
function readOutput(value: unknown, fallback: ToolManifest['output']): ToolManifest['output'] {
  const output = value ?? fallback
  if (output !== 'text' && output !== 'json') {
    throw invalid('"output" must be "text" or "json"')
  }
  return output
}

/** Read, normalise and bound a tag list, keeping the current tags on a version. */
function readTags(value: unknown, fallback: string[]): string[] {
  if (value === undefined) return fallback
  if (!Array.isArray(value) || value.length > 20) {
    throw invalid('"tags" must be an array of at most 20 strings')
  }
  if (!value.every((tag) => typeof tag === 'string' && tag.trim().length <= 40)) {
    throw invalid('"tags" must be an array of strings of at most 40 characters')
  }
  return normaliseTags(value as string[])
}

/** Check that an inputs object has the shape the manifest reader relies on. */
function readInputs(value: unknown, fallback: ToolManifest['inputs']): ToolManifest['inputs'] {
  if (value === undefined) return fallback
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalid('"inputs" must be a JSON object')
  }
  const inputs = value as Partial<ToolManifest['inputs']>
  const properties = inputs.properties
  if (
    inputs.type !== 'object' ||
    !Array.isArray(inputs.required) ||
    !inputs.required.every((key) => typeof key === 'string') ||
    !properties ||
    typeof properties !== 'object' ||
    Array.isArray(properties)
  ) {
    throw invalid('"inputs" must declare type "object", a required list and properties')
  }
  return inputs as ToolManifest['inputs']
}

/** Read code, using the current entry when a version omits it. */
function readCode(value: unknown, fallback: string | null): string {
  if (value === undefined) {
    if (fallback === null) throw invalid('"code" is required')
    return fallback
  }
  if (typeof value !== 'string' || !value.trim()) {
    throw invalid('"code" must be a non-empty string')
  }
  if (value.length > MAX_CODE) {
    throw invalid(`"code" must be at most ${MAX_CODE} characters`)
  }
  return value
}

/** Whether a merged draft would leave the current manifest unchanged. */
function sameFields(fields: ProposalFields, current: ToolManifest): boolean {
  return (
    JSON.stringify(fields) ===
    JSON.stringify({
      name: current.name,
      description: current.description,
      category: current.category,
      tags: current.tags,
      runtime: current.runtime,
      entry: current.entry,
      inputs: current.inputs,
      output: current.output
    })
  )
}

/** Project a full proposal onto its list row, replacing code with its size. */
function summarise(proposal: ToolProposal): ToolProposalSummary {
  const { code, ...rest } = proposal
  return { ...rest, codeBytes: Buffer.byteLength(code, 'utf8') }
}

/** The manifest fields an approved proposal writes, shared by create and update. */
function manifestInput(
  proposal: ToolProposal
): Pick<
  CreateToolInput,
  | 'id'
  | 'name'
  | 'description'
  | 'category'
  | 'tags'
  | 'runtime'
  | 'entry'
  | 'code'
  | 'inputs'
  | 'output'
> {
  return {
    id: proposal.toolID,
    name: proposal.name,
    description: proposal.description,
    category: proposal.category,
    tags: proposal.tags,
    runtime: proposal.runtime,
    entry: proposal.entry,
    code: proposal.code,
    inputs: proposal.inputs,
    output: proposal.output
  }
}

/**
 * The stored review queue for agent-authored tools. A proposal never creates or
 * changes a tool; `decideProposal` is the only write path, and it delegates to
 * the facade's create/update so approval runs the same gate as the UI.
 */
export abstract class ToolProposals {
  constructor(
    protected readonly store: ToolStore,
    protected readonly catalog: ToolCatalog,
    protected readonly now: () => number
  ) {}

  /** Write a new tool at version 1; implemented by the facade's create path. */
  protected abstract create(input: CreateToolInput): Promise<ToolManifest>

  /** Save a new version; implemented by the facade's update path. */
  protected abstract update(input: UpdateToolInput): Promise<ToolManifest>

  /** Store a proposal without touching the toolbox, returning its code-free row. */
  async propose(input: ProposeToolInput): Promise<ToolProposalSummary> {
    if (input.kind !== 'new' && input.kind !== 'version') {
      throw invalid('"kind" must be "new" or "version"')
    }
    assertSlug(input.id)
    const draft = input.kind === 'new' ? await this.newDraft(input) : await this.versionDraft(input)
    const check = checkTool(
      draft.fields.name,
      draft.fields.description,
      await this.store.manifests()
    )
    const proposal: ToolProposal = {
      id: `prop_${randomUUID()}`,
      kind: input.kind,
      toolID: input.id,
      baseVersion: draft.baseVersion,
      ...draft.fields,
      code: draft.code,
      reason: optionalString(input.reason, 'reason', 1_000) ?? null,
      verdict: check.verdict,
      candidateID: check.matches[0]?.summary.id ?? null,
      score: check.score,
      sessionID: optionalString(input.sessionID, 'sessionID', 200) ?? null,
      createdAt: this.now(),
      status: 'pending',
      decidedAt: null
    }
    this.catalog.insertProposal(proposal)
    return summarise(proposal)
  }

  /** Proposals newest first; the review UI asks for pending ones by default. */
  async proposals(status: ToolProposal['status'] = 'pending'): Promise<ToolProposalSummary[]> {
    return this.catalog.proposals(status)
  }

  /** One proposal with its code, or null when the id is unknown. */
  async proposal(id: string): Promise<ToolProposal | null> {
    return this.catalog.proposal(id)
  }

  /** Approve through create/update, or reject; a failed write leaves it pending. */
  async decideProposal(input: DecideToolProposalInput): Promise<ToolManifest | null> {
    const proposal = this.catalog.proposal(input.id)
    if (!proposal) throw invalid(`proposal "${input.id}" was not found`)
    if (proposal.status !== 'pending') throw invalid('proposal already decided')
    if (input.decision === 'reject') {
      this.catalog.setProposalStatus(proposal.id, 'rejected', this.now())
      return null
    }
    const manifest = await this.apply(proposal)
    this.catalog.setProposalStatus(proposal.id, 'approved', this.now())
    return manifest
  }

  /** Build a new tool's draft, refusing an id that is already taken. */
  private async newDraft(input: ProposeToolInput): Promise<ProposalDraft> {
    if (await this.store.get(input.id)) {
      throw invalid(`tool "${input.id}" exists; propose a version instead`)
    }
    const runtime = readRuntime(input.runtime, null)
    const entry = requiredString(input.entry, 'entry', 120)
    assertEntry(entry, runtime)
    return {
      baseVersion: null,
      fields: {
        name: requiredString(input.name, 'name', 120),
        description: requiredString(input.description, 'description', 1_000),
        category: requiredString(input.category, 'category', 80),
        tags: readTags(input.tags, []),
        runtime,
        entry,
        inputs: readInputs(input.inputs, EMPTY_INPUTS),
        output: readOutput(input.output, 'text')
      },
      code: readCode(input.code, null)
    }
  }

  /** Merge a version proposal over the current manifest, refusing a no-op. */
  private async versionDraft(input: ProposeToolInput): Promise<ProposalDraft> {
    const current = await this.store.get(input.id)
    if (!current) throw invalid(`tool "${input.id}" does not exist; propose a new tool instead`)
    const runtime = readRuntime(input.runtime, current.runtime)
    const fields: ProposalFields = {
      name: optionalString(input.name, 'name', 120) ?? current.name,
      description: optionalString(input.description, 'description', 1_000) ?? current.description,
      category: optionalString(input.category, 'category', 80) ?? current.category,
      tags: readTags(input.tags, current.tags),
      runtime,
      entry: optionalString(input.entry, 'entry', 120) ?? current.entry,
      inputs: readInputs(input.inputs, current.inputs),
      output: readOutput(input.output, current.output)
    }
    assertEntry(fields.entry, runtime)
    const code =
      input.code === undefined ? await this.store.readCode(input.id) : readCode(input.code, null)
    if (input.code === undefined && sameFields(fields, current)) {
      throw invalid('version proposal changes nothing')
    }
    return { baseVersion: current.version, fields, code }
  }

  /** Write an approved proposal through the facade's existing create/update path. */
  private async apply(proposal: ToolProposal): Promise<ToolManifest> {
    const check = checkTool(proposal.name, proposal.description, await this.store.manifests())
    if (proposal.kind === 'new') {
      const needsOverride = check.verdict === 'reuse' || check.verdict === 'ambiguous'
      return this.create({
        ...manifestInput(proposal),
        createdBy: proposal.sessionID ? { sessionID: proposal.sessionID } : undefined,
        override: needsOverride
          ? {
              reason: proposal.reason ?? 'Approved tool proposal',
              candidateID: proposal.candidateID ?? undefined
            }
          : undefined
      })
    }
    return this.update(manifestInput(proposal))
  }
}
