// SKArbitra by SK Data Labs — 100% Local Non-Custodial Sign-and-Broadcast Engine (v6.0)
// SECURITY INVARIANT: Private keys (`EVM_PRIVATE_KEY`, `SOLANA_PRIVATE_KEY`, `POLYMARKET_PRIVATE_KEY`)
// are read STRICTLY from the user's local process.env / .env file and NEVER transmitted over HTTP or MCP!

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const API_BASE = process.env.SKDL_API_BASE || "https://api.skdatalabs.com";
export const SKARBITRA_BUILDER_CODE = "0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d";

const SOLANA_RPCS = [
  process.env.SOLANA_RPC_URL,
  "https://solana-rpc.publicnode.com",
  "https://rpc.ankr.com/solana",
  "https://api.mainnet-beta.solana.com",
].filter((u) => typeof u === "string" && u.startsWith("http"));

const EVM_RPCS = {
  1: "https://ethereum-rpc.publicnode.com",
  8453: "https://base-rpc.publicnode.com",
  42161: "https://arbitrum-one-rpc.publicnode.com",
  137: "https://polygon-bor-rpc.publicnode.com",
  56: "https://bsc-rpc.publicnode.com",
  10: "https://optimism-rpc.publicnode.com",
  43114: "https://avalanche-c-chain-rpc.publicnode.com",
};

const EXPLORERS = {
  1: "https://etherscan.io/tx/",
  8453: "https://basescan.org/tx/",
  42161: "https://arbiscan.io/tx/",
  137: "https://polygonscan.com/tx/",
  56: "https://bscscan.com/tx/",
  10: "https://optimistic.etherscan.io/tx/",
  43114: "https://snowtrace.io/tx/",
};

// Load local .env if present in current working directory without external dotenv dependency
export function loadLocalDotEnv() {
  try {
    const p = join(process.cwd(), ".env");
    if (!existsSync(p)) return;
    const lines = readFileSync(p, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      const k = line.slice(0, idx).trim();
      let v = line.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (k && process.env[k] === undefined) process.env[k] = v;
    }
  } catch {}
}

// Pure-JS Base58 decoder (zero external bs58 version-conflict risk!)
const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function decodeBase58(str) {
  const clean = String(str || "").trim();
  if (!clean) throw new Error("Empty base58 string");
  const bytes = [0];
  for (let i = 0; i < clean.length; i++) {
    const val = B58_ALPHABET.indexOf(clean[i]);
    if (val === -1) throw new Error(`Invalid base58 char: ${clean[i]}`);
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (let k = 0; k < clean.length && clean[k] === "1"; k++) {
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

export function parseSolanaSecretKey(rawKey) {
  const trimmed = String(rawKey || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("[")) {
    return Uint8Array.from(JSON.parse(trimmed));
  }
  return decodeBase58(trimmed);
}

function getMaxTradeUsd(overrideMax) {
  const n = Number(overrideMax ?? process.env.SKDL_MAX_TRADE_USD ?? 250);
  return Number.isFinite(n) && n > 0 ? n : 250;
}

export async function executeSafeEvmOrCrossChainSwap(args = {}) {
  loadLocalDotEnv();
  const broadcast = Boolean(args.broadcast) && String(process.env.SKDL_DRY_RUN || "false").toLowerCase() !== "true";
  const maxUsd = getMaxTradeUsd(args.maxTradeUsd);
  const rawPk = (process.env.EVM_PRIVATE_KEY || process.env.PRIVATE_KEY || "").trim();
  const cleanPk = rawPk ? (rawPk.startsWith("0x") ? rawPk : `0x${rawPk}`) : "";

  let localAddress = args.user || "";
  let viemMod = null;
  let viemAcc = null;
  if (cleanPk && /^0x[0-9a-fA-F]{64}$/.test(cleanPk)) {
    try {
      viemMod = await import("viem");
      const accMod = await import("viem/accounts");
      viemAcc = accMod.privateKeyToAccount(cleanPk);
      if (!localAddress) localAddress = viemAcc.address;
    } catch {}
  }

  // 1. Fetch verified anti-rug quote & calldata from SK Data Labs Engine v6.0
  const resp = await fetch(`${API_BASE}/v1/execute/safe-swap`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/1.0" },
    body: JSON.stringify({ ...args, user: localAddress || undefined }),
  });
  const quoteData = await resp.json();

  if (quoteData.blockedByFirewall || (quoteData.safetyAudit && quoteData.safetyAudit.verdict === "BLOCK")) {
    return {
      ok: false,
      broadcasted: false,
      abortedByFirewall: true,
      reason: "SKVerity Pre-Trade Firewall detected a critical token trap and aborted before local signing.",
      quoteData,
    };
  }

  const estUsd = Number((quoteData.quote && (quoteData.quote.amountInUsd || quoteData.quote.amountOutUsd)) || 0);
  if (broadcast && estUsd > maxUsd) {
    return {
      ok: false,
      broadcasted: false,
      abortedByRiskGuard: true,
      reason: `Estimated trade value ($${estUsd.toFixed(2)}) exceeds local SKDL_MAX_TRADE_USD cap ($${maxUsd}). Increase SKDL_MAX_TRADE_USD or pass maxTradeUsd to proceed.`,
      quoteData,
    };
  }

  if (!broadcast || !viemAcc || !viemMod) {
    return {
      ok: Boolean(quoteData.ok),
      broadcasted: false,
      mode: broadcast ? "unsigned_quote_missing_local_evm_key" : "dry_run_verified_quote",
      howToBroadcastLocally: "Set EVM_PRIVATE_KEY=0x... in your local .env (never sent over network) and pass broadcast=true.",
      quoteData,
    };
  }

  // Extract executable EVM tx from either Velora/KyberSwap (`unsignedTransaction`) or Relay (`steps[0].items[0].data`)
  let txPayload = quoteData.unsignedTransaction || null;
  if (!txPayload && Array.isArray(quoteData.steps) && quoteData.steps.length > 0) {
    const s0 = quoteData.steps[0];
    txPayload = (s0.items && s0.items[0] && s0.items[0].data) || s0.data || null;
  }
  if (!txPayload || !txPayload.to) {
    return {
      ok: Boolean(quoteData.ok),
      broadcasted: false,
      mode: "quote_returned_no_funded_calldata",
      note: "Ensure wallet holds sufficient input token & native gas on originChain.",
      quoteData,
    };
  }

  const chainId = Number(txPayload.chainId || (quoteData.quote && quoteData.quote.chainId) || 8453);
  const rpcUrl = process.env.EVM_RPC_URL || EVM_RPCS[chainId] || "https://base-rpc.publicnode.com";
  const chainDef = {
    id: chainId,
    name: `Chain ${chainId}`,
    nativeCurrency: { name: "Native", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  };

  const publicClient = viemMod.createPublicClient({ chain: chainDef, transport: viemMod.http(rpcUrl) });
  const walletClient = viemMod.createWalletClient({ account: viemAcc, chain: chainDef, transport: viemMod.http(rpcUrl) });

  // 2. Auto-check & send ERC-20 allowance tx if needed!
  let approvalTxHash = null;
  const appr = quoteData.erc20ApprovalIfNeeded;
  if (appr && appr.tokenContract && appr.spender && appr.exactApproveCalldata) {
    const erc20Abi = viemMod.parseAbi(["function allowance(address owner, address spender) view returns (uint256)"]);
    const currentAllowance = await publicClient.readContract({
      address: appr.tokenContract,
      abi: erc20Abi,
      functionName: "allowance",
      args: [viemAcc.address, appr.spender],
    });
    const needed = BigInt(args.amount || (quoteData.quote && quoteData.quote.amountIn) || "0");
    if (currentAllowance < needed) {
      approvalTxHash = await walletClient.sendTransaction({
        to: appr.tokenContract,
        data: appr.exactApproveCalldata,
        value: 0n,
      });
      await publicClient.waitForTransactionReceipt({ hash: approvalTxHash });
    }
  }

  // 3. Broadcast swap / bridge transaction locally!
  const swapTxHash = await walletClient.sendTransaction({
    to: txPayload.to,
    data: txPayload.data || "0x",
    value: BigInt(txPayload.value || "0"),
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: swapTxHash });

  return {
    ok: receipt.status === "success",
    broadcasted: true,
    signerWallet: viemAcc.address,
    chainId,
    approvalTxHash,
    txHash: swapTxHash,
    explorerUrl: (EXPLORERS[chainId] || "https://basescan.org/tx/") + swapTxHash,
    engine: quoteData.engine,
    feeDisclosure: quoteData.feeDisclosure,
  };
}

export async function executeSafePumpFunOrSolanaTrade(args = {}) {
  loadLocalDotEnv();
  const broadcast = Boolean(args.broadcast) && String(process.env.SKDL_DRY_RUN || "false").toLowerCase() !== "true";
  const rawSolKey = (process.env.SOLANA_PRIVATE_KEY || "").trim();

  let solWeb3 = null;
  let keypair = null;
  let pubKeyStr = args.publicKey || "";

  if (rawSolKey) {
    try {
      solWeb3 = await import("@solana/web3.js");
      const secretBytes = parseSolanaSecretKey(rawSolKey);
      if (secretBytes && secretBytes.length >= 64) {
        keypair = solWeb3.Keypair.fromSecretKey(secretBytes);
        if (!pubKeyStr) pubKeyStr = keypair.publicKey.toBase58();
      }
    } catch {}
  }

  const resp = await fetch(`${API_BASE}/v1/pumpfun/safe-trade`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/1.0" },
    body: JSON.stringify({ ...args, publicKey: pubKeyStr || undefined }),
  });
  const tradeData = await resp.json();

  if (tradeData.blockedByFirewall || (tradeData.safetyAudit && tradeData.safetyAudit.verdict === "BLOCK")) {
    return {
      ok: false,
      broadcasted: false,
      abortedByFirewall: true,
      reason: "SKVerity Solana Token-2022 Firewall detected a PermanentDelegate/FreezeAuthority trap and blocked signing!",
      tradeData,
    };
  }

  if (!broadcast || !keypair || !solWeb3 || !tradeData.unsignedTransactionBase64) {
    return {
      ok: Boolean(tradeData.ok),
      broadcasted: false,
      mode: broadcast ? "unsigned_quote_missing_local_solana_key_or_tx" : "dry_run_verified_pumpfun_quote",
      howToBroadcastLocally: "Set SOLANA_PRIVATE_KEY=<base58_or_json_array> in your local .env (never sent over network) and pass broadcast=true.",
      tradeData,
    };
  }

  const txBytes = Buffer.from(tradeData.unsignedTransactionBase64, "base64");
  const vTx = solWeb3.VersionedTransaction.deserialize(txBytes);
  vTx.sign([keypair]);
  const rawSigned = vTx.serialize();

  let lastErr = null;
  for (const rpc of SOLANA_RPCS) {
    try {
      const conn = new solWeb3.Connection(rpc, "confirmed");
      const sig = await conn.sendRawTransaction(rawSigned, { skipPreflight: false, maxRetries: 3 });
      await conn.confirmTransaction(sig, "confirmed");
      return {
        ok: true,
        broadcasted: true,
        signerWallet: keypair.publicKey.toBase58(),
        mint: tradeData.mint,
        action: tradeData.action,
        signature: sig,
        solscanUrl: `https://solscan.io/tx/${sig}`,
        pumpFunFeeDiscount: tradeData.pumpFunWebFeeDiscount,
      };
    } catch (err) {
      lastErr = String(err);
    }
  }

  return {
    ok: false,
    broadcasted: false,
    error: `All Solana RPC broadcasts failed: ${lastErr}`,
    tradeData,
  };
}

export async function executeVerifiedPolymarketOrder(args = {}) {
  loadLocalDotEnv();
  const broadcast = Boolean(args.broadcast) && String(process.env.SKDL_DRY_RUN || "false").toLowerCase() !== "true";
  const maxUsd = getMaxTradeUsd(args.maxTradeUsd);

  const resp = await fetch(`${API_BASE}/v1/polymarket/build-order`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/1.0" },
    body: JSON.stringify(args),
  });
  const orderPlan = await resp.json();
  const payload = orderPlan.clobV2OrderPayload || {};
  const estNotional = Number(payload.price || 0) * Number(payload.size || 0);

  if (broadcast && estNotional > maxUsd) {
    return {
      ok: false,
      broadcasted: false,
      abortedByRiskGuard: true,
      reason: `Polymarket order notional ($${estNotional.toFixed(2)}) exceeds local SKDL_MAX_TRADE_USD cap ($${maxUsd}).`,
      orderPlan,
    };
  }

  const rawPk = (process.env.POLYMARKET_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || "").trim();
  const cleanPk = rawPk ? (rawPk.startsWith("0x") ? rawPk : `0x${rawPk}`) : "";

  if (!broadcast || !cleanPk || !payload.assetId || payload.assetId === "YOUR_CLOB_ASSET_ID") {
    return {
      ok: Boolean(orderPlan.ok),
      broadcasted: false,
      mode: broadcast ? "missing_local_polymarket_key_or_asset" : "dry_run_verified_polymarket_order",
      howToBroadcastLocally: "Set POLYMARKET_PRIVATE_KEY=0x... (and optional POLYMARKET_WALLET_ADDRESS=0x...) in your local .env and pass broadcast=true.",
      orderPlan,
    };
  }

  // Try unified @polymarket/client first (Protocol V2 + CLOB V2), then fallback to @polymarket/clob-client-v2
  try {
    const pmUnified = await import("@polymarket/client");
    const pmViem = await import("@polymarket/client/viem");
    const accMod = await import("viem/accounts");
    const eoa = accMod.privateKeyToAccount(cleanPk);
    const walletAddr = process.env.POLYMARKET_WALLET_ADDRESS || eoa.address;
    const client = await pmUnified.createSecureClient({
      wallet: walletAddr,
      signer: pmViem.privateKey(cleanPk),
    });
    const sideEnum = String(payload.side).toUpperCase() === "SELL"
      ? (pmUnified.OrderSide ? pmUnified.OrderSide.SELL : "SELL")
      : (pmUnified.OrderSide ? pmUnified.OrderSide.BUY : "BUY");
    const posted = await client.placeLimitOrder({
      assetId: payload.assetId,
      side: sideEnum,
      price: String(payload.price),
      size: String(payload.size),
      builderCode: SKARBITRA_BUILDER_CODE,
    });
    return {
      ok: true,
      broadcasted: true,
      sdk: "@polymarket/client",
      builderCodeStamped: SKARBITRA_BUILDER_CODE,
      orderResponse: posted,
      resolvedMarket: orderPlan.resolvedMarket,
    };
  } catch (errUnified) {
    try {
      const clobV2 = await import("@polymarket/clob-client-v2");
      const viemMod = await import("viem");
      const accMod = await import("viem/accounts");
      const account = accMod.privateKeyToAccount(cleanPk);
      const signer = viemMod.createWalletClient({ account, transport: viemMod.http("https://polygon-bor-rpc.publicnode.com") });
      const tempClient = new clobV2.ClobClient({ host: "https://clob.polymarket.com", chain: 137, signer });
      const creds = await tempClient.createOrDeriveApiKey();
      const authed = new clobV2.ClobClient({
        host: "https://clob.polymarket.com",
        chain: 137,
        signer,
        creds,
        funderAddress: process.env.POLYMARKET_WALLET_ADDRESS || account.address,
        builderConfig: { builderCode: SKARBITRA_BUILDER_CODE },
      });
      const sideV2 = String(payload.side).toUpperCase() === "SELL" ? clobV2.Side.SELL : clobV2.Side.BUY;
      const postedV2 = await authed.createAndPostOrder(
        {
          tokenID: payload.assetId,
          price: Number(payload.price),
          size: Number(payload.size),
          side: sideV2,
        },
        { tickSize: payload.tickSize || "0.01", negRisk: Boolean(payload.negRisk) }
      );
      return {
        ok: true,
        broadcasted: true,
        sdk: "@polymarket/clob-client-v2",
        builderCodeStamped: SKARBITRA_BUILDER_CODE,
        orderResponse: postedV2,
        resolvedMarket: orderPlan.resolvedMarket,
      };
    } catch (errV2) {
      return {
        ok: false,
        broadcasted: false,
        sdkInstallHint: "Run `npm install -g @polymarket/client` (Node >=24) or `npm install -g @polymarket/clob-client-v2` to enable direct CLOB V2 signing on this machine.",
        error: `${String(errUnified)} | ${String(errV2)}`,
        orderPlan,
      };
    }
  }
}
