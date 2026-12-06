import { useCallback, useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import { MetaText, PageColumn, Title, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useToolboxStore } from '@/stores/toolbox-store'
import { ToolboxProposalsDialog } from './toolbox-proposals-dialog'
import { ToolboxWorkspace } from './toolbox-manager'

/** The number on the Proposals button; null until a count is known. */
interface ProposalCount {
  count: number | null
  refresh(): Promise<number | null>
}

/**
 * The pending count behind the Proposals button. A failure leaves the count
 * unknown rather than zero, so the button stays enabled and uncounted.
 */
function useProposalCount(): ProposalCount {
  const [count, setCount] = useState<number | null>(null)
  const token = useRef(0)

  const refresh = useCallback(async (): Promise<number | null> => {
    const request = ++token.current
    try {
      const rows = await window.api.listToolProposals('pending')
      if (request !== token.current) return null
      setCount(rows.length)
      return rows.length
    } catch {
      if (request !== token.current) return null
      setCount(null)
      return null
    }
  }, [])

  return { count, refresh }
}

/** The Proposals button's text: counted once a count is known, never zeroed. */
function proposalsButtonLabel(count: number | null): string {
  return count === null
    ? label('toolbox.settings.proposals')
    : label('toolbox.proposals.count', { count })
}

/**
 * The Toolbox's home in Settings: a compact section header with the nav
 * shortcut toggle, the proposals review action and the shared New tool
 * action, over the same workspace the optional shortcut view renders. It owns
 * the pending count, the decision announcements and the workspace refresh
 * token, so a decision here is visible in the list without a remount.
 * @primitive Settings section hosting the Toolbox workspace.
 */
export function ToolboxSettings(): React.JSX.Element {
  const shortcut = useAppStore((state) => state.toolboxShortcut)
  const setShortcut = useAppStore((state) => state.setToolboxShortcut)
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)
  const newToolRef = useRef<HTMLButtonElement | null>(null)
  const proposalsRef = useRef<HTMLButtonElement | null>(null)
  const proposals = useProposalCount()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [refreshToken, setRefreshToken] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const wasOpen = useRef(false)
  const { refresh: refreshCount } = proposals

  useEffect(() => {
    void refreshCount()
  }, [refreshCount])

  // Closing the dialog hands focus back to the button that opened it.
  useEffect(() => {
    if (!dialogOpen && wasOpen.current) proposalsRef.current?.focus()
    wasOpen.current = dialogOpen
  }, [dialogOpen])

  const openProposals = (): void => {
    void refreshCount()
    setDialogOpen(true)
  }

  const onDecided = (outcome: 'approved' | 'rejected' | 'gone'): void => {
    if (outcome !== 'gone') {
      setAnnouncement(
        label(outcome === 'approved' ? 'toolbox.proposals.approved' : 'toolbox.proposals.rejected')
      )
    }
    setRefreshToken((token) => token + 1)
    void refreshCount()
  }

  return (
    <PageColumn as="section" className="min-w-0 grow">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-border/60 px-6 py-4">
        <div className="min-w-0">
          <Title as="h2">{label('settings.tabs.toolbox')}</Title>
          <MetaText as="p">{label('toolbox.settings.description')}</MetaText>
        </div>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="flex w-64 items-start gap-2">
            <ToggleSwitch
              checked={shortcut}
              labelText={label('toolbox.settings.shortcut')}
              onChange={() => void setShortcut(!shortcut)}
            />
            <div className="min-w-0">
              <span className="block text-xs font-medium">
                {label('toolbox.settings.shortcut')}
              </span>
              <MetaText as="p">{label('toolbox.settings.shortcutHint')}</MetaText>
            </div>
          </div>
          <Button ref={proposalsRef} variant="outline" onClick={openProposals}>
            {proposalsButtonLabel(proposals.count)}
          </Button>
          <Button ref={newToolRef} onClick={() => setCreateOpen(true)}>
            {label('toolbox.new')}
          </Button>
        </div>
      </header>
      <div role="status" className="sr-only">
        {announcement}
      </div>
      <ToolboxWorkspace newToolRef={newToolRef} refreshToken={refreshToken} />
      {dialogOpen ? (
        <ToolboxProposalsDialog onClose={() => setDialogOpen(false)} onDecided={onDecided} />
      ) : null}
    </PageColumn>
  )
}
