/**
 * Setup Local Test Environment
 * 
 * Configures the localhost deployment for testing by setting up
 * dummy peers so the quoteBridge function works.
 */

import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  console.log("\n🔧 Setting up Test Environment\n");

  const networkName = network.name;
  console.log(`📡 Network: ${networkName}`);

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  const deploymentPath = path.join(deploymentsDir, `${networkName}.json`);
  
  if (!fs.existsSync(deploymentPath)) {
    throw new Error(`No deployment found for ${networkName}. Run deploy.ts first.`);
  }

  const localDeployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));

  const [signer] = await ethers.getSigners();
  console.log(`👛 Signer: ${signer.address}`);

  // Get bridge contract
  const bridge = await ethers.getContractAt("USDCBridge", localDeployment.usdcBridge);
  console.log(`📍 Bridge: ${localDeployment.usdcBridge}`);

  // Set up dummy peers for all chains so quoteBridge works
  // We'll point them all to the same localhost bridge (for testing UI only)
  const dummyPeers = [
    { name: "Sepolia", eid: 40161 },
    { name: "Arbitrum Sepolia", eid: 40231 },
    { name: "Base Sepolia", eid: 40245 },
    { name: "Rootstock Testnet", eid: 30246 },
  ];

  const peerBytes32 = ethers.zeroPadValue(localDeployment.usdcBridge, 32);

  for (const peer of dummyPeers) {
    console.log(`\n📝 Setting peer: ${peer.name} (EID: ${peer.eid})`);
    
    try {
      const currentPeer = await bridge.peers(peer.eid);
      if (currentPeer === peerBytes32) {
        console.log(`   ✅ Already configured`);
        continue;
      }

      const tx = await bridge.setPeer(peer.eid, peerBytes32);
      await tx.wait();
      console.log(`   ✅ Peer set`);
    } catch (error: any) {
      console.log(`   ❌ Error: ${error.message}`);
    }
  }

  // Also set localhost as its own peer for same-chain testing
  console.log(`\n📝 Setting self-peer for localhost (EID: 31337)`);
  try {
    const tx = await bridge.setPeer(31337, peerBytes32);
    await tx.wait();
    console.log(`   ✅ Self-peer set`);
  } catch (error: any) {
    if (error.message.includes("already")) {
      console.log(`   ✅ Already configured`);
    } else {
      console.log(`   ❌ Error: ${error.message}`);
    }
  }

  console.log("\n✨ Local test environment ready!");
  console.log("\n📋 You can now:");
  console.log("1. Open http://localhost:3000");
  console.log("2. Connect MetaMask to Localhost 8545 (Chain ID: 31337)");
  console.log("3. Use the Faucet to get test USDC");
  console.log("4. Test the bridge UI (actual cross-chain won't work, but UI will)");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Setup failed:", error);
    process.exit(1);
  });

