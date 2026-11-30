import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { ConfirmDialog } from './confirm-dialog'
import { DetailHeader } from './panel-flow'

interface ConfirmCopy {
  title: string
  description: string
  label: string
}

/** Shared list/detail chrome for settings editors with discard and delete dialogs. */
export function SettingsDetailSection({
  backLabel,
  discard,
  remove,
  onBack,
  onDelete,
  children
}: {
  backLabel: string
  discard: ConfirmCopy & { keepLabel: string }
  remove: ConfirmCopy
  onBack: () => void
  onDelete: () => Promise<void> | void
  children: (handlers: {
    onDirtyChange: (dirty: boolean) => void
    requestDelete: () => void
  }) => React.ReactNode
}): React.JSX.Element {
  const [dirty, setDirty] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const requestBack = (): void => {
    if (dirty) setDiscardOpen(true)
    else onBack()
  }

  return (
    <>
      <DetailHeader backLabel={backLabel} onBack={requestBack} />
      {children({
        onDirtyChange: setDirty,
        requestDelete: () => setDeleting(true)
      })}

      <ConfirmDialog
        open={discardOpen}
        title={discard.title}
        description={discard.description}
        confirmLabel={discard.label}
        cancelLabel={discard.keepLabel}
        onConfirm={() => {
          setDiscardOpen(false)
          onBack()
        }}
        onOpenChange={setDiscardOpen}
      />

      <ConfirmDialog
        open={deleting}
        title={remove.title}
        description={remove.description}
        confirmLabel={remove.label}
        cancelLabel={label('common.cancel')}
        destructive
        onConfirm={() => {
          setDeleting(false)
          void onDelete()
        }}
        onOpenChange={setDeleting}
      />
    </>
  )
}
