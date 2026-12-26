import { BrainIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type {
  ReplyHighlight,
  ReplyTextSize,
  ReplyTextTarget
} from '../../../../shared/reply-text-settings'
import { EnumSelect, HintText, Stack } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { SettingsRow } from './settings-row'
import { SettingsSection } from './settings-section'
import { TerminalSettings } from './terminal-settings'

const SIZES: ReplyTextSize[] = ['small', 'medium', 'large']
const HIGHLIGHTS: ReplyHighlight[] = ['grey', 'orange', 'blue', 'rose']

function sizeLabel(size: ReplyTextSize): string {
  if (size === 'small') return label('settings.appearance.sizeSmall')
  if (size === 'medium') return label('settings.appearance.sizeMedium')
  return label('settings.appearance.sizeLarge')
}

function sizeOptions(): { value: ReplyTextSize; label: string }[] {
  return SIZES.map((size) => ({ value: size, label: sizeLabel(size) }))
}

function highlightLabel(highlight: ReplyHighlight): string {
  if (highlight === 'orange') return label('settings.appearance.highlightOrange')
  if (highlight === 'blue') return label('settings.appearance.highlightBlue')
  if (highlight === 'rose') return label('settings.appearance.highlightRose')
  return label('settings.appearance.highlightGrey')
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

/** The four reply highlight presets, each with a swatch and its name. */
function HighlightPicker({
  value,
  onChange
}: {
  value: ReplyHighlight
  onChange: (highlight: ReplyHighlight) => void
}): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={label('settings.appearance.highlight')}
      className="flex flex-wrap justify-end gap-1"
    >
      {HIGHLIGHTS.map((highlight) => {
        const selected = value === highlight
        return (
          <button
            key={highlight}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(highlight)}
            className={cn(
              'flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
              selected
                ? 'border-foreground/40 bg-muted text-foreground'
                : 'border-border text-muted-foreground hover:bg-muted/40'
            )}
          >
            <span
              aria-hidden
              className="size-2.5 rounded-full"
              style={{ backgroundColor: `var(--reply-highlight-${highlight})` }}
            />
            {highlightLabel(highlight)}
          </button>
        )
      })}
    </div>
  )
}

/** A small live sample of the Thinking and tool traces, highlight and text sizes. */
function ReplyPreview(): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={label('settings.appearance.preview')}
      data-slot="bubble"
      data-variant="agent"
      className="rounded-lg border border-border/60 bg-muted/30 p-3"
    >
      <div
        className="flex items-center gap-2 text-[var(--chat-thinking)]"
        style={{ fontSize: 'var(--reply-thinking-title)' }}
      >
        <BrainIcon className="size-4" aria-hidden />
        <span>{label('settings.appearance.previewThinking')}</span>
      </div>
      <p className="mt-1 text-muted-foreground" style={{ fontSize: 'var(--reply-thinking-body)' }}>
        {label('settings.appearance.previewThought')}
      </p>
      <div
        className="mt-2 w-fit rounded-md border border-[var(--chat-tool-line)] bg-[var(--chat-tool-bg)] px-2 py-1 font-mono text-[var(--chat-tool)]"
        style={{ fontSize: 'var(--reply-tool-size)' }}
      >
        {label('settings.appearance.previewTools')}
      </div>
      <div className="mt-3 border-t border-border/60 pt-2">
        <p className="text-[13px] font-semibold text-[var(--chat-label)]">
          {label('settings.appearance.previewLabel')}
        </p>
        <ul className="mt-1 list-disc space-y-0.5 ps-4 text-sm marker:text-[var(--chat-label)]">
          <li>{label('settings.appearance.previewItem')}</li>
        </ul>
      </div>
    </div>
  )
}

/** Choose the text sizes and highlight colour of agent reply details, with a live sample. */
function ReplySettings(): React.JSX.Element {
  const thinkingTextSize = useAppStore((state) => state.thinkingTextSize)
  const toolTextSize = useAppStore((state) => state.toolTextSize)
  const replyHighlight = useAppStore((state) => state.replyHighlight)
  const setReplyTextSize = useAppStore((state) => state.setReplyTextSize)
  const setReplyHighlight = useAppStore((state) => state.setReplyHighlight)
  const [saveError, setSaveError] = useState(false)

  const changeSize = async (target: ReplyTextTarget, size: ReplyTextSize): Promise<void> => {
    setSaveError(false)
    await setReplyTextSize(target, size)
    const state = useAppStore.getState()
    const saved = target === 'thinking' ? state.thinkingTextSize : state.toolTextSize
    if (saved !== size) setSaveError(true)
  }

  const changeHighlight = async (highlight: ReplyHighlight): Promise<void> => {
    setSaveError(false)
    await setReplyHighlight(highlight)
    if (useAppStore.getState().replyHighlight !== highlight) setSaveError(true)
  }

  return (
    <SettingsSection title={label('settings.appearance.replies')}>
      <SizeRow
        title={label('settings.appearance.thinkingSize')}
        detail={label('settings.appearance.thinkingSizeDetail')}
        value={thinkingTextSize}
        onChange={(size) => void changeSize('thinking', size)}
      />
      <SizeRow
        title={label('settings.appearance.toolSize')}
        detail={label('settings.appearance.toolSizeDetail')}
        value={toolTextSize}
        onChange={(size) => void changeSize('tools', size)}
      />
      <SettingsRow
        title={label('settings.appearance.highlight')}
        detail={label('settings.appearance.highlightDetail')}
      >
        <HighlightPicker
          value={replyHighlight}
          onChange={(highlight) => void changeHighlight(highlight)}
        />
      </SettingsRow>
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
 * Look and feel settings: the text sizes and highlight colour of agent reply
 * details, and the terminal colour palette.
 */
export function AppearanceSettings(): React.JSX.Element {
  return (
    <Stack gap={4}>
      <ReplySettings />
      <TerminalSettings />
    </Stack>
  )
}
