import { label } from '../../../../shared/labels'
import { AGENT_BACKGROUND_COLORS } from '@/lib/agent-icons'
import { ColorPicker } from './color-picker'

/** Swatches for transparent, preset, and custom avatar backgrounds. */
export function BackgroundSwatches({
  value,
  onChange
}: {
  value: string | null
  onChange: (value: string | null) => void
}): React.JSX.Element {
  return (
    <ColorPicker
      value={value}
      onChange={onChange}
      presets={AGENT_BACKGROUND_COLORS}
      allowNone
      ariaLabel={label('agentAvatar.background')}
    />
  )
}
