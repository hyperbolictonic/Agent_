import { useRef } from 'react'
import { label } from '../../../../shared/labels'
import { MetaText, PageColumn, Title, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useToolboxStore } from '@/stores/toolbox-store'
import { ToolboxWorkspace } from './toolbox-manager'

/**
 * The Toolbox's home in Settings: a compact section header with the nav
 * shortcut toggle and the shared New tool action, over the same workspace the
 * optional shortcut view renders. It is a column that owns its scrolling, so
 * it fills the Settings content area directly.
 * @primitive Settings section hosting the Toolbox workspace.
 */
export function ToolboxSettings(): React.JSX.Element {
  const shortcut = useAppStore((state) => state.toolboxShortcut)
  const setShortcut = useAppStore((state) => state.setToolboxShortcut)
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)
  const newToolRef = useRef<HTMLButtonElement | null>(null)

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
          <Button ref={newToolRef} onClick={() => setCreateOpen(true)}>
            {label('toolbox.new')}
          </Button>
        </div>
      </header>
      <ToolboxWorkspace newToolRef={newToolRef} />
    </PageColumn>
  )
}
