import type {
  CreateToolInput,
  RunToolInput,
  ToolDetail,
  ToolManifest,
  ToolRunResult,
  ToolSummary,
  UpdateToolInput
} from '../../shared/tool-types'
import { ToolRunner } from './runner'
import { ToolStore } from './store'

/**
 * The Toolbox facade used by IPC: it owns the tools root, the manifest store
 * and the runner, so callers never resolve a path themselves.
 */
export class ToolboxService {
  private readonly store: ToolStore
  private readonly runner: ToolRunner

  constructor(root: string, now: () => number = () => Date.now()) {
    this.store = new ToolStore(root, now)
    this.runner = new ToolRunner(this.store)
  }

  /** List tool summaries, newest edit first, archived tools only when asked. */
  list(options: { includeArchived?: boolean } = {}): Promise<ToolSummary[]> {
    return this.store.list(options)
  }

  /** Read one tool with its current code, or null when it does not exist. */
  async get(id: string): Promise<ToolDetail | null> {
    const manifest = await this.store.get(id)
    if (!manifest) return null
    return { manifest, code: await this.store.readCode(id) }
  }

  /** Create a tool at version 1. */
  create(input: CreateToolInput): Promise<ToolManifest> {
    return this.store.create(input)
  }

  /** Save a new version, keeping the previous manifest and entry under versions/. */
  update(input: UpdateToolInput): Promise<ToolManifest> {
    return this.store.update(input)
  }

  /** Hide a tool from the default list without deleting its files. */
  archive(id: string): Promise<ToolManifest> {
    return this.store.archive(id)
  }

  /** Return an archived tool to the default list. */
  restore(id: string): Promise<ToolManifest> {
    return this.store.restore(id)
  }

  /** Run a tool and return its bounded result. */
  run(input: RunToolInput): Promise<ToolRunResult> {
    return this.runner.run(input)
  }
}
