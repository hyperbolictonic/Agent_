import { TerminalIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { EmptyPane } from './empty-pane'

/** Placeholder until the persistent terminal lands.  * @surface panel.terminal - Terminal tool panel for the active agent.
 */
export function TerminalPane(): React.JSX.Element {
  return (
    <EmptyPane
      icon={<TerminalIcon />}
      title={label('module.terminal.name')}
      description={label('module.terminal.detail')}
    />
  )
}
