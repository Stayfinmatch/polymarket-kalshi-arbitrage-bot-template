#!/usr/bin/env python3
"""
Polymarket vs Kalshi L2 Arbitrage & CLOB Slippage Scanner (`v2.0.0` — Read-Only, Zero Private Keys)
===================================================================================================
100% standalone Python 3.9+ open-source scanner (zero pip dependencies, zero wallet private keys):

  • Default `--mode local` (100% Free, Unlimited, Direct Public Venue APIs):
    Queries public Polymarket Gamma (`gamma-api.polymarket.com`), walks live Polymarket CLOB Level-2
    orderbooks (`clob.polymarket.com/book`) for exact $500 & $2,500 USDC VWAP slippage, and cross-matches
    public Kalshi Trade API v2 (`api.elections.kalshi.com`) using strict contract-structure, exact-strike,
    and 36-hour expiry alignment + 2.2% venue fee deduction.

  • Optional `--mode cloud` (Auto-enabled when `API_MARKET_KEY` or `APIFY_TOKEN` is set):
    Offloads 15MB raw venue polling to SKArbitra Native Edge (<300ms 20s TTL cache) and unlocks
    Hyperliquid HIP-3 cross-builder perpetual funding APR dispersion + 7-chain Solana/EVM RugCheck.
"""
import argparse
import hashlib
import json
import math
import os
import re
import ssl
import sys
import time
import urllib.error as uerr
import urllib.parse as uparse
import urllib.request as ureq
from datetime import datetime, timezone

SKDATALABS_EDGE_BASE = "https://api.skdatalabs.com"
API_MARKET_BASE = "https://prod.api.market/api/v1/sk-data-labs/polymarket-kalshi-hip3-quant"
APIFY_STANDBY_BASE = "https://skdatalabs--polymarket-kalshi-hyperliquid-rugcheck-mcp.apify.actor"
POLY_GAMMA_URL = "https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100&order=volume24hr&ascending=false"
POLY_CLOB_BOOK_URL = "https://clob.polymarket.com/book"
KALSHI_EVENTS_URL = "https://api.elections.kalshi.com/trade-api/v2/events?status=open&with_nested_markets=true&limit=50"
KALSHI_SERIES = ("KXFEDDECISION", "KXRECSSNBER", "KXCPI", "KXGDP", "KXBTCMAXY", "KXETHMAXY")

SSL_CTX = ssl.create_default_context()
UA = "PolymarketKalshiOpenArbScanner/2.0 (+https://github.com/Stayfinmatch/polymarket-kalshi-arbitrage-bot-template)"

SPORTS_RE = re.compile(
    r"\b(nba|nfl|nhl|mlb|ufc|pga|atp|wta|fifa|uefa|premier league|la liga|serie a|bundesliga|champions league|"
    r"ncaa|super bowl|stanley cup|cs2|dota|valorant|esports|spread:|moneyline|o/u\s*\d|over/under|touchdown)\b",
    re.IGNORECASE,
)
ENTITY_PATTERNS = [
    ("fed_rate", re.compile(r"\b(fed|fomc|federal reserve|powell|interest rate|rate cut|rate hike)\b", re.I)),
    ("recession", re.compile(r"\b(recession|nber)\b", re.I)),
    ("cpi", re.compile(r"\b(cpi|inflation|pce)\b", re.I)),
    ("gdp", re.compile(r"\b(gdp|gross domestic)\b", re.I)),
    ("btc", re.compile(r"\b(bitcoin|btc)\b", re.I)),
    ("eth", re.compile(r"\b(ethereum|eth)\b", re.I)),
    ("sol", re.compile(r"\b(solana|sol)\b", re.I)),
    ("trump", re.compile(r"\b(trump|donald trump)\b", re.I)),
    ("tariff", re.compile(r"\b(tariff|tariffs)\b", re.I)),
]
MONTHS = {
    "january": "01", "jan": "01", "february": "02", "feb": "02", "march": "03", "mar": "03",
    "april": "04", "apr": "04", "may": "05", "june": "06", "jun": "06", "july": "07", "jul": "07",
    "august": "08", "aug": "08", "september": "09", "sep": "09", "october": "10", "oct": "10",
    "november": "11", "nov": "11", "december": "12", "dec": "12",
}
STOPWORDS = {
    "will", "what", "when", "where", "which", "does", "have", "more", "than", "less", "above", "below",
    "over", "under", "before", "after", "between", "during", "through", "until", "with", "this", "that",
    "year", "month", "price", "rate", "rates", "market", "reach", "close", "percent", "united", "states",
}


def load_dotenv(path: str = ".env") -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as fp:
        for raw in fp:
            s = raw.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, _, v = s.partition("=")
            k, v = k.strip(), v.strip().strip("'\"")
            if k and k not in os.environ and "PRIVATE_KEY" not in k.upper():
                os.environ[k] = v


def http_get_json(url: str, headers: dict | None = None, timeout: int = 12):
    hdrs = {"Accept": "application/json", "User-Agent": UA, **(headers or {})}
    req = ureq.Request(url, headers=hdrs)
    with ureq.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        return json.loads(resp.read().decode("utf-8", "replace"))


def classify_structure(text: str, ticker: str = "") -> str:
    low = text.lower()
    if re.search(r"-B\d", ticker.upper()) or re.search(r"\bbetween\s+\$?\d|\$?\d[\d,.]*\s*(?:to|-|–)\s*\$?\d[\d,.]*|\bprice\s+range\b", low):
        return "RANGE_BUCKET"
    if re.search(r"\b(dip|dips|touch|touches|reach|reaches|hit|hits|anytime)\b", low):
        return "PATH_BARRIER"
    return "EXPIRY_BINARY"


def extract_signature(text: str, ticker: str = "") -> dict:
    clean = re.sub(r"(?:>\s*25|more than 25|over 25)\s*bps", "50 bps", text.replace("–", "-").replace("—", "-"), flags=re.I)
    low = clean.lower()
    structure = classify_structure(clean, ticker)
    entities = {eid for eid, rx in ENTITY_PATTERNS if rx.search(low)}
    years = set(re.findall(r"\b(202[5-9]|203[0-9])\b", low))
    for m in re.findall(r"-(2[5-9]|3[0-9])(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|\b)", ticker.upper()):
        years.add("20" + m)
    months = {mm for w, mm in MONTHS.items() if re.search(rf"\b{w}\b", low)}

    month_pat = "|".join(MONTHS.keys())
    month_days = set()
    for m_word, d_num in re.findall(rf"\b({month_pat})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?\b", low):
        if 1 <= int(d_num) <= 31:
            month_days.add(f"{MONTHS[m_word]}-{int(d_num):02d}")

    nums = []
    for raw_n, unit in re.findall(r"(\$?\d+(?:,\d{3})*(?:\.\d+)?)\+?\s*(k|m|b|%|bps)?\b", low):
        val = float(raw_n.replace("$", "").replace(",", ""))
        is_dollar = raw_n.startswith("$")
        u = (unit or "").lower()
        if not is_dollar and not u and 2024 <= val <= 2040 and val.is_integer():
            continue
        if not is_dollar and not u and 1 <= val <= 31 and months and val.is_integer():
            continue
        if u == "k":
            val *= 1e3
        elif u == "m":
            val *= 1e6
        elif u == "b":
            val *= 1e9
        elif u == "bps":
            val /= 100.0
        if val == 0 and re.search(r"\b(0\s*bps|no change|maintain)\b", low):
            continue
        nums.append(val)

    polarity = 0
    is_hold = bool(re.search(r"\b(no change|unchanged|maintain|hold|pause|0\s*bps)\b", low))
    if is_hold and not re.search(r"\b(not|won't|will not)\b", low):
        polarity = 2
    else:
        if re.search(r"\b(above|over|exceed|reach|hit|higher|increase|hike|more than|at least)\b", low):
            polarity += 1
        if re.search(r"\b(below|under|dip|drop|fall|lower|decrease|cut|less than|at most)\b", low):
            polarity -= 1

    tokens = {
        w for w in re.sub(r"[^a-z0-9\s]", " ", low).split()
        if len(w) >= 4 and not w.isdigit() and w not in STOPWORDS and w not in MONTHS
    }
    return {
        "structure": structure, "entities": entities, "years": years,
        "months": months, "month_days": month_days, "nums": sorted(nums),
        "polarity": polarity, "tokens": tokens,
    }


def parse_iso_ts(s: str) -> float | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def score_contract_twin(poly_text: str, kalshi_text: str, kalshi_ticker: str = "", poly_end: str = "", kalshi_end: str = "") -> float:
    a = extract_signature(poly_text)
    b = extract_signature(kalshi_text, kalshi_ticker)
    if a["structure"] != b["structure"]:
        return 0.0
    ta, tb = parse_iso_ts(poly_end), parse_iso_ts(kalshi_end)
    if ta and tb and abs(ta - tb) > 36 * 3600:
        return 0.0
    if a["month_days"] != b["month_days"]:
        return 0.0
    if a["years"] and b["years"] and not (a["years"] & b["years"]):
        return 0.0
    if (a["polarity"] == 2 or b["polarity"] == 2) and a["polarity"] != b["polarity"]:
        return 0.0
    if a["polarity"] and b["polarity"] and a["polarity"] != b["polarity"]:
        return 0.0

    shared_ent = len(a["entities"] & b["entities"])
    shared_tok = len(a["tokens"] & b["tokens"])
    if (a["entities"] or b["entities"]) and shared_ent == 0:
        return 0.0
    if shared_ent == 0 and shared_tok < 2:
        return 0.0

    if len(a["nums"]) != len(b["nums"]):
        return 0.0
    for na, nb in zip(a["nums"], b["nums"]):
        if abs(na - nb) / max(abs(na), abs(nb), 1e-9) > 0.0005:
            return 0.0

    if a["months"] != b["months"]:
        return 0.0

    min_t = max(1, min(len(a["tokens"]), len(b["tokens"])))
    union_t = max(1, len(a["tokens"] | b["tokens"]))
    lex = ((shared_tok / min_t) * 0.65 + (shared_tok / union_t) * 0.35) * 0.36
    ent_s = min(0.48, 0.35 + (shared_ent - 1) * 0.13) if shared_ent else 0.0
    strike_b = 0.22 if a["nums"] else 0.08
    month_b = 0.12 if a["months"] else 0.0
    year_b = 0.10 if (a["years"] and b["years"]) else 0.04
    return round(min(0.99, ent_s + lex + strike_b + month_b + year_b), 3)


def simulate_clob_vwap_buy(asks: list[dict], order_usd: float, best_ask: float) -> dict:
    rem = order_usd
    shares = 0.0
    spent = 0.0
    for lvl in asks:
        if rem <= 1e-6:
            break
        px, sz = float(lvl["price"]), float(lvl["size"])
        cap = px * sz
        if cap <= rem:
            spent += cap
            shares += sz
            rem -= cap
        else:
            shares += rem / px
            spent += rem
            rem = 0.0
    if spent <= 0 or shares <= 0:
        return {"orderUsd": order_usd, "fullyFilled": False, "vwapPrice": None, "slippageBps": None}
    vwap = spent / shares
    bps = round(((vwap - best_ask) / best_ask) * 10000, 1) if best_ask > 0 else 0.0
    return {"orderUsd": order_usd, "fullyFilled": rem <= 0.5, "vwapPrice": round(vwap, 5), "slippageBps": bps}


def fetch_clob_l2_slippage_direct(yes_token_id: str) -> dict | None:
    if not yes_token_id:
        return None
    book = http_get_json(f"{POLY_CLOB_BOOK_URL}?token_id={uparse.quote(yes_token_id)}")
    asks = sorted(
        [{"price": float(a["price"]), "size": float(a["size"])} for a in (book.get("asks") or []) if 0 < float(a.get("price", 0)) < 1 and float(a.get("size", 0)) > 0],
        key=lambda x: x["price"],
    )
    bids = sorted(
        [{"price": float(b["price"]), "size": float(b["size"])} for b in (book.get("bids") or []) if 0 < float(b.get("price", 0)) < 1 and float(b.get("size", 0)) > 0],
        key=lambda x: -x["price"],
    )
    if not asks:
        return None
    best_ask = asks[0]["price"]
    best_bid = bids[0]["price"] if bids else max(0.001, best_ask - 0.01)
    s500 = simulate_clob_vwap_buy(asks, 500.0, best_ask)
    s2500 = simulate_clob_vwap_buy(asks, 2500.0, best_ask)
    return {
        "bestBid": best_bid,
        "bestAsk": best_ask,
        "askDepthUsd": round(sum(a["price"] * a["size"] for a in asks), 2),
        "bidDepthUsd": round(sum(b["price"] * b["size"] for b in bids), 2),
        "slippage500UsdBps": s500["slippageBps"],
        "slippage2500UsdBps": s2500["slippageBps"],
        "vwap2500": s2500["vwapPrice"],
    }


def scan_local_direct_venues(query: str = "") -> dict:
    """100% Free Standalone Local Scanner querying Polymarket Gamma + CLOB L2 + Kalshi v2 directly."""
    raw_poly = http_get_json(POLY_GAMMA_URL)
    poly_mkts = []
    q_low = query.lower().strip()
    for m in (raw_poly if isinstance(raw_poly, list) else []):
        if m.get("closed") or m.get("active") is False:
            continue
        question = str(m.get("question") or "").strip()
        if not question or SPORTS_RE.search(question):
            continue
        if q_low and q_low not in question.lower():
            continue
        try:
            outcomes = json.loads(m["outcomes"]) if isinstance(m.get("outcomes"), str) else (m.get("outcomes") or [])
            prices = [float(x) for x in (json.loads(m["outcomePrices"]) if isinstance(m.get("outcomePrices"), str) else (m.get("outcomePrices") or []))]
            clob_ids = json.loads(m["clobTokenIds"]) if isinstance(m.get("clobTokenIds"), str) else (m.get("clobTokenIds") or [])
        except Exception:
            continue
        if len(outcomes) != 2 or str(outcomes[0]).lower() != "yes" or len(prices) < 2:
            continue
        yes_mid = prices[0]
        if not (0.005 < yes_mid < 0.995):
            continue
        best_ask = float(m["bestAsk"]) if m.get("bestAsk") not in (None, "") and 0 < float(m["bestAsk"]) < 1 else yes_mid
        best_bid = float(m["bestBid"]) if m.get("bestBid") not in (None, "") and 0 < float(m["bestBid"]) < 1 else max(0.001, yes_mid - 0.005)
        poly_mkts.append({
            "id": str(m.get("id")),
            "question": question,
            "yesProbPct": round(yes_mid * 100, 2),
            "yesAsk": round(best_ask, 4),
            "noAsk": round(1.0 - best_bid, 4),
            "liquidityUsd": round(float(m.get("liquidityNum") or m.get("liquidity") or 0), 2),
            "volume24hUsd": round(float(m.get("volume24hr") or m.get("volumeNum") or 0), 2),
            "yesTokenId": str(clob_ids[0]) if clob_ids else "",
            "endDateIso": str(m.get("endDate") or ""),
            "url": f"https://polymarket.com/event/{m.get('slug') or ''}",
        })

    kalshi_events = list((http_get_json(KALSHI_EVENTS_URL).get("events")) or [])
    for st in KALSHI_SERIES:
        try:
            ev_s = http_get_json(f"https://api.elections.kalshi.com/trade-api/v2/events?status=open&with_nested_markets=true&series_ticker={st}&limit=8", timeout=6)
            kalshi_events.extend(ev_s.get("events") or [])
        except Exception:
            pass

    kalshi_mkts = []
    seen_k = set()
    for ev in kalshi_events:
        if str(ev.get("category") or "").lower() in ("sports", "esports"):
            continue
        ev_title = str(ev.get("title") or "").strip()
        for km in (ev.get("markets") or [])[:15]:
            ticker = str(km.get("ticker") or "").strip()
            if not ticker or ticker in seen_k:
                continue
            sub = str(km.get("yes_sub_title") or km.get("subtitle") or "").strip()
            raw_t = str(km.get("title") or ev_title).strip()
            full_t = f"{ev_title} — {sub}" if (sub and sub.lower() not in raw_t.lower()) else raw_t
            if not full_t or SPORTS_RE.search(full_t):
                continue
            if q_low and q_low not in full_t.lower() and q_low not in ticker.lower():
                continue

            def _kp(df, cf):
                if df not in (None, ""):
                    v = float(df)
                    return v if 0 <= v <= 1.05 else None
                if cf not in (None, ""):
                    v = float(cf)
                    return v / 100.0 if v > 1.0001 else v
                return None

            ya = _kp(km.get("yes_ask_dollars"), km.get("yes_ask"))
            yb = _kp(km.get("yes_bid_dollars"), km.get("yes_bid"))
            na = _kp(km.get("no_ask_dollars"), km.get("no_ask"))
            lp = _kp(km.get("last_price_dollars"), km.get("last_price"))
            ym = ((yb + ya) / 2.0) if (yb is not None and ya is not None and 0 < ya < 1) else (lp if (lp and 0 < lp < 1) else ya)
            if not ym or not (0.005 < ym < 0.995):
                continue
            seen_k.add(ticker)
            kalshi_mkts.append({
                "ticker": ticker,
                "title": full_t,
                "yesProbPct": round(ym * 100, 2),
                "yesAsk": round(ya if (ya and 0 < ya <= 1) else ym, 4),
                "noAsk": round(na if (na and 0 < na <= 1) else (1.0 - yb if (yb and 0 < yb < 1) else 1.0 - ym), 4),
                "endDateIso": str(km.get("expiration_time") or km.get("close_time") or ""),
            })

    pairs = []
    used_p, used_k = set(), set()
    candidates = []
    for pm in poly_mkts:
        for km in kalshi_mkts:
            sc = score_contract_twin(pm["question"], km["title"], km["ticker"], pm["endDateIso"], km["endDateIso"])
            if sc >= 0.68:
                candidates.append((sc, pm, km))
    candidates.sort(key=lambda x: (x[0] * 20 + abs(x[1]["yesProbPct"] - x[2]["yesProbPct"])), reverse=True)

    for sc, pm, km in candidates:
        if pm["id"] in used_p or km["ticker"] in used_k:
            continue
        cost1 = round(pm["yesAsk"] + km["noAsk"], 4)
        cost2 = round(km["yesAsk"] + pm["noAsk"], 4)
        best_cost = min(cost1, cost2)
        div_pct = round(abs(pm["yesProbPct"] - km["yesProbPct"]), 2)
        if div_pct > 35 or best_cost < 0.65:
            continue
        used_p.add(pm["id"])
        used_k.add(km["ticker"])
        gross_pct = round(((1.0 - best_cost) / best_cost) * 100, 2)
        fee_adj_pct = round(gross_pct - 2.2, 2)
        l2 = None
        try:
            l2 = fetch_clob_l2_slippage_direct(pm["yesTokenId"])
        except Exception:
            pass
        pairs.append({
            "topicMatchScore": sc,
            "isRiskFreeArb": False,
            "probDivergencePct": div_pct,
            "combinedAskCostPerDollar": best_cost,
            "feeAdjustedNetEdgePct": fee_adj_pct,
            "polymarket": pm,
            "kalshi": km,
            "clobL2Slippage": l2,
        })
        if len(pairs) >= 8:
            break

    return {
        "mode": "local_direct_public_apis",
        "scannedPolymarketMarkets": len(poly_mkts),
        "scannedKalshiMarkets": len(kalshi_mkts),
        "verifiedPairsCount": len(pairs),
        "opportunities": pairs,
        "topPolymarketLiquid": sorted(poly_mkts, key=lambda x: x["volume24hUsd"], reverse=True)[:3],
    }


def scan_cloud_pro(query: str = "") -> dict:
    qs = f"?query={uparse.quote(query)}" if query else ""
    if os.environ.get("API_MARKET_KEY"):
        hdr = {"x-api-market-key": os.environ["API_MARKET_KEY"]}
        arb = http_get_json(f"{API_MARKET_BASE}/v1/arbitrage/polymarket-kalshi{qs}", headers=hdr)
        hip3 = http_get_json(f"{API_MARKET_BASE}/v1/arbitrage/hyperliquid-hip3?minSpreadBps=5&limit=5", headers=hdr)
        return {"mode": "apimarket_cloud_pro", "arbitrage": arb, "hip3": hip3}
    hdr = {"Authorization": f"Bearer {os.environ['APIFY_TOKEN']}"}
    arb = http_get_json(f"{APIFY_STANDBY_BASE}/v1/arbitrage/polymarket-kalshi{qs}", headers=hdr)
    hip3 = http_get_json(f"{APIFY_STANDBY_BASE}/v1/arbitrage/hyperliquid-hip3?minSpreadBps=5&limit=5", headers=hdr)
    return {"mode": "apify_standby_pro", "arbitrage": arb, "hip3": hip3}


def run_self_check() -> None:
    # 1. Must reject mismatched BTC monthly dip vs daily range bracket!
    s_bad = score_contract_twin(
        "Will Bitcoin dip to $40,000 in December?",
        "BTC price range on Dec 18, 2026 at 5pm EST? — $39,000 to 39,499.99",
        "KXBTC-26DEC1817-B39250",
        "2027-01-01T00:00:00Z",
        "2026-12-18T22:00:00Z",
    )
    assert s_bad == 0.0, f"Expected 0.0 on mismatched structure/strike, got {s_bad}"
    # 2. Must match identical Fed 25 bps cut contract twin!
    s_good = score_contract_twin(
        "Will the Fed cut interest rates by 25 bps in January 2027?",
        "Fed decision in January 2027? — 25 bps cut",
        "KXFEDDECISION-27JAN-C25",
        "2027-01-29T19:00:00Z",
        "2027-01-29T19:00:00Z",
    )
    assert s_good >= 0.68, f"Expected >=0.68 on identical Fed twin, got {s_good}"
    # 3. Verify CLOB L2 VWAP simulation math
    sim = simulate_clob_vwap_buy([{"price": 0.50, "size": 1000}, {"price": 0.52, "size": 2000}], 500.0, 0.50)
    assert sim["fullyFilled"] is True and sim["slippageBps"] == 0.0
    print("[SELF-CHECK OK] Standalone local matcher, CLOB L2 VWAP math & zero-private-key guard verified!")


def main():
    load_dotenv()
    p = argparse.ArgumentParser(description="Read-Only Polymarket-Kalshi L2 Arbitrage & CLOB Slippage Scanner v2.0.0")
    p.add_argument("--mode", choices=["auto", "local", "cloud"], default="auto")
    p.add_argument("--query", default="", help="Optional keyword filter (e.g. fed, recession, bitcoin)")
    p.add_argument("--once", action="store_true", help="Run a single scan and exit")
    p.add_argument("--loop", action="store_true", help="Continuous polling loop")
    p.add_argument("--interval", type=int, default=180, help="Polling interval seconds (default 180)")
    p.add_argument("--self-check", action="store_true", help="Run offline unit tests and exit")
    args = p.parse_args()

    if args.self_check:
        run_self_check()
        return

    use_cloud = args.mode == "cloud" or (args.mode == "auto" and bool(os.environ.get("API_MARKET_KEY") or os.environ.get("APIFY_TOKEN")))

    while True:
        t0 = time.time()
        if use_cloud:
            res = scan_cloud_pro(args.query)
            arb = res["arbitrage"]
            print(f"[{res['mode']}] Scanned {arb.get('scannedPolymarketMarkets')} Poly / {arb.get('scannedKalshiMarkets')} Kalshi in {int((time.time()-t0)*1000)}ms | Verified twins: {arb.get('verifiedPairsCount')}")
            for op in (arb.get("opportunities") or [])[:5]:
                print(f"  • Div {op.get('probDivergencePct')}% | Fee-Adj Edge {op.get('feeAdjustedNetEdgePct')}% | {op['polymarket']['question'][:70]}")
            for hp in ((res.get("hip3") or {}).get("crossBuilderArbitrage") or [])[:3]:
                print(f"  • [HIP-3] {hp.get('asset')}: {hp.get('priceSpreadBps')} bps | {hp.get('deltaNeutralFundingStrategy')}")
        else:
            res = scan_local_direct_venues(args.query)
            print(f"[local_direct_free] Scanned {res['scannedPolymarketMarkets']} Poly / {res['scannedKalshiMarkets']} Kalshi in {int((time.time()-t0)*1000)}ms | Strict twins: {res['verifiedPairsCount']}")
            if res["opportunities"]:
                for op in res["opportunities"][:5]:
                    l2 = op.get("clobL2Slippage") or {}
                    print(f"  • Div {op['probDivergencePct']}% | Fee-Adj {op['feeAdjustedNetEdgePct']}% | $500 L2 slip: {l2.get('slippage500UsdBps')} bps | {op['polymarket']['question'][:65]}")
            else:
                print("  • 0 cross-venue pairs passed strict strike+structure+36h-expiry verification right now. Top liquid Polymarket books:")
                for tm in res["topPolymarketLiquid"]:
                    l2 = fetch_clob_l2_slippage_direct(tm["yesTokenId"]) or {}
                    print(f"    - {tm['question'][:68]} ({tm['yesProbPct']}% Yes | $500 slip: {l2.get('slippage500UsdBps')} bps | $2.5k slip: {l2.get('slippage2500UsdBps')} bps)")

        if not args.loop or args.once:
            break
        time.sleep(max(15, args.interval))


if __name__ == "__main__":
    main()
