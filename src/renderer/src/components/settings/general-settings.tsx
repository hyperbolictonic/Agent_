import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { TerminalPalette } from '../../../../shared/settings'
import { EnumSelect, HintText, Title, ToggleSwitch, useColourModeTick } from '@/components/common'
import { ansiSwatches } from '@/components/tools/terminal-theme'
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
    <section aria-label={title} className="rounded-lg border border-border p-4">
      <Title as="h2" className="mb-3">
        {title}
      </Title>
      <div className="flex flex-col gap-2 text-sm">{children}</div>
    </section>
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
    </Section>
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
    <Section title={label('settings.general.images')}>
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
    </Section>
  )
}

/** The eight ANSI colours of one palette, labelled so colour is not the only cue. */
function PalettePreview({ palette }: { palette: TerminalPalette }): React.JSX.Element {
  void useColourModeTick()
  const name =
    palette === 'vivid'
      ? label('settings.general.terminalPaletteVivid')
      : label('settings.general.terminalPalettePastel')
  const previewLabel = label('settings.general.terminalPalettePreview', { palette: name })
  return (
    <div className="flex items-center gap-2">
      <span id="terminal-palette-preview" className="text-xs text-muted-foreground">
        {previewLabel}
      </span>
      <div
        role="group"
        aria-labelledby="terminal-palette-preview"
        className="flex flex-wrap gap-1 bg-background"
      >
        {ansiSwatches(palette).map((color) => (
          <span
            key={color}
            className="size-4 rounded-sm border border-border"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>
    </div>
  )
}

/** Choose the terminal palette and preview it; a failed write is visible. */
function TerminalSettings(): React.JSX.Element {
  const palette = useAppStore((state) => state.terminalPalette)
  const setTerminalPalette = useAppStore((state) => state.setTerminalPalette)
  const [saveError, setSaveError] = useState(false)

  const change = async (next: TerminalPalette): Promise<void> => {
    setSaveError(false)
    await setTerminalPalette(next)
    if (useAppStore.getState().terminalPalette !== next) setSaveError(true)
  }

  return (
    <Section title={label('settings.general.terminal')}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-medium">{label('settings.general.terminalColours')}</div>
          <Note>{label('settings.general.terminalColoursDetail')}</Note>
        </div>
        <EnumSelect
          value={palette}
          size="sm"
          ariaLabel={label('settings.general.terminalColours')}
          options={[
            { value: 'pastel', label: label('settings.general.terminalPalettePastel') },
            { value: 'vivid', label: label('settings.general.terminalPaletteVivid') }
          ]}
          onChange={(next) => void change(next)}
        />
      </div>
      <PalettePreview palette={palette} />
      {saveError ? (
        <p role="alert" className="text-xs text-destructive">
          {label('settings.general.terminalPaletteError')}
        </p>
      ) : null}
    </Section>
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
    <Section title={label('settings.general.background')}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-medium">{label('settings.general.keepRunning')}</div>
          <Note>{label('settings.general.keepRunningDetail')}</Note>
        </div>
        <ToggleSwitch
          checked={keepRunning}
          labelText={label('settings.general.keepRunning')}
          onChange={() => void change(!keepRunning)}
        />
      </div>
      {saveError ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {label('settings.general.keepRunningError')}
          </HintText>
        </div>
      ) : null}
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
      <ImagesSettings />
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
      <TerminalSettings />
      <BackgroundSettings />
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
