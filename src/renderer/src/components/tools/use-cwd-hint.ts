import { useEffect, useRef, useState } from 'react'

/** Where the working-directory hint sits while the pointer rests on the screen. */
export interface CwdHintPoint {
  x: number
  y: number
}

/** Show the full working directory after the pointer rests on the terminal screen. */
export function useCwdHint(cwd?: string): {
  point: CwdHintPoint | null
  handlers: {
    onPointerEnter: (event: React.PointerEvent) => void
    onPointerMove: (event: React.PointerEvent) => void
    onPointerLeave: () => void
    onPointerDown: () => void
    onWheel: () => void
  }
} {
  const [point, setPoint] = useState<CwdHintPoint | null>(null)
  const pointRef = useRef<CwdHintPoint>({ x: 0, y: 0 })
  const timer = useRef<number | null>(null)

  const stop = (): void => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    setPoint(null)
  }

  const wait = (): void => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setPoint(pointRef.current)
    }, 800)
  }

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    []
  )

  return {
    point,
    handlers: {
      onPointerEnter: (event) => {
        if (!cwd) return
        pointRef.current = { x: event.clientX, y: event.clientY }
        wait()
      },
      onPointerMove: (event) => {
        if (!cwd) return
        pointRef.current = { x: event.clientX, y: event.clientY }
        if (point) setPoint(pointRef.current)
        else wait()
      },
      onPointerLeave: stop,
      onPointerDown: stop,
      onWheel: stop
    }
  }
}
