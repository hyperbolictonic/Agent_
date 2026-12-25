import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'
import { cn } from 'cn'
import { Streamdown, type Components, type ExtraProps } from 'streamdown'
import { label } from '../../../../shared/labels'
import { isLabelText, isQuestionText, markdownText } from './markdown-text'
import { QuoteTextButton } from './quote-button'
import { safeUrl } from './safe-url'

/** The speaker whose reply is being rendered, so a quoted question names them. */
const QuoteNameContext = createContext<string | null>(null)

function withoutNode<T extends { node?: unknown }>(props: T): Omit<T, 'node'> {
  const copy = { ...props }
  delete copy.node
  return copy
}

function QuestionCallout({
  text,
  className,
  children
}: {
  text: string
  className?: string
  children: ReactNode
}): React.JSX.Element {
  const quoteName = useContext(QuoteNameContext) ?? label('app.assistant')
  return (
    <div
      className={cn(
        'flex min-w-0 items-start gap-2 rounded-e-md border-s-2 border-[var(--chat-question)] bg-[var(--chat-question-bg)] py-1.5 pe-1.5 ps-3',
        className
      )}
    >
      <p className="min-w-0 flex-1 leading-relaxed">{children}</p>
      <QuoteTextButton text={text} name={quoteName} />
    </div>
  )
}

function Paragraph({
  children,
  className,
  ...props
}: ComponentProps<'p'> & ExtraProps): React.JSX.Element {
  const text = markdownText(props.node).trim()
  if (isQuestionText(text)) {
    return (
      <QuestionCallout text={text} className={className}>
        {children}
      </QuestionCallout>
    )
  }
  return (
    <p
      className={cn(
        isLabelText(text) && 'text-[13px] font-semibold text-[var(--chat-label)]',
        className
      )}
      {...withoutNode(props)}
    >
      {children}
    </p>
  )
}

function H1({
  children,
  className,
  ...props
}: ComponentProps<'h1'> & ExtraProps): React.JSX.Element {
  return (
    <h1
      className={cn('text-lg font-semibold text-[var(--chat-label)]', className)}
      {...withoutNode(props)}
    >
      {children}
    </h1>
  )
}

function H2({
  children,
  className,
  ...props
}: ComponentProps<'h2'> & ExtraProps): React.JSX.Element {
  return (
    <h2
      className={cn('text-base font-semibold text-[var(--chat-label)]', className)}
      {...withoutNode(props)}
    >
      {children}
    </h2>
  )
}

function H3({
  children,
  className,
  ...props
}: ComponentProps<'h3'> & ExtraProps): React.JSX.Element {
  return (
    <h3
      className={cn('text-sm font-semibold text-[var(--chat-label)]', className)}
      {...withoutNode(props)}
    >
      {children}
    </h3>
  )
}

function H4({
  children,
  className,
  ...props
}: ComponentProps<'h4'> & ExtraProps): React.JSX.Element {
  return (
    <h4
      className={cn('text-[13px] font-semibold text-foreground', className)}
      {...withoutNode(props)}
    >
      {children}
    </h4>
  )
}

function Strong({
  children,
  className,
  ...props
}: ComponentProps<'strong'> & ExtraProps): React.JSX.Element {
  return (
    <strong
      className={cn('font-semibold text-[var(--chat-label)]', className)}
      {...withoutNode(props)}
    >
      {children}
    </strong>
  )
}

function UnorderedList({
  children,
  className,
  ...props
}: ComponentProps<'ul'> & ExtraProps): React.JSX.Element {
  return (
    <ul
      className={cn('my-1 list-outside list-disc space-y-1 ps-5', className)}
      {...withoutNode(props)}
    >
      {children}
    </ul>
  )
}

function OrderedList({
  children,
  className,
  ...props
}: ComponentProps<'ol'> & ExtraProps): React.JSX.Element {
  return (
    <ol
      className={cn('my-1 list-outside list-decimal space-y-1 ps-5', className)}
      {...withoutNode(props)}
    >
      {children}
    </ol>
  )
}

function ListItem({
  children,
  className,
  ...props
}: ComponentProps<'li'> & ExtraProps): React.JSX.Element {
  return (
    <li
      className={cn('marker:font-medium marker:text-[var(--chat-label)] [&>p]:inline', className)}
      {...withoutNode(props)}
    >
      {children}
    </li>
  )
}

function Blockquote({
  children,
  className,
  ...props
}: ComponentProps<'blockquote'> & ExtraProps): React.JSX.Element {
  return (
    <blockquote
      className={cn(
        'my-2 border-s-2 border-[var(--chat-label)] ps-3 text-muted-foreground italic',
        className
      )}
      {...withoutNode(props)}
    >
      {children}
    </blockquote>
  )
}

function InlineCode({
  children,
  className,
  ...props
}: ComponentProps<'code'> & ExtraProps): React.JSX.Element {
  return (
    <code
      className={cn(
        'rounded-md border border-[var(--chat-tool-line)] bg-[var(--chat-tool-bg)] px-1.5 py-0.5 font-mono text-[0.82em] text-[var(--chat-tool)]',
        className
      )}
      {...withoutNode(props)}
    >
      {children}
    </code>
  )
}

const REPLY_COMPONENTS: Components = {
  p: Paragraph,
  h1: H1,
  h2: H2,
  h3: H3,
  h4: H4,
  strong: Strong,
  ul: UnorderedList,
  ol: OrderedList,
  li: ListItem,
  blockquote: Blockquote,
  inlineCode: InlineCode
}

/**
 * Render one block of a reply's markdown with the chat's styling: section labels
 * and headings in the label accent, inline code and code blocks in the technical
 * tint, proper hanging list indentation, and question callouts with a quote action.
 */
export function ReplyMarkdown({
  text,
  quoteName
}: {
  text: string
  quoteName?: string
}): React.JSX.Element {
  return (
    <QuoteNameContext.Provider value={quoteName ?? null}>
      <Streamdown components={REPLY_COMPONENTS} urlTransform={safeUrl}>
        {text}
      </Streamdown>
    </QuoteNameContext.Provider>
  )
}
