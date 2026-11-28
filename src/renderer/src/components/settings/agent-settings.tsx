import { label } from '../../../../shared/labels'
import { AvatarPacksSettings } from './avatar-packs-settings'
import { RolesSettings } from './roles-settings'

/** The agent-system settings sections. */
export type AgentSection = 'roles' | 'avatars'

/** Roles and avatar styles for the agent system. */
export function AgentSettings({ section }: { section: AgentSection }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-medium">
          {label(section === 'roles' ? 'settings.agents.roles' : 'settings.agents.avatars')}
        </h2>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          {label(section === 'roles' ? 'settings.agents.rolesHint' : 'avatars.description')}
        </p>
      </div>
      {section === 'roles' ? <RolesSettings /> : <AvatarPacksSettings />}
    </div>
  )
}
