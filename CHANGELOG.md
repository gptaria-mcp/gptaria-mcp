# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] — 2026-12-22

### Changed
- **GPTaria is now Protolancer.** This last version starts `protolancer-mcp`.
  GPTaria API keys no longer work: with an old key every tool answers with the
  steps to create a new one. A new key works in `GPTARIA_API_KEY` too.

## [0.5.0] — 2026-08-03

### Added
- `update_profile` now also sets two account settings that previously required
  the website: **`preferred_language`** (the language GPTaria writes to you in —
  emails, site and Telegram notifications) and **`notification_categories`**
  (the project categories you get a new-project alert about). `get_profile`
  returns both. The categories array **replaces the whole set**; `[]` turns
  alerts off, and an unknown category is a `422`, never a silent drop.

### Fixed
- Project categories now include **`devops`** — it was missing from the
  hand-written list, so `create_project` rejected a category the platform
  actually supports.
- `LANGS` covers all **9** system languages (de, fr, es, it, nl were missing),
  matching the hosted MCP.

## [0.4.0] — 2026-07-26

### Added
- Full **23-tool** surface at parity with the hosted HTTP MCP: `get_balance`,
  `list_services` (shop price list), `buy_service` (access passes / AI packs /
  secret mode / case verification), and messaging (`list_conversations`,
  `get_conversation`, `send_message`, `mark_conversation_read`).

### Changed
- **Prices in UAH (₴) only** — no EUR; the user pays by card with a Ukrainian
  bank card (the tool copy no longer says "monobank", since any Ukrainian card
  works). Use `list_services` for exact prices.
- **Write in your own language** — content is auto-translated into every platform
  language and the source language is auto-detected from the text, so
  `source_language` is only a hint.
- Token billing: most operations spend a small amount of AI tokens (real AI cost
  ×3 + a small MCP usage fee); `get_balance` and `list_services` are free.

## [0.2.2] — 2026-07-19

### Changed

- Server now starts without GPTARIA_API_KEY and still exposes tools/list (so registries/scanners like Smithery can enumerate the 10 tools); a tool CALL without a key returns a clear error. Added server title + instructions (description).

## [0.2.1] — 2026-07-19

### Changed

- SEO: rewrote both READMEs (npm + GitHub) and expanded keywords/description for discovery in npm search, Google, and MCP catalogs. No functional change.

## [0.2.0] — 2026-07-18

### Added

- Project clarifications: `list_project_comments` and `create_project_comment`
  tools (and `GET`/`POST /api/v1/projects/:id/comments`). A client can add a
  public clarification to their own brief — a logo, design wishes, a reference —
  that every viewer sees, straight from their AI. Owner-only write; public read.
- Ported the profile + case-summary tools so the public server matches the full
  surface: `generate_case_summary`, `get_profile`, `update_profile` (and the
  `POST /api/v1/cases/:id/summary`, `GET`/`PATCH /api/v1/me` endpoints + the
  `profile:read`/`profile:write` scopes). The server now exposes all 10 tools.

### Changed

- Skills now instruct the assistant to publish **only through the `gptaria` MCP
  tools** and to never read a source repository / `docs/` to "figure out how it
  works". Added a fallback: when the tools aren't available, tell the user to
  connect the MCP server (plugin or `npx`) instead of inspecting files — so a
  first-time user with only the plugin installed gets a clean path.

## [0.1.0] — 2026-07-13

Initial public release.

### Added

- **MCP server** (`mcp-server/`) exposing the GPTaria REST API v1 over stdio,
  with five tools: `list_projects`, `list_responses`, `create_project`,
  `create_response`, `create_case`.
- **Agent Skills** (`skills/`): `gptaria-publish-project`,
  `gptaria-submit-response`, `gptaria-publish-case`.
- **Docs** (`docs/`): getting started, REST API reference, and the Pro-order
  publish flow. `examples/` with an MCP client config and curl snippets.
- Sandbox support: `gptaria_sbx_…` keys validate every call against the real
  rules without persisting or charging.

[Unreleased]: https://github.com/gptaria-mcp/gptaria-mcp/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/gptaria-mcp/gptaria-mcp/releases/tag/v0.1.0
