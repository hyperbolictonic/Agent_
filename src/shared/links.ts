import { z } from 'zod'

/** Validate a web link before handing it to the operating system. */
export const openExternalSchema = z.object({
  url: z
    .string()
    .trim()
    .max(2048)
    .refine((value) => {
      try {
        const { protocol } = new URL(value)
        return protocol === 'http:' || protocol === 'https:'
      } catch {
        return false
      }
    }, 'Only web links can open')
})
