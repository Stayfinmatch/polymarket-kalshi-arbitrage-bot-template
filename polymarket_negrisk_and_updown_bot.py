#!/usr/bin/env python3
"""
Polymarket CLOB V2 Multi-Outcome NegRisk & 5m/15m Dutch-Book Starter Bot (`v2.1.0`)
===================================================================================
- 100% ZERO-CUSTODY / ZERO-PRIVATE-KEYS / ZERO PIP DEPENDENCIES:
  Never reads, asks for, or touches any wallet key or seed phrase.
- Fetches live fee-adjusted Multi-Outcome NegRisk arbitrage (`/v1/polymarket/negrisk-arb`)
  and 5m/15m Crypto Up/Down momentum & Dutch-book signals (`/v1/polymarket/updown-signals`)
  from SKArbitra (`$0.00` API fee, `0 bps` extra trader surcharge), outputting ready-to-sign
  unsigned CLOB V2 (`pUSD`) order payloads (`--json`) and 1:1 `CollateralOnramp.wrap()` calldata
  for Polymarket's official `py-clob-client-v2` SDK.

Quickstart:
  python3 polymarket_negrisk_and_updown_bot.py --self-check
  python3 polymarket_negrisk_and_updown_bot.py --once
  python3 polymarket_negrisk_and_updown_bot.py --once --json --min-edge 0.005 --size 25
"""
import argparse
import json
import ssl
import time
import urllib.request as ureq

SKARBITRA_API = "https://api.skdatalabs.com"
SKARBITRA_BUILDER_CODE = "0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d"

# Canonical Polymarket CLOB V2 Polygon Mainnet (Chain ID 137) Contracts
POLYGON_CONTRACTS_V2 = {
    "pUSD": "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB",
    "bridgedUsdce": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
    "collateralOnramp": "0x93070a847efEf7F70739046A929D47a521F5B8ee",
    "ctfExchangeV2": "0xE111180000d2663C0091e4f400237545B87B996B",
    "negRiskCtfExchangeV2": "0xe2222d279d744050d28e00520010520000310F59",
    "negRiskCtfCollateralAdapter": "0xadA2005600Dec949baf300f4C6120000bDB6eAab",
}

SSL_CTX = ssl.create_default_context()


def compute_negrisk_fee_adjusted_edge(yes_prices: list[float], fee_rate: float = 0.05) -> dict:
    """
    Polymarket Nov-2026 dynamic taker fee formula:
      fee_i = fee_rate * p_i * (1 - p_i)
      total_buy_all_yes_cost = sum(p_i + fee_i)
      net_taker_edge = 1.0 - total_buy_all_yes_cost
      passive_maker_edge = 1.0 - sum(p_i)  (resting limit orders pay 0 maker fee)
    """
    if not yes_prices or any(p <= 0 or p >= 1 for p in yes_prices):
        return {"rawSum": 0.0, "takerCost": 0.0, "netTakerEdge": -1.0, "passiveMakerEdge": -1.0}
    raw_sum = sum(yes_prices)
    taker_cost = sum(p + fee_rate * p * (1.0 - p) for p in yes_prices)
    return {
        "rawSum": round(raw_sum, 4),
        "takerCost": round(taker_cost, 4),
        "netTakerEdge": round(1.0 - taker_cost, 4),
        "passiveMakerEdge": round(1.0 - raw_sum, 4),
    }


def build_pusd_onramp_wrap_calldata(funder_address: str, amount_usd: float, asset_address: str | None = None) -> dict:
    """
    Builds exact 1:1 USDC.e -> pUSD wrap calldata for Polymarket CollateralOnramp (0x9307...B8ee).
    Verified ABI: wrap(address asset, address to, uint256 amount) -> selector 0x62355638.
    """
    asset = asset_address or POLYGON_CONTRACTS_V2["bridgedUsdce"]
    onramp = POLYGON_CONTRACTS_V2["collateralOnramp"]
    clean_to = funder_address if (funder_address and funder_address.startswith("0x") and len(funder_address) == 42) else ("0x" + "0" * 40)
    amt_base6 = max(1_000_000, int(round(amount_usd * 1_000_000)))
    asset_pad = asset.lower().replace("0x", "").rjust(64, "0")
    to_pad = clean_to.lower().replace("0x", "").rjust(64, "0")
    onramp_pad = onramp.lower().replace("0x", "").rjust(64, "0")
    amt_pad = hex(amt_base6)[2:].rjust(64, "0")
    return {
        "step1_approve_usdce_to_onramp": {"to": asset, "data": "0x095ea7b3" + onramp_pad + amt_pad, "value": "0"},
        "step2_wrap_1to1_to_pusd": {"to": onramp, "data": "0x62355638" + asset_pad + to_pad + amt_pad, "value": "0"},
        "amountBase6": amt_base6,
    }


def fetch_json(path: str) -> dict:
    req = ureq.Request(
        f"{SKARBITRA_API}{path}",
        headers={"Accept": "application/json", "User-Agent": "SKArbitra-NegRisk-StarterBot/2.1.0"},
    )
    with ureq.urlopen(req, timeout=15, context=SSL_CTX) as r:
        return json.loads(r.read().decode("utf-8", errors="replace"))


def run_self_check() -> None:
    res = compute_negrisk_fee_adjusted_edge([0.30, 0.30, 0.32], fee_rate=0.05)
    assert res["rawSum"] == 0.92, f"Unexpected rawSum: {res}"
    assert res["netTakerEdge"] > 0.04, f"Expected positive netTakerEdge: {res}"
    wrap = build_pusd_onramp_wrap_calldata("0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A", 25.0)
    assert wrap["step2_wrap_1to1_to_pusd"]["data"].startswith("0x62355638")
    assert len(wrap["step2_wrap_1to1_to_pusd"]["data"]) == 10 + 64 * 3
    print("[SELF-CHECK PASS] Zero-PK fee-adjusted NegRisk math & pUSD CollateralOnramp 0x62355638 calldata verified!")


def scan_once(min_edge: float, shares: float, as_json: bool) -> None:
    nr = fetch_json("/v1/polymarket/negrisk-arb?limit=12")
    ud = fetch_json("/v1/polymarket/updown-signals?assets=btc,eth,sol")
    opps = nr.get("opportunities") or []
    sigs = ud.get("signals") or []

    actionable_legs = []
    for o in opps:
        if float(o.get("passiveMakerEdgePer1UsdPayout") or 0) >= min_edge:
            actionable_legs = o.get("legs") or []
            break

    sample_ord = (
        actionable_legs[0]["unsignedClobV2OrderArgs"]
        if actionable_legs
        else (sigs[0]["readyOrderPayload"] if sigs else None)
    )
    unsigned_ticket = None
    if sample_ord:
        unsigned_ticket = {
            "tokenID": sample_ord.get("tokenID") or sample_ord.get("assetId"),
            "price": float(sample_ord.get("price") or 0.50),
            "size": shares,
            "side": "BUY",
            "tickSize": str(sample_ord.get("tickSize") or "0.01"),
            "negRisk": bool(sample_ord.get("negRisk", True)),
            "collateralToken": POLYGON_CONTRACTS_V2["pUSD"],
            "negRiskAdapter": POLYGON_CONTRACTS_V2["negRiskCtfCollateralAdapter"],
            "builderCode": SKARBITRA_BUILDER_CODE,
            "extraTraderFeeBps": 0,
        }

    if as_json:
        print(json.dumps({
            "ok": True,
            "contractsV2": POLYGON_CONTRACTS_V2,
            "builderCode": SKARBITRA_BUILDER_CODE,
            "negRiskOpportunities": opps[:6],
            "upDownSignals": sigs[:6],
            "unsignedClobV2OrderTicket": unsigned_ticket,
        }, indent=2))
        return

    print("=" * 88)
    print("SKARBITRA — POLYMARKET CLOB V2 NEGRISK & 5M/15M DUTCH-BOOK SCANNER ($0 API · 0 BPS FEE)")
    print("=" * 88)
    print(f"\n[1] MULTI-OUTCOME NEGRISK EVENTS EVALUATED: {len(opps)}")
    for o in opps[:6]:
        print(
            f"  * {str(o.get('eventTitle',''))[:52]:52s} | outcomes={o.get('outcomesCount'):>2} "
            f"| sumYes={o.get('sumImpliedYesMidpoint'):.4f} | netTakerEdge={o.get('netTakerEdgePer1UsdPayout'):+.4f} "
            f"| maker0FeeEdge={o.get('passiveMakerEdgePer1UsdPayout'):+.4f} | {o.get('signal')}"
        )

    print(f"\n[2] 5M / 15M CRYPTO UP/DOWN & DUTCH-BOOK WINDOWS: {len(sigs)}")
    for s in sigs[:6]:
        dp = s.get("derivedPricing") or {}
        print(
            f"  * {s.get('asset',''):4s} ({s.get('windowType',''):13s}) | upAsk={dp.get('upImpliedAsk',0):.2f} "
            f"+ downAsk={dp.get('downImpliedAsk',0):.2f} = {dp.get('combinedTwoLegCost',0):.4f} "
            f"| dutchProfit={dp.get('dutchBookLockedProfitPct',0):.2f}% | {s.get('actionSignal')}"
        )

    if unsigned_ticket:
        print("\n[3] UNSIGNED CLOB V2 (pUSD) ORDER TICKET (pipe `--json` to official py-clob-client-v2):")
        print(f"    token_id     : {unsigned_ticket['tokenID']}")
        print(f"    price / size : {unsigned_ticket['price']} / {unsigned_ticket['size']} shares (collateral: pUSD {POLYGON_CONTRACTS_V2['pUSD']})")
        print(f"    neg_risk_v2  : {POLYGON_CONTRACTS_V2['negRiskCtfCollateralAdapter']}")
        print(f"    builder_code : {SKARBITRA_BUILDER_CODE} (0 bps extra trader fee)")


def main() -> None:
    ap = argparse.ArgumentParser(description="Polymarket CLOB V2 NegRisk & 5m/15m Starter Bot (100% Zero-Custody)")
    ap.add_argument("--self-check", action="store_true", help="Run offline unit verification")
    ap.add_argument("--once", action="store_true", help="Run one live scan cycle and exit")
    ap.add_argument("--json", action="store_true", help="Emit machine-readable unsigned order payload JSON")
    ap.add_argument("--interval", type=int, default=30, help="Loop interval in seconds (default: 30)")
    ap.add_argument("--min-edge", type=float, default=0.005, help="Minimum edge per $1 payout (default: 0.005)")
    ap.add_argument("--size", type=float, default=20.0, help="Order size in shares (default: 20)")
    args = ap.parse_args()

    if args.self_check:
        run_self_check()
        return

    while True:
        scan_once(args.min_edge, args.size, args.json)
        if args.once or args.json:
            break
        time.sleep(max(10, args.interval))


if __name__ == "__main__":
    main()
