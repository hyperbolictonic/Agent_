import { MessageCircleQuestionIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { ToolQuestion } from './question-tool'
import { QuoteTextButton } from './quote-button'

/**
 * Render the structured questions an agent asked through the `question` tool,
 * highlighted apart from tool traces, with a quote action per question.
 * @primitive Structured question card inside an agent reply.
 */
export function QuestionToolView({
  questions,
  speakerName
}: {
  questions: ToolQuestion[]
  speakerName?: string
}): React.JSX.Element {
  const name = speakerName ?? label('app.assistant')
  return (
    <div
      role="group"
      aria-label={label('chat.question.label')}
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-[var(--chat-question-line)] bg-[var(--chat-question-bg)] px-3 py-2"
    >
      {questions.map((item, index) => (
        <div key={`${item.header ?? 'question'}:${index}`} className="flex flex-col gap-1.5">
          <div className="flex min-w-0 items-start gap-2">
            <MessageCircleQuestionIcon
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-[var(--chat-question)]"
            />
            <div className="min-w-0 grow">
              {item.header ? (
                <div className="text-[11px] font-semibold tracking-wide text-[var(--chat-question)]">
                  {item.header}
                </div>
              ) : null}
              <p className="text-sm leading-relaxed text-foreground">{item.question}</p>
            </div>
            <QuoteTextButton name={name} text={item.question} />
          </div>
          {item.options.length > 0 ? (
            <ul className="flex list-none flex-col gap-1 ps-6">
              {item.options.map((option, optionIndex) => (
                <li
                  key={`${option.label}:${optionIndex}`}
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  <span className="font-medium text-foreground">{option.label}</span>
                  {option.description ? ` — ${option.description}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  )
}
