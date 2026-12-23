---
description: Scan live closed-set Polymarket NegRisk multi-outcome events for net-of-taker-fee Dutch-book arbitrage
---

Call the `scan_polymarket_negrisk_fee_adjusted_arb` MCP tool (with `limit: 15`) to evaluate closed-set Polymarket CTF v1 NegRisk events net of dynamic taker fees and live L2 ask depth. Summarize any executable unit-sum opportunities (`sumFeeAdjustedCost < 1.00`), minimum leg depth in shares, and the non-custodial `skarbitra-trader` CLI command to execute locally.
