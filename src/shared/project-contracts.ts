import { z } from 'zod'
import { chatTeamRefSchema } from './chat-contracts'

/** Fields a project carries in both a create and an edit. */
const projectFields = {
  folder: z.string().trim().min(1).max(1024).optional(),
  brief: z.string().trim().max(4000).optional(),
  teams: z.array(chatTeamRefSchema).max(12).optional(),
  /** Agents attached to the project itself, needing no team. */
  agents: z.array(z.string().min(1)).max(24).optional()
}

/** Validate a new project; the folder must be absolute and exist. */
export const createProjectSchema = z
  .object({
    ...projectFields,
    name: z.string().trim().min(1).max(60),
    /** Create a new project folder under this existing parent. */
    newFolder: z.boolean().optional(),
    parent: z.string().trim().min(1).max(1024).optional()
  })
  .refine((value) => Boolean(value.folder) !== Boolean(value.newFolder), {
    message: 'Provide a folder or create a new one'
  })
  .refine((value) => !value.newFolder || Boolean(value.parent), {
    message: 'A new project folder needs a parent'
  })

/** Validate a project edit; absent fields are unchanged. */
export const updateProjectSchema = z.object({
  ...projectFields,
  projectID: z.string().min(1),
  name: z.string().trim().min(1).max(60).optional()
})

/** Validate moving a session into a project. */
export const moveSessionToProjectSchema = z.object({
  sessionID: z.string().min(1),
  projectID: z.string().min(1),
  teamID: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(200).optional()
})

/** Validate a project-scoped request. */
export const projectIDSchema = z.object({ id: z.string().min(1) })

/** Validate deleting a project and choosing what happens to its contents. */
export const removeProjectSchema = z.object({
  id: z.string().min(1),
  /** Delete the project's sessions instead of leaving them standalone. */
  deleteSessions: z.boolean().optional(),
  /** Delete the project's schedules instead of leaving them standalone. */
  deleteSchedules: z.boolean().optional()
})

/** Inferred input for creating a project. */
export type CreateProjectInput = z.infer<typeof createProjectSchema>
/** Inferred input for editing a project. */
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
/** Inferred input for deleting a project and its contents. */
export type RemoveProjectInput = z.infer<typeof removeProjectSchema>
/** Inferred input for moving a session into a project. */
export type MoveSessionToProjectInput = z.infer<typeof moveSessionToProjectSchema>
