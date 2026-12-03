import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'

/**
 * Centered empty state shared by the tool panels: what this panel shows when it
 * has nothing to display, with an optional way out (a start button).
 * @primitive Placeholder when a tool panel has nothing to show.
 */
export function EmptyPane({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode
  title: string
  description: string
  /** Optional call to action, rendered under the description. */
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <Empty className="h-full border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
        {action ? <EmptyContent>{action}</EmptyContent> : null}
      </EmptyHeader>
    </Empty>
  )
}
