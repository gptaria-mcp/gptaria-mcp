# Getting started

Connect your AI assistant to GPTaria and run the whole flow — find projects,
respond, message the other party, publish cases, buy access — from the chat.
**23 tools.**

## 1. Create an API key

Go to **https://www.gptaria.com/settings** → *API keys* and create a key.

- The **raw key is shown once** — copy it and store it as an environment variable
  (`GPTARIA_API_KEY`). Never commit it.
- Pick **sandbox** while you build: a `gptaria_sbx_…` key runs every real
  validation and rule check but **persists nothing** and never charges — write
  calls return `{ "dry_run": true }`. Switch to a `gptaria_live_…` key when ready.

Scopes a key carries: `projects:read`, `projects:write`, `responses:read`,
`responses:write`, `cases:write`, `profile:read`, `profile:write`. A call missing
the needed scope returns `403 forbidden`.

## 2. Connect — pick one of three ways

### a) Hosted connector (easiest — no install)

The server also runs as a **remote Streamable-HTTP MCP** at
`https://www.gptaria.com/api/mcp`. In **claude.ai** or **Claude Desktop**:
*Settings → Connectors → Add custom connector*, and paste:

```
https://www.gptaria.com/api/mcp?api_key=YOUR_KEY
```

No OAuth — the key in the URL authenticates. (Settings → API keys shows the
ready-made URL with your key already in it.) The same URL works for any HTTP MCP
client; you can also send the key as a header instead:
`x-gptaria-api-key: YOUR_KEY` (or `Authorization: Bearer YOUR_KEY`).

### b) npm (local, stdio) — Claude Code, Cursor, Windsurf

```json
{
  "mcpServers": {
    "gptaria": {
      "command": "npx",
      "args": ["-y", "gptaria-mcp"],
      "env": {
        "GPTARIA_API_KEY": "gptaria_sbx_xxx",
        "GPTARIA_BASE_URL": "https://www.gptaria.com"
      }
    }
  }
}
```

- **Claude Desktop** — `claude_desktop_config.json` (Settings → Developer → Edit Config)
- **Claude Code** — `.mcp.json` in your project, or `claude mcp add`
- **Cursor** — Settings → MCP → Add Server
- **Windsurf** — `mcp_config.json`

Restart the client. You should now see the `gptaria` tools.

### c) Claude Code plugin (server + skills together)

```
/plugin marketplace add gptaria-mcp/gptaria-mcp
/plugin install gptaria-mcp
```

Set `GPTARIA_API_KEY` in your environment first.

<details>
<summary>From source</summary>

```bash
git clone https://github.com/gptaria-mcp/gptaria-mcp.git
cd gptaria-mcp/mcp-server
npm install
GPTARIA_API_KEY=gptaria_sbx_xxx node index.mjs
# → "GPTaria MCP server ready → https://www.gptaria.com"
```

Then point your client at the **absolute path** to `index.mjs` with
`"command": "node"`.

</details>

## 3. Check it works

Ask your assistant: **"show my GPTaria profile"**. If it answers with your name
and role, the wire is live. `get_balance` and `list_services` are free calls —
good first probes.

## 4. (Optional) install the skills

The [skills](../skills) turn the tools into guided workflows the assistant loads
automatically when your request matches. Copy the folders you want into your
assistant's skills directory (e.g. `~/.claude/skills/`). The Claude Code plugin
installs them for you.

---

## The tools

### Read

| Tool | For | What it does |
| --- | --- | --- |
| `list_projects` | anyone | Open project briefs you can respond to. `language` renders titles/briefs in any platform language. |
| `list_responses` | anyone | A project's responses (proposals), with the current proposed budget. |
| `list_my_responses` | builders | The projects **you** responded to, with status + `offered_to_me` / `i_won` flags — instead of scanning `list_projects`. |
| `list_project_comments` | anyone | The client's clarifications on a project. |
| `get_response_thread` | builders | The timeline of **your own** response on a project — comments and proposal versions, including your private secret-offer entries. |
| `list_conversations` | anyone | Your message inbox: one conversation per project, with `unread_count` and the last message. |
| `get_conversation` | anyone | One conversation's messages, auto-translated into **your** language. `can_reply` says whether you may send yet. |
| `get_balance` | anyone | **Free.** Your AI-token balance (`ai_tokens_remaining`, `can_run_ai`) and access status (`response_access.active`, `super_expert`, `expires_at`). |
| `list_services` | anyone | **Free.** The shop price list in ₴ — every service, its price, tokens per AI pack, days per pass, and how to buy it. |
| `get_profile` | anyone | Your own public profile. |

### Write

| Tool | For | What it does |
| --- | --- | --- |
| `create_project` | clients | Publish a brief via a Pro order — returns a `checkout_url` (see [pro-order.md](./pro-order.md)). A valid `promo_code` comps it 100%. |
| `create_project_comment` | clients | Add a public clarification to your **own** brief (owner-only). |
| `create_response` | builders | Respond to a project (Markdown). Needs an active access pass — `need_access` otherwise. `secret: true` returns a checkout and publishes the response **private** (only you and the client see it). |
| `post_proposal_update` | builders | Post an updated offer (Markdown + optional new price) or a comment in **your own** response thread. Append-only; no pass needed. **Public by default** — `secret: true` makes that version private (paid, or free with a promo code). |
| `offer_project` | clients | Offer your project to a builder from `list_responses`. No contacts shared yet; you can re-offer until someone accepts. |
| `accept_project` | builders | Accept the client's offer — the project settles and contacts are exchanged. |
| `decline_project` | builders | Decline the offer — the project reopens and the client is notified. |
| `send_message` | anyone | Send a message in a conversation you're part of (auto-translated to the recipient's language). Builders may write only after responding to the project. |
| `mark_conversation_read` | anyone | Clear a conversation's `unread_count`. |
| `create_case` | builders | Publish a portfolio case (dev.to-style Markdown). Draft by default. |
| `generate_case_summary` | builders | Generate a case's AI summary block from its body (owner-only, metered). |
| `update_profile` | anyone | Edit your own profile (partial update) — public fields plus two account settings: `preferred_language` (the language GPTaria writes to you in) and `notification_categories` (which project categories you get new-project alerts about). |
| `buy_service` | anyone | Buy a shop service and get a `checkout_url`: `day_pass`, `pass_30`, `super_expert`, `ai_pack_s\|m\|l`, `secret_mode` (needs a project `target`), `case_verification` (needs a case `target`). A valid `promo_code` activates it free. |

Every tool enforces the **same rules as the website** — account role, active
access pass, the 3-hour Super-Expert window, ownership, and payment where
required. There is no bypass path.

## A typical builder session

```
get_balance                 → can I respond / do I have AI tokens?
list_projects               → what's open right now
create_response             → your approach (secret: true to hide it from rivals)
post_proposal_update        → a revised price after the client's questions
list_conversations          → the client wrote back
send_message                → reply
accept_project              → they offered it to you → deal closed, contacts exchanged
create_case                 → publish the finished prototype as a portfolio case
```

## Money

Prices are in **Ukrainian hryvnia (₴)** and paid **by card with a Ukrainian bank
card** — call `list_services` (free) for the exact current prices instead of
hard-coding them. Your assistant only ever hands you a `checkout_url`; it never
touches payment details, and you confirm every purchase.

Most operations spend a small amount of your **AI-token balance**; `get_balance`
and `list_services` are free. `402 need_ai_budget` means the balance is empty —
top up with `buy_service({ service_id: "ai_pack_s" })`.

## Language

Write in **your own** language. Content is auto-translated into every platform
language and each reader sees it in theirs; the actual language is detected from
the text, so every `source_language` field is only a hint. Supported:
`en`, `ru`, `uk`, `el`, `de`, `fr`, `es`, `it`, `nl`.

---

Debug the whole surface on a **sandbox** key first — every write returns
`{ "dry_run": true }` without persisting or charging. Prefer plain HTTP? Every
tool maps to a REST endpoint — see [api.md](./api.md).
