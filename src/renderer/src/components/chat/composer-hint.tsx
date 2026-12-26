import { label } from '../../../../shared/labels'

/** The keyboard hint under the composer, trimmed to what the session offers. */
export function ComposerHint({
  mention,
  session,
  running
}: {
  mention: boolean
  session: boolean
  /** A running session queues Enter rather than starting a new turn. */
  running: boolean
}): React.JSX.Element {
  return (
    <p className="px-1 text-[11px] text-muted-foreground">
      {[
        label(running ? 'chat.hint.queue' : 'chat.hint.send'),
        label('chat.hint.newLine'),
        ...(mention ? [label('chat.hint.mention')] : []),
        ...(session ? [label('chat.hint.session')] : []),
        label('chat.hint.commands')
      ].join(' · ')}
    </p>
  )
}
