import { GlobeIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { EmptyPane } from './empty-pane'

/** Placeholder until the browser provider is connected.  * @surface panel.browser - In-app browser tool panel.
 */
export function BrowserPane(): React.JSX.Element {
  return (
    <EmptyPane
      icon={<GlobeIcon />}
      title={label('module.browser.name')}
      description={label('module.browser.detail')}
    />
  )
}
