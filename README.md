# Polymarket vs Kalshi L2 Arbitrage, CLOB Slippage & Hyperliquid HIP-3 Quant Bot Template

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20(Zero%20Deps)-blue.svg)](bot.py)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B%20ESM-green.svg)](bot.mjs)
[![MCP Ready](https://img.shields.io/badge/MCP-Claude%20%2F%20Cursor%20Ready-purple.svg)](.mcp.json)

Production-ready **Python (`bot.py`)** and **Node.js ESM (`bot.mjs`)** starter bot for polling **fee-adjusted Polymarket vs. Kalshi binary contract arbitrage**, verifying **Polymarket CLOB Level-2 (`$500` / `$2,500` USDC) VWAP execution slippage**, monitoring **Hyperliquid HIP-3 equity/pre-IPO perpetual funding dispersion** (`NVDA`, `TSLA`, `SP500`, `GOLD`, `MSTR`), and screening **7-chain Solana + EVM tokens for honeypots & top-10 holder concentration** — with built-in **Telegram** and **Discord** alerts.

> **Zero dependencies (`0` `pip install` / `0` `npm install` bloat):** Runs out-of-the-box in 5 seconds using native Python 3.9+ / Node.js 18+ standard libraries, Docker, or serverless **GitHub Actions Cron** (`$0/mo` VPS cost).

## Why Naive Prediction-Market Arbitrage Scripts Lose Money

Most open-source Polymarket/Kalshi scripts compare raw mid-prices and alert on "fake arbs" that lose capital on execution:
1. **Venue Fee Friction (~2.2%):** A `$0.988` combined YES+NO ask (`+1.2%` gross spread) is net-negative once Polymarket/Kalshi execution & settlement fees apply. This bot filters by **`feeAdjustedNetEdgePct`** after a `2.2%` fee buffer.
2. **Contract Resolution Divergence:** Different oracle deadlines or rule wording create `>25%` phantom spreads. Every pair is tagged with **`resolutionRuleRisk`** (`LOW`, `MEDIUM_VERIFY_ORACLE_RULES`, `HIGH_LIKELY_RULE_DIVERGENCE`) and strict semantic contract-twin scoring (`>= 0.58`).
3. **Thin CLOB Level-2 Orderbooks:** Mid-price spread means nothing if a `$500` or `$2,500` order walks 180 bps up the ask book. Before firing an alert, `bot.py` automatically runs a **Level-2 CLOB VWAP walk** (`slippage500UsdBps` & `slippage2500UsdBps`).

```mermaid
flowchart LR
    A["Poll Unified Quant API (20s TTL)"] --> B{"Verified Twin >= 0.58?"}
    B -- "Yes" --> C{"Fee-Adjusted Net Edge & Rule Risk Check"}
    C -- "Pass" --> D["Walk Live Polymarket CLOB L2 ($500 / $2,500 VWAP)"]
    D --> E["Deduplicated Telegram / Discord Alert + SHA-256 Proof"]
    A --> F["Hyperliquid HIP-3 Funding & OI Squeeze Scanner"]
    F --> E
```

## 5-Second Quickstart (Works Immediately Even Before Adding an API Key)

Clone the repository and run a live single-pass scan right now:

```bash
git clone https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template.git
cd polymarket-kalshi-arbitrage-bot-template

# Run 1 live scan immediately (uses built-in 6-call/day zero-auth preview if no API key is set yet)
python3 bot.py --once

# Or in Node.js 18+:
node bot.mjs --once
```

Check a token contract on **Solana, Base, Ethereum, Arbitrum, Optimism, Polygon, or BNB Chain** for honeypot bytecode, buy/sell taxes, and top-10 holder concentration:

```bash
python3 bot.py --check-token 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --chain base
```

## Unlock 24/7 Continuous Polling & Telegram / Discord Alerts

For continuous `--loop` polling (every 60s–15m) or GitHub Actions cron alerts, plug in **either** an **API.market** flat-rate key (recommended for predictable monthly polling) **or** an **Apify** Pay-Per-Event token:

| Polling Interval | Calls / Month (Arb + HIP-3) | Recommended API Tier | Where to Get Key (Instant Activation) |
| :--- | :---: | :--- | :--- |
| **Testing / Dev** | `30` calls / 7d | **Free Trial (`$0`)** | [API.market Quant API (`polymarket-kalshi-hip3-quant`)](https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant) |
| **Every 45–60 min** | `~1,000` / mo | **Starter (`$9/mo`)** | [API.market Starter Plan (`-40%` vs PAYG)](https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant) |
| **Every 10–15 min** | `~5,000` / mo | **Pro (`$29/mo`)** | [API.market Pro Plan (`-61%` vs PAYG)](https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant) |
| **Every 2–3 min (25 RPS)** | `~20,000` / mo | **Business (`$79/mo`)** | [API.market Business Plan (`$3.95 / 1K` calls)](https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant) |
| **On-Demand / Burst Agents** | Pay-Per-Event | **Apify Standby (`$1.20–$3.50 / 1K`)** | [Apify Store (`polymarket-kalshi-hyperliquid-rugcheck-mcp`)](https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp) |
| **Web3 Quants / AI Agents (Zero Signup)** | `$0.005–$0.02` `USDC` / call | **Coinbase `x402` Bazaar (Base Mainnet)** | [`polymarket-intel-x402` (`/.well-known/x402.json`)](https://polymarket-intel-x402.injured187.workers.dev/.well-known/x402.json) |

> **Rule of thumb:** If you run sporadic scans or an autonomous Base wallet agent with **zero registration / zero KYC**, pay per call via **Coinbase `x402` Bazaar (`$0.005–$0.02 USDC`)**. Once your bot polls every `2–15 minutes` (`5,000–20,000` calls/month), switching to **API.market Pro (`$29/mo` = `$0.0058/call`)** or **Business (`$79/mo` = `$0.00395/call`)** cuts your unit cost by **60%–80%**.

### Option C — Zero-Signup Base `USDC` via Coinbase `x402` Bazaar (No API Key Needed)

All 6 quant routes are live on **Base Mainnet (`eip155:8453` gasless EIP-3009 USDC)** and indexed in **Coinbase CDP `x402` Bazaar** (ERC-8004 Agent `#1234420`):

| Live `x402` Bazaar Endpoint (`https://polymarket-intel-x402.injured187.workers.dev`) | Price (Base `USDC`) | What It Returns |
| :--- | :---: | :--- |
| `GET /v1/prediction-markets/top-arb` | **`$0.005`** | Instant #1 highest-divergence Polymarket vs. Kalshi spread |
| `GET /v1/prediction-markets/arbitrage?minEdgePct=1.5` | **`$0.020`** | Full 30-pair Polymarket vs. Kalshi cross-venue arbitrage scan |
| `GET /v1/polymarket/orderbook-edge?query=bitcoin` | **`$0.010`** | Live Polymarket CLOB L2 bid/ask walls & `$500` / `$2,500` VWAP slippage |
| `GET /v1/polymarket/alpha-movers?sortBy=momentum24h&limit=10` | **`$0.010`** | Intraday Polymarket probability shifts & whale volume spikes |
| `GET /v1/hl/hip3-arbitrage?minSpreadBps=8` | **`$0.020`** | Hyperliquid HIP-3 cross-builder stock/pre-IPO mark & funding APR arbitrage |
| `GET /v1/crypto/token-risk?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&chain=base` | **`$0.015`** | Multi-engine EVM + Solana Token Honeypot & RugCheck verdict |

Call immediately from CLI with Coinbase `awal` or run [`x402_bazaar_bot.mjs`](x402_bazaar_bot.mjs) using `@x402/fetch`:

```bash
# 1-liner CLI call via Coinbase awal (0 signup, pays $0.005-$0.02 Base USDC):
npx awal@latest x402 pay "https://polymarket-intel-x402.injured187.workers.dev/v1/prediction-markets/arbitrage?minEdgePct=1.5"
npx awal@latest x402 pay "https://polymarket-intel-x402.injured187.workers.dev/v1/hl/hip3-arbitrage"

# Or run bot.py directly through Coinbase x402 Bazaar:
USE_X402_AWAL=1 python3 bot.py --once

# Or programmatic Node.js wallet bot (@x402/fetch + viem):
npm install @x402/fetch @x402/evm viem
EVM_PRIVATE_KEY="0x..." node x402_bazaar_bot.mjs
```

### Configure `.env` (or Environment Variables)

```bash
cp .env.example .env
export API_MARKET_KEY="your_api_market_key_here"
# Optional Telegram / Discord alert channels:
export TELEGRAM_BOT_TOKEN="123456789:ABCDEF..."
export TELEGRAM_CHAT_ID="-1001234567890"
export DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."

# Start 24/7 polling every 180 seconds:
python3 bot.py --loop --interval 180 --min-divergence 1.5 --hip3-min-bps 10
```

## Serverless `$0` Hosting via GitHub Actions

Don't want to manage a VPS?
1. Fork this repository on GitHub.
2. Go to **Settings -> Secrets and variables -> Actions** and add `API_MARKET_KEY` (or `APIFY_TOKEN`), `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID`.
3. Open `.github/workflows/arb_alert_cron.yml` -> click **Run workflow** (or uncomment the `schedule` cron block for automatic 15-minute scans).

## Connect Directly to Claude Code, Cursor, or OpenClaw (MCP)

This repository includes a ready-to-use [`.mcp.json`](.mcp.json) so your coding or trading agent can call `preview_polymarket_kalshi_arbitrage`, `preview_polymarket_orderbook_slippage`, `scan_hyperliquid_hip3_arbitrage`, `preview_polymarket_alpha_movers`, and `check_token_rug_risk` natively over Streamable-HTTP MCP.

> **Need pre-payment OFAC SDN sanctions, ISO-13616 IBAN MOD-97 & 9-Chain USDT/USDC smart-contract freeze protection** for your treasury wallet? Check out [SKVerity Payment Firewall API](https://api.market/store/sk-data-labs/skverity-payment-firewall) ([Apify MCP](https://apify.com/skdatalabs/skverity-payment-firewall-kyb-b2b-mcp)).

## Disclaimer

*Quantitative market microstructure and smart-contract technical telemetry only. Nothing in this repository or its upstream APIs constitutes financial, investment, legal, or trading advice. Automated trading carries risk of capital loss — always verify venue settlement rules, oracle definitions, and live orderbook depth before placing orders.*
