import { join } from 'node:path'
import type { TeamLibrary } from '../../shared/team-types'
import { JsonStore } from '../storage/json-store'

/** Shared JSON persistence for teams, their rooms, and their missions. */
export class TeamStore {
  private readonly store: JsonStore<TeamLibrary>

  constructor(readonly root: string) {
    this.store = new JsonStore(join(root, 'teams.json'), () => ({
      teams: [],
      missions: [],
      rooms: []
    }))
  }

  /** Read the library, filling in lists that older files predate. */
  async read(): Promise<TeamLibrary> {
    const library = await this.store.read()
    return {
      teams: library.teams ?? [],
      missions: library.missions ?? [],
      rooms: library.rooms ?? []
    }
  }

  write(library: TeamLibrary): Promise<void> {
    return this.store.write(library)
  }
}
