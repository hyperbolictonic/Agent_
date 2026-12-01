import { z } from 'zod'

/** Validate a provider/model reference at the IPC boundary. */
export const modelRefSchema = z.object({
  providerID: z.string().min(1),
  id: z.string().min(1),
  variant: z.string().optional()
})

/** Validate a new bot name and optional standing instructions. */
export const createBotSchema = z.object({
  name: z.string().trim().min(1).max(60),
  instructions: z.string().trim().max(8000).optional()
})

/** Validate an agent profile update. */
export const updateBotSchema = z.object({
  botID: z.string().min(1),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  avatar: z
    .object({
      kind: z.literal('icon'),
      pack: z.string().min(1),
      role: z.string().min(1)
    })
    .nullable()
    .optional(),
  avatarBackground: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  profile: z
    .object({
      roleID: z.string().min(1).optional(),
      freeModel: modelRefSchema.nullable().optional(),
      paidModel: modelRefSchema.nullable().optional(),
      skillIDs: z.array(z.string().min(1)).optional(),
      description: z.string().max(300).optional(),
      persona: z.string().max(4000).optional(),
      method: z.string().max(4000).optional(),
      output: z.string().max(4000).optional(),
      steps: z.number().int().min(1).max(50).nullable().optional()
    })
    .optional()
})

/** Validate a session creation request. */
export const createSessionSchema = z.object({
  botID: z.string().min(1),
  title: z.string().trim().max(120).optional(),
  agent: z.string().min(1).optional(),
  spendMode: z.enum(['free', 'paid']).optional()
})

/** Validate a session-scoped IPC input. */
export const sessionIDSchema = z.object({
  sessionID: z.string().min(1)
})

/** Validate a bot-scoped IPC input. */
export const botIDSchema = z.object({
  botID: z.string().min(1)
})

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

/** Validate a prompt before it reaches the agent. */
export const promptSchema = z.object({
  sessionID: z.string().min(1),
  text: z.string().trim().min(1),
  /** `queue` waits for a working session; `steer` redirects it. */
  delivery: z.enum(['queue', 'steer']).optional()
})

/** Validate a session model switch. */
export const setModelSchema = z.object({
  sessionID: z.string().min(1),
  model: modelRefSchema
})

/** Validate a session agent switch. */
export const setAgentSchema = z.object({
  sessionID: z.string().min(1),
  agent: z.string().min(1)
})

/** Validate a session rename request. */
export const renameSessionSchema = z.object({
  sessionID: z.string().min(1),
  title: z.string().trim().min(1).max(120)
})

/** Validate an approval decision. */
export const permissionReplySchema = z.object({
  sessionID: z.string().min(1),
  requestID: z.string().min(1),
  decision: z.enum(['once', 'always', 'reject'])
})

/** Inferred input for creating a bot. */
export type CreateBotInput = z.infer<typeof createBotSchema>
/** Inferred input for updating an agent profile. */
export type UpdateBotInput = z.infer<typeof updateBotSchema>
/** Inferred input for creating a session. */
export type CreateSessionInput = z.infer<typeof createSessionSchema>
/** Inferred input for sending a prompt. */
export type PromptInput = z.infer<typeof promptSchema>
/** Inferred input for switching a session model. */
export type SetModelInput = z.infer<typeof setModelSchema>
/** Inferred input for switching a session agent. */
export type SetAgentInput = z.infer<typeof setAgentSchema>
/** Inferred input for renaming a session. */
export type RenameSessionInput = z.infer<typeof renameSessionSchema>
/** Inferred input for replying to a permission request. */
export type PermissionReplyInput = z.infer<typeof permissionReplySchema>
