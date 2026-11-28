import { settingsSchema } from '../shared/settings'
import type { Settings } from '../shared/settings'
import { JsonStore } from './storage/json-store'

const defaults = (): Settings => ({ version: 1, modules: {}, showOpenCodeAgents: true })

/** Persist per-user settings (module overrides and agent visibility). */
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
      showOpenCodeAgents: parsed.data.showOpenCodeAgents ?? true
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
}
