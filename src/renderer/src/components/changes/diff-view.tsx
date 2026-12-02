import { HintText } from '@/components/common'
import type { GitDiff } from '../../../../shared/git'

/** One patch line's tone: headers muted, hunks accented, adds/removes tinted. */
function lineClass(line: string): string {
  if (line.startsWith('+++') || line.startsWith('---')) return 'text-muted-foreground'
  if (line.startsWith('@@')) return 'bg-muted/60 text-foreground'
  if (line.startsWith('+')) return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  if (line.startsWith('-')) return 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
  return 'text-muted-foreground'
}

/** A unified diff, read-only.  * @primitive Unified patch text with add/remove tinting, used by the Changes panel.
 */
export function DiffView({ diff }: { diff: GitDiff }): React.JSX.Element {
  if (!diff.patch.trim()) {
    return (
      <div className="p-3">
        <HintText>
          {diff.truncated
            ? 'This diff is too large to show.'
            : 'No text diff — binary or empty file.'}
        </HintText>
      </div>
    )
  }

  return (
    <div className="min-w-0 py-2 font-mono text-[11px] leading-5">
      {diff.patch.split('\n').map((line, index) => (
        <div key={index} className={`whitespace-pre px-3 ${lineClass(line)}`}>
          {line || ' '}
        </div>
      ))}
      {diff.truncated ? (
        <p className="px-3 py-2 meta-copy">Diff truncated at the size limit.</p>
      ) : null}
    </div>
  )
}
