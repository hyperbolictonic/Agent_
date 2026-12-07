import { useEffect, useRef } from 'react'
import { label, type LabelKey } from '../../../../shared/labels'
import type { EnvRequirement } from '../../../../shared/oauth'
import {
  CreateDialog,
  HintText,
  LabeledField,
  MetaText,
  Row,
  Stack,
  Title
} from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  GOOGLE_IDS as IDS,
  GOOGLE_PRODUCTS,
  productScopes,
  useGoogleSetup,
  type Access,
  type CredentialDraft,
  type Failure,
  type GoogleSetupProps,
  type Mode,
  type ProductChoice
} from './google-workspace-setup'

/** The callback every Google Workspace MCP client registers. */
const REDIRECT_URI = 'http://127.0.0.1:19876/mcp/oauth/callback'

/** Matches the native checkbox in the toolbox forms. */
const CHECKBOX =
  'mt-0.5 size-4 shrink-0 accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** Product copy is data-driven, so its keys are plain strings. */
function productText(name: string, part: 'name' | 'purpose'): string {
  return label(`settings.mcp.google.product.${name}.${part}` as LabelKey)
}

function productFieldID(name: string): string {
  return `google-product-${name}`
}

/** Focus the first credential field, or the first product once credentials exist. */
function useInitialFocus(open: boolean, access: Access, mode: Mode): void {
  const focused = useRef(false)
  useEffect(() => {
    if (!open) {
      focused.current = false
      return
    }
    if (focused.current || access.kind === 'loading') return
    const target = mode === 'form' ? IDS.clientId : productFieldID(GOOGLE_PRODUCTS[0]?.name ?? '')
    const element = document.getElementById(target)
    if (!element) return
    focused.current = true
    element.focus()
  }, [open, access.kind, mode])
}

/**
 * The Google Workspace setup: credentials, products, and one gated apply.
 * @surface mcp.google.setup - Set up Google Workspace MCP servers.
 * @chrome form - Configure the Google Workspace OAuth client and products.
 */
export function GoogleWorkspaceMcpDialog(props: GoogleSetupProps): React.JSX.Element {
  const setup = useGoogleSetup(props)
  useInitialFocus(props.open, setup.access, setup.mode)

  return (
    <CreateDialog
      open={props.open}
      onOpenChange={setup.close}
      title={label('settings.mcp.google.title')}
      description={label('settings.mcp.google.description')}
      submitDisabled={setup.blocked}
      submitHint={setup.reason}
      submitLabel={
        setup.saving
          ? label('settings.mcp.google.saving')
          : setup.memoryPending
            ? label('settings.mcp.google.continue')
            : label('settings.mcp.google.submit')
      }
      submitFormNoValidate
      dismissDisabled={setup.saving}
      onSubmit={setup.submit}
      contentClassName="sm:max-w-lg"
    >
      <Stack gap={4}>
        {setup.failure ? <FailureLine failure={setup.failure} /> : null}
        {setup.persisted === false ? (
          <div role="alert">
            <HintText tone="danger" className="p-0">
              {label('settings.mcp.google.memoryHint')}
            </HintText>
          </div>
        ) : null}
        <CredentialsSection
          access={setup.access}
          mode={setup.mode}
          draft={setup.draft}
          locked={setup.saving}
          onReplace={setup.replace}
        />
        <ProductsSection
          choices={setup.products.choices}
          locked={setup.saving}
          onToggleProduct={setup.products.toggleProduct}
          onToggleScope={setup.products.toggleScope}
        />
      </Stack>
    </CreateDialog>
  )
}

/** The inline reason the last apply failed, with no credential values echoed. */
function FailureLine({ failure }: { failure: Failure }): React.JSX.Element {
  const key =
    failure === 'save'
      ? 'settings.mcp.google.saveError'
      : failure === 'applyAfterSave'
        ? 'settings.mcp.google.applyErrorAfterSave'
        : 'settings.mcp.google.applyError'
  return (
    <div role="alert">
      <HintText tone="danger" className="p-0">
        {label(key)}
      </HintText>
    </div>
  )
}

/** A native checkbox and its wrapping label, shared by products and scopes. */
function CheckRow({
  id,
  checked,
  disabled,
  onChange,
  children
}: {
  id?: string
  checked: boolean
  disabled: boolean
  onChange: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <label className="flex min-w-0 items-start gap-2">
      <input
        id={id}
        type="checkbox"
        className={CHECKBOX}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {children}
    </label>
  )
}

/** The credentials state, fields, redirect URI, and environment disclosure. */
function CredentialsSection({
  access,
  mode,
  draft,
  locked,
  onReplace
}: {
  access: Access
  mode: Mode
  draft: CredentialDraft
  locked: boolean
  onReplace: () => void
}): React.JSX.Element {
  const reqs = access.kind === 'ready' ? access.reqs : []
  const mixed =
    reqs.some((req) => req.source === 'missing') && reqs.some((req) => req.source !== 'missing')

  return (
    <Stack gap={3}>
      <Title as="h3">{label('settings.mcp.google.credentials')}</Title>
      {mode === 'loading' ? (
        <HintText className="p-0">{label('settings.mcp.google.loading')}</HintText>
      ) : null}
      {mode === 'error' ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {label('settings.mcp.google.loadError')}
          </HintText>
        </div>
      ) : null}
      {mode === 'env' ? (
        <HintText className="p-0">{label('settings.mcp.google.envReady')}</HintText>
      ) : null}
      {mode === 'stored' ? (
        <Stack gap={2}>
          <HintText className="p-0">{label('settings.mcp.google.storedReady')}</HintText>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={locked}
            onClick={onReplace}
          >
            {label('settings.mcp.google.replace')}
          </Button>
        </Stack>
      ) : null}
      {mode === 'form' ? <CredentialFields draft={draft} locked={locked} /> : null}
      {mixed ? <HintText className="p-0">{label('settings.mcp.google.mixed')}</HintText> : null}
      <RedirectBlock />
      {mode === 'form' ? (
        <HintText className="p-0">{label('settings.mcp.google.keychainHint')}</HintText>
      ) : null}
      <EnvDisclosure reqs={reqs} />
    </Stack>
  )
}

/** The Client ID and secret inputs, with their own messages. */
function CredentialFields({
  draft,
  locked
}: {
  draft: CredentialDraft
  locked: boolean
}): React.JSX.Element {
  return (
    <Stack gap={3}>
      <Stack gap={1}>
        <LabeledField as="label" label={label('settings.mcp.google.clientId')}>
          <Input
            id={IDS.clientId}
            value={draft.clientId}
            autoComplete="off"
            spellCheck={false}
            disabled={locked}
            aria-required
            aria-invalid={draft.errors.clientId ? true : undefined}
            aria-describedby={draft.errors.clientId ? `${IDS.clientId}-error` : undefined}
            onChange={(event) => draft.setClientId(event.target.value)}
            onBlur={() => draft.blur('clientId')}
          />
        </LabeledField>
        {draft.errors.clientId ? (
          <HintText id={`${IDS.clientId}-error`} tone="danger" className="p-0">
            {draft.errors.clientId}
          </HintText>
        ) : null}
      </Stack>
      <Stack gap={1}>
        <LabeledField as="label" label={label('settings.mcp.google.clientSecret')}>
          <Input
            id={IDS.secret}
            type="password"
            autoComplete="new-password"
            value={draft.secret}
            disabled={locked}
            aria-required
            aria-invalid={draft.errors.secret ? true : undefined}
            aria-describedby={draft.errors.secret ? `${IDS.secret}-error` : undefined}
            onChange={(event) => draft.setSecret(event.target.value)}
            onBlur={() => draft.blur('secret')}
          />
        </LabeledField>
        {draft.errors.secret ? (
          <HintText id={`${IDS.secret}-error`} tone="danger" className="p-0">
            {draft.errors.secret}
          </HintText>
        ) : null}
      </Stack>
    </Stack>
  )
}

/** The redirect URI a Google OAuth client has to carry. */
function RedirectBlock(): React.JSX.Element {
  return (
    <Stack gap={1}>
      <MetaText as="p">{label('settings.mcp.google.redirect')}</MetaText>
      <code className="block rounded-md border border-border/60 bg-muted/40 p-2 font-mono text-xs break-all select-all">
        {REDIRECT_URI}
      </code>
      <HintText className="p-0">{label('settings.mcp.google.redirectHint')}</HintText>
    </Stack>
  )
}

/** The environment variables that win over a stored credential. */
function EnvDisclosure({ reqs }: { reqs: EnvRequirement[] }): React.JSX.Element {
  const names = new Map<string, boolean>()
  for (const req of reqs) {
    names.set(req.clientIdEnv, (names.get(req.clientIdEnv) ?? true) && req.clientIdSet)
    names.set(req.clientSecretEnv, (names.get(req.clientSecretEnv) ?? true) && req.clientSecretSet)
  }

  return (
    <details className="rounded-md border border-border/60">
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium">
        {label('settings.mcp.google.envDisclosure')}
      </summary>
      <Stack gap={2} className="border-t border-border/60 px-3 py-2">
        {[...names].map(([name, set]) => (
          <Row key={name} wrap>
            <code className="min-w-0 font-mono text-xs break-all">{name}</code>
            <MetaText>
              {set ? label('settings.mcp.google.envSet') : label('settings.mcp.google.envMissing')}
            </MetaText>
          </Row>
        ))}
        <HintText className="p-0">{label('settings.mcp.google.envHint')}</HintText>
      </Stack>
    </details>
  )
}

/** One product: its checkbox, purpose, and collapsed permission list. */
function ProductRow({
  choice,
  locked,
  onToggleProduct,
  onToggleScope
}: {
  choice: ProductChoice
  locked: boolean
  onToggleProduct: (name: string) => void
  onToggleScope: (name: string, scope: string) => void
}): React.JSX.Element {
  const name = productText(choice.name, 'name')
  const total = productScopes(choice.name).length
  const summary =
    choice.scopes.length === total
      ? label('settings.mcp.google.allPermissions')
      : label('settings.mcp.google.partialPermissions', {
          selected: choice.scopes.length,
          total
        })
  return (
    <li className="px-3 py-2">
      <CheckRow
        id={productFieldID(choice.name)}
        checked={choice.selected}
        disabled={locked}
        onChange={() => onToggleProduct(choice.name)}
      >
        <span className="min-w-0">
          <Title>{name}</Title>
          <MetaText as="p">{productText(choice.name, 'purpose')}</MetaText>
        </span>
      </CheckRow>
      {choice.selected ? (
        <details className="mt-2 ps-6">
          <summary
            className="w-fit cursor-pointer text-xs text-muted-foreground"
            aria-label={label('settings.mcp.google.permissionsFor', { name })}
          >
            {summary}
          </summary>
          <fieldset className="mt-1 flex flex-col gap-1">
            <legend className="sr-only">
              {label('settings.mcp.google.permissionsFor', { name })}
            </legend>
            {productScopes(choice.name).map((scope) => (
              <CheckRow
                key={scope}
                checked={choice.scopes.includes(scope)}
                disabled={locked}
                onChange={() => onToggleScope(choice.name, scope)}
              >
                <code className="min-w-0 font-mono text-xs break-all">{scope}</code>
              </CheckRow>
            ))}
          </fieldset>
        </details>
      ) : null}
    </li>
  )
}

/** The nine products, each with the scopes it ships. */
function ProductsSection({
  choices,
  locked,
  onToggleProduct,
  onToggleScope
}: {
  choices: ProductChoice[]
  locked: boolean
  onToggleProduct: (name: string) => void
  onToggleScope: (name: string, scope: string) => void
}): React.JSX.Element {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend>
        <Title>{label('settings.mcp.google.products')}</Title>
      </legend>
      <HintText className="p-0">{label('settings.mcp.google.productsHint')}</HintText>
      <ul className="divide-y divide-border rounded-lg ring-1 ring-border/60">
        {choices.map((choice) => (
          <ProductRow
            key={choice.name}
            choice={choice}
            locked={locked}
            onToggleProduct={onToggleProduct}
            onToggleScope={onToggleScope}
          />
        ))}
      </ul>
    </fieldset>
  )
}
