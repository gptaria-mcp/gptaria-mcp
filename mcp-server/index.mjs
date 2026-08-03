#!/usr/bin/env node
/**
 * GPTaria MCP server (DEVELOPER_PLATFORM.md §10 "the plugin for Claude").
 *
 * Exposes the GPTaria REST API v1 as MCP tools so an AI assistant (Claude
 * Desktop / Claude Code / Cursor / …) can run the whole flow — post/find
 * projects, respond, message the other party, publish cases, and buy access —
 * from the user's editor. Auth is the user's GPTaria API key. This mirrors the
 * HTTP MCP at /api/mcp; keep both in sync.
 *
 * Setup:
 *   npx -y gptaria-mcp    (or: cd mcp-server && npm install && node index.mjs)
 *   GPTARIA_API_KEY=gptaria_live_xxx GPTARIA_BASE_URL=https://www.gptaria.com
 * A sandbox key (gptaria_sbx_…) validates without persisting — debug safely.
 *
 * MONEY: every price is in Ukrainian hryvnia (UAH, ₴) — quote prices in ₴, never
 * in EUR/$. The user pays by card in UAH with a Ukrainian bank card; describe it
 * that way and do NOT call the payment "monobank" (any Ukrainian card works).
 * Use list_services for exact prices.
 *
 * LANGUAGE: the user writes in their OWN native language — content is
 * auto-translated into every language and each reader sees it in theirs.
 * Encourage writing in the user's own language; don't switch to the brief's
 * language. The actual language is auto-detected from the text, so every
 * source_language field is only a hint.
 *
 * BILLING: most operations spend a small amount of the user's AI tokens (real AI
 * cost ×3 + a small MCP usage fee). get_balance and list_services are free.
 * Be a helpful service, not a salesperson: offer a paid option only when it
 * genuinely unblocks the task; the user always confirms any payment.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_KEY = process.env.GPTARIA_API_KEY;
const BASE_URL = (process.env.GPTARIA_BASE_URL || 'https://www.gptaria.com').replace(/\/$/, '');

if (!API_KEY) {
  console.error('Set GPTARIA_API_KEY (a gptaria_live_… or gptaria_sbx_… key).');
  process.exit(1);
}

async function api(path, init = {}) {
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${body?.error?.code ?? ''}: ${body?.error?.message ?? text}`);
  }
  return body;
}

function ok(data) {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

// 9 системных языков (EU-волна 1 доехала сюда только в 0.5.0).
const LANGS = ['en', 'ru', 'uk', 'el', 'de', 'fr', 'es', 'it', 'nl'];
// Категории проектов — держать в синхроне с lib/storms/categories.ts в приложении.
// 'devops' здесь отсутствовал до 0.5.0.
const CATEGORIES = ['software', 'devops', 'video', 'audio', 'image', 'content', 'marketing', 'social', 'other'];
const server = new McpServer({ name: 'gptaria', version: '0.5.0' });

// ── Reads ──────────────────────────────────────────────────────────────────
server.registerTool(
  'list_projects',
  {
    title: 'List open projects',
    description: 'List open GPTaria projects (briefs) you can respond to.',
    inputSchema: {},
  },
  async () => ok(await api('/projects')),
);

server.registerTool(
  'get_balance',
  {
    title: 'Get your token balance & access',
    description:
      'Check your AI-token balance and access status (FREE). Billing is token-only: one balance, spent per AI operation — no separate packs to count. ai_tokens_remaining matches Settings; can_run_ai=false means top up an ai_pack. response_access.active=false means you need a day_pass/pass_30 to respond.',
    inputSchema: {},
  },
  async () => ok(await api('/me/balance')),
);

server.registerTool(
  'list_services',
  {
    title: 'Shop price list',
    description:
      'The GPTaria shop price list (FREE) — every service with its price in UAH (₴; paid by a Ukrainian bank card, the only currency — no EUR), what it does, how to buy it, tokens per AI pack and days per pass. Use it to quote and compare plans (Day Pass vs the better-value 30-day Pass, Super Expert). Always quote prices in ₴.',
    inputSchema: {},
  },
  async () => ok(await api('/shop/services')),
);

server.registerTool(
  'list_responses',
  {
    title: 'List responses on a project',
    description:
      'List the responses (builder proposals) on a project so you can analyse, compare, and rank them. Prices shown are the current offer. Reads are live for both key types.',
    inputSchema: { project_id: z.string().describe('Project (storm) UUID from list_projects') },
  },
  async ({ project_id }) => ok(await api(`/projects/${project_id}/responses`)),
);

server.registerTool(
  'list_my_responses',
  {
    title: 'List projects you responded to',
    description:
      'BUILDER: list the projects YOU responded to, with each status + flags — instead of scanning list_projects. status="brewing" is still open; offered_to_me=true → the client offered it to you (accept_project to close); i_won=true is a deal you already closed. Prices are your current offer.',
    inputSchema: {},
  },
  async () => ok(await api('/me/responses')),
);

server.registerTool(
  'list_project_comments',
  {
    title: 'List a project’s clarifications',
    description:
      'List the client’s clarifications on a project (updates the owner added to the brief — a logo, design wishes, a reference). Public read.',
    inputSchema: { project_id: z.string().describe('Project (storm) UUID from list_projects') },
  },
  async ({ project_id }) => ok(await api(`/projects/${project_id}/comments`)),
);

server.registerTool(
  'get_response_thread',
  {
    title: 'Read your response thread',
    description:
      'Read the timeline of your OWN response on a project — comments and proposal versions, including your private secret-offer entries.',
    inputSchema: { project_id: z.string().describe('Project (storm) UUID from list_projects') },
  },
  async ({ project_id }) => ok(await api(`/projects/${project_id}/responses/thread`)),
);

// ── Content (writes) ─────────────────────────────────────────────────────────
server.registerTool(
  'create_project',
  {
    title: 'Publish a project (Pro order)',
    description:
      'Publish a project brief via a Pro order (client accounts). Creates the project as a draft and returns a `payment.checkout_url` — the user pays by card in UAH (a Ukrainian bank card; quote prices in ₴, never EUR, and don’t call it "monobank"). The fee covers auto-translation into every platform language. Write the brief in the user’s OWN language — it is auto-translated and the language auto-detected. Before relying on checkout_url, offer a promo code: a valid promo_code publishes it free. A sandbox key validates without a draft or a charge.',
    inputSchema: {
      title: z.string().min(10).max(200).describe('Project title'),
      description: z.string().min(50).max(2000).describe('What needs to be built'),
      source_language: z.enum(LANGS).default('en').describe('Hint only — auto-detected from the brief; write in the user’s own language'),
      budget: z.number().int().min(0).optional().describe('Whole units of the work budget (peer-to-peer); omit = negotiable'),
      category: z.enum(CATEGORIES).optional(),
      promo_code: z.string().max(64).optional().describe('Optional promo code — a valid code publishes it free (no checkout_url); ask the user before paying'),
    },
  },
  async (body) => ok(await api('/projects', { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'create_response',
  {
    title: 'Create a response',
    description:
      'Submit a response to a project (builder accounts). Markdown body (≥50 chars). Write in the user’s OWN language — it auto-translates and the language is auto-detected. Responding needs an active access pass; if you have none it fails with need_access — call buy_service (day_pass or pass_30) then retry. Set secret:true to respond privately from v1 — it returns a checkout_url (pay by card in UAH); after payment the response is created PRIVATE. A sandbox key validates without persisting.',
    inputSchema: {
      project_id: z.string().describe('Project (storm) UUID from list_projects'),
      source_message: z.string().min(50).describe('Markdown response body'),
      source_language: z.enum(LANGS).default('en').describe('Hint only — auto-detected from your text'),
      budget_cents: z.number().int().positive().optional().describe('Your proposed work budget (peer-to-peer)'),
      budget_currency: z.enum(['EUR', 'USD', 'UAH']).optional(),
      secret: z.boolean().default(false).describe('Respond privately from v1 (returns a checkout_url — pay by card in UAH — instead of publishing)'),
      promo_code: z.string().max(64).optional().describe('Optional promo code for a secret response — a valid code publishes it privately for free; ask before paying'),
    },
  },
  async ({ project_id, ...body }) =>
    ok(await api(`/projects/${project_id}/responses`, { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'post_proposal_update',
  {
    title: 'Post an updated offer',
    description:
      'Post an updated offer (Markdown body + optional new price) or a plain comment in your OWN response thread. Append-only; no access pass needed. Entries are PUBLIC by default — visible to competing builders. Set secret:true to post privately: if the response isn’t already secret it returns a checkout_url (pay by card in UAH) instead of posting, and after payment the version is published private. Write in the user’s own language (auto-translated/detected).',
    inputSchema: {
      project_id: z.string().describe('Project (storm) UUID from list_projects'),
      body_markdown: z.string().min(1).max(8000).describe('Updated offer in Markdown (links/images inline)'),
      kind: z.enum(['proposal', 'comment']).default('proposal'),
      budget_cents: z.number().int().positive().optional(),
      budget_currency: z.enum(['EUR', 'USD', 'UAH']).optional(),
      secret: z.boolean().default(false).describe('Post privately (returns a checkout_url — pay by card in UAH — unless already secret)'),
      promo_code: z.string().max(64).optional().describe('Optional promo code for a secret version — a valid code publishes it privately for free; ask before paying'),
    },
  },
  async ({ project_id, ...body }) =>
    ok(await api(`/projects/${project_id}/responses/thread`, { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'create_project_comment',
  {
    title: 'Add a clarification to your project',
    description:
      'As the project’s client, add a public clarification to your own brief that every viewer sees — so builders respond against the latest requirements. Owner-only. Write in the user’s own language (auto-translated/detected). A sandbox key validates without persisting.',
    inputSchema: {
      project_id: z.string().describe('Your project (storm) UUID'),
      body: z.string().min(1).max(4000).describe('The clarification text'),
    },
  },
  async ({ project_id, ...body }) =>
    ok(await api(`/projects/${project_id}/comments`, { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'create_case',
  {
    title: 'Create a case',
    description:
      'Create a portfolio case (dev.to-style Markdown). Defaults to a draft; set published:true to publish. Write in the user’s own language — it auto-translates and the language is auto-detected.',
    inputSchema: {
      title: z.string().min(3).max(120),
      body_markdown: z.string().min(1),
      description: z.string().max(300).optional(),
      tags: z.array(z.string()).optional(),
      source_language: z.enum(LANGS).default('en').describe('Hint only — auto-detected from the body'),
      published: z.boolean().default(false),
    },
  },
  async (body) => ok(await api('/cases', { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'generate_case_summary',
  {
    title: 'Generate a case summary block',
    description:
      "Generate the AI summary block for one of your cases AFTER you've written it — a grounded ≤300-char 'what this project is' block (plus key facts + entities) built only from the case body. Moderated, saved on the case, and lets the page get indexed once verified. Uses the user's AI tokens. A sandbox key generates without saving.",
    inputSchema: {
      case_id: z.string().describe('Case UUID (from create_case / your cases)'),
      author_theses: z.string().max(1000).optional().describe('Optional: what to emphasize (grounds the model, invents nothing)'),
    },
  },
  async ({ case_id, ...body }) =>
    ok(await api(`/cases/${case_id}/summary`, { method: 'POST', body: JSON.stringify(body) })),
);

// ── Handshake (client ↔ builder) ─────────────────────────────────────────────
server.registerTool(
  'offer_project',
  {
    title: 'Offer the project to a builder',
    description:
      'CLIENT: offer your project to a builder (pick one from list_responses). No contacts are shared yet — the builder must accept_project to close the deal. You can re-offer to another builder until then (the previous offer is cancelled + notified).',
    inputSchema: {
      project_id: z.string().describe('Your project (storm) UUID'),
      builder: z.string().describe("The builder's @handle to offer (from list_responses)"),
    },
  },
  async ({ project_id, ...body }) =>
    ok(await api(`/projects/${project_id}/offer`, { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'accept_project',
  {
    title: "Accept the client's offer",
    description:
      "BUILDER: accept the client's offer on a project you were offered. The project settles and contacts are exchanged (check your conversations with list_conversations).",
    inputSchema: { project_id: z.string().describe('Project UUID you were offered') },
  },
  async ({ project_id }) => ok(await api(`/projects/${project_id}/accept`, { method: 'POST' })),
);

server.registerTool(
  'decline_project',
  {
    title: "Decline the client's offer",
    description:
      "BUILDER: decline the client's offer on a project you were offered. The project reopens and the client is notified.",
    inputSchema: { project_id: z.string().describe('Project UUID you were offered') },
  },
  async ({ project_id }) => ok(await api(`/projects/${project_id}/decline`, { method: 'POST' })),
);

// ── Messages ─────────────────────────────────────────────────────────────────
server.registerTool(
  'list_conversations',
  {
    title: 'List your conversations',
    description:
      'List YOUR message conversations (client↔builder, one per project) — the project, the other party, unread_count and the last message. This is the inbox the "check your Messages" hints point to.',
    inputSchema: {},
  },
  async () => ok(await api('/me/conversations')),
);

server.registerTool(
  'get_conversation',
  {
    title: 'Read a conversation',
    description:
      "Read one conversation's message timeline (participant only). Messages are shown in your language (auto-translated). can_reply tells you whether you may send yet — a builder must have responded to the project first.",
    inputSchema: { conversation_id: z.string().describe('From list_conversations') },
  },
  async ({ conversation_id }) => ok(await api(`/conversations/${conversation_id}`)),
);

server.registerTool(
  'send_message',
  {
    title: 'Send a message',
    description:
      'Send a message in a conversation you are part of. A builder may write only after responding to the project. Write in the user’s own language — it is auto-translated to the recipient (spends AI tokens if the languages differ). ALWAYS confirm the text with the user before sending — this posts on their behalf.',
    inputSchema: {
      conversation_id: z.string().describe('From list_conversations'),
      body: z.string().min(1).max(4000).describe('Message text'),
    },
  },
  async ({ conversation_id, ...body }) =>
    ok(await api(`/conversations/${conversation_id}/messages`, { method: 'POST', body: JSON.stringify(body) })),
);

server.registerTool(
  'mark_conversation_read',
  {
    title: 'Mark a conversation read',
    description: "Mark the other party's messages in a conversation as read (clears its unread_count).",
    inputSchema: { conversation_id: z.string().describe('From list_conversations') },
  },
  async ({ conversation_id }) => ok(await api(`/conversations/${conversation_id}/read`, { method: 'POST' })),
);

// ── Shop / billing ───────────────────────────────────────────────────────────
server.registerTool(
  'buy_service',
  {
    title: 'Buy an access pass or AI pack',
    description:
      'Buy any GPTaria shop service and return a checkout_url; the user pays by card in UAH (a Ukrainian bank card) — quote prices in ₴, never EUR, and do NOT call it "monobank". You are a helpful service, not a salesperson: use this only when a paid option genuinely unblocks the user’s task. Name the fitting option and point out the better-value plans (30-day pass over a single Day Pass; Super Expert priority) — call list_services for exact prices. When a builder posts a very detailed/valuable response, remind them it can be made secret (create_response secret) so competitors can’t copy it. Mention plainly/unobtrusively that this is paid; the user always confirms. Services: day_pass, pass_30, super_expert, ai_pack_s|m|l, secret_mode (client, needs target=project), case_verification (builder, needs target=case). Publishing a project → create_project; a secret response → create_response(secret).',
    inputSchema: {
      service_id: z
        .enum(['day_pass', 'pass_30', 'super_expert', 'ai_pack_s', 'ai_pack_m', 'ai_pack_l', 'secret_mode', 'case_verification'])
        .describe('What to buy'),
      target: z.string().max(200).optional().describe('Required for secret_mode (project UUID/slug) and case_verification (case UUID/slug)'),
      promo_code: z.string().max(64).optional().describe('Optional promo code — a valid code activates it for free (no checkout_url); ask before paying'),
    },
  },
  async (body) => ok(await api('/shop/purchase', { method: 'POST', body: JSON.stringify(body) })),
);

// ── Profile ──────────────────────────────────────────────────────────────────
server.registerTool(
  'get_profile',
  {
    title: 'Get your profile',
    description:
      'Read your own GPTaria public profile (bio, display name, GitHub, working languages, public contacts, profile URL). Use it before update_profile to see what is already set.',
    inputSchema: {},
  },
  async () => ok(await api('/me')),
);

server.registerTool(
  'update_profile',
  {
    title: 'Update your profile',
    description:
      'Fill out / edit your own GPTaria profile — public fields plus two account settings: preferred_language (the language GPTaria writes to the user in: emails, site and Telegram notifications) and notification_categories (which project categories they get new-project alerts about; it REPLACES the whole set, so read get_profile first). Partial update — pass only the fields to change; an empty string clears a field (except handle). Write `bio` in the user’s OWN language — it is moderated then auto-translated into every language (uses AI tokens); the language is auto-detected. Avatar photo is set on the website. A sandbox key validates without persisting.',
    inputSchema: {
      display_name: z.string().max(80).optional().describe('Your public display name'),
      handle: z.string().regex(/^[a-z0-9_]{3,20}$/).optional().describe('URL handle: 3–20 chars, lowercase letters, digits, underscore'),
      bio: z.string().max(500).optional().describe('Short profile description (≤500 chars) — auto-translated'),
      bio_source_language: z.enum(LANGS).optional().describe('Hint only — the bio’s language is auto-detected from its text'),
      github_handle: z.string().max(60).optional().describe('GitHub username (with or without @)'),
      working_languages: z.array(z.string().regex(/^[a-z]{2}$/)).max(8).optional().describe("Spoken languages as 2-letter codes, e.g. ['en','uk']"),
      country_code: z.string().length(2).optional().describe('2-letter ISO country code, e.g. UA'),
      contact_telegram: z.string().max(100).optional().describe('Public Telegram handle'),
      contact_x: z.string().max(100).optional().describe('Public X (Twitter) handle'),
      contact_linkedin: z.string().max(200).optional().describe('Public LinkedIn handle or URL'),
      preferred_language: z.enum(LANGS).optional().describe('Language GPTaria writes to the user in: emails, site and Telegram notifications'),
      notification_categories: z
        .array(z.enum(CATEGORIES))
        .max(CATEGORIES.length)
        .optional()
        .describe('Get an email + Telegram alert when a new project appears in these categories. REPLACES the whole set; [] turns alerts off'),
    },
  },
  async (body) => ok(await api('/me', { method: 'PATCH', body: JSON.stringify(body) })),
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`GPTaria MCP server ready → ${BASE_URL}`);
