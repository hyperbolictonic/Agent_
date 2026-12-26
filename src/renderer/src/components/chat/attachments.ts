import { label } from '../../../../shared/labels'
import type { PromptFile } from '../../../../shared/prompt-types'
import type { DraftAttachment } from '@/stores/draft-store'

/** The server accepts files up to 20 MB; larger ones fail on send. */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
/** A prompt carries at most this many attached files. */
export const MAX_ATTACHMENTS = 20

/** Base64-encode bytes in chunks so a large file does not overflow the stack. */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk))
  }
  return btoa(binary)
}

/** Whether a picked file fits the server's inline size limit. */
export function attachmentFits(file: { size: number }): boolean {
  return file.size <= MAX_ATTACHMENT_BYTES
}

/** Read one browser file into an inline data URL attachment. */
export async function readFileAttachment(file: File): Promise<DraftAttachment> {
  const mime = file.type || 'application/octet-stream'
  const bytes = new Uint8Array(await file.arrayBuffer())
  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: file.name.trim() || label('chat.attach.unnamed'),
    mime,
    size: file.size,
    uri: `data:${mime};base64,${encodeBase64(bytes)}`
  }
}

/** The prompt payload for the composer's attachments. */
export function toPromptFiles(attachments: DraftAttachment[]): PromptFile[] {
  return attachments.map((file) => ({
    uri: file.uri,
    name: file.name,
    source: { type: 'inline' as const }
  }))
}
