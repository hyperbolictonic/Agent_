# MCP token broker

Status: planned. Replaces OpenCode's sign-in for servers that need a static
client, starting with Google Workspace. Extends
`docs/ideas/google-workspace-mcp.md`.

Principle: Agent_ runs the OAuth and holds the tokens. OpenCode keeps reading the
config, the tools and the transcripts; it stops owning the sign-in.

## Why

Measured on 2026-12-09, in this order, each blocking the previous one:

1. `{env:...}` is not interpolated inside an `oauth` block, so a config that
   referenced the client never gave OpenCode a client at all.
2. With a literal `client_id`, `opencode mcp auth` builds a correct Google
   authorize URL — and then fails to bind the callback port.
3. The OpenCode service binds the configured `redirect_uri` port itself, seconds
   after startup. Its **own** `integration.oauth.connect` then fails against that
   listener with "port in use".
4. Restarting clears the listener and the service re-binds the same port, so the
   only attempts that ever succeeded were ones that raced the service. Version
   skew is not the cause: the bundled 2.3.0 CLI fails exactly like the 2.0.32 one.

A static redirect URI is mandatory for Google, and no dynamic registration
exists, so this is not a configuration mistake that a different port or client
type fixes. Owning the flow is the way out.

## Shape

Three parts, and the third is what keeps secrets off disk.

**1. Authorize.** A loopback listener on a port the service never names (see
below), a PKCE verifier, and the Google consent page for one server. The
response carries `code`; the exchange uses `client_id` plus the verifier, because
a Desktop-app client is public and has no secret.

**2. Hold.** The **refresh token** goes to the OS keychain through the existing
`CredentialStore`. The **access token** lives in memory only, with its expiry.
Refresh happens ahead of expiry, so a tool call never waits on it.

**3. Serve.** A loopback MCP proxy, one route per server:

```
http://127.0.0.1:<proxy>/google/gmail  ->  https://gmailmcp.googleapis.com/mcp/v1
```

The proxy injects `Authorization: Bearer <access token>` on the way out and
passes everything else through unchanged. The workspace config then holds:

```json
{ "type": "remote", "url": "http://127.0.0.1:<proxy>/google/gmail", "oauth": false }
```

No token is written anywhere, and rotating a token is invisible to OpenCode.

### Why a proxy and not a header in the config

The alternative is `oauth: false` with `headers: { Authorization: "Bearer …" }`.
It is less code, but the access token would then sit in a config file on disk and
would have to be rewritten every hour, with a refresh only working if the service
reloads the config each time. The proxy keeps the only durable secret in the
keychain and removes the config from the refresh path entirely.

It also makes org mode possible later: the same broker can hold one token per
user and the proxy can become a fleet gateway without changing any config the
workspace already has.

## Costs, stated plainly

- **The app must be running.** Tools reach Google through it. That is acceptable
  because the app already has a background mode: `keepRunningInTray` hides the
  window on close and keeps the main process, the scheduler and therefore the
  proxy alive, with a tray menu to reopen or quit. It is **opt-in and off by
  default**, so enabling the first brokered server must turn it on (or refuse and
  say why) — otherwise closing the window silently kills every brokered tool.
- **Streaming must survive the hop.** MCP over streamable HTTP uses SSE and
  session headers, so the proxy has to stream rather than buffer.
- **One more component to keep correct.** A proxy in front of every tool call has
  to be boring: no rewriting, no retries, no cleverness.

## Personal and corporate

Two token sources, one seam.

**Personal (this doc).** The app is the broker: loopback authorize, keychain
refresh token, in-memory access token, local proxy. Nothing leaves the machine.

**Corporate.** A server of ours handles auth, as it must: an org wants its own
client, its own audit trail and an admin-visible record of who authorised what.
The app then does not run the authorize flow at all — it asks that service for an
access token and the proxy injects what it receives.

The proxy is what makes the two the same build. The workspace config points at
`http://127.0.0.1:<proxy>/<provider>/<server>` in both cases; only the token
source behind the route changes, local keychain or remote service. Org mode
therefore adds an authentication path, not a second architecture.

## Security rules

- Bind `127.0.0.1` only, never `0.0.0.0`.
- Routes are an allowlist built from configured servers, not a generic forwarder.
- The proxy refuses a request whose route is not configured, and never logs a
  header value.
- Refresh tokens are keychain-only; a machine without a keychain keeps them in
  memory for the session and says so, rather than writing plaintext.
- Signing out deletes the refresh token and stops injecting.

## Slices

1. **Authorize + hold** — PKCE loopback on a free port, code exchange, refresh
   token to the keychain, access token cached with expiry, one `broker:authorize`
   call per server. No proxy yet; verifiable by printing the token's scope and
   expiry for one server.
2. **Proxy** — per-server route, header injection, transparent streaming, 401
   surfaced as a re-auth need. Verified against gmail with a `tools/list` and one
   `tools/call`.
3. **Wiring** — the Google preset materializes proxy URLs with `oauth: false`;
   the row's Sign in calls the broker; the CLI path is retired for Google; the
   first brokered server turns on `keepRunningInTray` so closing the window does
   not quietly disable it.
4. **Rotation** — refresh ahead of expiry, sign-out, and a status that reports
   "authorised until …" instead of the ambiguous `connected`.
5. **Org mode** — per-user tokens; the proxy is the seam the earlier org plan
   already anticipated.

## Port choice

The proxy and the OAuth listener must both avoid the port the service names. The
proxy takes a port chosen once at startup and persisted with settings; the OAuth
listener binds an ephemeral port per authorize, which is what makes it immune to
the collision that started this.

## Tests

- PKCE: verifier/challenge pair, state round-trip, code exchange payload shape.
- Token cache: refresh before expiry, no refresh inside the skew, refresh failure
  surfaces rather than serving a stale token.
- Proxy: route allowlist, header injected and not leaked, streaming passthrough,
  401 mapped to needs-auth.
- Config: a brokered server materializes with `oauth: false` and the proxy URL,
  and never with a token.

## Open questions

1. One proxy port per app, or one per workspace? A single port with per-server
   routes is simpler; it does mean the app's MCP traffic is one process.
2. Should the proxy also serve servers that already work through OpenCode's own
   OAuth, or only static-client ones? Only static-client ones is less risk.
3. Multi-account: one Google account per install is assumed; a second account per
   server is a later question.
