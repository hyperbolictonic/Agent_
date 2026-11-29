import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'

/** Save and destructive team actions, including the delete confirmation. */
export function TeamEditorActions({
  deleting,
  canSave,
  onDeletingChange,
  onDelete
}: {
  deleting: boolean
  canSave: boolean
  onDeletingChange: (value: boolean) => void
  onDelete: () => Promise<void>
}): React.JSX.Element {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => onDeletingChange(true)}
        >
          {label('teams.delete')}
        </Button>
        <Button type="submit" disabled={!canSave}>
          {label('teams.save')}
        </Button>
      </div>

      <ConfirmDialog
        open={deleting}
        title={label('teams.delete')}
        description={label('teams.deleteConfirm')}
        confirmLabel={label('teams.delete')}
        cancelLabel={label('common.cancel')}
        destructive
        onConfirm={() => void onDelete()}
        onOpenChange={onDeletingChange}
      />
    </>
  )
}
