# Changelog

All notable changes to this plugin are documented here. Version numbers follow
[SemVer](https://semver.org/).

## [0.4.3] - 2026-12-28

### Fixed

- Restore the Qwen Plan model selector capsule on DSH 0.4. When space is
  tight, the selector uses a compact Q icon and keeps the quota and model
  buttons as separate touch targets.
- Restore the low-credit warning color and remove repeated words from
  quota reset and expiry times.

## [0.4.2] - 2026-12-28

- Support DSH 0.4.0-rc.1 while preserving the DSH 0.3.0 compatibility range.

## [0.4.1] - 2026-12-23

### Fixed

- The estimate card stays visible when quota resets and subscription dates
  differ. Monthly, weekly and five-hour quotas can use the reset time to
  determine the current period. Details identify inferred periods and gaps.
- Percentage-only readings can estimate remaining tokens. Five-hour quotas
  use their own Credit limit when available.

## [0.4.0] - 2026-12-20

### Added

- Estimate details show the projected cycle total and explain how the
  remaining token estimate is calculated.
- Optional local calibration uses recent spending and usage patterns.
  It defaults to off. Turning it off or signing out clears the samples.

### Changed

- The plan overview groups Credits and tokens separately and replaces
  the daily allowance with an estimate of remaining tokens.

### Fixed

- Partial billing periods use account-specific Credit limits and
  fractional spending when the account reports them.

## [0.3.0] - 2026-12-19

### Added

- The plan overview pairs remaining Credits with current-period token usage
  and compares credit usage with elapsed time.
- Personal Token Plan charts use QianWen CLI 1.15.0 telemetry. Select a
  metric, explore daily, hourly or minute totals, and expand exact counts.
- The model editor supports per-model context windows and maximum output
  tokens. Clear a field to restore its default.

### Changed

- Authorization, quota and usage history now default to the CLI User-Agent
  `qianwen-cli/1.15.0`. Existing configuration overrides still apply.

### Fixed

- The first history request after a hot reload shares the quota lookup so
  the current plan period is available immediately.
- Settings keeps the model filters and actions in place during loading and
  requests the list once after the endpoint settings arrive.
- The composer ring retains the last reading for the same account during
  temporary quota failures. Its popover follows the active theme.

## [0.2.1] - 2026-12-18

### Added

- **Model naming and discovery**: per-model display name/version overrides
  keyed by raw id with id-based recommendations, editable in a naming dialog
  with a live chat-bubble preview; local brand rules with a filter menu and
  add/edit/remove dialog; newly discovered model ids marked and filterable;
  read-only saved-selector preview.
- `providers.<route>.modelNames` and `providers.<route>.brandRules` provider
  settings, shared by the host adapter (chat selector) and the client UI.

### Fixed

- Saving provider settings (`visibleModels`, `modelNames`, `brandRules`, or
  the endpoint) re-registers the adapter so the chat model selector updates
  without restarting DSH.
- The composer capsule uses DSH's modality-aware focus ring instead of a
  custom outline, removing the stray black/purple ring after model selection.

## [0.2.0] - 2026-12-18

### Added

- **Unified plugin**: the Qwen AI Cloud (China) Token Plan provider merged into
  this bundle. The `qwenai-cloud-cn` LLM route keeps its id, per-family
  reasoning shapes, live model discovery, Auto review-safe answer shape, and
  subscription web search.
- **Sidebar settings**: endpoint radio rows (`official` / `bailian-cn` with
  latency tests), chat-visible model selection with search and a selected-only
  filter, per-model and batch Auto review checks, and forced model-list
  refresh.
- **Display metadata**: localized plugin title/description and icon.
- **DSH 0.3.0 RC** support (`>=0.3.0-rc.1 <0.3.1-0`).

### Changed

- All host modules live under `lib/host/`, client sources under `src/client/`
  (`index.js` loader entry, `usage.js`, `provider.js`), and tests under
  `tests/`.
- Provider routes moved under `/qwenplan-usage/provider/*`; usage routes stay
  under `/qwenplan-usage/*`.
- Config is shared by both halves under the `qwenplan-usage` loader entry;
  the provider profile keeps the `qwenai-cloud-cn` route id.
- Removed the `/qwenplan-usage` chat command from the 0.1.x line.

### Fixed

- The Qwen composer capsule no longer shows DSH's compact Models glyph; it
  keeps the model name visible instead.
- Restyled the usage and settings pages to the Qwen Plan visual language:
  brand top bar with theme-aware palette, plan card, stadium usage gauge drawn
  from the raw ratio, endpoint radio rows, and a searchable model grid with
  selected-first ordering after save. The stale page stylesheet is replaced on
  client reload.
- Model rows now show the model id and snapshot tag, so multiple dated
  DeepSeek snapshots are distinguishable in the settings card.
- The endpoint panel is shared with DSH Settings → Models provider card and
  refreshes on settings updates.

### Endpoints

- Built-in endpoint choices now cover the official domain and Beijing; both use
  `QWENCLOUD_TOKEN_PLAN_API_KEY`. Automatic cross-host credential adoption is
  removed.
- Each endpoint row has a latency test with failure feedback. The
  custom-endpoint add/remove UI is temporarily removed; `customEndpoints`
  remains supported through configuration.

### Migrating from `dsh-plugin-qwenai-cloud-cn`

- Disable the old standalone provider first to avoid duplicate provider routes
  or page styles.
- Move any custom `providers` / `webSearch` settings into the `qwenplan-usage`
  entry; keep secrets in DSH's credential store.
- The existing usage authorization (`qwenplan-usage/session`) and the
  `qwenai-cloud-cn` provider route id are preserved.

## [0.1.0] - 2026-12-01

First release: Qwen Token Plan quota in the sidebar and beside the composer,
authorized through the official CLI device-code flow with no cookie, browser,
or CLI install on the host.
