import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { AgentRole } from '../../../../shared/types'
import { SearchField } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { filterRoles, type RoleKind } from './role-filter'
import { roleIcon } from './role-icon'
import { AddCard, CardGrid, SettingsCard } from './settings-cards'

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

function RoleFilters({
  query,
  onQueryChange,
  kind,
  onKindChange,
  shown,
  total
}: {
  query: string
  onQueryChange: (query: string) => void
  kind: RoleKind
  onKindChange: (kind: RoleKind) => void
  shown: number
  total: number
}): React.JSX.Element {
  const filtering = query.trim() !== '' || kind !== 'all'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchField
        value={query}
        onChange={onQueryChange}
        labelText={label('roles.search')}
        clearLabel={label('roles.search.clear')}
        className="min-w-48 flex-1 basis-64"
      />
      <Select
        value={kind}
        onValueChange={(next) => {
          if (next === 'all' || next === 'builtin' || next === 'custom') onKindChange(next)
        }}
        items={[
          { value: 'all', label: label('roles.filter.all') },
          { value: 'builtin', label: label('roles.builtin') },
          { value: 'custom', label: label('roles.custom') }
        ]}
      >
        <SelectTrigger size="sm" className="w-32" aria-label={label('roles.filter.label')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{label('roles.filter.all')}</SelectItem>
          <SelectItem value="builtin">{label('roles.builtin')}</SelectItem>
          <SelectItem value="custom">{label('roles.custom')}</SelectItem>
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground tabular-nums">
        {filtering
          ? label('roles.count', { shown, total })
          : label('roles.total', { count: total })}
      </span>
    </div>
  )
}

/** Search and filter the role cards, with a New role card first. */
export function RoleBrowser({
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
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<RoleKind>('all')
  const visible = filterRoles(roles, query, kind)

  const clear = (): void => {
    setQuery('')
    setKind('all')
  }

  return (
    <div className="flex flex-col gap-3">
      <RoleFilters
        query={query}
        onQueryChange={setQuery}
        kind={kind}
        onKindChange={setKind}
        shown={visible.length}
        total={roles.length}
      />
      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">{label('roles.noMatches')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={clear}>
              {label('roles.clearFilters')}
            </Button>
            <Button
              id="role-add-card"
              size="sm"
              onClick={() => {
                clear()
                onNew()
              }}
            >
              {label('roles.new')}
            </Button>
          </div>
        </div>
      ) : (
        <CardGrid>
          <AddCard
            id="role-add-card"
            label={label('roles.new')}
            onClick={() => {
              clear()
              onNew()
            }}
          />
          {visible.map((role) => (
            <RoleCard
              key={role.id}
              role={role}
              defaultPackID={defaultPackID}
              onOpen={() => onOpen(role)}
            />
          ))}
        </CardGrid>
      )}
    </div>
  )
}
