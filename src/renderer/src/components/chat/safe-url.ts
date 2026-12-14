/** Schemes a reply may point an image or link at. */
const ALLOWED = /^(https?|mailto|tel|agent-file):/i

/**
 * Keep a URL from a reply, or drop it.
 *
 * `agent-file:` is the app's own workspace scheme, so a file a reply names can be
 * shown; `data:image/` carries an image the model returned inline. Everything
 * else without a scheme counts as a relative path, which the caller resolves
 * against the workspace. A `javascript:` or `file:` URL is dropped rather than
 * rendered, which is the same rule react-markdown applies by default.
 */
export function safeUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^data:image\//i.test(trimmed)) return trimmed
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return ALLOWED.test(trimmed) ? trimmed : ''
  return trimmed
}
