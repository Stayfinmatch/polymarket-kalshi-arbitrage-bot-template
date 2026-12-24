import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("package.json and server.json match v1.2.3 with zero external dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const srv = JSON.parse(fs.readFileSync(path.join(rootDir, "server.json"), "utf8"));
  assert.equal(pkg.name, "skarbitra-mcp");
  assert.equal(pkg.version, "1.2.3");
  assert.equal(pkg.license, "MIT");
  assert.deepEqual(pkg.dependencies || {}, {});
  assert.equal(srv.version, "1.2.3");
  assert.equal(srv.remotes[0].url, "https://trade.skdatalabs.com/mcp");
});

test("zero private-key custody & honest 25/5 bps Polymarket fee disclosure in binary & README", () => {
  const src = fs.readFileSync(path.join(rootDir, "bin/skarbitra-mcp.mjs"), "utf8");
  const readme = fs.readFileSync(path.join(rootDir, "README.md"), "utf8");
  for (const forbidden of ["PRIVATE_" + "KEY", "MNEMONIC", "Keypair." + "fromSecretKey", "privateKey" + "ToAccount", "workers.dev"]) {
    assert.equal(src.includes(forbidden), false, `Forbidden string found in bin: ${forbidden}`);
  }
  assert.equal(readme.includes("$0.05"), false, "README must not mention legacy $0.05 x402 paywall");
  assert.equal(readme.includes("0 bps extra"), false, "README must not claim 0 bps extra Polymarket fee");
  assert.equal(readme.includes("25 bps"), true, "README must disclose 25 bps taker Polymarket builder fee");
  assert.equal(readme.includes("https://trade.skdatalabs.com/sign"), true);
});

test("MIT LICENSE, glama.json, and zero-dep Dockerfile are present", () => {
  const lic = fs.readFileSync(path.join(rootDir, "LICENSE"), "utf8");
  const glama = JSON.parse(fs.readFileSync(path.join(rootDir, "glama.json"), "utf8"));
  const df = fs.readFileSync(path.join(rootDir, "Dockerfile"), "utf8");
  assert.equal(lic.includes("MIT License"), true);
  assert.equal(Array.isArray(glama.maintainers), true);
  assert.equal(df.includes("bin/skarbitra-mcp.mjs"), true);
});

test("stdio MCP initialize proxies upstream pretty-printed 2025-06-18 JSON into a single stdio line", async () => {
  // Mock upstream returning multi-line pretty-printed JSON (exact edge case flagged by Freebuff §3.3!)
  const srv = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    res.writeHead(200, { "Content-Type": "application/json" });
    if (body.method === "initialize") {
      res.end(
        JSON.stringify(
          {
            jsonrpc: "2.0",
            id: body.id,
            result: {
              protocolVersion: "2025-06-18",
              capabilities: { tools: { listChanged: false } },
              serverInfo: { name: "skarbitra-worker", version: "8.6.0" },
            },
          },
          null,
          2 // Pretty-printed multi-line response!
        )
      );
      return;
    }
    res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { tools: [{ name: "check_token_rug_risk" }] } }, null, 2));
  });

  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  try {
    const binPath = path.join(rootDir, "bin/skarbitra-mcp.mjs");
    const lines = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [binPath], {
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...process.env, SKARBITRA_MCP_TEST_LOOPBACK_URL: `http://127.0.0.1:${port}/mcp` },
      });
      const received = [];
      let buf = "";
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error("MCP stdio handshake timed out"));
      }, 5000);
      child.stdout.on("data", (chunk) => {
        buf += chunk.toString("utf8");
        const parts = buf.split("\n");
        buf = parts.pop() || "";
        for (const p of parts) {
          if (p.trim()) received.push(p);
        }
        if (received.length >= 2) {
          clearTimeout(timer);
          child.kill();
          resolve(received);
        }
      });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }) + "\n");
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) + "\n");
    });

    const initMsg = JSON.parse(lines[0]);
    assert.equal(initMsg.result.protocolVersion, "2025-06-18");
    assert.equal(initMsg.result.serverInfo.name, "skarbitra-mcp");
    assert.equal(initMsg.result.serverInfo.version, "1.2.3");
    assert.equal(initMsg.result.serverInfo.upstreamVersion, "8.6.0");

    const listMsg = JSON.parse(lines[1]);
    assert.equal(listMsg.result.tools.length, 1);
  } finally {
    srv.close();
  }
});

test("stdio MCP initialize falls back cleanly to 2025-06-18 when offline", async () => {
  const binPath = path.join(rootDir, "bin/skarbitra-mcp.mjs");
  const line = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [binPath], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, SKARBITRA_MCP_TEST_LOOPBACK_URL: "http://127.0.0.1:1/mcp" },
    });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Offline initialize fallback timed out"));
    }, 5000);
    child.stdout.on("data", (chunk) => {
      out += chunk.toString("utf8");
      if (out.includes("\n")) {
        clearTimeout(timer);
        child.kill();
        resolve(out.trim().split("\n")[0]);
      }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 7, method: "initialize", params: {} }) + "\n");
  });
  const msg = JSON.parse(line);
  assert.equal(msg.id, 7);
  assert.equal(msg.result.protocolVersion, "2025-06-18");
  assert.equal(msg.result.serverInfo.version, "1.2.3");
});
