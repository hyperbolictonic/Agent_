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
import { Message, MessageContent } from '@/components/ui/message'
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

/** Render one chat turn, including text, reasoning, and tools.  * @primitive Renders one chat turn.
 */
export function TurnView({ turn }: { turn: ChatTurn }): React.JSX.Element {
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
      <MessageContent className="gap-3">
        {turn.parts.map((part) => (
          <PartView key={part.id} part={part} />
        ))}
      </MessageContent>
    </Message>
  )
}
