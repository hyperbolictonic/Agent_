import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { McpTransport } from '../../../../shared/mcp'
import type { AddMcpServerInput } from '../../../../shared/mcp-settings'
import { CreateDialog, EnumSelect, HintText, LabeledField, Stack } from '@/components/common'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

/** Ids the labels, hints and validation messages point at. */
const IDS = {
  name: 'mcp-create-name',
  transport: 'mcp-create-transport',
  command: 'mcp-create-command',
  url: 'mcp-create-url',
  environment: 'mcp-create-environment',
  environmentHint: 'mcp-create-environment-hint',
  environmentError: 'mcp-create-environment-error'
} as const

/** The fields that can carry a validation message, in focus order. */
type FieldName = 'name' | 'command' | 'url' | 'environment'

type FieldErrors = Partial<Record<FieldName, string>>

const FIELDS: FieldName[] = ['name', 'command', 'url', 'environment']

const TRANSPORT_OPTIONS: { value: McpTransport; label: string }[] = [
  { value: 'local', label: label('settings.mcp.create.local') },
  { value: 'remote', label: label('settings.mcp.create.remote') }
]

/** Everything the dialog validates, as one value. */
interface Draft {
  name: string
  transport: McpTransport
  command: string
  url: string
  environment: string
}

const EMPTY_DRAFT: Draft = {
  name: '',
  transport: 'local',
  command: '',
  url: '',
  environment: ''
}

/** Whether a string is an absolute HTTP or HTTPS URL. */
function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Read `KEY=VALUE` lines into an environment map. A line without a key, or a
 * repeated key, fails the whole block rather than silently dropping an entry.
 */
function parseEnvironment(text: string): Record<string, string> | null {
  const entries = new Map<string, string>()
  for (const line of text.split('\n')) {
    const entry = line.trim()
    if (entry === '') continue
    const at = entry.indexOf('=')
    if (at <= 0) return null
    const key = entry.slice(0, at).trim()
    if (key === '' || entries.has(key)) return null
    entries.set(key, entry.slice(at + 1).trim())
  }
  return Object.fromEntries(entries)
}

/** The message one field should show, or undefined when it is acceptable. */
function validateField(
  draft: Draft,
  field: FieldName,
  existingNames: string[]
): string | undefined {
  if (field === 'name') {
    const value = draft.name.trim()
    if (value === '') return label('settings.mcp.create.required')
    if (existingNames.includes(value)) return label('settings.mcp.create.duplicate')
    return undefined
  }
  if (field === 'command') {
    if (draft.transport !== 'local') return undefined
    return draft.command.trim() === '' ? label('settings.mcp.create.required') : undefined
  }
  if (field === 'url') {
    if (draft.transport !== 'remote') return undefined
    const value = draft.url.trim()
    if (value === '') return label('settings.mcp.create.required')
    return isHttpUrl(value) ? undefined : label('settings.mcp.create.invalidUrl')
  }
  if (draft.transport !== 'local') return undefined
  return parseEnvironment(draft.environment) === null
    ? label('settings.mcp.create.invalidEnvironment')
    : undefined
}

/** Every message the draft should show, so submit can focus the first one. */
function validateAll(draft: Draft, existingNames: string[]): FieldErrors {
  const found: FieldErrors = {}
  for (const field of FIELDS) {
    const message = validateField(draft, field, existingNames)
    if (message) found[field] = message
  }
  return found
}

/** The input the store takes, with the environment read out of the textarea. */
function buildInput(draft: Draft): AddMcpServerInput {
  if (draft.transport === 'remote') {
    return { name: draft.name.trim(), transport: 'remote', url: draft.url.trim() }
  }
  const environment = parseEnvironment(draft.environment) ?? {}
  return {
    name: draft.name.trim(),
    transport: 'local',
    command: draft.command.trim(),
    ...(Object.keys(environment).length > 0 ? { environment } : {})
  }
}

/** The draft text, the per-field messages, and the blur rule that fills them in. */
interface McpDraftState {
  draft: Draft
  errors: FieldErrors
  edit: (patch: Partial<Pick<Draft, FieldName>>) => void
  changeTransport: (next: McpTransport) => void
  blur: (field: FieldName) => void
  reset: () => void
  show: (errors: FieldErrors) => void
}

function useMcpDraft(existingNames: string[]): McpDraftState {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [errors, setErrors] = useState<FieldErrors>({})

  const clear = (field: FieldName): void => {
    setErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const reset = (): void => {
    setDraft(EMPTY_DRAFT)
    setErrors({})
  }

  /** Write one or more fields; editing a field retires the error it was showing. */
  const edit = (patch: Partial<Pick<Draft, FieldName>>): void => {
    setDraft((current) => ({ ...current, ...patch }))
    for (const field of Object.keys(patch) as FieldName[]) clear(field)
  }

  const changeTransport = (next: McpTransport): void => {
    setDraft((current) => ({ ...current, transport: next }))
    clear('command')
    clear('url')
    clear('environment')
  }

  /** Leaving a field reports its problem, blank required fields included. */
  const blur = (field: FieldName): void => {
    const message = validateField(draft, field, existingNames)
    clear(field)
    if (message) setErrors((current) => ({ ...current, [field]: message }))
  }

  return { draft, errors, edit, changeTransport, blur, reset, show: setErrors }
}

/** The save half: one pending flag, the request token, and dismissal rules. */
interface McpSaveState {
  locked: boolean
  saveError: boolean
  submit: () => Promise<void>
  close: (open: boolean) => void
}

function useMcpSave({
  form,
  existingNames,
  busy,
  onAdd,
  onOpenChange,
  onCreated
}: {
  form: McpDraftState
  existingNames: string[]
  busy: boolean
  onAdd: (input: AddMcpServerInput) => Promise<void>
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}): McpSaveState {
  const [pending, setPending] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const request = useRef(0)
  const locked = pending || busy

  // A save that finishes after the dialog is gone must not touch a newer draft.
  useEffect(
    () => () => {
      request.current += 1
    },
    []
  )

  const close = (open: boolean): void => {
    if (!open && locked) return
    if (!open) {
      form.reset()
      setSaveError(false)
    }
    onOpenChange(open)
  }

  const submit = async (): Promise<void> => {
    if (locked) return
    const found = validateAll(form.draft, existingNames)
    form.show(found)
    const first = FIELDS.find((field) => found[field] !== undefined)
    if (first) {
      document.getElementById(IDS[first])?.focus()
      return
    }

    const ticket = ++request.current
    setPending(true)
    setSaveError(false)
    try {
      await onAdd(buildInput(form.draft))
      if (ticket !== request.current) return
      form.reset()
      onOpenChange(false)
      onCreated()
    } catch {
      if (ticket !== request.current) return
      setSaveError(true)
    } finally {
      setPending(false)
    }
  }

  return { locked, saveError, submit, close }
}

/** The draft and its save path as one form, so the dialog shell stays presentational. */
function useMcpServerForm(props: {
  existingNames: string[]
  busy: boolean
  onAdd: (input: AddMcpServerInput) => Promise<void>
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}): McpDraftState & McpSaveState {
  const form = useMcpDraft(props.existingNames)
  const save = useMcpSave({ ...props, form })
  return { ...form, ...save }
}

/** One single-line field with its label and its own validation message. */
function McpInputField({
  id,
  labelText,
  value,
  error,
  kind = 'text',
  onChange,
  onBlur
}: {
  id: string
  labelText: string
  value: string
  error?: string
  /** Command is monospace, URL gets the browser's URL keyboard and type. */
  kind?: 'text' | 'command' | 'url'
  onChange: (value: string) => void
  onBlur: () => void
}): React.JSX.Element {
  return (
    <Stack gap={1}>
      <LabeledField as="label" label={labelText}>
        <Input
          id={id}
          value={value}
          type={kind === 'url' ? 'url' : undefined}
          inputMode={kind === 'url' ? 'url' : undefined}
          autoComplete="off"
          spellCheck={false}
          className={kind === 'command' ? 'font-mono' : undefined}
          aria-required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
      </LabeledField>
      {error ? (
        <HintText id={`${id}-error`} tone="danger" className="p-0">
          {error}
        </HintText>
      ) : null}
    </Stack>
  )
}

/** The optional KEY=VALUE block, with its hint and its validation message. */
function McpEnvironmentField({
  value,
  error,
  onChange,
  onBlur
}: {
  value: string
  error?: string
  onChange: (value: string) => void
  onBlur: () => void
}): React.JSX.Element {
  const describedBy = error ? `${IDS.environmentHint} ${IDS.environmentError}` : IDS.environmentHint
  return (
    <Stack gap={1}>
      <LabeledField as="label" label={label('settings.mcp.create.environment')}>
        <Textarea
          id={IDS.environment}
          rows={3}
          value={value}
          autoComplete="off"
          spellCheck={false}
          className="min-h-20 font-mono text-xs"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
      </LabeledField>
      <HintText id={IDS.environmentHint} className="p-0">
        {label('settings.mcp.create.environmentHint')}
      </HintText>
      {error ? (
        <HintText id={IDS.environmentError} tone="danger" className="p-0">
          {error}
        </HintText>
      ) : null}
    </Stack>
  )
}

/** The draft fields, in the order the dialog asks for them. */
function McpFields({ form }: { form: McpDraftState }): React.JSX.Element {
  const { draft, errors, edit, blur, changeTransport } = form
  return (
    <Stack gap={3}>
      <McpInputField
        id={IDS.name}
        labelText={label('settings.mcp.create.name')}
        value={draft.name}
        error={errors.name}
        onChange={(name) => edit({ name })}
        onBlur={() => blur('name')}
      />
      <LabeledField label={label('settings.mcp.create.type')}>
        <EnumSelect
          id={IDS.transport}
          value={draft.transport}
          options={TRANSPORT_OPTIONS}
          ariaLabel={label('settings.mcp.create.type')}
          onChange={changeTransport}
          className="w-full"
        />
      </LabeledField>
      {draft.transport === 'local' ? (
        <>
          <McpInputField
            id={IDS.command}
            kind="command"
            labelText={label('settings.mcp.create.command')}
            value={draft.command}
            error={errors.command}
            onChange={(command) => edit({ command })}
            onBlur={() => blur('command')}
          />
          <McpEnvironmentField
            value={draft.environment}
            error={errors.environment}
            onChange={(environment) => edit({ environment })}
            onBlur={() => blur('environment')}
          />
        </>
      ) : (
        <McpInputField
          id={IDS.url}
          kind="url"
          labelText={label('settings.mcp.create.url')}
          value={draft.url}
          error={errors.url}
          onChange={(url) => edit({ url })}
          onBlur={() => blur('url')}
        />
      )}
    </Stack>
  )
}

/**
 * Name one MCP server, pick its transport, and give it the command or URL it
 * needs. The caller owns the write, so this dialog only keeps its draft.
 * @surface mcp.create - Add an MCP server.
 * @chrome form - Add a local or remote MCP server.
 */
export function McpCreateDialog({
  open,
  onOpenChange,
  existingNames,
  busy,
  onAdd,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Names already configured, for the inline duplicate check. */
  existingNames: string[]
  /** Another MCP write is in flight; the draft is kept but nothing can act. */
  busy: boolean
  /** Adds the server; the caller sets its own busy gate around this call. */
  onAdd: (input: AddMcpServerInput) => Promise<void>
  /** Called after a server is added, so the caller can reset its own view. */
  onCreated: () => void
}): React.JSX.Element {
  const form = useMcpServerForm({ existingNames, busy, onAdd, onOpenChange, onCreated })

  return (
    <CreateDialog
      open={open}
      onOpenChange={form.close}
      title={label('settings.mcp.create.title')}
      description={label('settings.mcp.create.description')}
      submitDisabled={form.locked || form.draft.name.trim() === ''}
      submitLabel={label('settings.mcp.create.submit')}
      submitFormNoValidate
      dismissDisabled={form.locked}
      onSubmit={form.submit}
      contentClassName="sm:max-w-md"
    >
      <Stack gap={3}>
        {form.saveError ? (
          <div role="alert">
            <HintText tone="danger" className="p-0">
              {label('settings.mcp.create.error')}
            </HintText>
          </div>
        ) : null}
        <McpFields form={form} />
      </Stack>
    </CreateDialog>
  )
}
