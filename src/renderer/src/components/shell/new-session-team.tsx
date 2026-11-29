import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { EnumSelect, HintText, LabeledField } from '@/components/common'

/** Optional team preset above the conversation roster. */
export function NewSessionTeam({
  teams,
  team,
  missingMembers,
  onSelect
}: {
  teams: Team[]
  team: Team | null
  missingMembers: number
  onSelect: (id: string | null) => void
}): React.JSX.Element | null {
  if (teams.length === 0) return null

  return (
    <div className="flex flex-col gap-1">
      <LabeledField label={label('sessions.new.team')}>
        <EnumSelect
          value={team?.id ?? ''}
          options={[
            { value: '', label: label('sessions.new.teamNone') },
            ...teams.map((item) => ({ value: item.id, label: item.name }))
          ]}
          ariaLabel={label('sessions.new.team')}
          onChange={(value) => onSelect(value || null)}
          className="w-full"
        />
      </LabeledField>
      {team ? (
        <>
          <HintText className="line-clamp-2 p-0">
            {team.brief || label('sessions.new.teamNoBrief')}
          </HintText>
          {missingMembers > 0 ? (
            <HintText className="p-0" tone="danger">
              {label('sessions.new.teamMissing')}
            </HintText>
          ) : null}
        </>
      ) : (
        <HintText className="p-0">{label('sessions.new.teamHint')}</HintText>
      )}
    </div>
  )
}
