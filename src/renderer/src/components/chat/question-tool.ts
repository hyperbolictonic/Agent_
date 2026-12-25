/** One option the agent offered for a structured question. */
export interface ToolQuestionOption {
  label: string
  description?: string
}

/** One structured question an agent asked through the question tool. */
export interface ToolQuestion {
  header?: string
  question: string
  options: ToolQuestionOption[]
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function optionsOf(value: unknown): ToolQuestionOption[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const label = text(entry.label)
    if (!label) return []
    const description = text(entry.description)
    return [{ label, ...(description ? { description } : {}) }]
  })
}

/**
 * Read the structured questions from a `question` tool call's input. Returns an
 * empty list for any other shape, so the caller can fall back to the generic
 * tool trace.
 */
export function toolQuestions(input: unknown): ToolQuestion[] {
  if (!input || typeof input !== 'object') return []
  const questions = (input as { questions?: unknown }).questions
  if (!Array.isArray(questions)) return []
  return questions.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Record<string, unknown>
    const header = text(entry.header)
    const question = text(entry.question) ?? header
    if (!question) return []
    return [
      {
        ...(header ? { header } : {}),
        question,
        options: optionsOf(entry.options)
      }
    ]
  })
}
