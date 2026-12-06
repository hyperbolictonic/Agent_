import type {
  CheckToolInput,
  CreateToolInput,
  RunToolInput,
  SearchToolsInput,
  ToolCheck,
  ToolDetail,
  ToolManifest,
  ToolMatch,
  ToolRunResult,
  ToolSummary,
  ToolUsage,
  UpdateToolInput
} from '../../shared/tool-types'
import { ToolCatalog } from './catalog'
import { checkTool } from './check'
import { toSummary } from './manifest'
import { ToolProposals } from './proposals'
import { ToolRunner } from './runner'
import { searchTools } from './search'
import { ToolStore } from './store'

/** A lazily re-runnable copy of the manifest files into the catalog. */
interface CatalogSync {
  ensure(): Promise<void>
  refresh(): Promise<void>
}

/** Build a one-way sync whose first call reads the files and later calls refresh them. */
function createSync(catalog: ToolCatalog, store: ToolStore): CatalogSync {
  let pending: Promise<void> | null = null
  const sync = async (): Promise<void> => {
    pending = store.manifests().then((manifests) => catalog.sync(manifests))
    try {
      await pending
    } catch (error) {
      pending = null
      throw error
    }
  }
  return {
    ensure: () => pending ?? sync(),
    refresh: sync
  }
}

/** Fill a summary's counters from the catalog; files alone carry no usage. */
function withUsage(summary: ToolSummary, usage: Map<string, ToolUsage>): ToolSummary {
  return { ...summary, usage: usage.get(summary.id) ?? null }
}

/** A refusal that names the closest tool and how the caller can proceed. */
function duplicateError(id: string, score: number, closest: ToolMatch): Error {
  return new Error(
    `Tool "${id}" is similar to "${closest.summary.id}" (score ${score.toFixed(2)}). ` +
      'Choose the existing tool or pass an override reason to create a new one.'
  )
}

/**
 * The Toolbox facade used by IPC: it owns the tools root, the catalog mirror,
 * the manifest store and the runner, so callers never resolve a path themselves.
 */
export class ToolboxService extends ToolProposals {
  private readonly runner: ToolRunner
  private readonly sync: CatalogSync

  constructor(root: string, databaseFile: string, now: () => number = () => Date.now()) {
    const store = new ToolStore(root, now)
    const catalog = new ToolCatalog(databaseFile, now)
    super(store, catalog, now)
    this.runner = new ToolRunner(store)
    this.sync = createSync(catalog, store)
  }

  /** List tool summaries with usage, newest edit first, archived tools only when asked. */
  async list(options: { includeArchived?: boolean } = {}): Promise<ToolSummary[]> {
    await this.sync.ensure()
    const usage = this.catalog.usageAll()
    return (await this.store.list(options)).map((summary) => withUsage(summary, usage))
  }

  /** Read one tool with its current code, or null when it does not exist. */
  async get(id: string): Promise<ToolDetail | null> {
    await this.sync.ensure()
    const manifest = await this.store.get(id)
    if (!manifest) return null
    return { manifest, code: await this.store.readCode(id) }
  }

  /** Create a tool at version 1 unless a close match has no override reason. */
  async create(input: CreateToolInput): Promise<ToolManifest> {
    await this.sync.ensure()
    const task = `${input.name} ${input.description}`
    const result = checkTool(input.name, input.description, await this.store.manifests())
    const closest = result.matches[0]
    if (
      closest &&
      (result.verdict === 'reuse' || result.verdict === 'ambiguous') &&
      !input.override?.reason
    ) {
      throw duplicateError(input.id, result.score, closest)
    }

    const manifest = await this.store.create(input)
    await this.sync.refresh()
    this.catalog.recordDecision({
      task,
      verdict: result.verdict,
      candidateID: closest?.summary.id ?? null,
      score: result.score,
      reason: input.override?.reason ?? null
    })
    return manifest
  }

  /** Save a new version, keeping the previous manifest and entry under versions/. */
  async update(input: UpdateToolInput): Promise<ToolManifest> {
    await this.sync.ensure()
    const manifest = await this.store.update(input)
    await this.sync.refresh()
    return manifest
  }

  /** Hide a tool from the default list without deleting its files. */
  async archive(id: string): Promise<ToolManifest> {
    await this.sync.ensure()
    const manifest = await this.store.archive(id)
    await this.sync.refresh()
    return manifest
  }

  /** Return an archived tool to the default list. */
  async restore(id: string): Promise<ToolManifest> {
    await this.sync.ensure()
    const manifest = await this.store.restore(id)
    await this.sync.refresh()
    return manifest
  }

  /** Run a tool, then count the run whether it succeeded, failed or timed out. */
  async run(input: RunToolInput): Promise<ToolRunResult> {
    await this.sync.ensure()
    const result = await this.runner.run(input)
    this.catalog.recordRun(result)
    return result
  }

  /** Rank tools against a query with the same lexical index `tool_check` uses. */
  async search(input: SearchToolsInput): Promise<ToolMatch[]> {
    await this.sync.ensure()
    const hits = searchTools(input.query, await this.store.manifests(), {
      category: input.category,
      tags: input.tags,
      includeArchived: input.includeArchived,
      limit: input.limit
    })
    const usage = this.catalog.usageAll()
    return hits.map((hit) => ({
      summary: withUsage(toSummary(hit.manifest), usage),
      score: hit.score,
      reasons: hit.reasons
    }))
  }

  /** Judge a proposed tool against the toolbox and suggest its taxonomy. */
  async check(input: CheckToolInput): Promise<ToolCheck> {
    await this.sync.ensure()
    const result = checkTool(input.name, input.description, await this.store.manifests(), {
      category: input.category
    })
    const usage = this.catalog.usageAll()
    return {
      ...result,
      matches: result.matches.map((match) => ({
        ...match,
        summary: withUsage(match.summary, usage)
      }))
    }
  }
}
