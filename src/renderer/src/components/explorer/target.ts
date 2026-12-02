/** The workspace a tree browses: exactly one of an agent or a chat. */
export type TreeTarget = { chatID: string } | { botID: string }
