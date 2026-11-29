import { label } from '../../../../shared/labels'
import type { Bot } from '../../../../shared/types'
import type { Team } from '../../../../shared/team-types'
import { HintText, LabeledField } from '@/components/common'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { WorkflowEditor } from './workflow-editor'
import { useTeamDraft } from './team-draft'
import { LeaderPicker, MemberList } from './team-fields'
import { TeamEditorActions } from './team-editor-actions'

/** Edit a team's identity, members, workflow, home, and instructions. */
export function TeamEditor({
  team,
  bots,
  onSaved,
  onDeleted
}: {
  team: Team
  bots: Bot[]
  onSaved: () => void
  onDeleted: () => void
}): React.JSX.Element {
  const draft = useTeamDraft(team, bots, onSaved, onDeleted)

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        void draft.save()
      }}
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-base font-medium">{label('teams.edit')}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{label('teams.manageDetail')}</p>
      </div>

      <LabeledField as="label" label={label('teams.create.name')}>
        <Input
          aria-label={label('teams.create.name')}
          value={draft.name}
          onChange={(event) => draft.setName(event.target.value)}
        />
      </LabeledField>

      <LabeledField label={label('teams.leader')}>
        <LeaderPicker bots={bots} leaderID={draft.leaderID} onChange={draft.changeLeader} />
      </LabeledField>

      <MemberList
        bots={bots}
        leaderID={draft.leaderID}
        memberIDs={draft.memberIDs}
        onToggle={draft.toggleMember}
      />

      <WorkflowEditor stages={draft.stages} onChange={draft.setStages} />

      <div className="flex min-w-0 flex-col items-start gap-1">
        <span className="text-sm font-medium leading-6">{label('teams.home')}</span>
        <span className="truncate font-mono text-xs text-muted-foreground" title={team.home}>
          {team.home}
        </span>
        <HintText className="p-0">{label('teams.homeHint')}</HintText>
      </div>

      <LabeledField as="label" label={label('teams.instructions')}>
        <Textarea
          aria-label={label('teams.instructions')}
          value={draft.instructions}
          rows={5}
          placeholder={label('teams.instructionsPlaceholder')}
          onChange={(event) => draft.setInstructions(event.target.value)}
        />
      </LabeledField>

      <TeamEditorActions
        deleting={draft.deleting}
        canSave={draft.canSave}
        onDeletingChange={draft.setDeleting}
        onDelete={draft.remove}
      />
    </form>
  )
}
