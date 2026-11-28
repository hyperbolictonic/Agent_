import { useState } from 'react'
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

function roleIcon(iconRole: string, defaultPackID: string | null): { src?: string; color: string } {
  const preferred = AGENT_ICON_PACKS.find(
    (pack) => pack.id === defaultPackID && pack.roles[iconRole]
  )
  const pack = preferred ?? AGENT_ICON_PACKS.find((item) => item.roles[iconRole])
  return { src: pack?.roles[iconRole], color: pack?.defaultColor ?? '#e7e5e4' }
}

function RoleRoster({
  roles,
  selectedID,
  defaultPackID,
  onSelect,
  onNew
}: {
  roles: AgentRole[]
  selectedID: string
  defaultPackID: string | null
  onSelect: (id: string) => void
  onNew: () => void
}): React.JSX.Element {
  return (
    <div className="flex w-52 shrink-0 flex-col gap-2 border-r border-border/60 pr-3">
      <Button variant="outline" size="sm" onClick={onNew}>
        {label('roles.new')}
      </Button>
      <div className="flex max-h-[32rem] flex-col gap-1 overflow-y-auto pr-1">
        {roles.map((role) => {
          const icon = roleIcon(role.iconRole, defaultPackID)
          const selected = role.id === selectedID
          return (
            <button
              key={role.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(role.id)}
              className={
                selected
                  ? 'flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-left text-sm'
                  : 'flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50'
              }
            >
              <AgentAvatar
                name={role.name}
                color={icon.color}
                src={icon.src}
                background={icon.color}
              />
              <span className="truncate">{role.name}</span>
              {role.builtin ? null : (
                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                  {label('roles.custom')}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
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

function RoleEditor({
  role,
  defaultPackID,
  onSave,
  onDelete
}: {
  role: AgentRole
  defaultPackID: string | null
  onSave: (patch: {
    name: string
    summary: string
    iconRole: string
    instructions: string
    toolPolicy: Record<string, ToolPermission>
  }) => void
  onDelete: () => void
}): React.JSX.Element {
  const [name, setName] = useState(role.name)
  const [summary, setSummary] = useState(role.summary)
  const [iconRole, setIconRole] = useState(role.iconRole)
  const [instructions, setInstructions] = useState(role.instructions)
  const [toolPolicy, setToolPolicy] = useState(role.toolPolicy)
  const icon = roleIcon(iconRole, defaultPackID)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onSave({ name: name.trim(), summary, iconRole, instructions, toolPolicy })
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-medium">{name || role.name}</h2>
            <Badge variant="secondary">
              {label(role.builtin ? 'roles.builtin' : 'roles.custom')}
            </Badge>
          </div>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {summary || label('roles.summaryPlaceholder')}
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

/** Role library editor for the agent system. */
export function RolesSettings(): React.JSX.Element {
  const roles = useAgentSettingsStore((state) => state.roles)
  const defaultAvatarPack = useAgentSettingsStore((state) => state.defaultAvatarPack)
  const error = useAgentSettingsStore((state) => state.error)
  const createRole = useAgentSettingsStore((state) => state.createRole)
  const updateRole = useAgentSettingsStore((state) => state.updateRole)
  const removeRole = useAgentSettingsStore((state) => state.removeRole)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const selected = roles.find((role) => role.id === selectedID) ?? roles[0]

  const create = async (): Promise<void> => {
    const role = await createRole({ name: label('roles.newName'), iconRole: 'personal-assistant' })
    if (role) setSelectedID(role.id)
  }

  const save = async (patch: {
    name: string
    summary: string
    iconRole: string
    instructions: string
    toolPolicy: Record<string, ToolPermission>
  }): Promise<void> => {
    if (!selected) return
    await updateRole({ id: selected.id, ...patch })
  }

  const remove = async (): Promise<void> => {
    if (!selected || selected.builtin) return
    if (!window.confirm(label('roles.deleteConfirm'))) return
    await removeRole(selected.id)
    setSelectedID(null)
  }

  return (
    <div className="flex gap-4">
      <RoleRoster
        roles={roles}
        selectedID={selected?.id ?? ''}
        defaultPackID={defaultAvatarPack}
        onSelect={setSelectedID}
        onNew={() => void create()}
      />
      <div className="flex-1 basis-0 min-w-0">
        {error ? <HintText tone="danger">{error}</HintText> : null}
        {selected ? (
          <RoleEditor
            key={selected.id}
            role={selected}
            defaultPackID={defaultAvatarPack}
            onSave={(patch) => void save(patch)}
            onDelete={() => void remove()}
          />
        ) : (
          <HintText>{label('roles.noSelection')}</HintText>
        )}
      </div>
    </div>
  )
}
