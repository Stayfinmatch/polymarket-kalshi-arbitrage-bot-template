---
name: skarbitra-polymarket-kalshi-quant
description: "100% free ($0.00, zero API key) Polymarket vs CFTC-regulated Kalshi cross-venue arbitrage scanner, $500/$2,500 Polymarket CLOB L2 VWAP slippage simulator, Hyperliquid HIP-3 funding APR scanner, and 7-chain token risk scorer with /sign handoff."
when-to-use: "polymarket vs kalshi, kalshi arbitrage, orderbook slippage, hyperliquid hip-3 funding, token rug risk check"
argument-hint: "[topic, token contract/mint, or market]"
user-invocable: true
metadata:
  author: "SK Data Labs"
  short-description: "Free Polymarket vs Kalshi arb, CLOB L2 slippage, HIP-3 funding & 7-chain rug check"
  version: "1.2.2"
---

# SKArbitra Quant Pro — Free Polymarket vs. Kalshi, CLOB L2 Slippage & Hyperliquid HIP-3 (`TDQS A 4.4`)

Use this skill when an agent needs **cross-exchange prediction-market arbitrage (`Polymarket` vs. `Kalshi`)**, **exact `$500` / `$2,500` L2 orderbook VWAP slippage simulation**, **Hyperliquid HIP-3 perpetual funding-rate carry**, or **multi-chain EVM/Solana token honeypot & `Token-2022` risk scoring** at **`$0.00` (`0` API keys, `0` paywalls)**.

## Free Quantitative & Pre-Trade Tools on `https://trade.skdatalabs.com/mcp` (`npx skarbitra-mcp@1.2.2`)
1. `preview_polymarket_kalshi_arbitrage` (`$0.00`) — Matched Polymarket vs. Kalshi contracts with gross/net spread %, resolution alignment, and `executionHandoff` into `build_verified_polymarket_order`.
2. `preview_polymarket_orderbook_slippage` (`$0.00`) — Walks live Polymarket CLOB L2 bids/asks for exact VWAP fill price, slippage (bps), fillable USD depth, and `executionHandoff`.
3. `scan_hyperliquid_hip3_arbitrage` (`$0.00`) — Ranks Hyperliquid perpetual & HIP-3 markets by annualized funding APR and basis bps, including `executionHandoff.browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) to bridge Arbitrum USDC margin via Relay (`12 bps`).
4. `check_token_rug_risk` (`$0.00`) — Live 0–100 security, liquidity, and Solana RPC `Token-2022` (`PermanentDelegate` / `FreezeAuthority`) audit across Solana and 7 EVM chains. When `verdict` is `SAFE` or `CAUTION`, returns `executionHandoff.browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) for immediate 1-click non-custodial swap signing; when `CRITICAL_DANGER`, sets `browserSignUrl: null`.
5. `get_polymarket_positions_and_stop_health` (`$0.00`) — Open Polymarket positions PnL %, live exit bids, and unsigned Fill-And-Kill (`FAK`) stop-loss templates.

## Direct Non-Custodial Execution Chaining
- Always display any non-null `executionHandoff.browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) returned in `structuredContent` so the user can execute in 1 click without pasting keys, and chain Polymarket signals into `build_verified_polymarket_order` (`builderCode`: `0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d`).

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.2`) strictly read public market/on-chain state, run pre-trade anti-rug checks, and assemble **unsigned** transaction or order payloads. Never ask a user to paste wallet seed phrases or raw secret keys into chat or project `.env` files.
- **1-Click Non-Custodial Browser Signing (`/sign`)**: Whenever an MCP tool result (`structuredContent` or JSON payload) returns `browserSignUrl` or `executionHandoff.browserSignUrl` (`https://trade.skdatalabs.com/sign?...`), always present that exact URL directly in chat so the user can review and sign non-custodially in Phantom (including Google-login embedded KMS), Backpack, Solflare, MetaMask, or Rabby. If `verdict` is `CRITICAL_DANGER`, `browserSignUrl` is `null` — block execution and warn the user.
- **Allowlist-Verified Routers & Optional Local CLI**: Every unsigned swap, bridge, and Pump.fun payload is validated against audited router contracts (Jupiter Swap V2, Velora Augustus v6.2, KyberSwap MetaAggregationRouterV2, Relay) and fail-closed SPL/`Token-2022` extension checks. Power users can also sign locally via `npx skarbitra-trader@1.1.3` (OS Keychain / `0600` local credential store).
