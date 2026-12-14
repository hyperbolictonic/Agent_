import { label } from '../../../../shared/labels'
import type { ToolPart } from '../../../../shared/types'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { Row } from '@/components/common'
import type { FileTarget } from '@/lib/file-url'
import { toolImageSrc } from './tool-image-src'

/** One image a tool returned, as the transcript carries it. */
type ToolImage = NonNullable<ToolPart['images']>[number]

/** One image in its frame. The name a tool gave it is its only caption. */
function ToolImageFrame({ src, alt }: { src: string; alt: string }): React.JSX.Element {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-muted/20">
      <img
        src={src}
        alt={alt}
        title={alt}
        loading="lazy"
        draggable={false}
        className="max-h-40 max-w-full object-contain"
      />
    </div>
  )
}

/** The images this entry can show, each with the text that names it. */
function servableImages(
  images: ToolImage[],
  target: FileTarget | null
): { src: string; alt: string }[] {
  return images.flatMap((image) => {
    const src = toolImageSrc(image.src, target)
    if (!src) return []
    return [{ src, alt: image.name?.trim() || label('chat.toolImage') }]
  })
}

/** The row itself, which needs the workspace to resolve relative sources. */
function ToolImageRow({ images }: { images: ToolImage[] }): React.JSX.Element | null {
  const target = useWorkspaceTarget()
  const shown = servableImages(images, target)
  if (shown.length === 0) return null
  return (
    <Row wrap className="items-start">
      {shown.map((image, index) => (
        <ToolImageFrame key={index} src={image.src} alt={image.alt} />
      ))}
    </Row>
  )
}

/**
 * The images a tool produced, shown inline in the transcript so a generator's
 * output is visible without opening the file. Relative sources need the
 * session's workspace; until it is known only `data:` URIs are shown.
 */
export function ToolImages({ images }: { images?: ToolImage[] }): React.JSX.Element | null {
  if (!images || images.length === 0) return null
  return <ToolImageRow images={images} />
}
