import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { Grow, HintText, PageColumn, Title } from '@/components/common'
import { Button } from '@/components/ui/button'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { agentIconFor } from '@/lib/agent-icons'
import type { Bot } from '../../../../shared/types'
import { useAppStore } from '@/stores/app-store'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { AgentAvatarDialog } from './agent-avatar-dialog'
import { AgentSetup } from './agent-setup'

function Row({ name, children }: { name: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <span className="text-muted-foreground">{name}</span>
      <span className="break-words">{children}</span>
    </div>
  )
}

function BackgroundField({ bot }: { bot: Bot }): React.JSX.Element {
  const defaultBackground = useAgentSettingsStore((state) => state.defaultAvatarBackground)
  const background = bot.avatarBackground === undefined ? defaultBackground : bot.avatarBackground
  return (
    <Row name={label('agents.background')}>
      <span className="inline-flex items-center gap-2">
        <span
          className="size-4 shrink-0 rounded border border-border"
          style={
            background
              ? { backgroundColor: background }
              : {
                  backgroundImage: 'repeating-conic-gradient(#d4d4d8 0% 25%, #fafafa 0% 50%)',
                  backgroundSize: '6px 6px'
                }
          }
        />
        {background ?? label('agents.transparent')}
      </span>
    </Row>
  )
}

function AgentProfile({
  bot,
  onChangeAvatar
}: {
  bot: Bot
  onChangeAvatar: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-5">
        <AgentAvatar
          name={bot.name}
          color={bot.color}
          src={agentIconFor(bot.avatar)}
          background={bot.avatarBackground}
          size="xl"
        />
        <Grow as="div">
          <h2 className="truncate text-lg font-medium">{bot.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{label('agents.avatarDescription')}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={onChangeAvatar}>
            {label('agents.changeAvatar')}
          </Button>
        </Grow>
      </div>

      <div className="rounded-lg border border-border p-4 text-sm">
        <Title as="h3" className="mb-2">
          {label('agents.profile')}
        </Title>
        <div className="flex flex-col gap-2">
          <Row name={label('agents.workspace')}>{bot.workspace}</Row>
          <Row name={label('agents.created')}>{new Date(bot.createdAt).toLocaleDateString()}</Row>
          <BackgroundField bot={bot} />
        </div>
      </div>
    </div>
  )
}

/** Manage the selected agent's profile and appearance. */
export function AgentManager(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const selectedAgentID = useAppStore((state) => state.selectedAgentID)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const updateBot = useAppStore((state) => state.updateBot)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const selected =
    bots.find((bot) => bot.id === selectedAgentID) ??
    bots.find((bot) => bot.id === activeBotID) ??
    bots[0]

  return (
    <PageColumn>
      <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-6">
        <SidebarTrigger className="me-3" />
        <div className="min-w-0">
          <Title as="h1" truncate>
            {label('agents.manageTitle')}
          </Title>
          <p className="truncate text-[11px] text-muted-foreground">
            {label('agents.manageDetail')}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-6 py-6">
          {selected ? (
            <>
              <AgentProfile bot={selected} onChangeAvatar={() => setAvatarOpen(true)} />
              <AgentSetup bot={selected} />
            </>
          ) : (
            <HintText>{label('agents.empty')}</HintText>
          )}
        </div>
      </div>

      <AgentAvatarDialog
        bot={selected ?? null}
        open={avatarOpen}
        onOpenChange={setAvatarOpen}
        onSave={(patch) => {
          if (!selected) return
          void updateBot(selected.id, patch)
          setAvatarOpen(false)
        }}
      />
    </PageColumn>
  )
}
