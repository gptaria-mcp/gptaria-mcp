# REST API reference (v1)

Base URL: `https://www.gptaria.com/api/v1`

The MCP server wraps this API — you can also call it directly from any language.
Every MCP tool maps 1:1 to an endpoint below.

## Authentication

Send your key from Settings → API keys as a bearer token (or `x-api-key`):

```
Authorization: Bearer gptaria_live_xxx
```

- **Live** keys (`gptaria_live_…`) persist. **Sandbox** keys (`gptaria_sbx_…`)
  run every validation and rule check but persist nothing (writes return
  `dry_run`) and never charge.
- Keys carry scopes: `projects:read`, `projects:write`, `responses:read`,
  `responses:write`, `cases:write`, `profile:read`, `profile:write`.

## Languages

`source_language` fields accept `en | ru | uk | el | de | fr | es | it | nl`, and
are only a **hint** — the real language is auto-detected from the text. Content
is translated into every platform language; readers see it in theirs.

## Money

One currency: **UAH (₴)**, paid by card with a Ukrainian bank card. Amounts are
minor units (`amount_cents`). Call `GET /shop/services` for live prices rather
than hard-coding them.

## Endpoint map

| Endpoint | MCP tool |
| --- | --- |
| `GET /projects` | `list_projects` |
| `POST /projects` | `create_project` |
| `GET /projects/:id/responses` | `list_responses` |
| `POST /projects/:id/responses` | `create_response` |
| `GET /projects/:id/responses/thread` | `get_response_thread` |
| `POST /projects/:id/responses/thread` | `post_proposal_update` |
| `GET /projects/:id/comments` | `list_project_comments` |
| `POST /projects/:id/comments` | `create_project_comment` |
| `POST /projects/:id/offer` | `offer_project` |
| `POST /projects/:id/accept` | `accept_project` |
| `POST /projects/:id/decline` | `decline_project` |
| `GET /me` · `PATCH /me` | `get_profile` · `update_profile` |
| `GET /me/balance` | `get_balance` |
| `GET /me/responses` | `list_my_responses` |
| `GET /me/conversations` | `list_conversations` |
| `GET /conversations/:id` | `get_conversation` |
| `POST /conversations/:id/messages` | `send_message` |
| `POST /conversations/:id/read` | `mark_conversation_read` |
| `POST /cases` | `create_case` |
| `POST /cases/:id/summary` | `generate_case_summary` |
| `GET /shop/services` | `list_services` |
| `POST /shop/purchase` | `buy_service` |

## Errors

Non-2xx responses are `{ "error": { "code": "...", "message": "..." } }`.

| Status | code | Meaning |
| --- | --- | --- |
| 401 | `unauthorized` | Missing / invalid / revoked key |
| 403 | `forbidden` | Key lacks the required scope |
| 403 | `not_starter` / `not_builder` / `wrong_role` | Wrong account role for this action |
| 403 | `super_expert_window` | The first 3h after a project posts are Super-Expert-only |
| 403 | `not_owner` | Not your project / response / case |
| 402 | `need_access` | Builder has no active access pass |
| 402 | `need_ai_budget` | AI-token balance is empty — buy an `ai_pack_*` |
| 404 | `not_found` / `target_not_found` / `builder_not_found` | No such object (or not yours) |
| 409 | `target_state` / `already_secret` / `already_verified` / `verification_pending` | The object is in the wrong state for this purchase |
| 422 | `invalid_body` / `target_required` | Body failed validation (see `message`) |
| 422 | `promo_*` | The promo code could not be applied (reason in the code) |
| 503 | `payments_unavailable` | Paid services aren't enabled yet |

---

# Projects

## `GET /projects`

List open (public, "brewing") projects. Scope: `projects:read`. Up to 50, newest
first. Titles/briefs are rendered in the caller's language; `?language=<code>`
overrides it.

```bash
curl -H "Authorization: Bearer $GPTARIA_API_KEY" \
  https://www.gptaria.com/api/v1/projects
```

```json
{ "sandbox": false, "language": "en", "data": [
  { "id": "uuid", "slug": "…", "title": "…", "description": "…",
    "status": "brewing", "source_language": "en", "created_at": "…" }
] }
```

## `POST /projects`

Publish a project brief via a **Pro order**. Scope: `projects:write`. Client
accounts only. Creates the brief as a private **draft** and returns a checkout
URL; paying it publishes and translates the project. Full flow:
[pro-order.md](./pro-order.md).

Body:

| field | type | notes |
| --- | --- | --- |
| `title` | string | 10–200 chars |
| `description` | string | 50–2000 chars |
| `source_language` | language code | default `en` (hint only) |
| `budget` | integer | optional, whole units of your currency |
| `category` | enum | optional: `software\|video\|audio\|image\|content\|marketing\|social\|other` |
| `promo_code` | string | optional — a valid code comps the fee 100% (published free, no `checkout_url`) |

```json
{ "ok": true, "id": "uuid", "slug": "…", "status": "draft",
  "payment": { "service": "pro_order", "amount_cents": 10000, "currency": "UAH",
               "checkout_url": "https://…" },
  "message": "Draft created. Open checkout_url and pay to publish the project." }
```

## `GET /projects/:id/responses`

List a project's responses (builder proposals). Scope: `projects:read`.
Responses are public. `budget_cents` is the **current** offer — the latest priced
proposal version, falling back to the v1 budget. `?language=` overrides the
rendering language.

```json
{ "sandbox": false,
  "project": { "id": "uuid", "slug": "…", "title": "…" },
  "data": [
    { "id": "uuid", "builder": "@handle", "source_message": "…",
      "source_language": "en", "budget_cents": null, "budget_currency": null,
      "is_selected": false, "created_at": "…" }
  ] }
```

## `POST /projects/:id/responses`

Submit a response to a project. Scope: `responses:write`. Builder accounts only,
with an active access pass; the 3-hour Super-Expert window applies.

Body:

| field | type | notes |
| --- | --- | --- |
| `source_message` | string | Markdown, 50–5000 chars |
| `source_language` | language code | default `en` (hint only) |
| `budget_cents` | integer | optional |
| `budget_currency` | `EUR\|USD\|UAH` | optional |
| `secret` | boolean | optional — respond **privately** from v1: returns a `checkout_url` instead of publishing; after payment the response exists but only you and the client see it |
| `promo_code` | string | optional — a valid code makes the secret response free |

```json
{ "ok": true, "id": "uuid", "sandbox": false }
```

## `GET /projects/:id/responses/thread`

The timeline of **your own** response on this project — comments and proposal
versions, including your private (secret-offer) entries. Scope: `responses:read`.

```json
{ "sandbox": false, "response_id": "uuid", "secret_active": false,
  "data": [
    { "id": "uuid", "author": "@handle", "kind": "proposal",
      "visibility": "public", "body": "…", "budget_cents": 5000,
      "budget_currency": "UAH", "created_at": "…" }
  ] }
```

## `POST /projects/:id/responses/thread`

Post an updated offer or a comment in **your own** response thread. Scope:
`responses:write`. Append-only history; **no access pass needed**. Entries are
**public by default** — competing builders can read them.

Body:

| field | type | notes |
| --- | --- | --- |
| `kind` | `proposal\|comment` | default `proposal` |
| `body_markdown` | string | 1–8000 chars |
| `budget_cents` | integer | optional — the new price |
| `budget_currency` | `EUR\|USD\|UAH` | optional |
| `secret` | boolean | optional (proposals) — if the response isn't already secret, returns a `checkout_url`; on payment the version posts **private** |
| `promo_code` | string | optional — a valid code makes the secret version free |

```json
{ "ok": true, "id": "uuid", "sandbox": false }
```

## `GET /projects/:id/comments`

List a project's clarifications (owner-posted updates to the brief). Scope:
`projects:read`. Public — anyone can read them.

```json
{ "sandbox": false,
  "project": { "id": "uuid", "slug": "…", "title": "…" },
  "data": [
    { "id": "uuid", "author": "@handle", "body": "…", "created_at": "…" }
  ] }
```

## `POST /projects/:id/comments`

Add a clarification to a project. Scope: `projects:write`. **Owner only** — the
caller must be the project's client (starter); the project must be public and
open (`brewing`). Use this when, after publishing, the brief needs more — a
logo, design wishes, a reference — so every builder sees the update.

Body:

| field | type | notes |
| --- | --- | --- |
| `body` | string | 1–4000 chars |

```json
{ "ok": true, "id": "uuid", "sandbox": false }
```

Errors specific to this endpoint: `403 not_owner`, `404 not_found`.

---

# The offer handshake

A project closes when the **builder accepts** the client's offer — not when the
client picks. Until then the client can re-offer to someone else. Contacts are
exchanged only on accept.

## `POST /projects/:id/offer`

**Client.** Offer your project to a builder. Scope: `projects:write`.

Body: `{ "builder": "@handle" }` (handle from `GET /projects/:id/responses`).

```json
{ "ok": true,
  "message": "Offer sent — the builder must accept to close the deal…" }
```

## `POST /projects/:id/accept`

**Builder.** Accept the offer — the project settles and contacts are exchanged.
Scope: `responses:write`.

## `POST /projects/:id/decline`

**Builder.** Decline the offer — the project reopens and the client is notified.
Scope: `responses:write`.

---

# Messages

One conversation per project, between the client and a builder. Messages are
auto-translated into the reader's language.

## `GET /me/conversations`

Your inbox. Scope: `profile:read`.

```json
{ "sandbox": false, "data": [
  { "conversation_id": "uuid",
    "project": { "id": "uuid", "slug": "…", "title": "…" },
    "other_party": "@handle", "my_role": "builder", "unread_count": 2,
    "last_message": { "body": "…", "mine": false, "at": "…" },
    "last_message_at": "…" }
] }
```

## `GET /conversations/:id`

One conversation's message timeline (participant only). Scope: `profile:read`.
`can_reply` is false for a builder who hasn't responded to the project yet.

```json
{ "sandbox": false, "conversation_id": "uuid",
  "project": { "id": "uuid", "slug": "…", "title": "…", "status": "brewing" },
  "other_party": "@handle", "my_role": "client", "can_reply": true,
  "data": [
    { "id": "uuid", "from": "you", "body": "…", "source_language": "en",
      "created_at": "…", "read": true }
  ] }
```

## `POST /conversations/:id/messages`

Send a message. Needs any write scope. A builder may write only after responding
to the project. Translation to the recipient's language is metered against your
AI tokens when the languages differ.

Body: `{ "body": "…" }` (1–4000 chars).

```json
{ "ok": true, "id": "uuid", "sandbox": false }
```

## `POST /conversations/:id/read`

Mark the other party's messages as read. Scope: `profile:read`.

```json
{ "ok": true, "sandbox": false }
```

---

# Cases

## `POST /cases`

Publish a portfolio case (dev.to-style Markdown). Scope: `cases:write`.

Body:

| field | type | notes |
| --- | --- | --- |
| `title` | string | 3–120 chars |
| `body_markdown` | string | 1–200,000 chars |
| `description` | string | optional, ≤300; auto-derived if omitted |
| `tags` | string \| string[] | optional |
| `source_language` | language code | default `en` |
| `published` | boolean | default `false` (draft) |

```json
{ "ok": true, "id": "uuid", "slug": "…", "sandbox": false }
```

## `POST /cases/:id/summary`

Generate a case's AI summary block from its body. Scope: `cases:write`.
Owner-only; the ≤300-char block is moderated, saved on the case, and used as the
page description. Metered (AI tokens → `402 need_ai_budget`).

Body:

| field | type | notes |
| --- | --- | --- |
| `author_theses` | string | optional, ≤1000 — what to emphasize (grounds the model) |

```json
{ "ok": true, "id": "uuid", "sandbox": false }
```

---

# Account

## `GET /me`

Read your own profile and account settings. Scope: `profile:read`.

```json
{ "sandbox": false, "data": {
  "id": "uuid", "handle": "…", "display_name": "…", "bio": "…",
  "bio_source_language": "uk", "avatar_url": "…", "role": "builder",
  "github_handle": "…", "working_languages": ["en","uk"], "country_code": "UA",
  "contacts": { "telegram": "…", "x": "…", "linkedin": "…" },
  "preferred_language": "uk",
  "notification_categories": ["software","devops"],
  "profile_url": "https://www.gptaria.com/builder/…" } }
```

`preferred_language` is the language GPTaria writes to you in (emails, site and
Telegram notifications) — not the same as `bio_source_language`, which describes
one text. `notification_categories` are the project categories you get a new-project
alert about; they also decide where clients find you in the catalog.

## `PATCH /me`

Edit your own public profile. Scope: `profile:write`. Partial update — pass only
the fields you change; `""` clears a field (except `handle`). `bio` is written in
ONE language, moderated, then auto-translated into every locale (metered) — a
rejected bio returns `422 bio_rejected`.

Body (all optional):

| field | type | notes |
| --- | --- | --- |
| `display_name` | string | ≤80 |
| `handle` | string | `^[a-z0-9_]{3,20}$` (reserved-handle gate applies) |
| `bio` | string | ≤500, one language |
| `bio_source_language` | language code | defaults to your account language |
| `github_handle` | string | ≤60 |
| `working_languages` | string[] | 2-letter codes, ≤8 |
| `country_code` | string | 2-letter ISO |
| `contact_telegram` / `contact_x` / `contact_linkedin` | string | public contacts |
| `preferred_language` | language code | language of your emails and notifications |
| `notification_categories` | string[] | project categories to be alerted about — **replaces the whole set**; `[]` turns alerts off |

Categories (same list everywhere in the API): `software`, `devops`, `video`,
`audio`, `image`, `content`, `marketing`, `social`, `other`. An unknown slug is a
`422 invalid_body`, never a silent drop — read the current set with `GET /me`
first and send it back together with the additions.

Avatar is still web-only: `avatar_url` is read-only here, the file is uploaded on
the website (account menu → profile).

```json
{ "ok": true, "sandbox": false, "data": { "handle": "…", "bio": "…" } }
```

## `GET /me/balance`

Your AI-token balance and access status. Scope: `profile:read`. **Free** — no
usage fee. Billing is token-only: one balance, deducted per AI operation.

```json
{ "sandbox": false,
  "ai_tokens_remaining": 4820, "ai_value_remaining_micros": 4820000,
  "can_run_ai": true,
  "response_access": { "active": true, "expires_at": "…", "super_expert": false } }
```

`can_run_ai: false` → buy an `ai_pack_*`. `response_access.active: false` → buy a
`day_pass` or `pass_30` before responding.

## `GET /me/responses`

The projects **you** responded to, with status and offer/win flags. Scope:
`responses:read`. Use this instead of scanning `GET /projects`.

```json
{ "sandbox": false, "data": [
  { "project_id": "uuid", "slug": "…", "title": "…", "status": "brewing",
    "open": true, "offered_to_me": false, "i_won": false,
    "my_response_id": "uuid", "my_budget_cents": 500000,
    "my_budget_currency": "UAH", "responded_at": "…" }
] }
```

---

# Shop

## `GET /shop/services`

The price list. Any valid key. **Free** — no usage fee.

```json
{ "sandbox": false, "currency": "UAH", "data": [
  { "id": "pass_30", "name": "…", "summary": "Respond to projects for 30 days…",
    "roles": ["builder"], "group": "access", "currency": "UAH",
    "price_minor": 199900, "price": "1999₴", "duration_days": 30,
    "buy_via": "buy_service", "needs_target": null }
] }
```

AI packs additionally carry `ai_tokens`; passes carry `duration_days`. Two
services are **not** bought here: `pro_order` (via `POST /projects`) and
`secret_offer` (via the `secret` flag on a response / proposal version) —
`buy_via` says so.

## `POST /shop/purchase`

Buy a service and get a checkout link. Needs any write scope.

Body:

| field | type | notes |
| --- | --- | --- |
| `service_id` | enum | `day_pass`, `pass_30`, `super_expert`, `ai_pack_s\|m\|l`, `secret_mode`, `case_verification` |
| `target` | string | required for `secret_mode` (your open project) and `case_verification` (your unverified case) — UUID or slug |
| `promo_code` | string | optional — a valid code activates the service free (`"comped": true`, no `checkout_url`) |

```json
{ "ok": true, "sandbox": false, "service_id": "pass_30",
  "status": "pending_payment", "amount_cents": 199900, "currency": "UAH",
  "checkout_url": "https://…",
  "message": "Open checkout_url and pay to activate…" }
```

Every guard (role, ownership, object state) runs **before** a checkout is
created, so you never pay for something that can't be delivered. The service
activates automatically once the payment webhook lands.

---

## Sandbox

A sandbox key (`gptaria_sbx_…`) exercises the identical request path — auth,
schema, validation, and every rule — then, for writes, returns
`{ "dry_run": true }` **without persisting, notifying, indexing, or charging**.
Reads (`GET`) return real live data for both key types (projects and responses
are public). Debug your integration on sandbox, then swap in a live key.
