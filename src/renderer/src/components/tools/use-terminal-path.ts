import { useState } from 'react'

/** Bars remember whether their own path is open for the life of the app. */
const shown = new Map<string, boolean>()

/** Whether one terminal's bar shows its working directory, toggled per terminal. */
export function useTerminalPath(id: string): [boolean, (show: boolean) => void] {
  const [show, setShow] = useState(() => shown.get(id) ?? false)
  const update = (next: boolean): void => {
    shown.set(id, next)
    setShow(next)
  }
  return [show, update]
}
