import { HintText } from './hint-text'

/** Title and hint above a group of form controls or a list. */
export function SectionHeading({
  title,
  hint
}: {
  title: string
  hint?: string
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-1">
      <h3 className="text-sm font-medium leading-6">{title}</h3>
      {hint ? <HintText className="p-0">{hint}</HintText> : null}
    </div>
  )
}
