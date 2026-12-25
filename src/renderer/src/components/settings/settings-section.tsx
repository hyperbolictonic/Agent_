import { Title } from '@/components/common'

/**
 * Bordered section card shared by the settings pages: a title above a short
 * vertical stack of rows.
 * @primitive Settings section card.
 */
export function SettingsSection({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section aria-label={title} className="rounded-lg border border-border p-4">
      <Title as="h2" className="mb-3">
        {title}
      </Title>
      <div className="flex flex-col gap-2 text-sm">{children}</div>
    </section>
  )
}
