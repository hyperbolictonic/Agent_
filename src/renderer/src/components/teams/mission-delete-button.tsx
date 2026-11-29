import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { useTeamStore } from '@/stores/team-store'

/** Delete the open mission, leaving its workspace on disk. */
export function MissionDeleteButton({ missionID }: { missionID: string }): React.JSX.Element {
  const removeMission = useTeamStore((state) => state.removeMission)
  const selectMission = useTeamStore((state) => state.selectMission)
  const [confirming, setConfirming] = useState(false)

  const remove = async (): Promise<void> => {
    await removeMission(missionID)
    setConfirming(false)
    selectMission(null)
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        <Trash2Icon />
        {label('missions.delete')}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={label('missions.delete')}
        description={label('missions.deleteConfirm')}
        confirmLabel={label('missions.delete')}
        cancelLabel={label('common.cancel')}
        destructive
        onConfirm={() => void remove()}
        onOpenChange={setConfirming}
      />
    </>
  )
}
