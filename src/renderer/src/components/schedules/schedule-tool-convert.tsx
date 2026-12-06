import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import { ToolboxDialog } from '@/components/toolbox'
import { safeErrorMessage } from '@/components/toolbox/toolbox-form'

/** The prompt a new tool should start from, bounded to the manifest field. */
function seedDescription(schedule: Schedule): string {
  return schedule.prompt.trim().slice(0, 1_000)
}

/**
 * Turn an agent schedule into a tool schedule: the toolbox create form runs its
 * reuse check, and only a saved or matched tool repoints the schedule. Nothing
 * is converted until the person confirms the tool.
 */
export function ScheduleToolConvert({
  schedule,
  onClose,
  onConverted,
  onFailed
}: {
  schedule: Schedule | null
  onClose: () => void
  /** The schedule was repointed; the page refreshes and returns focus. */
  onConverted: () => void
  /** The tool exists but the schedule could not be repointed. */
  onFailed: (message: string) => void
}): React.JSX.Element {
  if (schedule === null) return <></>

  const convert = async (toolID: string, toolVersion: number): Promise<void> => {
    try {
      await window.api.updateSchedule({
        id: schedule.id,
        runKind: 'tool',
        prompt: '',
        toolID,
        toolVersion,
        toolInput: schedule.toolInput ?? {}
      })
      onConverted()
    } catch (caught) {
      onFailed(`${label('schedules.convertError')} ${safeErrorMessage(caught)}`)
    }
  }

  return (
    <ToolboxDialog
      key={schedule.id}
      open
      editing={null}
      initialName={schedule.name}
      initialDescription={seedDescription(schedule)}
      title={label('schedules.convertTitle')}
      submitLabel={label('schedules.convertSubmit')}
      context={label('schedules.convertHint', { name: schedule.name })}
      onClose={onClose}
      onCreate={(input) => window.api.createTool(input)}
      onUpdate={(input) => window.api.updateTool(input)}
      onSaved={(manifest) => void convert(manifest.id, manifest.version)}
      onOpenMatch={(id) => {
        void window.api
          .getTool(id)
          .then((tool) => {
            if (tool === null) {
              onFailed(label('schedules.convertError'))
              return
            }
            void convert(tool.manifest.id, tool.manifest.version)
          })
          .catch((caught: unknown) => {
            onFailed(`${label('schedules.convertError')} ${safeErrorMessage(caught)}`)
          })
      }}
    />
  )
}
