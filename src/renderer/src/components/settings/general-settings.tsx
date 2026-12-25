import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { HintText, ToggleSwitch } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ModelSlot } from '@/components/agents/model-slot'
import { modelSelectOptions } from '@/lib/model-options'
import { useAppStore } from '@/stores/app-store'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'
import { SettingsRow } from './settings-row'
import { SettingsSection } from './settings-section'

function Field({ name, value }: { name: string; value: string }): React.JSX.Element {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3">
      <span className="text-muted-foreground">{name}</span>
      <span className="break-words">{value}</span>
    </div>
  )
}

/** The buttons under one settings row, wrapping when the column is narrow. */
function ActionRow({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <div className="flex flex-wrap gap-2">{children}</div>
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
    <SettingsSection title={label('settings.general.workspaces')}>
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
      <ActionRow>
        <Button variant="outline" size="sm" onClick={() => void chooseFolder()}>
          {label('settings.general.chooseFolder')}
        </Button>
        {workspaceInfo?.configuredRoot ? (
          <Button variant="ghost" size="sm" onClick={() => void setWorkspaceRoot(null)}>
            {label('settings.general.useDefaultFolder')}
          </Button>
        ) : null}
      </ActionRow>
    </SettingsSection>
  )
}

/** Where agents save generated images; a project's own images folder wins. */
function ImagesSettings(): React.JSX.Element {
  const workspaceInfo = useAppStore((state) => state.workspaceInfo)
  const setImagesRoot = useAppStore((state) => state.setImagesRoot)
  const override = workspaceInfo?.configuredImages
  const folder = override ?? workspaceInfo?.images

  const chooseFolder = async (): Promise<void> => {
    const chosen = await window.api.chooseWorkspaceFolder()
    if (chosen) await setImagesRoot(chosen)
  }

  return (
    <SettingsSection title={label('settings.general.images')}>
      <Field name={label('settings.general.imagesFolder')} value={folder ?? '…'} />
      <Note>{label('settings.general.imagesDetail')}</Note>
      <ActionRow>
        <Button variant="outline" size="sm" onClick={() => void chooseFolder()}>
          {label('settings.general.chooseFolder')}
        </Button>
        {override ? (
          <Button variant="ghost" size="sm" onClick={() => void setImagesRoot(null)}>
            {label('settings.general.useDefaultFolder')}
          </Button>
        ) : null}
      </ActionRow>
    </SettingsSection>
  )
}

/** Opt in to keeping the app and its scheduler alive in the tray. */
function BackgroundSettings(): React.JSX.Element {
  const keepRunning = useAppStore((state) => state.keepRunningInTray)
  const setKeepRunning = useAppStore((state) => state.setKeepRunningInTray)
  const [saveError, setSaveError] = useState(false)

  const change = async (next: boolean): Promise<void> => {
    setSaveError(false)
    await setKeepRunning(next)
    if (useAppStore.getState().keepRunningInTray !== next) setSaveError(true)
  }

  return (
    <SettingsSection title={label('settings.general.background')}>
      <SettingsRow
        title={label('settings.general.keepRunning')}
        detail={label('settings.general.keepRunningDetail')}
      >
        <ToggleSwitch
          checked={keepRunning}
          labelText={label('settings.general.keepRunning')}
          onChange={() => void change(!keepRunning)}
        />
      </SettingsRow>
      {saveError ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {label('settings.general.keepRunningError')}
          </HintText>
        </div>
      ) : null}
    </SettingsSection>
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
      <SettingsSection title={label('settings.general.application')}>
        <Field name={label('settings.general.appName')} value={label('app.name')} />
        <Field name={label('settings.general.appVersion')} value={appVersion} />
      </SettingsSection>
      <WorkspaceSettings />
      <ImagesSettings />
      <SettingsSection title={label('settings.general.agents')}>
        <SettingsRow
          title={label('settings.general.showOpenCodeAgents')}
          detail={label('settings.general.showOpenCodeAgentsDetail')}
        >
          <ToggleSwitch
            checked={showOpenCodeAgents}
            labelText={label('settings.general.showOpenCodeAgents')}
            onChange={() => void setShowOpenCodeAgents(!showOpenCodeAgents)}
          />
        </SettingsRow>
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
      </SettingsSection>
      <BackgroundSettings />
      <SettingsSection title={label('settings.general.connection')}>
        <Field name={label('settings.general.status')} value={status.status} />
        {status.url ? <Field name={label('settings.general.url')} value={status.url} /> : null}
        {status.version ? (
          <Field name={label('settings.general.serverVersion')} value={status.version} />
        ) : null}
        {status.error ? (
          <Field name={label('settings.general.error')} value={status.error} />
        ) : null}
      </SettingsSection>
    </div>
  )
}
