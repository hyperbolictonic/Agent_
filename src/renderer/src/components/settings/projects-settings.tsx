import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { HintText } from '@/components/common'
import { useProjectStore } from '@/stores/project-store'
import { SettingsDetailSection } from './detail-section'
import { PanelFlow } from './panel-flow'
import { ProjectBrowser } from './project-browser'
import { ProjectCreateDialog } from './project-create-dialog'
import { ProjectEditor, type ProjectPatch } from './project-editor'
import { usePanelFlow } from './use-panel-flow'

function ProjectDetailSection({
  project,
  onSave,
  onDelete,
  onBack
}: {
  project: Project
  onSave: (patch: ProjectPatch) => void
  onDelete: () => Promise<void>
  onBack: () => void
}): React.JSX.Element {
  return (
    <SettingsDetailSection
      backLabel={label('projects.back')}
      discard={{
        title: label('projects.discard.title'),
        description: label('projects.discard.description'),
        label: label('projects.discard'),
        keepLabel: label('projects.keepEditing')
      }}
      remove={{
        title: label('projects.delete'),
        description: label('projects.deleteConfirm'),
        label: label('projects.delete')
      }}
      onBack={onBack}
      onDelete={onDelete}
    >
      {({ onDirtyChange, requestDelete }) => (
        <ProjectEditor
          project={project}
          onDirtyChange={onDirtyChange}
          onSave={onSave}
          onDelete={requestDelete}
        />
      )}
    </SettingsDetailSection>
  )
}

/** Project folders: browse the cards, then edit one project at a time. */
export function ProjectsSettings(): React.JSX.Element {
  const projects = useProjectStore((state) => state.projects)
  const error = useProjectStore((state) => state.error)
  const updateProject = useProjectStore((state) => state.update)
  const removeProject = useProjectStore((state) => state.remove)
  const flow = usePanelFlow(projects, (project) => project.id)
  const [creating, setCreating] = useState(false)

  const openProject = (project: Project): void => {
    flow.open(project, `project-card-${project.id}`)
  }

  const backToList = (): void => {
    if (flow.selected) flow.back(`project-card-${flow.selected.id}`)
    else flow.back()
  }

  const save = async (patch: ProjectPatch): Promise<void> => {
    if (!flow.selected) return
    await updateProject({ projectID: flow.selected.id, ...patch })
  }

  const remove = async (): Promise<void> => {
    if (!flow.selected) return
    await removeProject(flow.selected.id)
    flow.back('project-add-card')
  }

  return (
    <>
      {error ? (
        <div role="alert">
          <HintText tone="danger">{error}</HintText>
        </div>
      ) : null}

      <PanelFlow
        list={
          <ProjectBrowser
            projects={projects}
            onOpen={openProject}
            onNew={() => setCreating(true)}
          />
        }
        detail={
          flow.selected ? (
            <ProjectDetailSection
              key={flow.selected.id}
              project={flow.selected}
              onSave={(patch) => void save(patch)}
              onDelete={remove}
              onBack={backToList}
            />
          ) : null
        }
      />

      <ProjectCreateDialog open={creating} onOpenChange={setCreating} onCreated={openProject} />
    </>
  )
}
