import { z } from 'zod'

const target = z.union([
  z.object({ botID: z.string().min(1) }),
  z.object({ chatID: z.string().min(1) })
])

const attachID = z.string().min(1).max(100)

/** Validate a terminal workspace query. */
export const terminalTargetSchema = z.object({ target })

/** Validate creating a terminal tab in one workspace. */
export const terminalCreateSchema = z.object({
  target,
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
  attachID
})

/** Validate attaching a screen to an existing tab. */
export const terminalAttachSchema = z.object({
  id: z.string().min(1),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
  attachID
})

/** Validate a terminal-scoped input. */
export const terminalIDSchema = z.object({ id: z.string().min(1) })

/** Validate a tab rename. */
export const terminalRenameSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(48)
})

/** Validate restarting one shell on behalf of the current screen. */
export const terminalRestartSchema = z.object({
  id: z.string().min(1),
  attachID
})

/** Validate detaching this screen without disturbing a newer one. */
export const terminalDetachSchema = z.object({
  id: z.string().min(1),
  attachID
})

/** Validate a keypress or paste; bounded so one message cannot flood the pty. */
export const terminalInputSchema = z.object({
  id: z.string().min(1),
  data: z.string().max(64_000)
})

/** Validate a terminal resize. */
export const terminalResizeSchema = z.object({
  id: z.string().min(1),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300)
})
