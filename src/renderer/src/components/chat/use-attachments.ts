import { useRef, useState, type DragEvent as ReactDragEvent, type HTMLAttributes } from 'react'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import { useDraftStore } from '@/stores/draft-store'
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  attachmentFits,
  readFileAttachment
} from './attachments'
import { serialise } from './send-queue'

/** The limit the server accepts, in whole megabytes for the rejection copy. */
const MAX_ATTACHMENT_MB = Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024))

/** Reads per session, so overlapping picker and drop batches keep selection order. */
const readQueues = new Map<string, Promise<unknown>>()

/** The name a rejected or unnamed file is reported under. */
function fileLabel(file: { name?: string }): string {
  return file.name?.trim() || label('chat.attach.unnamed')
}

/** Reserve the files a batch may read, rejecting oversized files and overflow. */
function acceptFiles(
  incoming: File[],
  stored: number,
  reserved: number
): { accepted: File[]; failures: string[] } {
  const failures: string[] = []
  const accepted: File[] = []
  let slots = Math.max(0, MAX_ATTACHMENTS - stored - reserved)
  for (const file of incoming) {
    if (!attachmentFits(file)) {
      failures.push(
        label('chat.attach.tooLarge', { name: fileLabel(file), limit: MAX_ATTACHMENT_MB })
      )
      continue
    }
    if (slots === 0) {
      failures.push(label('chat.attach.limit', { count: MAX_ATTACHMENTS }))
      break
    }
    slots -= 1
    accepted.push(file)
  }
  return { accepted, failures }
}

/** Read one accepted batch in order, releasing each reserved slot as it settles. */
async function readBatch(target: string, files: File[], failures: string[]): Promise<void> {
  for (const file of files) {
    try {
      const attachment = await readFileAttachment(file)
      useDraftStore.getState().addAttachments(target, [attachment])
    } catch {
      failures.push(label('chat.attach.readFailed', { name: fileLabel(file) }))
    } finally {
      useDraftStore.getState().endRead(target, 1)
    }
  }
}

/**
 * Read picked or dropped files into the session they were chosen in, in
 * selection order. Pending reads are reserved in the draft store, so a remount
 * keeps the Add status and Send lock, and batches for one session run one after
 * another. Oversized or unreadable files are reported individually, and valid
 * files stay attached even when another file in the batch was rejected.
 */
export function useAttachmentReader(sessionID: string | null): {
  /** How many files are queued or being read right now. */
  reading: number
  addFiles: (files: File[]) => void
} {
  const fail = useAppStore((state) => state.fail)
  const reading = useDraftStore((state) => (sessionID ? (state.reading[sessionID] ?? 0) : 0))

  const addFiles = (incoming: File[]): void => {
    if (!sessionID || incoming.length === 0) return
    const target = sessionID
    const store = useDraftStore.getState()
    const { accepted, failures } = acceptFiles(
      incoming,
      store.attachments[target]?.length ?? 0,
      store.reading[target] ?? 0
    )
    if (accepted.length > 0) store.beginRead(target, accepted.length)
    if (failures.length > 0) fail(failures.join(' '))
    if (accepted.length === 0) return
    const readFailures: string[] = []
    void serialise(readQueues, target, async () => {
      await readBatch(target, accepted, readFailures)
      if (readFailures.length > 0) fail(readFailures.join(' '))
    })
  }

  return { reading, addFiles }
}

/** The files a drop carries, ignoring non-file drags and dropped directories. */
export function droppedFiles(data: DataTransfer | null): File[] {
  if (!data) return []
  const items = data.items ? Array.from(data.items) : []
  if (items.length === 0) return Array.from(data.files ?? [])
  const files: File[] = []
  for (const item of items) {
    if (item.kind !== 'file') continue
    const entry = item.webkitGetAsEntry?.()
    if (entry?.isDirectory) continue
    const file = item.getAsFile()
    if (file) files.push(file)
  }
  return files
}

/** The drag handlers the composer enclosure spreads onto its drop target. */
export type DropHandlers = Pick<
  HTMLAttributes<HTMLDivElement>,
  'onDragEnter' | 'onDragOver' | 'onDragLeave' | 'onDrop'
>

/**
 * File-drag tracking for the composer enclosure. A depth counter keeps nested
 * dragenter/dragleave pairs from flickering the treatment, and drags that carry
 * no files are left to their normal target.
 */
export function useFileDrop(
  disabled: boolean,
  onFiles: (files: File[]) => void
): { dragging: boolean; dropHandlers: DropHandlers } {
  const [dragging, setDragging] = useState(false)
  const depth = useRef(0)

  const hasFiles = (event: ReactDragEvent<HTMLDivElement>): boolean =>
    Array.from(event.dataTransfer?.types ?? []).includes('Files')

  const onDragEnter = (event: ReactDragEvent<HTMLDivElement>): void => {
    if (disabled || !hasFiles(event)) return
    event.preventDefault()
    depth.current += 1
    setDragging(true)
  }

  const onDragOver = (event: ReactDragEvent<HTMLDivElement>): void => {
    if (disabled || !hasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const onDragLeave = (event: ReactDragEvent<HTMLDivElement>): void => {
    if (!hasFiles(event)) return
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setDragging(false)
  }

  const onDrop = (event: ReactDragEvent<HTMLDivElement>): void => {
    if (disabled || !hasFiles(event)) return
    event.preventDefault()
    depth.current = 0
    setDragging(false)
    onFiles(droppedFiles(event.dataTransfer))
  }

  return { dragging, dropHandlers: { onDragEnter, onDragOver, onDragLeave, onDrop } }
}
