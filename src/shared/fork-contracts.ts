import { z } from 'zod'
import type { SessionForkMode } from './fork-types'

/** Every way a fork can be prepared; the enum is checked against the type. */
const FORK_MODES = ['history', 'briefing'] as const satisfies readonly SessionForkMode[]

/** Validate a request to copy a session into an independently running fork. */
export const createForkSchema = z.object({
  sessionID: z.string().min(1),
  /** `briefing` compacts the copy before the caller receives it. */
  mode: z.enum(FORK_MODES)
})

/** Validate a fork id whose source link is being removed. */
export const forgetForkSchema = z.object({
  forkID: z.string().min(1)
})

/** Inferred input for creating a fork. */
export type CreateForkInput = z.infer<typeof createForkSchema>
/** Inferred input for forgetting a fork's source link. */
export type ForgetForkInput = z.infer<typeof forgetForkSchema>
