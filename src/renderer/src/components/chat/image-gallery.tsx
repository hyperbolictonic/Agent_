import { useRef, useState } from 'react'
import { Check, Copy, Maximize2 } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import type { GalleryImage } from './gallery-image'
import { ImageLightbox } from './image-lightbox'
import { useCopyPath } from './use-copy-path'

export type { GalleryImage }

/** How one tile takes its place in the gallery. */
type TileLayout = 'masonry' | 'single'

const FRAME: Record<TileLayout, string> = {
  masonry:
    'group relative mb-2 break-inside-avoid overflow-hidden rounded-md border border-border bg-muted/20',
  single:
    'group relative inline-block max-w-full overflow-hidden rounded-md border border-border bg-muted/20'
}

const PICTURE: Record<TileLayout, string> = {
  masonry: 'block h-auto w-full object-contain',
  single: 'block h-auto max-h-80 w-auto max-w-full object-contain'
}

/** Sits over the bottom of the tile, out of the way until the tile is used. */
const OVERLAY =
  'absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/85 to-transparent p-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'

const ON_BLACK =
  'bg-black/70 text-white hover:bg-black/90 hover:text-white focus-visible:ring-white'

/** One image with its actions; the actions never hide the image from the keyboard. */
function GalleryTile({
  image,
  layout,
  copied,
  onCopy,
  onOpen
}: {
  image: GalleryImage
  layout: TileLayout
  copied: boolean
  onCopy: () => void
  onOpen: (opener: HTMLButtonElement) => void
}): React.JSX.Element {
  const [broken, setBroken] = useState(false)
  // The check and the name tell one story: a screen reader arriving mid-feedback
  // hears what the icon says rather than the action it no longer offers.
  const copyName = label(copied ? 'chat.image.copiedPath' : 'chat.image.copyPath', {
    name: image.alt
  })
  const openName = label('chat.image.fullscreen', { name: image.alt })

  return (
    <div className={FRAME[layout]}>
      {broken ? (
        <p className="px-2 py-3 text-xs text-muted-foreground">{label('chat.image.loadFailed')}</p>
      ) : (
        <img
          src={image.src}
          alt={image.alt}
          title={image.alt}
          loading="lazy"
          draggable={false}
          onError={() => setBroken(true)}
          className={PICTURE[layout]}
        />
      )}
      <div className={OVERLAY}>
        {image.path ? (
          <Button
            variant="ghost"
            size="icon"
            className={ON_BLACK}
            aria-label={copyName}
            title={copyName}
            onClick={onCopy}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className={ON_BLACK}
          aria-label={openName}
          title={openName}
          onClick={(event) => onOpen(event.currentTarget)}
        >
          <Maximize2 className="size-4" />
        </Button>
      </div>
    </div>
  )
}

/** The last segment of a path, as a file manager shows it. */
function basename(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? ''
}

/**
 * The name a tile and its actions show for an image nobody titled: its file
 * name when the image is a real file, otherwise the shared fallback.
 */
function nameOf(image: GalleryImage): string {
  return image.alt.trim() || basename(image.path ?? '') || label('chat.toolImage')
}

/**
 * When to use: show one or several images in a transcript. Two or more flow as
 * CSS columns that reflow on their own width, so a gallery needs no measurement
 * and no dependency; one image keeps its own size. Each tile opens a full-size
 * viewer, and copies the file path when the image is a real file.
 */
export function ImageGallery({ images }: { images: GalleryImage[] }): React.JSX.Element | null {
  const [opened, setOpened] = useState<{ index: number; src: string } | null>(null)
  const frame = useRef<HTMLDivElement | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const { copied, message, copy } = useCopyPath()

  const shown = images.map((image) => ({ ...image, alt: nameOf(image) }))
  // The viewer follows the image it was opened on: once that image leaves the
  // transcript there is nothing to show, so it closes on its own.
  const viewing = opened ? shown[opened.index] : undefined
  const viewerOpen = viewing !== undefined && viewing.src === opened?.src

  if (shown.length === 0) return null

  const showAt = (index: number): void => {
    const image = shown[index]
    if (image) setOpened({ index, src: image.src })
  }
  const openAt = (index: number, button: HTMLButtonElement): void => {
    opener.current = button
    showAt(index)
  }
  const copyAt = (index: number): void => {
    const image = shown[index]
    if (image?.path) copy(String(index), image.path, image.alt)
  }

  const first = shown[0]

  return (
    <div ref={frame} tabIndex={-1} className="@container w-full min-w-0">
      {shown.length === 1 && first ? (
        <GalleryTile
          image={first}
          layout="single"
          copied={copied === '0'}
          onCopy={() => copyAt(0)}
          onOpen={(button) => openAt(0, button)}
        />
      ) : (
        <div className="columns-1 gap-2 @[360px]:columns-2 @[560px]:columns-3 @[720px]:columns-4">
          {shown.map((image, index) => (
            <GalleryTile
              key={`${image.src}:${index}`}
              image={image}
              layout="masonry"
              copied={copied === String(index)}
              onCopy={() => copyAt(index)}
              onOpen={(button) => openAt(index, button)}
            />
          ))}
        </div>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>
      <ImageLightbox
        images={shown}
        index={opened?.index ?? 0}
        open={viewerOpen}
        onIndexChange={showAt}
        onClose={() => setOpened(null)}
        returnFocus={opener}
        fallbackFocus={frame}
      />
    </div>
  )
}
