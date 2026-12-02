import { z } from 'zod'

/** Validate a handoff brief before it is written into a project. */
export const handoffBriefSchema = z.object({
  directory: z.string().trim().min(1).max(1024),
  content: z.string().trim().min(1).max(20000)
})

/** Inferred input for writing a handoff brief. */
export type HandoffBriefInput = z.infer<typeof handoffBriefSchema>
