import { create } from 'zustand'
import type {
  CreateProjectInput,
  RemoveProjectInput,
  UpdateProjectInput
} from '../../../shared/project-contracts'
import type { Project } from '../../../shared/project-types'
import { messageOf, settle } from './store-utils'

interface ProjectState {
  projects: Project[]
  error: string | null

  load(): Promise<void>
  create(input: CreateProjectInput): Promise<Project | undefined>
  update(input: UpdateProjectInput): Promise<Project | undefined>
  remove(id: string, options?: Omit<RemoveProjectInput, 'id'>): Promise<boolean>
  clearError(): void
}

/** Projects: a folder plus the roster and brief that run inside it. */
export const useProjectStore = create<ProjectState>()((set) => ({
  projects: [],
  error: null,

  async load() {
    try {
      const projects = await window.api.listProjects()
      set({ projects, error: null })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async create(input) {
    return settle(
      set,
      () => window.api.createProject(input),
      (project, state) => ({ projects: [...state.projects, project] })
    )
  },

  async update(input) {
    return settle(
      set,
      () => window.api.updateProject(input),
      (project, state) => ({
        projects: state.projects.map((item) => (item.id === project.id ? project : item))
      })
    )
  },

  async remove(id, options) {
    const projects = await settle(
      set,
      () => window.api.removeProject({ id, ...options }),
      (projects) => ({ projects })
    )
    return projects !== undefined
  },

  clearError() {
    set({ error: null })
  }
}))
