import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { roleName } from '../../../../shared/roles'
import { AGENT_ICON_PACKS } from '@/lib/agent-icons'
import { BackgroundSwatches, HintText, ToggleSwitch } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

const PREVIEW_ROLES = ['researcher', 'marketer', 'coder']

function PackCard({
  pack,
  enabled,
  isDefault,
  canDisable,
  onToggle,
  onDefault
}: {
  pack: (typeof AGENT_ICON_PACKS)[number]
  enabled: boolean
  isDefault: boolean
  canDisable: boolean
  onToggle: () => void
  onDefault: () => void
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border p-4',
        !enabled && 'opacity-60'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium">{pack.name}</div>
          <HintText className="p-0">
            {label('avatars.packRoles', { count: Object.keys(pack.roles).length })}
          </HintText>
        </div>
        <ToggleSwitch
          checked={enabled}
          disabled={enabled && !canDisable}
          labelText={label('avatars.toggle', { name: pack.name })}
          onChange={onToggle}
        />
      </div>

      <div className="flex gap-2">
        {PREVIEW_ROLES.map((role) => {
          const src = pack.roles[role]
          return src ? (
            <AgentAvatar
              key={role}
              name={roleName(role)}
              color={pack.defaultColor}
              src={src}
              size="lg"
            />
          ) : null
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        {isDefault ? <Badge variant="secondary">{label('avatars.default')}</Badge> : null}
        <Button
          variant="outline"
          size="sm"
          className="ms-auto"
          disabled={!enabled || isDefault}
          onClick={onDefault}
        >
          {label('avatars.setDefault')}
        </Button>
      </div>
    </div>
  )
}

/** Enable or disable avatar styles, and choose the default style and background. */
export function AvatarPacksSettings(): React.JSX.Element {
  const disabled = useAgentSettingsStore((state) => state.disabledAvatarPacks)
  const defaultPack = useAgentSettingsStore((state) => state.defaultAvatarPack)
  const defaultBackground = useAgentSettingsStore((state) => state.defaultAvatarBackground)
  const error = useAgentSettingsStore((state) => state.error)
  const setAvatarPackEnabled = useAgentSettingsStore((state) => state.setAvatarPackEnabled)
  const setDefaultAvatarPack = useAgentSettingsStore((state) => state.setDefaultAvatarPack)
  const setDefaultAvatarBackground = useAgentSettingsStore(
    (state) => state.setDefaultAvatarBackground
  )

  const enabledPacks = AGENT_ICON_PACKS.filter((pack) => !disabled.includes(pack.id))
  const effectiveDefault =
    enabledPacks.find((pack) => pack.id === defaultPack)?.id ?? enabledPacks[0]?.id ?? null

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
        <div>
          <div className="text-sm font-medium leading-5">{label('avatars.defaultBackground')}</div>
          <HintText className="p-0">{label('avatars.defaultBackgroundHint')}</HintText>
        </div>
        <BackgroundSwatches
          value={defaultBackground}
          onChange={(color) => void setDefaultAvatarBackground(color)}
        />
      </div>
      <HintText className="p-0">{label('avatars.disabledHint')}</HintText>
      {error ? <HintText tone="danger">{error}</HintText> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {AGENT_ICON_PACKS.map((pack) => (
          <PackCard
            key={pack.id}
            pack={pack}
            enabled={!disabled.includes(pack.id)}
            isDefault={pack.id === effectiveDefault}
            canDisable={enabledPacks.length > 1}
            onToggle={() => void setAvatarPackEnabled(pack.id, disabled.includes(pack.id))}
            onDefault={() => void setDefaultAvatarPack(pack.id)}
          />
        ))}
      </div>
      <HintText className="p-0">{label('avatars.defaultHint')}</HintText>
    </div>
  )
}
