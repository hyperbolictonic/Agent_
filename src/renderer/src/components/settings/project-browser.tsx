import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { Stack, Title } from '@/components/common'
import { AddCard, CardGrid, SettingsCard } from './settings-cards'

function ProjectCard({
  project,
  onOpen
}: {
  project: Project
  onOpen: () => void
}): React.JSX.Element {
  return (
    <SettingsCard id={`project-card-${project.id}`} onClick={onOpen} className="flex-col">
      <span className="flex w-full items-center gap-2">
        <Title truncate className="min-w-0">
          {project.name}
        </Title>
        <span className="ms-auto text-xs text-muted-foreground">
          {project.teams?.length
            ? label(project.teams.length === 1 ? 'projects.teamOne' : 'projects.teamCount', {
                count: project.teams.length
              })
            : label(
                project.participants.length === 1 ? 'projects.memberOne' : 'projects.memberCount',
                { count: project.participants.length }
              )}
        </span>
      </span>
      <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
        {project.brief || label('projects.noBrief')}
      </span>
      <span className="break-all text-[11px] text-muted-foreground">{project.folder}</span>
    </SettingsCard>
  )
}

/** Project cards with a New project card first. */
export function ProjectBrowser({
  projects,
  onOpen,
  onNew
}: {
  projects: Project[]
  onOpen: (project: Project) => void
  onNew: () => void
}): React.JSX.Element {
  return (
    <Stack>
      <CardGrid>
        <AddCard id="project-add-card" label={label('projects.new')} onClick={onNew} />
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} onOpen={() => onOpen(project)} />
        ))}
      </CardGrid>
    </Stack>
  )
}
