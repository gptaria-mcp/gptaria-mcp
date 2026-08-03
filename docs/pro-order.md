# Publishing a project — the Pro order

Clients publish a project brief **programmatically, straight from their own AI**
via a **Pro order**. You work out the idea with your assistant, post it to
GPTaria without re-typing, then pull the responses back over MCP and work on them
in the same assistant.

> Manual publishing through the website form stays free. The Pro order fee is for
> the programmatic path — it's also the anti-spam gate on the write API.

**Price:** in ₴, paid by card with a Ukrainian bank card. Don't hard-code it —
`list_services` (free) returns the current `pro_order` price, and the checkout
response carries `amount_cents` + `currency`.

## What the fee covers

- Publishing the brief from your AI (no re-typing into a web form).
- **Auto-translation of the brief into every platform language is bundled** — you
  are not charged separately for it.
- After it goes live, pull the responses over MCP and work on them in your own
  assistant. (GPTaria does not analyze responses for you — that happens in your
  AI.)

## Flow

```
create_project ──▶ draft + checkout_url ──▶ you pay ──▶ project goes live
                                                          │
list_responses ◀── builders respond ◀─────────────────────┘
```

1. **`create_project`** (MCP) or **`POST /api/v1/projects`** (REST) creates the
   brief as a private **draft** and returns a `payment.checkout_url`. The project
   is **not public yet**.

   ```json
   { "ok": true, "id": "uuid", "slug": "…", "status": "draft",
     "payment": { "service": "pro_order", "amount_cents": 10000,
                  "currency": "UAH", "checkout_url": "https://…" } }
   ```

   Have a **promo code**? Pass `promo_code` — a valid code comps the fee 100%:
   the project publishes immediately and no `checkout_url` is returned.

2. **Open `checkout_url` and pay** (card / Apple Pay / Google Pay). Your
   assistant hands you the link — it never enters payment details.

3. On payment the project **auto-publishes** (public, translated) and builders
   can respond. Keep the `id`.

4. **`list_responses({ project_id })`** — pull the proposals and work on them
   (compare, pick, implement) in your own assistant.

5. **`offer_project({ project_id, builder })`** when you've chosen one. The deal
   closes and contacts are exchanged only when the builder **accepts** — until
   then you can re-offer to someone else. After that, talk in Messages
   (`list_conversations` → `get_conversation` → `send_message`).

## Writing a good brief

- `title` (10–200) — concrete: what to build.
- `description` (50–2000) — the goal, the must-haves, what "done" looks like.
  Name the tools you'd expect (Cursor, Claude, Bolt, Lovable, …).
- `source_language` — the language you wrote it in (`en | ru | uk | el | de | fr |
  es | it | nl`). A hint only; the real language is auto-detected, so just write
  in your own.
- `budget` (optional) — a number in your currency; omit for "negotiable".
- `category` (optional) — `software | video | audio | image | content | marketing
  | social | other`.

Published a brief and realised something's missing? `create_project_comment`
adds a public clarification to your own project, so every builder sees it.

## Notes

- Payment for the actual work is arranged **directly with the builder,
  off-platform** — GPTaria never handles money for the work.
- Prohibited content (violence/weapons, drugs, hacking, fraud, …) is not allowed.
- Want the brief private? `buy_service({ service_id: "secret_mode", target:
  "<project id or slug>" })` takes an already-open project off the public listing.
- Test the whole flow first with a **sandbox** key — `create_project` then
  returns a validation result without creating a draft or a charge.
