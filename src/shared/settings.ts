import { z } from 'zod'

/** Persisted per-user settings; module and agent overrides start empty. */
export interface Settings {
  version: number
  modules: Record<string, boolean>
  showOpenCodeAgents: boolean
}

/** Validate persisted user settings read from disk. */
export const settingsSchema = z.object({
  version: z.number().int().min(1),
  modules: z.record(z.string(), z.boolean()),
  showOpenCodeAgents: z.boolean().optional()
})

/** Validate a module enablement change. */
export const setModuleSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean()
})

/** Validate the OpenCode-agent visibility change. */
export const setOpenCodeAgentsSchema = z.object({
  enabled: z.boolean()
})

/** Inferred input for toggling a module. */
export type SetModuleInput = z.infer<typeof setModuleSchema>
/** Inferred input for toggling OpenCode-agent visibility. */
export type SetOpenCodeAgentsInput = z.infer<typeof setOpenCodeAgentsSchema>
