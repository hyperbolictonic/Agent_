import { useLayoutEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { AgentRole } from '../../../../shared/types'
import { HintText } from '@/components/common'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'
import { ConfirmDialog } from './confirm-dialog'
import { DetailHeader, PanelFlow } from './panel-flow'
import { RoleBrowser } from './role-browser'
import { RoleCreateDialog } from './role-create-dialog'
import { RoleEditor, type RolePatch } from './role-editor'
import { usePanelFlow } from './use-panel-flow'

function RoleDetailSection({
  role,
  defaultPackID,
  onSave,
  onDelete,
  onBack
}: {
  role: AgentRole
  defaultPackID: string | null
  onSave: (patch: RolePatch) => void
  onDelete: () => Promise<void>
  onBack: () => void
}): React.JSX.Element {
  const [dirty, setDirty] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const requestBack = (): void => {
    if (dirty) setDiscardOpen(true)
    else onBack()
  }

  return (
    <>
      <DetailHeader backLabel={label('roles.back')} onBack={requestBack} />
      <RoleEditor
        role={role}
        defaultPackID={defaultPackID}
        onDirtyChange={setDirty}
        onSave={onSave}
        onDelete={() => setDeleting(true)}
      />

      <ConfirmDialog
        open={discardOpen}
        title={label('roles.discard.title')}
        description={label('roles.discard.description')}
        confirmLabel={label('roles.discard')}
        cancelLabel={label('roles.keepEditing')}
        onConfirm={() => {
          setDiscardOpen(false)
          onBack()
        }}
        onOpenChange={setDiscardOpen}
      />

      <ConfirmDialog
        open={deleting}
        title={label('roles.delete')}
        description={label('roles.deleteConfirm')}
        confirmLabel={label('roles.delete')}
        cancelLabel={label('common.cancel')}
        destructive
        onConfirm={() => {
          setDeleting(false)
          void onDelete()
        }}
        onOpenChange={setDeleting}
      />
    </>
  )
}

/** Role library: browse the grid, then edit one role at a time. */
export function RolesSettings(): React.JSX.Element {
  const roles = useAgentSettingsStore((state) => state.roles)
  const defaultAvatarPack = useAgentSettingsStore((state) => state.defaultAvatarPack)
  const error = useAgentSettingsStore((state) => state.error)
  const updateRole = useAgentSettingsStore((state) => state.updateRole)
  const removeRole = useAgentSettingsStore((state) => state.removeRole)
  const flow = usePanelFlow(roles, (role) => role.id)
  const [creating, setCreating] = useState(false)
  const restoreFocusID = useRef<string | null>(null)

  useLayoutEffect(() => {
    if (flow.selected || !restoreFocusID.current) return
    const target = document.getElementById(restoreFocusID.current)
    restoreFocusID.current = null
    target?.focus()
  }, [flow.selected])

  const openRole = (role: AgentRole): void => {
    restoreFocusID.current = `role-card-${role.id}`
    flow.open(role)
  }

  const backToList = (): void => {
    flow.back()
  }

  const save = async (patch: RolePatch): Promise<void> => {
    if (!flow.selected) return
    await updateRole({ id: flow.selected.id, ...patch })
  }

  const remove = async (): Promise<void> => {
    if (!flow.selected || flow.selected.builtin) return
    restoreFocusID.current = 'role-add-card'
    await removeRole(flow.selected.id)
    backToList()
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
          <RoleBrowser
            roles={roles}
            defaultPackID={defaultAvatarPack}
            onOpen={openRole}
            onNew={() => setCreating(true)}
          />
        }
        detail={
          flow.selected ? (
            <RoleDetailSection
              key={flow.selected.id}
              role={flow.selected}
              defaultPackID={defaultAvatarPack}
              onSave={(patch) => void save(patch)}
              onDelete={remove}
              onBack={backToList}
            />
          ) : null
        }
      />

      <RoleCreateDialog open={creating} onOpenChange={setCreating} onCreated={openRole} />
    </>
  )
}
