import { Fragment } from 'react'
import { cn } from 'cn'
import {
  BrainIcon,
  FileTextIcon,
  GlobeIcon,
  PencilIcon,
  SearchIcon,
  TerminalIcon,
  UserRoundIcon,
  WrenchIcon
} from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { CodeBlock, CodeBlockContent } from '@/components/ui/code-block'
import { Message, MessageAvatar, MessageContent, MessageHeader } from '@/components/ui/message'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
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
import { ImageGallery } from './image-gallery'
import { toolQuestions } from './question-tool'
import { QuestionToolView } from './question-tool-view'
import { QuoteButton } from './quote-button'
import { ReplyMarkdown } from './reply-markdown'
import { resolveReplyImage } from './reply-image'
import { groupMarkdownImages, splitMarkdownImages, type MarkdownImageRef } from './split-images'
import { groupToolRuns, toolRunSummary, type PartGroup } from './tool-run'
import { ToolImages } from './tool-images'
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

const TOOL_TRACE_TONE =
  'rounded-md border border-[var(--chat-tool-line)] bg-[var(--chat-tool-bg)] px-2 py-1 font-mono text-[var(--chat-tool)]'
const TOOL_ERROR_TONE =
  'rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 font-mono text-destructive'
const TOOL_STEP_TONE = 'rounded-md px-1.5 py-0.5 font-mono text-[var(--chat-tool)]'
const TOOL_STEP_ERROR_TONE = 'rounded-md px-1.5 py-0.5 font-mono text-destructive'
const TOOL_TEXT_STYLE = { fontSize: 'var(--reply-tool-size)' } as const

function toolTitle(part: ToolPart, target: string): string {
  if (part.status === 'completed') return label('chat.tool.ran', { target })
  if (part.status === 'error') return label('chat.tool.failed', { target })
  return label('chat.tool.running', { target })
}

function toolStatus(part: ToolPart): 'running' | 'error' | undefined {
  if (part.status === 'running' || part.status === 'streaming') return 'running'
  return part.status === 'error' ? 'error' : undefined
}

/** One tool's title row, tinted with the given tone or the default trace pill. */
function ToolLine({ part, tone }: { part: ToolPart; tone?: string }): React.JSX.Element {
  const title = toolTitle(part, toolInputLabel(part))
  const fallback = part.status === 'error' ? TOOL_ERROR_TONE : TOOL_TRACE_TONE
  return (
    <TraceLine status={toolStatus(part)} className={cn(tone ?? fallback)} style={TOOL_TEXT_STYLE}>
      <TraceIcon>
        <ToolIcon name={part.name} />
      </TraceIcon>
      <TraceTitle title={title}>{title}</TraceTitle>
    </TraceLine>
  )
}

/** A tool's text output in the technical tint, collapsed under its row. */
function ToolOutput({ part, output }: { part: ToolPart; output: string }): React.JSX.Element {
  return (
    <CodeBlock
      size="sm"
      variant={part.status === 'error' ? 'destructive' : 'default'}
      className={part.status === 'error' ? undefined : 'border-[var(--chat-tool-line)]'}
      style={TOOL_TEXT_STYLE}
    >
      <CodeBlockContent wrap className="max-h-64">
        {output}
      </CodeBlockContent>
    </CodeBlock>
  )
}

function ToolView({
  part,
  speakerName
}: {
  part: ToolPart
  speakerName?: string
}): React.JSX.Element {
  if (part.name === 'question') {
    const questions = toolQuestions(part.input)
    if (questions.length > 0) {
      return <QuestionToolView questions={questions} speakerName={speakerName} />
    }
  }

  const output = part.error ?? part.output
  if (!output) {
    return (
      <Trace>
        <ToolLine part={part} />
        <ToolImages images={part.images} />
      </Trace>
    )
  }

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <ToolLine part={part} />
        </TraceCollapsibleTrigger>
        {/* Outside the disclosure, so a generated image shows while the tool's
            text output stays collapsed. */}
        <ToolImages images={part.images} />
        <TraceCollapsibleContent className="border-[var(--chat-tool-line)]">
          <ToolOutput part={part} output={output} />
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

/** One tool inside an aggregated run: a quiet mono row whose output opens on demand. */
function ToolStep({ part }: { part: ToolPart }): React.JSX.Element {
  const output = part.error ?? part.output
  const tone = part.status === 'error' ? TOOL_STEP_ERROR_TONE : TOOL_STEP_TONE
  if (!output) return <ToolLine part={part} tone={tone} />
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <ToolLine part={part} tone={tone} />
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="border-[var(--chat-tool-line)]">
          <ToolOutput part={part} output={output} />
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

/**
 * A run of tool calls between two thinking or text blocks, folded into one
 * drawer. The header names the count, kinds and failures; opening it lists each
 * call, and each call opens its own output.
 */
function ToolRunDrawer({ parts }: { parts: ToolPart[] }): React.JSX.Element {
  const running = parts.some((part) => toolStatus(part) === 'running')
  const failed = parts.filter((part) => part.status === 'error').length
  const status = running ? 'running' : failed > 0 ? 'error' : undefined
  const count = parts.length
  const title = running
    ? label(count === 1 ? 'chat.tools.runningOne' : 'chat.tools.running', { count })
    : label(count === 1 ? 'chat.tools.ranOne' : 'chat.tools.ran', { count })
  const failedNote = failed > 0 ? ` · ${label('chat.tools.failed', { count: failed })}` : ''
  const summary = `${title} · ${toolRunSummary(parts)}${failedNote}`
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine
            status={status}
            className={status === 'error' ? TOOL_ERROR_TONE : TOOL_TRACE_TONE}
            style={TOOL_TEXT_STYLE}
          >
            <TraceIcon>
              <WrenchIcon />
            </TraceIcon>
            <TraceTitle title={summary}>{summary}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="border-[var(--chat-tool-line)]">
          <div className="grid gap-1.5">
            {parts.map((part) => (
              <ToolStep key={part.id} part={part} />
            ))}
          </div>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

/**
 * One run of a reply's images, resolved against the workspace and laid out as a
 * gallery, so a reply that shows several examples lets the viewer step between
 * them. An image with no servable source is left out rather than drawn broken.
 */
function GalleryBlock({ images }: { images: MarkdownImageRef[] }): React.JSX.Element | null {
  const target = useWorkspaceTarget()
  const shown = images.flatMap((image) => {
    const resolved = resolveReplyImage(image.src, target)
    return resolved ? [{ ...resolved, alt: image.alt }] : []
  })
  if (shown.length === 0) return null
  return (
    <div className="my-2">
      <ImageGallery images={shown} />
    </div>
  )
}

/** A reply's prose, with any image lifted out of the markdown renderer. */
function TextView({
  text,
  id,
  quoteName
}: {
  text: string
  id: string
  quoteName?: string
}): React.JSX.Element {
  return (
    <div className="min-w-0 text-sm leading-relaxed">
      {groupMarkdownImages(splitMarkdownImages(text)).map((block, index) =>
        block.kind === 'gallery' ? (
          <GalleryBlock key={`${id}:gallery:${index}`} images={block.images} />
        ) : (
          <ReplyMarkdown key={`${id}:text:${index}`} text={block.text} quoteName={quoteName} />
        )
      )}
    </div>
  )
}

function PartView({
  part,
  speakerName
}: {
  part: Part
  speakerName?: string
}): React.JSX.Element | null {
  if (part.type === 'text') {
    return <TextView text={part.text} id={part.id} quoteName={speakerName} />
  }
  if (part.type === 'reasoning') {
    return (
      <Trace>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>
            <TraceLine
              status={part.streaming ? 'running' : undefined}
              className="text-[var(--chat-thinking)]"
              style={{ fontSize: 'var(--reply-thinking-title)' }}
            >
              <TraceIcon>
                <BrainIcon />
              </TraceIcon>
              <TraceTitle>{label('chat.reasoning.thinking')}</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent className="border-[var(--chat-thinking-line)]">
            <div
              className="whitespace-pre-wrap leading-relaxed"
              style={{ fontSize: 'var(--reply-thinking-body)' }}
            >
              {part.text}
            </div>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    )
  }
  if (part.type === 'tool') {
    return <ToolView part={part} speakerName={speakerName} />
  }
  return null
}

function PartGroupView({
  group,
  speakerName
}: {
  group: PartGroup
  speakerName?: string
}): React.JSX.Element | null {
  if (group.kind === 'part') return <PartView part={group.part} speakerName={speakerName} />
  if (group.parts.length === 1) {
    return <ToolView part={group.parts[0]} speakerName={speakerName} />
  }
  return <ToolRunDrawer parts={group.parts} />
}

/** One speaker's reply: every grouped turn's parts, then the diff and quote row. */
function AgentBubble({
  turns,
  speaker,
  quoted,
  changes
}: {
  turns: ChatTurn[]
  speaker?: TurnSpeaker
  quoted: ChatTurn
  changes?: { from: string; to?: string; paths: string[] }
}): React.JSX.Element {
  return (
    <Bubble variant="agent" className="w-full max-w-full">
      <BubbleContent className="flex w-full min-w-0 flex-col gap-3">
        {turns.map((segment, index) => (
          <Fragment key={segment.id}>
            {/* A group shares one bubble, but a thread can anchor to any of its
                turns: this zero-height marker sits where that turn's words
                begin, so the reveal lands inside the bubble. */}
            {index > 0 ? (
              <span data-turn-id={segment.id} aria-hidden className="block h-0 -mt-3" />
            ) : null}
            {groupToolRuns(segment.parts).map((group) => (
              <PartGroupView
                key={group.kind === 'tools' ? `run:${group.parts[0].id}` : group.part.id}
                group={group}
                speakerName={speaker?.name}
              />
            ))}
          </Fragment>
        ))}
        {changes && changes.paths.length > 0 ? (
          <TurnDiff from={changes.from} to={changes.to} paths={changes.paths} />
        ) : null}
        {speaker ? (
          <div className="flex">
            <QuoteButton turn={quoted} name={speaker.name} showLabel alwaysVisible />
          </div>
        ) : null}
      </BubbleContent>
    </Bubble>
  )
}

/**
 * Render the chat bubble made of the turns one speaker wrote.
 *
 * @primitive Renders one chat turn group.
 */
export function TurnView({
  turns,
  speaker,
  changes
}: {
  /** The turns this bubble shows; the first names the speaker and the time. */
  turns: ChatTurn[]
  speaker?: TurnSpeaker
  changes?: { from: string; to?: string; paths: string[] }
}): React.JSX.Element {
  const turn = turns[0]
  if (turn.role === 'user') {
    const text = turn.parts
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n')
    return (
      <Message align="end">
        <MessageAvatar aria-hidden>
          <Avatar>
            <AvatarFallback>
              <UserRoundIcon className="size-4" />
            </AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <Bubble align="end" variant="muted">
            <BubbleContent className="whitespace-pre-wrap">{text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  }

  // A grouped reply is one bubble, so the quote action carries every turn in it.
  const quoted: ChatTurn =
    turns.length > 1 ? { ...turn, parts: turns.flatMap((item) => item.parts) } : turn

  return (
    <Message>
      {speaker ? (
        <MessageAvatar className="self-start" aria-hidden>
          <AgentAvatar
            name={speaker.name}
            color={speaker.color}
            src={speaker.src}
            background={speaker.background}
            badge={speaker.badge}
            size="default"
          />
        </MessageAvatar>
      ) : null}
      <MessageContent className="gap-3">
        {speaker ? (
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
            <QuoteButton turn={quoted} name={speaker.name} />
          </MessageHeader>
        ) : null}
        <AgentBubble turns={turns} speaker={speaker} quoted={quoted} changes={changes} />
      </MessageContent>
    </Message>
  )
}
