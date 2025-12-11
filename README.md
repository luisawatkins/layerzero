# Cross-Chain USDC Bridge Tutorial

## Rootstock × LayerZero V2

<p align="center">
  <img src="https://img.shields.io/badge/Rootstock-f97316?style=for-the-badge&logo=bitcoin&logoColor=white" alt="Rootstock"/>
  <img src="https://img.shields.io/badge/LayerZero-000000?style=for-the-badge&logo=ethereum&logoColor=white" alt="LayerZero"/>
  <img src="https://img.shields.io/badge/Solidity-363636?style=for-the-badge&logo=solidity&logoColor=white" alt="Solidity"/>
  <img src="https://img.shields.io/badge/Hardhat-fff100?style=for-the-badge&logo=hardhat&logoColor=black" alt="Hardhat"/>
</p>

A comprehensive tutorial demonstrating cross-chain USDC transfers between **Rootstock** and other EVM chains using **LayerZero V2**. This enables seamless liquidity flow and helps developers build interoperable DeFi applications on Rootstock.

---

## 📚 Table of Contents

1. [Overview](#overview)
2. [LayerZero Protocol Basics](#layerzero-protocol-basics)
3. [Architecture](#architecture)
4. [Prerequisites](#prerequisites)
5. [Project Setup](#project-setup)
6. [Smart Contracts](#smart-contracts)
7. [Deployment](#deployment)
8. [Configuration](#configuration)
9. [Testing](#testing)
10. [Frontend](#frontend)
11. [Mainnet Deployment](#mainnet-deployment)
12. [Security Considerations](#security-considerations)
13. [Troubleshooting](#troubleshooting)
14. [Resources](#resources)

---

## Overview

This tutorial teaches you how to:

- ✅ Build a cross-chain USDC bridge using LayerZero's OApp framework
- ✅ Deploy and configure contracts on Rootstock and other EVM chains
- ✅ Implement secure cross-chain messaging with proper validation
- ✅ Create a modern frontend with wallet integration
- ✅ Test and verify cross-chain transactions

### What You'll Build

```
┌─────────────────┐         LayerZero         ┌─────────────────┐
│                 │         Protocol          │                 │
│    Rootstock    │◄────────────────────────►│     Sepolia     │
│                 │                           │                 │
│  ┌───────────┐  │    Cross-Chain Message    │  ┌───────────┐  │
│  │USDCBridge │  │  ═══════════════════════  │  │USDCBridge │  │
│  └───────────┘  │                           │  └───────────┘  │
│                 │                           │                 │
└─────────────────┘                           └─────────────────┘
```

---

## LayerZero Protocol Basics

### What is LayerZero?

LayerZero is an omnichain interoperability protocol that enables secure cross-chain communication. It allows smart contracts on different blockchains to send messages to each other.

### Key Concepts

#### 1. **Endpoints**
LayerZero deploys an Endpoint contract on each supported chain. This is the entry point for sending and receiving cross-chain messages.

```solidity
// Sending a message
endpoint.send{value: fee}(dstEid, message, options);

// Receiving messages (called by LayerZero)
function lzReceive(Origin memory origin, bytes memory message) external;
```

#### 2. **Endpoint IDs (EIDs)**
Each chain has a unique identifier:

| Chain | Testnet EID | Mainnet EID |
|-------|-------------|-------------|
| Rootstock | 30246 | 30102 |
| Ethereum | 40161 (Sepolia) | 30101 |
| Arbitrum | 40231 (Sepolia) | 30110 |
| Base | 40245 (Sepolia) | 30184 |

#### 3. **OApp (Omnichain Application)**
OApp is LayerZero's framework for building cross-chain applications. It provides:

- `_lzSend()` - Send messages to other chains
- `_lzReceive()` - Handle incoming messages
- `setPeer()` - Configure trusted remote contracts

#### 4. **Options**
Options specify how messages should be processed:

```typescript
// Example: Set gas limit for destination execution
const options = Options.newOptions()
  .addExecutorLzReceiveOption(200000, 0) // 200k gas
  .toBytes();
```

#### 5. **Security Model**
LayerZero V2 uses:
- **DVNs (Decentralized Verifier Networks)** - Verify message authenticity
- **Executors** - Execute messages on destination chains

---

## Architecture

### Bridge Flow

```
1. User initiates bridge on Source Chain
   └─► Lock USDC in bridge contract
   └─► Calculate fees
   └─► Send LayerZero message

2. LayerZero Protocol
   └─► DVNs verify the message
   └─► Executor delivers to destination

3. Destination Chain receives message
   └─► _lzReceive() is called
   └─► Verify message authenticity
   └─► Release/Mint USDC to recipient
```

### Smart Contract Architecture

```
contracts/
├── USDCBridge.sol          # Main bridge contract (OApp)
├── interfaces/
│   └── IUSDC.sol           # USDC interface
└── mocks/
    └── MockUSDC.sol        # Test token for development
```

---

## Prerequisites

Before starting, ensure you have:

- **Node.js** v18+ and npm
- **Git** for version control
- **MetaMask** or another Web3 wallet
- Test tokens:
  - tRBTC for Rootstock Testnet ([Faucet](https://faucet.rootstock.io/))
  - Sepolia ETH ([Faucet](https://sepoliafaucet.com/))

---

## Project Setup

### 1. Clone and Install

```bash
# Clone the repository
git clone <your-repo-url>
cd layerzero-usdc-bridge

# Install dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Environment Configuration

Create a `.env` file in the project root:

```env
# Private key for deployment (without 0x prefix)
PRIVATE_KEY=your_private_key_here

# RPC URLs
ROOTSTOCK_TESTNET_RPC=https://public-node.testnet.rsk.co
ROOTSTOCK_MAINNET_RPC=https://public-node.rsk.co
SEPOLIA_RPC=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
ARBITRUM_SEPOLIA_RPC=https://sepolia-rollup.arbitrum.io/rpc
BASE_SEPOLIA_RPC=https://sepolia.base.org

# API Keys
ALCHEMY_API_KEY=your_alchemy_api_key
ETHERSCAN_API_KEY=your_etherscan_api_key

# LayerZero Endpoint Addresses (V2)
LZ_ENDPOINT_ROOTSTOCK_TESTNET=0x55370E0fBB5f5b8dAeD978BA1c075a499eB107B8
LZ_ENDPOINT_SEPOLIA=0x6EDCE65403992e310A62460808c4b910D972f10f
```

### 3. Compile Contracts

```bash
npm run compile
```

---

## Smart Contracts

### USDCBridge.sol - Deep Dive

The main bridge contract extends LayerZero's OApp:

```solidity
contract USDCBridge is OApp, OAppOptionsType3, ReentrancyGuard {
    // USDC token on this chain
    IERC20 public immutable usdc;
    
    // Track locked tokens
    uint256 public totalLocked;
    
    // Bridge fee (0.1% default)
    uint256 public bridgeFeeBps = 10;
}
```

#### Bridge Function

```solidity
function bridge(
    uint32 _dstEid,           // Destination chain EID
    address _recipient,        // Recipient on destination
    uint256 _amount,          // Amount to bridge
    bytes calldata _options   // LayerZero options
) external payable nonReentrant returns (MessagingFee memory) {
    // 1. Validate inputs
    if (paused) revert BridgePaused();
    if (_amount < minBridgeAmount) revert AmountBelowMinimum();
    
    // 2. Calculate and collect fee
    uint256 fee = (_amount * bridgeFeeBps) / 10000;
    uint256 amountAfterFee = _amount - fee;
    
    // 3. Lock USDC in contract
    usdc.safeTransferFrom(msg.sender, address(this), _amount);
    totalLocked += amountAfterFee;
    
    // 4. Encode message payload
    bytes memory payload = abi.encode(
        MSG_TYPE_BRIDGE,
        _recipient,
        amountAfterFee,
        block.timestamp
    );
    
    // 5. Send via LayerZero
    return _lzSend(_dstEid, payload, _options, MessagingFee(msg.value, 0), payable(msg.sender));
}
```

#### Receive Function

```solidity
function _lzReceive(
    Origin calldata _origin,
    bytes32 /*_guid*/,
    bytes calldata _message,
    address /*_executor*/,
    bytes calldata /*_extraData*/
) internal override {
    // 1. Decode message
    (uint16 msgType, address recipient, uint256 amount, ) = 
        abi.decode(_message, (uint16, address, uint256, uint256));
    
    // 2. Prevent replay attacks
    if (processedNonces[_origin.srcEid][_origin.nonce]) {
        revert AlreadyProcessed();
    }
    processedNonces[_origin.srcEid][_origin.nonce] = true;
    
    // 3. Release USDC to recipient
    totalLocked -= amount;
    usdc.safeTransfer(recipient, amount);
    
    emit BridgeReceived(_origin.srcEid, recipient, amount, _origin.nonce);
}
```

### Security Features

1. **Reentrancy Protection** - Uses OpenZeppelin's `ReentrancyGuard`
2. **Access Control** - Owner-only admin functions
3. **Pausability** - Emergency pause mechanism
4. **Nonce Tracking** - Prevents replay attacks
5. **Amount Limits** - Min/max bridge amounts

---

## Deployment

### Step 1: Deploy to Rootstock Testnet

```bash
npx hardhat run scripts/deploy.ts --network rootstockTestnet
```

Expected output:
```
🚀 Starting USDC Bridge Deployment

📡 Network: Rootstock Testnet
🔗 Chain ID: 31
🌐 LayerZero EID: 30246
👛 Deployer: 0x...
💰 Balance: 0.01 tRBTC

📝 No USDC address provided, deploying MockUSDC...
✅ MockUSDC deployed at: 0x...

📝 Deploying USDCBridge...
✅ USDCBridge deployed at: 0x...

💾 Deployment saved to: deployments/rootstockTestnet.json
```

### Step 2: Deploy to Sepolia

```bash
npx hardhat run scripts/deploy.ts --network sepolia
```

### Step 3: Deploy to Additional Chains (Optional)

```bash
npx hardhat run scripts/deploy.ts --network arbitrumSepolia
npx hardhat run scripts/deploy.ts --network baseSepolia
```

---

## Configuration

### Set Up Peer Connections

After deploying to multiple chains, you must configure each contract to recognize its counterparts:

```bash
# Configure Rootstock to talk to Sepolia
npx hardhat run scripts/configure-peers.ts --network rootstockTestnet

# Configure Sepolia to talk to Rootstock
npx hardhat run scripts/configure-peers.ts --network sepolia
```

### How Peers Work

```solidity
// On Rootstock, set Sepolia as peer
bridge.setPeer(
    40161,  // Sepolia EID
    bytes32(sepoliaBridgeAddress)  // Address as bytes32
);

// On Sepolia, set Rootstock as peer
bridge.setPeer(
    30246,  // Rootstock EID
    bytes32(rootstockBridgeAddress)
);
```

### Verify Deployment

After configuration, your `deployments/` folder should contain:

```
deployments/
├── rootstockTestnet.json
├── sepolia.json
└── (other chains...)
```

---

## Testing

### Run Unit Tests

```bash
npm test
```

### Test Bridge on Testnet

```bash
# Bridge 10 USDC from Rootstock to Sepolia
DEST_NETWORK=sepolia AMOUNT=10 npx hardhat run scripts/bridge-usdc.ts --network rootstockTestnet
```

### Track Your Transaction

After bridging, track the cross-chain message at:
- [LayerZero Scan](https://layerzeroscan.com) - Enter your transaction hash

### Expected Timeline

| Step | Time |
|------|------|
| Source chain confirmation | ~30 seconds |
| DVN verification | ~1-2 minutes |
| Destination execution | ~30 seconds |
| **Total** | **~1-5 minutes** |

---

## Frontend

### Start Development Server

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:3000`

### Features

- 🔗 Wallet connection (MetaMask, WalletConnect)
- ⛓️ Chain switching
- 💰 Balance display
- 🌉 Bridge interface
- 📊 Transaction tracking
- 🎨 Modern, responsive UI

### Update Contract Addresses

After deployment, update `frontend/src/config/chains.ts`:

```typescript
rootstockTestnet: {
  // ... other config
  bridgeAddress: "0x...", // Your deployed bridge
  usdcAddress: "0x...",   // Your deployed MockUSDC
},
sepolia: {
  // ... other config
  bridgeAddress: "0x...",
  usdcAddress: "0x...",
},
```

### Build for Production

```bash
npm run frontend:build
```

---

## Mainnet Deployment

### Pre-Deployment Checklist

- [ ] Audit smart contracts
- [ ] Test thoroughly on testnets
- [ ] Verify all peer configurations
- [ ] Set appropriate fee parameters
- [ ] Configure proper access controls
- [ ] Have emergency procedures in place

### Deployment Steps

1. **Update Environment**
```env
ROOTSTOCK_MAINNET_RPC=https://public-node.rsk.co
```

2. **Deploy Contracts**
```bash
npx hardhat run scripts/deploy.ts --network rootstockMainnet
```

3. **Verify Contracts**
```bash
npx hardhat verify --network rootstockMainnet <bridge_address> <constructor_args>
```

4. **Configure Peers**
```bash
npx hardhat run scripts/configure-peers.ts --network rootstockMainnet
```

### LayerZero Mainnet Endpoints

| Chain | Endpoint | EID |
|-------|----------|-----|
| Rootstock | `0x1a44076050125825900e736c501f859c50fE728c` | 30102 |
| Ethereum | `0x1a44076050125825900e736c501f859c50fE728c` | 30101 |
| Arbitrum | `0x1a44076050125825900e736c501f859c50fE728c` | 30110 |
| Base | `0x1a44076050125825900e736c501f859c50fE728c` | 30184 |

---

## Security Considerations

### Smart Contract Security

1. **Peer Validation** - Only accept messages from trusted peers
2. **Nonce Tracking** - Prevent replay attacks
3. **Reentrancy Guards** - Protect against reentrancy
4. **Access Control** - Restrict admin functions
5. **Pausability** - Emergency stop mechanism

### Operational Security

1. **Multi-sig Ownership** - Use Gnosis Safe for admin
2. **Monitoring** - Set up alerts for unusual activity
3. **Gradual Rollout** - Start with low limits
4. **Incident Response** - Have a plan ready

### Audit Recommendations

Before mainnet:
- Get professional smart contract audits
- Conduct extensive testnet testing
- Perform stress testing
- Review LayerZero integration

---

## Troubleshooting

### Common Issues

#### "Peer not set"
```bash
# Ensure you've configured peers on both chains
npx hardhat run scripts/configure-peers.ts --network <network>
```

#### "Insufficient fee"
The LayerZero fee varies. Always quote before sending:
```solidity
MessagingFee memory fee = bridge.quoteBridge(dstEid, recipient, amount, options);
bridge.bridge{value: fee.nativeFee}(...);
```

#### "Transaction stuck"
- Check [LayerZero Scan](https://layerzeroscan.com) for status
- Verify destination chain has sufficient gas
- Ensure DVNs are operational

#### Rootstock-specific issues
- Rootstock uses lower gas prices (60000000 wei = 0.06 gwei)
- Use `evm_version: "paris"` in Hardhat config
- tRBTC faucet: https://faucet.rootstock.io/

---

## Resources

### Documentation
- [LayerZero V2 Docs](https://docs.layerzero.network/)
- [Rootstock Docs](https://developers.rootstock.io/)
- [Hardhat Docs](https://hardhat.org/docs)

### Tools
- [LayerZero Scan](https://layerzeroscan.com) - Track cross-chain messages
- [Rootstock Explorer](https://explorer.testnet.rsk.co/) - Rootstock transactions
- [Tenderly](https://tenderly.co/) - Debugging & simulation

### Community
- [LayerZero Discord](https://discord.gg/layerzero)
- [Rootstock Discord](https://discord.gg/rootstock)

---

## License

MIT

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

<p align="center">
  Built with ❤️ for the Rootstock ecosystem
</p>

