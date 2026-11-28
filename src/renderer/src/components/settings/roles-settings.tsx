import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import { AGENT_ROLES, ROLE_TOOLS, roleName, type RoleTool } from '../../../../shared/roles'
import type { AgentRole, ToolPermission } from '../../../../shared/types'
import { AGENT_ICON_PACKS } from '@/lib/agent-icons'
import { HintText, LabeledField } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'
import { ConfirmDialog } from './confirm-dialog'
import { DetailHeader, PanelFlow } from './panel-flow'
import { RoleCreateDialog } from './role-create-dialog'
import { AddCard, CardGrid, SettingsCard } from './settings-cards'
import { usePanelFlow } from './use-panel-flow'

type RolePatch = {
  name: string
  summary: string
  iconRole: string
  instructions: string
  toolPolicy: Record<string, ToolPermission>
}

function roleIcon(iconRole: string, defaultPackID: string | null): { src?: string; color: string } {
  const preferred = AGENT_ICON_PACKS.find(
    (pack) => pack.id === defaultPackID && pack.roles[iconRole]
  )
  const pack = preferred ?? AGENT_ICON_PACKS.find((item) => item.roles[iconRole])
  return { src: pack?.roles[iconRole], color: pack?.defaultColor ?? '#e7e5e4' }
}

function RoleCard({
  role,
  defaultPackID,
  onOpen
}: {
  role: AgentRole
  defaultPackID: string | null
  onOpen: () => void
}): React.JSX.Element {
  const icon = roleIcon(role.iconRole, defaultPackID)
  return (
    <SettingsCard id={`role-card-${role.id}`} onClick={onOpen} className="flex-col">
      <span className="flex w-full items-center gap-3">
        <AgentAvatar name={role.name} color={icon.color} src={icon.src} background={icon.color} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="min-w-0 truncate text-sm font-medium">{role.name}</span>
          {role.builtin ? null : <Badge variant="secondary">{label('roles.custom')}</Badge>}
        </span>
      </span>
      <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
        {role.summary || label('roles.noSummary')}
      </span>
    </SettingsCard>
  )
}

function RoleGrid({
  roles,
  defaultPackID,
  onOpen,
  onNew
}: {
  roles: AgentRole[]
  defaultPackID: string | null
  onOpen: (role: AgentRole) => void
  onNew: () => void
}): React.JSX.Element {
  return (
    <CardGrid>
      <AddCard id="role-add-card" label={label('roles.new')} onClick={onNew} />
      {roles.map((role) => (
        <RoleCard
          key={role.id}
          role={role}
          defaultPackID={defaultPackID}
          onOpen={() => onOpen(role)}
        />
      ))}
    </CardGrid>
  )
}

function PermissionSelect({
  tool,
  value,
  onChange
}: {
  tool: RoleTool
  value: ToolPermission
  onChange: (value: ToolPermission) => void
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <div className="text-sm">{tool.name}</div>
        <HintText className="p-0">{tool.description}</HintText>
      </div>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next === 'allow' || next === 'ask' || next === 'deny') onChange(next)
        }}
        items={[
          { value: 'allow', label: label('roles.permission.allow') },
          { value: 'ask', label: label('roles.permission.ask') },
          { value: 'deny', label: label('roles.permission.deny') }
        ]}
      >
        <SelectTrigger size="sm" className="w-24 shrink-0" aria-label={tool.name}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="allow">{label('roles.permission.allow')}</SelectItem>
          <SelectItem value="ask">{label('roles.permission.ask')}</SelectItem>
          <SelectItem value="deny">{label('roles.permission.deny')}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}

function RoleIdentity({
  name,
  summary,
  iconRole,
  instructions,
  icon,
  onChange
}: {
  name: string
  summary: string
  iconRole: string
  instructions: string
  icon: { src?: string; color: string }
  onChange: (patch: {
    name?: string
    summary?: string
    iconRole?: string
    instructions?: string
  }) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <LabeledField as="label" label={label('roles.name')}>
          <Input
            aria-label={label('roles.name')}
            value={name}
            placeholder={label('roles.namePlaceholder')}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </LabeledField>
        <LabeledField as="label" label={label('roles.summary')}>
          <Input
            aria-label={label('roles.summary')}
            value={summary}
            placeholder={label('roles.summaryPlaceholder')}
            onChange={(event) => onChange({ summary: event.target.value })}
          />
        </LabeledField>
      </div>

      <LabeledField label={label('roles.icon')}>
        <div className="flex items-center gap-3">
          <AgentAvatar
            name={name || roleName(iconRole)}
            color={icon.color}
            src={icon.src}
            background={icon.color}
            size="lg"
          />
          <Select
            value={iconRole}
            onValueChange={(value) => {
              if (value) onChange({ iconRole: value })
            }}
            items={AGENT_ROLES.map((role) => ({ value: role, label: roleName(role) }))}
          >
            <SelectTrigger className="w-56" aria-label={label('roles.icon')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGENT_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {roleName(role)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </LabeledField>

      <LabeledField as="label" label={label('roles.instructions')}>
        <Textarea
          aria-label={label('roles.instructions')}
          value={instructions}
          rows={5}
          placeholder={label('roles.instructionsPlaceholder')}
          onChange={(event) => onChange({ instructions: event.target.value })}
        />
      </LabeledField>
    </div>
  )
}

function RoleToolPolicy({
  toolPolicy,
  onChange
}: {
  toolPolicy: Record<string, ToolPermission>
  onChange: (toolID: string, value: ToolPermission) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('roles.toolAccess')}>
      <HintText className="p-0">{label('roles.toolAccessHint')}</HintText>
      <div className="mt-1 divide-y divide-border rounded-lg border border-border px-3">
        {ROLE_TOOLS.map((tool) => (
          <PermissionSelect
            key={tool.id}
            tool={tool}
            value={toolPolicy[tool.id] ?? tool.defaultPermission}
            onChange={(value) => onChange(tool.id, value)}
          />
        ))}
      </div>
    </LabeledField>
  )
}

function isDirty(role: AgentRole, fields: RolePatch): boolean {
  return (
    fields.name.trim() !== role.name ||
    fields.summary !== role.summary ||
    fields.iconRole !== role.iconRole ||
    fields.instructions !== role.instructions ||
    ROLE_TOOLS.some(
      (tool) =>
        (fields.toolPolicy[tool.id] ?? tool.defaultPermission) !==
        (role.toolPolicy[tool.id] ?? tool.defaultPermission)
    )
  )
}

function RoleEditor({
  role,
  defaultPackID,
  onDirtyChange,
  onSave,
  onDelete
}: {
  role: AgentRole
  defaultPackID: string | null
  onDirtyChange: (dirty: boolean) => void
  onSave: (patch: RolePatch) => void
  onDelete: () => void
}): React.JSX.Element {
  const [name, setName] = useState(role.name)
  const [summary, setSummary] = useState(role.summary)
  const [iconRole, setIconRole] = useState(role.iconRole)
  const [instructions, setInstructions] = useState(role.instructions)
  const [toolPolicy, setToolPolicy] = useState(role.toolPolicy)
  const icon = roleIcon(iconRole, defaultPackID)
  const dirty = isDirty(role, { name, summary, iconRole, instructions, toolPolicy })

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onSave({ name: name.trim(), summary, iconRole, instructions, toolPolicy })
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-medium">{name || role.name}</h3>
            <Badge variant="secondary">
              {label(role.builtin ? 'roles.builtin' : 'roles.custom')}
            </Badge>
          </div>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {summary || label('roles.noSummary')}
          </p>
        </div>
        {role.builtin ? null : (
          <Button variant="destructive" type="button" size="sm" onClick={onDelete}>
            {label('roles.delete')}
          </Button>
        )}
      </div>

      <RoleIdentity
        name={name}
        summary={summary}
        iconRole={iconRole}
        instructions={instructions}
        icon={icon}
        onChange={(patch) => {
          if (patch.name !== undefined) setName(patch.name)
          if (patch.summary !== undefined) setSummary(patch.summary)
          if (patch.iconRole !== undefined) setIconRole(patch.iconRole)
          if (patch.instructions !== undefined) setInstructions(patch.instructions)
        }}
      />

      <RoleToolPolicy
        toolPolicy={toolPolicy}
        onChange={(toolID, value) => {
          setToolPolicy((current) => ({ ...current, [toolID]: value }))
        }}
      />

      <div className="flex items-center justify-end gap-2">
        {role.builtin ? (
          <span className="mr-auto text-xs text-muted-foreground">{label('roles.deleteHint')}</span>
        ) : null}
        <Button type="submit" disabled={!name.trim()}>
          {label('roles.save')}
        </Button>
      </div>
    </form>
  )
}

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
          <RoleGrid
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
