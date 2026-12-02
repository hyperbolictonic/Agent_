import type { ReactNode, Ref } from 'react'

/**
 * An image served from a workspace URL. The overlay and toolbar slots are the
 * seam for annotation tools: a plugin can draw above the image or add controls
 * without this wrapper knowing what they do.
 * @primitive Image with overlay and toolbar slots for annotation tools.
 */
export function ImageView({
  src,
  alt,
  imageRef,
  toolbar,
  overlay
}: {
  src: string
  alt: string
  imageRef?: Ref<HTMLImageElement>
  toolbar?: ReactNode
  overlay?: ReactNode
}): React.JSX.Element {
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {toolbar ? (
        <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
          {toolbar}
        </div>
      ) : null}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/20 p-4">
        <img
          ref={imageRef}
          src={src}
          alt={alt}
          draggable={false}
          className="max-h-full max-w-full object-contain"
        />
        {overlay}
      </div>
    </div>
  )
}
