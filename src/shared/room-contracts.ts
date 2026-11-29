import { z } from 'zod'

const id = z.string().min(1)
const roomName = z.string().trim().min(1).max(60)

/** Validate a new room. */
export const createRoomSchema = z.object({
  teamID: id,
  name: roomName
})

/** Validate a room rename. */
export const updateRoomSchema = z.object({
  id,
  name: roomName
})

/** Validate a room-scoped request. */
export const roomIDSchema = z.object({ id })

/** Inferred input for opening a room. */
export type CreateRoomInput = z.infer<typeof createRoomSchema>
/** Inferred input for renaming a room. */
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>
