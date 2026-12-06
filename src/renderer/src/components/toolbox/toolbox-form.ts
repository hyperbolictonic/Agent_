import { label } from '../../../../shared/labels'
import type {
  CreateToolInput,
  ToolDetail,
  ToolManifest,
  ToolReuseOverride,
  ToolRuntime,
  UpdateToolInput
} from '../../../../shared/tool-types'

/** The tool id rule shared with the main process: a lowercase slug, 2-64 chars. */
export const TOOL_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/

/** The inputs object a tool gets when the form leaves the advanced field blank. */
export const DEFAULT_INPUTS_JSON = '{"type":"object","required":[],"properties":{}}'

/** Every editable field, kept as text so a half-typed value survives a re-render. */
export interface ToolDraft {
  name: string
  id: string
  description: string
  category: string
  tags: string
  runtime: ToolRuntime
  entry: string
  code: string
  inputsJson: string
  output: 'text' | 'json'
}

/** Stable ids so a local validation failure can move focus to its field. */
export const FIELD_IDS = {
  name: 'toolbox-field-name',
  id: 'toolbox-field-id',
  description: 'toolbox-field-description',
  category: 'toolbox-field-category',
  entry: 'toolbox-field-entry',
  code: 'toolbox-field-code',
  inputs: 'toolbox-field-inputs'
} as const

/** The fields a validation message can point at. */
export type FieldName = keyof typeof FIELD_IDS

/** The per-field messages the form marks and describes. */
export interface ToolboxFieldErrors {
  name?: string
  id?: string
  description?: string
  category?: string
  entry?: string
  code?: string
  inputs?: string
}

/** A draft for a new tool: every text field blank, nothing pre-filled as a guess. */
export function emptyDraft(seed: { name?: string; description?: string } = {}): ToolDraft {
  const name = seed.name ?? ''
  return {
    name,
    id: slugFromName(name),
    description: seed.description ?? '',
    category: '',
    tags: '',
    runtime: 'node',
    entry: '',
    code: '',
    inputsJson: DEFAULT_INPUTS_JSON,
    output: 'text'
  }
}

/** A draft seeded from the manifest and code already loaded for editing. */
export function draftFromDetail(detail: ToolDetail): ToolDraft {
  const manifest = detail.manifest
  return {
    name: manifest.name,
    id: manifest.id,
    description: manifest.description,
    category: manifest.category,
    tags: manifest.tags.join(', '),
    runtime: manifest.runtime,
    entry: manifest.entry,
    code: detail.code,
    inputsJson: JSON.stringify(manifest.inputs, null, 2),
    output: manifest.output
  }
}

/** Derive a candidate id from a name: lowercase, kebab-case, edges trimmed. */
export function slugFromName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.slice(0, 64).replace(/-+$/g, '')
}

/** Split the comma-separated tag field into normalised, unique tags. */
export function normaliseTags(text: string): string[] {
  const seen = new Set<string>()
  const tags: string[] = []
  for (const part of text.split(',')) {
    const tag = part
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (tag === '' || seen.has(tag)) continue
    seen.add(tag)
    tags.push(tag)
  }
  return tags
}

/** Whether a parsed value is the inputs object shape the contract accepts. */
function isInputs(value: unknown): value is ToolManifest['inputs'] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  if (record.type !== 'object') return false
  if (
    !Array.isArray(record.required) ||
    !record.required.every((entry) => typeof entry === 'string')
  ) {
    return false
  }
  if (typeof record.properties !== 'object' || record.properties === null) return false
  if (Array.isArray(record.properties)) return false
  const properties = record.properties as Record<string, unknown>
  return Object.values(properties).every((property) => {
    if (typeof property !== 'object' || property === null) return false
    const type = (property as Record<string, unknown>).type
    return type === 'string' || type === 'integer' || type === 'number' || type === 'boolean'
  })
}

/** Parse the advanced inputs field; a blank field means the empty inputs object. */
export function parseInputs(text: string): ToolManifest['inputs'] | null {
  const trimmed = text.trim()
  if (trimmed === '') return { type: 'object', required: [], properties: {} }
  try {
    const parsed: unknown = JSON.parse(trimmed)
    return isInputs(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** A parsed run input, or a flag that the text is not a JSON object. */
export type RunInputResult = { ok: true; value: Record<string, unknown> } | { ok: false }

/** Parse the run panel's JSON, which must have an object at the root. */
export function parseRunInput(text: string): RunInputResult {
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false }
    }
    return { ok: true, value: parsed as Record<string, unknown> }
  } catch {
    return { ok: false }
  }
}

/** Strip the Electron IPC wrapper so only the API's own message is shown. */
export function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

/** Local validation against the create/update contract's required fields. */
export function validateDraft(draft: ToolDraft): ToolboxFieldErrors {
  const required = label('toolbox.required')
  const errors: ToolboxFieldErrors = {}
  if (draft.name.trim() === '') errors.name = required
  if (draft.id.trim() === '') errors.id = required
  else if (!TOOL_ID_PATTERN.test(draft.id.trim())) errors.id = label('toolbox.invalidId')
  if (draft.description.trim() === '') errors.description = required
  if (draft.category === '') errors.category = required
  if (draft.entry.trim() === '') errors.entry = required
  if (draft.code.trim() === '') errors.code = required
  if (parseInputs(draft.inputsJson) === null) errors.inputs = label('toolbox.invalidInputs')
  return errors
}

/** The editable fields both requests send, after normalisation. */
interface DraftFields {
  name: string
  description: string
  category: string
  tags: string[]
  runtime: ToolRuntime
  entry: string
  code: string
  inputs: ToolManifest['inputs'] | undefined
  output: ToolManifest['output']
}

/** Normalise the text inputs once, so create and update cannot drift. */
function draftFields(draft: ToolDraft): DraftFields {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    category: draft.category,
    tags: normaliseTags(draft.tags),
    runtime: draft.runtime,
    entry: draft.entry.trim(),
    code: draft.code,
    inputs: parseInputs(draft.inputsJson) ?? undefined,
    output: draft.output
  }
}

/** Build a create request from the draft, deriving nothing the form does not show. */
export function createPayload(draft: ToolDraft, override?: ToolReuseOverride): CreateToolInput {
  return {
    id: draft.id.trim(),
    ...draftFields(draft),
    ...(override === undefined ? {} : { override })
  }
}

/** The comma-separated tag field's text for a set of suggested tags. */
export function tagsFieldText(tags: string[]): string {
  return tags.join(', ')
}

/** Build an update request; the id is the key and every editable field is sent. */
export function updatePayload(draft: ToolDraft): UpdateToolInput {
  return { id: draft.id.trim(), ...draftFields(draft) }
}
