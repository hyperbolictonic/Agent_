import { label } from '../../../../shared/labels'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'

/**
 * The archive or restore confirmation, with its own pending and error state so
 * a failure leaves every field and button where the user left them.
 * @chrome confirm - Confirm archiving or restoring one tool.
 * @surface toolbox.archive - Confirm archiving or restoring one tool.
 */
export function ToolboxArchiveDialog({
  mode,
  name,
  pending,
  error,
  onConfirm,
  onClose
}: {
  mode: 'archive' | 'restore'
  name: string
  pending: boolean
  error: string | null
  onConfirm: () => void
  onClose: () => void
}): React.JSX.Element {
  const archiving = mode === 'archive'
  return (
    <ConfirmDialog
      open
      title={archiving ? label('toolbox.archiveTitle') : label('toolbox.restoreTitle')}
      description={
        archiving
          ? label('toolbox.archiveDescription', { name })
          : label('toolbox.restoreDescription', { name })
      }
      confirmLabel={archiving ? label('toolbox.archiveConfirm') : label('toolbox.restoreConfirm')}
      cancelLabel={label('common.cancel')}
      destructive={archiving}
      pending={pending}
      error={error}
      onConfirm={onConfirm}
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    />
  )
}
