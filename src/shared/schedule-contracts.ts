import { z } from 'zod'

/** A five-field cron expression; the main scheduler validates it further. */
export const scheduleCronSchema = z.string().trim().min(1).max(100)

/** Validate a new schedule before it reaches the registry. */
export const createScheduleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  botID: z.string().min(1),
  projectID: z.string().min(1).nullable().optional(),
  reportSessionID: z.string().min(1).nullable().optional(),
  reportMode: z.enum(['notify', 'message', 'none']).optional(),
  sessionRotationDays: z.number().int().min(0).max(365).nullable().optional(),
  sessionRetention: z.number().int().min(0).max(20).optional(),
  prompt: z.string().trim().min(1).max(20_000),
  cron: scheduleCronSchema,
  enabled: z.boolean().optional()
})

/** Validate a schedule change; at least one field should differ. */
export const updateScheduleSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  botID: z.string().min(1).optional(),
  projectID: z.string().min(1).nullable().optional(),
  reportSessionID: z.string().min(1).nullable().optional(),
  reportMode: z.enum(['notify', 'message', 'none']).optional(),
  sessionRotationDays: z.number().int().min(0).max(365).nullable().optional(),
  sessionRetention: z.number().int().min(0).max(20).optional(),
  prompt: z.string().trim().min(1).max(20_000).optional(),
  cron: scheduleCronSchema.optional(),
  enabled: z.boolean().optional()
})

/** Validate a pre-save cost estimate for an unsaved schedule. */
export const estimateScheduleSchema = z.object({
  botID: z.string().min(1),
  prompt: z.string().trim().min(1).max(20_000),
  cron: scheduleCronSchema,
  reportMode: z.enum(['notify', 'message', 'none']).optional()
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
