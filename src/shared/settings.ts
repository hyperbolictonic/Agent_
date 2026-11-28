import { z } from 'zod'

/** Persisted per-user settings; module and agent overrides start empty. */
export interface Settings {
  version: number
  modules: Record<string, boolean>
  showOpenCodeAgents: boolean
  disabledAvatarPacks: string[]
  defaultAvatarPack?: string
  defaultAvatarBackground: string | null
}

/** Validate persisted user settings read from disk. */
export const settingsSchema = z.object({
  version: z.number().int().min(1),
  modules: z.record(z.string(), z.boolean()),
  showOpenCodeAgents: z.boolean().optional(),
  disabledAvatarPacks: z.array(z.string()).optional(),
  defaultAvatarPack: z.string().optional(),
  defaultAvatarBackground: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional()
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

/** Validate an avatar-pack enablement change. */
export const setAvatarPackSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean()
})

/** Validate a default avatar-pack change. */
export const setDefaultAvatarPackSchema = z.object({
  id: z.string().min(1)
})

/** Validate a default avatar-background change. */
export const setDefaultAvatarBackgroundSchema = z.object({
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
})

/** Inferred input for toggling a module. */
export type SetModuleInput = z.infer<typeof setModuleSchema>
/** Inferred input for toggling OpenCode-agent visibility. */
export type SetOpenCodeAgentsInput = z.infer<typeof setOpenCodeAgentsSchema>
/** Inferred input for toggling an avatar pack. */
export type SetAvatarPackInput = z.infer<typeof setAvatarPackSchema>
/** Inferred input for choosing the default avatar pack. */
export type SetDefaultAvatarPackInput = z.infer<typeof setDefaultAvatarPackSchema>
/** Inferred input for choosing the default avatar background. */
export type SetDefaultAvatarBackgroundInput = z.infer<typeof setDefaultAvatarBackgroundSchema>
