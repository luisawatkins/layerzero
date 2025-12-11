import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "hardhat-deploy";
import * as dotenv from "dotenv";

dotenv.config();

const PRIVATE_KEY = process.env.PRIVATE_KEY || "0x0000000000000000000000000000000000000000000000000000000000000001";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.22",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "paris",
    },
  },
  networks: {
    // Rootstock Testnet
    rootstockTestnet: {
      url: process.env.ROOTSTOCK_TESTNET_RPC || "https://public-node.testnet.rsk.co",
      chainId: 31,
      accounts: [PRIVATE_KEY],
      gasPrice: 60000000, // 0.06 gwei - Rootstock uses low gas prices
      timeout: 180000, // 3 minute timeout
      httpHeaders: {},
    },
    // Rootstock Mainnet
    rootstockMainnet: {
      url: process.env.ROOTSTOCK_MAINNET_RPC || "https://public-node.rsk.co",
      chainId: 30,
      accounts: [PRIVATE_KEY],
      gasPrice: 60000000,
    },
    // Sepolia Testnet (for cross-chain testing)
    sepolia: {
      url: process.env.SEPOLIA_RPC || "https://1rpc.io/sepolia",
      chainId: 11155111,
      accounts: [PRIVATE_KEY],
      timeout: 120000,
    },
    // Arbitrum Sepolia (for cross-chain testing)
    arbitrumSepolia: {
      url: process.env.ARBITRUM_SEPOLIA_RPC || "https://sepolia-rollup.arbitrum.io/rpc",
      chainId: 421614,
      accounts: [PRIVATE_KEY],
    },
    // Base Sepolia (for cross-chain testing)
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC || "https://sepolia.base.org",
      chainId: 84532,
      accounts: [PRIVATE_KEY],
    },
    hardhat: {
      chainId: 31337,
    },
  },
  etherscan: {
    apiKey: {
      sepolia: process.env.ETHERSCAN_API_KEY || "",
      rootstockTestnet: process.env.ROOTSTOCK_EXPLORER_API_KEY || "",
    },
    customChains: [
      {
        network: "rootstockTestnet",
        chainId: 31,
        urls: {
          apiURL: "https://rootstock-testnet.blockscout.com/api",
          browserURL: "https://rootstock-testnet.blockscout.com",
        },
      },
      {
        network: "rootstockMainnet",
        chainId: 30,
        urls: {
          apiURL: "https://rootstock.blockscout.com/api",
          browserURL: "https://rootstock.blockscout.com",
        },
      },
    ],
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
  mocha: {
    timeout: 100000,
  },
};

export default config;

