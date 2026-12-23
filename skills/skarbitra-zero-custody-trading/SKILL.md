---
name: skarbitra-zero-custody-trading
description: Trade Polymarket CLOB V2 (pUSD), scan net-of-fee NegRisk Dutch-book arbitrage, audit Pump.fun Token-2022 rug traps, and build allowlisted multi-chain DEX swaps without exposing secret keys to LLM context.
---

# SKArbitra Two-Tier Zero-Key Trading Workflow

1. **Discovery & Arbitrage ($0.00 FREE)**:
   - Multi-outcome Polymarket Dutch books: call `scan_polymarket_negrisk_fee_adjusted_arb`.
   - 5m/15m BTC/ETH/SOL/XRP spot-lag windows: call `scan_polymarket_5m_15m_updown_momentum`.
   - Broad 24h market discovery: call `preview_polymarket_alpha_movers`.
2. **Pre-Flight Readiness ($0.00 FREE)**:
   - Before placing Polymarket CLOB V2 orders, call `diagnose_polymarket_clob_v2_readiness` on the trader's Polygon `0x...` address.
3. **Unsigned Payload Construction ($0.00 FREE, 0 Secret Keys)**:
   - Polymarket CLOB V2 (`pUSD`, `0 bps` extra builder fee): call `build_verified_polymarket_order`.
   - Solana / Pump.fun anti-rug trade: call `build_safe_pumpfun_trade`.
   - Same-chain DEX or cross-chain Relay bridge: call `build_safe_multichain_swap_or_bridge`.
4. **Local Official-SDK Signing (`skarbitra-trader`)**:
   - Never ask the user to paste secret keys into chat or `.env`. Direct local execution through `npx -y skarbitra-trader` (macOS Keychain / Linux `0600` credential store).
