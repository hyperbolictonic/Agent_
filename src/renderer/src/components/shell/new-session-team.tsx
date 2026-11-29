import { XIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { Button } from '@/components/ui/button'
import { EnumSelect, HintText, LabeledField, Stack } from '@/components/common'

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
  const available = teams.filter((item) => !applied.some((team) => team.id === item.id))

  return (
    <Stack className="gap-2">
      <LabeledField label={label('sessions.new.team')}>
        <EnumSelect
          value=""
          options={[
            { value: '', label: label('sessions.new.teamAdd') },
            ...available.map((item) => ({ value: item.id, label: item.name }))
          ]}
          ariaLabel={label('sessions.new.team')}
          onChange={(value) => {
            if (value) onAdd(value)
          }}
          className="w-full"
        />
      </LabeledField>

      {applied.length > 0 ? (
        <>
          <ul className="flex flex-col gap-1">
            {applied.map((team) => (
              <li
                key={team.id}
                className="flex items-center gap-2 rounded-md border border-border px-2 py-1"
              >
                <span className="min-w-0 flex-1 truncate text-sm">{team.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={label('sessions.new.teamRemove', { name: team.name })}
                  onClick={() => onRemove(team.id)}
                >
                  <XIcon className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <HintText className="line-clamp-3 whitespace-pre-line p-0">
            {brief || label('sessions.new.teamNoBrief')}
          </HintText>
          {missingMembers > 0 ? (
            <HintText className="p-0" tone="danger">
              {label('sessions.new.teamMissing')}
            </HintText>
          ) : null}
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto justify-start px-0"
            onClick={onClear}
          >
            {label('sessions.new.teamClear')}
          </Button>
        </>
      ) : (
        <HintText className="p-0">{label('sessions.new.teamHint')}</HintText>
      )}
    </Stack>
  )
}
