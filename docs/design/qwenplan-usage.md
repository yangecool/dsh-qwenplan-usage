# dsh-qwenplan-usage — Design

English (current) | [中文](qwenplan-usage.zh-CN.md)

> Status: design review (no implementation yet). Audience: author + one reviewer.
> Premise: **no `qianwen` CLI install and no external dependency** — port the relevant official CLI source into the plugin.
> Port baseline: `QianWen-AI/qianwen-cli` tag **v1.12.0** (Apache-2.0).

## 1. Background

[`dsh-qwen-plan-usage`](https://github.com/jasocheung/dsh-qwen-plan-usage) proved the sidebar-quota widget, but its authentication assumes **DSH and the browser live on the same machine**: the host runs `scripts/extract-cookie.mjs`, copies the local Edge/Chrome profile, and decrypts the `qianwenai.com` httpOnly cookie through a headless browser.

That assumption breaks when a mini PC hosts DSH and the user works from a browser elsewhere:

| Symptom | Cause |
|---|---|
| Automatic cookie capture always fails | The mini PC has no logged-in browser profile |
| Only manual paste is left | No other entry point |
| Every new device/browser starts over | Cookies are browser- and session-scoped |
| The cookie is a long-lived credential | A leak equals a leaked console session |

Quota data does live behind the console session, but the console is not the only door. The official CLI uses **device-code authorization → a derived CLI access token → the cs-data gateway**, never touching a browser and never moving a credential between machines.

## 2. Goals and non-goals

**Goals**

- **G1** A sidebar panel entry plus a dedicated usage page (the same shape as the Grok usage entry): plan name, remaining days, usage bar (percent + remaining/total), reset countdown, and booster list.
- **G2** One-click authorization when signed out; the widget shows the authorization link, and after the user approves on **any device** (phone or another PC) the widget becomes live.
- **G3** Zero external dependencies: no CLI install, no cookie files, no browser; the only npm dependency is `@deepseek-ai/schemastery` (Config).
- **G4** Consistent across devices: credential, state, and cache live on the host.
- **G5** Security: the account token stays in the DSH credential store and never reaches the browser; logs and responses are redacted; every route passes the connection access fence.

**Non-goals**

- **N1** No model routing or web search (that is `dsh-plugin-qwenai-cloud-cn`).
- **N2** No billing, orders, breakdowns, or call logs.
- **N3** Do not vendor the whole CLI package or its build chain: port only the protocol logic we need, with attribution.
- **N4** No cookie mode. The old plugin stays as-is; the two do not coexist.
- **N5** No team-edition-specific UI in this iteration, though the data model and rendering tolerate `seatTiers` (see §12).

## 3. Choice: port the protocol, do not install the CLI

| Path | Approach | Verdict |
|---|---|---|
| A. Adapter over the official CLI | Host runs `spawn("qianwen", …)` and parses JSON | **No**: requires an npm global package on the mini PC, adds a process and PATH surface; the user explicitly does not want it |
| **B. Embed the protocol** (chosen) | Port v1.12.0's device flow, derived token, and cs-data gateway calls | No dependency, no process, no browser; the cost is an undocumented protocol that must be pinned by code and tests |
| C. Keep cookies | Status quo | No: see §1; cannot solve remote deployment |

**Risks of B and mitigations**

| Risk | Mitigation |
|---|---|
| The protocol is ported and may change | Pin the contract in this document and in tests; fail with explicit `UPSTREAM_*` codes, never silently |
| The upstream may restrict UA or client_id | Send the official UA `qianwen-cli/<version>` (aligned with the port baseline) instead of an invented client identity |
| The authorization endpoint may rate-limit | The server-provided `interval` is authoritative; back off +5 s on `slow_down` |
| Legal / compliance | The logic is derived from Apache-2.0 source: ship a `NOTICE`, credit the source in the README; the plugin itself stays MIT |

## 4. Architecture

```
remote browser (192.168.88.89:3080)
└─ sidebar.panellist icon + main page (client.js)
   ├─ GET  /qwenplan-usage/status
   ├─ POST /qwenplan-usage/connect
   ├─ POST /qwenplan-usage/cancel
   └─ POST /qwenplan-usage/sign-out
            │ same-origin fetch + connection fence
host plugin (lib/index.js)
   ├─ auth      device flow + derived token (§5)
   ├─ usage     three zelda calls + BSS credit packs (§6)
   ├─ cache     60 s + single-flight
   └─ credentials  ← the DSH credential store (the access token's only home)
            │
   https://t.qianwenai.com       /cli/device/*
   https://cli.qianwenai.com     /data/v2/api.json   (derived token / BSS)
   https://cs-data.qianwenai.com /cli/api.json       (quota)
```

- Host `inject`: `["webServer", "connection", "commands", "credentials"]`. No `settings`, `systemPrompt`, or `subprocess`.
- Client `inject`: `["slots", "locale"]`; three contributions: the `sidebar.panellist` icon (id `qwenplan-usage`, order 30, beside the Grok entry), the keyed `main` usage page, and a composer ring in `conversation.input.right` (order 30, after the Grok ring; its arc is the remaining credit, and clicking it opens the page through `ctx.layout.selectPanel`).
- No custom settings card: every option is an optional `Config`, rendered by the generic plugin surface.
- No model guidance: `guidance.js` and the `systemPrompt` injection are gone.

## 5. Authentication: device flow + derived token

### 5.1 Protocol (aligned with v1.12.0 source)

```
1. client_id = UUID v4 (the official CLI keeps it in ~/.qianwen/device; we keep it in the DSH store)
2. POST {authUrl}/cli/device/code?client_id={id}
   → { Success:true, Data:{ Token, VerificationUrl, ExpiresIn, Interval } }
   The official CLI uses PKCE only on an interactive TTY; headless runs do not, and neither do we
3. Poll POST {authUrl}/cli/device/token?client_id={id}&token={Token}
   → { Data:{ Status, Credentials?:{ AccessToken, RefreshToken?, ExpireTime, User } } }
   Status ∈ complete | authorization_pending | slow_down | access_denied | expired_token
   Note: the RefreshToken field exists, but the CLI has no refresh flow; expiry means re-authorization
4. Exchange a derived token (flat route):
   POST {apiUrl}/data/v2/api.json
   Authorization: Bearer {AccessToken}
   { product:"ModelStudioRegional", action:"GenerateCLIAccessToken",
     version:"2026-02-10", region:"cn-beijing", params:{} }
   → { code:"200", data:{ cliAccessToken:"…" } }
5. Query quota (cs-data gateway, Bearer derived token):
   POST {csDataUrl}/cli/api.json?action=BroadScopeAspnGateway&product=sfm_bailian&api={Api}
   Authorization: Bearer {cliAccessToken}
   Content-Type: application/x-www-form-urlencoded
   params = JSON.stringify({
     Api, V:"1.0",
     Data:{ …business params, cornerstoneParam:{ protocol:"V2", console:"ONE_CONSOLE",
            productCode:"p_efm", switchUserType:3, consoleSite:"QIANWENAI" } }
   })
   region = cn-beijing
   → { code:"200", successResponse:true,
       data:{ success:true, errorCode:"",
              DataV2:{ ret:["SUCCESS::…"],
                      data:{ code:"SUCCESS", success:true, data:{…} } } } }
6. Credit packs (flat route, Bearer access token is enough):
   { product:"BssOpenApi", action:"QueryAvailableInstances", region:"cn-beijing", params:{…} }
   → { code:"200", data:{ Success, Code,
         Data:{ InstanceList:[{ InitCapacityBaseValue, CurrCapacityBaseValue,
                                EndTime, CommodityName… }] } } }
   Filtering matches the official CLI (decided at implementation time from the returned fields);
   a failure here only hides credit packs
```

Two shapes mean the same thing, both mapping to `unauthorized`: an outer `code !== "200"`, or `data.success === false && data.errorCode === "BailianGateway.Login.NotLogined"`. A derived token that expires (401) is re-issued **once** before failing.

Every request carries the **official UA** `user-agent: qianwen-cli/<version>` (default `qianwen-cli/1.12.0`, overridable through Config). The protocol and its source are the official client's, so the UA keeps the same identity and avoids UA/client-fingerprint gating or filtering upstream; this is an explicit project decision, see §12.

**Differences from the old plugin**: cookie + `sec_token` become Bearer (after the derived-token exchange); the cs-data path moves from `/data/api.json` to `/cli/api.json`; `cornerstoneParam` now lives inside `params.Data` and gains `switchUserType`. The response envelope (`DataV2.data.data`) is unchanged, so the old `unwrapZelda` / `assembleUsage` can move over as-is.

### 5.2 State machine

```
unknown ──probe(credential store)──┬─ no record / expired ────→ unauthorized
                                   └─ token ──GET usage───────┬ ok → ready
                                                              └ 401/NotLogined → unauthorized
                                                                     ▲
connect ──device/code──→ authorizing ──complete──→ ready ────────────┘
              │                │
              │                ├─ access_denied / expired_token / cancel → unauthorized
              │                └─ network / 5xx ───────────────────────────→ error
              └─ a flow is pending → reuse the same VerificationUrl (no re-init)
```

Rules:

1. **One flow at a time**: `connect` is idempotent and returns the current `{verificationUrl, expiresAt}`.
2. Polling runs in host memory (a `setTimeout` chain); it holds no process and blocks no request; `cancel` or expiry stops it.
3. `slow_down` → next interval +5 s; `authorization_pending` → keep going; anything else → stop with the matching state.
4. On success: write the credential, drop the usage cache, fetch once immediately.
5. There is no refresh token: an expired token means re-authorization. The widget shows "Re-authorize", one click.
6. The derived token (`cliAccessToken`) lives in memory only; a 401 discards and re-issues it; it is never persisted.
7. DSH restart: the in-memory flow is lost → probe again; an unfinished authorization needs one more click (acceptable).

### 5.3 Credential record

One record, `qwenplan-usage/session`:

```
kind: "grant"
payload: {
  clientId,                    // UUID v4, generated once, kept across sign-out
  accessToken?,                // present = authorized
  expireAt?,                   // from ExpireTime (ISO string or epoch; accept both)
  user?: { aliyunId?, email? } // only to label "connected as …"
}
```

`sign-out` clears the token fields but keeps `clientId`. `probe` trusts a record with an `accessToken` whose `expireAt` is missing or in the future, then demotes to `unauthorized` on the first 401 / `Login.NotLogined` — local clock skew never decides by itself.

## 6. Data retrieval and view model

One refresh = three zelda calls in parallel plus BSS credit packs:

| Api | Purpose |
|---|---|
| `zeldaHttp.apikeyMgr./tokenplan/personal/api/v2/usage` | monthly (or weekly/5 h) percentage and reset time |
| `…/subscription` (`data:{commodityCode}`) | plan name, `specCode`, `remainingDays`, `endTime` |
| `…/quota-config` | totals per `specCode`: `{monthly, weekly, five_hour}` |
| BSS `QueryAvailableInstances` | credit packs (`Data.InstanceList` fields `InitCapacityBaseValue` / `CurrCapacityBaseValue` / `EndTime`) |

Normalization carries over from the old plugin: `quota.monthly × (1 − per1MonthPercentage)` for the remainder, and `assembleUsage` produces:

```
plan, remainingDays, specCode
month|week|fiveHour: { percent, used, total, remaining, resetAt }
addons: [{ name, remaining, total, expireAt }]
fetchedAt
```

- 20 s timeout; cache `cacheMs` (default 60 000); concurrent refreshes share one in-flight Promise.
- `?refresh=1` bypasses the cache.
- If a sub-call fails but the primary measure is available, return "partial data" rather than an error.

**Rendering**

- Sidebar icon: a hexagon with a Q; the brand color marks the active panel.
- Page: header (account, refresh, sign out) + plan card + usage card (percent / remaining / total / reset) + booster list.
- When `autoRenew === false`, label `endTime` as an **expiry**, not a reset.
- Team edition: when `seatTiers` is non-empty, append a seat list to the expanded panel; with no subscription today, personal accounts see no team UI at all.

## 7. Endpoints and configuration

| Method | Path | Notes |
|---|---|---|
| GET | `/qwenplan-usage/status` | `{auth:{state,user?,expireAt?}, usage?, error?}` |
| POST | `/qwenplan-usage/connect` | `{state:"authorizing", verificationUrl, expiresIn}` / `{state:"already_connected"}` |
| POST | `/qwenplan-usage/cancel` | Stops a pending authorization, back to `unauthorized` |
| POST | `/qwenplan-usage/sign-out` | Clears the token (keeps `clientId`) |
| — | `/qwenplan-usage` command | Text summary; includes the authorization link when signed out |

Every route: same-origin check (`origin.host === host`), `ctx.connection.requestRejection` fence, `cache-control: no-store`.

Client behavior:

- The icon and the page share one poller: a module-level store subscribes to `/status` every `pollMs` (15 s), or 2 s while `authorizing`.
- It fetches immediately on first mount, and the page switches from "waiting for approval" to the quota view by itself — that is what makes "visible within 5 s" true.
- The page offers refresh, re-authorize (connect), sign out, and a copy button for the authorization link.

`Config` (all optional, all defaulted):

| Key | Default | Meaning |
|---|---|---|
| `authUrl` | `https://t.qianwenai.com` | device-flow base |
| `apiUrl` | `https://cli.qianwenai.com` | derived token / BSS base |
| `csDataUrl` | `https://cs-data.qianwenai.com` | quota gateway base |
| `region` | `cn-beijing` | |
| `commodityCode` | `sfm_tokenplansolo_public_cn` | personal plan |
| `cacheMs` | `60000` | usage cache lifetime |
| `pollMs` | `15000` | ready poll interval (authorizing is fixed at 2 s) |
| `timeoutMs` | `20000` | per-upstream-request timeout |
| `userAgent` | `qianwen-cli/1.12.0` | aligned with the port baseline; override if upstream changes |

The configurable bases double as the test seam: unit tests point all three URLs at a local `node:http` fake and never touch the network.

## 8. Security

- The plugin persists only the `accessToken` (DSH credential store); the derived token stays in memory and is dropped on a 401.
- Every CLI output and error passes `safeMessage()` before logging or responding (`sk-*`, `access_token`, `cliAccessToken`, `Bearer …`, device `Token`).
- `verificationUrl` appears only in the local HTTP response and the UI, never in logs.
- The access fence carries over: unauthenticated remote connections get 401, cross-site requests 403.
- Under plain HTTP the token never crosses the network (authorization and exchanges stay host ↔ QianWen); `/qwenplan-usage/*` should still sit behind HTTPS or a tunnel.
- `X-Forwarded-Host` is not trusted; when a reverse proxy rewrites Host, document the correct forwarding headers rather than loosening the check.

## 9. Failure modes

| Case | Symptom | Handling |
|---|---|---|
| Never authorized | `unauthorized` | "Connect" |
| `device/code` 5xx | `error` with a redacted message | Retry |
| User denies / times out | `unauthorized` | Retry |
| Network drop | `error` | Retry, nothing cached |
| Token expired / `Login.NotLogined` | `unauthorized` | "Re-authorize" |
| Derived token 401 | Re-issue once | Still failing → `unauthorized` |
| Gateway `success:false` | `UPSTREAM_<errorCode>` | Human-readable text + log |
| BSS credit packs fail | Hide credit packs | Everything else works |
| Concurrent `connect` | Same link returned | No duplicate init |
| DSH restart | `unknown` → probe | No user action |
| Team fields missing | Personal view | No error |

## 10. Test plan

**Unit** (`node --test`)

- Parsers: `device/code`, every `device/token` `Status`, the flat envelope (`{code:"200",data:{cliAccessToken}}`), the three-layer cs-data envelope (success / `success:false` / non-SUCCESS `ret` / non-JSON).
- State machine: injected fake `fetch`; probe, connect, `slow_down` backoff, expiry, cancel, concurrent connect, derived-token 401 re-issue.
- Requests: assertions on `user-agent`, `authorization`, `content-type`, and the body shape (checked on the fake-upstream side).
- Redaction: tokens must not survive on their way to a response or a log line.
- View: snapshot of the migrated `assembleUsage` against real samples.

**Integration**: a local `node:http` fake upstream (`/cli/device/{code,token}`, `/data/v2/api.json`, `/cli/api.json` for the three zelda APIs and BSS); point all three bases at it and drive the full HTTP flow plus credential-store reads and writes.

**Manual E2E**: mini PC + phone — authorize once from scratch, confirm the widget fills in automatically; restart DSH and confirm it stays `ready`; delete the token to simulate expiry and confirm "Re-authorize".

## 11. Acceptance criteria

1. On a headless mini PC, going from nothing to visible quota takes: press "Connect" → open the link on a phone → approve.
2. No external CLI is installed; no cookie file is created or read; no browser is launched.
3. After approval the widget switches to quota state within 5 s, without a page refresh.
4. While signed out, `/qwenplan-usage` returns a clickable authorization link.
5. A remote browser works; requests outside the fence get 401/403.
6. No log, HTTP response, or error message contains a token.
7. DSH restarts, mid-authorization cancels, and double clicks all land in a defined state.
8. Personal-edition numbers match the console (percentage, totals, reset time, boosters).

## 12. Open questions

1. The real shape of team `seatTiers` / `specType` — no team subscription yet; add UI when there is one.
2. The actual `access_token` lifetime, which drives how often "Re-authorize" appears.
3. The derived `cliAccessToken` lifetime and whether it can be re-issued freely (currently: memory cache + re-issue on 401).
4. UA tracking: whether the `userAgent` default follows official CLI releases (pinned at `1.12.0`, overridable through Config); and what to do if upstream starts validating non-official sources (e.g. request signing).
5. The exact `NOTICE` text and the README's Source/License section, which must also disclose the decision to send the official `qianwen-cli/<version>` UA and why.

## 13. Rejected alternatives

- **Adapter over the official CLI**: the user explicitly does not want the dependency, and it adds an npm global package plus PATH surface on the mini PC.
- **Fetching the console API from the browser page**: cross-origin + CORS + SameSite + httpOnly — unreadable.
- **Bookmarklet/userscript**: httpOnly cookies are invisible to script.
- **Browser extension**: works, but per-device installation, ongoing maintenance, and it still ships a long-lived console session.
- **Reverse-proxying the console through DSH to capture cookies**: fragile under an SPA with SSO and CSP, and it is a MITM.
- **Headless Chromium QR login on the host**: +300 MB and brittle selectors.
- **A `ctx.authorization` flow**: its methods are not `@Remote`-exposed, so the widget cannot call `begin()`.

## 14. Deliverables and milestones

Repository layout (a new repo, independent of the old plugin):

```
dsh-qwenplan-usage/
  package.json            # dsh.bundle.patch + dsh.client + dsh.catalog
  cordis.patch.yml
  lib/index.js            # host
  lib/auth.js             # device flow + derived token (§5)
  lib/api.js              # cs-data / flat calls (§6)
  lib/parse.js            # migrated from the old plugin
  src/client/index.js     # client source
  lib/client.js           # esbuild artifact (committed; profiles load it directly)
  scripts/build-client.mjs
  locale/{zh,en}.json
  test/*.test.mjs
  NOTICE                  # credits protocol logic from @qianwenai/qianwen-cli v1.12.0 (Apache-2.0)
  docs/design/…
```

- **M1** Design review (this document).
- **M2** Protocol layer: `lib/auth.js` + `lib/api.js` + fake-upstream tests (code → token → derived token → usage first).
- **M3** Host: credential read/write, state machine, `/status` `/connect` `/cancel` `/sign-out`.
- **M4** Client: the widget's three states (signed out / authorizing / quota), command, locale.
- **M5** Real-device E2E (mini PC + phone), bilingual README, NOTICE, npm release.