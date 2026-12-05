import { copyFile, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import type {
  CreateToolInput,
  ToolManifest,
  ToolSummary,
  UpdateToolInput
} from '../../shared/tool-types'
import {
  assertEntryRuntime,
  assertToolID,
  hashCode,
  isToolManifest,
  toSummary,
  toolPaths,
  type ToolPaths
} from './manifest'
import { normaliseTags } from './taxonomy'

/** The inputs a tool accepts when its manifest does not declare any. */
const EMPTY_INPUTS: ToolManifest['inputs'] = { type: 'object', required: [], properties: {} }

/** Whether a path exists, without treating a missing parent as an error. */
async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/** Write text through a temp file and rename so a crash never leaves half a file. */
async function writeText(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  await writeFile(temporary, text, 'utf8')
  await rename(temporary, file)
}

/** Persist a manifest as pretty JSON with a trailing newline. */
async function writeManifest(file: string, manifest: ToolManifest): Promise<void> {
  await writeText(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

/** Read one manifest, warning and returning null rather than failing a whole list. */
async function readManifestAt(file: string): Promise<ToolManifest | null> {
  let raw: string
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    console.warn(`[toolbox] Skipping malformed tool manifest ${file}: ${(error as Error).message}`)
    return null
  }
  if (!isToolManifest(parsed)) {
    console.warn(`[toolbox] Skipping malformed tool manifest ${file}: missing or invalid fields`)
    return null
  }
  return parsed
}

/** Copy a file only when it is present, so a hand-deleted entry still versions. */
async function copyIfExists(from: string, to: string): Promise<void> {
  if (!(await pathExists(from))) return
  await copyFile(from, to)
}

/** Keep the current manifest and entry before an update replaces them. */
async function snapshotVersion(paths: ToolPaths, manifest: ToolManifest): Promise<void> {
  const dir = resolve(paths.versions, String(manifest.version))
  await mkdir(dir, { recursive: true })
  await copyIfExists(paths.manifest, resolve(dir, 'tool.json'))
  await copyIfExists(paths.entry(manifest.entry), resolve(dir, manifest.entry))
}

/** Persist tool manifests and their code under one root, with file-level versions. */
export class ToolStore {
  constructor(
    readonly root: string,
    private readonly now: () => number = () => Date.now()
  ) {}

  /** Every readable manifest on disk, archived included, newest edit first. */
  async manifests(): Promise<ToolManifest[]> {
    let entries
    try {
      entries = await readdir(this.root, { withFileTypes: true })
    } catch {
      return []
    }
    const manifests: ToolManifest[] = []
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const manifest = await readManifestAt(resolve(this.root, entry.name, 'tool.json'))
      if (!manifest || manifest.id !== entry.name) continue
      manifests.push(manifest)
    }
    return manifests.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
  }

  /** List every readable tool, newest edit first; archived tools are opt-in. */
  async list(options: { includeArchived?: boolean } = {}): Promise<ToolSummary[]> {
    return (await this.manifests())
      .filter((manifest) => options.includeArchived || manifest.archivedAt === null)
      .map(toSummary)
  }

  /** Read one manifest, or null when the id is invalid or nothing is stored there. */
  async get(id: string): Promise<ToolManifest | null> {
    try {
      assertToolID(id)
    } catch {
      return null
    }
    return readManifestAt(toolPaths(this.root, id).manifest)
  }

  /** Read the current entry code of one tool. */
  async readCode(id: string): Promise<string> {
    const manifest = await this.get(id)
    if (!manifest) throw new Error(`Tool "${id}" was not found.`)
    try {
      return await readFile(toolPaths(this.root, id).entry(manifest.entry), 'utf8')
    } catch {
      throw new Error(`Tool "${id}" entry "${manifest.entry}" is missing or unreadable.`)
    }
  }

  /** Create a tool at version 1, refusing an id whose folder already exists. */
  async create(input: CreateToolInput): Promise<ToolManifest> {
    assertToolID(input.id)
    assertEntryRuntime(input.entry, input.runtime)
    const paths = toolPaths(this.root, input.id)
    if (await pathExists(paths.dir)) {
      throw new Error(`Tool "${input.id}" already exists; use update to change it.`)
    }
    await mkdir(paths.dir, { recursive: true })
    await writeText(paths.entry(input.entry), input.code)
    const timestamp = this.now()
    const manifest: ToolManifest = {
      id: input.id,
      name: input.name,
      description: input.description,
      category: input.category,
      tags: normaliseTags(input.tags),
      runtime: input.runtime,
      entry: input.entry,
      inputs: input.inputs ?? EMPTY_INPUTS,
      output: input.output ?? 'text',
      version: 1,
      hash: hashCode(input.code),
      scope: 'global',
      createdBy: input.createdBy,
      dependencies: [],
      secrets: [],
      createdAt: timestamp,
      updatedAt: timestamp,
      archivedAt: null
    }
    await writeManifest(paths.manifest, manifest)
    return manifest
  }

  /** Replace code or metadata, snapshotting the previous version first. */
  async update(input: UpdateToolInput): Promise<ToolManifest> {
    const current = await this.get(input.id)
    if (!current) throw new Error(`Tool "${input.id}" was not found.`)
    const runtime = input.runtime ?? current.runtime
    const entry = input.entry ?? current.entry
    assertEntryRuntime(entry, runtime)
    const paths = toolPaths(this.root, input.id)
    const code = input.code ?? (await this.readCode(input.id))
    await snapshotVersion(paths, current)
    await writeText(paths.entry(entry), code)
    const manifest: ToolManifest = {
      ...current,
      name: input.name ?? current.name,
      description: input.description ?? current.description,
      category: input.category ?? current.category,
      tags: input.tags ? normaliseTags(input.tags) : current.tags,
      runtime,
      entry,
      inputs: input.inputs ?? current.inputs,
      output: input.output ?? current.output,
      version: current.version + 1,
      hash: hashCode(code),
      updatedAt: this.now()
    }
    await writeManifest(paths.manifest, manifest)
    return manifest
  }

  /** Hide a tool from the default list without touching its files. */
  async archive(id: string): Promise<ToolManifest> {
    const current = await this.get(id)
    if (!current) throw new Error(`Tool "${id}" was not found.`)
    const manifest: ToolManifest = {
      ...current,
      archivedAt: current.archivedAt ?? this.now()
    }
    await writeManifest(toolPaths(this.root, id).manifest, manifest)
    return manifest
  }

  /** Return an archived tool to the default list. */
  async restore(id: string): Promise<ToolManifest> {
    const current = await this.get(id)
    if (!current) throw new Error(`Tool "${id}" was not found.`)
    const manifest: ToolManifest = { ...current, archivedAt: null }
    await writeManifest(toolPaths(this.root, id).manifest, manifest)
    return manifest
  }

  /** Load a tool for execution, refusing one that is archived. */
  async assertRunnable(id: string): Promise<ToolManifest> {
    const manifest = await this.get(id)
    if (!manifest) throw new Error(`Tool "${id}" was not found.`)
    if (manifest.archivedAt !== null) {
      throw new Error(`Tool "${id}" is archived; restore it before running.`)
    }
    return manifest
  }
}
