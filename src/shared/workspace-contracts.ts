import { z } from 'zod'

/** Validate a workspace listing request for one agent or one chat. */
export const workspaceListSchema = z
  .object({
    botID: z.string().min(1).optional(),
    chatID: z.string().min(1).optional(),
    path: z.string().optional()
  })
  .refine((value) => Boolean(value.botID) !== Boolean(value.chatID), {
    message: 'Provide exactly one of botID or chatID'
  })

/** A workspace-relative path: no drive, no root, no `..` segment. */
const relativePathSchema = z
  .string()
  .min(1)
  .refine((value) => !/^(?:[a-zA-Z]:[\\/]|\\\\|[/\\])/.test(value), {
    message: 'Path must be workspace-relative'
  })
  .refine((value) => !value.split(/[/\\]/).includes('..'), {
    message: 'Path must not traverse outside the workspace'
  })

/** Validate an OS-action or metadata request for one workspace path. */
export const workspacePathSchema = z
  .object({
    botID: z.string().min(1).optional(),
    chatID: z.string().min(1).optional(),
    path: relativePathSchema
  })
  .refine((value) => Boolean(value.botID) !== Boolean(value.chatID), {
    message: 'Provide exactly one of botID or chatID'
  })
