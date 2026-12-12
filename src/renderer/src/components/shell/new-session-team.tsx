import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { HintText } from '@/components/common'
import { RosterMultiSelect } from './roster-multi-select'

/** Teams applied to the conversation roster, with a way to add more or clear. */
export function NewSessionTeam({
  teams,
  applied,
  brief,
  missingMembers,
  onAdd,
  onRemove,
  onClear
}: {
  teams: Team[]
  applied: Team[]
  brief: string
  missingMembers: number
  onAdd: (id: string) => void
  onRemove: (id: string) => void
  onClear: () => void
}): React.JSX.Element | null {
  if (teams.length === 0) return null

  return (
    <RosterMultiSelect
      label={label('sessions.new.team')}
      addLabel={label('sessions.new.teamAdd')}
      clearLabel={label('sessions.new.teamClear')}
      emptyHint={label('sessions.new.teamHint')}
      options={teams}
      applied={applied}
      onAdd={onAdd}
      onRemove={onRemove}
      onClear={onClear}
    >
      <HintText className="line-clamp-3 whitespace-pre-line p-0">
        {brief || label('sessions.new.teamNoBrief')}
      </HintText>
      {missingMembers > 0 ? (
        <HintText className="p-0" tone="danger">
          {label('sessions.new.teamMissing')}
        </HintText>
      ) : null}
    </RosterMultiSelect>
  )
}
