import { fileUrl, type FileTarget } from '@/lib/file-url'
import { safeUrl } from './safe-url'

/**
 * The URL one tool image renders from.
 *
 * The source goes through the same rule a markdown image does: `safeUrl` keeps
 * an inline `data:image/` or the app's `agent-file:` scheme and drops a URL that
 * has no business being rendered, such as `file:` or a non-image `data:` type a
 * tool could pair with an image mime. Anything left without a scheme is a path
 * relative to the session's workspace, so it needs that workspace; without one
 * there is nothing to serve the file from, and null keeps a broken image out of
 * the transcript.
 */
export function toolImageSrc(src: string, target: FileTarget | null): string | null {
  const safe = safeUrl(src)
  if (!safe) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(safe)) return safe
  return target ? fileUrl(target, safe) : null
}
