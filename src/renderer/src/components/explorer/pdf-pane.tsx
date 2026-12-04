import { PdfView } from '@/components/viewer'
import type { TreeTarget } from './target'
import { FileOpenActions, OsErrorLine } from './file-open-actions'
import { ViewerHeader } from './viewer-header'
import type { FileOsActions } from './use-file-open'

/**
 * When to use: the whole viewer pane for a selected PDF — the standard header
 * with Open / Open file location, then the PDF preview with no view switch.
 * @primitive PDF layout of the explorer's file viewer; panel.explorer stays the surface.
 */
export function PdfPane({
  target,
  path,
  size,
  os
}: {
  target: TreeTarget
  path: string
  /** The file's byte size, read as metadata without decoding. */
  size?: number
  os: FileOsActions
}): React.JSX.Element {
  return (
    <div className="panel-column">
      <ViewerHeader
        path={path}
        size={size}
        canAct={false}
        os={<FileOpenActions actions={os} path={path} />}
      />
      <OsErrorLine error={os.error} />
      <div className="min-h-0 flex-1">
        <PdfView key={path} target={target} path={path} />
      </div>
    </div>
  )
}
