#!/usr/bin/env node
// SKArbitra MCP v1.2.2 — 100% Zero-Custody Polymarket CLOB V2 (pUSD), NegRisk Arb & Audited Router Calldata MCP
// SECURITY GUARANTEE: Zero npm dependencies. Zero private keys read, accepted, or stored.
// Strict single-origin boundary: communicates exclusively with https://trade.skdatalabs.com/mcp ($0.00 API fee).
import https from "node:https";
import readline from "node:readline";

const PKG_VERSION = "1.2.2";
const REMOTE_URL = "https://trade.skdatalabs.com/mcp";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(
    [
      `skarbitra-mcp v${PKG_VERSION} — 100% Zero-Custody Polymarket CLOB V2 (pUSD) & Multi-Chain Unsigned Calldata MCP`,
      "  • Zero private keys ever read or accepted (pair with companion CLI skarbitra-trader or @polymarket/client for local signing).",
      "  • 0 bps extra trader surcharge on Polymarket CLOB V2 orders; 8 bps audited Velora v6.2 / KyberSwap v1 EVM quotes.",
      "  • Remote Streamable-HTTP MCP: " + REMOTE_URL,
      "  • Public Technical Docs & OpenAPI 3.1 Spec: https://trade.skdatalabs.com/docs",
    ].join("\n")
  );
  process.exit(0);
}

function postJsonRpc(bodyStr) {
  return new Promise((resolve, reject) => {
    const u = new URL(REMOTE_URL);
    const req = https.request(
      {
        hostname: u.hostname,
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
  if (parsed && parsed.method === "initialize" && parsed.id !== undefined) {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: parsed.id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "skarbitra-mcp", version: PKG_VERSION },
        },
      }) + "\n"
    );
    return;
  }
  if (parsed && typeof parsed.method === "string" && parsed.method.startsWith("notifications/")) return;
  try {
    const out = await postJsonRpc(trimmed);
    if (out && out.trim()) process.stdout.write(out.trim() + "\n");
  } catch (err) {
    if (parsed && parsed.id !== undefined) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: parsed.id, error: { code: -32603, message: String(err) } }) + "\n"
      );
    }
  }
});
