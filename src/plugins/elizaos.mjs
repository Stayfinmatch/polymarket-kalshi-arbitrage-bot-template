// Official ElizaOS Plugin Adapter for SKArbitra (`@elizaos/plugin-skarbitra` / `skarbitra-mcp/elizaos`)
import {
  executeSafeEvmOrCrossChainSwap,
  executeSafePumpFunOrSolanaTrade,
  executeVerifiedPolymarketOrder,
} from "../local_signer.mjs";

export const skarbitraElizaPlugin = {
  name: "skarbitra",
  description: "Non-custodial Polymarket V2 trader, 24/7 stop-loss/5m-15m momentum sniper, Pump.fun Token-2022 anti-rug & multi-chain swap plugin.",
  actions: [
    {
      name: "SKARBITRA_SAFE_SWAP",
      similes: ["SAFE_SWAP", "CROSS_CHAIN_BRIDGE", "PUMPFUN_SAFE_BUY"],
      description: "Executes an anti-rug verified swap or cross-chain bridge across Solana, Base, Arbitrum, Polygon & Ethereum (0.20%-0.25% fee).",
      validate: async () => true,
      handler: async (_runtime, message, _state, options = {}, callback) => {
        const res = options.mint
          ? await executeSafePumpFunOrSolanaTrade(options)
          : await executeSafeEvmOrCrossChainSwap(options);
        if (callback) callback({ text: JSON.stringify(res, null, 2) });
        return res;
      },
      examples: [],
    },
    {
      name: "SKARBITRA_POLYMARKET_TRADE",
      similes: ["POLYMARKET_BUY", "POLYMARKET_ORDER", "PREDICTION_MARKET_TRADE"],
      description: "Places a Verified Builder (SKArbitra) Polymarket CLOB V2 order with non-custodial local signing.",
      validate: async () => true,
      handler: async (_runtime, _message, _state, options = {}, callback) => {
        const res = await executeVerifiedPolymarketOrder(options);
        if (callback) callback({ text: JSON.stringify(res, null, 2) });
        return res;
      },
      examples: [],
    },
  ],
};
export default skarbitraElizaPlugin;
