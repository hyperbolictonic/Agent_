import { z } from 'zod'

/** Validate one role tool permission. */
export const toolPermissionSchema = z.enum(['allow', 'ask', 'deny'])

/** Validate a role's tool policy. */
export const roleToolPolicySchema = z.record(z.string(), toolPermissionSchema)

/** Validate a new role. */
export const createRoleSchema = z.object({
  name: z.string().trim().min(1).max(60),
  summary: z.string().trim().max(240).optional(),
  iconRole: z.string().min(1),
  instructions: z.string().max(8000).optional(),
  toolPolicy: roleToolPolicySchema.optional()
})

/** Validate a role update. */
export const updateRoleSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60).optional(),
  summary: z.string().trim().max(240).optional(),
  iconRole: z.string().min(1).optional(),
  instructions: z.string().max(8000).optional(),
  toolPolicy: roleToolPolicySchema.optional()
})

/** Validate a role-scoped request. */
export const roleIDSchema = z.object({
  id: z.string().min(1)
})

/** Inferred input for creating a role. */
export type CreateRoleInput = z.infer<typeof createRoleSchema>
/** Inferred input for updating a role. */
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>
