import * as pdfjs from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import type { RenderParameters } from 'pdfjs-dist/types/src/display/api'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { backingSize, canvasTooLarge, fitScale } from '@/lib/pdf-scale'

// The worker is bundled as a local renderer asset, so no CDN and no CSP widening.
pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

/**
 * What one PDF file's document load knows: loading (with a percent when the
 * server reports a total), ready with the document proxy and page count, or
 * one of two refusals.
 */
export interface PdfDocumentState {
  status: 'loading' | 'ready' | 'error'
  /** Download progress in percent, when the total size is known. */
  percent: number | null
  doc: PDFDocumentProxy | null
  pageCount: number
  /** `password` when the file needs a password this preview never asks for. */
  error: 'load' | 'password' | null
}

/** An explicit zoom in percent, or the automatic fit-width scale. */
export type PdfZoom = { kind: 'fit' } | { kind: 'percent'; percent: number }

/** When to use: the PDF page hook reports whether a page is drawing, failed, or its scale. */
export interface PdfPageRender {
  /** True while the current page is being drawn; the toolbar stays usable. */
  rendering: boolean
  /** True when the last render attempt failed at the canvas level. */
  failed: boolean
  /** The scale of the last finished render, as a percent for the toolbar. */
  displayPercent: number | null
}

const EMPTY: PdfDocumentState = {
  status: 'loading',
  percent: null,
  doc: null,
  pageCount: 0,
  error: null
}

/** Load one PDF over the workspace file protocol, cancelling the old load. */
export function usePdfDocument(url: string): PdfDocumentState {
  const [state, setState] = useState<{ url: string; value: PdfDocumentState }>({
    url,
    value: EMPTY
  })

  useEffect(() => {
    let stale = false
    const task = pdfjs.getDocument({ url })
    task.onProgress = ({ loaded, total }) => {
      if (!stale && (total ?? 0) > 0) {
        setState((current) =>
          current.url === url
            ? {
                ...current,
                value: { ...current.value, percent: Math.round((loaded / total) * 100) }
              }
            : current
        )
      }
    }
    void task.promise.then(
      (doc) => {
        if (stale) {
          void task.destroy()
          return
        }
        setState({
          url,
          value: {
            status: 'ready',
            percent: 100,
            doc,
            pageCount: doc.numPages,
            error: null
          }
        })
      },
      (cause: unknown) => {
        if (stale) return
        setState({
          url,
          value: {
            status: 'error',
            percent: null,
            doc: null,
            pageCount: 0,
            error: isPasswordError(cause) ? 'password' : 'load'
          }
        })
      }
    )
    return () => {
      stale = true
      void task.destroy()
    }
  }, [url])

  // A load that finished for a previous URL says nothing about this one.
  return state.url === url ? state.value : EMPTY
}

/** Render the chosen page of a loaded document onto one canvas. */
export function usePdfPage({
  doc,
  page,
  zoom,
  areaWidth,
  canvasRef
}: {
  doc: PDFDocumentProxy | null
  page: number
  zoom: PdfZoom
  /** The page area's client width; drives the fit-width scale. */
  areaWidth: number
  canvasRef: RefObject<HTMLCanvasElement | null>
}): PdfPageRender {
  const [rendering, setRendering] = useState(false)
  const [failed, setFailed] = useState(false)
  const [displayPercent, setDisplayPercent] = useState<number | null>(null)
  // Cancelled renders settle before the next one reuses the same canvas.
  const settled = useRef<Promise<void>>(Promise.resolve())
  // In explicit zoom the area's width is irrelevant, so it must not re-trigger
  // the render; in fit mode it is the very thing being fitted to.
  const fitWidth = zoom.kind === 'fit' ? areaWidth : 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (!doc || !canvas) return
    if (zoom.kind === 'fit' && fitWidth <= 0) return
    let stale = false
    let task: RenderTask | null = null
    let loaded: PDFPageProxy | null = null

    const run = async (): Promise<void> => {
      await settled.current
      if (stale) return
      try {
        loaded = await doc.getPage(page)
        if (stale) {
          loaded.cleanup()
          return
        }
        // The pill appears once this page is the one being drawn.
        setRendering(true)
        setFailed(false)
        const base = loaded.getViewport({ scale: 1 })
        const scale = zoom.kind === 'fit' ? fitScale(fitWidth, base.width) : zoom.percent / 100
        const dpr = window.devicePixelRatio || 1
        const backing = backingSize(scale, dpr, base.width, base.height)
        if (canvasTooLarge(backing.width, backing.height)) {
          throw new Error('Requested resolution exceeds the canvas limit')
        }
        const viewport = loaded.getViewport({ scale })
        canvas.width = backing.width
        canvas.height = backing.height
        canvas.style.width = `${Math.floor(viewport.width)}px`
        canvas.style.height = `${Math.floor(viewport.height)}px`
        const params: RenderParameters = { canvas, viewport }
        if (dpr !== 1) params.transform = [dpr, 0, 0, dpr, 0, 0]
        task = loaded.render(params)
        await task.promise
        if (!stale) setDisplayPercent(Math.round(scale * 100))
      } catch {
        // Our own cancellation reaches here while `stale` is already true;
        // anything else is a genuine render failure the user must see.
        if (!stale) setFailed(true)
      } finally {
        if (!stale) setRendering(false)
      }
    }

    void run()
    return () => {
      // Cancel the task, then let the next render wait for it to settle before
      // it resizes or draws into the shared canvas.
      stale = true
      const cancelled = task
      const pageProxy = loaded
      cancelled?.cancel()
      settled.current = (cancelled?.promise ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => {
          pageProxy?.cleanup()
        })
    }
  }, [doc, page, zoom, fitWidth, canvasRef])

  return { rendering, failed, displayPercent }
}

function isPasswordError(cause: unknown): boolean {
  return cause instanceof Error && cause.name === 'PasswordException'
}
