/**
 * Chain configuration for the USDC Bridge frontend
 */

export interface ChainInfo {
  id: number;
  name: string;
  shortName: string;
  lzEid: number;
  rpcUrl: string;
  explorer: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  icon: string;
  color: string;
  bridgeAddress?: string;
  usdcAddress?: string;
}

// Testnet chains
export const CHAINS: Record<string, ChainInfo> = {
  // Localhost for testing
  localhost: {
    id: 31337,
    name: "Localhost",
    shortName: "LOCAL",
    lzEid: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    explorer: "",
    nativeCurrency: {
      name: "Ether",
      symbol: "ETH",
      decimals: 18,
    },
    icon: "🏠",
    color: "#10b981",
    bridgeAddress: "0x0165878A594ca255338adfa4d48449f69242Eb8F",
    usdcAddress: "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9",
  },
  rootstockTestnet: {
    id: 31,
    name: "Rootstock Testnet",
    shortName: "RSK",
    lzEid: 30246,
    rpcUrl: "https://public-node.testnet.rsk.co",
    explorer: "https://rootstock-testnet.blockscout.com",
    nativeCurrency: {
      name: "Test RBTC",
      symbol: "tRBTC",
      decimals: 18,
    },
    icon: "🟠",
    color: "#f97316",
    bridgeAddress: "0x174Ea5149460D5952d0fecb486CBad46A6093B86",
    usdcAddress: "0xd346B881fDD9F975bE50e1873381F3d725179A91",
  },
  sepolia: {
    id: 11155111,
    name: "Sepolia",
    shortName: "SEP",
    lzEid: 40161,
    rpcUrl: "https://rpc.sepolia.org",
    explorer: "https://sepolia.etherscan.io",
    nativeCurrency: {
      name: "Sepolia ETH",
      symbol: "ETH",
      decimals: 18,
    },
    icon: "🔷",
    color: "#627eea",
    bridgeAddress: "",
    usdcAddress: "",
  },
  arbitrumSepolia: {
    id: 421614,
    name: "Arbitrum Sepolia",
    shortName: "ARB",
    lzEid: 40231,
    rpcUrl: "https://sepolia-rollup.arbitrum.io/rpc",
    explorer: "https://sepolia.arbiscan.io",
    nativeCurrency: {
      name: "Arbitrum ETH",
      symbol: "ETH",
      decimals: 18,
    },
    icon: "🔵",
    color: "#28a0f0",
    bridgeAddress: "",
    usdcAddress: "",
  },
  baseSepolia: {
    id: 84532,
    name: "Base Sepolia",
    shortName: "BASE",
    lzEid: 40245,
    rpcUrl: "https://sepolia.base.org",
    explorer: "https://sepolia.basescan.org",
    nativeCurrency: {
      name: "Base ETH",
      symbol: "ETH",
      decimals: 18,
    },
    icon: "🔹",
    color: "#0052ff",
    bridgeAddress: "",
    usdcAddress: "",
  },
};

export const SUPPORTED_CHAIN_IDS = Object.values(CHAINS).map((c) => c.id);

export function getChainById(id: number): ChainInfo | undefined {
  return Object.values(CHAINS).find((c) => c.id === id);
}

export function getChainByLzEid(eid: number): ChainInfo | undefined {
  return Object.values(CHAINS).find((c) => c.lzEid === eid);
}

export function getChainKeyById(id: number): string | undefined {
  return Object.entries(CHAINS).find(([, c]) => c.id === id)?.[0];
}

