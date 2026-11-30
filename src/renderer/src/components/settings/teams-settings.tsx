import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Team } from '../../../../shared/team-types'
import { HintText } from '@/components/common'
import { useTeamStore } from '@/stores/team-store'
import { SettingsDetailSection } from './detail-section'
import { PanelFlow } from './panel-flow'
import { TeamBrowser } from './team-browser'
import { TeamCreateDialog } from '../teams/team-create-dialog'
import { TeamEditor, type TeamPatch } from './team-editor'
import { usePanelFlow } from './use-panel-flow'

function TeamDetailSection({
  team,
  onSave,
  onDelete,
  onBack
}: {
  team: Team
  onSave: (patch: TeamPatch) => void
  onDelete: () => Promise<void>
  onBack: () => void
}): React.JSX.Element {
  return (
    <SettingsDetailSection
      backLabel={label('teams.back')}
      discard={{
        title: label('teams.discard.title'),
        description: label('teams.discard.description'),
        label: label('teams.discard'),
        keepLabel: label('teams.keepEditing')
      }}
      remove={{
        title: label('teams.delete'),
        description: label('teams.deleteConfirm'),
        label: label('teams.delete')
      }}
      onBack={onBack}
      onDelete={onDelete}
    >
      {({ onDirtyChange, requestDelete }) => (
        <TeamEditor
          team={team}
          onDirtyChange={onDirtyChange}
          onSave={onSave}
          onDelete={requestDelete}
        />
      )}
    </SettingsDetailSection>
  )
}

/** Team presets: browse the cards, then edit one team at a time. */
export function TeamsSettings(): React.JSX.Element {
  const teams = useTeamStore((state) => state.teams)
  const error = useTeamStore((state) => state.error)
  const updateTeam = useTeamStore((state) => state.update)
  const removeTeam = useTeamStore((state) => state.remove)
  const flow = usePanelFlow(teams, (team) => team.id)
  const [creating, setCreating] = useState(false)

  const openTeam = (team: Team): void => {
    flow.open(team, `team-card-${team.id}`)
  }

  const backToList = (): void => {
    if (flow.selected) flow.back(`team-card-${flow.selected.id}`)
    else flow.back()
  }

  const save = async (patch: TeamPatch): Promise<void> => {
    if (!flow.selected) return
    await updateTeam({ teamID: flow.selected.id, ...patch })
  }

  const remove = async (): Promise<void> => {
    if (!flow.selected) return
    await removeTeam(flow.selected.id)
    flow.back('team-add-card')
  }

  return (
    <>
      {error ? (
        <div role="alert">
          <HintText tone="danger">{error}</HintText>
        </div>
      ) : null}

      <PanelFlow
        list={<TeamBrowser teams={teams} onOpen={openTeam} onNew={() => setCreating(true)} />}
        detail={
          flow.selected ? (
            <TeamDetailSection
              key={flow.selected.id}
              team={flow.selected}
              onSave={(patch) => void save(patch)}
              onDelete={remove}
              onBack={backToList}
            />
          ) : null
        }
      />

      <TeamCreateDialog open={creating} onOpenChange={setCreating} onCreated={openTeam} />
    </>
  )
}
