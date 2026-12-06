import { z } from 'zod'
import {
  decideProposalSchema,
  listProposalsSchema,
  proposalIDField,
  proposalIDSchema,
  proposalStatusSchema
} from './proposal-contracts'

/** A five-field cron expression; the main scheduler validates it further. */
export const scheduleCronSchema = z.string().trim().min(1).max(100)

/** Whether a schedule prompts an agent or executes a toolbox tool. */
export const scheduleRunKindSchema = z.enum(['agent', 'tool'])

/** Where a schedule points and how it reports, shared by writes and proposals. */
const scheduleTarget = {
  projectID: z.string().min(1).nullable().optional(),
  reportSessionID: z.string().min(1).nullable().optional(),
  reportMode: z.enum(['notify', 'message', 'none']).optional(),
  sessionRotationDays: z.number().int().min(0).max(365).nullable().optional(),
  sessionRetention: z.number().int().min(0).max(20).optional()
}

/** The tool half a schedule write and an agent proposal share. */
const scheduleToolSettings = {
  runKind: scheduleRunKindSchema.optional(),
  toolID: z.string().min(1).nullable().optional(),
  toolVersion: z.number().int().positive().nullable().optional(),
  toolInput: z.unknown().optional()
}

/** Fields a schedule keeps in both create and update, with one definition each. */
const scheduleSettings = {
  botID: z.string().min(1).optional(),
  ...scheduleToolSettings,
  ...scheduleTarget,
  prompt: z.string().trim().max(20_000).optional(),
  enabled: z.boolean().optional()
}

/** Validate a new schedule before it reaches the registry. */
export const createScheduleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  ...scheduleSettings,
  cron: scheduleCronSchema
})

/** Validate a schedule change; at least one field should differ. */
export const updateScheduleSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  ...scheduleSettings,
  cron: scheduleCronSchema.optional()
})

/** Validate a pre-save cost estimate for an unsaved schedule. */
export const estimateScheduleSchema = z.object({
  botID: z.string().min(1).optional(),
  prompt: z.string().trim().max(20_000).optional(),
  cron: scheduleCronSchema,
  reportMode: z.enum(['notify', 'message', 'none']).optional(),
  runKind: scheduleRunKindSchema.optional()
})

/** Validate a schedule identifier. */
export const scheduleIDSchema = z.object({ id: z.string().min(1) })

/** Validate deleting a schedule and whether its sessions go too. */
export const removeScheduleSchema = z.object({
  id: z.string().min(1),
  deleteSessions: z.boolean().optional()
})

/** Validate a request to mark a schedule's notifications read. */
export const scheduleReadSchema = z.object({ id: z.string().min(1) })

/** Validate a cron-preview request. */
export const scheduleNextSchema = z.object({ cron: scheduleCronSchema })

/** Where an agent's schedule request stands after review. */
export const scheduleProposalStatusSchema = proposalStatusSchema

/** Validate an agent's request to create a schedule before it is stored. */
export const proposeScheduleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  /** Required in agent mode; empty in tool mode, where the service checks it. */
  prompt: z.string().trim().max(20_000).optional(),
  cron: scheduleCronSchema,
  reason: z.string().trim().min(1).max(2_000),
  ...scheduleToolSettings,
  botID: z.string().min(1).optional(),
  ...scheduleTarget,
  sessionID: z.string().min(1).optional()
})

/** Validate a request to move a pending tool proposal onto the current version. */
export const repinScheduleProposalSchema = z.object({
  id: proposalIDField,
  toolVersion: z.number().int().positive()
})

/** Validate a proposal list request; pending is the default. */
export const listScheduleProposalsSchema = listProposalsSchema

/** Validate a schedule proposal identifier. */
export const scheduleProposalIDSchema = proposalIDSchema

/** Validate a reviewer's approve or reject decision on one proposal. */
export const decideScheduleProposalSchema = decideProposalSchema
