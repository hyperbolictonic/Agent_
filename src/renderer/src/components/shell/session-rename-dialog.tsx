import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/stores/app-store'
import type { SessionSummary } from '../../../../shared/types'

/**
 * Edit a session's title, keeping the previous title until the dialog reopens.
 * @chrome form - Rename a session's title.
 * @surface session.rename - Rename a session.
 */
export function SessionRenameDialog({
  session,
  open,
  onOpenChange
}: {
  session: SessionSummary
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const renameSession = useAppStore((state) => state.renameSession)
  const [title, setTitle] = useState(session.title)

  const change = (next: boolean): void => {
    if (next) setTitle(session.title)
    onOpenChange(next)
  }

  const save = async (): Promise<void> => {
    const value = title.trim()
    if (!value) return
    await renameSession(session.id, value)
    onOpenChange(false)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('sessions.rename.title')}
      description={label('sessions.rename.description')}
      submitDisabled={!title.trim()}
      submitLabel={label('common.save')}
      onSubmit={save}
    >
      <Input
        aria-label={label('sessions.rename.field')}
        value={title}
        autoFocus
        onChange={(event) => setTitle(event.target.value)}
      />
    </CreateDialog>
  )
}
