import { z } from 'zod'

/**
 * The one proposal vocabulary both review queues share: a tool or a schedule
 * is proposed, listed, opened and decided with the same shapes. Each domain
 * aliases these under its own names, so the IPC schemas stay explicit.
 */

/** Where a proposal stands after review. */
export const proposalStatusSchema = z.enum(['pending', 'approved', 'rejected'])

/** The id an agent or the review UI uses to address one proposal. */
export const proposalIDField = z.string().trim().min(1).max(100)

/** The optional status filter for a proposal list. */
export const listProposalsSchema = z
  .object({ status: proposalStatusSchema.optional() })
  .optional()

/** One proposal id carried by a detail request. */
export const proposalIDSchema = z.object({ id: proposalIDField })

/** An approve or reject decision on one pending proposal. */
export const decideProposalSchema = z.object({
  id: proposalIDField,
  decision: z.enum(['approve', 'reject'])
})
