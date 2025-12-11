/**
 * Bridge USDC Script
 * 
 * Performs a cross-chain USDC transfer using the deployed bridge.
 * 
 * Usage:
 *   DEST_NETWORK=sepolia AMOUNT=100 npx hardhat run scripts/bridge-usdc.ts --network rootstockTestnet
 */

import { ethers, network } from "hardhat";
import { CHAIN_CONFIGS, formatUSDC, parseUSDC } from "./constants";
import { Options } from "@layerzerolabs/lz-v2-utilities";
import * as fs from "fs";
import * as path from "path";

interface Deployment {
  network: string;
  chainId: number;
  lzEid: number;
  mockUSDC?: string;
  usdcBridge: string;
}

async function main() {
  console.log("\n🌉 Initiating USDC Bridge Transfer\n");
  console.log("=".repeat(50));

  // Get configuration from environment
  const destNetwork = process.env.DEST_NETWORK || "sepolia";
  const amountString = process.env.AMOUNT || "10"; // Default 10 USDC
  const recipientOverride = process.env.RECIPIENT;

  const sourceNetwork = network.name;
  const deploymentsDir = path.join(__dirname, "..", "deployments");

  // Load deployments
  const sourceDeployment: Deployment = JSON.parse(
    fs.readFileSync(path.join(deploymentsDir, `${sourceNetwork}.json`), "utf-8")
  );
  
  const destDeploymentPath = path.join(deploymentsDir, `${destNetwork}.json`);
  if (!fs.existsSync(destDeploymentPath)) {
    throw new Error(`No deployment found for destination network: ${destNetwork}`);
  }
  
  const destDeployment: Deployment = JSON.parse(
    fs.readFileSync(destDeploymentPath, "utf-8")
  );

  const destConfig = CHAIN_CONFIGS[destNetwork];
  if (!destConfig) {
    throw new Error(`Unknown destination network: ${destNetwork}`);
  }

  // Get signer
  const [signer] = await ethers.getSigners();
  const recipient = recipientOverride || signer.address;

  console.log(`📤 Source: ${sourceNetwork} (EID: ${sourceDeployment.lzEid})`);
  console.log(`📥 Destination: ${destNetwork} (EID: ${destDeployment.lzEid})`);
  console.log(`👛 Sender: ${signer.address}`);
  console.log(`📍 Recipient: ${recipient}`);
  console.log(`💵 Amount: ${amountString} USDC`);
  console.log("=".repeat(50));

  // Parse amount
  const amount = parseUSDC(amountString);

  // Get contracts
  const bridge = await ethers.getContractAt("USDCBridge", sourceDeployment.usdcBridge);
  const usdcAddress = await bridge.usdc();
  const usdc = await ethers.getContractAt("MockUSDC", usdcAddress);

  // Check balances
  const usdcBalance = await usdc.balanceOf(signer.address);
  console.log(`\n💰 Your USDC balance: ${formatUSDC(usdcBalance)} USDC`);

  if (usdcBalance < amount) {
    console.log("\n⚠️  Insufficient USDC balance!");
    
    // If MockUSDC, try faucet
    if (sourceDeployment.mockUSDC) {
      console.log("🚰 Using faucet to get test USDC...");
      const faucetTx = await usdc.faucet(amount);
      await faucetTx.wait();
      console.log("✅ Received test USDC from faucet");
    } else {
      throw new Error("Insufficient USDC balance");
    }
  }

  // Check and set allowance
  const allowance = await usdc.allowance(signer.address, sourceDeployment.usdcBridge);
  console.log(`\n🔓 Current allowance: ${formatUSDC(allowance)} USDC`);

  if (allowance < amount) {
    console.log("📝 Approving USDC spend...");
    const approveTx = await usdc.approve(sourceDeployment.usdcBridge, ethers.MaxUint256);
    await approveTx.wait();
    console.log("✅ Approval complete");
  }

  // Build LayerZero options
  // Type 3 options with executor gas limit
  const options = Options.newOptions()
    .addExecutorLzReceiveOption(200000, 0) // 200k gas for lzReceive
    .toBytes();

  // Quote the bridge fee
  console.log("\n💸 Quoting LayerZero fee...");
  const quote = await bridge.quoteBridge(
    destDeployment.lzEid,
    recipient,
    amount,
    options
  );

  console.log(`   Native fee: ${ethers.formatEther(quote.nativeFee)} ${CHAIN_CONFIGS[sourceNetwork]?.nativeCurrency || "native"}`);
  console.log(`   LZ token fee: ${ethers.formatEther(quote.lzTokenFee)}`);

  // Calculate bridge fee
  const bridgeFee = await bridge.calculateFee(amount);
  console.log(`   Bridge fee: ${formatUSDC(bridgeFee)} USDC`);

  // Check native balance for LZ fee
  const nativeBalance = await ethers.provider.getBalance(signer.address);
  if (nativeBalance < quote.nativeFee) {
    throw new Error(`Insufficient native balance for LayerZero fee. Need ${ethers.formatEther(quote.nativeFee)}`);
  }

  // Execute bridge
  console.log("\n🚀 Executing bridge transaction...");
  const bridgeTx = await bridge.bridge(
    destDeployment.lzEid,
    recipient,
    amount,
    options,
    { value: quote.nativeFee }
  );

  console.log(`📝 Transaction hash: ${bridgeTx.hash}`);
  console.log("⏳ Waiting for confirmation...");

  const receipt = await bridgeTx.wait();
  console.log(`✅ Transaction confirmed in block ${receipt?.blockNumber}`);

  // Parse events
  const bridgeInterface = bridge.interface;
  for (const log of receipt?.logs || []) {
    try {
      const parsed = bridgeInterface.parseLog({
        topics: log.topics as string[],
        data: log.data,
      });
      if (parsed?.name === "BridgeInitiated") {
        console.log("\n📊 Bridge Event Details:");
        console.log(`   Destination EID: ${parsed.args.dstEid}`);
        console.log(`   Sender: ${parsed.args.sender}`);
        console.log(`   Recipient: ${parsed.args.recipient}`);
        console.log(`   Amount: ${formatUSDC(parsed.args.amount)} USDC`);
        console.log(`   Fee: ${formatUSDC(parsed.args.fee)} USDC`);
        console.log(`   Nonce: ${parsed.args.nonce}`);
      }
    } catch {
      // Not our event
    }
  }

  console.log("\n" + "=".repeat(50));
  console.log("🎉 Bridge transaction submitted successfully!");
  console.log("=".repeat(50));
  console.log("\n📋 What happens next:");
  console.log("1. LayerZero validators will pick up your message");
  console.log("2. Message will be relayed to destination chain");
  console.log("3. USDC will be released to recipient on destination");
  console.log("\n⏱️  Typical confirmation time: 1-5 minutes");
  console.log(`\n🔍 Track on LayerZero Scan: https://layerzeroscan.com/tx/${bridgeTx.hash}`);
  console.log(`\n🔍 Source Explorer: ${CHAIN_CONFIGS[sourceNetwork]?.explorer}/tx/${bridgeTx.hash}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Bridge failed:", error);
    process.exit(1);
  });

