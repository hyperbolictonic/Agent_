import { label } from '../../../../shared/labels'
import type { ToolRuntime } from '../../../../shared/tool-types'
import { CodeBlock, CodeBlockContent } from '@/components/ui/code-block'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'

/** Language for a runtime; the highlighter falls back to plain text. */
function languageOf(runtime: ToolRuntime): string {
  return runtime === 'shell' ? 'bash' : 'javascript'
}

/**
 * Read-only tool code, highlighted for its runtime. The content is a focusable,
 * horizontally scrolling `<pre>` so long lines stay readable and copyable.
 */
export function ToolboxCode({
  code,
  runtime
}: {
  code: string
  runtime: ToolRuntime
}): React.JSX.Element {
  const lines = useHighlightedCode(code, languageOf(runtime))

  return (
    <CodeBlock>
      <CodeBlockContent aria-label={label('toolbox.code')} className="max-h-80">
        {lines.map((line, index) => (
          <span key={index} className="block min-h-lh whitespace-pre">
            {line || ' '}
          </span>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}
