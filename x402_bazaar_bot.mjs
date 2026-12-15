#!/usr/bin/env node
/**
 * Keyless Web3 x402 Bazaar Discovery & Coinbase `awal` CLI Helper (`v2.0.0` — ZERO Private Keys!)
 * ===============================================================================================
 * Security Design: This script NEVER reads or accepts any raw wallet private key.
 * It inspects the live x402 v2 manifest directly and prints copy-paste commands for
 * Coinbase's official `awal` wallet enclave CLI if you choose to run pay-per-call Web3 queries.
 */
const BAZAAR_MANIFEST = 'https://polymarket-intel-x402.injured187.workers.dev/.well-known/x402.json';

async function main() {
  const doc = await (await fetch(BAZAAR_MANIFEST, { headers: { Accept: 'application/json' } })).json();
  const routes = doc.resources || doc.endpoints || [];
  console.log(`[x402 Bazaar Discovery] Service online (${routes.length} routes, 0 private keys required to inspect):`);
  for (const r of routes) {
    console.log(`  • ${r.path || r.url} (${r.priceUsd || '$0.01'} Base USDC)`);
  }
  console.log('\nTo call via Coinbase official enclave wallet CLI (without exposing any raw private key to scripts):');
  console.log('  npx awal@latest x402 pay "https://polymarket-intel-x402.injured187.workers.dev/v1/prediction-markets/top-arb"');
}

main().catch((err) => { console.error(err.message); process.exit(1); });
