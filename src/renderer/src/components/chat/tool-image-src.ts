import { fileUrl, type FileTarget } from '@/lib/file-url'

/**
 * The URL one tool image renders from.
 *
 * A `data:` URI is already displayable and passes through untouched. Anything
 * else is a path relative to the session's workspace, so it needs the workspace
 * the transcript belongs to; without one there is nothing to serve the file
 * from, and returning null keeps a broken image out of the transcript.
 */
export function toolImageSrc(src: string, target: FileTarget | null): string | null {
  if (src.startsWith('data:')) return src
  return target ? fileUrl(target, src) : null
}
