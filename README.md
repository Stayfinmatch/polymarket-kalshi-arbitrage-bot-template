# SKArbitra MCP (`skarbitra-mcp` v1.2.2) — Zero-Custody Polymarket CLOB V2, NegRisk Arbitrage & Multi-Chain DEX Intelligence

[![SKArbitra — Zero-Custody Polymarket CLOB V2, NegRisk Arbitrage & DEX Quotes MCP](https://mcprush.com/badge/skarbitra-polymarket-v2-trader-5m-15m-sniper-mcp/card.svg)](https://mcprush.com/to/skarbitra-polymarket-v2-trader-5m-15m-sniper-mcp?ref=badge)

[![npm version](https://img.shields.io/npm/v/skarbitra-mcp?color=0ea5e9&label=npm)](https://www.npmjs.com/package/skarbitra-mcp)
[![npm downloads](https://img.shields.io/npm/dt/skarbitra-mcp?color=10b981&label=downloads)](https://www.npmjs.com/package/skarbitra-mcp)
[![Companion Execution CLI](https://img.shields.io/npm/v/skarbitra-trader?color=8b5cf6&label=skarbitra-trader)](https://www.npmjs.com/package/skarbitra-trader)
[![Glama MCP Connector](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp)
[![Base ERC-8004 #1234420](https://img.shields.io/badge/Base_ERC--8004-%231234420-10b981)](https://8004scan.io/agents/base/1234420)

**100% Zero Keys · Zero npm Dependencies · `$0.00` Public Builder Endpoints**

`skarbitra-mcp` is the **100% Zero-Key Discovery & Quant Intelligence Plane** of **SKArbitra** (`https://trade.skdatalabs.com`, Base ERC-8004 Agent `#1234420`). It gives AI agents, traders, and external trading bots live market analytics and unsigned transaction payloads while guaranteeing zero custody of wallet secrets.

## Two-Plane Architecture (How Every Client Connects)

| Client Audience | Discovery & Quant Brain (`0` Keys) | Local Non-Custodial Execution (OS Keychain) |
| :--- | :--- | :--- |
| **1. AI Agents (Claude Code, Cursor, Windsurf, Glama)** | `skarbitra-mcp` (`npx -y skarbitra-mcp@latest` or `https://trade.skdatalabs.com/mcp`) | Optional companion CLI [`skarbitra-trader`](https://github.com/Stayfinmatch/skarbitra-trader-cli) (`npm i -g skarbitra-trader`, dry-run by default, auto-discovers Polymarket wallet out of the box) |
| **2. Discretionary Traders & 24/7 VPS Bots** | `$0.00` NegRisk & CLOB V2 feeds (`/v1/polymarket/negrisk-arb`, `/v1/polymarket/v2-doctor`) | [`skarbitra-trader`](https://www.npmjs.com/package/skarbitra-trader) (`poly-onboard`, `poly-order`, `auto-arb`, `jup-swap`, `pump-trade`, `relay-bridge`) |
| **3. External Python / Rust / Go HFT Bots** | OpenAPI 3.1 REST (`https://trade.skdatalabs.com/openapi.json`) + `$0.05` `x402` Base USDC quant feeds | Your own `@polymarket/client` / `polymarket-client` / `viem` engine (`0 bps` extra trader fee via `builderCode` `0x7074...fb1d`) |
| **4. ElizaOS v2 Autonomous Agents** | [`plugin-skarbitra@1.1.1`](https://github.com/Stayfinmatch/plugin-skarbitra) (`0` dependencies, `privateKeyCustody: "NEVER"`) | Local wallet runtime signing unsigned CLOB V2 & allowlisted EVM router templates |

> **Security Invariant:** `skarbitra-mcp` has `0` external npm dependencies, never reads, accepts, stores, or transmits wallet keys or seed phrases, and communicates exclusively with `https://trade.skdatalabs.com/mcp`.

## Playbook 1 — Connect AI Agents (Claude Code, Cursor, Windsurf, Glama)

Add via `stdio` (`npx`, zero environment variables required):

```bash
claude mcp add skarbitra -- npx -y skarbitra-mcp@latest
```

Or connect directly to the zero-install remote Streamable-HTTP MCP server:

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

### Free `$0.00` MCP Tools Included Out of the Box

- `scan_polymarket_negrisk_fee_adjusted_arb` — Volume-sorted CTF v1 multi-outcome NegRisk scanner using Gamma `feeSchedule` curves and live CLOB L2 best-ask depth.
- `build_verified_polymarket_order` — Resolves CTF v1 market tick sizes, `NegRiskCtfExchangeV2` / `CTFExchangeV2` contracts, and unsigned `pUSD` order templates with `0 bps` `@polymarket/client` snippets.
- `diagnose_polymarket_clob_v2_readiness` — 13-call read-only Polygon RPC check for `pUSD`, `USDC.e`, native `USDC`, and the 3 CLOB V2 trading approvals (`CTFExchangeV2`, `NegRiskCtfExchangeV2`, `NegRiskAdapter`).
- `verify_polymarket_live_builder_status` — Live verification of SKArbitra's `0/0 bps` builder fee configuration on `clob.polymarket.com`.
- `get_polymarket_positions_and_stop_health` — Read-only public wallet position health and unsigned exit templates.
- `scan_polymarket_5m_15m_updown_momentum` & `preview_polymarket_alpha_movers` — Intraday short-horizon Polymarket momentum and volume movers.
- `build_safe_multichain_swap_or_bridge` — Calldata-decoded same-chain EVM swap builder verified strictly against `Velora Augustus v6.2` (`0x6A000F20005980200259B80c5102003040001068`) and `KyberSwap MetaAggregationRouterV2` (`0x6131B5fae19EA4f9D964eAc0408E4408b66337b5`).
- `build_safe_pumpfun_trade` — Multi-RPC read-only Solana SPL / Token-2022 mint audit (`PermanentDelegate`, `FreezeAuthority`, `TransferHook`) and graduated quote preview.

## Playbook 2 — Local Non-Custodial Execution for Traders & Agents (`skarbitra-trader`)

When you want to execute trades locally on Polymarket CLOB V2 (`pUSD`), Solana Jupiter Swap V2 (`/swap/v2/build`), Pump.fun / PumpSwap, or Relay cross-chain bridges using your own OS Keychain (with **automatic Polymarket wallet discovery** — no manual `--wallet` needed), install the isolated open-source execution CLI [`skarbitra-trader`](https://github.com/Stayfinmatch/skarbitra-trader-cli):

```bash
npm install -g skarbitra-trader@latest
skarbitra-trader doctor
skarbitra-trader poly-onboard
skarbitra-trader poly-order --query will-satoshi-move-any-bitcoin-in-2026 --outcome NO --side BUY --market --size 2 --price 0.995
skarbitra-trader auto-arb --max-cycles 1
```

Every `skarbitra-trader` command runs in local dry-run mode until `--broadcast` is explicitly passed. Full CLI & TypeScript SDK guide: [https://github.com/Stayfinmatch/skarbitra-trader-cli](https://github.com/Stayfinmatch/skarbitra-trader-cli).

## Playbook 3 — Direct REST & OpenAPI 3.1 for Python / Rust / Go Bots

Query live `$0.00` public REST endpoints directly (`macOS zsh` & `Linux bash` ready):

```bash
curl -fsSL -w "\n" "https://trade.skdatalabs.com/v1/polymarket/negrisk-arb?limit=5"
curl -fsSL -w "\n" "https://trade.skdatalabs.com/v1/polymarket/build-order?query=bitcoin&side=BUY&price=0.45&size=20"
curl -fsSL -w "\n" "https://trade.skdatalabs.com/openapi.json"
```

## Run Zero-Dependency Unit Test Suite (`4/4` Node TAP Tests)

```bash
(rm -rf /tmp/skarbitra-verify && git clone -q https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template.git /tmp/skarbitra-verify && cd /tmp/skarbitra-verify && npm test && rm -rf /tmp/skarbitra-verify)
```

## License

MIT (`LICENSE`). Live technical specification: [https://trade.skdatalabs.com/docs](https://trade.skdatalabs.com/docs)

<!-- SKDL_GLAMA_SERVER_BACKLINK_START -->
## Inspect & Test Online on Glama

[![SKArbitra MCP Server](https://glama.ai/mcp/servers/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template/badges/score.svg)](https://glama.ai/mcp/servers/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template)

Explore the verified **[SKArbitra MCP Server on Glama](https://glama.ai/mcp/servers/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template)** and **[Grade-A Remote Connector](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp)** (`100/100`) to browse tool schemas, audit quality scores, and test tools live in your browser via the Glama MCP Inspector before installing.
<!-- SKDL_GLAMA_SERVER_BACKLINK_END -->
