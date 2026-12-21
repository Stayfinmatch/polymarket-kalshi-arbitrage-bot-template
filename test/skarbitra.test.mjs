import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("package.json and server.json match v1.2.1 with zero external dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const srv = JSON.parse(fs.readFileSync(path.join(rootDir, "server.json"), "utf8"));
  assert.equal(pkg.name, "skarbitra-mcp");
  assert.equal(pkg.version, "1.2.1");
  assert.equal(pkg.license, "MIT");
  assert.deepEqual(pkg.dependencies || {}, {});
  assert.equal(srv.version, "1.2.1");
  assert.equal(srv.remotes[0].url, "https://trade.skdatalabs.com/mcp");
});

test("zero private-key custody & single-origin trade.skdatalabs.com boundary in CLI binary", () => {
  const src = fs.readFileSync(path.join(rootDir, "bin/skarbitra-mcp.mjs"), "utf8");
  for (const forbidden of ["PRIVATE_KEY", "MNEMONIC", "Keypair.fromSecretKey", "privateKeyToAccount", "workers.dev"]) {
    assert.equal(src.includes(forbidden), false, `Forbidden string found: ${forbidden}`);
  }
  assert.equal(src.includes("https://trade.skdatalabs.com/mcp"), true);
});

test("MIT LICENSE file is present and non-empty", () => {
  const lic = fs.readFileSync(path.join(rootDir, "LICENSE"), "utf8");
  assert.equal(lic.includes("MIT License"), true);
});

test("stdio MCP initialize handshake responds deterministically with v1.2.1", async () => {
  const binPath = path.join(rootDir, "bin/skarbitra-mcp.mjs");
  const line = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [binPath], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("MCP stdio initialize timed out"));
    }, 5000);
    child.stdout.on("data", (chunk) => {
      out += chunk.toString("utf8");
      if (out.includes("\n")) {
        clearTimeout(timer);
        child.kill();
        resolve(out.trim().split("\n")[0]);
      }
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
  });
  const msg = JSON.parse(line);
  assert.equal(msg.result.serverInfo.name, "skarbitra-mcp");
  assert.equal(msg.result.serverInfo.version, "1.2.1");
});
