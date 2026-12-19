#!/usr/bin/env node
// SKArbitra MCP (v1.1.1) — Glama TDQS Grade-A 6-Tool Crypto Execution, 5m/15m Sniper & 24/7 Stop-Loss Server
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  executeSafeEvmOrCrossChainSwap,
  executeSafePumpFunOrSolanaTrade,
  executeVerifiedPolymarketOrder,
  loadLocalDotEnv,
  SKARBITRA_BUILDER_CODE,
} from "../src/local_signer.mjs";
import { readGuardState, writeGuardState, runSingleGuardSweep, getActiveGuardPid } from "../src/guard_daemon.mjs";
import { readSniperState, writeSniperState, runSingleSniperSweep, getActiveSniperPid } from "../src/sniper_daemon.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const GUARD_SCRIPT = join(__dirname, "..", "src", "guard_daemon.mjs");
const SNIPER_SCRIPT = join(__dirname, "..", "src", "sniper_daemon.mjs");
const API_BASE = process.env.SKDL_API_BASE || "https://api.skdatalabs.com";

const STD_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    ok: { type: "boolean", description: "True when quote or local broadcast succeeded without firewall block." },
    broadcasted: { type: "boolean", description: "True only when signed locally via local .env key and submitted on-chain." },
    mode: { type: "string", description: "Execution mode (dry_run_verified_quote or live on-chain broadcast)." },
  },
  required: ["ok"],
};

const TOOLS = [
  {
    name: "execute_multichain_swap",
    title: "Execute Multi-Chain Token Swap or Bridge",
    description:
      "Quote or locally sign and broadcast an anti-rug verified token swap or cross-chain bridge across Base, Arbitrum, Polygon, Ethereum, BNB, Optimism, Avalanche, and Solana ($0 API fee; 0.20% EVM / 0.25% Relay protocol fee; stateless quote unless broadcast=true with local .env key). Use when swapping ERC-20/native tokens on EVM or bridging liquidity across chains. Do NOT use for Pump.fun bonding-curve meme launches (call execute_pumpfun_trade instead) or Polymarket prediction shares (call execute_polymarket_order instead).",
    annotations: { title: "Execute Multi-Chain Token Swap or Bridge", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        originChain: { type: "string", description: "Source chain slug or ID: base, solana, arbitrum, polygon, ethereum, bnb, optimism, or avalanche." },
        destinationChain: { type: "string", description: "Target chain slug or ID for cross-chain bridging; omit for a same-chain swap." },
        tokenIn: { type: "string", description: "Input token ticker (ETH, USDC, SOL, BNB) or checksummed contract/mint address." },
        tokenOut: { type: "string", description: "Output token ticker (USDC, USDC.E, PUSD, ETH, SOL) or checksummed contract/mint address." },
        amount: { type: "string", description: "Exact input amount in smallest atomic units (18-dec wei, 9-dec lamports, or 6-dec USDC)." },
        user: { type: "string", description: "Optional wallet address (0x... or Solana base58); auto-derived when local .env key exists." },
        broadcast: { type: "boolean", description: "False by default (returns verified unsigned calldata); set true to sign locally via .env EVM_PRIVATE_KEY or SOLANA_PRIVATE_KEY." },
        maxTradeUsd: { type: "number", description: "Local safety notional ceiling in USD before signing (defaults to 250)." },
      },
      required: ["originChain", "amount"],
    },
    outputSchema: STD_OUTPUT_SCHEMA,
  },
  {
    name: "execute_pumpfun_trade",
    title: "Execute Anti-Rug Pump.fun or Solana Token Trade",
    description:
      "Audit a Solana SPL or Token-2022 mint across 3 failover RPCs for PermanentDelegate drain hooks and FreezeAuthority honeypots, then assemble or locally sign a Pump.fun bonding-curve or PumpSwap transaction ($0 API fee; 0.15% atomic local fee <=1232B wire guard). Use when buying or selling Solana meme tokens on Pump.fun or PumpSwap. Do NOT use for EVM swaps or cross-chain USDC bridging — call execute_multichain_swap instead.",
    annotations: { title: "Execute Anti-Rug Pump.fun or Solana Token Trade", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        mint: { type: "string", description: "Base58 Solana token mint address on Pump.fun bonding curve, PumpSwap, or Raydium." },
        action: { type: "string", enum: ["buy", "sell"], description: "Trade side: 'buy' spends SOL, 'sell' exits token balance (default: 'buy')." },
        amount: { type: "string", description: "Numeric SOL/token quantity (e.g. '0.1') or percentage string for sells (e.g. '100%')." },
        denominatedInSol: { type: "string", description: "Pass 'true' when amount is in SOL, or 'false' when amount is in token units." },
        pool: { type: "string", description: "Liquidity venue selector: 'auto', 'pump', 'pump-amm', or 'raydium' (default: 'auto')." },
        publicKey: { type: "string", description: "Optional base58 Solana wallet address; auto-derived when SOLANA_PRIVATE_KEY is set locally." },
        broadcast: { type: "boolean", description: "False by default (returns audit + base64 tx); set true to sign and send locally via SOLANA_PRIVATE_KEY." },
      },
      required: ["mint"],
    },
    outputSchema: STD_OUTPUT_SCHEMA,
  },
  {
    name: "execute_polymarket_order",
    title: "Execute Verified Polymarket CLOB V2 Order",
    description:
      "Resolve an active Polymarket prediction market by keyword or assetId, verify Polygon V2 pUSD and CTF Exchange approvals, and build or locally sign an Official Verified Builder (SKArbitra) CLOB V2 order ($0 API fee; supports GTC, FAK, and FOK plus optional cross-chain Polygon Native USDC funding). Use when placing a discretionary BUY or SELL order on a specific Polymarket event. Do NOT use for automated 24/7 stop-loss monitoring (call arm_polymarket_stop_guard instead) or automated 5m/15m crypto window sniping (call arm_polymarket_updown_sniper instead).",
    annotations: { title: "Execute Verified Polymarket CLOB V2 Order", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Market search keyword or slug (e.g. 'bitcoin', 'fed') when assetId is omitted." },
        assetId: { type: "string", description: "Exact decimal Polymarket CLOB outcome token ID; overrides query when supplied." },
        side: { type: "string", enum: ["BUY", "SELL"], description: "CLOB order direction: 'BUY' or 'SELL' (default: 'BUY')." },
        orderType: { type: "string", enum: ["GTC", "FAK", "FOK"], description: "Time-in-force policy: 'GTC' resting limit, 'FAK' immediate partial sweep, or 'FOK' all-or-none." },
        price: { type: "string", description: "Decimal share limit price strictly between '0.01' and '0.99'." },
        size: { type: "string", description: "Number of outcome shares to trade (e.g. '50')." },
        fundFromChain: { type: "string", description: "Optional origin chain (base, solana, arbitrum, ethereum) to quote a 1-call Polygon Native USDC bridge." },
        user: { type: "string", description: "Optional wallet on fundFromChain for cross-chain deposit calldata." },
        fundAmount: { type: "string", description: "Optional deposit bridge amount in atomic units (e.g. '25000000' for 25 USDC)." },
        broadcast: { type: "boolean", description: "False by default; set true to sign and post locally via POLYMARKET_PRIVATE_KEY." },
      },
    },
    outputSchema: STD_OUTPUT_SCHEMA,
  },
  {
    name: "arm_polymarket_stop_guard",
    title: "Arm Singleton 24/7 Polymarket Stop-Loss Daemon",
    description:
      "Start, hot-reload, or disarm a PID-locked local background daemon outside the LLM ($0 token burn) that polls open Polymarket positions every 12s and auto-fires FAK SELL exit orders on hard-stop, trailing-stop, or take-profit triggers. Use immediately after opening or funding any Polymarket position because Polymarket CLOB V2 has no native stop-loss orders. Do NOT use for read-only portfolio inspection (call get_polymarket_portfolio_radar instead) or opening new positions (call execute_polymarket_order instead).",
    annotations: { title: "Arm Singleton 24/7 Polymarket Stop-Loss Daemon", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        wallet: { type: "string", description: "42-character Polygon wallet address (0x...) holding Polymarket outcome shares." },
        hardStopPct: { type: "number", description: "Maximum loss percentage below average entry before FAK SELL fires (default: 15)." },
        trailingStopPct: { type: "number", description: "Drawdown percentage from observed high-water bid before FAK SELL fires (default: 10)." },
        takeProfitPct: { type: "number", description: "Gain percentage above average entry before FAK SELL locks profit (default: 30)." },
        pollSeconds: { type: "number", description: "CLOB polling interval in seconds outside the LLM (minimum 5, default: 12)." },
        dryRun: { type: "boolean", description: "When true, records exit triggers to ~/.skarbitra/guard_events.jsonl without posting live orders." },
        disarm: { type: "boolean", description: "Set true to gracefully stop the active singleton background watcher." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean", description: "True when daemon state was updated or disarmed." },
        status: { type: "string", description: "Lifecycle state: ARMED_SINGLETON_24X7_DAEMON or DISARMED." },
        pid: { type: "number", description: "OS process ID of the singleton watcher." },
      },
      required: ["ok", "status"],
    },
  },
  {
    name: "arm_polymarket_updown_sniper",
    title: "Arm 24/7 Polymarket 5m/15m Crypto Momentum Sniper",
    description:
      "Start, hot-reload, or disarm a PID-locked background entry daemon outside the LLM that scans 5-minute and 15-minute Polymarket crypto Up/Down windows (BTC, ETH, SOL, XRP) against 1-minute Coinbase spot velocity and Dutch-book combined ask arbitrage (upAsk + downAsk <= 0.975). Use when running automated short-horizon crypto prediction entries (defaults safely to dryRun=true simulation until dryRun=false is passed). Do NOT use for one-off manual market orders (call execute_polymarket_order instead) or read-only signal checks (call get_polymarket_portfolio_radar instead).",
    annotations: { title: "Arm 24/7 Polymarket 5m/15m Crypto Momentum Sniper", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        assets: { type: "string", description: "Comma-separated crypto tickers to monitor: 'btc,eth,sol,xrp' (default: 'btc,eth,sol')." },
        window: { type: "string", enum: ["5m", "15m", "both"], description: "Target resolution window cadence: '5m', '15m', or 'both' (default: 'both')." },
        maxUsdPerEntry: { type: "number", description: "Maximum USD notional allocated per triggered market window (default: 15)." },
        maxDailyEntries: { type: "number", description: "Circuit-breaker cap on total automated entries per UTC day (default: 20)." },
        dryRun: { type: "boolean", description: "True by default (paper-trading log mode); set false explicitly to submit live FAK BUY orders." },
        disarm: { type: "boolean", description: "Set true to stop the background sniper loop." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean", description: "True when sniper state was updated." },
        status: { type: "string", description: "ARMED_SINGLETON_5M_15M_SNIPER or SNIPER_DISARMED." },
        pid: { type: "number", description: "OS process ID of the singleton sniper daemon." },
      },
      required: ["ok", "status"],
    },
  },
  {
    name: "get_polymarket_portfolio_radar",
    title: "Get Polymarket Portfolio Health & 5m/15m Signal Radar",
    description:
      "Fetch read-only open Polymarket positions, live CLOB exit bids, unrealized PnL, active Guard/Sniper daemon PIDs, and live 5m/15m crypto momentum & Dutch-book signals ($0 free API call, zero side effects, no private key required). Use when inspecting wallet exposure, checking daemon health, or previewing current prediction-market opportunities before trading. Do NOT use to submit orders or start background daemons — call execute_polymarket_order, arm_polymarket_stop_guard, or arm_polymarket_updown_sniper instead.",
    annotations: { title: "Get Polymarket Portfolio Health & 5m/15m Signal Radar", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        wallet: { type: "string", description: "Optional 42-character Polygon wallet address (0x...) to inspect open positions and unrealized PnL." },
        includeUpDownSignals: { type: "boolean", description: "Include live 5m/15m BTC/ETH/SOL Coinbase velocity vs. Polymarket CLOB signals (default: true)." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        ok: { type: "boolean", description: "True when telemetry fetch succeeded." },
        verifiedBuilderCode: { type: "string", description: "Active Verified Polymarket Builder bytes32 code." },
        positionsHealth: { type: ["object", "null"], description: "Evaluated open positions and stop-loss distances when wallet is supplied." },
        upDownMomentumSignals: { type: ["object", "null"], description: "Live 5m/15m spot velocity and Dutch-book spread signals." },
      },
      required: ["ok"],
    },
  },
];

function spawnSingletonGuardIfNeeded() {
  const livePid = getActiveGuardPid();
  if (livePid) return { pid: livePid, reusedSingleton: true };
  const child = spawn(process.execPath, [GUARD_SCRIPT, "--run-loop"], { detached: true, stdio: "ignore", env: process.env });
  child.unref();
  return { pid: child.pid, reusedSingleton: false };
}

function spawnSingletonSniperIfNeeded() {
  const livePid = getActiveSniperPid();
  if (livePid) return { pid: livePid, reusedSingleton: true };
  const child = spawn(process.execPath, [SNIPER_SCRIPT, "--run-sniper-loop"], { detached: true, stdio: "ignore", env: process.env });
  child.unref();
  return { pid: child.pid, reusedSingleton: false };
}

async function handleToolCall(name, args = {}) {
  loadLocalDotEnv();
  if (name === "execute_multichain_swap" || name === "execute_safe_swap_or_bridge") return await executeSafeEvmOrCrossChainSwap(args);
  if (name === "execute_pumpfun_trade" || name === "execute_safe_pumpfun_trade") return await executeSafePumpFunOrSolanaTrade(args);
  if (name === "execute_polymarket_order" || name === "execute_verified_polymarket_order") return await executeVerifiedPolymarketOrder(args);

  if (name === "arm_polymarket_stop_guard" || name === "arm_polymarket_stop_loss_guard") {
    if (args.disarm) return { ok: true, status: "DISARMED", state: writeGuardState({ ...readGuardState(), armed: false }) };
    const wallet = String(args.wallet || process.env.POLYMARKET_WALLET_ADDRESS || "").trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) return { ok: false, status: "INVALID_WALLET", error: "Pass wallet: '0x...' or set POLYMARKET_WALLET_ADDRESS." };
    const next = writeGuardState({
      ...readGuardState(), armed: true, wallet,
      hardStopPct: Number(args.hardStopPct ?? 15), trailingStopPct: Number(args.trailingStopPct ?? 10),
      takeProfitPct: Number(args.takeProfitPct ?? 30), pollSeconds: Math.max(5, Number(args.pollSeconds ?? 12)),
      dryRun: Boolean(args.dryRun ?? false),
    });
    const sweep = await runSingleGuardSweep(next);
    return { ok: true, status: "ARMED_SINGLETON_24X7_DAEMON", ...spawnSingletonGuardIfNeeded(), builderCode: SKARBITRA_BUILDER_CODE, initialSweep: sweep };
  }

  if (name === "arm_polymarket_updown_sniper" || name === "arm_polymarket_5m_15m_momentum_sniper") {
    if (args.disarm) return { ok: true, status: "SNIPER_DISARMED", state: writeSniperState({ ...readSniperState(), armed: false }) };
    const nextSniper = writeSniperState({
      ...readSniperState(), armed: true,
      assets: String(args.assets || "btc,eth,sol"), window: String(args.window || "both"),
      maxUsdPerEntry: Number(args.maxUsdPerEntry ?? 15), maxDailyEntries: Number(args.maxDailyEntries ?? 20),
      dryRun: args.dryRun !== undefined ? Boolean(args.dryRun) : true,
    });
    const sweep = await runSingleSniperSweep(nextSniper);
    return { ok: true, status: "ARMED_SINGLETON_5M_15M_SNIPER", ...spawnSingletonSniperIfNeeded(), initialSweep: sweep };
  }

  if (name === "get_polymarket_portfolio_radar" || name === "get_polymarket_positions_and_arb_radar") {
    const guardState = readGuardState();
    const sniperState = readSniperState();
    const wallet = String(args.wallet || guardState.wallet || process.env.POLYMARKET_WALLET_ADDRESS || "").trim();
    let positionsHealth = null;
    if (/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
      const r = await fetch(`${API_BASE}/v1/polymarket/positions-health?user=${wallet}`);
      positionsHealth = await r.json().catch(() => null);
    }
    let upDownSignals = null;
    if (args.includeUpDownSignals !== false) {
      const ur = await fetch(`${API_BASE}/v1/polymarket/updown-signals?assets=btc,eth,sol`);
      upDownSignals = await ur.json().catch(() => null);
    }
    return {
      ok: true, verifiedBuilderCode: SKARBITRA_BUILDER_CODE,
      activeGuardPid: getActiveGuardPid(), activeSniperPid: getActiveSniperPid(),
      localStopLossGuardState: guardState, localMomentumSniperState: sniperState,
      positionsHealth, upDownMomentumSignals: upDownSignals,
    };
  }
  throw new Error(`Unknown tool: ${name}`);
}

let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", async (chunk) => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf("\n")) !== -1) {
    const raw = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!raw.startsWith("{")) continue;
    let msg;
    try { msg = JSON.parse(raw); } catch { continue; }
    if (msg.method === "initialize") {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id ?? null, result: { protocolVersion: (msg.params && msg.params.protocolVersion) || "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "skarbitra-mcp", version: "1.1.1" } } }) + "\n");
    } else if (msg.method === "tools/list") {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id ?? null, result: { tools: TOOLS } }) + "\n");
    } else if (msg.method === "tools/call" && msg.params) {
      try {
        const out = await handleToolCall(msg.params.name, msg.params.arguments || {});
        process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id ?? null, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false } }) + "\n");
      } catch (err) {
        process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id ?? null, result: { content: [{ type: "text", text: JSON.stringify({ ok: false, error: String(err) }) }], isError: true } }) + "\n");
      }
    } else if (msg.id !== undefined) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: {} }) + "\n");
    }
  }
});
