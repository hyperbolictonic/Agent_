import { isAbsolute } from 'node:path'
import { settingsSchema } from '../shared/settings'
import type { SetAgentDefaultsInput } from '../shared/settings'
import type { Settings } from '../shared/settings'
import { JsonStore } from './storage/json-store'

const defaults = (): Settings => ({
  version: 1,
  modules: {},
  showOpenCodeAgents: true,
  disabledAvatarPacks: [],
  defaultAvatarBackground: null,
  defaultSpendMode: 'free',
  terminalPalette: 'pastel',
  thinkingTextSize: 'small',
  toolTextSize: 'small',
  replyHighlight: 'grey',
  keepRunningInTray: false,
  toolboxShortcut: false,
  mcpServers: [],
  mcpDisabled: []
})

/** Persist per-user settings (module overrides, visibility, avatar packs, models). */
export class SettingsService {
  private readonly store: JsonStore<Settings>
  /** Main uses this to add or remove the tray after the preference changes. */
  onKeepRunningInTray: ((enabled: boolean) => void) | undefined

  constructor(file: string) {
    this.store = new JsonStore(file, defaults)
  }

  async read(): Promise<Settings> {
    const parsed = settingsSchema.safeParse(await this.store.read())
    if (!parsed.success) return defaults()
    return {
      version: 1,
      modules: parsed.data.modules,
      showOpenCodeAgents: parsed.data.showOpenCodeAgents ?? true,
      disabledAvatarPacks: parsed.data.disabledAvatarPacks ?? [],
      defaultAvatarPack: parsed.data.defaultAvatarPack,
      defaultAvatarBackground: parsed.data.defaultAvatarBackground ?? null,
      defaultFreeModel: parsed.data.defaultFreeModel,
      defaultPaidModel: parsed.data.defaultPaidModel,
      defaultSpendMode: parsed.data.defaultSpendMode ?? 'free',
      workspaceRoot: parsed.data.workspaceRoot,
      imagesRoot: parsed.data.imagesRoot,
      terminalPalette: parsed.data.terminalPalette ?? 'pastel',
      thinkingTextSize: parsed.data.thinkingTextSize ?? 'small',
      toolTextSize: parsed.data.toolTextSize ?? 'small',
      replyHighlight: parsed.data.replyHighlight ?? 'grey',
      keepRunningInTray: parsed.data.keepRunningInTray ?? false,
      toolboxShortcut: parsed.data.toolboxShortcut ?? false,
      mcpServers: parsed.data.mcpServers ?? [],
      mcpDisabled: parsed.data.mcpDisabled ?? []
    }
  }

  async setModule(id: string, enabled: boolean): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current, modules: { ...current.modules, [id]: enabled } }
    await this.store.write(next)
    return next
  }

  async setAvatarPackEnabled(id: string, enabled: boolean): Promise<Settings> {
    const current = await this.read()
    const disabled = new Set(current.disabledAvatarPacks)
    if (enabled) disabled.delete(id)
    else disabled.add(id)
    const next: Settings = {
      ...current,
      disabledAvatarPacks: [...disabled],
      ...(enabled
        ? {}
        : {
            defaultAvatarPack:
              current.defaultAvatarPack === id ? undefined : current.defaultAvatarPack
          })
    }
    await this.store.write(next)
    return next
  }

  async setDefaultAvatarPack(id: string): Promise<Settings> {
    const next: Settings = { ...(await this.read()), defaultAvatarPack: id }
    await this.store.write(next)
    return next
  }

  async setDefaultAvatarBackground(color: string | null): Promise<Settings> {
    const next: Settings = { ...(await this.read()), defaultAvatarBackground: color }
    await this.store.write(next)
    return next
  }

  /** Change the global model defaults and the free/paid starting mode. */
  async setAgentDefaults(input: SetAgentDefaultsInput): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current }
    if (input.freeModel === null) delete next.defaultFreeModel
    else if (input.freeModel) next.defaultFreeModel = input.freeModel
    if (input.paidModel === null) delete next.defaultPaidModel
    else if (input.paidModel) next.defaultPaidModel = input.paidModel
    if (input.spendMode) next.defaultSpendMode = input.spendMode
    await this.store.write(next)
    return next
  }

  /** Set or clear the parent folder for new workspaces. */
  async setWorkspaceRoot(root: string | null): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current }
    const trimmed = root?.trim()
    if (trimmed) next.workspaceRoot = trimmed
    else delete next.workspaceRoot
    await this.store.write(next)
    return next
  }

  /** Set or clear the folder generated images are saved to. */
  async setImagesRoot(root: string | null): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current }
    const trimmed = root?.trim()
    if (trimmed && !isAbsolute(trimmed)) {
      throw new Error('Images folder must be an absolute path')
    }
    if (trimmed) next.imagesRoot = trimmed
    else delete next.imagesRoot
    await this.store.write(next)
    return next
  }

  /** Persist one or two small preferences and notify listeners. */
  async setPreference(
    patch: Partial<
      Pick<
        Settings,
        | 'showOpenCodeAgents'
        | 'terminalPalette'
        | 'thinkingTextSize'
        | 'toolTextSize'
        | 'replyHighlight'
        | 'keepRunningInTray'
        | 'toolboxShortcut'
        | 'mcpServers'
        | 'mcpDisabled'
      >
    >
  ): Promise<Settings> {
    const next: Settings = { ...(await this.read()), ...patch }
    await this.store.write(next)
    if (patch.keepRunningInTray !== undefined) {
      this.onKeepRunningInTray?.(patch.keepRunningInTray)
    }
    return next
  }
}
