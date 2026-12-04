import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MoveHorizontalIcon,
  ZoomInIcon,
  ZoomOutIcon
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { fileUrl } from '@/lib/file-url'
import { nameOf } from '@/lib/file-kind'
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT, pageTarget, stepZoomPercent } from '@/lib/pdf-scale'
import { label } from '../../../../shared/labels'
import type { TreeTarget } from '../explorer/target'
import { usePdfDocument, usePdfPage, type PdfZoom } from './use-pdf-document'

/**
 * When to use: preview a workspace PDF as one centered page with page
 * navigation, zoom and fit width — no text decoding, no diff, no mode switch.
 * @primitive Single-page PDF preview body inside the explorer's file viewer.
 */
export function PdfView({ target, path }: { target: TreeTarget; path: string }): React.JSX.Element {
  const name = nameOf(path)
  const url = fileUrl(target, path)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState<PdfZoom>({ kind: 'fit' })

  const areaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [areaWidth, setAreaWidth] = useState(0)

  // Fit width follows the real page viewport: panel splits, layout switches,
  // and window resizes all come through this observer.
  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const observer = new ResizeObserver(() => setAreaWidth(area.clientWidth))
    observer.observe(area)
    setAreaWidth(area.clientWidth)
    return () => observer.disconnect()
  }, [])

  const doc = usePdfDocument(url)
  const ready = doc.status === 'ready'
  const pageCount = Math.max(doc.pageCount, 1)
  const { rendering, failed, displayPercent } = usePdfPage({
    doc: doc.doc,
    page,
    zoom,
    areaWidth,
    canvasRef
  })
  const percent = zoom.kind === 'fit' ? (displayPercent ?? 100) : zoom.percent

  const goToPage = useCallback(
    (next: number) => setPage(Math.min(Math.max(1, next), pageCount)),
    [pageCount]
  )
  const onRegionKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return
      const next = pageTarget(event.key, page, doc.pageCount)
      if (next === null) return
      event.preventDefault()
      setPage(next)
    },
    [page, doc.pageCount]
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PdfToolbar
        page={page}
        pageCount={doc.pageCount}
        ready={ready}
        zoom={zoom}
        percent={percent}
        onPrevious={() => goToPage(page - 1)}
        onNext={() => goToPage(page + 1)}
        onZoomOut={() => setZoom({ kind: 'percent', percent: stepZoomPercent(percent, -1) })}
        onZoomIn={() => setZoom({ kind: 'percent', percent: stepZoomPercent(percent, 1) })}
        onFit={() => setZoom({ kind: 'fit' })}
      />
      <PdfPageArea
        name={name}
        doc={doc}
        page={page}
        ready={ready}
        rendering={rendering}
        failed={failed}
        areaRef={areaRef}
        canvasRef={canvasRef}
        onKeyDown={onRegionKeyDown}
      />
    </div>
  )
}

/** The focused page viewport: the canvas, plus its loading and error states. */
function PdfPageArea({
  name,
  doc,
  page,
  ready,
  rendering,
  failed,
  areaRef,
  canvasRef,
  onKeyDown
}: {
  name: string
  doc: ReturnType<typeof usePdfDocument>
  page: number
  ready: boolean
  rendering: boolean
  failed: boolean
  areaRef: React.RefObject<HTMLDivElement | null>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
}): React.JSX.Element {
  return (
    <div
      ref={areaRef}
      role="region"
      tabIndex={0}
      aria-label={label('explorer.pdf.region', { name })}
      onKeyDown={onKeyDown}
      className="relative grid min-h-0 min-w-0 flex-1 place-items-[safe_center] overflow-auto bg-muted/20 p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {doc.status === 'loading' ? <PdfLoading percent={doc.percent} /> : null}
      {doc.status === 'error' ? (
        <div role="alert" className="p-3">
          <HintText tone="danger">
            {doc.error === 'password'
              ? label('explorer.pdf.passwordError')
              : label('explorer.pdf.loadError')}
          </HintText>
        </div>
      ) : null}
      {ready ? (
        <>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={label('explorer.pdf.canvas', { name, page, total: doc.pageCount })}
            className="block bg-white shadow-md ring-1 ring-border/40"
          />
          {rendering ? <PdfPill tone="muted">{label('explorer.pdf.rendering')}</PdfPill> : null}
          {failed && !rendering ? (
            <div role="alert" className="p-3">
              <HintText tone="danger">{label('explorer.pdf.renderError')}</HintText>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

/** A floating status pill at the top of the page area; no layout shift. */
function PdfPill({
  tone,
  children
}: {
  tone: 'muted' | 'danger'
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className="pointer-events-none absolute inset-x-0 top-2 flex justify-center"
    >
      <span
        className={`rounded-md bg-background/90 px-2 py-1 text-xs shadow-sm ring-1 ring-border/60 ${
          tone === 'danger' ? 'text-destructive' : 'text-muted-foreground'
        }`}
      >
        {children}
      </span>
    </div>
  )
}

function PdfLoading({ percent }: { percent: number | null }): React.JSX.Element {
  return (
    <div role="status" aria-live="polite" className="p-3">
      <HintText>
        {percent === null
          ? label('explorer.pdf.loading')
          : label('explorer.pdf.loadingProgress', { percent })}
      </HintText>
    </div>
  )
}

/** The page and zoom strip above the page; one group per concern, wrapping. */
function PdfToolbar({
  page,
  pageCount,
  ready,
  zoom,
  percent,
  onPrevious,
  onNext,
  onZoomOut,
  onZoomIn,
  onFit
}: {
  page: number
  pageCount: number
  ready: boolean
  zoom: PdfZoom
  percent: number
  onPrevious: () => void
  onNext: () => void
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
}): React.JSX.Element {
  const atStart = !ready || page <= 1
  const atEnd = !ready || page >= pageCount

  return (
    <div
      role="toolbar"
      aria-label={label('explorer.pdf.toolbar')}
      className="flex min-h-9 shrink-0 flex-wrap items-center gap-1 border-b border-border/60 px-2 py-1"
    >
      <div className="flex shrink-0 items-center gap-0.5">
        <ToolbarButton
          title={label('explorer.pdf.previous')}
          icon={<ChevronLeftIcon />}
          disabled={atStart}
          onClick={onPrevious}
        />
        <ToolbarButton
          title={label('explorer.pdf.next')}
          icon={<ChevronRightIcon />}
          disabled={atEnd}
          onClick={onNext}
        />
      </div>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="px-1 text-xs tabular-nums text-muted-foreground"
      >
        {ready ? label('explorer.pdf.pageCount', { page, total: pageCount }) : '—'}
      </span>
      <div className="flex shrink-0 items-center gap-0.5">
        <ToolbarButton
          title={label('explorer.pdf.zoomOut')}
          icon={<ZoomOutIcon />}
          disabled={!ready || percent <= MIN_ZOOM_PERCENT}
          onClick={onZoomOut}
        />
        <ToolbarButton
          title={label('explorer.pdf.zoomIn')}
          icon={<ZoomInIcon />}
          disabled={!ready || percent >= MAX_ZOOM_PERCENT}
          onClick={onZoomIn}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label('explorer.pdf.fitWidth')}
                aria-pressed={zoom.kind === 'fit'}
                disabled={!ready}
                onClick={onFit}
                className={
                  zoom.kind === 'fit' ? 'bg-muted text-foreground' : 'text-muted-foreground'
                }
              >
                <MoveHorizontalIcon />
              </Button>
            }
          />
          <TooltipContent>{label('explorer.pdf.fitWidth')}</TooltipContent>
        </Tooltip>
      </div>
      <span className="px-1 text-xs tabular-nums text-muted-foreground">
        {ready ? label('explorer.pdf.zoomPercent', { percent }) : '—'}
      </span>
    </div>
  )
}

function ToolbarButton({
  title,
  icon,
  disabled,
  onClick
}: {
  title: string
  icon: React.ReactNode
  disabled: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={title}
            disabled={disabled}
            onClick={onClick}
          >
            {icon}
          </Button>
        }
      />
      <TooltipContent>{title}</TooltipContent>
    </Tooltip>
  )
}
