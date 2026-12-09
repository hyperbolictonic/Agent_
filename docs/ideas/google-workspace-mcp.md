# MCP OAuth + Google Workspace preset

Status: slices 1-2 shipped; slice 3 built but wrong for Google and being
replaced. Extends the MCP tab (`docs/ideas/mcp-presets.md`). Principle: use
OpenCode's mechanisms wherever they fit; the app stores only the one value
OpenCode cannot own. Last updated: 2026-12-09.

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

### 1. Secret precedence: env → keychain → memory (retired)

> Retired 2026-12-09: there is no secret to resolve. OpenCode does not
> interpolate `{env:}` in an `oauth` block, so the env/keychain route never
> delivered a credential; a Desktop-app client needs none. The record stays
> below because it explains why the first two slices were built the way they
> were.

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

OpenCode owns the flow; the app only starts it and reports the outcome.

**The env-reference premise was wrong (measured 2026-12-09).** OpenCode does
**not** interpolate `{env:...}` inside an `oauth` block. A config carrying
`client_id: "{env:GOOGLE_WORKSPACE_MCP_CLIENT_ID}"` gives OpenCode no client at
all, so every path falls back to dynamic client registration and fails with
"Incompatible auth server: does not support dynamic client registration":

- the service connects (`tools/list` is answered unauthenticated by design) and
  every real call is 401/403, which is the false `connected` badge;
- `integration.oauth.connect` fails with the same error;
- `opencode mcp auth <server>` fails with the same error.

With a literal `client_id` the CLI produces a correct Google authorization URL
(PKCE, redirect, scope, resource). With the literal ID and **no
`client_secret`** it still does, and proceeds to bind the callback port. So a
Google **Desktop app** client — public, PKCE, no secret — is the only shape that
needs nothing secret on disk.

Consequences for the design:

- the client ID is materialized as a **literal** value, because the service and
  the CLI both read config, not the app's env;
- a client ID is not a secret, so it may live in the config and in settings;
- the keychain secret, `{env:}` references and the service restart to apply them
  are retired for Google. That whole slice was built on the wrong premise.
- a **Web application** client cannot be used: it has a secret, it would have to
  be written in plaintext, and PKCE alone is rejected by Google for that type.

The correct door for sign-in is `opencode mcp auth <server>`, run in the session
directory. It holds the process while the user consents, prints the
authorization URL and opens the browser, so the app needs a cancellable run and
then a status refresh. Tokens still land in OpenCode's store; the app never sees
them.

`connected` proves the handshake only, so the tab's badges cannot be read as
"authenticated"; the first `tools/call` is the real test.

Because OAuth is per server, Google's nine servers need up to nine attempts. The
tab offers **Sign in** per row and **Sign in all** on the preset, which walks the
unauthenticated members one at a time with progress and stops on failure or
cancel. One attempt runs at a time; the app never stores or displays tokens.

### 4. Google Workspace presets

- **GA** — the nine servers, shared client credential, OpenCode redirect URI,
  Google's documented scopes. Products toggleable; scopes toggleable in an
  advanced view. Applying adds them to the global list.
- **Preview** — Classroom and Universal Search, separate, off by default.
- **Organisational** is org mode, below: same servers and preset, a different
  credential provenance and admin checklist. Personal mode ships first.

### 5. Materialization

The writer emits `oauth` (env references, scopes, redirect) and `headers`; it
never needs a decrypted secret. The merge/override logic is unchanged.

## Org mode (multi-user)

Google's guide splits setup three ways: personal mode, user-delegated
multi-user, and a service account with domain-wide delegation. A personal-mode
client "works only for your Google Account", so an org cannot share one.

**What org mode is, on Google's side.** The org owns the Cloud project: enable
the nine MCP services and eight product APIs, configure a consent screen with
audience **Internal** (so Google never verifies the app), paste the documented
scope list into Data Access, and create a **Web** client with "Use this client
for an AI-powered agent".

**What it is, on our side.** One client ID/secret, N users, N tokens. Every user
still signs in with three-legged OAuth, and each token acts as that user. This is
exactly the model already shipped: one stored client credential plus OpenCode's
per-user token store. Org mode changes where those two values come from and what
the UI tells an admin; it changes no schema.

**What stays admin-owned and invisible to us:** consent-screen audience, API
enablement, scope grants, OAuth app access control (the allow-list), user review
policy for external agents, agent attribution, DLP and audit logging. A user's
approval never overrides an admin block, so "it works for me" proves nothing
about the next user.

### Needed before org mode

Two of these are single-user bugs worth fixing regardless:

- **`offline_access`.** Web clients default to online access, so without
  `access_type=offline` or the `offline_access` scope a user is re-prompted
  roughly hourly. Our config currently requests neither.
- **Endpoint choice.** `/mcp/v1` relies on MCP form elicitation for sensitive
  actions; hosts without it must use `/mcp/v1self`, which exposes only tools that
  work without approval. People has no `v1self` endpoint. Whether OpenCode
  elicits decides which endpoint an org may use, and whether write tools exist at
  all.

Then, for org mode itself:

- **Mode on the setup dialog** — `personal` or `org`, stored on the credential.
  Org copy names the redirect URI to register in the org's project and the exact
  scope list; personal copy points at Personal mode onboarding. Same fields.
- **Per-server test call** — one harmless read. Every admin misconfiguration
  (API not enabled, wrong audience, missing scope, client not allow-listed) is
  invisible until `tools/call`, because `tools/list` answers 200 unauthenticated.
- **Provenance stays a seam** — an org-supplied client is still `local`; only a
  future companion server supplies `managed`. No schema change.

### Unattended is a different problem

A service account with domain-wide delegation is the only no-per-user-consent
path, and it is admin-granted rather than user-driven. Even then, sensitive calls
return form elicitation, so scheduled runs can only perform non-interactive
actions. Org mode does not make unattended operation possible; it makes several
people able to sign in without an org-wide shared token.

### Product constraint

Never ship our own client secret. "Use this client for an AI-powered agent" ties
requests to an approved project, so each org brings its own client and we supply
the flow, the redirect URI and the scope list.

### Where the client credential lives (deferred, but seamed)

The shipping shape is **one install per user**: tokens are therefore per install
and per user, and the only thing that could be shared is the client credential
itself.

A constraint measured in this work decides how it can be shared. The service env
is frozen at spawn, and a shared service must not be restarted
(`80b51b8`), so `{env:}` references resolve once per service process. Anything
short-lived that a server issues — a one-hour Google access token — cannot be
delivered that way. Token vending therefore implies a proxy in front of the MCP
endpoints, not a header reference.

| | Secret location | Fits today's config | Cost |
|---|---|---|---|
| **A** Ship our own secret | in the build | yes | Extractable; we become the OAuth app for every customer; rotation needs a release |
| **B** Per-install provisioning | fetched once, keychain or memory | yes, plus a fetch | Our server distributes the customer's secret |
| **C** Server-side client and MCP proxy | never on the client | no | We hold tokens and proxy Workspace traffic: DLP, DPA, audit, latency |
| **D** Public client, no secret | nowhere | needs a small change | None, if Google accepts it |

**D is the first thing to test.** Google's personal-mode onboarding offers a
**Desktop app** client for "MCP client uses a desktop or mobile OAuth flow
instead of a web redirect URI", which describes this app exactly: a desktop host
on a loopback redirect. A Desktop client is public, uses PKCE, and has no secret,
so the whole custody problem disappears and a client ID is the only thing to
distribute. The blocker is local: `oauthBlock` always emits
`client_secret: {env:…}`, so omitting it is a code change, and whether these
endpoints accept a public client is untested.

**C is the strategic shape** — one confidential client, refresh centrally, admin
policy and audit in one place, and the only viable route to unattended runs,
because a proxy is the only way per-user one-hour tokens reach OpenCode. It also
puts customer mail and files through us, which is a trust decision rather than a
technical one.

One consequence holds in every option: **if the client is ours (A, C), Google
sees one app used by every customer.** Gmail and Drive are restricted scopes, so
that means OAuth verification plus a security assessment. If the client is the
org's (B, D), each org uses an Internal audience in its own project and Google
reviews nothing. That is the reason to keep "each org brings its own client" even
under a proxy.

None of this is needed for v1. The `source: local | managed` seam already carries
it: a distributed or proxied credential arrives as `managed`, and the resolver
treats it as it treats env today.


## Deferred: the companion server

The companion server does not exist yet. The seam is the credential contract: a
managed source later supplies `source: 'managed'` credentials (or sets the same
env vars), and the resolver treats both identically. No schema change is needed
for v1's personal setup to be extended.

## Slices

1. **OAuth model + hybrid credentials + env status** — shipped (`ffc7d75`).
   Its `{env:}` premise is retired: OpenCode does not interpolate env references
   in an `oauth` block, so the credential never reached it.
2. **Google Workspace GA preset + setup UI** — shipped (`3a7672e`), and needs a
   client-ID-only setup form now that the secret is gone.
3. **Sign-in** — built on the integration attempt API (`b4336cb`), then on
   `opencode mcp auth` (`f97ce02`). Both blocked by the service holding the
   callback port; superseded by the token broker
   (`docs/ideas/mcp-token-broker.md`).
4. **Public client** — materialize the literal client ID, drop the secret and the
   env/keychain path for Google, and rework the setup form to one field.
5. **Credential durability** — `offline_access` and the `/mcp/v1` vs
   `/mcp/v1self` endpoint choice.
6. **Preview preset** — Classroom, Universal Search.
7. **Org mode** — personal/org mode on the setup dialog, per-server test call,
   admin-facing checklist.
8. **Companion server** — managed credentials, unattended runs.

## Resolved decisions

- **Sign-in mechanism**: Agent_ owns it, through a token broker with a loopback
  authorize and a local MCP proxy (`docs/ideas/mcp-token-broker.md`). OpenCode's
  own flow cannot complete: the service binds the configured callback port and
  its own OAuth endpoint then fails against that listener.
- **Secrets**: none are needed. Google's Desktop-app client is public, so only a
  client ID is stored, and it is not sensitive. `{env:}` references are retired
  because OpenCode does not resolve them inside an `oauth` block.
- **Tokens**: owned by the broker. The refresh token is keychain-only and the
  access token stays in memory, which is why the proxy exists rather than a
  header in the workspace config.
- **Scopes**: Google's full documented set, with product and scope toggles.
  Verified 2026-12-09 to match the guide's list exactly, including Docs, Sheets
  and Slides carrying `drive.readonly` + `drive.file` alongside their product
  scopes.
- **Sign-in**: OpenCode's own OAuth, started from the app — but through
  `opencode mcp auth`, not the integration attempt API, which cannot work against
  an authorization server without dynamic client registration.
- **Organisational**: planned as org mode (slice 6), which is a credential
  provenance and guidance variant. It is not the companion server, which stays
  deferred.

## Open questions

1. Scope toggles: product-level only or per-scope (some tools need a group).
2. When env is set *and* a stored credential exists, env silently wins; the UI
   should make that visible rather than surprise the user.
3. Sign-in across nine servers is nine browser round-trips; if Google
   consolidates consent this may feel repetitive, so a later slice could cache a
   "just signed in" window or batch differently.
4. **Credential reach for org mode**: the client credential is app-wide today. An
   org with several teams may want one client per team or project, which means a
   scope on the credential rather than a singleton.

## Answered 2026-12-09

- **Where OpenCode keeps MCP OAuth tokens** (was open question 4). They are rows
  in the `credential` table of the machine-wide `opencode.db`, keyed by
  `integration_id` (`mcp_<hash>`) with `id, integration_id, label, value,
  connector_id, method_id, active, time_*` and **no directory or project
  column**. So the store is machine-wide by construction, which is what org mode
  needs: one sign-in per server, not per bot workspace. Still to confirm
  empirically — the hash could fold in the directory — by signing in once and
  checking a second workspace reports authenticated. Cheap to do during the
  sign-in slice.
- **MCP form elicitation** (was open question 6). The generated client has no
  elicitation surface at all: no `elicit` occurrence in `@opencode/client`'s
  types or chunks. Elicitation could still be answered inside the service
  without an API surface, so this is evidence rather than proof. The consequence
  matters: if OpenCode cannot answer an approval request, `/mcp/v1` write calls
  that need one will not proceed and `/mcp/v1self` becomes the correct endpoint,
  which exposes only tools that work without approval. Confirm by attempting one
  write tool (a draft email is enough) before choosing the endpoint for org mode.


## Resolved

- **Sign-in surface**: per-row `Sign in` plus `Sign in all` on the preset. The
  attempt-API mechanism chosen on 2026-12-07 was wrong for Google and is being
  replaced by `opencode mcp auth` (measured 2026-12-09).
