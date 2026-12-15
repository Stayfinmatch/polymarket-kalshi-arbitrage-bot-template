# Polymarket vs Kalshi L2 Arbitrage & CLOB Slippage Scanner (`v2.0.0`)

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Security: Zero Private Keys](https://img.shields.io/badge/Security-Zero%20Private%20Keys%20(Read--Only)-brightgreen.svg)](bot.py)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B%20(Zero%20Deps)-blue.svg)](bot.py)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B%20ESM-green.svg)](bot.mjs)

Standalone, **read-only** **Python (`bot.py`)** and **Node.js ESM (`bot.mjs`)** market microstructure scanner for **fee-adjusted Polymarket vs. Kalshi binary contract arbitrage** and **Polymarket CLOB Level-2 (`$500` / `$2,500` USDC) VWAP execution slippage** — with optional Telegram/Discord webhook alerts.

> **Security & Architecture Guarantee (`v2.0.0`):**
> - **Zero Wallet Private Keys:** This repository is strictly a **read-only market data & orderbook scanner**. It **never** asks for, imports, or stores any wallet private key, seed phrase, or exchange trading secret.
> - **100% Free Standalone Local Engine Out-of-the-Box:** Runs directly against public `gamma-api.polymarket.com`, `clob.polymarket.com/book`, and `api.elections.kalshi.com/trade-api/v2` with **zero API keys** and **zero `pip`/`npm` dependencies**.

## Quickstart (5 Seconds — 100% Standalone Local Direct Mode)

```bash
git clone https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template.git
cd polymarket-kalshi-arbitrage-bot-template

# Run offline unit tests (contract-twin matcher + CLOB L2 VWAP math):
python3 bot.py --self-check

# Run a live direct scan against Polymarket CLOB L2 + Kalshi Trade API v2 (0 API keys needed):
python3 bot.py --once

# Or filter by macro topic (e.g. Fed rate decisions, recession, CPI, Bitcoin):
python3 bot.py --once --query fed

# Or walk live Polymarket CLOB L2 orderbooks in Node.js 18+:
node bot.mjs
```

## Why Naive Prediction-Market Arbitrage Scripts Fail in Production

1. **Mismatched Payout Structures & Expiry Windows:** Pairing a path-dependent barrier (*"Will BTC dip to $40,000 in December?"*) against a daily range bracket (*"BTC $39,000–$39,499.99 on Dec 18 at 5pm EST"*, `-B39250`) can lose on **both** legs. `score_contract_twin()` in `bot.py` enforces identical payout structure (`EXPIRY_BINARY` vs `RANGE_BUCKET` vs `PATH_BARRIER`), `<= 0.05%` exact strike equality, and `<= 36h` expiry timestamp alignment — and never labels cross-venue pairs risk-free (`isRiskFreeArb: False`).
2. **Venue Fee Friction (~2.2%):** Deducts a `2.2%` cross-venue execution/settlement fee buffer (`feeAdjustedNetEdgePct`) before flagging an opportunity.
3. **Thin CLOB Level-2 Orderbooks:** Walks every price level on `clob.polymarket.com/book` via `simulate_clob_vwap_buy()` to measure exact `$500` and `$2,500` market-buy VWAP slippage in basis points.

## Optional: Hosted Edge API & MCP Mode (For High-Frequency 24/7 Cron Bots)

Local direct polling (`--mode local`) is free and unlimited. If you run high-frequency 24/7 loops on serverless runners where downloading ~15MB of raw venue JSONs per cycle hits IP rate limits — or if you also need **Hyperliquid HIP-3 cross-builder perpetual funding spreads** and **7-chain Solana/EVM token honeypot checks** — `bot.py` optionally supports hosted **SKArbitra `v1.1.5`** (`<300ms` edge cache):

- **Flat-Rate REST (`API_MARKET_KEY`):** [API.market — Polymarket vs Kalshi, HIP-3 & RugCheck API](https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant)
- **Pay-Per-Event MCP / REST (`APIFY_TOKEN`):** [Apify Store — `skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp`](https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp)
- **Keyless Web3 x402 Inspection (`node x402_bazaar_bot.mjs`):** Inspects `.well-known/x402.json` routes for use with Coinbase's official `awal` enclave CLI (zero private keys in `.env`).

## License & Disclaimer

MIT License. Quantitative market microstructure telemetry for research and alerting only; does not constitute financial or trading advice. Always verify venue settlement rules before trading.
