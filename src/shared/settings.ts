import { z } from 'zod'

/** Persisted per-user settings; module overrides start empty. */
export interface Settings {
  version: number
  modules: Record<string, boolean>
}

/** Validate persisted user settings read from disk. */
export const settingsSchema = z.object({
  version: z.number().int().min(1),
  modules: z.record(z.string(), z.boolean())
})

/** Validate a module enablement change. */
export const setModuleSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean()
})

/** Inferred input for toggling a module. */
export type SetModuleInput = z.infer<typeof setModuleSchema>
