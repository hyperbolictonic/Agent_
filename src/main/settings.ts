import { settingsSchema } from '../shared/settings'
import type { Settings } from '../shared/settings'
import { JsonStore } from './storage/json-store'

const defaults = (): Settings => ({ version: 1, modules: {} })

/** Persist per-user settings (module overrides) in the app data directory. */
export class SettingsService {
  private readonly store: JsonStore<Settings>

  constructor(file: string) {
    this.store = new JsonStore(file, defaults)
  }

  async read(): Promise<Settings> {
    const parsed = settingsSchema.safeParse(await this.store.read())
    return parsed.success ? parsed.data : defaults()
  }

  async setModule(id: string, enabled: boolean): Promise<Settings> {
    const current = await this.read()
    const next: Settings = { ...current, modules: { ...current.modules, [id]: enabled } }
    await this.store.write(next)
    return next
  }
}
