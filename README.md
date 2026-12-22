# GPTaria is now Protolancer

Use [`protolancer-mcp`](https://www.npmjs.com/package/protolancer-mcp) instead of this package.

**GPTaria API keys no longer work.** To switch:

1. Sign in at [protolancer.com](https://www.protolancer.com) with the same email as on GPTaria.
2. Create a key in **Settings → API keys**.
3. Update your AI client's settings and restart it:

```json
{
  "mcpServers": {
    "protolancer": {
      "command": "npx",
      "args": ["-y", "protolancer-mcp"],
      "env": { "PROTOLANCER_API_KEY": "protolancer_live_xxx" }
    }
  }
}
```

Or connect to the hosted server: `https://www.protolancer.com/api/mcp`, with the
header `Authorization: Bearer <your key>`.

This last version of `gptaria-mcp` starts `protolancer-mcp`, so old settings keep
working once the new key is in place — `GPTARIA_API_KEY` accepts it too. With an
old key, every tool answers with these steps.

Source code, documentation and issues:
[protolancer/protolancer-mcp](https://github.com/protolancer/protolancer-mcp).

The other files here describe the old GPTaria service and are kept for history.
