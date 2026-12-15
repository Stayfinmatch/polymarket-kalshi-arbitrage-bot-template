#!/usr/bin/env node
/**
 * Autonomous Web3 Base USDC Quant Bot via Coinbase CDP x402 Bazaar (Zero API Keys, Zero Signup)
 * Live Bazaar Manifest: https://polymarket-intel-x402.injured187.workers.dev/.well-known/x402.json
 *
 * Install once:
 *   npm install @x402/fetch @x402/evm viem
 * Run:
 *   EVM_PRIVATE_KEY="0x..." node x402_bazaar_bot.mjs
 */

const BAZAAR_ORIGIN = 'https://polymarket-intel-x402.injured187.workers.dev';

async function main() {
  const pk = (process.env.EVM_PRIVATE_KEY || '').trim();
  if (!pk) {
    console.log('Set EVM_PRIVATE_KEY=0x... (Base Mainnet wallet holding USDC) to settle x402 micropayments ($0.005-$0.02/call).');
    console.log('Or test without a local private key via Coinbase awal CLI:');
    console.log(`  npx awal@latest x402 pay "${BAZAAR_ORIGIN}/v1/prediction-markets/top-arb"`);
    console.log(`  npx awal@latest x402 pay "${BAZAAR_ORIGIN}/v1/hl/hip3-arbitrage"`);
    process.exit(0);
  }

  const [{ wrapFetchWithPayment, x402Client }, { registerExactEvmScheme }, { privateKeyToAccount }] = await Promise.all([
    import('@x402/fetch'),
    import('@x402/evm/exact/client'),
    import('viem/accounts'),
  ]);

  const signer = privateKeyToAccount(pk.startsWith('0x') ? pk : `0x${pk}`);
  const client = new x402Client();
  registerExactEvmScheme(client, { signer });
  const fetchWithX402 = wrapFetchWithPayment(fetch, client);

  console.log(`[x402 Bazaar Bot] Wallet ${signer.address} scanning Polymarket-Kalshi & Hyperliquid HIP-3 on Base USDC...`);

  const [arbResp, hip3Resp] = await Promise.all([
    fetchWithX402(`${BAZAAR_ORIGIN}/v1/prediction-markets/arbitrage?minEdgePct=1.5`),
    fetchWithX402(`${BAZAAR_ORIGIN}/v1/hl/hip3-arbitrage?minSpreadBps=8`),
  ]);

  const arb = await arbResp.json();
  const hip3 = await hip3Resp.json();

  console.log('[1/2 Polymarket-Kalshi x402 Paid Scan]:', JSON.stringify(arb).slice(0, 320));
  console.log('[2/2 Hyperliquid HIP-3 x402 Paid Scan]:', JSON.stringify(hip3).slice(0, 320));
  console.log('\n[PRO TIP] Polling >2,500x/month? Cut per-call cost by 70% with API.market Pro ($29/mo):');
  console.log('  https://api.market/store/sk-data-labs/polymarket-kalshi-hip3-quant');
}

main().catch((err) => {
  console.error('[x402 Bazaar Error]:', err?.message || err);
  process.exit(1);
});
