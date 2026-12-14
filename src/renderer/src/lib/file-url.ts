/**
 * A workspace the file protocol can serve: exactly one of an agent or a chat,
 * plus the folder it lives in when the caller also needs a real path.
 */
export type FileTarget = ({ botID: string } | { chatID: string }) & { root?: string }

/** The `agent-file://` URL for a workspace file, served as a stream by main. */
export function fileUrl(target: FileTarget, path: string): string {
  const scope = 'chatID' in target ? 'chat' : 'bot'
  const id = 'chatID' in target ? target.chatID : target.botID
  const encoded = path.split('/').map(encodeURIComponent).join('/')
  return `agent-file://${scope}/${id}/${encoded}`
}
