/**
 * Configure Peers Script
 * 
 * Sets up peer relationships between bridge contracts on different chains.
 * This is required for LayerZero to route messages between contracts.
 * 
 * Usage:
 *   npx hardhat run scripts/configure-peers.ts --network rootstockTestnet
 */

import { ethers, network } from "hardhat";
import { CHAIN_CONFIGS } from "./constants";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  network: string;
  chainId: number;
  lzEid: number;
  usdcBridge: string;
}

async function main() {
  console.log("\n🔗 Configuring LayerZero Peers\n");
  console.log("=".repeat(50));

  const currentNetwork = network.name;
  const deploymentsDir = path.join(__dirname, "..", "deployments");

  // Load current network deployment
  const currentDeploymentPath = path.join(deploymentsDir, `${currentNetwork}.json`);
  
  if (!fs.existsSync(currentDeploymentPath)) {
    throw new Error(`No deployment found for ${currentNetwork}. Run deploy.ts first.`);
  }

  const currentDeployment: Deployment = JSON.parse(
    fs.readFileSync(currentDeploymentPath, "utf-8")
  );

  console.log(`📡 Current Network: ${currentNetwork}`);
  console.log(`📍 Bridge Address: ${currentDeployment.usdcBridge}`);
  console.log(`🌐 LayerZero EID: ${currentDeployment.lzEid}`);

  // Get signer
  const [signer] = await ethers.getSigners();
  console.log(`👛 Signer: ${signer.address}`);

  // Get bridge contract
  const bridge = await ethers.getContractAt("USDCBridge", currentDeployment.usdcBridge);

  // Find all other deployments
  const deploymentFiles = fs.readdirSync(deploymentsDir).filter(f => f.endsWith(".json"));
  
  console.log("\n" + "=".repeat(50));
  console.log("Setting up peer connections...");
  console.log("=".repeat(50));

  for (const file of deploymentFiles) {
    const networkName = file.replace(".json", "");
    
    // Skip current network
    if (networkName === currentNetwork) continue;

    const deploymentPath = path.join(deploymentsDir, file);
    const deployment: Deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));

    console.log(`\n🔄 Setting peer: ${networkName}`);
    console.log(`   EID: ${deployment.lzEid}`);
    console.log(`   Address: ${deployment.usdcBridge}`);

    // Convert address to bytes32 format for LayerZero
    const peerBytes32 = ethers.zeroPadValue(deployment.usdcBridge, 32);

    // Check if already set
    const currentPeer = await bridge.peers(deployment.lzEid);
    
    if (currentPeer === peerBytes32) {
      console.log(`   ✅ Already configured`);
      continue;
    }

    // Set peer
    try {
      const tx = await bridge.setPeer(deployment.lzEid, peerBytes32);
      console.log(`   📝 Transaction: ${tx.hash}`);
      await tx.wait();
      console.log(`   ✅ Peer set successfully`);
    } catch (error: any) {
      console.log(`   ❌ Error: ${error.message}`);
    }
  }

  // Display final peer configuration
  console.log("\n" + "=".repeat(50));
  console.log("Final Peer Configuration:");
  console.log("=".repeat(50));

  for (const file of deploymentFiles) {
    const networkName = file.replace(".json", "");
    if (networkName === currentNetwork) continue;

    const deployment: Deployment = JSON.parse(
      fs.readFileSync(path.join(deploymentsDir, file), "utf-8")
    );

    const peer = await bridge.peers(deployment.lzEid);
    const isConfigured = peer !== ethers.ZeroHash;

    console.log(`${networkName} (EID: ${deployment.lzEid}): ${isConfigured ? "✅" : "❌"}`);
    if (isConfigured) {
      console.log(`   Peer: ${peer}`);
    }
  }

  console.log("\n✨ Peer configuration complete!");
  console.log("\n📋 Next Steps:");
  console.log("1. Run this script on all other deployed networks");
  console.log("2. Test bridging with 'npx hardhat run scripts/bridge-usdc.ts'");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Configuration failed:", error);
    process.exit(1);
  });

