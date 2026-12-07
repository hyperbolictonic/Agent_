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

/** Validate an MCP preset application. */
export const applyMcpPresetSchema = z.object({
  id: z.string().min(1)
})

/** Inferred input for toggling an app-owned MCP server. */
export type SetMcpServerEnabledInput = z.infer<typeof setMcpServerEnabledSchema>
/** Inferred input for toggling an OpenCode-installed MCP server. */
export type SetMcpDiscoveredInput = z.infer<typeof setMcpDiscoveredSchema>
/** Inferred input for adding an app-owned MCP server. */
export type AddMcpServerInput = z.infer<typeof addMcpServerSchema>
/** Inferred input for applying an MCP preset. */
export type ApplyMcpPresetInput = z.infer<typeof applyMcpPresetSchema>
