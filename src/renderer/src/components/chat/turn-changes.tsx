import { FileDiffIcon } from 'lucide-react'
import { useAppStore } from '@/stores/app-store'

/**
 * The "N files" chip on an assistant reply that changed the workspace. Clicking
 * it points the Changes panel at the user messages that bracket this reply.
 */
export function TurnChanges({
  files,
  range
}: {
  files: number
  range: { from: string; to?: string }
}): React.JSX.Element | null {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const showReplyDiff = useAppStore((state) => state.showReplyDiff)

  if (!sessionID || files === 0) return null

  return (
    <button
      type="button"
      onClick={() => showReplyDiff({ sessionID, from: range.from, to: range.to, files })}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <FileDiffIcon className="size-3" />
      {files} {files === 1 ? 'file' : 'files'}
    </button>
  )
}
