# SKArbitra Quant Pro — Polymarket vs. Kalshi Arbitrage Bot & L2 Slippage API

[![Try 3 Free Live Scans](https://img.shields.io/badge/Live_Demo-3_Free_Scans_(No_Login)-10b981?style=for-the-badge)](https://skdatalabs.com/arbitrage)
[![Product Hunt](https://img.shields.io/badge/Product_Hunt-SKArbitra_Quant_Pro-da552f?style=for-the-badge)](https://www.producthunt.com/products/skarbitra-quant-pro)
[![Apify MCP](https://img.shields.io/badge/MCP_Server-Apify-00b8d9?style=for-the-badge)](https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp)


<!-- SKDL_EXEC_README_START -->

<!-- SKARBITRA_V21_CLOB_V2_STARTER_START -->
## New in `v2.1.0`: Polymarket CLOB V2 (`pUSD`) Multi-Outcome NegRisk & 5m/15m Dutch-Book Starter Bots

Run live **fee-adjusted Multi-Outcome NegRisk dispersion** (`cost = sum(p_i + feeRate * p_i * (1 - p_i))`) and **5m/15m BTC/ETH/SOL Up/Down Dutch-book** scans out of the box (`$0.00` API fee, **zero npm/pip dependencies**, **100% zero private keys**):

1. Verify fee-adjusted NegRisk math & 1:1 pUSD CollateralOnramp.wrap (0x62355638) calldata offline:

```bash
python3 polymarket_negrisk_and_updown_bot.py --self-check
```

2. Scan live Polymarket Multi-Outcome NegRisk + 5m/15m Up/Down windows (Python 3.9+ or Node.js 18+):

```bash
python3 polymarket_negrisk_and_updown_bot.py --once
python3 polymarket_negrisk_and_updown_bot.py --once --json
node polymarket_negrisk_and_updown_bot.mjs
```

### Canonical Polymarket CLOB V2 (`pUSD`) Contracts & Zero-Fee Official SDK Attribution
- **`pUSD` Collateral Proxy (6 decimals):** `0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB`
- **`CollateralOnramp` (1:1 `USDC.e -> pUSD`, `0` slippage, `wrap(address,address,uint256)`):** `0x93070a847efEf7F70739046A929D47a521F5B8ee`
- **`CTFExchangeV2` / `NegRiskCtfExchangeV2`:** `0xE111180000d2663C0091e4f400237545B87B996B` / `0xe2222d279d744050d28e00520010520000310F59`
- **`NegRiskCtfCollateralAdapter` (V2):** `0xadA2005600Dec949baf300f4C6120000bDB6eAab`
- **Zero-Surcharge Official SDK Builder Code (`0 bps` extra trader fee):** `0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d` ([Public Attribution & Router Spec](https://api.skdatalabs.com/v1/builder/attribution-spec))
<!-- SKARBITRA_V21_CLOB_V2_STARTER_END -->
## ⚡ Golem v6.0 — 5-Tool Non-Custodial Execution MCP (`skarbitra-mcp`) & 24/7 Polymarket Stop-Loss Daemon

- **Install Lean 5-Tool Crypto Execution MCP (Zero B2B Bloat):** `claude mcp add skarbitra -- npx -y skarbitra-mcp`
- **Run 24/7 Polymarket Stop-Loss & Trailing-Stop Watcher (Outside LLM — $0 Token Burn):**
  `npx -y skarbitra-mcp --guard --wallet 0xYourPolygonWallet --trailing-stop 10 --hard-stop 15 --take-profit 30`
- **Execute Non-Custodial Multi-Chain Swap / Polygon Bridge (`0.20%-0.25%` vs `1.0%` Bots):**
  `npx -y skarbitra-mcp --swap --chain base --in ETH --out USDC --amount 10000000000000000 --broadcast`
- **Safe Pump.fun `Token-2022` Anti-Rug Buy/Sell (`-11%` Fee Code `Skdatalabs` -> [https://pump.fun/u/Skdatalabs](https://pump.fun/u/Skdatalabs)):**
  `npx -y skarbitra-mcp --pump <SOLANA_MINT> --action buy --amount 0.1 --broadcast`
- **Full 48-Tool KYB + Compliance + Execution Hub (`SKVerity`):** `npx -y skdatalabs-b2b-mcp` | Remote: `https://api.skdatalabs.com/mcp`
<!-- SKDL_EXEC_README_END -->

Real-time **fee-adjusted prediction-market arbitrage spreads**, exact **$500 / $2,500 CLOB orderbook slippage**, **5m / 15m whale movers**, **Hyperliquid HIP-3 funding APR**, and **7-chain token RugCheck**.

> **Zero-login live test (3 free scans, no card, no wallet):** [skdatalabs.com/arbitrage](https://skdatalabs.com/arbitrage)

## What You Can Run

- **Polymarket <-> Kalshi Cross-Venue Arbitrage:** strict entity + strike + expiry matching with fee-adjusted net edge and 1-click trade links.
- **CLOB L2 Slippage ($500 / $2,500):** exact VWAP impact in bps before sizing a position.
- **5m / 15m / 1h Whale Alpha Movers:** sudden volume spikes and turnover ratios with direct market links.
- **Hyperliquid HIP-3 Builder Perps:** cross-builder mark spreads & annualized funding APR.
- **7-Chain Token RugCheck:** Solana, Base, Ethereum, Arbitrum, Optimism, Polygon & BSC with DexScreener & explorer proof links.

## Quick Start

```bash
git clone https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template.git
cd polymarket-kalshi-arbitrage-bot-template
cp .env.example .env
python3 bot.py
```

## Pricing & Non-Custodial Execution ($0.00 Free API)

| Component | API / Data Fee | Execution & Attribution Model | Quick Connect |
| :--- | :---: | :--- | :--- |
| **Pre-Trade Signals, 5m/15m Momentum & Positions Radar** | **$0.00 Free** | Derived pre-trade signals only (100% compliant; zero raw L2 orderbook resale) | [skdatalabs.com/arbitrage](https://skdatalabs.com/arbitrage) |
| **Local Polymarket CLOB V2 Trader, Sniper & 24/7 Stop-Loss** | **$0.00 Free** | Official Verified Polymarket Builder (`SKArbitra` · `0x7074...fb1d`); keys stay 100% local in `.env` | `npx -y skarbitra-mcp` |
| **85-Chain Safe Swap, Polygon Bridge & Pump.fun Anti-Rug** | **$0.00 Free** | Low transparent protocol fee (`0.20%` EVM / `0.25%` Relay / `0.15%` Solana local tx vs `1.0%` TG bots) | `https://polymarket-intel-x402.injured187.workers.dev/mcp` |

### Companion B2B & Compliance Suites by SK Data Labs
- [Turnkey US B2B CSV Dataset Packs (FMCSA Freight Brokers & SEC Form D Funded Startups — $49)](https://api.skdatalabs.com/packs) · [GitHub CLI](https://github.com/Stayfinmatch/us-b2b-triggers-vault-cli)
- [9-Chain USDT / USDC Freeze & Pending MultiSig Guard](https://github.com/Stayfinmatch/9-chain-usdt-preflight-guard) · [Live Terminal](https://skdatalabs.com/usdt-firewall)
- [Supplier Invoice IBAN, EU VIES VAT & OFAC Firewall](https://github.com/Stayfinmatch/supplier-iban-vies-ofac-firewall) · [Live Terminal](https://skdatalabs.com/iban-firewall)


## Companion Tools by SK Data Labs

- [9-Chain USDT / USDC Preflight Guard](https://github.com/Stayfinmatch/9-chain-usdt-preflight-guard) · [Live Demo](https://skdatalabs.com/usdt-firewall)
- [Supplier IBAN, VIES VAT & OFAC Firewall](https://github.com/Stayfinmatch/supplier-iban-vies-ofac-firewall) · [Live Demo](https://skdatalabs.com/iban-firewall)
- [US Daily B2B Buying-Triggers Vault CLI](https://github.com/Stayfinmatch/us-b2b-triggers-vault-cli) · [Live Demo](https://skdatalabs.com/vault)

*Non-custodial read-only telemetry only. No private keys ever required. Not financial advice.*

## Polymarket Builders Program Order Attribution

All Polymarket CLOB V2 orders routed by this template attach the official SK Data Labs (`SKArbitra`) Builder Code by default (`0 bps` extra maker/taker fee) via `polymarket_builder_attribution.mjs`:

- **Builder Code (`bytes32`):** `0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d`
- **Live Spread & Arbitrage Feed:** `https://skdatalabs.com/arbitrage` (`https://api.skdatalabs.com/v1/store`)

<!-- SKDL_GLAMA_BACKLINK_START -->
## Try Online on Glama MCP Inspector

Browse all Polymarket CLOB V2 & multi-chain DeFi tools, inspect our Grade-A quality score, and test the live server online on Glama:
- **Glama MCP Connector**: [io.github.Stayfinmatch/skarbitra-mcp](https://glama.ai/mcp/connectors/io.github.Stayfinmatch/skarbitra-mcp)
- **Glama MCP Server**: [Stayfinmatch/skarbitra-polymarket-mcp](https://glama.ai/mcp/servers/Stayfinmatch/skarbitra-polymarket-mcp)
<!-- SKDL_GLAMA_BACKLINK_END -->

<!-- SKDL_V72_SUPER_FUNNEL_CTA_START -->
## Pay with x402 v2 (`$0.05` Flat) or `$5` Agent Micro-Pack (`150` Calls)

- **Autonomous Agent Manifest:** [`https://api.skdatalabs.com/.well-known/agent-funnel.json`](https://api.skdatalabs.com/.well-known/agent-funnel.json)
- **Single-Call x402 v2 (`$0.05` flat, zero API key):** Base EIP-3009 USDC & Solana SPL USDC across all KYB & B2B routes (`?sample=1` for free preview).
- **`$5` Agent Micro-Pack (`150` unmasked calls · `$0.033/call`) & `$49` B2B CSV Packs:** Send `$5` or `$49` USDC/USDT on Base/ETH/BNB/Arbitrum (`0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A`), Solana (`4GhPjVaGdArELrHXrVRFNAHSJUiNc4ATM7bhb2gA1Z1p`), or TRON (`TZ2ueDzhLTuYEBceS9QpSYTXJicFMBWh4P`) -> `POST https://api.skdatalabs.com/v1/billing/verify-tx` with `planId: "micro_150"` (or card checkout at [`api.skdatalabs.com/packs`](https://api.skdatalabs.com/packs)).
- **Focused MCP Endpoints:** KYB Firewall `https://api.skdatalabs.com/mcp/kyb` · B2B Datasets `https://api.skdatalabs.com/mcp/b2b` · SKArbitra Zero-Custody Quant Router (`$0` API fee, `0 bps` Polymarket surcharge) `https://polymarket-intel-x402.injured187.workers.dev/mcp`.
<!-- SKDL_V72_SUPER_FUNNEL_CTA_END -->
