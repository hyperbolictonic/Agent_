import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { MCP_PRESETS } from '../../../../shared/mcp-presets'
import { useAppStore } from '@/stores/app-store'
import { messageOf } from './mcp-sign-in'

/** The preset this flow sets up. */
const PRESET_ID = 'google-workspace'

/** Ids the dialog's fields, hints and messages point at. */
export const GOOGLE_IDS = {
  clientId: 'google-client-id',
  secret: 'google-client-secret'
}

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

/** The server names the app runs OAuth for itself, so its broker signs them in. */
const BROKER_NAMES = new Set(GOOGLE_PRODUCTS.map((product) => product.name))

/** When to use: check whether a server row signs in through the app's broker. */
export function usesMcpBroker(name: string): boolean {
  return BROKER_NAMES.has(name)
}

/** What the stored servers say about the Google client right now. */
export type Access =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; clientId: string | null }

/** How the credentials section presents itself. */
export type Mode = 'loading' | 'error' | 'stored' | 'form'

/**
 * When to use: name why the last apply stopped — the step that failed so retry
 * can keep the applied servers, or the credential write's own sentence.
 */
export type Failure = { kind: 'save' } | { kind: 'apply' } | { kind: 'credential'; message: string }

/** One product's choice: whether it is on, and which of its scopes are chosen. */
export interface ProductChoice {
  name: string
  selected: boolean
  /** Selected scope URIs; the product's full list always renders. */
  scopes: string[]
}

type CredentialErrors = { clientId?: string }

type CredentialField = keyof CredentialErrors

/** The client ID and secret fields, their messages, and the blur rule. */
export interface CredentialDraft {
  clientId: string
  /** Optional; empty means the client has no secret to store. */
  secret: string
  errors: CredentialErrors
  setClientId: (value: string) => void
  setSecret: (value: string) => void
  blur: (field: CredentialField) => void
  validate: () => CredentialErrors
  reset: () => void
}

/** How one gated commit ended. */
export type CommitStep = { kind: 'ok' } | Failure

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

/** When to use: decide whether the dialog shows a stored client or the form. */
export function accessMode(access: Access, replacing: boolean): Mode {
  if (access.kind !== 'ready') return access.kind
  if (replacing) return 'form'
  return access.clientId ? 'stored' : 'form'
}

/**
 * Read the client ID already stored on the preset's servers. A secret, when the
 * provider asked for one, lives in the keychain and is never read back, so the
 * ID is what says this client is set up.
 */
function useGoogleAccess(open: boolean): Access {
  const servers = useAppStore((state) => state.mcpServers)
  const [opened, setOpened] = useState(false)

  // Latch the first open during render rather than in an effect. React allows a
  // state adjustment while rendering for exactly this: remembering a prop, with
  // no extra render pass. Below, the store read means nothing before that open.
  if (open && !opened) setOpened(true)

  if (!opened) return { kind: 'loading' }
  const match = servers.find((server) => BROKER_NAMES.has(server.name) && server.oauth?.clientId)
  return { kind: 'ready', clientId: match?.oauth?.clientId ?? null }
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

/** The client ID and secret fields, their messages, and the blur rule. */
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
    required && clientId.trim() === '' ? { clientId: label('settings.mcp.google.required') } : {}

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
    // The secret has no message of its own: empty is a valid answer.
    setSecret,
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
}): string | null {
  if (args.access.kind === 'loading') return label('settings.mcp.google.loading')
  if (args.access.kind === 'error') return null
  if (!args.choices.some((choice) => choice.selected)) {
    return label('settings.mcp.google.noProducts')
  }
  if (args.choices.some((choice) => choice.selected && choice.scopes.length === 0)) {
    return label('settings.mcp.google.noScopes')
  }
  if (args.mode === 'form' && args.clientId.trim() === '') {
    return label('settings.mcp.google.required')
  }
  return null
}

/** The credential write this flow needs; main owns the keychain, not us. */
type SaveCredential = (credential: {
  id: string
  provider: 'google'
  label: string
  clientId: string
  secret: string
}) => Promise<unknown>

/**
 * Store the client secret when there is one, apply the selection, then store the
 * client ID on the servers it added. The ID is written last because it patches
 * members that must already exist; a secret that will not store stops the rest.
 */
async function commitSetup(input: {
  runWrite: (action: () => Promise<unknown>) => Promise<void>
  mode: Mode
  clientId: string
  secret: string
  selected: ProductChoice[]
  applyPreset: (id: string, selection: { name: string; scope?: string[] }[]) => Promise<void>
  storeClientId: (id: string, clientId: string) => Promise<void>
  saveCredential: SaveCredential
}): Promise<CommitStep> {
  let step: CommitStep = { kind: 'ok' }
  const form = input.mode === 'form'
  await input.runWrite(async () => {
    if (form && input.secret.trim() !== '') {
      try {
        await input.saveCredential({
          id: PRESET_ID,
          provider: 'google',
          label: label('settings.mcp.preset.google.name'),
          clientId: input.clientId.trim(),
          secret: input.secret.trim()
        })
      } catch (cause) {
        // Main's own sentence is the only useful one here, so it is kept.
        step = { kind: 'credential', message: messageOf(cause) }
        return
      }
    }
    try {
      await input.applyPreset(
        PRESET_ID,
        input.selected.map((choice) => ({ name: choice.name, scope: choice.scopes }))
      )
    } catch {
      step = { kind: 'apply' }
      return
    }
    if (!form) return
    try {
      await input.storeClientId(PRESET_ID, input.clientId.trim())
    } catch {
      step = { kind: 'save' }
    }
  })
  return step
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

/** A draft whose edits retire a previous failure, so retry starts clean. */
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

/** The credentials, the apply path, and the failure state for one opening. */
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
}): Pick<GoogleSetup, 'draft' | 'saving' | 'failure' | 'reason'> & {
  close: (open: boolean) => void
  submit: () => Promise<void>
} {
  const applyPreset = useAppStore((state) => state.applyMcpPreset)
  const storeClientId = useAppStore((state) => state.setMcpClientId)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const base = useCredentialDraft(mode === 'form')
  const draft = useEditedDraft(base, () => setFailure(null))
  const reason = blockedReason({
    access,
    mode,
    choices: products.choices,
    clientId: draft.clientId
  })
  const close = useDraftLifecycle(draft, saving, onOpenChange)

  const submit = async (): Promise<void> => {
    if (saving || access.kind !== 'ready' || reason !== null) return
    if (draft.validate().clientId) {
      document.getElementById(GOOGLE_IDS.clientId)?.focus()
      return
    }
    setSaving(true)
    setFailure(null)
    const step = await commitSetup({
      runWrite,
      mode,
      clientId: draft.clientId,
      secret: draft.secret,
      selected: products.selected,
      applyPreset,
      storeClientId,
      saveCredential: (credential) => window.api.saveCredential(credential)
    })
    setSaving(false)
    if (step.kind !== 'ok') {
      setFailure(step)
      return
    }
    draft.reset()
    onOpenChange(false)
    onApplied()
  }

  return { draft, saving, failure, reason, close, submit }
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
    failure: commit.failure,
    reason: commit.reason,
    draft: commit.draft,
    blocked: commit.saving || access.kind !== 'ready' || commit.reason !== null,
    close: commit.close,
    submit: commit.submit,
    replace: () => setReplacing(true)
  }
}
