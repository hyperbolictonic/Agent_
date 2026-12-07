import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import { MCP_PRESETS } from '../../../../shared/mcp-presets'
import type { CredentialProfile, EnvRequirement } from '../../../../shared/oauth'
import { useAppStore } from '@/stores/app-store'

/** The preset and credential this flow sets up. */
const PRESET_ID = 'google-workspace'
const CREDENTIAL_ID = 'google-workspace'
const LABEL = 'Google Workspace'

/** Ids the dialog's fields, hints and messages point at. */
export const GOOGLE_IDS = { clientId: 'google-client-id', secret: 'google-client-secret' }

/** One Workspace product: its server name and the scopes the preset gives it. */
export interface GoogleProduct {
  name: string
  scopes: string[]
}

/** When to use: list the Workspace products the preset ships, in preset order. */
export const GOOGLE_PRODUCTS: GoogleProduct[] =
  MCP_PRESETS.find((preset) => preset.id === PRESET_ID)?.servers.map((server) => ({
    name: server.name,
    scopes: server.oauth?.scope ?? []
  })) ?? []

/** When to use: read every permission a product ships, selected or not. */
export function productScopes(name: string): string[] {
  return GOOGLE_PRODUCTS.find((product) => product.name === name)?.scopes ?? []
}

/** What the environment and the credential store say right now. */
export type Access =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; reqs: EnvRequirement[]; stored: CredentialProfile | null }

/** How the credentials section presents itself. */
export type Mode = 'loading' | 'error' | 'env' | 'stored' | 'form'

/** When to use: name which step failed, so retry can keep a saved credential. */
export type Failure = 'save' | 'apply' | 'applyAfterSave'

/** One product's choice: whether it is on, and which of its scopes are chosen. */
export interface ProductChoice {
  name: string
  selected: boolean
  /** Selected scope URIs; the product's full list always renders. */
  scopes: string[]
}

type CredentialErrors = { clientId?: string; secret?: string }

type CredentialField = keyof CredentialErrors

/** The two credential fields, their messages, and the blur rule. */
export interface CredentialDraft {
  clientId: string
  secret: string
  errors: CredentialErrors
  setClientId: (value: string) => void
  setSecret: (value: string) => void
  blur: (field: CredentialField) => void
  validate: () => CredentialErrors
  reset: () => void
}

/** How one gated commit ended. */
export type CommitStep = 'ok' | 'memory' | 'save' | 'apply' | 'applyAfterSave'

/** Everything the dialog shell needs from one opening of the form. */
export interface GoogleSetup {
  access: Access
  mode: Mode
  draft: CredentialDraft
  products: {
    choices: ProductChoice[]
    selected: ProductChoice[]
    toggleProduct: (name: string) => void
    toggleScope: (name: string, scope: string) => void
  }
  saving: boolean
  persisted: boolean | null
  /** A save landed in memory only; the next submit applies without saving again. */
  memoryPending: boolean
  failure: Failure | null
  reason: string | null
  blocked: boolean
  close: (open: boolean) => void
  submit: () => Promise<void>
  replace: () => void
}

function defaultChoices(): ProductChoice[] {
  return GOOGLE_PRODUCTS.map((product) => ({
    name: product.name,
    selected: true,
    scopes: [...product.scopes]
  }))
}

function envComplete(reqs: EnvRequirement[]): boolean {
  return reqs.length > 0 && reqs.every((req) => req.source === 'env')
}

/** When to use: decide whether the dialog shows env, stored, or empty credentials. */
export function accessMode(access: Access, replacing: boolean): Mode {
  if (access.kind !== 'ready') return access.kind
  if (envComplete(access.reqs)) return 'env'
  if (replacing) return 'form'
  return access.stored ? 'stored' : 'form'
}

/** Read the env status and saved credentials when the dialog opens. */
function useGoogleAccess(open: boolean): Access {
  const [access, setAccess] = useState<Access>({ kind: 'loading' })

  useEffect(() => {
    if (!open) return
    let active = true
    void Promise.all([
      window.api.mcpEnvStatus({ presetID: PRESET_ID }),
      window.api.listCredentials()
    ])
      .then(([reqs, profiles]) => {
        if (!active) return
        const stored = profiles.find((profile) => profile.id === CREDENTIAL_ID && profile.hasSecret)
        setAccess({ kind: 'ready', reqs, stored: stored ?? null })
      })
      .catch(() => {
        if (active) setAccess({ kind: 'error' })
      })
    return () => {
      active = false
    }
  }, [open])

  return access
}

/** The product and scope choices, kept when a product is unchecked. */
function useGoogleProducts(): GoogleSetup['products'] {
  const [choices, setChoices] = useState<ProductChoice[]>(defaultChoices)
  const toggleProduct = (name: string): void =>
    setChoices((current) =>
      current.map((choice) =>
        choice.name === name ? { ...choice, selected: !choice.selected } : choice
      )
    )
  const toggleScope = (name: string, scope: string): void =>
    setChoices((current) =>
      current.map((choice) => {
        if (choice.name !== name) return choice
        const scopes = choice.scopes.includes(scope)
          ? choice.scopes.filter((item) => item !== scope)
          : [...choice.scopes, scope]
        return { ...choice, scopes }
      })
    )
  return {
    choices,
    selected: choices.filter((choice) => choice.selected),
    toggleProduct,
    toggleScope
  }
}

/** The two credential fields, their messages, and the blur rule. */
function useCredentialDraft(required: boolean): CredentialDraft {
  const [clientId, setClientId] = useState('')
  const [secret, setSecret] = useState('')
  const [errors, setErrors] = useState<CredentialErrors>({})

  const clear = (field: CredentialField): void =>
    setErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })

  const validate = (): CredentialErrors =>
    required
      ? {
          clientId: clientId.trim() === '' ? label('settings.mcp.google.required') : undefined,
          secret: secret === '' ? label('settings.mcp.google.required') : undefined
        }
      : {}

  const blur = (field: CredentialField): void => {
    const found = validate()[field]
    clear(field)
    if (found) setErrors((current) => ({ ...current, [field]: found }))
  }

  return {
    clientId,
    secret,
    errors,
    setClientId: (value) => {
      setClientId(value)
      clear('clientId')
    },
    setSecret: (value) => {
      setSecret(value)
      clear('secret')
    },
    blur,
    validate,
    reset: () => {
      setClientId('')
      setSecret('')
      setErrors({})
    }
  }
}

/** The reason Apply stays disabled, or null when it may run. */
function blockedReason(args: {
  access: Access
  mode: Mode
  choices: ProductChoice[]
  clientId: string
  secret: string
}): string | null {
  if (args.access.kind === 'loading') return label('settings.mcp.google.loading')
  if (args.access.kind === 'error') return null
  if (!args.choices.some((choice) => choice.selected)) {
    return label('settings.mcp.google.noProducts')
  }
  if (args.choices.some((choice) => choice.selected && choice.scopes.length === 0)) {
    return label('settings.mcp.google.noScopes')
  }
  if (args.mode === 'form' && (args.clientId.trim() === '' || args.secret === '')) {
    return label('settings.mcp.google.required')
  }
  return null
}

/** Save the typed credential, unless it is already saved in this opening. */
async function saveStep(input: {
  mode: Mode
  clientId: string
  secret: string
  saved: boolean
}): Promise<'skipped' | 'persisted' | 'memory' | 'failed'> {
  if (input.mode !== 'form' || input.saved) return 'skipped'
  try {
    const profile = await window.api.saveCredential({
      id: CREDENTIAL_ID,
      provider: 'google',
      label: LABEL,
      clientId: input.clientId.trim(),
      secret: input.secret
    })
    return profile.persisted ? 'persisted' : 'memory'
  } catch {
    return 'failed'
  }
}

/** Save if needed, then apply the selection, all inside the page's write gate. */
async function commitSetup(input: {
  runWrite: (action: () => Promise<unknown>) => Promise<void>
  mode: Mode
  clientId: string
  secret: string
  saved: boolean
  memoryPending: boolean
  selected: ProductChoice[]
  applyPreset: (id: string, selection: { name: string; scope?: string[] }[]) => Promise<void>
}): Promise<{ step: CommitStep; saved: boolean; persisted?: boolean }> {
  let saved = false
  let persisted: boolean | undefined
  let step: CommitStep = 'ok'
  await input.runWrite(async () => {
    if (!input.memoryPending) {
      const outcome = await saveStep(input)
      if (outcome === 'failed') {
        step = 'save'
        return
      }
      if (outcome === 'memory') {
        saved = true
        persisted = false
        step = 'memory'
        return
      }
      if (outcome === 'persisted') {
        saved = true
        persisted = true
      }
    }
    try {
      await input.applyPreset(
        PRESET_ID,
        input.selected.map((choice) => ({ name: choice.name, scope: choice.scopes }))
      )
    } catch {
      step = saved || input.saved || input.memoryPending ? 'applyAfterSave' : 'apply'
    }
  })
  return { step, saved, persisted }
}

/** Dismissal that refuses to close mid-save and clears the draft on cancel. */
function useDraftLifecycle(
  draft: CredentialDraft,
  saving: boolean,
  onOpenChange: (open: boolean) => void
): (open: boolean) => void {
  return (next: boolean): void => {
    if (!next && saving) return
    if (!next) draft.reset()
    onOpenChange(next)
  }
}

/** When to use: carry the dialog's shared props from the page into the form hooks. */
export interface GoogleSetupProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called after a successful apply, so the page can announce it. */
  onApplied: () => void
  /** The page's one-write gate, shared with every other MCP write. */
  runWrite: (action: () => Promise<unknown>) => Promise<void>
}

/** A draft whose edits retire the saved flag, so retry saves what is shown. */
function useEditedDraft(draft: CredentialDraft, onEdit: () => void): CredentialDraft {
  return {
    ...draft,
    setClientId: (value) => {
      draft.setClientId(value)
      onEdit()
    },
    setSecret: (value) => {
      draft.setSecret(value)
      onEdit()
    }
  }
}

/** The credentials, the apply path, and the memory-only stop for one opening. */
function useSetupCommit({
  access,
  mode,
  products,
  runWrite,
  onOpenChange,
  onApplied
}: {
  access: Access
  mode: Mode
  products: GoogleSetup['products']
  runWrite: GoogleSetupProps['runWrite']
  onOpenChange: (open: boolean) => void
  onApplied: () => void
}): Pick<GoogleSetup, 'draft' | 'saving' | 'persisted' | 'memoryPending' | 'failure' | 'reason'> & {
  close: (open: boolean) => void
  submit: () => Promise<void>
} {
  const applyPreset = useAppStore((state) => state.applyMcpPreset)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [memoryPending, setMemoryPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const base = useCredentialDraft(mode === 'form')
  const draft = useEditedDraft(base, () => {
    setSaved(false)
    setMemoryPending(false)
  })
  const reason = blockedReason({
    access,
    mode,
    choices: products.choices,
    clientId: draft.clientId,
    secret: draft.secret
  })
  const close = useDraftLifecycle(draft, saving, onOpenChange)

  const submit = async (): Promise<void> => {
    if (saving || access.kind !== 'ready' || reason !== null) return
    if (draft.validate().clientId || draft.validate().secret) {
      document.getElementById(GOOGLE_IDS.clientId)?.focus()
      return
    }
    setSaving(true)
    setFailure(null)
    const outcome = await commitSetup({
      runWrite,
      mode,
      clientId: draft.clientId,
      secret: draft.secret,
      saved,
      memoryPending,
      selected: products.selected,
      applyPreset
    })
    setSaving(false)
    if (outcome.saved) {
      setSaved(true)
      setPersisted(outcome.persisted ?? true)
    }
    if (outcome.step === 'memory') {
      setMemoryPending(true)
      return
    }
    if (outcome.step !== 'ok') {
      setFailure(outcome.step)
      return
    }
    setMemoryPending(false)
    draft.reset()
    onOpenChange(false)
    onApplied()
  }

  return { draft, saving, persisted, memoryPending, failure, reason, close, submit }
}

/** When to use: drive one opening of the Google Workspace setup dialog. */
export function useGoogleSetup(props: GoogleSetupProps): GoogleSetup {
  const access = useGoogleAccess(props.open)
  const products = useGoogleProducts()
  const [replacing, setReplacing] = useState(false)
  const mode = accessMode(access, replacing)
  const commit = useSetupCommit({
    access,
    mode,
    products,
    runWrite: props.runWrite,
    onOpenChange: props.onOpenChange,
    onApplied: props.onApplied
  })

  return {
    access,
    mode,
    products,
    saving: commit.saving,
    persisted: commit.persisted,
    memoryPending: commit.memoryPending,
    failure: commit.failure,
    reason: commit.reason,
    draft: commit.draft,
    blocked: commit.saving || access.kind !== 'ready' || commit.reason !== null,
    close: commit.close,
    submit: commit.submit,
    replace: () => setReplacing(true)
  }
}
