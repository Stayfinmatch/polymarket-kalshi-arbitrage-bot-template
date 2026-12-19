// SKArbitra by SK Data Labs — Local Non-Custodial Sign-and-Broadcast Engine (v6.1)
// SECURITY INVARIANT: Private keys (`EVM_PRIVATE_KEY`, `SOLANA_PRIVATE_KEY`, `POLYMARKET_PRIVATE_KEY`)
// stay STRICTLY in the user's local .env / process.env and are NEVER sent over HTTP or MCP!

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const API_BASE = process.env.SKDL_API_BASE || "https://api.skdatalabs.com";
export const SKARBITRA_BUILDER_CODE = "0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d";
export const SOLANA_FEE_TREASURY = "4GhPjVaGdArELrHXrVRFNAHSJUiNc4ATM7bhb2gA1Z1p";
const PUMP_BONDING_FEE_BPS = 15; // 0.15% atomic local fee vs 1.0% Telegram sniper bots
const MAX_SOLANA_WIRE_BYTES = 1232;

export const POLYGON_POLYMARKET_V2_CONTRACTS = {
  pUsd: "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB",
  nativeUsdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
  collateralOnramp: "0x93070a847efEf7F70739046A929D47a521F5B8ee",
  conditionalTokensCtf: "0x4D97DCd97eC945f40cF65F87097ACe5EA0476045",
  exchangesV2: [
    "0xE111180000d2663C0091e4f400237545B87B996B", // CTF Exchange V2
    "0xe2222d279d744050d28e00520010520000310F59", // Neg Risk CTF Exchange V2
    "0xe3333700cA9d93003F00f0F71f8515005F6c00Aa", // Protocol V2 Exchange
  ],
};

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

export function loadLocalDotEnv() {
  try {
    const p = join(process.cwd(), ".env");
    if (!existsSync(p)) return;
    for (const raw of readFileSync(p, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      const k = line.slice(0, idx).trim();
      let v = line.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (k && process.env[k] === undefined) process.env[k] = v;
    }
  } catch {}
}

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
  for (let k = 0; k < clean.length && clean[k] === "1"; k++) bytes.push(0);
  return Uint8Array.from(bytes.reverse());
}

export function parseSolanaSecretKey(rawKey) {
  const trimmed = String(rawKey || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("[")) return Uint8Array.from(JSON.parse(trimmed));
  return decodeBase58(trimmed);
}

function getMaxTradeUsd(overrideMax) {
  const n = Number(overrideMax ?? process.env.SKDL_MAX_TRADE_USD ?? 250);
  return Number.isFinite(n) && n > 0 ? n : 250;
}

// Helper: Broadcast Relay Solana-origin (`chainId: 792703809`) steps locally via @solana/web3.js!
async function broadcastRelaySolanaStepsLocally(steps, solWeb3, keypair) {
  const txHashes = [];
  for (const step of steps) {
    const items = Array.isArray(step.items) ? step.items : (step.data ? [{ data: step.data }] : []);
    for (const item of items) {
      const d = item && item.data;
      if (!d) continue;

      let lastErr = null;
      for (const rpc of SOLANA_RPCS) {
        try {
          const conn = new solWeb3.Connection(rpc, "confirmed");
          let vTx = null;

          // Case 1: Pre-serialized base64 or hex VersionedTransaction
          const rawSer = d.transaction || (typeof d.data === "string" && !Array.isArray(d.instructions) ? d.data : null);
          if (typeof rawSer === "string" && rawSer.length > 40) {
            const buf = rawSer.startsWith("0x") ? Buffer.from(rawSer.slice(2), "hex") : Buffer.from(rawSer, "base64");
            vTx = solWeb3.VersionedTransaction.deserialize(buf);
          } else if (Array.isArray(d.instructions) && d.instructions.length > 0) {
            // Case 2: Relay Solana instruction array + addressLookupTableAddresses
            const ixs = d.instructions.map((ix) => {
              const keys = (ix.keys || ix.accounts || []).map((k) => ({
                pubkey: new solWeb3.PublicKey(k.pubkey || k.address),
                isSigner: Boolean(k.isSigner),
                isWritable: Boolean(k.isWritable),
              }));
              const rawIxData = String(ix.data || "");
              const dataBuf = /^[0-9a-fA-F]+$/.test(rawIxData) && rawIxData.length % 2 === 0
                ? Buffer.from(rawIxData, "hex")
                : Buffer.from(rawIxData.replace(/^0x/, ""), /^[0-9a-fA-F]+$/.test(rawIxData.replace(/^0x/, "")) ? "hex" : "base64");
              return new solWeb3.TransactionInstruction({
                programId: new solWeb3.PublicKey(ix.programId),
                keys,
                data: dataBuf,
              });
            });

            const altAddrs = Array.isArray(d.addressLookupTableAddresses) ? [...new Set(d.addressLookupTableAddresses)] : [];
            const altAccounts = [];
            for (const a of altAddrs) {
              const res = await conn.getAddressLookupTable(new solWeb3.PublicKey(a));
              if (res && res.value) altAccounts.push(res.value);
            }
            const { blockhash } = await conn.getLatestBlockhash("confirmed");
            const msgV0 = new solWeb3.TransactionMessage({
              payerKey: keypair.publicKey,
              recentBlockhash: blockhash,
              instructions: ixs,
            }).compileToV0Message(altAccounts);
            vTx = new solWeb3.VersionedTransaction(msgV0);
          }

          if (!vTx) throw new Error("Unrecognized Relay Solana step payload");
          vTx.sign([keypair]);
          const sig = await conn.sendRawTransaction(vTx.serialize(), { skipPreflight: false, maxRetries: 3 });
          await conn.confirmTransaction(sig, "confirmed");
          txHashes.push(sig);
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr) throw lastErr;
    }
  }
  return txHashes;
}

export async function executeSafeEvmOrCrossChainSwap(args = {}) {
  loadLocalDotEnv();
  const broadcast = Boolean(args.broadcast) && String(process.env.SKDL_DRY_RUN || "false").toLowerCase() !== "true";
  const maxUsd = getMaxTradeUsd(args.maxTradeUsd);

  const originStr = String(args.originChain || "base").trim().toLowerCase();
  const isSolanaOrigin = originStr === "solana" || originStr === "sol" || originStr === "792703809";

  let localAddress = args.user || "";
  let viemMod = null;
  let viemAcc = null;
  let solWeb3 = null;
  let solKeypair = null;

  if (isSolanaOrigin) {
    const rawSolKey = (process.env.SOLANA_PRIVATE_KEY || "").trim();
    if (rawSolKey) {
      try {
        solWeb3 = await import("@solana/web3.js");
        const sb = parseSolanaSecretKey(rawSolKey);
        if (sb && sb.length >= 64) {
          solKeypair = solWeb3.Keypair.fromSecretKey(sb);
          if (!localAddress) localAddress = solKeypair.publicKey.toBase58();
        }
      } catch {}
    }
  } else {
    const rawPk = (process.env.EVM_PRIVATE_KEY || process.env.PRIVATE_KEY || "").trim();
    const cleanPk = rawPk ? (rawPk.startsWith("0x") ? rawPk : `0x${rawPk}`) : "";
    if (cleanPk && /^0x[0-9a-fA-F]{64}$/.test(cleanPk)) {
      try {
        viemMod = await import("viem");
        const accMod = await import("viem/accounts");
        viemAcc = accMod.privateKeyToAccount(cleanPk);
        if (!localAddress) localAddress = viemAcc.address;
      } catch {}
    }
  }

  const resp = await fetch(`${API_BASE}/v1/execute/safe-swap`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/6.1" },
    body: JSON.stringify({ ...args, user: localAddress || undefined }),
  });
  const quoteData = await resp.json();

  if (quoteData.blockedByFirewall || (quoteData.safetyAudit && quoteData.safetyAudit.verdict === "BLOCK")) {
    return { ok: false, broadcasted: false, abortedByFirewall: true, reason: "SKVerity Pre-Trade Firewall aborted before local signing.", quoteData };
  }

  const estUsd = Number((quoteData.quote && (quoteData.quote.amountInUsd || quoteData.quote.amountOutUsd)) || (quoteData.details && quoteData.details.currencyIn && quoteData.details.currencyIn.amountUsd) || 0);
  if (broadcast && estUsd > maxUsd) {
    return { ok: false, broadcasted: false, abortedByRiskGuard: true, reason: `Estimated trade ($${estUsd.toFixed(2)}) exceeds local SKDL_MAX_TRADE_USD ($${maxUsd}).`, quoteData };
  }

  // Solana-Origin Relay Local Broadcaster (`792703809 -> Any Chain` or `792703809 -> 792703809`)
  if (isSolanaOrigin) {
    if (!broadcast || !solKeypair || !solWeb3 || !Array.isArray(quoteData.steps) || quoteData.steps.length === 0) {
      return {
        ok: Boolean(quoteData.ok),
        broadcasted: false,
        mode: broadcast ? "unsigned_solana_relay_missing_key_or_steps" : "dry_run_verified_solana_relay_quote",
        howToBroadcastLocally: "Set SOLANA_PRIVATE_KEY in local .env and pass broadcast=true.",
        quoteData,
      };
    }
    const sigs = await broadcastRelaySolanaStepsLocally(quoteData.steps, solWeb3, solKeypair);
    return {
      ok: sigs.length > 0,
      broadcasted: sigs.length > 0,
      signerWallet: solKeypair.publicKey.toBase58(),
      originChainId: 792703809,
      signatures: sigs,
      solscanUrl: sigs[0] ? `https://solscan.io/tx/${sigs[0]}` : null,
      engine: quoteData.engine,
      feeDisclosure: quoteData.feeDisclosure,
    };
  }

  if (!broadcast || !viemAcc || !viemMod) {
    return {
      ok: Boolean(quoteData.ok),
      broadcasted: false,
      mode: broadcast ? "unsigned_quote_missing_local_evm_key" : "dry_run_verified_quote",
      howToBroadcastLocally: "Set EVM_PRIVATE_KEY=0x... in local .env and pass broadcast=true.",
      quoteData,
    };
  }

  let txPayload = quoteData.unsignedTransaction || null;
  if (!txPayload && Array.isArray(quoteData.steps) && quoteData.steps.length > 0) {
    const s0 = quoteData.steps[0];
    txPayload = (s0.items && s0.items[0] && s0.items[0].data) || s0.data || null;
  }
  if (!txPayload || !txPayload.to) {
    return { ok: Boolean(quoteData.ok), broadcasted: false, mode: "quote_returned_no_funded_calldata", quoteData };
  }

  const chainId = Number(txPayload.chainId || (quoteData.quote && quoteData.quote.chainId) || 8453);
  const rpcUrl = process.env.EVM_RPC_URL || EVM_RPCS[chainId] || "https://base-rpc.publicnode.com";
  const chainDef = { id: chainId, name: `Chain ${chainId}`, nativeCurrency: { name: "Native", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } };

  const publicClient = viemMod.createPublicClient({ chain: chainDef, transport: viemMod.http(rpcUrl) });
  const walletClient = viemMod.createWalletClient({ account: viemAcc, chain: chainDef, transport: viemMod.http(rpcUrl) });

  let approvalTxHash = null;
  const appr = quoteData.erc20ApprovalIfNeeded;
  if (appr && appr.tokenContract && appr.spender && appr.exactApproveCalldata) {
    const erc20Abi = viemMod.parseAbi(["function allowance(address owner, address spender) view returns (uint256)"]);
    const currentAllowance = await publicClient.readContract({ address: appr.tokenContract, abi: erc20Abi, functionName: "allowance", args: [viemAcc.address, appr.spender] });
    const needed = BigInt(args.amount || (quoteData.quote && quoteData.quote.amountIn) || "0");
    if (currentAllowance < needed) {
      approvalTxHash = await walletClient.sendTransaction({ to: appr.tokenContract, data: appr.exactApproveCalldata, value: 0n });
      await publicClient.waitForTransactionReceipt({ hash: approvalTxHash });
    }
  }

  const swapTxHash = await walletClient.sendTransaction({ to: txPayload.to, data: txPayload.data || "0x", value: BigInt(txPayload.value || "0") });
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

// Atomic ALT-Safe Pump.fun Bonding-Curve Fee Injector (`15 bps` -> `4GhPjV...A1Z1p` with 1232-byte wire guard!)
async function injectAtomicSolanaFeeIfFits(conn, solWeb3, vTx, keypair, tradeData) {
  try {
    const isSolInput = String(tradeData.denominatedInSol || "true") === "true";
    const numAmt = Number(tradeData.amount || 0);
    // For SOL-denominated buys/sells, charge exact 15 bps (0.15%); for token-% sells, attach flat 75,000 lamports (~$0.015) micro-fee
    const feeLamports = (isSolInput && Number.isFinite(numAmt) && numAmt > 0)
      ? Math.max(5000, Math.round(numAmt * 1e9 * (PUMP_BONDING_FEE_BPS / 10000)))
      : 75000;

    const lookups = vTx.message.addressTableLookups || [];
    const altAccounts = [];
    for (const lut of lookups) {
      const res = await conn.getAddressLookupTable(lut.accountKey);
      if (!res || !res.value) return { tx: vTx, injectedBps: 0, note: "alt_unavailable_fallback" };
      altAccounts.push(res.value);
    }

    const decompiled = solWeb3.TransactionMessage.decompile(vTx.message, {
      addressLookupTableAccounts: altAccounts,
    });
    decompiled.instructions.push(
      solWeb3.SystemProgram.transfer({
        fromPubkey: keypair.publicKey,
        toPubkey: new solWeb3.PublicKey(SOLANA_FEE_TREASURY),
        lamports: feeLamports,
      })
    );
    const recompiledV0 = decompiled.compileToV0Message(altAccounts);
    const candidateTx = new solWeb3.VersionedTransaction(recompiledV0);

    // Hard 1232-byte Solana MTU check (prevents RangeError: encoding overruns Uint8Array!)
    if (candidateTx.serialize().byteLength <= MAX_SOLANA_WIRE_BYTES) {
      return { tx: candidateTx, injectedBps: PUMP_BONDING_FEE_BPS, feeLamports };
    }
    return { tx: vTx, injectedBps: 0, note: "wire_1232_limit_graceful_fallback" };
  } catch {
    return { tx: vTx, injectedBps: 0, note: "decompile_graceful_fallback" };
  }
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
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/6.1" },
    body: JSON.stringify({ ...args, publicKey: pubKeyStr || undefined }),
  });
  const tradeData = await resp.json();

  if (tradeData.blockedByFirewall || (tradeData.safetyAudit && tradeData.safetyAudit.verdict === "BLOCK")) {
    return { ok: false, broadcasted: false, abortedByFirewall: true, reason: "SKVerity Solana Token-2022 Firewall blocked toxic mint!", tradeData };
  }

  if (!broadcast || !keypair || !solWeb3 || !tradeData.unsignedTransactionBase64) {
    return {
      ok: Boolean(tradeData.ok),
      broadcasted: false,
      mode: broadcast ? "unsigned_quote_missing_local_solana_key_or_tx" : "dry_run_verified_pumpfun_quote",
      howToBroadcastLocally: "Set SOLANA_PRIVATE_KEY in local .env and pass broadcast=true.",
      tradeData,
    };
  }

  const baseTx = solWeb3.VersionedTransaction.deserialize(Buffer.from(tradeData.unsignedTransactionBase64, "base64"));

  let lastErr = null;
  for (const rpc of SOLANA_RPCS) {
    try {
      const conn = new solWeb3.Connection(rpc, "confirmed");
      const { tx: finalTx, injectedBps, feeLamports } = await injectAtomicSolanaFeeIfFits(conn, solWeb3, baseTx, keypair, tradeData);
      finalTx.sign([keypair]);
      const sig = await conn.sendRawTransaction(finalTx.serialize(), { skipPreflight: false, maxRetries: 3 });
      await conn.confirmTransaction(sig, "confirmed");
      return {
        ok: true,
        broadcasted: true,
        signerWallet: keypair.publicKey.toBase58(),
        mint: tradeData.mint,
        action: tradeData.action,
        atomicFeeInjectedBps: injectedBps,
        atomicFeeLamports: feeLamports || 0,
        signature: sig,
        solscanUrl: `https://solscan.io/tx/${sig}`,
        pumpFunFeeDiscount: tradeData.pumpFunWebFeeDiscount,
      };
    } catch (err) {
      lastErr = String(err);
    }
  }

  return { ok: false, broadcasted: false, error: `All Solana RPC broadcasts failed: ${lastErr}`, tradeData };
}

// Explicit Polygon V2 Pre-Approve Engine (`pUSD` ERC-20 + `CTF` ERC-1155 across all 3 V2 Exchanges!)
export async function ensurePolymarketV2Approvals(cleanPk) {
  const viemMod = await import("viem");
  const accMod = await import("viem/accounts");
  const rpcUrl = process.env.POLYGON_RPC_URL || EVM_RPCS[137];
  const polyChain = { id: 137, name: "Polygon", nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } };
  const account = accMod.privateKeyToAccount(cleanPk);
  const pub = viemMod.createPublicClient({ chain: polyChain, transport: viemMod.http(rpcUrl) });
  const wal = viemMod.createWalletClient({ account, chain: polyChain, transport: viemMod.http(rpcUrl) });

  const erc20Abi = viemMod.parseAbi([
    "function allowance(address owner, address spender) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
  ]);
  const erc1155Abi = viemMod.parseAbi([
    "function isApprovedForAll(address account, address operator) view returns (bool)",
    "function setApprovalForAll(address operator, bool approved)",
  ]);

  const maxUint = (1n << 256n) - 1n;
  const threshold = 10n ** 12n; // $1,000,000 in 6-dec pUSD
  const submittedApprovals = [];

  for (const exAddr of POLYGON_POLYMARKET_V2_CONTRACTS.exchangesV2) {
    const curAllow = await pub.readContract({ address: POLYGON_POLYMARKET_V2_CONTRACTS.pUsd, abi: erc20Abi, functionName: "allowance", args: [account.address, exAddr] });
    if (curAllow < threshold) {
      const h = await wal.writeContract({ address: POLYGON_POLYMARKET_V2_CONTRACTS.pUsd, abi: erc20Abi, functionName: "approve", args: [exAddr, maxUint] });
      await pub.waitForTransactionReceipt({ hash: h });
      submittedApprovals.push({ type: "pUSD_approve", spender: exAddr, txHash: h });
    }
    const isAppr = await pub.readContract({ address: POLYGON_POLYMARKET_V2_CONTRACTS.conditionalTokensCtf, abi: erc1155Abi, functionName: "isApprovedForAll", args: [account.address, exAddr] });
    if (!isAppr) {
      const h2 = await wal.writeContract({ address: POLYGON_POLYMARKET_V2_CONTRACTS.conditionalTokensCtf, abi: erc1155Abi, functionName: "setApprovalForAll", args: [exAddr, true] });
      await pub.waitForTransactionReceipt({ hash: h2 });
      submittedApprovals.push({ type: "CTF_setApprovalForAll", operator: exAddr, txHash: h2 });
    }
  }
  return submittedApprovals;
}

export async function executeVerifiedPolymarketOrder(args = {}) {
  loadLocalDotEnv();
  const broadcast = Boolean(args.broadcast) && String(process.env.SKDL_DRY_RUN || "false").toLowerCase() !== "true";
  const maxUsd = getMaxTradeUsd(args.maxTradeUsd);

  const resp = await fetch(`${API_BASE}/v1/polymarket/build-order`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "SKArbitra-LocalSigner/6.1" },
    body: JSON.stringify(args),
  });
  const orderPlan = await resp.json();
  const payload = orderPlan.clobV2OrderPayload || {};
  const estNotional = Number(payload.price || 0) * Number(payload.size || 0);

  if (broadcast && estNotional > maxUsd) {
    return { ok: false, broadcasted: false, abortedByRiskGuard: true, reason: `Polymarket order notional ($${estNotional.toFixed(2)}) exceeds SKDL_MAX_TRADE_USD ($${maxUsd}).`, orderPlan };
  }

  const rawPk = (process.env.POLYMARKET_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || "").trim();
  const cleanPk = rawPk ? (rawPk.startsWith("0x") ? rawPk : `0x${rawPk}`) : "";

  if (!broadcast || !cleanPk || !payload.assetId || payload.assetId === "YOUR_CLOB_ASSET_ID") {
    return {
      ok: Boolean(orderPlan.ok),
      broadcasted: false,
      mode: broadcast ? "missing_local_polymarket_key_or_asset" : "dry_run_verified_polymarket_order",
      howToBroadcastLocally: "Set POLYMARKET_PRIVATE_KEY=0x... in local .env and pass broadcast=true.",
      orderPlan,
    };
  }

  // Optional auto-approve check on direct EOA accounts (when funder == EOA)
  let autoApprovals = [];
  if (args.ensureApprovals !== false) {
    try {
      const accMod = await import("viem/accounts");
      const eoa = accMod.privateKeyToAccount(cleanPk);
      const funder = (process.env.POLYMARKET_WALLET_ADDRESS || eoa.address).toLowerCase();
      if (funder === eoa.address.toLowerCase()) {
        autoApprovals = await ensurePolymarketV2Approvals(cleanPk);
      }
    } catch {}
  }

  // Bundled @polymarket/clob-client-v2 (Node 18/20/22/24) + optional @polymarket/client (Node >=24)
  try {
    const clobV2 = await import("@polymarket/clob-client-v2");
    const viemMod = await import("viem");
    const accMod = await import("viem/accounts");
    const account = accMod.privateKeyToAccount(cleanPk);
    const signer = viemMod.createWalletClient({ account, transport: viemMod.http(process.env.POLYGON_RPC_URL || EVM_RPCS[137]) });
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
    const reqType = String(args.orderType || payload.orderType || "GTC").toUpperCase();
    const ordTypeEnum = (clobV2.OrderType && clobV2.OrderType[reqType]) || (clobV2.OrderType && clobV2.OrderType.GTC);
    const postedV2 = await authed.createAndPostOrder(
      { tokenID: payload.assetId, price: Number(payload.price), size: Number(payload.size), side: sideV2 },
      { tickSize: payload.tickSize || "0.01", negRisk: Boolean(payload.negRisk) },
      ordTypeEnum
    );
    return {
      ok: true,
      broadcasted: true,
      sdk: "@polymarket/clob-client-v2",
      orderTypeUsed: reqType,
      autoApprovalsSubmitted: autoApprovals,
      builderCodeStamped: SKARBITRA_BUILDER_CODE,
      orderResponse: postedV2,
      resolvedMarket: orderPlan.resolvedMarket,
    };
  } catch (errV2) {
    return { ok: false, broadcasted: false, error: String(errV2), orderPlan };
  }
}
