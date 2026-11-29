import { z } from 'zod'

const id = z.string().min(1)
const members = z.array(id)

/** Validate one ordered workflow stage. */
export const teamStageSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).optional()
})

const teamName = z.string().trim().min(1).max(60)

/** Editable team fields shared by create and update. */
const teamFields = {
  leaderID: id.nullable().optional(),
  memberIDs: members.optional(),
  instructions: z.string().max(8000).optional(),
  stages: z.array(teamStageSchema).min(1).max(12).optional()
}

/** Validate a new team. */
export const createTeamSchema = z.object({
  name: teamName,
  ...teamFields
})

/** Validate a team update. */
export const updateTeamSchema = z.object({
  id,
  name: teamName.optional(),
  ...teamFields
})

/** Validate a team-scoped request. */
export const teamIDSchema = z.object({ id })

const missionTitle = z.string().trim().min(1).max(80)
const missionGoal = z.string().trim().max(2000)

/** Validate a new mission. */
export const createMissionSchema = z.object({
  teamID: id,
  title: missionTitle,
  goal: missionGoal.optional()
})

/** Validate a mission update. */
export const updateMissionSchema = z.object({
  id,
  title: missionTitle.optional(),
  goal: missionGoal.optional(),
  status: z.enum(['active', 'done', 'archived']).optional()
})

/** Validate a mission-scoped request. */
export const missionIDSchema = z.object({ id })

const cardTitle = z.string().trim().min(1).max(120)
const cardDescription = z.string().max(4000)

/** Editable card fields shared by create and update. */
const cardFields = {
  description: cardDescription.optional(),
  assigneeID: id.nullable().optional(),
  blockedBy: members.optional()
}

/** Validate a new mission card. */
export const createCardSchema = z.object({
  missionID: id,
  title: cardTitle,
  stageID: id,
  ...cardFields
})

/** Validate a card update. */
export const updateCardSchema = z.object({
  missionID: id,
  cardID: id,
  title: cardTitle.optional(),
  stageID: id.optional(),
  ...cardFields,
  report: z.string().max(20000).optional()
})

/** Validate a card-scoped request. */
export const cardRequestSchema = z.object({
  missionID: id,
  cardID: id
})

/** Inferred inputs for team and mission mutations. */
export type CreateTeamInput = z.infer<typeof createTeamSchema>
/** Inferred input for a team update. */
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>
/** Inferred input for creating a mission. */
export type CreateMissionInput = z.infer<typeof createMissionSchema>
/** Inferred input for a mission update. */
export type UpdateMissionInput = z.infer<typeof updateMissionSchema>
/** Inferred input for creating a card. */
export type CreateCardInput = z.infer<typeof createCardSchema>
/** Inferred input for updating a card. */
export type UpdateCardInput = z.infer<typeof updateCardSchema>
