/**
 * LayerZero V2 Endpoint Addresses and Chain Configuration
 * 
 * This file contains all the constants needed for cross-chain deployment
 * and configuration of the USDC Bridge.
 */

export interface ChainConfig {
  name: string;
  chainId: number;
  lzEndpoint: string;
  lzEid: number;
  rpcUrl: string;
  explorer: string;
  nativeCurrency: string;
}

// LayerZero V2 Testnet Endpoints
// Reference: https://docs.layerzero.network/contracts/endpoint-addresses

export const CHAIN_CONFIGS: Record<string, ChainConfig> = {
  // Hardhat local network
  hardhat: {
    name: "Hardhat Local",
    chainId: 31337,
    lzEndpoint: "0x0000000000000000000000000000000000000000", // Will deploy mock
    lzEid: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    explorer: "",
    nativeCurrency: "ETH",
  },

  // Localhost (same as hardhat but for --network localhost)
  localhost: {
    name: "Localhost",
    chainId: 31337,
    lzEndpoint: "0x0000000000000000000000000000000000000000",
    lzEid: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    explorer: "",
    nativeCurrency: "ETH",
  },

  // Rootstock Testnet
  rootstockTestnet: {
    name: "Rootstock Testnet",
    chainId: 31,
    lzEndpoint: "0x55370E0fBB5f5b8dAeD978BA1c075a499eB107B8", // LayerZero V2 endpoint
    lzEid: 30246, // Rootstock testnet EID
    rpcUrl: "https://public-node.testnet.rsk.co",
    explorer: "https://rootstock-testnet.blockscout.com",
    nativeCurrency: "tRBTC",
  },

  // Rootstock Mainnet
  rootstockMainnet: {
    name: "Rootstock Mainnet",
    chainId: 30,
    lzEndpoint: "0x1a44076050125825900e736c501f859c50fE728c", // LayerZero V2 endpoint
    lzEid: 30102, // Rootstock mainnet EID
    rpcUrl: "https://public-node.rsk.co",
    explorer: "https://rootstock.blockscout.com",
    nativeCurrency: "RBTC",
  },

  // Ethereum Sepolia
  sepolia: {
    name: "Sepolia",
    chainId: 11155111,
    lzEndpoint: "0x6EDCE65403992e310A62460808c4b910D972f10f",
    lzEid: 40161,
    rpcUrl: "https://rpc.sepolia.org",
    explorer: "https://sepolia.etherscan.io",
    nativeCurrency: "ETH",
  },

  // Arbitrum Sepolia
  arbitrumSepolia: {
    name: "Arbitrum Sepolia",
    chainId: 421614,
    lzEndpoint: "0x6EDCE65403992e310A62460808c4b910D972f10f",
    lzEid: 40231,
    rpcUrl: "https://sepolia-rollup.arbitrum.io/rpc",
    explorer: "https://sepolia.arbiscan.io",
    nativeCurrency: "ETH",
  },

  // Base Sepolia
  baseSepolia: {
    name: "Base Sepolia",
    chainId: 84532,
    lzEndpoint: "0x6EDCE65403992e310A62460808c4b910D972f10f",
    lzEid: 40245,
    rpcUrl: "https://sepolia.base.org",
    explorer: "https://sepolia.basescan.org",
    nativeCurrency: "ETH",
  },
};

// Default gas limits for LayerZero messages
export const GAS_LIMITS = {
  // Gas for executing lzReceive on destination
  LZ_RECEIVE: 200_000n,
  // Extra gas buffer
  BUFFER: 50_000n,
};

// Bridge configuration
export const BRIDGE_CONFIG = {
  // 0.1% fee
  FEE_BPS: 10,
  // 1 USDC minimum
  MIN_AMOUNT: 1_000_000n,
  // 1M USDC maximum
  MAX_AMOUNT: 1_000_000_000_000n,
};

// USDC decimals
export const USDC_DECIMALS = 6;

/**
 * Helper to format USDC amounts
 */
export function formatUSDC(amount: bigint): string {
  const divisor = BigInt(10 ** USDC_DECIMALS);
  const wholePart = amount / divisor;
  const fracPart = amount % divisor;
  return `${wholePart}.${fracPart.toString().padStart(USDC_DECIMALS, "0")}`;
}

/**
 * Helper to parse USDC amounts
 */
export function parseUSDC(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  const paddedFrac = frac.padEnd(USDC_DECIMALS, "0").slice(0, USDC_DECIMALS);
  return BigInt(whole) * BigInt(10 ** USDC_DECIMALS) + BigInt(paddedFrac);
}

