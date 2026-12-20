#!/usr/bin/env node
/**
 * Polymarket CLOB V2 Multi-Outcome NegRisk & 5m/15m Dutch-Book Starter Bot (Node.js 18+ ESM · v2.1.0)
 * ===================================================================================================
 * - 100% read-only, zero npm dependencies, zero private keys.
 * - Pulls live fee-adjusted NegRisk dispersion (`/v1/polymarket/negrisk-arb`) & 5m/15m Up/Down signals
 *   (`/v1/polymarket/updown-signals`) at $0 API cost and outputs ready-to-sign `@polymarket/clob-client-v2`
 *   unsigned order payloads (`0 bps` extra trader fee).
 */

const SKARBITRA_API = "https://api.skdatalabs.com";
export const SKARBITRA_BUILDER_CODE = "0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d";

export const POLYGON_CONTRACTS_V2 = {
  pUSD: "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB",
  bridgedUsdce: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  collateralOnramp: "0x93070a847efEf7F70739046A929D47a521F5B8ee",
  ctfExchangeV2: "0xE111180000d2663C0091e4f400237545B87B996B",
  negRiskCtfExchangeV2: "0xe2222d279d744050d28e00520010520000310F59",
  negRiskCtfCollateralAdapter: "0xadA2005600Dec949baf300f4C6120000bDB6eAab",
};

export function buildPusdWrapCalldata(funderAddress, amountUsd = 25) {
  const asset = POLYGON_CONTRACTS_V2.bridgedUsdce;
  const onramp = POLYGON_CONTRACTS_V2.collateralOnramp;
  const cleanTo = /^0x[a-fA-F0-9]{40}$/.test(String(funderAddress || "")) ? funderAddress : ("0x" + "0".repeat(40));
  const amtBase6 = BigInt(Math.max(1_000_000, Math.round(Number(amountUsd) * 1e6)));
  const assetPad = asset.toLowerCase().slice(2).padStart(64, "0");
  const toPad = cleanTo.toLowerCase().slice(2).padStart(64, "0");
  const onrampPad = onramp.toLowerCase().slice(2).padStart(64, "0");
  const amtPad = amtBase6.toString(16).padStart(64, "0");
  return {
    step1ApproveUsdce: { to: asset, data: "0x095ea7b3" + onrampPad + amtPad, value: "0" },
    step2Wrap1to1ToPusd: { to: onramp, data: "0x62355638" + assetPad + toPad + amtPad, value: "0" },
  };
}

async function main() {
  const [nrRes, udRes] = await Promise.all([
    fetch(`${SKARBITRA_API}/v1/polymarket/negrisk-arb?limit=10`).then((r) => r.json()),
    fetch(`${SKARBITRA_API}/v1/polymarket/updown-signals?assets=btc,eth,sol`).then((r) => r.json()),
  ]);

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ ok: true, contractsV2: POLYGON_CONTRACTS_V2, builderCode: SKARBITRA_BUILDER_CODE, nrRes, udRes }, null, 2));
    return;
  }

  console.log("=== SKArbitra Polymarket CLOB V2 NegRisk & 5m/15m Scanner ($0 API · 0 bps trader surcharge) ===");
  for (const o of (nrRes.opportunities || []).slice(0, 5)) {
    console.log(
      `[NegRisk] ${String(o.eventTitle || "").slice(0, 48).padEnd(48)} | sumYes=${o.sumImpliedYesMidpoint} | netTakerEdge=${o.netTakerEdgePer1UsdPayout} | maker0FeeEdge=${o.passiveMakerEdgePer1UsdPayout} | ${o.signal}`
    );
  }
  for (const s of (udRes.signals || []).slice(0, 5)) {
    console.log(
      `[UpDown ] ${s.asset} (${s.windowType}) | combinedAsk=${s.derivedPricing?.combinedTwoLegCost} | dutchProfit=${s.derivedPricing?.dutchBookLockedProfitPct}% | ${s.actionSignal}`
    );
  }
  console.log("\nOfficial @polymarket/clob-client-v2 Order Attribution Snippet (0 bps extra trader fee):");
  console.log(
    `await client.createAndPostOrder({ tokenID, price, size, side: Side.BUY, builderCode: "${SKARBITRA_BUILDER_CODE}" }, { tickSize: "0.01", negRisk: true }, OrderType.GTC);`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
