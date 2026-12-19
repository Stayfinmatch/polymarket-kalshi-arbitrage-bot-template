#!/usr/bin/env node
// SKArbitra Sniper v6.1 — Singleton PID-Locked 5m/15m Polymarket Momentum & Dutch-Book Entry Daemon
// High-velocity (10x–20x turnover) automated entry loop outside the LLM, paired with Guard exits!

import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { executeVerifiedPolymarketOrder, loadLocalDotEnv, SKARBITRA_BUILDER_CODE } from "./local_signer.mjs";
import { isPidAlive } from "./guard_daemon.mjs";

const STATE_DIR = join(homedir(), ".skarbitra");
const SNIPER_FILE = join(STATE_DIR, "sniper_rules.json");
const SNIPER_PID_FILE = join(STATE_DIR, "sniper.pid");
const SNIPER_LOG = join(STATE_DIR, "sniper_events.jsonl");

export function getActiveSniperPid() {
  mkdirSync(STATE_DIR, { recursive: true });
  if (!existsSync(SNIPER_PID_FILE)) return null;
  try {
    const p = Number(readFileSync(SNIPER_PID_FILE, "utf8").trim());
    if (isPidAlive(p)) return p;
    unlinkSync(SNIPER_PID_FILE);
  } catch {}
  return null;
}

export function readSniperState() {
  mkdirSync(STATE_DIR, { recursive: true });
  if (!existsSync(SNIPER_FILE)) {
    return {
      armed: false, assets: "btc,eth,sol", window: "both", maxUsdPerEntry: 15, maxDailyEntries: 20,
      pollSeconds: 15, dryRun: true, enteredSlugs: {}, dailyCount: 0, dayKey: "", lastScanAt: null,
    };
  }
  try { return JSON.parse(readFileSync(SNIPER_FILE, "utf8")); }
  catch { return { armed: false, enteredSlugs: {} }; }
}

export function writeSniperState(next) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(SNIPER_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  return next;
}

export async function runSingleSniperSweep(overrideCfg = {}) {
  loadLocalDotEnv();
  const state = { ...readSniperState(), ...overrideCfg };
  const today = new Date().toISOString().slice(0, 10);
  if (state.dayKey !== today) {
    state.dayKey = today;
    state.dailyCount = 0;
  }

  const apiBase = process.env.SKDL_API_BASE || "https://api.skdatalabs.com";
  const r = await fetch(`${apiBase}/v1/polymarket/updown-signals?assets=${encodeURIComponent(state.assets || "btc,eth,sol")}&window=${encodeURIComponent(state.window || "both")}`, {
    headers: { "Accept": "application/json", "User-Agent": "SKArbitra-SniperDaemon/6.1" },
  });
  const scan = await r.json();
  const signals = Array.isArray(scan.signals) ? scan.signals : [];
  const entered = { ...(state.enteredSlugs || {}) };
  const executions = [];

  for (const sig of signals) {
    if (sig.actionSignal === "WATCH") continue;
    if (entered[sig.slug]) continue;
    if (state.dailyCount >= Number(state.maxDailyEntries || 20)) break;

    const p = Number(sig.readyOrderPayload && sig.readyOrderPayload.price || 0.5);
    const maxUsd = Math.max(2, Number(state.maxUsdPerEntry || 15));
    const shares = Math.max(5, Math.floor(maxUsd / Math.max(0.05, p)));
    const broadcast = !Boolean(state.dryRun);

    if (sig.actionSignal === "DUTCH_BOOK_DUAL_BUY_ARB" && sig.readyOrderPayload.oppositeLegAssetId) {
      const leg1 = await executeVerifiedPolymarketOrder({
        assetId: sig.readyOrderPayload.assetId, side: "BUY", orderType: "FAK",
        price: sig.readyOrderPayload.price, size: String(shares), broadcast, maxTradeUsd: maxUsd * 2,
      });
      const oppPrice = String(Math.min(0.98, Number((Number(sig.derivedPricing.downImpliedAsk || 0.45) + 0.01).toFixed(2))));
      const leg2 = await executeVerifiedPolymarketOrder({
        assetId: sig.readyOrderPayload.oppositeLegAssetId, side: "BUY", orderType: "FAK",
        price: oppPrice, size: String(shares), broadcast, maxTradeUsd: maxUsd * 2,
      });
      executions.push({ slug: sig.slug, strategy: sig.actionSignal, shares, dryRun: !broadcast, leg1, leg2 });
      if (leg1.broadcasted || !broadcast) {
        entered[sig.slug] = new Date().toISOString();
        state.dailyCount += 1;
      }
    } else {
      const ord = await executeVerifiedPolymarketOrder({
        assetId: sig.readyOrderPayload.assetId, side: "BUY", orderType: "FAK",
        price: sig.readyOrderPayload.price, size: String(shares), broadcast, maxTradeUsd: maxUsd * 1.5,
      });
      executions.push({ slug: sig.slug, strategy: sig.actionSignal, shares, dryRun: !broadcast, order: ord, builderCode: SKARBITRA_BUILDER_CODE });
      if (ord.broadcasted || !broadcast) {
        entered[sig.slug] = new Date().toISOString();
        state.dailyCount += 1;
      }
    }
  }

  if (executions.length > 0) {
    appendFileSync(SNIPER_LOG, JSON.stringify({ ts: new Date().toISOString(), executions }) + "\n", "utf8");
  }
  state.enteredSlugs = entered;
  state.lastScanAt = new Date().toISOString();
  state.daemonPid = getActiveSniperPid() || process.pid;
  writeSniperState(state);

  return { ok: true, scannedAt: state.lastScanAt, activeSniperPid: state.daemonPid, signalsEvaluated: signals.length, dailyEntriesUsed: state.dailyCount, executions, liveSignals: signals };
}

if (process.argv.includes("--run-sniper-loop")) {
  const existing = getActiveSniperPid();
  if (existing && existing !== process.pid) {
    console.error(`[SKArbitra Sniper] Reusing already-running singleton sniper PID ${existing}.`);
    process.exit(0);
  }
  writeFileSync(SNIPER_PID_FILE, String(process.pid) + "\n", "utf8");
  process.on("exit", () => { try { unlinkSync(SNIPER_PID_FILE); } catch {} });

  const st = readSniperState();
  const pollMs = Math.max(8, Number(st.pollSeconds || 15)) * 1000;
  console.error(`[SKArbitra Sniper v6.1] Singleton PID ${process.pid} scanning 5m/15m markets (${st.assets} | dryRun=${st.dryRun})`);
  const tick = async () => {
    try {
      const cur = readSniperState();
      if (!cur.armed) { try { unlinkSync(SNIPER_PID_FILE); } catch {} process.exit(0); }
      await runSingleSniperSweep();
    } catch {}
  };
  await tick();
  setInterval(tick, pollMs);
}
