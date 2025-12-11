/**
 * Contract ABIs and addresses
 */

// USDCBridge ABI - simplified for frontend use
export const USDC_BRIDGE_ABI = [
  // Read functions
  "function usdc() view returns (address)",
  "function totalLocked() view returns (uint256)",
  "function bridgeFeeBps() view returns (uint256)",
  "function minBridgeAmount() view returns (uint256)",
  "function maxBridgeAmount() view returns (uint256)",
  "function paused() view returns (bool)",
  "function calculateFee(uint256 amount) view returns (uint256)",
  "function getBalance() view returns (uint256)",
  
  // Quote function
  "function quoteBridge(uint32 dstEid, address recipient, uint256 amount, bytes options) view returns (tuple(uint256 nativeFee, uint256 lzTokenFee))",
  
  // Write functions
  "function bridge(uint32 dstEid, address recipient, uint256 amount, bytes options) payable returns (tuple(bytes32 guid, uint64 nonce, tuple(uint256 nativeFee, uint256 lzTokenFee) fee))",
  
  // Events
  "event BridgeInitiated(uint32 indexed dstEid, address indexed sender, address indexed recipient, uint256 amount, uint256 fee, uint64 nonce)",
  "event BridgeReceived(uint32 indexed srcEid, address indexed recipient, uint256 amount, uint64 nonce)",
];

// ERC20 ABI - for USDC interactions
export const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  
  // MockUSDC specific
  "function faucet(uint256 amount)",
  
  // Events
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
];

// USDC has 6 decimals
export const USDC_DECIMALS = 6;

// LayerZero Options builder helper
export function buildLzOptions(gasLimit: bigint = 200000n): string {
  // Type 3 options: ExecutorLzReceiveOption
  // Format: type(2) + worker_id(1) + option_length(2) + gas(16) + value(16)
  
  const optionType = 3; // lzReceive option type
  const workerId = 1; // executor worker
  
  // Build the option data
  // gas as 16 bytes + value as 16 bytes (0)
  const gasHex = gasLimit.toString(16).padStart(32, '0');
  const valueHex = '0'.padStart(32, '0');
  
  // Option format: 0x + type(2 hex) + workerId(2 hex) + length(4 hex) + data
  const optionData = gasHex + valueHex;
  const length = (optionData.length / 2).toString(16).padStart(4, '0');
  
  return '0x' + 
    optionType.toString(16).padStart(4, '0') +
    workerId.toString(16).padStart(2, '0') +
    length +
    optionData;
}

// Simpler options format for frontend
export const DEFAULT_LZ_OPTIONS = "0x00030100110100000000000000000000000000030d40"; // 200k gas

