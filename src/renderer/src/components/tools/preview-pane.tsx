import { ImageIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import { EmptyPane } from './empty-pane'

/** Show the file selected in Explorer, ready for real previews.  * @surface panel.preview - Preview the file selected in Explorer.
 */
export function PreviewPane(): React.JSX.Element {
  const selectedFile = useAppStore((state) => state.selectedFile)

  if (!selectedFile) {
    return (
      <EmptyPane
        icon={<ImageIcon />}
        title={label('module.preview.name')}
        description={label('module.preview.summary')}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-3">
      <p className="truncate text-xs text-muted-foreground">{selectedFile}</p>
      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        {label('module.preview.detail')}
      </div>
    </div>
  )
}
