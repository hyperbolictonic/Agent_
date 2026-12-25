import { BrainIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ReplyTextSize, ReplyTextTarget } from '../../../../shared/reply-text-settings'
import { EnumSelect, HintText, Stack } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { SettingsRow } from './settings-row'
import { SettingsSection } from './settings-section'
import { TerminalSettings } from './terminal-settings'

const SIZES: ReplyTextSize[] = ['small', 'medium', 'large']

function sizeLabel(size: ReplyTextSize): string {
  if (size === 'small') return label('settings.appearance.sizeSmall')
  if (size === 'medium') return label('settings.appearance.sizeMedium')
  return label('settings.appearance.sizeLarge')
}

function sizeOptions(): { value: ReplyTextSize; label: string }[] {
  return SIZES.map((size) => ({ value: size, label: sizeLabel(size) }))
}

function SizeRow({
  title,
  detail,
  value,
  onChange
}: {
  title: string
  detail: string
  value: ReplyTextSize
  onChange: (size: ReplyTextSize) => void
}): React.JSX.Element {
  return (
    <SettingsRow title={title} detail={detail}>
      <EnumSelect
        value={value}
        size="sm"
        ariaLabel={title}
        options={sizeOptions()}
        onChange={onChange}
      />
    </SettingsRow>
  )
}

/** A small live sample of the Thinking and tool traces at the chosen sizes. */
function ReplyPreview(): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={label('settings.appearance.preview')}
      className="rounded-lg border border-border/60 bg-muted/30 p-3"
    >
      <div
        className="flex items-center gap-2 text-muted-foreground"
        style={{ fontSize: 'var(--reply-thinking-title)' }}
      >
        <BrainIcon className="size-4" aria-hidden />
        <span>{label('settings.appearance.previewThinking')}</span>
      </div>
      <p className="mt-1 text-muted-foreground" style={{ fontSize: 'var(--reply-thinking-body)' }}>
        {label('settings.appearance.previewThought')}
      </p>
      <div
        className="mt-2 w-fit rounded-md border border-border/60 bg-background/50 px-2 py-1 font-mono text-muted-foreground"
        style={{ fontSize: 'var(--reply-tool-size)' }}
      >
        {label('settings.appearance.previewTools')}
      </div>
    </div>
  )
}

/** Choose the text sizes of Thinking traces and tool drawers, with a live sample. */
function ReplyTextSettings(): React.JSX.Element {
  const thinkingTextSize = useAppStore((state) => state.thinkingTextSize)
  const toolTextSize = useAppStore((state) => state.toolTextSize)
  const setReplyTextSize = useAppStore((state) => state.setReplyTextSize)
  const [saveError, setSaveError] = useState(false)

  const change = async (target: ReplyTextTarget, size: ReplyTextSize): Promise<void> => {
    setSaveError(false)
    await setReplyTextSize(target, size)
    const state = useAppStore.getState()
    const saved = target === 'thinking' ? state.thinkingTextSize : state.toolTextSize
    if (saved !== size) setSaveError(true)
  }

  return (
    <SettingsSection title={label('settings.appearance.replies')}>
      <SizeRow
        title={label('settings.appearance.thinkingSize')}
        detail={label('settings.appearance.thinkingSizeDetail')}
        value={thinkingTextSize}
        onChange={(size) => void change('thinking', size)}
      />
      <SizeRow
        title={label('settings.appearance.toolSize')}
        detail={label('settings.appearance.toolSizeDetail')}
        value={toolTextSize}
        onChange={(size) => void change('tools', size)}
      />
      <ReplyPreview />
      {saveError ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {label('settings.appearance.saveError')}
          </HintText>
        </div>
      ) : null}
    </SettingsSection>
  )
}

/**
 * Look and feel settings: the text sizes of agent reply details and the
 * terminal colour palette.
 */
export function AppearanceSettings(): React.JSX.Element {
  return (
    <Stack gap={4}>
      <ReplyTextSettings />
      <TerminalSettings />
    </Stack>
  )
}
