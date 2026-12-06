import { z } from 'zod'

/** The two execution runtimes a tool manifest may declare. */
export const toolRuntimeSchema = z.enum(['node', 'shell'])

/** Validate the JSON-schema object a tool uses to describe its inputs. */
export const toolInputsSchema = z.object({
  type: z.literal('object'),
  required: z.array(z.string().trim().min(1).max(80)).max(50),
  properties: z.record(
    z.string().trim().min(1).max(80),
    z.object({
      type: z.enum(['string', 'integer', 'number', 'boolean']),
      description: z.string().trim().max(500).optional(),
      enum: z.array(z.string().max(200)).max(100).optional()
    })
  )
})

/** The slug rule every tool id must satisfy, in requests and on disk. */
const toolIDField = z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/, 'id must be a lowercase slug')

/** Metadata fields shared by create and update, before update makes them optional. */
const toolMetadataFields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1_000),
  category: z.string().trim().min(1).max(80),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  runtime: toolRuntimeSchema,
  entry: z.string().trim().min(1).max(120)
}

/** The manifest metadata made optional, shared by update and propose. */
const optionalMetadataFields = {
  name: toolMetadataFields.name.optional(),
  description: toolMetadataFields.description.optional(),
  category: toolMetadataFields.category.optional(),
  tags: toolMetadataFields.tags.optional(),
  runtime: toolMetadataFields.runtime.optional(),
  entry: toolMetadataFields.entry.optional()
}

/** The code, inputs and output fields a change or proposal may omit. */
const optionalManifestFields = {
  code: z.string().max(200_000).optional(),
  inputs: toolInputsSchema.optional(),
  output: z.enum(['text', 'json']).optional()
}

/** Validate a new tool request before the store writes any files. */
export const createToolInputSchema = z.object({
  id: toolIDField,
  ...toolMetadataFields,
  code: z.string().max(200_000),
  inputs: toolInputsSchema.optional(),
  output: z.enum(['text', 'json']).optional(),
  createdBy: z
    .object({
      botID: z.string().min(1).optional(),
      sessionID: z.string().min(1).optional()
    })
    .optional(),
  override: z
    .object({
      reason: z.string().trim().min(1).max(500),
      candidateID: toolIDField.optional()
    })
    .optional()
})

/** Validate a change to an existing tool; omitted fields keep their value. */
export const updateToolInputSchema = z.object({
  id: toolIDField,
  ...optionalMetadataFields,
  ...optionalManifestFields
})

/** Validate a run request; the runner clamps the timeout to its own range. */
export const runToolInputSchema = z.object({
  id: toolIDField,
  input: z.unknown().optional(),
  cwd: z.string().trim().min(1).max(4_096).optional(),
  timeoutMs: z.number().int().positive().max(3_600_000).optional()
})

/** Validate a tool identifier carried by archive, restore and detail requests. */
export const toolIDSchema = z.object({ id: toolIDField })

/** Validate the list filter that may include archived tools. */
export const listToolsSchema = z.object({ includeArchived: z.boolean().optional() }).optional()

/** Validate a discovery query and its optional taxonomy filters. */
export const searchToolsInputSchema = z.object({
  query: z.string().trim().max(500),
  category: z.string().trim().min(1).max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  includeArchived: z.boolean().optional(),
  limit: z.number().int().min(1).max(50).optional()
})

/** Validate a reuse check for a proposed tool's name and description. */
export const checkToolInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1_000).optional(),
  category: z.string().trim().min(1).max(80).optional()
})

/** A stored proposal's review state. */
export const toolProposalStatusSchema = z.enum(['pending', 'approved', 'rejected'])

/** The id an agent or the review UI uses to address one proposal. */
const proposalIDField = z.string().trim().min(1).max(100)

/** Validate an agent's proposal; a version merges whatever fields it omits. */
export const proposeToolInputSchema = z.object({
  kind: z.enum(['new', 'version']),
  id: toolIDField,
  ...optionalMetadataFields,
  ...optionalManifestFields,
  reason: z.string().trim().min(1).max(1_000).optional(),
  sessionID: z.string().trim().min(1).max(200).optional()
})

/** Validate the optional status filter for the proposal list. */
export const listToolProposalsSchema = z
  .object({ status: toolProposalStatusSchema.optional() })
  .optional()

/** Validate one proposal id carried by the detail request. */
export const toolProposalIDSchema = z.object({ id: proposalIDField })

/** Validate an approve/reject decision on one pending proposal. */
export const decideToolProposalSchema = z.object({
  id: proposalIDField,
  decision: z.enum(['approve', 'reject'])
})
