import { label, type LabelKey } from '../../../../shared/labels'
import { AvatarPacksSettings } from './avatar-packs-settings'
import { ProjectsSettings } from './projects-settings'
import { RolesSettings } from './roles-settings'
import { TeamsSettings } from './teams-settings'

/** The agent-system settings sections. */
export type AgentSection = 'roles' | 'avatars' | 'teams' | 'projects'

const SECTION_META: Record<AgentSection, { title: LabelKey; hint: LabelKey }> = {
  roles: { title: 'settings.agents.roles', hint: 'settings.agents.rolesHint' },
  avatars: { title: 'settings.agents.avatars', hint: 'avatars.description' },
  teams: { title: 'settings.agents.teams', hint: 'settings.agents.teamsHint' },
  projects: { title: 'settings.agents.projects', hint: 'settings.agents.projectsHint' }
}

/** Roles, avatar styles, teams, and projects for the agent system. */
export function AgentSettings({ section }: { section: AgentSection }): React.JSX.Element {
  const meta = SECTION_META[section]

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-medium">{label(meta.title)}</h2>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">{label(meta.hint)}</p>
      </div>
      {section === 'roles' ? (
        <RolesSettings />
      ) : section === 'avatars' ? (
        <AvatarPacksSettings />
      ) : section === 'teams' ? (
        <TeamsSettings />
      ) : (
        <ProjectsSettings />
      )}
    </div>
  )
}
