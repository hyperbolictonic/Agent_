import { randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import type { ChatParticipant } from '../../shared/chat-types'
import type { CreateProjectInput } from '../../shared/project-contracts'
import type { Project, ProjectTeamRef } from '../../shared/project-types'
import { JsonStore } from '../storage/json-store'

/** A partial update to a project. */
export interface ProjectPatch {
  name?: string
  folder?: string
  brief?: string
  teams?: ProjectTeamRef[]
}

/** Validate a project folder before it is used as a session workspace. */
export async function requireProjectFolder(folder: string): Promise<string> {
  const value = folder.trim()
  if (!isAbsolute(value)) throw new Error('Project folder must be an absolute path')
  const info = await stat(value).catch(() => undefined)
  if (!info) throw new Error('Project folder does not exist')
  if (!info.isDirectory()) throw new Error('Project folder must be a directory')
  return value
}

/** Store projects: a folder plus the roster and brief that run inside it. */
export class ProjectRegistry {
  private readonly store: JsonStore<Project[]>

  constructor(file: string) {
    this.store = new JsonStore(file, () => [])
  }

  async list(): Promise<Project[]> {
    return this.store.read()
  }

  async get(id: string): Promise<Project | undefined> {
    return (await this.list()).find((project) => project.id === id)
  }

  async create(input: CreateProjectInput): Promise<Project> {
    const projects = await this.list()
    const folder = await requireProjectFolder(input.folder)
    const now = Date.now()
    const project: Project = {
      id: randomUUID(),
      name: input.name.trim(),
      folder,
      brief: input.brief?.trim() ?? '',
      teams: input.teams?.length ? input.teams : undefined,
      participants: [],
      createdAt: now,
      updatedAt: now
    }
    await this.store.write([...projects, project])
    return project
  }

  async update(id: string, patch: ProjectPatch): Promise<Project> {
    const projects = await this.list()
    const index = projects.findIndex((project) => project.id === id)
    if (index === -1) throw new Error('Project not found')

    const next: Project = { ...projects[index], updatedAt: Date.now() }
    if (patch.name !== undefined) next.name = patch.name.trim()
    if (patch.folder !== undefined) next.folder = await requireProjectFolder(patch.folder)
    if (patch.brief !== undefined) next.brief = patch.brief.trim()
    if (patch.teams !== undefined) next.teams = patch.teams.length ? patch.teams : undefined

    const updated = [...projects]
    updated[index] = next
    await this.store.write(updated)
    return next
  }

  /** Store the union roster resolved from this project's teams. */
  async setRoster(id: string, participants: ChatParticipant[]): Promise<Project> {
    const projects = await this.list()
    const index = projects.findIndex((project) => project.id === id)
    if (index === -1) throw new Error('Project not found')
    const project: Project = { ...projects[index], participants, updatedAt: Date.now() }
    const updated = [...projects]
    updated[index] = project
    await this.store.write(updated)
    return project
  }

  async remove(id: string): Promise<Project[]> {
    const projects = await this.list()
    const next = projects.filter((project) => project.id !== id)
    await this.store.write(next)
    return next
  }
}
