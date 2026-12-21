# SKArbitra MCP (`skarbitra-mcp` v1.2.1) — Zero-Custody Polymarket CLOB V2 & Multi-Chain DEX Quotes

[![SKArbitra — Zero-Custody Polymarket CLOB V2, NegRisk Arbitrage & DEX Quotes MCP](https://mcprush.com/badge/skarbitra-polymarket-v2-trader-5m-15m-sniper-mcp/card.svg)](https://mcprush.com/to/skarbitra-polymarket-v2-trader-5m-15m-sniper-mcp?ref=badge)

[![npm version](https://img.shields.io/npm/v/skarbitra-mcp?color=0ea5e9&label=npm)](https://www.npmjs.com/package/skarbitra-mcp)
[![npm downloads](https://img.shields.io/npm/dt/skarbitra-mcp?color=10b981&label=downloads)](https://www.npmjs.com/package/skarbitra-mcp)
[![Glama MCP Connector](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp)
[![Base ERC-8004 #1234420](https://img.shields.io/badge/Base_ERC--8004-%231234420-10b981)](https://8004scan.io/agents/base/1234420)

**100% Zero Private Keys · Zero npm Dependencies · `$0.00` Public API Fee**

`skarbitra-mcp` connects Claude Code, Claude Desktop, Cursor, and autonomous agents to **SKArbitra** (`https://trade.skdatalabs.com`, Base ERC-8004 Agent `#1234420`):

- **Polymarket CLOB V2 (`pUSD`) Unsigned Order Templates**: Builds unsigned EIP-712 order payloads, allowance diagnostics (`/v1/polymarket/v2-doctor`), and collateral wrap templates with `0 bps` extra trader surcharge.
- **Multi-Outcome NegRisk & Cross-Venue Arbitrage Scanner**: Scans live fee-adjusted multi-outcome sum-of-YES dislocations and probability momentum shifts (`/v1/polymarket/negrisk-arb`, `/v1/polymarket/alpha-movers`).
- **Router-Allowlist-Verified EVM Swap Quotes**: Generates unsigned swap calldata verified strictly against allowlisted routers (`Velora Augustus v6.2` `0x6A000F20005980200259B80c5102003040001068` and `KyberSwap MetaAggregationRouterV2` `0x6131B5fae19EA4f9D964eAc0408E4408b66337b5`).

> **Security Invariant:** `skarbitra-mcp` never reads, accepts, stores, or transmits private keys or seed phrases, and communicates exclusively with `https://trade.skdatalabs.com/mcp`.

## Connect to Claude Code or Cursor

Add via `stdio` (`npx`):

```bash
claude mcp add skarbitra -- npx -y skarbitra-mcp@latest
```

Or connect directly to the zero-install remote Streamable-HTTP MCP endpoint:

```json
{
  "mcpServers": {
    "skarbitra": {
      "type": "http",
      "url": "https://trade.skdatalabs.com/mcp"
    }
  }
}
```

## Run Zero-Dependency Unit Test Suite (`4/4` Node TAP Tests)

Run in an isolated `/tmp` subshell (`macOS zsh` & `Linux bash` ready):

```bash
(rm -rf /tmp/skarbitra-verify && git clone -q https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template.git /tmp/skarbitra-verify && cd /tmp/skarbitra-verify && npm test && rm -rf /tmp/skarbitra-verify)
```

Query live `$0.00` public REST endpoints directly:

```bash
curl -fsSL -w "\n" "https://trade.skdatalabs.com/v1/polymarket/negrisk-arb?limit=3"
curl -fsSL -w "\n" "https://trade.skdatalabs.com/?format=json"
```

## Companion ElizaOS v2 Plugin

Using ElizaOS? See [`plugin-skarbitra@1.1.1`](https://github.com/Stayfinmatch/plugin-skarbitra) (`0` dependencies, `privateKeyCustody: "NEVER"`).

## License

MIT (`LICENSE`). Live technical specification: [https://trade.skdatalabs.com/docs](https://trade.skdatalabs.com/docs)
