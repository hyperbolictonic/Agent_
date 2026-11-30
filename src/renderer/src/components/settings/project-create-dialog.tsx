import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { CreateDialog, HintText, Stack } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useProjectStore } from '@/stores/project-store'

/**
 * Name a new project and choose its root folder.
 * @surface project.create - Choose a folder and name for a new project.
 */
export function ProjectCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (project: Project) => void
}): React.JSX.Element {
  const createProject = useProjectStore((state) => state.create)
  const [name, setName] = useState('')
  const [folder, setFolder] = useState('')
  const [choosing, setChoosing] = useState(false)

  const change = (next: boolean): void => {
    if (!next) {
      setName('')
      setFolder('')
    }
    onOpenChange(next)
  }

  const chooseFolder = async (): Promise<void> => {
    setChoosing(true)
    try {
      const chosen = await window.api.chooseWorkspaceFolder()
      if (chosen) setFolder(chosen)
    } finally {
      setChoosing(false)
    }
  }

  const create = async (): Promise<void> => {
    const value = name.trim()
    if (!value || !folder) return
    const project = await createProject({ name: value, folder })
    if (!project) return
    change(false)
    onCreated(project)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('projects.create.title')}
      description={label('projects.create.description')}
      submitDisabled={!name.trim() || !folder}
      onSubmit={create}
    >
      <Stack>
        <Input
          aria-label={label('projects.name')}
          placeholder={label('projects.namePlaceholder')}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={folder}>
            {folder || label('projects.folderHint')}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={choosing}
            onClick={() => void chooseFolder()}
          >
            {label('projects.chooseFolder')}
          </Button>
        </div>
        <HintText className="p-0">{label('projects.folderHint')}</HintText>
      </Stack>
    </CreateDialog>
  )
}
