import { label } from '../../../../shared/labels'
import { AvatarPacksSettings } from './avatar-packs-settings'
import { RolesSettings } from './roles-settings'
import { TeamsSettings } from './teams-settings'

/** The agent-system settings sections. */
export type AgentSection = 'roles' | 'teams' | 'avatars'

const SECTION_TITLE: Record<
  AgentSection,
  'settings.agents.roles' | 'settings.agents.teams' | 'settings.agents.avatars'
> = {
  roles: 'settings.agents.roles',
  teams: 'settings.agents.teams',
  avatars: 'settings.agents.avatars'
}

const SECTION_HINT: Record<
  AgentSection,
  'settings.agents.rolesHint' | 'settings.agents.teamsHint' | 'avatars.description'
> = {
  roles: 'settings.agents.rolesHint',
  teams: 'settings.agents.teamsHint',
  avatars: 'avatars.description'
}

/** Roles, teams, and avatar styles for the agent system. */
export function AgentSettings({ section }: { section: AgentSection }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-medium">{label(SECTION_TITLE[section])}</h2>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          {label(SECTION_HINT[section])}
        </p>
      </div>
      {section === 'roles' ? (
        <RolesSettings />
      ) : section === 'teams' ? (
        <TeamsSettings />
      ) : (
        <AvatarPacksSettings />
      )}
    </div>
  )
}
