#!/usr/bin/env node
// SKArbitra Guard v6.1 — Singleton PID-Locked 24/7 Polymarket Stop-Loss & Trailing-Stop Daemon
// Runs 100% OUTSIDE the LLM ($0 token burn). Uses FAK order execution & PID lockfile reuse!

import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { executeVerifiedPolymarketOrder, loadLocalDotEnv, SKARBITRA_BUILDER_CODE } from "./local_signer.mjs";

const STATE_DIR = join(homedir(), ".skarbitra");
const RULES_FILE = join(STATE_DIR, "guard_rules.json");
const PID_FILE = join(STATE_DIR, "guard.pid");
const EVENTS_LOG = join(STATE_DIR, "guard_events.jsonl");

export function ensureGuardDir() {
  mkdirSync(STATE_DIR, { recursive: true });
}

export function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 1) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch {
    return false;
  }
}

export function getActiveGuardPid() {
  ensureGuardDir();
  if (!existsSync(PID_FILE)) return null;
  try {
    const p = Number(readFileSync(PID_FILE, "utf8").trim());
    if (isPidAlive(p)) return p;
    unlinkSync(PID_FILE);
  } catch {}
  return null;
}

export function readGuardState() {
  ensureGuardDir();
  if (!existsSync(RULES_FILE)) {
    return {
      armed: false, wallet: "", hardStopPct: 15, trailingStopPct: 10, takeProfitPct: 30,
      pollSeconds: 12, dryRun: false, highWaterMarks: {}, triggeredExits: {}, lastHeartbeatAt: null, daemonPid: null,
    };
  }
  try { return JSON.parse(readFileSync(RULES_FILE, "utf8")); }
  catch { return { armed: false, highWaterMarks: {}, triggeredExits: {} }; }
}

export function writeGuardState(next) {
  ensureGuardDir();
  writeFileSync(RULES_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}

function logGuardEvent(ev) {
  ensureGuardDir();
  appendFileSync(EVENTS_LOG, JSON.stringify({ ts: new Date().toISOString(), ...ev }) + "\n", "utf8");
}

export async function runSingleGuardSweep(overrideCfg = {}) {
  loadLocalDotEnv();
  const state = { ...readGuardState(), ...overrideCfg };
  const wallet = String(state.wallet || process.env.POLYMARKET_WALLET_ADDRESS || "").trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
    return { ok: false, error: "Valid Polygon wallet (0x...) required in --wallet or POLYMARKET_WALLET_ADDRESS." };
  }

  const hardStopPct = Math.abs(Number(state.hardStopPct || 15));
  const trailingStopPct = Math.abs(Number(state.trailingStopPct || 10));
  const takeProfitPct = Math.abs(Number(state.takeProfitPct || 30));
  const dryRun = Boolean(state.dryRun);

  const apiBase = process.env.SKDL_API_BASE || "https://api.skdatalabs.com";
  const resp = await fetch(`${apiBase}/v1/polymarket/positions-health?user=${wallet}&hardStopPct=${hardStopPct}&takeProfitPct=${takeProfitPct}`, {
    headers: { "Accept": "application/json", "User-Agent": "SKArbitra-GuardDaemon/6.1" },
  });
  const health = await resp.json();
  const positions = Array.isArray(health.positions) ? health.positions : [];

  const hwm = { ...(state.highWaterMarks || {}) };
  const fired = { ...(state.triggeredExits || {}) };
  const actions = [];

  for (const pos of positions) {
    const aid = pos.assetId;
    if (!aid || Number(pos.shares || 0) <= 0) continue;
    const bid = Number(pos.liveExitBidPrice || 0);
    const entry = Number(pos.avgEntryPrice || 0);
    if (bid <= 0) continue;

    const prevPeak = Number(hwm[aid] || entry || bid);
    const newPeak = Math.max(prevPeak, bid);
    hwm[aid] = newPeak;

    const dropFromEntryPct = entry > 0 ? ((entry - bid) / entry) * 100 : 0;
    const dropFromPeakPct = newPeak > 0 ? ((newPeak - bid) / newPeak) * 100 : 0;
    const gainFromEntryPct = entry > 0 ? ((bid - entry) / entry) * 100 : 0;

    let triggerReason = null;
    if (hardStopPct > 0 && dropFromEntryPct >= hardStopPct) triggerReason = `HARD_STOP (-${dropFromEntryPct.toFixed(2)}% vs entry ${entry})`;
    else if (trailingStopPct > 0 && newPeak > entry && dropFromPeakPct >= trailingStopPct) triggerReason = `TRAILING_STOP (-${dropFromPeakPct.toFixed(2)}% from peak ${newPeak})`;
    else if (takeProfitPct > 0 && gainFromEntryPct >= takeProfitPct) triggerReason = `TAKE_PROFIT (+${gainFromEntryPct.toFixed(2)}% vs entry ${entry})`;

    if (triggerReason && !fired[aid]) {
      const exitPrice = String(Math.max(0.01, Number((bid * 0.98).toFixed(2))));
      const execRes = await executeVerifiedPolymarketOrder({
        assetId: aid, side: "SELL", orderType: "FAK", price: exitPrice, size: String(pos.shares),
        broadcast: !dryRun, maxTradeUsd: 100000,
      });
      const rec = { assetId: aid, title: pos.title, shares: pos.shares, triggerReason, exitPrice, orderType: "FAK", dryRun, broadcasted: Boolean(execRes.broadcasted), builderCode: SKARBITRA_BUILDER_CODE };
      logGuardEvent(rec);
      actions.push({ ...rec, executionResult: execRes });
      if (execRes.broadcasted) fired[aid] = new Date().toISOString();
    }
  }

  state.wallet = wallet;
  state.highWaterMarks = hwm;
  state.triggeredExits = fired;
  state.lastHeartbeatAt = new Date().toISOString();
  state.daemonPid = getActiveGuardPid() || process.pid;
  writeGuardState(state);

  return { ok: true, wallet, checkedAt: state.lastHeartbeatAt, activeDaemonPid: state.daemonPid, monitoredPositions: positions.length, thresholds: { hardStopPct, trailingStopPct, takeProfitPct, dryRun }, highWaterMarks: hwm, triggeredActions: actions };
}

if (process.argv.includes("--run-loop")) {
  const existing = getActiveGuardPid();
  if (existing && existing !== process.pid) {
    console.error(`[SKArbitra Guard] Reusing already-running singleton watcher PID ${existing}.`);
    process.exit(0);
  }
  writeFileSync(PID_FILE, String(process.pid) + "\n", "utf8");
  process.on("exit", () => { try { unlinkSync(PID_FILE); } catch {} });

  const st = readGuardState();
  const pollMs = Math.max(5, Number(st.pollSeconds || 12)) * 1000;
  console.error(`[SKArbitra Guard v6.1] Singleton PID ${process.pid} armed for ${st.wallet} (every ${pollMs / 1000}s)`);
  const tick = async () => {
    try {
      const cur = readGuardState();
      if (!cur.armed) { try { unlinkSync(PID_FILE); } catch {} process.exit(0); }
      await runSingleGuardSweep();
    } catch (e) { logGuardEvent({ error: String(e) }); }
  };
  await tick();
  setInterval(tick, pollMs);
}
