import { fileUrl, type FileTarget } from '@/lib/file-url'
import { safeUrl } from './safe-url'

/** What a reply image renders from, and the file behind it when there is one. */
export interface ReplyImage {
  /** The URL the gallery draws: a served workspace file, or an inline `data:` URI. */
  src: string
  /** The absolute file path, present only when the copy action can use it. */
  path?: string
}

/** A source with a scheme of its own is not a path into the workspace. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i

/** The separator the platform's file manager uses. */
function separator(): string {
  return typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent) ? '\\' : '/'
}

/**
 * The absolute path a workspace-relative source names, or undefined when it is
 * not a path a person could paste into a file manager: it climbs out of the
 * workspace (`..`), names no file, or the workspace folder is unknown.
 */
function copyPath(root: string, relative: string): string | undefined {
  const parts = relative.replace(/^\.\//, '').split(/[\\/]+/)
  if (parts.some((part) => part === '' || part === '..')) return undefined
  const folder = root.replace(/[\\/]+$/, '')
  return folder ? [folder, ...parts].join(separator()) : undefined
}

/**
 * When to use: resolve the image a reply wrote as markdown, or a tool returned.
 *
 * `safeUrl` keeps an inline `data:image/` or the app's `agent-file:` scheme and
 * drops a URL that must not be rendered. Anything left without a scheme is a
 * path relative to the session's workspace: it needs that workspace to be
 * served, and it also yields the absolute path the copy action uses, so an
 * agent's generated image can be pasted into a file manager. Null means there
 * is nothing to draw.
 */
export function resolveReplyImage(src: string, target: FileTarget | null): ReplyImage | null {
  const safe = safeUrl(src)
  if (!safe) return null
  if (SCHEME.test(safe)) return { src: safe }
  if (!target) return null
  const path = target.root ? copyPath(target.root, safe) : undefined
  return path ? { src: fileUrl(target, safe), path } : { src: fileUrl(target, safe) }
}
