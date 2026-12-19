// Official SendAI Solana Agent Kit v2 Plugin (`agent.use(SKArbitraSolanaPlugin)`)
import {
  executeSafePumpFunOrSolanaTrade,
  executeSafeEvmOrCrossChainSwap,
} from "../local_signer.mjs";

export const SKArbitraSolanaPlugin = {
  name: "skarbitra-safe-execution",
  methods: {
    safePumpFunTrade: (mint, action = "buy", amount = "0.1", broadcast = true) =>
      executeSafePumpFunOrSolanaTrade({ mint, action, amount, broadcast }),
    safeCrossChainBridgeFromSolana: (destinationChain, tokenIn, tokenOut, amount, broadcast = true) =>
      executeSafeEvmOrCrossChainSwap({ originChain: "solana", destinationChain, tokenIn, tokenOut, amount, broadcast }),
  },
  actions: [
    {
      name: "SKARBITRA_PUMPFUN_SAFE_TRADE",
      similes: ["safe pumpfun buy", "anti-rug pumpfun swap", "token2022 safe trade"],
      description: "Audits Solana Token-2022 PermanentDelegate/FreezeAuthority traps and executes a non-custodial Pump.fun / PumpSwap trade.",
      examples: [],
      schema: { type: "object", properties: { mint: { type: "string" }, action: { type: "string" }, amount: { type: "string" } }, required: ["mint"] },
      handler: async (_agent, input) => executeSafePumpFunOrSolanaTrade({ ...input, broadcast: true }),
    },
  ],
  initialize: function () {},
};
export default SKArbitraSolanaPlugin;
