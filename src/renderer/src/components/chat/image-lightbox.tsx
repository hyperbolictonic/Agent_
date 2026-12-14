import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Check, X } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { viewerIndex, wheelScroll } from './gallery-nav'
import type { GalleryImage } from './gallery-image'
import { useCopyPath, type CopyPathState } from './use-copy-path'

/**
 * The viewer's own chrome. A black backdrop needs the light-on-dark pair the app
 * never uses elsewhere, so it is spelled once here.
 */
const ON_BLACK =
  'bg-black/70 text-white hover:bg-black/90 hover:text-white focus-visible:ring-white'

/** The popup covers the window and keeps only the default dialog fade. */
const POPUP =
  'inset-0 top-0 left-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-none bg-black/95 p-3 text-white ring-0 sm:max-w-none data-open:[--tw-enter-scale:100%] data-closed:[--tw-exit-scale:100%] motion-reduce:animate-none!'

/** A control that takes typed text keeps its own keys. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
}

/** Vertical wheel scrolls the thumbnail strip sideways, and only while it can move. */
function useWheelToHorizontal(
  strip: React.RefObject<HTMLUListElement | null>,
  active: boolean
): void {
  useEffect(() => {
    const node = strip.current
    if (!node || !active) return
    const onWheel = (event: WheelEvent): void => {
      const delta = wheelScroll({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        scrollLeft: node.scrollLeft,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth
      })
      if (delta === null) return
      event.preventDefault()
      node.scrollLeft += delta
    }
    // React registers wheel passively, so preventDefault needs its own listener.
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [strip, active])
}

/** Position on the left; copy-path and close on the right. */
function LightboxHeader({
  position,
  current,
  copied,
  copy
}: {
  position: string
  current: GalleryImage
  copied: CopyPathState['copied']
  copy: CopyPathState['copy']
}): React.JSX.Element {
  const showedCopy = copied === 'viewer'
  // The check and the name tell one story: a screen reader arriving mid-feedback
  // hears what the icon says rather than the action it no longer offers.
  const copyName = label(showedCopy ? 'chat.image.copiedPath' : 'chat.image.copyPath', {
    name: current.alt
  })
  return (
    <Row className="justify-between">
      <p className="tabular-nums">{position}</p>
      <Row className="gap-1">
        {current.path ? (
          <Button
            variant="ghost"
            size="icon"
            className={ON_BLACK}
            aria-label={copyName}
            title={copyName}
            onClick={() => copy('viewer', current.path ?? '', current.alt)}
          >
            {showedCopy ? <Check className="size-4" /> : <Copy className="size-4" />}
          </Button>
        ) : null}
        <DialogClose render={<Button variant="ghost" size="icon" className={ON_BLACK} />}>
          <X className="size-4" />
          <span className="sr-only">{label('common.close')}</span>
        </DialogClose>
      </Row>
    </Row>
  )
}

/** One image across the middle, with a step control on each side. */
function LightboxStage({
  images,
  current,
  index,
  onIndexChange
}: {
  images: GalleryImage[]
  current: GalleryImage
  index: number
  onIndexChange: (index: number) => void
}): React.JSX.Element {
  return (
    <div className="flex min-h-0 min-w-0 items-center justify-center gap-2">
      {images.length > 1 ? (
        <StepButton
          direction="previous"
          disabled={index === 0}
          onClick={() => onIndexChange(index - 1)}
        />
      ) : null}
      <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
        <ViewerImage key={current.src} image={current} />
      </div>
      {images.length > 1 ? (
        <StepButton
          direction="next"
          disabled={index === images.length - 1}
          onClick={() => onIndexChange(index + 1)}
        />
      ) : null}
    </div>
  )
}

/**
 * The whole strip, scrolled to the selected thumbnail whenever the selection
 * moves. Its contents sit centred under the stage while they fit; `safe` keeps
 * that from pushing the first thumbnail into overflow Chromium cannot scroll to,
 * so a long strip starts at the left edge instead of centring.
 */
function LightboxThumbnails({
  images,
  index,
  strip,
  onSelect
}: {
  images: GalleryImage[]
  index: number
  strip: React.RefObject<HTMLUListElement | null>
  onSelect: (index: number) => void
}): React.JSX.Element {
  return (
    <ul
      ref={strip}
      role="list"
      aria-label={label('chat.image.thumbnails')}
      className="flex justify-center-safe gap-2 overflow-x-auto"
    >
      {images.map((image, at) => (
        <Thumbnail
          key={`${image.src}:${at}`}
          image={image}
          index={at}
          total={images.length}
          selected={at === index}
          onSelect={onSelect}
        />
      ))}
    </ul>
  )
}

/** A side control that never wraps past the ends of the gallery. */
function StepButton({
  direction,
  disabled,
  onClick
}: {
  direction: 'previous' | 'next'
  disabled: boolean
  onClick: () => void
}): React.JSX.Element {
  const name = direction === 'previous' ? label('chat.image.previous') : label('chat.image.next')
  return (
    <Button
      variant="ghost"
      size="icon"
      className={ON_BLACK}
      aria-label={name}
      title={name}
      disabled={disabled}
      onClick={onClick}
    >
      {direction === 'previous' ? (
        <ChevronLeft className="size-4" />
      ) : (
        <ChevronRight className="size-4" />
      )}
    </Button>
  )
}

/** One thumbnail: a plain button that selects its image. */
function Thumbnail({
  image,
  index,
  total,
  selected,
  onSelect
}: {
  image: GalleryImage
  index: number
  total: number
  selected: boolean
  onSelect: (index: number) => void
}): React.JSX.Element {
  return (
    <li className="shrink-0">
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        aria-label={label('chat.image.thumbnail', {
          current: index + 1,
          total,
          name: image.alt
        })}
        title={image.alt}
        onClick={() => onSelect(index)}
        className={`block h-16 w-20 overflow-hidden rounded-md border focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden ${
          selected ? 'border-white ring-2 ring-white' : 'border-white/30 hover:border-white/70'
        }`}
      >
        <img
          src={image.src}
          alt=""
          loading="lazy"
          draggable={false}
          className="h-full w-full object-contain"
        />
      </button>
    </li>
  )
}

/** The selected image at full size, or the reason it cannot be shown. */
function ViewerImage({ image }: { image: GalleryImage }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <p className="text-sm text-white/80">{label('chat.image.loadFailed')}</p>
  }
  return (
    <img
      src={image.src}
      alt={image.alt}
      title={image.alt}
      draggable={false}
      onError={() => setFailed(true)}
      className="max-h-full max-w-full object-contain"
    />
  )
}

/** Props for the viewer; the gallery owns the state it shows. */
export interface ImageLightboxProps {
  images: GalleryImage[]
  index: number
  open: boolean
  onIndexChange: (index: number) => void
  onClose: () => void
  /** The control that opened the viewer; focus returns here. */
  returnFocus: React.RefObject<HTMLButtonElement | null>
  /** Where focus goes when the opening tile is gone. */
  fallbackFocus: React.RefObject<HTMLDivElement | null>
}

/**
 * When to use: show one image from a gallery across the window, with the rest of
 * the gallery one step away. Focus, Escape and the background scroll lock come
 * from the dialog primitive; this module adds stepping, the thumbnail strip and
 * returning focus to the tile that opened it.
 * @surface chat.image-lightbox - View images from a transcript gallery at full size.
 * @chrome detail - Read one image at full size, with its neighbours one step away.
 */
export function ImageLightbox({
  images,
  index,
  open,
  onIndexChange,
  onClose,
  returnFocus,
  fallbackFocus
}: ImageLightboxProps): React.JSX.Element | null {
  const { copied, message, copy } = useCopyPath()
  const strip = useRef<HTMLUListElement | null>(null)
  const current = images[index]

  useWheelToHorizontal(strip, open)

  useEffect(() => {
    if (!open) return
    strip.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [open, index])

  /** The opening tile, unless it left the document with its image. */
  const restoreFocus = (): HTMLElement | true => {
    if (returnFocus.current?.isConnected) return returnFocus.current
    if (fallbackFocus.current?.isConnected) return fallbackFocus.current
    return true
  }

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (isEditable(event.target)) return
    const next = viewerIndex(event.key, index, images.length)
    if (next === null) return
    event.preventDefault()
    onIndexChange(next)
  }

  if (!current) return null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={POPUP}
        finalFocus={restoreFocus}
        onKeyDown={onKeyDown}
      >
        <DialogTitle className="sr-only">{label('chat.image.viewer')}</DialogTitle>
        <LightboxHeader
          position={label('chat.image.position', { current: index + 1, total: images.length })}
          current={current}
          copied={copied}
          copy={copy}
        />
        <LightboxStage
          images={images}
          current={current}
          index={index}
          onIndexChange={onIndexChange}
        />
        {images.length > 1 ? (
          <LightboxThumbnails
            images={images}
            index={index}
            strip={strip}
            onSelect={onIndexChange}
          />
        ) : null}
        <p role="status" aria-live="polite" className="sr-only">
          {message}
        </p>
      </DialogContent>
    </Dialog>
  )
}
