import { z } from 'zod'
import { modelRefSchema } from './contracts'
import { mcpServerConfigSchema } from './mcp-settings'
import {
  replyHighlightSchema,
  replyTextSizeSchema,
  type ReplyHighlight,
  type ReplyTextSize
} from './reply-text-settings'
import type { ModelRef } from './types'
import type { SpendMode } from './spend'
import type { McpServerConfig } from './mcp'

/** The terminal ANSI palette: the muted default or the vivid alternative. */
export type TerminalPalette = 'pastel' | 'vivid'

/** Persisted per-user settings; module and agent overrides start empty. */
export interface Settings {
  version: number
  modules: Record<string, boolean>
  showOpenCodeAgents: boolean
  disabledAvatarPacks: string[]
  defaultAvatarPack?: string
  defaultAvatarBackground: string | null
  defaultFreeModel?: ModelRef
  defaultPaidModel?: ModelRef
  defaultSpendMode: SpendMode
  /** Parent folder for new agent and chat workspaces; absent means Documents/<app name>. */
  workspaceRoot?: string
  /** Where generated images belong; absent means the default beside the workspace folders. */
  imagesRoot?: string
  /** Terminal ANSI palette; absent means the pastel default. */
  terminalPalette?: TerminalPalette
  /** Size of the Thinking header and notes in agent replies; absent means small. */
  thinkingTextSize?: ReplyTextSize
  /** Size of tool rows, drawers and their output in agent replies; absent means small. */
  toolTextSize?: ReplyTextSize
  /** Highlight colour for reply structure; absent means grey. */
  replyHighlight?: ReplyHighlight
  /** Keep the app and its scheduler alive in the tray when the window closes. */
  keepRunningInTray?: boolean
  /** Show the Toolbox shortcut in the far-left nav; the Toolbox stays in Settings. */
  toolboxShortcut?: boolean
  /** Every MCP server the app owns, enabled or not; absent means none. */
  mcpServers: McpServerConfig[]
  /** OpenCode-installed servers the app disables through a workspace override. */
  mcpDisabled: string[]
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
    .optional(),
  defaultFreeModel: modelRefSchema.optional(),
  defaultPaidModel: modelRefSchema.optional(),
  defaultSpendMode: z.enum(['free', 'paid']).optional(),
  workspaceRoot: z.string().trim().min(1).max(1024).optional(),
  imagesRoot: z.string().trim().min(1).max(1024).optional(),
  terminalPalette: z.enum(['pastel', 'vivid']).optional(),
  thinkingTextSize: replyTextSizeSchema.optional(),
  toolTextSize: replyTextSizeSchema.optional(),
  replyHighlight: replyHighlightSchema.optional(),
  keepRunningInTray: z.boolean().optional(),
  toolboxShortcut: z.boolean().optional(),
  mcpServers: z.array(mcpServerConfigSchema).optional(),
  mcpDisabled: z.array(z.string().min(1)).optional()
})

/** Validate a module enablement change. */
export const setModuleSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean()
})

/** Validate a preference that is one on/off switch. */
export const setEnabledSchema = z.object({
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

/** Validate a change to the global model defaults. */
export const setAgentDefaultsSchema = z.object({
  freeModel: modelRefSchema.nullable().optional(),
  paidModel: modelRefSchema.nullable().optional(),
  spendMode: z.enum(['free', 'paid']).optional()
})

/** Validate a change to the workspace parent folder; null restores the default. */
export const setWorkspaceRootSchema = z.object({
  root: z.string().trim().min(1).max(1024).nullable()
})

/** Validate a change to the images folder; null restores the default. */
export const setImagesRootSchema = z.object({
  root: z.string().trim().min(1).max(1024).nullable()
})

/** Validate a terminal palette change. */
export const setTerminalPaletteSchema = z.object({
  palette: z.enum(['pastel', 'vivid'])
})

/** Inferred input for toggling a module. */
export type SetModuleInput = z.infer<typeof setModuleSchema>
/** Inferred input for toggling a boolean preference. */
export type SetOpenCodeAgentsInput = z.infer<typeof setEnabledSchema>
/** Inferred input for toggling an avatar pack. */
export type SetAvatarPackInput = z.infer<typeof setAvatarPackSchema>
/** Inferred input for choosing the default avatar pack. */
export type SetDefaultAvatarPackInput = z.infer<typeof setDefaultAvatarPackSchema>
/** Inferred input for choosing the default avatar background. */
export type SetDefaultAvatarBackgroundInput = z.infer<typeof setDefaultAvatarBackgroundSchema>
/** Inferred input for changing the global model defaults. */
export type SetAgentDefaultsInput = z.infer<typeof setAgentDefaultsSchema>
/** Inferred input for changing the workspace parent folder. */
export type SetWorkspaceRootInput = z.infer<typeof setWorkspaceRootSchema>
/** Inferred input for changing the terminal palette. */
export type SetTerminalPaletteInput = z.infer<typeof setTerminalPaletteSchema>
