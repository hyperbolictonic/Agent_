import { stripAgentContext } from '../../../shared/agent-context'
import type {
  AgentOption,
  ApprovalPart,
  ChatTurn,
  ModelOption,
  Part,
  SessionSummary,
  ToolPart
} from '../../../shared/types'
import type {
  RawAssistantContent,
  RawAssistantMessage,
  RawMessage,
  RawSessionInfo,
  RawUserMessage
} from './types'
import { textFromContent } from './content'

/** One price tier as OpenCode lists it for a model. */
interface RawModelCost {
  /** Present only on a context-size tier; the standard entry has none. */
  tier?: { type: string; size: number }
  input: number
  output: number
  cache: { read: number; write: number }
}

/** Project an OpenCode session into the sidebar summary shape. */
export function toSessionSummary(info: RawSessionInfo, botID: string): SessionSummary {
  return {
    id: info.id,
    botID,
    title: info.title?.trim() || 'Untitled session',
    createdAt: info.time.created,
    updatedAt: info.time.updated,
    parentID: info.parentID,
    agent: info.agent,
    model: info.model,
    outcome: info.outcome
  }
}

/** The standard tier's prices, in USD per million tokens. */
function pricingOf(cost: RawModelCost[] | undefined): ModelOption['pricing'] {
  if (!cost?.length) return undefined
  const standard = cost.find((entry) => !entry.tier) ?? cost[0]
  return {
    input: standard.input,
    output: standard.output,
    cacheRead: standard.cache.read,
    cacheWrite: standard.cache.write
  }
}

/** Project an OpenCode model into the picker shape. */
export function toModelOption(model: {
  providerID: string
  id: string
  name: string
  type?: string
  variants?: Array<{ id: string }>
  cost?: RawModelCost[]
}): ModelOption {
  return {
    providerID: model.providerID,
    id: model.id,
    name: model.name,
    type: model.type ?? 'chat',
    variants: model.variants?.length ? model.variants.map((variant) => variant.id) : undefined,
    ...(model.cost?.length ? { pricing: pricingOf(model.cost) } : {})
  }
}

/** Project an OpenCode agent into the picker shape. */
export function toAgentOption(agent: {
  id: string
  name: string
  description?: string
  mode: string
}): AgentOption {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    mode: agent.mode
  }
}

/** Project a pending permission request into the approval card shape. */
export function toApprovalPart(request: {
  id: string
  sessionID: string
  action: string
  resources: string[]
  message?: string
}): ApprovalPart {
  return {
    type: 'approval',
    id: request.id,
    sessionID: request.sessionID,
    action: request.action,
    resources: request.resources,
    message: request.message
  }
}

function toToolPart(content: RawAssistantContent): ToolPart | null {
  if (!content.id || !content.state) return null
  return {
    type: 'tool',
    id: content.id,
    name: content.name ?? 'tool',
    status: content.state.status,
    input: content.state.input,
    output: textFromContent(content.state.content),
    error: content.state.error?.message
  }
}

function toAssistantParts(message: RawAssistantMessage): Part[] {
  const parts: Part[] = []
  message.content.forEach((content, index) => {
    if (content.type === 'text' && typeof content.text === 'string') {
      parts.push({
        type: 'text',
        id: `${message.id}:text:${index}`,
        text: content.text,
        streaming: false
      })
      return
    }
    if (content.type === 'reasoning' && typeof content.text === 'string') {
      parts.push({
        type: 'reasoning',
        id: `${message.id}:reasoning:${index}`,
        text: content.text,
        streaming: false
      })
      return
    }
    if (content.type === 'tool') {
      const tool = toToolPart(content)
      if (tool) parts.push(tool)
    }
  })
  return parts
}

function toUserTurn(user: RawUserMessage): ChatTurn {
  return {
    id: user.id,
    role: 'user',
    createdAt: user.time.created,
    parts: [
      {
        type: 'text',
        id: `${user.id}:text`,
        text: stripAgentContext(user.text),
        streaming: false
      }
    ]
  }
}

/** The provider's cost and token counts for one assistant turn. */
function usageOf(assistant: RawAssistantMessage): NonNullable<ChatTurn['usage']> | undefined {
  if (assistant.cost == null && !assistant.tokens) return undefined
  const tokens = assistant.tokens
  return {
    ...(assistant.cost != null ? { cost: assistant.cost } : {}),
    input: tokens?.input ?? 0,
    output: tokens?.output ?? 0,
    reasoning: tokens?.reasoning ?? 0,
    cacheRead: tokens?.cache.read ?? 0,
    cacheWrite: tokens?.cache.write ?? 0
  }
}

function toAssistantTurn(assistant: RawAssistantMessage): ChatTurn {
  const usage = usageOf(assistant)
  return {
    id: assistant.id,
    role: 'assistant',
    createdAt: assistant.time.created,
    agent: assistant.agent,
    model: assistant.model,
    parts: toAssistantParts(assistant),
    snapshot: assistant.snapshot,
    ...(usage ? { usage } : {})
  }
}

/** Project persisted OpenCode messages into renderable chat turns. */
export function toChatTurns(messages: RawMessage[]): ChatTurn[] {
  const turns: ChatTurn[] = []
  for (const message of messages) {
    if (message.type === 'user') {
      turns.push(toUserTurn(message as RawUserMessage))
      continue
    }
    if (message.type === 'assistant') {
      turns.push(toAssistantTurn(message as RawAssistantMessage))
    }
  }
  return turns
}
