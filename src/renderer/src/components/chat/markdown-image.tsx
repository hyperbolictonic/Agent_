import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { ImageGallery } from './image-gallery'
import { resolveReplyImage } from './reply-image'

/** The props react-markdown hands an element; only these two are used. */
type MarkdownImageProps = React.ComponentProps<'img'> & { node?: unknown }

/**
 * When to use: render an image a reply wrote as markdown. A relative path points
 * into the session's workspace, so it is resolved to `agent-file://`; an inline
 * `data:` or an `agent-file:` URL is used as it stands. Without a known
 * workspace a relative path renders nothing rather than a broken frame. The
 * image is one gallery item, so prose keeps its spacing, the image still opens
 * at full size, and its path can be copied.
 */
export function MarkdownImage({ src, alt }: MarkdownImageProps): React.JSX.Element | null {
  const target = useWorkspaceTarget()
  const image = resolveReplyImage(src ?? '', target)
  if (!image) return null
  return (
    <div className="my-2">
      <ImageGallery images={[{ ...image, alt: alt ?? '' }]} />
    </div>
  )
}
