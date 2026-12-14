import { Fragment } from 'react'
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
import { Streamdown } from 'streamdown'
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
import { resolveReplyImage } from './reply-image'
import { safeUrl } from './safe-url'
import { groupMarkdownImages, splitMarkdownImages, type MarkdownImageRef } from './split-images'
import { QuoteButton } from './quote-button'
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
        <ToolImages images={part.images} />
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
        {/* Outside the disclosure, so a generated image shows while the tool's
            text output stays collapsed. */}
        <ToolImages images={part.images} />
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
function TextView({ text, id }: { text: string; id: string }): React.JSX.Element {
  return (
    <div className="min-w-0 text-sm leading-relaxed">
      {groupMarkdownImages(splitMarkdownImages(text)).map((block, index) =>
        block.kind === 'gallery' ? (
          <GalleryBlock key={`${id}:gallery:${index}`} images={block.images} />
        ) : (
          <Streamdown key={`${id}:text:${index}`} urlTransform={safeUrl}>
            {block.text}
          </Streamdown>
        )
      )}
    </div>
  )
}

function PartView({ part }: { part: Part }): React.JSX.Element | null {
  if (part.type === 'text') {
    return <TextView text={part.text} id={part.id} />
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
            {segment.parts.map((part) => (
              <PartView key={part.id} part={part} />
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
