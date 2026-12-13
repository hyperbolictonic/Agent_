import {
  BrainIcon,
  FileTextIcon,
  GlobeIcon,
  PencilIcon,
  SearchIcon,
  TerminalIcon,
  WrenchIcon
} from 'lucide-react'
import { Streamdown } from 'streamdown'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { CodeBlock, CodeBlockContent } from '@/components/ui/code-block'
import { Message, MessageAvatar, MessageContent, MessageHeader } from '@/components/ui/message'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle
} from '@/components/ui/trace'
import type { ChatTurn, Part, ToolPart } from '../../../../shared/types'
import { QuoteButton } from './quote-button'
import { TurnDiff } from './turn-diff'
import type { TurnSpeaker } from './turn-speaker'

function toolInputLabel(part: ToolPart): string {
  const input = part.input as Record<string, unknown> | undefined
  const command = typeof input?.command === 'string' ? input.command : undefined
  const path =
    typeof input?.filePath === 'string'
      ? input.filePath
      : typeof input?.path === 'string'
        ? input.path
        : undefined
  return command ?? path ?? part.name
}

function ToolIcon({ name }: { name: string }): React.JSX.Element {
  if (name.includes('shell') || name.includes('bash') || name.includes('terminal')) {
    return <TerminalIcon />
  }
  if (name.includes('read') || name.includes('write') || name.includes('edit')) {
    return <PencilIcon />
  }
  if (name.includes('glob') || name.includes('grep') || name.includes('search')) {
    return <SearchIcon />
  }
  if (name.includes('web') || name.includes('fetch')) {
    return <GlobeIcon />
  }
  if (name.includes('file')) {
    return <FileTextIcon />
  }
  return <WrenchIcon />
}

function ToolView({ part }: { part: ToolPart }): React.JSX.Element {
  const label = toolInputLabel(part)
  const status =
    part.status === 'running' || part.status === 'streaming'
      ? 'running'
      : part.status === 'error'
        ? 'error'
        : undefined
  const title =
    part.status === 'completed'
      ? `Ran ${label}`
      : part.status === 'error'
        ? `Failed ${label}`
        : `Running ${label}`
  const output = part.error ?? part.output

  if (!output) {
    return (
      <Trace>
        <TraceLine status={status}>
          <TraceIcon>
            <ToolIcon name={part.name} />
          </TraceIcon>
          <TraceTitle>{title}</TraceTitle>
        </TraceLine>
      </Trace>
    )
  }

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon>
              <ToolIcon name={part.name} />
            </TraceIcon>
            <TraceTitle>{title}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <CodeBlock size="sm" variant={part.status === 'error' ? 'destructive' : 'default'}>
            <CodeBlockContent wrap className="max-h-64">
              {output}
            </CodeBlockContent>
          </CodeBlock>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

function PartView({ part }: { part: Part }): React.JSX.Element | null {
  if (part.type === 'text') {
    return (
      <div className="min-w-0 text-sm leading-relaxed">
        <Streamdown>{part.text}</Streamdown>
      </div>
    )
  }
  if (part.type === 'reasoning') {
    return (
      <Trace>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>
            <TraceLine status={part.streaming ? 'running' : undefined}>
              <TraceIcon>
                <BrainIcon />
              </TraceIcon>
              <TraceTitle>Thinking</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <div className="whitespace-pre-wrap text-xs leading-relaxed">{part.text}</div>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    )
  }
  if (part.type === 'tool') {
    return <ToolView part={part} />
  }
  return null
}

/** Render one chat turn with the speaking agent's identity and its parts.  * @primitive Renders one chat turn.
 */
export function TurnView({
  turn,
  speaker,
  showHeader = true,
  changes
}: {
  turn: ChatTurn
  speaker?: TurnSpeaker
  showHeader?: boolean
  changes?: { from: string; to?: string; paths: string[] }
}): React.JSX.Element {
  if (turn.role === 'user') {
    const text = turn.parts
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent className="whitespace-pre-wrap">{text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  }

  return (
    <Message>
      {speaker && showHeader ? (
        <MessageAvatar className="self-start" aria-hidden>
          <AgentAvatar
            name={speaker.name}
            color={speaker.color}
            src={speaker.src}
            background={speaker.background}
            badge={speaker.badge}
          />
        </MessageAvatar>
      ) : null}
      {speaker && !showHeader ? <div className="w-8 shrink-0" aria-hidden /> : null}
      <MessageContent className="gap-3">
        {speaker && showHeader ? (
          <MessageHeader className="gap-1.5 px-0">
            <span className="font-medium text-foreground">{speaker.name}</span>
            {speaker.detail ? <span className="truncate">{speaker.detail}</span> : null}
            <time
              className="ms-auto shrink-0 text-[10px] font-normal"
              dateTime={new Date(turn.createdAt).toISOString()}
            >
              {new Date(turn.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </time>
            <QuoteButton turn={turn} name={speaker.name} />
          </MessageHeader>
        ) : null}
        <Bubble variant="card" className="w-full max-w-full">
          <BubbleContent className="flex w-full min-w-0 flex-col gap-3">
            {turn.parts.map((part) => (
              <PartView key={part.id} part={part} />
            ))}
            {changes && changes.paths.length > 0 ? (
              <TurnDiff from={changes.from} to={changes.to} paths={changes.paths} />
            ) : null}
            {speaker ? (
              <div className="flex">
                <QuoteButton turn={turn} name={speaker.name} showLabel alwaysVisible />
              </div>
            ) : null}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  )
}
