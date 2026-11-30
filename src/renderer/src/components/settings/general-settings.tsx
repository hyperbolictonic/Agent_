import { label } from '../../../../shared/labels'
import { Title, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ModelSlot } from '@/components/agents/model-slot'
import { modelSelectOptions } from '@/lib/model-options'
import { useAppStore } from '@/stores/app-store'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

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

function Note({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>
}

function WorkspaceSettings(): React.JSX.Element {
  const workspaceInfo = useAppStore((state) => state.workspaceInfo)
  const setWorkspaceRoot = useAppStore((state) => state.setWorkspaceRoot)

  const chooseFolder = async (): Promise<void> => {
    const folder = await window.api.chooseWorkspaceFolder()
    if (folder) await setWorkspaceRoot(folder)
  }

  return (
    <Section title={label('settings.general.workspaces')}>
      <Field name={label('settings.general.workspaceRoot')} value={workspaceInfo?.root ?? '…'} />
      <Note>{label('settings.general.workspaceRootDetail', { name: label('app.name') })}</Note>
      {workspaceInfo ? (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          <span className="break-words">
            {label('settings.general.workspaceAgents')}: {workspaceInfo.agents}
          </span>
          <span className="break-words">
            {label('settings.general.workspaceChats')}: {workspaceInfo.chats}
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void chooseFolder()}>
          {label('settings.general.chooseFolder')}
        </Button>
        {workspaceInfo?.configuredRoot ? (
          <Button variant="ghost" size="sm" onClick={() => void setWorkspaceRoot(null)}>
            {label('settings.general.useDefaultFolder')}
          </Button>
        ) : null}
      </div>
    </Section>
  )
}

/** Read-only app and connection details. */
export function GeneralSettings(): React.JSX.Element {
  const status = useAppStore((state) => state.status)
  const appVersion = useAppStore((state) => state.appVersion)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const setShowOpenCodeAgents = useAppStore((state) => state.setShowOpenCodeAgents)
  const models = useAppStore((state) => state.models)
  const defaultFreeModel = useAgentSettingsStore((state) => state.defaultFreeModel)
  const defaultPaidModel = useAgentSettingsStore((state) => state.defaultPaidModel)
  const setAgentDefaults = useAgentSettingsStore((state) => state.setAgentDefaults)
  const options = modelSelectOptions(models)

  return (
    <div className="flex flex-col gap-4">
      <Section title={label('settings.general.application')}>
        <Field name={label('settings.general.appName')} value={label('app.name')} />
        <Field name={label('settings.general.appVersion')} value={appVersion} />
      </Section>
      <WorkspaceSettings />
      <Section title={label('settings.general.agents')}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="font-medium">{label('settings.general.showOpenCodeAgents')}</div>
            <Note>{label('settings.general.showOpenCodeAgentsDetail')}</Note>
          </div>
          <ToggleSwitch
            checked={showOpenCodeAgents}
            labelText={label('settings.general.showOpenCodeAgents')}
            onChange={() => void setShowOpenCodeAgents(!showOpenCodeAgents)}
          />
        </div>
        <div className="mt-3 border-t border-border/60 pt-3">
          <div className="font-medium">{label('settings.general.modelDefaults')}</div>
          <Note>{label('settings.general.modelDefaultsDetail')}</Note>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <ModelSlot
              name={label('agents.freeModel')}
              model={defaultFreeModel}
              options={options}
              clearLabel={label('settings.general.clearModel')}
              onChange={(model) => void setAgentDefaults({ freeModel: model })}
            />
            <ModelSlot
              name={label('agents.paidModel')}
              model={defaultPaidModel}
              options={options}
              clearLabel={label('settings.general.clearModel')}
              onChange={(model) => void setAgentDefaults({ paidModel: model })}
            />
          </div>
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
