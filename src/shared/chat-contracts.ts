import { z } from 'zod'
import { modelRefSchema } from './contracts'

/** One invited participant, shared by chat and project contracts. */
export const chatParticipantSchema = z.object({
  kind: z.enum(['agent', 'opencode']),
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(400).optional(),
  spendMode: z.enum(['free', 'paid']).optional(),
  /** A model chosen for this participant in this session. */
  model: modelRefSchema.optional()
})

/** A team reference carried by a chat or project. */
export const chatTeamRefSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60)
})

/** Validate a new chat and its invited participants. */
export const createChatSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  /** Team brief carried into the chat's AGENTS.md. */
  brief: z.string().trim().max(4000).optional(),
  /** Teams applied when the chat started, for provenance in the header. */
  teams: z.array(chatTeamRefSchema).max(12).optional(),
  /** Project team this session is scoped to, when starting in a project. */
  teamID: z.string().min(1).optional(),
  /** Parent folder for this chat's workspace; defaults to the global workspace root. */
  workspaceParent: z.string().trim().min(1).max(1024).optional(),
  /** Project that owns the workspace and roster, when the chat belongs to one. */
  projectID: z.string().min(1).optional(),
  /** OpenCode agent that runs the conversation; defaults to OpenCode's own. */
  primaryAgent: z.string().min(1).optional(),
  participants: z.array(chatParticipantSchema).min(1).max(12)
})

/** Validate a chat-scoped request. */
export const chatIDSchema = z.object({ id: z.string().min(1) })

/** Validate turning a one-agent session into one with a roster. */
export const convertSessionSchema = z.object({
  sessionID: z.string().min(1),
  botID: z.string().min(1),
  title: z.string().trim().max(120).optional(),
  participant: chatParticipantSchema
})

/** Validate a roster edit on an existing chat. */
export const updateChatParticipantsSchema = z.object({
  chatID: z.string().min(1),
  participants: z.array(chatParticipantSchema).min(1).max(12)
})

/** One invited participant as the renderer sends it. */
export type CreateChatParticipant = z.infer<typeof chatParticipantSchema>
/** Inferred input for opening a chat. */
export type CreateChatInput = z.infer<typeof createChatSchema>
/** Inferred input for giving a session a roster. */
export type ConvertSessionInput = z.infer<typeof convertSessionSchema>
/** Inferred input for editing a chat roster. */
export type UpdateChatParticipantsInput = z.infer<typeof updateChatParticipantsSchema>
