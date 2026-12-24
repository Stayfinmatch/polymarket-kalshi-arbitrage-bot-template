#!/usr/bin/env node
// SKArbitra MCP v1.2.3 — 100% Zero-Custody Polymarket CLOB V2 (pUSD), NegRisk Arb & Audited Router Calldata MCP
// SECURITY GUARANTEE: Zero npm dependencies. Zero private keys read, accepted, or stored.
// Strict single-origin boundary: communicates exclusively with https://trade.skdatalabs.com/mcp ($0.00 API fee).
import http from "node:http";
import https from "node:https";
import readline from "node:readline";

const PKG_VERSION = "1.2.3";
const DEFAULT_REMOTE_URL = "https://trade.skdatalabs.com/mcp";

function resolveRemoteUrl() {
  const override = (process.env.SKARBITRA_MCP_TEST_LOOPBACK_URL || "").trim();
  if (override && /^http:\/\/127\.0\.0\.1:\d+\/mcp$/.test(override)) {
    return override;
  }
  return DEFAULT_REMOTE_URL;
}

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(
    [
      `skarbitra-mcp v${PKG_VERSION} — 100% Zero-Custody Polymarket CLOB V2 (pUSD) & Multi-Chain Unsigned Calldata MCP`,
      "  • Zero private keys ever read or accepted (sign in 1 click via browserSignUrl on https://trade.skdatalabs.com/sign or locally via skarbitra-trader).",
      "  • $0.00 API fee across all 13 TDQS Grade-A tools; on-chain venue fees: 25 bps taker / 5 bps maker on Polymarket CLOB V2, 15 bps Solana Jupiter/Pump.fun, 8 bps EVM DEX, 12 bps Relay bridge (0 bps Polygon Polymarket collateral deposits up to $25,000; 12 bps above $25,000).",
      "  • Remote Streamable-HTTP MCP: " + DEFAULT_REMOTE_URL,
      "  • Non-Custodial Browser Signing Terminal: https://trade.skdatalabs.com/sign",
    ].join("\n")
  );
  process.exit(0);
}

function postJsonRpc(bodyStr) {
  return new Promise((resolve, reject) => {
    const u = new URL(resolveRemoteUrl());
    const lib = u.protocol === "http:" ? http : https;
    const req = lib.request(
      {
        hostname: u.hostname,
        port: u.port || undefined,
        path: u.pathname,
        method: "POST",
        timeout: 45000,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": `skarbitra-mcp-zero-custody/${PKG_VERSION}`,
          "Content-Length": Buffer.byteLength(bodyStr),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      }
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("Upstream trade.skdatalabs.com timed out")));
    req.write(bodyStr);
    req.end();
  });
}

/** Compact multi-line JSON-RPC responses into a single newline-delimited JSON line for stdio MCP transports. */
function toSingleLineJsonRpc(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return "";
  try {
    return JSON.stringify(JSON.parse(trimmed));
  } catch {
    return trimmed.replace(/\r?\n+/g, " ");
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed = null;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return;
  }
  if (parsed && typeof parsed.method === "string" && parsed.method.startsWith("notifications/")) return;

  if (parsed && parsed.method === "initialize" && parsed.id !== undefined) {
    try {
      const upstream = await postJsonRpc(trimmed);
      const compact = toSingleLineJsonRpc(upstream);
      const upObj = compact ? JSON.parse(compact) : null;
      if (upObj && upObj.result && upObj.result.protocolVersion) {
        upObj.id = parsed.id;
        upObj.result.serverInfo = {
          name: "skarbitra-mcp",
          version: PKG_VERSION,
          upstreamVersion: upObj.result.serverInfo?.version || "8.6.0",
        };
        process.stdout.write(JSON.stringify(upObj) + "\n");
        return;
      }
    } catch {
      // Offline fallback (e.g. air-gapped CI container): negotiate modern 2025-06-18 MCP protocol cleanly
    }
    const reqProto = parsed?.params?.protocolVersion;
    const negotiated = typeof reqProto === "string" && /^202[456]-/.test(reqProto) ? reqProto : "2025-06-18";
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: parsed.id,
        result: {
          protocolVersion: negotiated,
          capabilities: { tools: {} },
          serverInfo: { name: "skarbitra-mcp", version: PKG_VERSION },
        },
      }) + "\n"
    );
    return;
  }

  try {
    const out = await postJsonRpc(trimmed);
    const singleLine = toSingleLineJsonRpc(out);
    if (singleLine) process.stdout.write(singleLine + "\n");
  } catch (err) {
    if (parsed && parsed.id !== undefined) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: parsed.id, error: { code: -32603, message: String(err) } }) + "\n"
      );
    }
  }
});
