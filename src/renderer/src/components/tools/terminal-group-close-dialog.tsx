import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { label } from '../../../../shared/labels'
import type { TabGroup } from './terminal-groups'

/**
 * The three-way choice when closing a group with running shells.
 * @chrome custom - Three ways out (cancel, detach, close all) instead of a yes/no confirm.
 * @primitive Confirmation dialog inside the terminal panel.
 */
export function TerminalGroupCloseDialog({
  group,
  onCancel,
  onDetach,
  onCloseAll
}: {
  group: TabGroup | null
  onCancel: () => void
  onDetach: () => void
  onCloseAll: () => void
}): React.JSX.Element {
  return (
    <Dialog open={Boolean(group)} onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            {label('terminal.closeGroupTitle', { name: group?.name ?? '' })}
          </DialogTitle>
          <DialogDescription>
            {group?.tabs.length === 1
              ? label('terminal.closeGroupDetailOne')
              : label('terminal.closeGroupDetail', { count: group?.tabs.length ?? 0 })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {label('terminal.cancel')}
          </Button>
          <Button variant="outline" onClick={onDetach}>
            {label('terminal.detachAll')}
          </Button>
          <Button variant="destructive" onClick={onCloseAll}>
            {label('terminal.closeAll')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
