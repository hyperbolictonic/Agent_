import { label } from '../../../../shared/labels'
import { Title, ToggleSwitch } from '@/components/common'
import { useAppStore } from '@/stores/app-store'

function Field({ name, value }: { name: string; value: string }): React.JSX.Element {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <span className="text-muted-foreground">{name}</span>
      <span className="break-words">{value}</span>
    </div>
  )
}

function Section({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="rounded-lg border border-border p-4">
      <Title as="h2" className="mb-3">
        {title}
      </Title>
      <div className="flex flex-col gap-2 text-sm">{children}</div>
    </section>
  )
}

/** Read-only app and connection details. */
export function GeneralSettings(): React.JSX.Element {
  const status = useAppStore((state) => state.status)
  const appVersion = useAppStore((state) => state.appVersion)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const setShowOpenCodeAgents = useAppStore((state) => state.setShowOpenCodeAgents)

  return (
    <div className="flex flex-col gap-4">
      <Section title={label('settings.general.application')}>
        <Field name={label('settings.general.appName')} value={label('app.name')} />
        <Field name={label('settings.general.appVersion')} value={appVersion} />
      </Section>
      <Section title={label('settings.general.agents')}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="font-medium">{label('settings.general.showOpenCodeAgents')}</div>
            <p className="mt-1 text-sm text-muted-foreground">
              {label('settings.general.showOpenCodeAgentsDetail')}
            </p>
          </div>
          <ToggleSwitch
            checked={showOpenCodeAgents}
            labelText={label('settings.general.showOpenCodeAgents')}
            onChange={() => void setShowOpenCodeAgents(!showOpenCodeAgents)}
          />
        </div>
      </Section>
      <Section title={label('settings.general.connection')}>
        <Field name={label('settings.general.status')} value={status.status} />
        {status.url ? <Field name={label('settings.general.url')} value={status.url} /> : null}
        {status.version ? (
          <Field name={label('settings.general.serverVersion')} value={status.version} />
        ) : null}
        {status.error ? (
          <Field name={label('settings.general.error')} value={status.error} />
        ) : null}
      </Section>
    </div>
  )
}
