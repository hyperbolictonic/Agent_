import { XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'

/**
 * When to use: show the app's one transient notice under the conversation tabs.
 * The region is mounted empty so the text is announced when it arrives, and the
 * line itself takes no space until there is something to say. It clears on its
 * own timer or by the dismiss button; the store owns both.
 */
export function AppNotice(): React.JSX.Element {
  const notice = useAppStore((state) => state.notice)
  const clearNotice = useAppStore((state) => state.clearNotice)
  const dismiss = label('common.dismiss')

  return (
    <div role="status" aria-live="polite">
      {notice === null ? null : (
        <div className="flex items-center gap-2 border-b border-border/60 px-3 py-1.5 text-xs text-muted-foreground">
          <p className="min-w-0 flex-1 truncate" title={notice}>
            {notice}
          </p>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={dismiss}
            title={dismiss}
            onClick={clearNotice}
          >
            <XIcon />
          </Button>
        </div>
      )}
    </div>
  )
}
