#!/usr/bin/env python3
"""
Polymarket vs Kalshi L2 Arbitrage, CLOB Slippage & Hyperliquid HIP-3 Quant Bot
==============================================================================
Zero-dependency Python 3.9+ reference bot powered by SK Data Labs Native Quant Engine.

Supports 3 automatic transport modes:
  1. API.market Flat-Rate REST (`API_MARKET_KEY` env var) — best for 24/7 polling
     Get key: https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant
  2. Apify Always-Warm Standby REST (`APIFY_TOKEN` env var) — Pay-Per-Event
     Get token: https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp
  3. Zero-Auth Instant Preview (`https://api.skdatalabs.com/mcp`, 6 free calls/24h)
     Automatically used when `--once` is run before setting an API key!
"""
import argparse
import hashlib
import json
import os
import ssl
import sys
import time
import urllib.error as uerr
import urllib.parse as uparse
import urllib.request as ureq
from datetime import datetime, timezone

API_MARKET_BASE = "https://prod.api.market/api/v1/sk-data-labs/polymarket-kalshi-hip3-quant"
APIFY_STANDBY_BASE = "https://skdatalabs--polymarket-kalshi-hyperliquid-rugcheck-mcp.apify.actor"
X402_BAZAAR_BASE = "https://polymarket-intel-x402.injured187.workers.dev"
FREEMIUM_MCP_URL = "https://api.skdatalabs.com/mcp"

REST_TO_X402_PATH = {
    "/v1/arbitrage/polymarket-kalshi": "/v1/prediction-markets/arbitrage",
    "/v1/polymarket/orderbook-slippage": "/v1/polymarket/orderbook-edge",
    "/v1/polymarket/alpha-movers": "/v1/polymarket/alpha-movers",
    "/v1/arbitrage/hyperliquid-hip3": "/v1/hl/hip3-arbitrage",
    "/v1/crypto/token-rugcheck": "/v1/crypto/token-risk",
}

REST_TO_MCP_TOOL = {
    "/v1/arbitrage/polymarket-kalshi": "preview_polymarket_kalshi_arbitrage",
    "/v1/polymarket/orderbook-slippage": "preview_polymarket_orderbook_slippage",
    "/v1/polymarket/alpha-movers": "preview_polymarket_alpha_movers",
    "/v1/arbitrage/hyperliquid-hip3": "scan_hyperliquid_hip3_arbitrage",
    "/v1/crypto/token-rugcheck": "check_token_rug_risk",
}

SSL_CTX = ssl.create_default_context()


def load_dotenv_if_present(path: str = ".env") -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, _, v = line.partition("=")
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ and v:
                os.environ[k] = v


class QuantApiClient:
    def __init__(self, api_market_key: str = "", apify_token: str = "", timeout: int = 25, http_fn=None):
        self.api_market_key = (api_market_key or os.environ.get("API_MARKET_KEY", "")).strip()
        self.apify_token = (apify_token or os.environ.get("APIFY_TOKEN", "")).strip()
        self.timeout = timeout
        self._http_fn = http_fn

    @property
    def mode(self) -> str:
        if self.api_market_key:
            return "API.MARKET_PRO_REST"
        if self.apify_token:
            return "APIFY_STANDBY_REST"
        if os.environ.get("USE_X402_AWAL", "").strip() in ("1", "true", "yes"):
            return "COINBASE_X402_BAZAAR_USDC"
        return "ZERO_AUTH_FREEMIUM_PREVIEW"

    def _raw_request(self, url: str, method: str = "GET", headers: dict | None = None, body: dict | None = None) -> tuple[int, dict]:
        if self._http_fn is not None:
            return self._http_fn(url, method, headers or {}, body)
        req_headers = {
            "Accept": "application/json",
            "User-Agent": "SKDataLabs-QuantBot-Template/1.0 (+https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template)",
        }
        if headers:
            req_headers.update(headers)
        data = None
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            req_headers["Content-Type"] = "application/json"
        req = ureq.Request(url, data=data, headers=req_headers, method=method)
        try:
            with ureq.urlopen(req, timeout=self.timeout, context=SSL_CTX) as resp:
                txt = resp.read().decode("utf-8", "replace")
                return resp.status, (json.loads(txt) if txt.strip() else {})
        except uerr.HTTPError as e:
            txt = e.read().decode("utf-8", "replace")
            try:
                return e.code, json.loads(txt)
            except Exception:
                return e.code, {"error": f"HTTP {e.code}: {txt[:300]}"}

    def call_endpoint(self, path: str, params: dict | None = None) -> dict:
        clean_params = {k: v for k, v in (params or {}).items() if v is not None and v != ""}
        qs = f"?{uparse.urlencode(clean_params)}" if clean_params else ""

        if self.api_market_key:
            _, data = self._raw_request(
                f"{API_MARKET_BASE}{path}{qs}",
                method="GET",
                headers={"x-api-market-key": self.api_market_key},
            )
            return data

        if self.apify_token:
            _, data = self._raw_request(
                f"{APIFY_STANDBY_BASE}{path}{qs}",
                method="GET",
                headers={"Authorization": f"Bearer {self.apify_token}"},
            )
            return data

        if os.environ.get("USE_X402_AWAL", "").strip() in ("1", "true", "yes"):
            import subprocess as _sp
            x402_url = f"{X402_BAZAAR_BASE}{REST_TO_X402_PATH[path]}{qs}"
            proc = _sp.run(["npx", "--yes", "awal@latest", "x402", "pay", x402_url], capture_output=True, text=True, timeout=60)
            out = proc.stdout.strip()
            j_start = out.find("{")
            if proc.returncode == 0 and j_start != -1:
                return json.loads(out[j_start:])
            return {"error": f"x402 awal failed ({proc.returncode}): {(proc.stderr or out)[:240]}"}

        # Zero-key preview fallback over Streamable-HTTP MCP (6 free calls/24h per IP)
        tool_name = REST_TO_MCP_TOOL[path]
        _, rpc = self._raw_request(
            FREEMIUM_MCP_URL,
            method="POST",
            body={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": {"name": tool_name, "arguments": clean_params},
            },
        )
        txt = (((rpc.get("result") or {}).get("content") or [{}])[0]).get("text", "{}")
        try:
            return json.loads(txt)
        except Exception:
            return {"error": txt or str(rpc)}


class AlertDeduplicator:
    """Prevents spamming Telegram/Discord with the same spread inside cooldown_sec."""
    def __init__(self, state_file: str = ".seen_quant_alerts.json", cooldown_sec: int = 1800):
        self.state_file = state_file
        self.cooldown_sec = cooldown_sec
        self._seen: dict[str, float] = {}
        if os.path.exists(state_file):
            try:
                self._seen = json.loads(open(state_file, "r", encoding="utf-8").read())
            except Exception:
                self._seen = {}

    def should_send(self, key: str) -> bool:
        now = time.time()
        self._seen = {k: ts for k, ts in self._seen.items() if now - ts < self.cooldown_sec}
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:20]
        if digest in self._seen:
            return False
        self._seen[digest] = now
        try:
            with open(self.state_file, "w", encoding="utf-8") as f:
                json.dump(self._seen, f)
        except Exception:
            pass
        return True


def send_alerts(lines: list[str]) -> None:
    if not lines:
        return
    msg = "\n".join(lines)
    tg_tok = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    discord_url = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()

    if tg_tok and tg_chat:
        payload = json.dumps({"chat_id": tg_chat, "text": msg, "disable_web_page_preview": True}).encode("utf-8")
        req = ureq.Request(
            f"https://api.telegram.org/bot{tg_tok}/sendMessage",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with ureq.urlopen(req, timeout=12, context=SSL_CTX):
                print("  [ALERT SENT] Telegram notification delivered.")
        except Exception as exc:
            print(f"  [WARN] Telegram alert failed: {exc}")

    if discord_url:
        payload = json.dumps({"content": msg[:1950]}).encode("utf-8")
        req = ureq.Request(
            discord_url,
            data=payload,
            headers={"Content-Type": "application/json", "User-Agent": "SKDataLabs-QuantBot/1.0"},
            method="POST",
        )
        try:
            with ureq.urlopen(req, timeout=12, context=SSL_CTX):
                print("  [ALERT SENT] Discord webhook delivered.")
        except Exception as exc:
            print(f"  [WARN] Discord alert failed: {exc}")


def run_token_honeypot_check(client: QuantApiClient, address: str, chain: str = "") -> int:
    print(f"\n[7-CHAIN TOKEN AUDIT] Checking {address} ({chain or 'auto'}) via {client.mode}...")
    res = client.call_endpoint("/v1/crypto/token-rugcheck", {"address": address, "chain": chain})
    if res.get("upgradeRequired") or res.get("status") == "FREEMIUM_QUOTA_REACHED":
        print_upgrade_banner(res)
        return 2
    if res.get("error"):
        print(f"  [ERROR] {res['error']}")
        return 1
    print(f"  Symbol / Name      : {res.get('symbol')} ({res.get('name')}) on {str(res.get('chain', '')).upper()}")
    print(f"  Verdict            : {res.get('verdict')} -> {res.get('recommendedAction')} (Risk {res.get('riskScore')}/100)")
    print(f"  Price / Liquidity  : ${res.get('priceUsd')} | DEX Liquidity ${res.get('liquidityUsd')}")
    print(f"  Buy / Sell Tax     : {res.get('buyTaxPct')}% / {res.get('sellTaxPct')}% | Top-10 Holders: {res.get('top10HolderPct')}%")
    flags = res.get("redFlags") or []
    print(f"  Red Flags          : {', '.join(flags) if flags else 'None detected across ' + ', '.join(res.get('sourcesChecked') or [])}")
    return 0


def print_upgrade_banner(payload: dict | None = None) -> None:
    print("\n" + "=" * 78)
    print("  [UNLOCK 24/7 POLLING] Free zero-auth daily preview quota reached (or no key set):")
    print("  -> Option 1 (Flat-Rate REST, 30 Free Calls or $9-$79/mo):")
    print("     https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant")
    print("  -> Option 2 (Pay-Per-Event REST & MCP, $1.20-$3.50 / 1,000 calls):")
    print("     https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp")
    print("  -> Option 3 (Zero-Signup Base USDC via Coinbase x402 Bazaar, $0.005-$0.02/call):")
    print("     https://polymarket-intel-x402.injured187.workers.dev/.well-known/x402.json")
    if payload and payload.get("freeQuota"):
        print(f"  -> Status: {payload['freeQuota']}")
    print("=" * 78)


def run_single_scan(client: QuantApiClient, args, dedup: AlertDeduplicator) -> int:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    print(f"\n[{now_str}] Scanning Prediction Markets & Hyperliquid HIP-3 ({client.mode})...")
    alert_lines: list[str] = []

    # 1. Polymarket vs Kalshi Cross-Venue Arbitrage
    arb = client.call_endpoint("/v1/arbitrage/polymarket-kalshi", {"query": args.query})
    if arb.get("upgradeRequired") or arb.get("status") == "FREEMIUM_QUOTA_REACHED":
        print_upgrade_banner(arb)
        return 2

    pairs = arb.get("opportunities") or []
    print(
        f"  [1/2 Polymarket vs Kalshi] Scanned {arb.get('scannedPolymarketMarkets', 0)} Polymarket & "
        f"{arb.get('scannedKalshiMarkets', 0)} Kalshi markets -> {len(pairs)} verified contract twins."
    )

    qualifying_pairs = [
        p for p in pairs
        if float(p.get("probDivergencePct", 0)) >= args.min_divergence
        and (not args.only_executable or p.get("isFeeAdjustedExecutableArb") is True)
    ]

    for idx, p in enumerate(qualifying_pairs[:5], 1):
        pm = p.get("polymarket") or {}
        km = p.get("kalshi") or {}
        net_edge = p.get("feeAdjustedNetEdgePct", p.get("netArbProfitPct", 0))
        gross_edge = p.get("grossSpreadPct", p.get("netArbProfitPct", 0))
        rule_risk = p.get("resolutionRuleRisk", "VERIFY_RULES")
        print(
            f"    #{idx} [{p.get('matchQuality')}] Div {p.get('probDivergencePct')}% | "
            f"Gross {gross_edge}% | Fee-Adj Net {net_edge}% | RuleRisk={rule_risk}\n"
            f"       Strategy: {p.get('strategy')}\n"
            f"       Poly: {pm.get('question')} | Kalshi: {km.get('ticker')} ({km.get('title')})"
        )

        # Verify live L2 CLOB VWAP slippage on the #1 candidate before alerting
        slip_note = ""
        if idx == 1 and pm.get("question") and not args.skip_slippage:
            slip = client.call_endpoint("/v1/polymarket/orderbook-slippage", {"query": pm["question"][:60]})
            mkt = slip.get("market") or {}
            if mkt:
                s500 = mkt.get("slippage500UsdBps")
                s2500 = mkt.get("slippage2500UsdBps")
                slip_note = f" | CLOB L2 Slippage: $500={s500}bps, $2.5K={s2500}bps ({slip.get('executionVerdict')})"
                print(f"      {slip_note.lstrip(' |')}")

        key = f"arb:{km.get('ticker')}:{round(float(p.get('probDivergencePct', 0)), 0)}"
        if dedup.should_send(key):
            alert_lines.append(
                f"🎯 [POLY-KALSHI SPREAD] {km.get('ticker')}: Div {p.get('probDivergencePct')}% | "
                f"Fee-Adj Net {net_edge}% (RuleRisk: {rule_risk})\n"
                f"• {p.get('strategy')}{slip_note}\n• {pm.get('url', '')}"
            )

    if not pairs and arb.get("topPolymarketBenchmarks"):
        top_bm = arb["topPolymarketBenchmarks"][0]
        print(f"    (0 twins >= 0.58 right now; top liquid Poly benchmark: {top_bm.get('question')} @ {top_bm.get('yesProbPct')}%)")

    # 2. Hyperliquid HIP-3 Cross-Builder Perp Dispersion & Funding APR
    hip3 = client.call_endpoint(
        "/v1/arbitrage/hyperliquid-hip3",
        {"query": args.hip3_query, "minSpreadBps": args.hip3_min_bps, "limit": 5},
    )
    if not (hip3.get("upgradeRequired") or hip3.get("status") == "FREEMIUM_QUOTA_REACHED"):
        cb_pairs = hip3.get("crossBuilderArbitrage") or []
        print(
            f"  [2/2 Hyperliquid HIP-3] Builders {hip3.get('activeBuildersScanned', [])} | "
            f"{hip3.get('scannedMarketsCount', 0)} perps | {len(cb_pairs)} cross-builder spreads >= {args.hip3_min_bps} bps."
        )
        for p in cb_pairs[:3]:
            asset = p.get("asset")
            bps = p.get("priceSpreadBps", 0)
            f_apr = p.get("fundingSpreadAprPct", 0)
            strat = p.get("deltaNeutralFundingStrategy", "")
            print(f"    • {asset}: Mark Spread {bps} bps | Net Funding {f_apr}% APR -> {strat}")
            if float(bps) >= args.hip3_min_bps and dedup.should_send(f"hip3:{asset}:{round(float(bps), -1)}"):
                alert_lines.append(f"⚡ [HYPERLIQUID HIP-3] {asset}: {bps} bps mark spread | {f_apr}% APR funding\n• {strat}")

        if not cb_pairs:
            for m in (hip3.get("topMarkets") or [])[:3]:
                print(
                    f"    • {m.get('coin')} ({m.get('builder')}): Mark ${m.get('markPx')} | "
                    f"Basis {m.get('oracleBasisBps')} bps | Funding {m.get('fundingAprPct')}% APR"
                )

    if alert_lines:
        send_alerts([f"📊 SK Quant Bot Alert ({now_str})"] + alert_lines)

    if client.mode == "ZERO_AUTH_FREEMIUM_PREVIEW":
        print_upgrade_banner()
    return 0


def build_arg_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Polymarket-Kalshi L2 Arbitrage & Hyperliquid HIP-3 Quant Bot")
    p.add_argument("--once", action="store_true", help="Run a single scan and exit (default if --loop not set)")
    p.add_argument("--loop", action="store_true", help="Poll continuously every --interval seconds")
    p.add_argument("--interval", type=int, default=180, help="Polling interval in seconds for --loop (default: 180)")
    p.add_argument("--query", default="", help="Optional Polymarket/Kalshi keyword filter (e.g. 'Fed', 'Bitcoin')")
    p.add_argument("--min-divergence", type=float, default=1.5, help="Minimum probability divergence %% to display/alert (default: 1.5)")
    p.add_argument("--only-executable", action="store_true", help="Only alert when isFeeAdjustedExecutableArb is True")
    p.add_argument("--skip-slippage", action="store_true", help="Skip secondary CLOB L2 VWAP slippage walk")
    p.add_argument("--hip3-query", default="", help="Optional Hyperliquid HIP-3 ticker filter (e.g. 'NVDA', 'TSLA')")
    p.add_argument("--hip3-min-bps", type=float, default=8.0, help="Minimum HIP-3 cross-builder spread in bps (default: 8.0)")
    p.add_argument("--check-token", default="", help="Run 7-chain token honeypot & holder audit on an EVM 0x... or Solana mint address")
    p.add_argument("--chain", default="", help="Optional chain for --check-token (base, ethereum, solana, arbitrum, bsc, polygon, optimism)")
    return p


def main() -> int:
    load_dotenv_if_present()
    args = build_arg_parser().parse_args()
    client = QuantApiClient()
    dedup = AlertDeduplicator()

    if args.check_token:
        return run_token_honeypot_check(client, args.check_token, args.chain)

    if args.loop and client.mode == "ZERO_AUTH_FREEMIUM_PREVIEW":
        print("[!] Continuous --loop polling requires API_MARKET_KEY or APIFY_TOKEN in .env.")
        print_upgrade_banner()
        return 2

    if not args.loop:
        return run_single_scan(client, args, dedup)

    print(f"Starting continuous quant polling loop (every {args.interval}s via {client.mode})...")
    while True:
        try:
            run_single_scan(client, args, dedup)
        except KeyboardInterrupt:
            print("\nStopped by user.")
            return 0
        except Exception as exc:
            print(f"  [LOOP ERROR] {exc}")
        time.sleep(max(15, args.interval))


if __name__ == "__main__":
    sys.exit(main())
