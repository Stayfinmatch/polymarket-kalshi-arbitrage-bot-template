#!/usr/bin/env node
/**
 * Zero-dependency Node.js 18+ ESM starter for Polymarket-Kalshi Arbitrage & Hyperliquid HIP-3
 * Get API_MARKET_KEY: https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant
 * Or APIFY_TOKEN:     https://apify.com/skdatalabs/polymarket-kalshi-hyperliquid-rugcheck-mcp
 */

const API_MARKET_BASE = 'https://prod.api.market/api/v1/sk-data-labs/polymarket-kalshi-hip3-quant';
const APIFY_BASE = 'https://skdatalabs--polymarket-kalshi-hyperliquid-rugcheck-mcp.apify.actor';
const FREEMIUM_MCP = 'https://api.skdatalabs.com/mcp';

const PATH_TO_TOOL = {
  '/v1/arbitrage/polymarket-kalshi': 'preview_polymarket_kalshi_arbitrage',
  '/v1/polymarket/orderbook-slippage': 'preview_polymarket_orderbook_slippage',
  '/v1/arbitrage/hyperliquid-hip3': 'scan_hyperliquid_hip3_arbitrage',
  '/v1/crypto/token-rugcheck': 'check_token_rug_risk',
};

export async function callQuantEndpoint(path, params = {}, fetchImpl = fetch) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
  const qs = Object.keys(clean).length ? `?${new URLSearchParams(clean)}` : '';

  if (process.env.API_MARKET_KEY) {
    const r = await fetchImpl(`${API_MARKET_BASE}${path}${qs}`, {
      headers: { 'x-api-market-key': process.env.API_MARKET_KEY, Accept: 'application/json' },
    });
    return r.json();
  }
  if (process.env.APIFY_TOKEN) {
    const r = await fetchImpl(`${APIFY_BASE}${path}${qs}`, {
      headers: { Authorization: `Bearer ${process.env.APIFY_TOKEN}`, Accept: 'application/json' },
    });
    return r.json();
  }
  const r = await fetchImpl(FREEMIUM_MCP, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: PATH_TO_TOOL[path], arguments: clean },
    }),
  });
  const rpc = await r.json();
  return JSON.parse(rpc?.result?.content?.[0]?.text || '{}');
}

async function main() {
  const mode = process.env.API_MARKET_KEY ? 'API.market' : (process.env.APIFY_TOKEN ? 'Apify Standby' : 'Zero-Auth Preview');
  console.log(`[SK Quant Bot Node.js] Running scan via ${mode}...`);

  const [arb, hip3] = await Promise.all([
    callQuantEndpoint('/v1/arbitrage/polymarket-kalshi'),
    callQuantEndpoint('/v1/arbitrage/hyperliquid-hip3', { minSpreadBps: 8, limit: 5 }),
  ]);

  if (arb.upgradeRequired || arb.status === 'FREEMIUM_QUOTA_REACHED') {
    console.log('Preview quota reached -> Unlock 24/7 polling at https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant');
    process.exit(0);
  }

  console.log(`Polymarket vs Kalshi verified twins: ${(arb.opportunities || []).length}`);
  for (const p of (arb.opportunities || []).slice(0, 3)) {
    console.log(`  • Div ${p.probDivergencePct}% | Fee-Adj Net ${p.feeAdjustedNetEdgePct ?? p.netArbProfitPct}% | Risk=${p.resolutionRuleRisk} | ${p.strategy}`);
  }

  console.log(`Hyperliquid HIP-3 cross-builder spreads: ${(hip3.crossBuilderArbitrage || []).length}`);
  for (const h of (hip3.crossBuilderArbitrage || []).slice(0, 3)) {
    console.log(`  • ${h.asset}: ${h.priceSpreadBps} bps mark spread | ${h.fundingSpreadAprPct}% APR funding`);
  }

  if (!process.env.API_MARKET_KEY && !process.env.APIFY_TOKEN) {
    console.log('\n[TIP] Set API_MARKET_KEY for 24/7 flat-rate polling -> https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant');
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
