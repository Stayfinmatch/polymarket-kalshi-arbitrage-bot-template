---
name: skarbitra-polymarket-kalshi-quant
description: "Compare live Polymarket vs CFTC-regulated Kalshi cross-venue arbitrage spreads, simulate $500/$2,500 Polymarket CLOB L2 VWAP slippage, audit Kalshi Fed/CPI macro pricing, and scan Hyperliquid HIP-3 funding APR spreads."
metadata:
  openclaw:
    category: finance
    requires:
      bins:
        - npx
---

# SKArbitra Quant Pro — Polymarket vs. Kalshi, CLOB L2 Slippage & Hyperliquid HIP-3 (`TDQS A 4.4`)

Use this skill when an agent needs **cross-exchange prediction-market arbitrage (`Polymarket` vs. `Kalshi`)**, **exact `$500` / `$2,500` L2 orderbook VWAP slippage simulation before sizing an order**, **Kalshi Fed/FOMC/CPI macro probability curves**, **Hyperliquid HIP-3 perpetual funding-rate arbitrage**, or **smart-money whale divergence signals**.

## 5 Quantitative Intelligence Tools on `https://trade.skdatalabs.com/mcp` (`npx skarbitra-mcp@1.2.2`)
1. `get_top_polymarket_kalshi_arbitrage` — Matched Polymarket vs. Kalshi contracts with gross/net spread in bps, resolution-date alignment, and actionable leg directions.
2. `simulate_polymarket_l2_slippage` — Walks live Polymarket CLOB L2 bids/asks to compute exact VWAP fill price, price impact (bps), and depth exhaustion for `$500`, `$2,500`, or custom USD notionals.
3. `scan_kalshi_macro_fed_cpi_mispricing` — Audits regulated Kalshi FOMC rate-cut, CPI inflation, GDP, and payroll ladders for monotonicity violations and macro mispricings.
4. `scan_hyperliquid_hip3_funding_arb` — Ranks Hyperliquid perpetual & HIP-3 markets by annualized funding APR, open-interest skew, and delta-neutral carry yield (read-only quant intelligence).
5. `scan_whale_smart_money_divergence` — Detects high-conviction orderflow divergence vs. retail mid-price consensus on active prediction markets.

## Frictionless Access: `3` Free Calls/Day -> `$0.05 x402` or `$5` 500-Credit Pack
- **Zero-Signup Free Trial**: Every external IP receives **`3` free live full-payload calls per UTC day** automatically (`0` headers required).
- **Pay-Per-Call (`$0.05 USDC`)**: Autonomous `x402` micropayments on **Base** (`0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A`) or **Solana**.
- **Card / Apple Pay Starter Pack (`$5.00` for `500` calls = `$0.01`/call)**: `https://whop.com/checkout/plan_0hjWNvwQ5fXUV` — verify or activate inline via free MCP tool `check_or_activate_whop_credits`.

## Security & Permission Scope
- **Zero Custodial Access & Zero Chat Secrets**: The remote MCP (`https://trade.skdatalabs.com/mcp`) and stdio bridge (`skarbitra-mcp@1.2.2`) strictly read public market/on-chain state and assemble **unsigned** transaction or order payloads. Never ask a user to paste wallet seed phrases or raw secret keys into LLM chat or project `.env` files.
- **Allowlist-Verified Routers & Fail-Closed Preflight**: Every unsigned swap, bridge, and Pump.fun payload is validated against audited router contracts (Velora Augustus v6.2, KyberSwap MetaAggregationRouterV2, Jupiter Swap V2, Relay) and fail-closed SPL/`Token-2022` extension checks before returning calldata.
- **Optional Local Official-SDK Signing**: When local execution is requested, invoke `npx skarbitra-trader@1.1.3` on the user's machine (OS Keychain / `0600` local credential store using official `@polymarket/clob-client`, `viem`, and `@solana/web3.js`).
