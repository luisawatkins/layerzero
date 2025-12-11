/**
 * Deployment Script for USDC Bridge
 * 
 * Deploys the USDCBridge contract and optionally MockUSDC for testing.
 * 
 * Usage:
 *   npx hardhat run scripts/deploy.ts --network rootstockTestnet
 *   npx hardhat run scripts/deploy.ts --network sepolia
 */

import { ethers, network } from "hardhat";
import { CHAIN_CONFIGS, BRIDGE_CONFIG } from "./constants";
import * as fs from "fs";
import * as path from "path";

interface DeploymentResult {
  network: string;
  chainId: number;
  lzEid: number;
  lzEndpoint: string;
  mockUSDC?: string;
  usdcBridge: string;
  deployer: string;
  timestamp: string;
}

async function main() {
  console.log("\n🚀 Starting USDC Bridge Deployment\n");
  console.log("=".repeat(50));

  // Get network configuration
  const networkName = network.name;
  const chainConfig = CHAIN_CONFIGS[networkName];

  if (!chainConfig) {
    throw new Error(`Unknown network: ${networkName}. Please add configuration in constants.ts`);
  }

  console.log(`📡 Network: ${chainConfig.name}`);
  console.log(`🔗 Chain ID: ${chainConfig.chainId}`);
  console.log(`🌐 LayerZero EID: ${chainConfig.lzEid}`);

  // Get deployer
  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);
  
  console.log(`👛 Deployer: ${deployer.address}`);
  console.log(`💰 Balance: ${ethers.formatEther(balance)} ${chainConfig.nativeCurrency}`);
  console.log("=".repeat(50));

  // Check for existing USDC address or deploy mock
  let usdcAddress = process.env[`USDC_${networkName.toUpperCase()}`];
  
  if (!usdcAddress) {
    console.log("\n📝 No USDC address provided, deploying MockUSDC...");
    
    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const mockUSDC = await MockUSDC.deploy(deployer.address);
    await mockUSDC.waitForDeployment();
    
    usdcAddress = await mockUSDC.getAddress();
    console.log(`✅ MockUSDC deployed at: ${usdcAddress}`);
  } else {
    console.log(`\n📌 Using existing USDC at: ${usdcAddress}`);
  }

  // Check if LayerZero endpoint exists and is valid, otherwise deploy mock
  let lzEndpointAddress = chainConfig.lzEndpoint;
  let useMockEndpoint = false;
  
  // Try to check if endpoint exists
  const endpointCode = await ethers.provider.getCode(lzEndpointAddress);
  if (endpointCode === "0x") {
    useMockEndpoint = true;
    console.log("\n⚠️  LayerZero endpoint not found on this chain");
  } else {
    // Test if endpoint is valid by checking if it has the eid() function
    try {
      const testEndpoint = await ethers.getContractAt(
        ["function eid() view returns (uint32)"],
        lzEndpointAddress
      );
      await testEndpoint.eid();
      console.log(`\n📌 Using LayerZero endpoint at: ${lzEndpointAddress}`);
    } catch {
      useMockEndpoint = true;
      console.log("\n⚠️  LayerZero endpoint at address is not compatible");
    }
  }
  
  if (useMockEndpoint) {
    console.log("📝 Deploying MockLzEndpoint for testing...");
    
    const MockLzEndpoint = await ethers.getContractFactory("MockLzEndpoint");
    const mockEndpoint = await MockLzEndpoint.deploy();
    await mockEndpoint.waitForDeployment();
    
    lzEndpointAddress = await mockEndpoint.getAddress();
    console.log(`✅ MockLzEndpoint deployed at: ${lzEndpointAddress}`);
    console.log("⚠️  Note: This is for testing only. Cross-chain messaging won't work with mock endpoint.");
  }

  // Deploy USDCBridge
  console.log("\n📝 Deploying USDCBridge...");
  
  const USDCBridge = await ethers.getContractFactory("USDCBridge");
  const bridge = await USDCBridge.deploy(
    lzEndpointAddress,
    deployer.address,
    usdcAddress
  );
  
  await bridge.waitForDeployment();
  const bridgeAddress = await bridge.getAddress();
  
  console.log(`✅ USDCBridge deployed at: ${bridgeAddress}`);

  // If MockUSDC was deployed, add bridge as minter
  if (!process.env[`USDC_${networkName.toUpperCase()}`]) {
    console.log("\n🔧 Setting up MockUSDC permissions...");
    const mockUSDC = await ethers.getContractAt("MockUSDC", usdcAddress);
    const tx = await mockUSDC.addMinter(bridgeAddress);
    await tx.wait();
    console.log("✅ Bridge added as minter");
  }

  // Save deployment info
  const deployment: DeploymentResult = {
    network: networkName,
    chainId: chainConfig.chainId,
    lzEid: chainConfig.lzEid,
    lzEndpoint: lzEndpointAddress,
    mockUSDC: !process.env[`USDC_${networkName.toUpperCase()}`] ? usdcAddress : undefined,
    usdcBridge: bridgeAddress,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  // Create deployments directory if it doesn't exist
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  // Save deployment to file
  const deploymentPath = path.join(deploymentsDir, `${networkName}.json`);
  fs.writeFileSync(deploymentPath, JSON.stringify(deployment, null, 2));
  
  console.log("\n" + "=".repeat(50));
  console.log("📄 Deployment Summary");
  console.log("=".repeat(50));
  console.log(`Network:      ${networkName}`);
  console.log(`Chain ID:     ${chainConfig.chainId}`);
  console.log(`LZ EID:       ${chainConfig.lzEid}`);
  if (deployment.mockUSDC) {
    console.log(`MockUSDC:     ${deployment.mockUSDC}`);
  }
  console.log(`USDCBridge:   ${bridgeAddress}`);
  console.log(`\n💾 Deployment saved to: ${deploymentPath}`);
  console.log("\n🔗 Explorer: " + `${chainConfig.explorer}/address/${bridgeAddress}`);

  // Verification instructions
  console.log("\n" + "=".repeat(50));
  console.log("📋 Next Steps:");
  console.log("=".repeat(50));
  console.log("1. Deploy to other chains (sepolia, arbitrumSepolia, etc.)");
  console.log("2. Run 'npx hardhat run scripts/configure-peers.ts' to set peers");
  console.log("3. Verify contracts on block explorers");
  console.log("\nVerification command:");
  console.log(`npx hardhat verify --network ${networkName} ${bridgeAddress} ${chainConfig.lzEndpoint} ${deployer.address} ${usdcAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });

