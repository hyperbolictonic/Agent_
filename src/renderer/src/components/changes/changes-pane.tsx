import { useAppStore } from '@/stores/app-store'
import { useLayoutStore } from '@/stores/layout-store'
import { ReplyChanges } from './reply-changes'
import { WorkingChanges } from './working-changes'

/** The tools column needs this much room before the diff joins the list. */
const SPLIT_MIN_TOOL_WIDTH = 560

/**
 * The workspace's changes: git's uncommitted work, or the files one reply
 * changed when a turn's chip points the panel at its snapshots.
 * @surface panel.changes - Review uncommitted workspace changes.
 */
export function ChangesPane(): React.JSX.Element {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const replyDiff = useAppStore((state) => state.replyDiff)
  const clearReplyDiff = useAppStore((state) => state.clearReplyDiff)
  const toolWidth = useLayoutStore((state) => state.toolWidth)
  const wide = toolWidth >= SPLIT_MIN_TOOL_WIDTH

  const reply = replyDiff && replyDiff.sessionID === activeSessionID ? replyDiff : null

  if (reply) {
    return <ReplyChanges reply={reply} wide={wide} onWorking={clearReplyDiff} />
  }

  return <WorkingChanges wide={wide} />
}
