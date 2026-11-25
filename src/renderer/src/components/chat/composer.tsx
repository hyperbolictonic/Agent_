import { CircleStopIcon, SendIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAppStore } from '@/stores/app-store'
import { ComposerError } from './composer-error'

/** Capture a prompt and submit it to the active session. */
export function Composer(): React.JSX.Element {
  const [text, setText] = useState('')
  const textarea = useRef<HTMLTextAreaElement>(null)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const running = useAppStore((state) =>
    state.activeSessionID ? state.run[state.activeSessionID] === 'running' : false
  )
  const error = useAppStore((state) => state.error)
  const send = useAppStore((state) => state.send)
  const interrupt = useAppStore((state) => state.interrupt)
  const clearError = useAppStore((state) => state.clearError)

  const submit = (): void => {
    const value = text.trim()
    if (!value || !activeSessionID || running) return
    setText('')
    void send(value)
    textarea.current?.focus()
  }

  return (
    <div className="shrink-0 border-t border-border/60 bg-background px-4 py-3">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        {error ? <ComposerError message={error} onDismiss={clearError} /> : null}

        <div className="flex items-end gap-2 rounded-xl border border-border/70 bg-card/40 p-2 focus-within:border-ring">
          <Textarea
            ref={textarea}
            value={text}
            disabled={!activeSessionID}
            placeholder={activeSessionID ? 'Ask anything' : 'Create a session to start'}
            rows={1}
            className="max-h-40 min-h-9 resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-0"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            }}
          />
          {running ? (
            <Button
              size="icon"
              variant="outline"
              aria-label="Stop"
              onClick={() => void interrupt()}
            >
              <CircleStopIcon />
            </Button>
          ) : (
            <Button
              size="icon"
              aria-label="Send"
              disabled={!activeSessionID || !text.trim()}
              onClick={submit}
            >
              <SendIcon />
            </Button>
          )}
        </div>
        <p className="px-1 text-[11px] text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  )
}
