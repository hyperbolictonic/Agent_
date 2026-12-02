/** The keyboard hint under the composer, trimmed to what the session offers. */
export function ComposerHint({
  mention,
  session
}: {
  mention: boolean
  session: boolean
}): React.JSX.Element {
  return (
    <p className="px-1 text-[11px] text-muted-foreground">
      {[
        'Enter to send',
        'Shift+Enter for a new line',
        ...(mention ? ['@ to mention'] : []),
        ...(session ? ['# to address a session'] : []),
        '/ for commands'
      ].join(' · ')}
    </p>
  )
}
