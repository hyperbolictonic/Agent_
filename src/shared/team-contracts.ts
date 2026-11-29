import { z } from 'zod'

/** One invited member of a team, sent from the renderer. */
export const teamMemberSchema = z.object({
  kind: z.enum(['agent', 'opencode']),
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80)
})

/** Validate a new team and its roster. */
export const createTeamSchema = z.object({
  name: z.string().trim().min(1).max(60),
  brief: z.string().trim().max(4000).optional(),
  members: z.array(teamMemberSchema).max(12).optional()
})

/** Validate a team edit; absent fields are unchanged. */
export const updateTeamSchema = z.object({
  teamID: z.string().min(1),
  name: z.string().trim().min(1).max(60).optional(),
  brief: z.string().trim().max(4000).optional(),
  members: z.array(teamMemberSchema).max(12).optional()
})

/** Validate a team-scoped request. */
export const teamIDSchema = z.object({ id: z.string().min(1) })

/** Inferred input for creating a team. */
export type CreateTeamInput = z.infer<typeof createTeamSchema>
/** Inferred input for editing a team. */
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>
