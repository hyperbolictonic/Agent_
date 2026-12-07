# MCP OAuth + Google Workspace preset

Status: planned, not started. Extends the MCP tab (`docs/ideas/mcp-presets.md`).
Principle: use OpenCode's mechanisms wherever they fit; the app stores only the
one value OpenCode cannot own. Last updated: 2026-12-07.

## Goal

Ship Google Workspace's MCP servers as a ready-made group, with a reusable
OAuth config model, and store no secret in plaintext.

## What Google provides

Nine GA remote servers (Streamable HTTP): `gmail`, `drive`, `docs`, `sheets`,
`slides`, `calendar`, `chat`, `tasks`, `people` (`…mcp.googleapis.com/mcp/v1`;
People is `people.googleapis.com/mcp/v1`). Classroom and Universal Search are
Developer Preview.

Auth is OAuth 2.0 with a **static** Google Cloud client (Client ID + Secret,
"Use this client for an AI-powered agent", a redirect URI matching the MCP
client, per-product scopes). Google has no Dynamic Client Registration; one
client is shared by all nine servers.

## What OpenCode owns (use it)

- Remote MCP config accepts `oauth: { client_id, client_secret, scope,
  callback_port, redirect_uri, auth_server_metadata_url }` or `oauth: false`
  with `headers`.
- Config values interpolate env: `"{env:VAR}"`.
- OAuth **tokens** are OpenCode's: it runs PKCE, refreshes, and stores them
  outside project configuration. The app neither stores nor sees them.
- The callback defaults to `127.0.0.1:19876/mcp/oauth/callback`.
- The service inherits the app process environment, so `{env:}` resolves from
  whatever env the service was started with.

## Design

### 1. Secret precedence: env → keychain → memory

The only value the app might store is the **static OAuth client secret**. It
resolves in this order:

1. **Env var set** (`process.env[clientIdEnv]/[clientSecretEnv]`) → use it; the
   app stores nothing. OpenCode inherits it.
2. **Else keychain** (`safeStorage`: macOS Keychain, Windows DPAPI, Linux
   Secret Service) → store encrypted, decrypt at service start, inject into the
   service env under the same names.
3. **Else memory** → hold for the app run only; never write plaintext.

`EnvRequirement` reports per static server whether the credential is set and
from which source (`env` / `stored` / `missing`), so the UI can say "ready" or
"set this variable".

Environment is the escape hatch on Linux and for users who prefer it; the
keychain fixes the macOS case where a Finder-launched app does not inherit
shell env.

### 2. OAuth model

```ts
interface McpOAuthConfig {
  mode: 'static' | 'dynamic' | 'none'
  clientIdEnv?: string      // explicit names win
  clientSecretEnv?: string
  credentialID?: string     // stored credential used when env is absent
  scope?: string[]
  callbackPort?: number
  redirectUri?: string
  authServerMetadataUrl?: string
}
```

- `static` — env or stored client ID/secret.
- `dynamic` — omit `oauth`; OpenCode discovers/registers.
- `none` — `oauth: false` plus `headers` (API-key servers, env-referenced).

Env names default to the explicit fields, else the credential id, else
`AGENT_MCP_<SERVER>_CLIENT_ID/_CLIENT_SECRET`.

### 3. Sign-in

OpenCode owns the flow; the app only starts it and reports the outcome. A
`needs_auth` server carries an `integrationID`, and the client exposes
`integration.oauth.connect` → `{ attemptID, url, mode: 'auto' | 'code', paste?,
expires }`, plus `status`, `complete(code)` and `cancel`. The app opens the URL
in the default browser, polls `status` until it completes, fails or expires, and
refreshes the live badges. `mode: 'code'` (or `paste`) opens a small dialog for
the pasted authorization code.

Because OAuth is per server, Google's nine servers need up to nine attempts. The
tab offers **Sign in** per row and **Sign in all** on the preset, which walks the
unauthenticated members one at a time with progress and stops on failure or
cancel. One attempt runs at a time; the app never stores or displays tokens.

### 4. Google Workspace presets (personal in v1)

- **GA** — the nine servers, shared client credential, OpenCode redirect URI,
  Google's documented scopes. Products toggleable; scopes toggleable in an
  advanced view. Applying adds them to the global list.
- **Preview** — Classroom and Universal Search, separate, off by default.
- **Organisational** deferred with the companion server.

### 5. Materialization

The writer emits `oauth` (env references, scopes, redirect) and `headers`; it
never needs a decrypted secret. The merge/override logic is unchanged.

## Deferred: organisational and the companion server

The companion server does not exist yet. The seam is the credential contract: a
managed source later supplies `source: 'managed'` credentials (or sets the same
env vars), and the resolver treats both identically. No schema change is needed
for v1's personal setup to be extended.

## Slices

1. **OAuth model + hybrid credentials + env status** — `McpOAuthConfig`,
   `CredentialStore` (keychain/memory), env precedence, `mcp:envStatus`,
   materialization of `oauth`/`headers`, service env + restart.
2. **Google Workspace GA preset + setup UI** — nine servers, credential form
   with env/keychain guidance, product and scope toggles.
3. **Sign-in surface** — `needs_auth` → OpenCode auth → status refresh.
4. **Preview preset** — Classroom, Universal Search.

## Resolved decisions

- **Secrets**: env → keychain → memory; never plaintext.
- **Tokens**: OpenCode's store and refresh; the app never sees them.
- **Scopes**: Google's full documented set, with product and scope toggles.
- **Sign-in**: OpenCode's flow, surfaced by the app.
- **Organisational**: deferred until the companion server exists.

## Open questions

1. Scope toggles: product-level only or per-scope (some tools need a group).
2. When env is set *and* a stored credential exists, env silently wins; the UI
   should make that visible rather than surprise the user.
3. Sign-in across nine servers is nine browser round-trips; if Google
   consolidates consent this may feel repetitive, so a later slice could cache a
   "just signed in" window or batch differently.

## Resolved

- **Sign-in surface**: per-row `Sign in` plus `Sign in all` on the preset, using
  OpenCode's integration OAuth attempt API (no `/mcps` or CLI fallback needed).
