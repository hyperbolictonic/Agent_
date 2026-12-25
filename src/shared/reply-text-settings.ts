import { z } from 'zod'

/** Text size choices for the detail parts of an agent reply. */
export type ReplyTextSize = 'small' | 'medium' | 'large'

/** Which detail part of an agent reply a text-size preference applies to. */
export type ReplyTextTarget = 'thinking' | 'tools'

/** Validate one reply detail text-size preference stored on disk. */
export const replyTextSizeSchema = z.enum(['small', 'medium', 'large'])

/** Validate a change to one reply detail's text size. */
export const setReplyTextSizeSchema = z.object({
  target: z.enum(['thinking', 'tools']),
  size: replyTextSizeSchema
})
