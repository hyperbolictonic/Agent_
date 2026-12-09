import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { McpAuthAttempt } from '../../../../shared/mcp'
import { CreateDialog, HintText, LabeledField, Stack } from '@/components/common'
import { Input } from '@/components/ui/input'

/** The code field, so the dialog can point its errors at it. */
const CODE_ID = 'mcp-auth-code'

/** What the paste-code dialog needs from the page. */
export interface McpSignInDialogProps {
  open: boolean
  /** The attempt waiting for a code; null while the dialog is closed. */
  attempt: McpAuthAttempt | null
  saving: boolean
  /** Why the last submit failed; the server's own reason, safe to show. */
  error: string | null
  onClose: () => void
  onSubmit: (code: string) => void
}

/** Only http(s) targets are safe to hand to the browser from the page. */
function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

/** The provider's own instructions and URL, with a real link to reopen it. */
function AttemptBrief({ attempt }: { attempt: McpAuthAttempt | null }): React.JSX.Element | null {
  if (!attempt) return null
  return (
    <Stack gap={1}>
      {attempt.instructions ? <p className="text-sm">{attempt.instructions}</p> : null}
      {isWebUrl(attempt.url) ? (
        <>
          <code className="block rounded-md border border-border/60 bg-muted/40 p-2 font-mono text-xs break-all select-all">
            {attempt.url}
          </code>
          <a
            href={attempt.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm underline underline-offset-4"
          >
            {label('settings.mcp.reopen')}
          </a>
        </>
      ) : null}
    </Stack>
  )
}

/**
 * Paste the authorization code an MCP OAuth provider returned.
 * @surface mcp.signin - Complete an MCP server's OAuth sign-in.
 * @chrome form - Paste the code an OAuth provider returned.
 */
export function McpSignInDialog({
  open,
  attempt,
  saving,
  error,
  onClose,
  onSubmit
}: McpSignInDialogProps): React.JSX.Element {
  const [code, setCode] = useState('')
  const [missing, setMissing] = useState(false)
  const message = error ?? (missing ? label('settings.mcp.required') : null)
  const messageId = message ? `${CODE_ID}-error` : undefined

  // A rejected code belongs to the field: focus it so the reason is heard there.
  useEffect(() => {
    if (error) document.getElementById(CODE_ID)?.focus()
  }, [error])

  const submit = (): void => {
    const value = code.trim()
    if (value === '') {
      setMissing(true)
      return
    }
    onSubmit(value)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={label('settings.mcp.codeTitle')}
      description={label('settings.mcp.codeDescription')}
      submitDisabled={saving}
      submitLabel={saving ? label('settings.mcp.signingIn') : label('settings.mcp.codeSubmit')}
      submitFormNoValidate
      dismissDisabled={saving}
      onSubmit={submit}
      contentClassName="sm:max-w-md"
    >
      <Stack gap={4}>
        <AttemptBrief attempt={attempt} />
        <Stack gap={1}>
          <LabeledField as="label" label={label('settings.mcp.codeLabel')}>
            <Input
              id={CODE_ID}
              value={code}
              autoComplete="off"
              autoFocus
              spellCheck={false}
              disabled={saving}
              aria-required
              aria-invalid={message ? true : undefined}
              aria-describedby={messageId}
              onChange={(event) => {
                setCode(event.target.value)
                if (missing) setMissing(false)
              }}
            />
          </LabeledField>
          {message ? (
            <div role="alert">
              <HintText id={messageId} tone="danger" className="p-0">
                {message}
              </HintText>
            </div>
          ) : null}
        </Stack>
      </Stack>
    </CreateDialog>
  )
}
