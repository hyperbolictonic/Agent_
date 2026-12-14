import { fileUrl } from '@/lib/file-url'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { safeUrl } from './safe-url'

/** The props react-markdown hands an element; only these two are used. */
type MarkdownImageProps = React.ComponentProps<'img'> & { node?: unknown }

/** A workspace-relative source is anything without a scheme of its own. */
function isRelative(src: string): boolean {
  return !/^[a-z][a-z0-9+.-]*:/i.test(src)
}

/**
 * When to use: render an image a reply wrote as markdown. A relative path points
 * into the session's workspace, so it is resolved to `agent-file://`; an inline
 * `data:` or an `agent-file:` URL is used as it stands. Without a known
 * workspace a relative path renders nothing rather than a broken frame.
 */
export function MarkdownImage({ src, alt }: MarkdownImageProps): React.JSX.Element | null {
  const target = useWorkspaceTarget()
  const raw = safeUrl(src ?? '')
  if (!raw) return null
  if (isRelative(raw) && !target) return null
  const resolved = isRelative(raw) && target ? fileUrl(target, raw) : raw
  return (
    <img
      src={resolved}
      alt={alt ?? ''}
      title={alt ?? undefined}
      loading="lazy"
      draggable={false}
      className="my-2 max-h-80 max-w-full rounded-md border border-border object-contain"
    />
  )
}
