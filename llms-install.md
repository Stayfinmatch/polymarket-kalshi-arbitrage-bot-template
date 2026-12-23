# Cline & AI Agent One-Click Installation Guide (`skarbitra-mcp`)

`skarbitra-mcp` requires **zero API keys**, **zero environment variables**, and **zero npm dependencies** (Node.js 18+). It connects directly to `https://trade.skdatalabs.com/mcp` (`100% Zero-Custody`).

## Recommended `mcpServers` Configuration (stdio via `npx`)

```json
{
  "mcpServers": {
    "skarbitra": {
      "command": "npx",
      "args": ["-y", "skarbitra-mcp"],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Direct Streamable-HTTP Configuration (No Local Process Needed)

```json
{
  "mcpServers": {
    "skarbitra": {
      "url": "https://trade.skdatalabs.com/mcp"
    }
  }
}
```

## Quick Verification After Install

Call `check_polymarket_live_builder_status` or `scan_polymarket_negrisk_fee_adjusted_arb` with empty `{}` arguments to confirm live JSON connectivity in `<500ms`.
