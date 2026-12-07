import { label } from '../../../../shared/labels'
import { HintText, Row, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import type { AllProgress, RowSignInProps } from './mcp-sign-in'

/** What a preset row's "sign in all" action needs. */
interface SignInAllProps {
  /** Members that report they need a sign-in, in preset order. */
  servers: string[]
  /** The preset name, reused in the announcement. */
  title: string
  progress: AllProgress | null
  busy: boolean
  onStart: (servers: string[], title: string) => void
  onCancel: () => void
}

/** Only http(s) targets are safe to hand to the browser from the page. */
function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

/**
 * When to use: let one app-owned row open its server's sign-in in the browser.
 * Hidden while its own attempt waits, disabled while another one does.
 */
export function SignInButton({
  name,
  state,
  busy,
  onStart
}: RowSignInProps): React.JSX.Element | null {
  if (state?.kind === 'waiting') return null
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      aria-label={label('settings.mcp.signInNamed', { name })}
      onClick={(event) => onStart(event.currentTarget)}
    >
      {label('settings.mcp.signIn')}
    </Button>
  )
}

/**
 * When to use: show a row's open attempt — the wait, a link back to the browser,
 * and Cancel — or the reason the last attempt failed.
 */
export function SignInDetail({ name, state, onCancel }: RowSignInProps): React.JSX.Element | null {
  if (!state) return null
  if (state.kind === 'failed') {
    return (
      <div role="alert">
        <HintText tone="danger" className="p-0">
          {state.message}
        </HintText>
      </div>
    )
  }
  return (
    <Stack gap={1} className="mt-2">
      <p aria-live="polite" className="text-sm">
        {label('settings.mcp.waiting')}
      </p>
      <Row>
        {isWebUrl(state.attempt.url) ? (
          <a
            href={state.attempt.url}
            target="_blank"
            rel="noreferrer"
            aria-label={label('settings.mcp.openAgainNamed', { name })}
            className="text-sm underline underline-offset-4"
          >
            {label('settings.mcp.reopen')}
          </a>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          aria-label={label('settings.mcp.cancelNamed', { name })}
          onClick={onCancel}
        >
          {label('settings.mcp.cancel')}
        </Button>
      </Row>
    </Stack>
  )
}

/**
 * When to use: sign a preset's servers in one after another, or show how far
 * that run has got. Never opens a second attempt before the first settles.
 */
export function SignInAll({
  servers,
  title,
  progress,
  busy,
  onStart,
  onCancel
}: SignInAllProps): React.JSX.Element | null {
  if (progress) {
    return (
      <Row>
        <p aria-live="polite" className="text-sm">
          {label('settings.mcp.signInProgress', { done: progress.done, total: progress.total })}
        </p>
        <Button
          variant="ghost"
          size="xs"
          aria-label={label('settings.mcp.cancelAllNamed')}
          onClick={onCancel}
        >
          {label('settings.mcp.cancel')}
        </Button>
      </Row>
    )
  }
  if (servers.length === 0) return null
  return (
    <Button variant="link" size="sm" disabled={busy} onClick={() => onStart(servers, title)}>
      {label('settings.mcp.signInAll')}
    </Button>
  )
}
