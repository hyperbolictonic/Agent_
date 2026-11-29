import { join } from 'node:path'
import type { TeamLibrary } from '../../shared/team-types'
import { JsonStore } from '../storage/json-store'

/** Shared JSON persistence for teams and their missions. */
export class TeamStore {
  private readonly store: JsonStore<TeamLibrary>

  constructor(readonly root: string) {
    this.store = new JsonStore(join(root, 'teams.json'), () => ({ teams: [], missions: [] }))
  }

  read(): Promise<TeamLibrary> {
    return this.store.read()
  }

  write(library: TeamLibrary): Promise<void> {
    return this.store.write(library)
  }
}
