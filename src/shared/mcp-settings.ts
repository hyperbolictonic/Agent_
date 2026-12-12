import { z } from 'zod'
import { oauthSchema } from './oauth'

/** The fields a stored server and a to-be-added server share. */
const serverFields = {
  name: z.string().min(1),
  title: z.string().optional(),
  transport: z.enum(['local', 'remote']),
  command: z.string().min(1).optional(),
  url: z.string().min(1).optional(),
  environment: z.record(z.string(), z.string()).optional()
}

/** Validate one app-owned MCP server definition, including OAuth references. */
export const mcpServerConfigSchema = z.object({
  ...serverFields,
  enabled: z.boolean(),
  oauth: oauthSchema.optional(),
  headers: z.record(z.string(), z.string()).optional()
})

/** Validate an MCP server enablement change. */
export const setMcpServerEnabledSchema = z.object({
  name: z.string().min(1),
  enabled: z.boolean()
})

/** Validate an OpenCode-installed server's disable override. */
export const setMcpDiscoveredSchema = z.object({
  name: z.string().min(1),
  enabled: z.boolean()
})

/** Validate a new MCP server; a local one needs a command, a remote one a URL. */
export const addMcpServerSchema = z
  .object(serverFields)
  .refine((config) => config.transport !== 'local' || Boolean(config.command), {
    message: 'A local MCP server needs a command',
    path: ['command']
  })
  .refine((config) => config.transport !== 'remote' || Boolean(config.url), {
    message: 'A remote MCP server needs a URL',
    path: ['url']
  })

/** Validate one product chosen when applying a preset. */
export const presetSelectionSchema = z.object({
  name: z.string().min(1),
  /** Scopes for this product; omitted keeps the preset's scope. */
  scope: z.array(z.string().min(1)).optional()
})

/** Validate an MCP preset application, optionally limited to chosen products. */
export const applyMcpPresetSchema = z.object({
  id: z.string().min(1),
  selection: z.array(presetSelectionSchema).optional()
})

/** Validate an env-status query, optionally for one preset's servers. */
export const mcpEnvStatusSchema = z.object({
  presetID: z.string().min(1).optional()
})

/** Validate switching a shipped preset's members on or off. */
export const setMcpPresetEnabledSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean()
})

/** Validate storing one public client ID on a preset's members. */
export const setMcpClientIdSchema = z.object({
  id: z.string().min(1),
  clientId: z.string().trim().min(1)
})

/** The workspace reference every sign-in request carries. */
const workspaceRef = {
  botID: z.string().min(1).optional(),
  chatID: z.string().min(1).optional()
}

/** Exactly one of botID or chatID, the same rule the workspace directory needs. */
function inOneWorkspace(value: { botID?: string; chatID?: string }): boolean {
  return Boolean(value.botID) !== Boolean(value.chatID)
}

/** The sign-in attempt a status, completion or cancellation names. */
const attemptRef = {
  integrationID: z.string().min(1),
  attemptID: z.string().min(1)
}

/** Validate starting sign-in for one server in one workspace. */
export const mcpAuthStartSchema = z
  .object({
    ...workspaceRef,
    server: z.string().min(1)
  })
  .refine(inOneWorkspace, { message: 'Provide exactly one of botID or chatID' })

/** Validate a sign-in state query for one attempt. */
export const mcpAuthStatusSchema = z
  .object({
    ...workspaceRef,
    ...attemptRef
  })
  .refine(inOneWorkspace, { message: 'Provide exactly one of botID or chatID' })

/** Validate submitting the pasted code for one attempt. */
export const mcpAuthCompleteSchema = z
  .object({
    ...workspaceRef,
    ...attemptRef,
    code: z.string().min(1)
  })
  .refine(inOneWorkspace, { message: 'Provide exactly one of botID or chatID' })

/** Validate abandoning one attempt. */
export const mcpAuthCancelSchema = z
  .object({
    ...workspaceRef,
    ...attemptRef
  })
  .refine(inOneWorkspace, { message: 'Provide exactly one of botID or chatID' })

/**
 * Validate a brokered sign-in: the app runs the OAuth itself for a preset server,
 * because OpenCode's own flow cannot use a static redirect the provider demands.
 */
export const mcpBrokerAuthorizeSchema = z.object({
  name: z.string().min(1),
  presetID: z.string().min(1).optional()
})

/** Inferred input for toggling an app-owned MCP server. */
export type SetMcpServerEnabledInput = z.infer<typeof setMcpServerEnabledSchema>
/** Inferred input for toggling an OpenCode-installed MCP server. */
export type SetMcpDiscoveredInput = z.infer<typeof setMcpDiscoveredSchema>
/** Inferred input for adding an app-owned MCP server. */
export type AddMcpServerInput = z.infer<typeof addMcpServerSchema>
/** Inferred input for applying an MCP preset. */
export type ApplyMcpPresetInput = z.infer<typeof applyMcpPresetSchema>
