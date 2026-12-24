---
name: pumpfun-guard
description: Audit a Solana Pump.fun or SPL Token-2022 mint for PermanentDelegate & FreezeAuthority traps and output a safe /sign link
---

Call `check_token_rug_risk` (with `chain: "solana"`) or `build_safe_pumpfun_trade` for `$ARGUMENTS`. Report the live Solana RPC `Token-2022` safety verdict (`PermanentDelegate`, `FreezeAuthority`, `MintAuthority`) first, and if safe, display the exact `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`) for 1-click non-custodial signing.
