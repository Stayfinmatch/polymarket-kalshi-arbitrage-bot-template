/**
 * Polymarket CLOB V2 Builder Attribution Helper — SK Data Labs (SKArbitra)
 * Attaches the official bytes32 builder code prior to EIP-712 order signing.
 */
export const POLYMARKET_BUILDER_CODE =
  process.env.POLYMARKET_BUILDER_CODE ||
  "0x7074929bc31e74ccad1b34a2e0514f472762d62038ff8fbf4af266377e8bfb1d";

export function attachPolymarketBuilderCode(order = {}) {
  return {
    ...order,
    builder: order.builder || POLYMARKET_BUILDER_CODE,
  };
}

export async function fetchAttributedBuilderTrades(builderCode = POLYMARKET_BUILDER_CODE) {
  const url = `https://clob.polymarket.com/builder/trades?builder_code=${encodeURIComponent(builderCode)}`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Polymarket CLOB HTTP ${res.status}`);
  return res.json();
}
