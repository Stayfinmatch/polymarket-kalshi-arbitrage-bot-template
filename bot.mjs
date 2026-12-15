#!/usr/bin/env node
/**
 * Read-Only Node.js 18+ ESM Polymarket CLOB L2 Slippage & Kalshi Twin Scanner (`v2.0.0`)
 * 100% Zero Dependencies · Zero Wallet Private Keys · Works Standalone Out-of-the-Box!
 */
const POLY_GAMMA = 'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=60&order=volume24hr&ascending=false';
const POLY_BOOK = 'https://clob.polymarket.com/book';
const API_MARKET_BASE = 'https://prod.api.market/api/v1/sk-data-labs/polymarket-kalshi-hip3-quant';

export function simulateVwapBuy(asks, orderUsd, bestAsk) {
  let rem = orderUsd, shares = 0, spent = 0;
  for (const lvl of asks) {
    if (rem <= 1e-6) break;
    const px = Number(lvl.price), sz = Number(lvl.size);
    if (px * sz <= rem) { spent += px * sz; shares += sz; rem -= px * sz; }
    else { shares += rem / px; spent += rem; rem = 0; }
  }
  if (!spent || !shares) return { orderUsd, fullyFilled: false, slippageBps: null };
  const vwap = spent / shares;
  return { orderUsd, fullyFilled: rem <= 0.5, vwapPrice: Number(vwap.toFixed(5)), slippageBps: Number((((vwap - bestAsk) / bestAsk) * 10000).toFixed(1)) };
}

async function runLocalDirect() {
  const mkts = await (await fetch(POLY_GAMMA)).json();
  const liquid = (Array.isArray(mkts) ? mkts : [])
    .filter((m) => !m.closed && m.active !== false && m.clobTokenIds)
    .slice(0, 3);

  console.log(`[local_direct_free] Walking live Polymarket CLOB Level-2 orderbooks (${liquid.length} top liquid markets)...`);
  for (const m of liquid) {
    const ids = typeof m.clobTokenIds === 'string' ? JSON.parse(m.clobTokenIds) : m.clobTokenIds;
    if (!ids?.[0]) continue;
    const book = await (await fetch(`${POLY_BOOK}?token_id=${encodeURIComponent(ids[0])}`)).json();
    const asks = (book.asks || []).map((a) => ({ price: Number(a.price), size: Number(a.size) })).filter((a) => a.price > 0 && a.price < 1 && a.size > 0).sort((a, b) => a.price - b.price);
    if (!asks.length) continue;
    const s500 = simulateVwapBuy(asks, 500, asks[0].price);
    const s2500 = simulateVwapBuy(asks, 2500, asks[0].price);
    console.log(`  • ${String(m.question).slice(0, 68)} | Best Ask $${asks[0].price} | $500 slip: ${s500.slippageBps} bps | $2.5k slip: ${s2500.slippageBps} bps`);
  }
}

async function runCloudPro(apiKey) {
  const headers = { 'x-api-market-key': apiKey, Accept: 'application/json' };
  const [arb, hip3] = await Promise.all([
    fetch(`${API_MARKET_BASE}/v1/arbitrage/polymarket-kalshi`, { headers }).then((r) => r.json()),
    fetch(`${API_MARKET_BASE}/v1/arbitrage/hyperliquid-hip3?minSpreadBps=5&limit=5`, { headers }).then((r) => r.json()),
  ]);
  console.log(`[apimarket_cloud_pro] Twins=${arb.verifiedPairsCount} | HIP-3 Max Spread=${hip3.maxSpreadBps} bps`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const key = (process.env.API_MARKET_KEY || '').trim();
  (key ? runCloudPro(key) : runLocalDirect()).catch((e) => { console.error(e.message); process.exit(1); });
}
