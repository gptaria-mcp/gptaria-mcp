#!/usr/bin/env node
/**
 * GPTaria is now Protolancer (https://www.protolancer.com).
 *
 * This last version of `gptaria-mcp` only starts the new `protolancer-mcp`, so
 * existing AI-client settings keep working. GPTaria keys were not moved: with
 * an old key (or none) every tool call answers with the steps to get a new one,
 * and nothing is sent anywhere.
 */
const key = [process.env.PROTOLANCER_API_KEY, process.env.GPTARIA_API_KEY]
  .map((k) => k?.trim())
  .find((k) => k?.startsWith('protolancer_'));

const MOVED =
  'GPTaria is now Protolancer, and GPTaria API keys no longer work. ' +
  'Create a new key at https://www.protolancer.com → Settings → API keys ' +
  '(sign in with the same email as on GPTaria), then put it in this server\'s settings: ' +
  'the package is now `protolancer-mcp` and the variable is PROTOLANCER_API_KEY. ' +
  'The new key also works in the old GPTARIA_API_KEY variable. Restart the AI client afterwards.';

if (key) {
  process.env.PROTOLANCER_API_KEY = key;
} else {
  console.error(MOVED);
  // Tools are still listed; calls are answered here instead of the network.
  process.env.PROTOLANCER_API_KEY = 'moved';
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: { code: 'moved', message: MOVED } }), {
      status: 410,
      headers: { 'Content-Type': 'application/json' },
    });
}

await import('protolancer-mcp/index.mjs');
