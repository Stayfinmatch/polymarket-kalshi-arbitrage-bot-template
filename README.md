# SKArbitra — Non-Custodial Polymarket CLOB V2 (`pUSD`), Solana Jupiter V2 / Pump.fun & Multi-Chain Execution MCP (`v8.6.0` / `skarbitra-mcp@1.2.3`)

[![Glama Grade A](https://glama.ai/mcp/servers/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template/badges/score.svg)](https://glama.ai/mcp/servers/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template)
[![TDQS A 4.4](https://tdqs.dev/reports/q3hucz380o/badge.svg)](https://tdqs.dev/reports/q3hucz380o)
[![npm skarbitra-mcp](https://img.shields.io/npm/v/skarbitra-mcp?color=0ea5e9&label=skarbitra-mcp)](https://www.npmjs.com/package/skarbitra-mcp)
[![Base ERC-8004 #1234420](https://img.shields.io/badge/Base_ERC--8004-%231234420-10b981)](https://8004scan.io/agents/base/1234420)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Zero Private Keys · Zero Runtime NPM Dependencies · `$0.00` Free MCP & REST · Direct Browser `/sign` & Local Official-SDK CLI**

**SKArbitra** (`https://trade.skdatalabs.com`) is a two-plane non-custodial market intelligence and execution engine built for **Polymarket CLOB V2 (`pUSD`)**, **Solana (`Jupiter Swap V2` & `Pump.fun / PumpSwap`)**, and **7 EVM Chains (`Velora Augustus v6.2`, `KyberSwap MetaAggregationRouterV2`, `Relay Depository V2`)**. Every MCP tool and REST endpoint is **`$0.00` free** and **never** touches, accepts, or stores a private key:

1. **Plane 1 — Zero-Key Intelligence & Unsigned Builder (`https://trade.skdatalabs.com/mcp` & `skarbitra-mcp@1.2.3`)**: 13 TDQS Grade-A (`A 4.4`, `0` errors / `0` warnings) MCP tools scan closed-set NegRisk Dutch books net of venue + builder taker fees, simulate L2 orderbook VWAP slippage, audit SPL `Token-2022` `PermanentDelegate` / `FreezeAuthority` rug hooks, verify Relay depository EIP-712 `orderId` + solver signatures server-side, and return a one-click `browserSignUrl` (`https://trade.skdatalabs.com/sign?...`).
2. **Plane 2A — Non-Custodial Browser Approval Terminal (`https://trade.skdatalabs.com/sign`)**: Review live quotes, edit position size (`25% / 50% / MAX`), verify router/exchange contracts, and sign directly inside **Phantom / Solflare** (Solana) or **MetaMask / Rabby / Coinbase Wallet** (Polymarket CLOB V2 & EVM/Relay) — zero CLI install, zero server secrets.
3. **Plane 2B — Local Official-SDK Automation CLI ([`skarbitra-trader@1.1.3`](https://www.npmjs.com/package/skarbitra-trader))**: Optional isolated local CLI & TypeScript SDK for 24/7 VPS bots (`auto-arb`, `poly-order`, `jup-swap`, `pump-trade`, `relay-bridge`) signing strictly from your OS Keychain or `chmod 0600` local store.

## Transparent Fee & On-Chain Security Schedule

All 13 MCP tools and all REST endpoints charge **`$0.00` API fees**. SKArbitra earns exclusively through transparent, atomic on-chain venue attribution only when a user-signed trade settles:

| Venue / Rail | Verified On-Chain Contract / Protocol | SKArbitra Fee | Security & Execution Guarantee |
| :--- | :--- | :--- | :--- |
| **Polymarket CLOB V2 (`pUSD`, Polygon `137`)** | `CTFExchangeV2` `0xE111180000d2663C0091e4f400237545B87B996B`, `NegRiskCtfExchangeV2` `0xe2222d279d744050d28e00520010520000310F59` | **`25 bps` (`0.25%`) taker / `5 bps` (`0.05%`) maker** | Signed directly in browser (`@polymarket/clob-client-v2@1.3.2`) to `clob.polymarket.com` with `builderCode` `0x7074...fb1d` (`0` server secrets). Sizing & `negrisk-arb` math include `25 bps` upfront. |
| **Solana DEX & Launchpads (`Jupiter V2`, `Pump.fun`, `PumpSwap`)** | Jupiter `/swap/v2/build`, Pump.fun Bonding Curve & PumpSwap AMM | **`15 bps` (`0.15%`)** (85% below 100 bps sniper bots) | Multi-RPC `Token-2022` `PermanentDelegate` & `FreezeAuthority` block + pre-sign `simulateTransaction` + `0`-ALT `<= 1020B` static v0 packet for Phantom KMS compatibility. |
| **7-Chain Same-Chain EVM DEX Swaps** | `Velora Augustus v6.2` `0x6a000f20005980200259b80c5102003040001068`, `KyberSwap v2` `0x6131b5fae19ea4f9d964eac0408e4408b66337b5` | **`8 bps` (`0.08%`)** | Hardcoded router bytecode allowlist + exact-amount ERC-20 `approve` receipt confirmation before swap broadcast. |
| **Cross-Chain EVM Bridges (`Relay Protocol V2`)** | `RelayDepository` `0x4cd00e387622c35bddb9b4c962c136462338bc31` (Solver `0xf70da97812cb96acdf810712aa562db8dfa3dbef`) | **`12 bps` (`0.12%`)** | Server recomputes EIP-712 `orderId`, recovers solver `secp256k1` signature, and verifies `depositErc20`/`depositNative` recipient & deadline fail-closed. |
| **Polygon Polymarket Collateral Onramp (`Relay -> pUSD`)** | `RelayDepository` `0x4cd0...bc31` + `CollateralOnramp` `0x93070a847efEf7F70739046A929D47a521F5B8ee` | **`0 bps` (`0.00%`) up to `$25,000`** (`12 bps` above `$25,000`) | Zero SKArbitra bridge fee up to `$25,000` into Polygon `USDC.e` + 1:1 `CollateralOnramp.wrap(asset,to,amount)` into `pUSD` (`0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB`). |

## Step-by-Step Quickstart for All 4 Client Types

### 1. AI Chat & IDE Agents (Zero Code, Zero API Keys — 30 Seconds)

Connect directly to the hosted Streamable-HTTP MCP server (`https://trade.skdatalabs.com/mcp`) or via the zero-dependency npm stdio bridge (`skarbitra-mcp@1.2.3`, Node.js `>= 18`):

**Claude Code CLI:**

```bash
claude mcp add --transport http skarbitra https://trade.skdatalabs.com/mcp
```

**Or via zero-dependency local stdio proxy (protocolVersion 2025-06-18)::**

```bash
claude mcp add skarbitra-stdio -- npx -y skarbitra-mcp@1.2.3
```

**Cursor / Claude Desktop / Windsurf / Cline (`mcp.json` / `claude_desktop_config.json`):**

```json
{
  "mcpServers": {
    "skarbitra": {
      "command": "npx",
      "args": ["-y", "skarbitra-mcp@1.2.3"]
    }
  }
}
```

**OpenAI Codex CLI (`~/.codex/config.toml`):**

```toml
[mcp_servers.skarbitra]
url = "https://trade.skdatalabs.com/mcp"
```

**End-to-End Chat -> Wallet Signing Workflow:**
1. Ask your AI assistant: *"Scan live Polymarket NegRisk arbitrage and top 24h movers"* or *"Audit Solana token `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` and prepare a 0.1 SOL swap"*.
2. Every discovery and builder tool returns a pre-filled **`browserSignUrl`** (`https://trade.skdatalabs.com/sign?...`).
3. Click **`browserSignUrl`**, adjust your trade size (`25% / 50% / MAX`), and approve directly inside **Phantom / Solflare** or **MetaMask / Rabby**.

### 2. Browser Discretionary Traders (`/sign` Non-Custodial Terminal)

Open `https://trade.skdatalabs.com/sign` directly in any desktop browser with Phantom, Solflare, MetaMask, or Rabby:

- **Tab 1 — `Solana Swap` (`?chain=solana&in=SOL&out=USDC&amount=100000000`)**:
  1. Inspects the target SPL / `Token-2022` mint across multiple RPCs (blocks `PermanentDelegate` and active honeypot `FreezeAuthority` before wallet prompt).
  2. Click **Connect Phantom / Solflare & Simulate**: builds an atomic `0`-ALT `VersionedTransaction` (`<= 1020` bytes) with `15 bps` native Jupiter `platformFeeBps`, runs `simulateTransaction(sigVerify: false)` on-chain, starts a live 34-second blockhash TTL timer, and polls `/v1/solana/tx-status` until Mainnet confirmation.
- **Tab 2 — `EVM / Relay Bridge` (`?chain=base&toChain=polygon&in=USDC&out=USDC.E&amount=50000000`)**:
  1. Previews live expected output without generating calldata until your wallet connects.
  2. Click **Connect MetaMask / Rabby & Review**: server cryptographically verifies `RelayDepository` `orderId` + pinned solver signature (`0 bps` up to `$25,000` on Polygon Polymarket deposits; `12 bps` standard bridges; `8 bps` same-chain Velora/KyberSwap), confirms exact ERC-20 `approve` receipt on-chain, and prompts the deposit/swap.
- **Tab 3 — `Polymarket CLOB V2` (`?venue=polymarket&query=bitcoin&outcome=YES&side=BUY&price=0.50&size=25`)**:
  1. Click **Connect MetaMask / Rabby & Check Polygon Readiness**: calls `GET /v1/polymarket/discover-wallet?eoa=0x...` to auto-discover your funded **`Direct Polygon EOA (0)`**, **`Polymarket Custom Proxy (1)`**, or **`Polymarket Gnosis Safe (2)`** and checks all 15 Polygon `pUSD` (`0xC011...2DFB`) and `ConditionalTokens` (`0x4D97...6045`) allowances.
  2. For **`Direct Polygon EOA (signatureType = 0)`**, use **1-Click Wrap USDC.e -> pUSD** (`CollateralOnramp.wrap` `0x62355638`) and **Approve pUSD & CTF V2** right in the page. *(Note: 1-click browser `Wrap / Approve` sends direct EOA transactions and therefore applies to `signatureType = 0`; for `Gnosis Safe (2)` or `Poly Proxy (1)`, complete one-time collateral wrap/approvals in `polymarket.com` / Safe App or via `skarbitra-trader poly-onboard`, then sign orders in `/sign` with your owner EOA.)*
  3. Size your `BUY` (from `pUSD` net of `25 bps` builder fee) or `SELL` (from live ERC-1155 `CTF.balanceOf` outcome shares), derive an ephemeral in-tab CLOB API key via EIP-712 `ClobAuth` (kept exclusively in browser tab memory), and post your signed EIP-712 order directly to `https://clob.polymarket.com`.

### 3. Algorithmic Traders & 24/7 Automated Bots (`skarbitra-trader@1.1.3`)

For headless VPS execution, 24/7 `OrderType.FOK` NegRisk basket arbitrage, or Jito MEV-tipped Solana execution, pair `skarbitra-mcp@1.2.3` with the isolated local CLI [`skarbitra-trader@1.1.3`](https://github.com/Stayfinmatch/skarbitra-trader-cli) (every command runs in **local dry-run mode by default** until `--broadcast` is appended):

**1. Verify environment & read-only Polymarket auto-wallet discovery:**

```bash
npx -y skarbitra-trader@1.1.3 doctor
npx -y skarbitra-trader@1.1.3 poly-onboard
```

**2. Preview & place a Polymarket CLOB V2 order (25 bps taker / 5 bps maker builder attribution):**

```bash
npx -y skarbitra-trader@1.1.3 poly-order --query bitcoin --side BUY --price 0.45 --size 10
```

**3. Run 1 dry-run cycle of the closed-set NegRisk Dutch-book auto-arbitrage engine:**

```bash
npx -y skarbitra-trader@1.1.3 auto-arb --max-cycles 1
```

**4. Simulate a Solana 0.1 SOL -> USDC swap via Jupiter V2 Metis (/swap/v2/build) with Jito tip:**

```bash
npx -y skarbitra-trader@1.1.3 jup-swap --input-mint So11111111111111111111111111111111111111112 --output-mint EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v --amount 100000000 --slippage-bps 100 --jito-tip-lamports 10000
```

**5. Simulate a verified Base USDC -> Polygon USDC.e Polymarket collateral bridge (0 bps <= $25,000):**

```bash
npx -y skarbitra-trader@1.1.3 relay-bridge --from-chain 8453 --to-chain 137 --token-in 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 --amount 50000000 --poly-deposit
```

### 4. Quant Engineers, Agent Frameworks & Direct REST / OpenAPI `8.6.0`

Integrate directly over stateless HTTPS JSON (`$0.00` free, no API key required, CORS `*`) or via our companion zero-dependency packages:

**Live fee-adjusted NegRisk arbitrage (includes market fee + 25 bps builder taker fee):**

```bash
curl -fsSL "https://trade.skdatalabs.com/v1/polymarket/negrisk-arb?limit=10"
```

**Auto-discover Polygon EOA / Poly Proxy / Gnosis Safe funder & 15 CLOB V2 allowances:**

```bash
curl -fsSL "https://trade.skdatalabs.com/v1/polymarket/discover-wallet?eoa=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
```

**Build unsigned Polymarket CLOB V2 order + browserSignUrl + fee-inclusive pUSD collateral sizing:**

```bash
curl -fsSL "https://trade.skdatalabs.com/v1/polymarket/build-order?query=bitcoin&outcome=YES&side=BUY&price=0.50&size=25"
```

**Pre-simulated 0-ALT Solana Jupiter V2 swap quote & browserSignUrl:**

```bash
curl -fsSL "https://trade.skdatalabs.com/v1/solana/build-tx?in=SOL&out=USDC&amount=100000000&slippageBps=100"
```

**Full OpenAPI 3.1 specification & LLM discovery manifest:**

```bash
curl -fsSL "https://trade.skdatalabs.com/openapi.json"
curl -fsSL "https://trade.skdatalabs.com/llms.txt"
```

- **Solana Agent Preflight Firewall**: [`solana-agent-preflight-guard@1.3.4`](https://www.npmjs.com/package/solana-agent-preflight-guard) — zero-dependency SPL / `Token-2022` TLV parser (`PermanentDelegate`, `DefaultFrozen`), vanity address-poisoning detector, and `skarbitraSignUrl` safe swap handoff.
- **ElizaOS Agent Plugin**: [`plugin-skarbitra@1.1.2`](https://www.npmjs.com/package/plugin-skarbitra) — zero-dependency ElizaOS plugin verifying `unsignedTransaction.to` and `RelayDepository` `steps[]` against hardcoded router allowlists before returning `/sign` links.

## Complete 13 TDQS Grade-A MCP Tools Catalog (`$0.00` API Fee)

| Tool Name | Venue / Scope | Output & Execution Handoff |
| :--- | :--- | :--- |
| `build_verified_polymarket_order` | Polymarket CLOB V2 (`pUSD`) | Unsigned EIP-712 order (`signatureType=0/2`), `25/5 bps` collateral math, `browserSignUrl` (`/sign?venue=polymarket`), `zeroFeePolygonDepositSignUrl`. |
| `diagnose_polymarket_clob_v2_readiness` | Polygon (`chainId: 137`) | 15-call Polygon RPC audit of `POL`, `pUSD`, `USDC.e`, `Native USDC`, `MAX_UINT256` `pUSD` allowances & ERC-1155 `isApprovedForAll` + unsigned `wrap`/`approve` calldata. |
| `verify_polymarket_live_builder_status` | Polymarket CLOB Registry | Live `clob.polymarket.com/fees/builder-fees/0x7074...fb1d` check (`5 bps` maker / `25 bps` taker, honest fallback). |
| `get_polymarket_positions_and_stop_health` | Polymarket Portfolio | Open positions PnL %, live L2 exit bid check, stop-loss / take-profit verdicts, and FAK SELL `browserSignUrl`. |
| `scan_polymarket_negrisk_fee_adjusted_arb` | Polymarket NegRisk (`CTF v1`) | Closed-set multi-outcome unit-sum Dutch-book scanner net of category market fees + `25 bps` builder taker fee. |
| `scan_polymarket_5m_15m_updown_momentum` | Polymarket 5m/15m Crypto | BTC/ETH/SOL/XRP 1m Coinbase spot velocity vs 5m/15m binary Up/Down asks + `browserSignUrl`. |
| `preview_polymarket_alpha_movers` | Polymarket Discovery | Top 24h volume & probability momentum contracts across politics, macro, crypto, and sports + `browserSignUrl`. |
| `preview_polymarket_orderbook_slippage` | Polymarket CLOB L2 | Exact L2 orderbook sweep computing VWAP fill price, price impact bps, depth coverage + `browserSignUrl`. |
| `preview_polymarket_kalshi_arbitrage` | Polymarket vs Kalshi | Cross-venue prediction-market spread matcher with optimal hedge leg & `browserSignUrl`. |
| `build_safe_pumpfun_trade` | Solana Pump.fun / PumpSwap | Multi-RPC `Token-2022` `PermanentDelegate` & `FreezeAuthority` firewall + unsigned base64 tx + `browserSignUrl` (`15 bps`). |
| `build_safe_multichain_swap_or_bridge` | Solana + 7 EVM Chains | Allowlisted Jupiter V2 (`15 bps`), Velora v6.2 / KyberSwap v2 (`8 bps`), and server-verified Relay Depository V2 (`12 bps`; `0 bps <= $25k` Polygon) + `browserSignUrl`. |
| `check_token_rug_risk` | Solana & 7 EVM Chains | Standalone 0-100 contract/mint rug-risk score, `Token-2022` extension audit, LP/holder flags + `browserSignUrl` on safe tokens. |
| `scan_hyperliquid_hip3_arbitrage` | Hyperliquid Perps & HIP-3 | Annualized funding-rate & mark/oracle basis scanner + Arbitrum USDC Relay margin bridge `browserSignUrl`. |

## License

MIT (`LICENSE`) — SK Data Labs (`https://skdatalabs.com` · `https://trade.skdatalabs.com/docs`).
