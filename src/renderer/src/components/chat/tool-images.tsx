import { label } from '../../../../shared/labels'
import type { ToolPart } from '../../../../shared/types'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import type { FileTarget } from '@/lib/file-url'
import { ImageGallery, type GalleryImage } from './image-gallery'
import { toolImageSrc } from './tool-image-src'

/** One image a tool returned, as the transcript carries it. */
type ToolImage = NonNullable<ToolPart['images']>[number]

/** The images this entry can show, each with the text that names it. */
function servableImages(images: ToolImage[], target: FileTarget | null): GalleryImage[] {
  return images.flatMap((image) => {
    const src = toolImageSrc(image.src, target)
    if (!src) return []
    return [{ src, alt: image.name?.trim() || label('chat.toolImage'), path: image.path }]
  })
}

/** The gallery itself, which needs the workspace to resolve relative sources. */
function ToolImageRow({ images }: { images: ToolImage[] }): React.JSX.Element | null {
  const target = useWorkspaceTarget()
  return <ImageGallery images={servableImages(images, target)} />
}

/**
 * When to use: show the images a tool produced inline in the transcript, so a
 * generator's output is visible without opening the file. Relative sources need
 * the session's workspace; until it is known only `data:` URIs are shown.
 */
export function ToolImages({ images }: { images?: ToolImage[] }): React.JSX.Element | null {
  if (!images || images.length === 0) return null
  return <ToolImageRow images={images} />
}
