/** How a queued message reaches a working session. */
export type MessageDelivery = 'queue' | 'steer'

/** Where an attached file's bytes live: inline in the prompt, or at a URI. */
export type PromptFileSource = { type: 'inline' } | { type: 'uri'; uri: string }

/** One file attached to a prompt. */
export interface PromptFile {
  /** A `data:` URL for inline files, or a `file:` URL on the server. */
  uri: string
  name?: string
  description?: string
  source?: PromptFileSource
}

/** The extra routing a prompt can carry beyond its text. */
export interface PromptOptions {
  /** Idempotency id; the message keeps it when it is delivered. */
  id?: string
  delivery?: MessageDelivery
  files?: PromptFile[]
}

/** One undelivered user message waiting in a session's inbox. */
export interface PendingMessage {
  id: string
  text: string
  delivery: MessageDelivery
  createdAt: number
  /** Names of the files attached to the message, in order. */
  files?: string[]
}
