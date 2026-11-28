import { settingsSchema } from '../shared/settings'
import type { Settings } from '../shared/settings'
import { JsonStore } from './storage/json-store'

const defaults = (): Settings => ({
  version: 1,
  modules: {},
  showOpenCodeAgents: true,
  disabledAvatarPacks: [],
  defaultAvatarBackground: null
})

/** Persist per-user settings (module overrides, visibility, avatar packs). */
export class SettingsService {
  private readonly store: JsonStore<Settings>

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
      defaultAvatarBackground: parsed.data.defaultAvatarBackground ?? null
    }
  }

  async setModule(id: string, enabled: boolean): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current, modules: { ...current.modules, [id]: enabled } }
    await this.store.write(next)
    return next
  }

  async setShowOpenCodeAgents(enabled: boolean): Promise<Settings> {
    const next: Settings = { ...(await this.read()), showOpenCodeAgents: enabled }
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
}
