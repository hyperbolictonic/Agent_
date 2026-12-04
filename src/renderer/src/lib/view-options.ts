import { isMediaKind, type FileKind } from '@/lib/file-kind'

/** Which body the viewer shows for the selected file. */
export type Mode = 'rendered' | 'source' | 'table' | 'media' | 'diff'

/** When to use: one switch chip in the file viewer header (Rendered, Source, Diff). */
export interface ViewOption {
  id: Mode
  label: string
}

/** What the header can switch between for this file, given its kind and status. */
export function viewOptions(kind: FileKind, changed: boolean): ViewOption[] {
  let options: ViewOption[]
  if (kind === 'markdown') {
    options = [
      { id: 'rendered', label: 'Rendered' },
      { id: 'source', label: 'Source' }
    ]
  } else if (kind === 'table') {
    options = [
      { id: 'table', label: 'Table' },
      { id: 'source', label: 'Text' }
    ]
  } else if (isMediaKind(kind)) {
    options = [{ id: 'media', label: 'Preview' }]
  } else {
    options = [{ id: 'source', label: 'Code' }]
  }
  if (changed) options.push({ id: 'diff', label: 'Diff' })
  return options
}
