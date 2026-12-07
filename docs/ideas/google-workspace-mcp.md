# Reusable MCP OAuth + Google Workspace preset

Status: planned, not started. Extends the MCP tab (`docs/ideas/mcp-presets.md`)
with a generic OAuth credential system and a shipped Google Workspace preset
family. Last updated: 2026-12-07.

## Goal

Ship Google Workspace's MCP servers as a ready-made group, and build the OAuth
and credential plumbing once so any authenticated remote server can use it.
Support both **personal** (one Google account) and **organisational** (admin
managed) setups.

## What Google provides

Nine GA remote servers (Streamable HTTP), one per product, each with its own
endpoint: `gmail`, `drive`, `docs`, `sheets`, `slides`, `calendar`, `chat`,
`tasks`, and `people` (`…mcp.googleapis.com/mcp/v1`; People is
`people.googleapis.com/mcp/v1`). Classroom and Universal Search exist but are
Developer Preview.

Auth is OAuth 2.0 with a **static** Google Cloud client (Client ID + Secret,
"Use this client for an AI-powered agent", a redirect URI matching the MCP
client, per-product scopes). Google has no Dynamic Client Registration.

- **Personal**: quick-setup client for one account; no app verification.
- **Organisational**: Internal/External consent screen, admin scopes and
  OAuth-app access controls; usually a shared client.

Same servers and config shape in both; the difference is the client and scopes.

## What OpenCode already gives us

- Remote MCP config accepts
  `oauth: { client_id, client_secret, scope, callback_port, redirect_uri, auth_server_metadata_url }`
  or `oauth: false` + `headers` for API-key servers.
- Config values interpolate env: `"{env:MCP_CLIENT_SECRET}"`.
- The OAuth callback defaults to `127.0.0.1:19876/mcp/oauth/callback`
  (port/path configurable) — this is the redirect URI to register in Google.
- `Service.ensure({ env })` adds variables to the OpenCode service process.
- `credential.*` and `integration.oauth.*` exist for OpenCode-managed
  credentials and OAuth attempts.

That means: **do not write secrets into workspace configs.** Write `{env:}`
references and pass the values to the service process.

## Design

### 1. Generic OAuth model (not Google-specific)

```ts
type OAuthMode = 'static' | 'dynamic' | 'none'

interface McpOAuthConfig {
  mode: OAuthMode
  credentialID?: string      // static: points at a stored credential
  scope?: string[]
  callbackPort?: number
  redirectUri?: string
  authServerMetadataUrl?: string
}
```

- `static` — a stored client ID/secret (Google, Slack, …).
- `dynamic` — let OpenCode discover and register (omit the credential).
- `none` — `oauth: false` plus `headers` for API-key servers.

A server carries `oauth?: McpOAuthConfig`; the resolver turns it into the
OpenCode `oauth` block with env references for static secrets.

### 2. Credential store (OS keychain)

`CredentialStore` in main, backed by Electron `safeStorage` (async API:
`isAsyncEncryptionAvailable`, `encryptStringAsync`, `decryptStringAsync`).
Encrypted blobs live in `userData/credentials.json` (base64); metadata
(`id`, provider, label, mode, **source**) in settings.

```ts
interface CredentialProfile {
  id: string
  provider: 'google'          // extend as providers are added
  label: string
  /** local: entered by the user and stored here. managed: supplied by the
   *  companion server later, read-only and not persisted locally. */
  source: 'local' | 'managed'
  clientId: string            // non-secret
  hasSecret: boolean          // the secret itself stays in safeStorage
}
```

`source: 'managed'` is reserved now and treated exactly like a local profile by
the resolver; the only difference is that the UI cannot edit it and a future
sync owns its lifetime. This is the same seam the role/policy work uses.

- macOS → Keychain, Windows → DPAPI, Linux → Secret Service.
- If encryption is unavailable, refuse to save and tell the user; never fall
  back to plaintext silently.
- Secrets never enter `anti-slop`/presets/committed files, and never the
  renderer beyond a write-only "set credential" call.

### 3. Secret injection

1. Materializer writes `oauth.client_id: "{env:AGENT_MCP_<id>_CLIENT_ID}"`
   and `client_secret: "{env:AGENT_MCP_<id>_CLIENT_SECRET}"`.
2. Before the service starts, the app decrypts the credential and calls
   `Service.ensure({ env: { … } })`.
3. Changing a credential stops and re-ensures the service (with a clear
   "restarting OpenCode" status), because env is fixed at spawn.

### 4. Google Workspace presets

- **Google Workspace (GA)** — the nine servers, each `remote` with its URL and
  default scopes, `oauth.mode: 'static'`, `redirectUri` defaulting to the
  OpenCode callback.
- **Google Workspace (Preview)** — Classroom and Universal Search, off by
  default.
- **v1 is personal only.** One client, per-product scopes, redirect
  `http://127.0.0.1:19876/mcp/oauth/callback`. Organisational setup needs the
  companion server, so it is deferred (see below), but the credential model
  reserves the seam now.
- Applying the preset opens a small form: choose personal/organisational, enter
  Client ID + Secret (write-only), pick which products to enable. The servers
  land in the global list and can be toggled individually.

### 5. Sign-in and status

Google's `tools/list` works unauthenticated, so a server can read "connected"
before sign-in and fail on the first `tools/call` with 401/403. The tab should
treat `needs_auth` as the signal and offer **Sign in**, which runs OpenCode's
OAuth flow (`opencode mcp auth <name>` or the client API) and refreshes status.

## Slices

1. **OAuth model + credential store + env injection** — types, `safeStorage`
   store, resolver, `Service.ensure({env})`, restart on change. One
   authenticated test server (no Google preset yet).
2. **Google Workspace GA preset** — nine servers, personal/org credential
   form, default scopes, materialization.
3. **Sign-in surface** — `needs_auth` → Sign in → status refresh.
4. **Preview preset** — Classroom, Universal Search.

## Deferred: organisational setup and the companion server

Organisational Google Workspace needs a server that does not exist yet, so v1
does not build it. When it lands, it is expected to provide:

- a managed OAuth client (or a way to register one) and the org's scope set;
- per-user consent state and policy outcomes;
- credentials delivered as `source: 'managed'` profiles, read-only in the app.

The app-side seam is already reserved: `CredentialProfile.source`, and an OAuth
resolver that treats `managed` identically to `local`. Nothing in slices 1–4
needs to change to add it later.

## Decisions

1. **Sign-in** — in-app through OpenCode's OAuth API, with `/mcps` as the
   fallback if that API is unavailable.
2. **Scopes** — ship Google's full documented per-product scope set. Each
   product is toggleable (Gmail on, Chat off), and individual scopes can be
   turned off in an advanced view; a tool that needs a disabled scope reports
   it rather than failing silently.
3. **Keychain unavailable** — in-memory fallback. If `safeStorage` cannot
   encrypt, the client secret lives in main-process memory until the app quits
   and is never written to disk; the user re-enters it after a restart. This
   applies only where no OS keychain exists (some Linux setups). It is not per
   chat and not tied to token expiry: OpenCode refreshes tokens itself, and a
   failed refresh surfaces as `needs_auth`.
4. **Security note.** Google warns about indirect prompt injection through
   Workspace data; the preset should state that the agent can act on email and
   files, and point at the permission model.
