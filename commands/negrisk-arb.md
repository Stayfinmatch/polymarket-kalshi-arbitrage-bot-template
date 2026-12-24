---
name: negrisk-arb
description: Scan live closed-set Polymarket NegRisk multi-outcome events for net-of-taker-fee Dutch-book arbitrage
---

Call `scan_polymarket_negrisk_fee_adjusted_arb` (`limit: 15`) to evaluate closed-set Polymarket CTF v1 NegRisk events net of dynamic taker fees and live L2 ask depth. Report executable unit-sum opportunities (`sumFeeAdjustedCost < 1.00`), minimum leg depth, and chain into `build_verified_polymarket_order` or local `npx skarbitra-trader@1.1.3 negrisk-arb --dry-run`.
