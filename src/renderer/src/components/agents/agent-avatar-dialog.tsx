import { useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { BackgroundSwatches, LabeledField } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { AgentIconRef, Bot } from '../../../../shared/types'
import { AGENT_ROLES, roleName } from '../../../../shared/roles'
import { AGENT_ICON_PACKS } from '@/lib/agent-icons'
import type { AgentIconPack } from '@/lib/agent-icons'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

type AvatarPatch = {
  avatar: AgentIconRef | null
  avatarBackground: string | null
}

function initialPickerState(
  bot: Bot,
  packs: AgentIconPack[],
  fallback: AgentIconPack | undefined,
  defaultBackground: string | null
): {
  packID: string
  role: string
  background: string | null
} {
  const avatar = bot.avatar
  const current = avatar ? packs.find((item) => item.id === avatar.pack) : undefined
  const pack = current ?? fallback ?? packs[0] ?? AGENT_ICON_PACKS[0]
  const role =
    avatar?.role && pack?.roles[avatar.role]
      ? avatar.role
      : (AGENT_ROLES.find((slug) => pack?.roles[slug]) ?? '')
  return {
    packID: pack?.id ?? '',
    role,
    background: bot.avatarBackground === undefined ? defaultBackground : bot.avatarBackground
  }
}

function PickerSection({
  name,
  children
}: {
  name: string
  children: React.ReactNode
}): React.JSX.Element {
  return <LabeledField label={name}>{children}</LabeledField>
}

function RoleGrid({
  roles,
  role,
  color,
  background,
  onSelect
}: {
  roles: Record<string, string>
  role: string
  color: string
  background: string | null
  onSelect: (role: string) => void
}): React.JSX.Element {
  return (
    <div className="grid max-h-72 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
      {AGENT_ROLES.map((slug) => {
        const src = roles[slug]
        const selected = slug === role
        return (
          <button
            key={slug}
            type="button"
            disabled={!src}
            aria-pressed={selected}
            aria-label={roleName(slug)}
            onClick={() => onSelect(slug)}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition-colors',
              selected
                ? 'border-ring bg-muted ring-1 ring-ring/25'
                : 'border-transparent hover:bg-muted/50',
              !src && 'cursor-not-allowed opacity-30'
            )}
          >
            <AgentAvatar
              name={roleName(slug)}
              color={color}
              src={src}
              background={background}
              size="lg"
            />
            <span className="line-clamp-2 text-[11px] leading-tight text-muted-foreground">
              {roleName(slug)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function AvatarPreview({
  name,
  color,
  src,
  background
}: {
  name: string
  color: string
  src?: string
  background: string | null
}): React.JSX.Element {
  return (
    <div className="flex items-end gap-3 rounded-lg border border-border bg-muted/30 p-2">
      {(['sm', 'default', 'lg', 'xl'] as const).map((size) => (
        <div key={size} className="flex flex-col items-center gap-1">
          <AgentAvatar name={name} color={color} src={src} background={background} size={size} />
          <span className="text-[10px] text-muted-foreground">
            {size === 'sm' ? 24 : size === 'default' ? 32 : size === 'lg' ? 40 : 64}
          </span>
        </div>
      ))}
    </div>
  )
}

function PickerTopRow({
  bot,
  pack,
  packs,
  role,
  background,
  onStyleChange
}: {
  bot: Bot
  pack: AgentIconPack
  packs: AgentIconPack[]
  role: string
  background: string | null
  onStyleChange: (packID: string) => void
}): React.JSX.Element {
  return (
    <div className="flex items-end justify-between gap-4">
      <PickerSection name={label('agentAvatar.style')}>
        <Select
          value={pack.id}
          onValueChange={(value) => {
            if (value) onStyleChange(value)
          }}
          items={packs.map((item) => ({ value: item.id, label: item.name }))}
        >
          <SelectTrigger className="w-40" aria-label={label('agentAvatar.style')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {packs.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PickerSection>
      <PickerSection name={label('agentAvatar.preview')}>
        <AvatarPreview
          name={bot.name}
          color={bot.color}
          src={pack.roles[role]}
          background={background}
        />
      </PickerSection>
    </div>
  )
}

function RoleSection({
  pack,
  role,
  color,
  background,
  onSelect
}: {
  pack: AgentIconPack
  role: string
  color: string
  background: string | null
  onSelect: (role: string) => void
}): React.JSX.Element {
  const missing = AGENT_ROLES.some((slug) => !pack.roles[slug])
  return (
    <PickerSection name={label('agentAvatar.role')}>
      <RoleGrid
        roles={pack.roles}
        role={role}
        color={color}
        background={background}
        onSelect={onSelect}
      />
      {missing ? <p className="meta-copy">{label('agentAvatar.unavailableHint')}</p> : null}
    </PickerSection>
  )
}

function PickerFooter({
  hasAvatar,
  canSave,
  onInitials,
  onUse,
  onClose
}: {
  hasAvatar: boolean
  canSave: boolean
  onInitials: () => void
  onUse: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <DialogFooter>
      {hasAvatar ? (
        <Button variant="ghost" type="button" className="mr-auto" onClick={onInitials}>
          {label('agentAvatar.useInitials')}
        </Button>
      ) : null}
      <Button variant="outline" type="button" onClick={onClose}>
        {label('common.cancel')}
      </Button>
      <Button type="button" disabled={!canSave} onClick={onUse}>
        {label('agentAvatar.use')}
      </Button>
    </DialogFooter>
  )
}

function AvatarPickerForm({
  bot,
  onSave,
  onClose
}: {
  bot: Bot
  onSave: (patch: AvatarPatch) => void
  onClose: () => void
}): React.JSX.Element {
  const disabledPacks = useAgentSettingsStore((state) => state.disabledAvatarPacks)
  const defaultPackID = useAgentSettingsStore((state) => state.defaultAvatarPack)
  const defaultBackground = useAgentSettingsStore((state) => state.defaultAvatarBackground)
  const currentPackID = bot.avatar?.pack
  const basePacks = AGENT_ICON_PACKS.filter(
    (item) => !disabledPacks.includes(item.id) || item.id === currentPackID
  )
  const fallbackPack =
    basePacks.find((item) => item.id === defaultPackID) ?? basePacks[0] ?? AGENT_ICON_PACKS[0]
  const packs = basePacks.length > 0 ? basePacks : fallbackPack ? [fallbackPack] : []
  const initial = initialPickerState(bot, packs, fallbackPack, defaultBackground)
  const [packID, setPackID] = useState(initial.packID)
  const [role, setRole] = useState(initial.role)
  const [background, setBackground] = useState<string | null>(initial.background)
  const pack = packs.find((item) => item.id === packID) ?? fallbackPack ?? AGENT_ICON_PACKS[0]

  if (!pack) return <></>

  const changeStyle = (id: string): void => {
    const next = packs.find((item) => item.id === id)
    if (!next) return
    setPackID(id)
    if (!next.roles[role]) {
      setRole(AGENT_ROLES.find((slug) => next.roles[slug]) ?? '')
    }
  }

  const save = (avatar: AgentIconRef | null): void => {
    if (avatar && !pack.roles[role]) return
    onSave({ avatar, avatarBackground: background })
  }

  return (
    <>
      <PickerTopRow
        bot={bot}
        pack={pack}
        packs={packs}
        role={role}
        background={background}
        onStyleChange={changeStyle}
      />
      <RoleSection
        pack={pack}
        role={role}
        color={bot.color}
        background={background}
        onSelect={setRole}
      />
      <PickerSection name={label('agentAvatar.background')}>
        <BackgroundSwatches value={background} onChange={setBackground} />
      </PickerSection>
      <PickerFooter
        hasAvatar={!!bot.avatar}
        canSave={!!pack.roles[role]}
        onInitials={() => save(null)}
        onUse={() => save({ kind: 'icon', pack: pack.id, role })}
        onClose={onClose}
      />
    </>
  )
}

/**
 * Pick the icon style, role, and background for an agent avatar.
 * @chrome custom - Options repaint a live avatar preview instead of a submit form.
 * @surface agent.avatar - Choose an agent icon style, role, and background.
 */
export function AgentAvatarDialog({
  bot,
  open,
  onOpenChange,
  onSave
}: {
  bot: Bot | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (patch: AvatarPatch) => void
}): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{label('agentAvatar.title')}</DialogTitle>
          <DialogDescription>{label('agentAvatar.description')}</DialogDescription>
        </DialogHeader>
        {bot ? (
          <AvatarPickerForm
            key={`${bot.id}:${open}`}
            bot={bot}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
