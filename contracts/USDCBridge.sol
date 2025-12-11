// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { OApp, Origin, MessagingFee, MessagingReceipt } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/OApp.sol";
import { OAppOptionsType3 } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/libs/OAppOptionsType3.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title USDCBridge
 * @notice Cross-chain USDC bridge using LayerZero V2 OApp
 * @dev Implements lock-and-mint mechanism for bridging USDC between Rootstock and other EVM chains
 * 
 * Architecture:
 * - Source chain: User locks USDC in this contract
 * - LayerZero: Sends cross-chain message with transfer details
 * - Destination chain: Contract mints/releases equivalent USDC to recipient
 */
contract USDCBridge is OApp, OAppOptionsType3, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    /// @notice The USDC token address on this chain
    IERC20 public immutable usdc;

    /// @notice Total USDC locked in bridge (for lock-and-mint chains)
    uint256 public totalLocked;

    /// @notice Mapping of nonces to track processed messages
    mapping(uint32 => mapping(uint64 => bool)) public processedNonces;

    /// @notice Bridge fee in basis points (100 = 1%)
    uint256 public bridgeFeeBps;

    /// @notice Accumulated fees
    uint256 public accumulatedFees;

    /// @notice Minimum bridge amount
    uint256 public minBridgeAmount;

    /// @notice Maximum bridge amount per transaction
    uint256 public maxBridgeAmount;

    /// @notice Pause flag for emergency
    bool public paused;

    // ============ Constants ============

    /// @notice Message type for bridge transfers
    uint16 public constant MSG_TYPE_BRIDGE = 1;

    /// @notice Maximum fee in basis points (5%)
    uint256 public constant MAX_FEE_BPS = 500;

    // ============ Events ============

    event BridgeInitiated(
        uint32 indexed dstEid,
        address indexed sender,
        address indexed recipient,
        uint256 amount,
        uint256 fee,
        uint64 nonce
    );

    event BridgeReceived(
        uint32 indexed srcEid,
        address indexed recipient,
        uint256 amount,
        uint64 nonce
    );

    event FeesWithdrawn(address indexed to, uint256 amount);
    event BridgeFeeUpdated(uint256 oldFee, uint256 newFee);
    event LimitsUpdated(uint256 minAmount, uint256 maxAmount);
    event PauseToggled(bool paused);

    // ============ Errors ============

    error BridgePaused();
    error InvalidAmount();
    error AmountBelowMinimum();
    error AmountAboveMaximum();
    error InvalidRecipient();
    error AlreadyProcessed();
    error FeeTooHigh();
    error InsufficientFee();

    // ============ Constructor ============

    /**
     * @notice Initializes the USDC Bridge
     * @param _endpoint The LayerZero endpoint address
     * @param _owner The contract owner
     * @param _usdc The USDC token address on this chain
     */
    constructor(
        address _endpoint,
        address _owner,
        address _usdc
    ) OApp(_endpoint, _owner) Ownable(_owner) {
        usdc = IERC20(_usdc);
        
        // Default settings
        bridgeFeeBps = 10; // 0.1% fee
        minBridgeAmount = 1e6; // 1 USDC (6 decimals)
        maxBridgeAmount = 1_000_000e6; // 1M USDC
    }

    // ============ External Functions ============

    /**
     * @notice Bridges USDC to another chain
     * @param _dstEid The destination chain's LayerZero endpoint ID
     * @param _recipient The recipient address on destination chain
     * @param _amount The amount of USDC to bridge
     * @param _options LayerZero messaging options (gas, etc.)
     * @return receipt The LayerZero messaging receipt
     */
    function bridge(
        uint32 _dstEid,
        address _recipient,
        uint256 _amount,
        bytes calldata _options
    ) external payable nonReentrant returns (MessagingReceipt memory receipt) {
        if (paused) revert BridgePaused();
        if (_amount == 0) revert InvalidAmount();
        if (_amount < minBridgeAmount) revert AmountBelowMinimum();
        if (_amount > maxBridgeAmount) revert AmountAboveMaximum();
        if (_recipient == address(0)) revert InvalidRecipient();

        // Calculate and deduct bridge fee
        uint256 fee = (_amount * bridgeFeeBps) / 10000;
        uint256 amountAfterFee = _amount - fee;
        accumulatedFees += fee;

        // Lock USDC in this contract
        usdc.safeTransferFrom(msg.sender, address(this), _amount);
        totalLocked += amountAfterFee;

        // Encode the message payload
        bytes memory payload = abi.encode(
            MSG_TYPE_BRIDGE,
            _recipient,
            amountAfterFee,
            block.timestamp
        );

        // Send cross-chain message via LayerZero
        receipt = _lzSend(
            _dstEid,
            payload,
            _options,
            MessagingFee(msg.value, 0),
            payable(msg.sender)
        );

        emit BridgeInitiated(
            _dstEid,
            msg.sender,
            _recipient,
            amountAfterFee,
            fee,
            receipt.nonce
        );
    }

    /**
     * @notice Quotes the LayerZero fee for bridging
     * @param _dstEid The destination chain's endpoint ID
     * @param _recipient The recipient address
     * @param _amount The amount to bridge
     * @param _options LayerZero messaging options
     * @return fee The estimated messaging fee
     */
    function quoteBridge(
        uint32 _dstEid,
        address _recipient,
        uint256 _amount,
        bytes calldata _options
    ) external view returns (MessagingFee memory fee) {
        bytes memory payload = abi.encode(
            MSG_TYPE_BRIDGE,
            _recipient,
            _amount,
            block.timestamp
        );
        
        fee = _quote(_dstEid, payload, _options, false);
    }

    // ============ Internal Functions ============

    /**
     * @notice Handles incoming LayerZero messages
     * @dev Called by LayerZero endpoint when a message arrives
     */
    function _lzReceive(
        Origin calldata _origin,
        bytes32 /*_guid*/,
        bytes calldata _message,
        address /*_executor*/,
        bytes calldata /*_extraData*/
    ) internal override {
        if (paused) revert BridgePaused();

        // Decode the message
        (
            uint16 msgType,
            address recipient,
            uint256 amount,
            /* timestamp */
        ) = abi.decode(_message, (uint16, address, uint256, uint256));

        if (msgType != MSG_TYPE_BRIDGE) revert InvalidAmount();

        // Check for replay attacks
        if (processedNonces[_origin.srcEid][_origin.nonce]) {
            revert AlreadyProcessed();
        }
        processedNonces[_origin.srcEid][_origin.nonce] = true;

        // Release USDC to recipient
        totalLocked -= amount;
        usdc.safeTransfer(recipient, amount);

        emit BridgeReceived(_origin.srcEid, recipient, amount, _origin.nonce);
    }

    // ============ Admin Functions ============

    /**
     * @notice Sets the bridge fee
     * @param _feeBps Fee in basis points
     */
    function setBridgeFee(uint256 _feeBps) external onlyOwner {
        if (_feeBps > MAX_FEE_BPS) revert FeeTooHigh();
        uint256 oldFee = bridgeFeeBps;
        bridgeFeeBps = _feeBps;
        emit BridgeFeeUpdated(oldFee, _feeBps);
    }

    /**
     * @notice Sets bridge amount limits
     * @param _min Minimum bridge amount
     * @param _max Maximum bridge amount
     */
    function setLimits(uint256 _min, uint256 _max) external onlyOwner {
        require(_min < _max, "Invalid limits");
        minBridgeAmount = _min;
        maxBridgeAmount = _max;
        emit LimitsUpdated(_min, _max);
    }

    /**
     * @notice Toggles pause state
     */
    function togglePause() external onlyOwner {
        paused = !paused;
        emit PauseToggled(paused);
    }

    /**
     * @notice Withdraws accumulated fees
     * @param _to Address to receive fees
     */
    function withdrawFees(address _to) external onlyOwner {
        uint256 amount = accumulatedFees;
        accumulatedFees = 0;
        usdc.safeTransfer(_to, amount);
        emit FeesWithdrawn(_to, amount);
    }

    /**
     * @notice Emergency withdrawal of locked tokens
     * @dev Only use in emergencies - will break bridge functionality
     */
    function emergencyWithdraw(address _to, uint256 _amount) external onlyOwner {
        usdc.safeTransfer(_to, _amount);
    }

    // ============ View Functions ============

    /**
     * @notice Returns the contract's USDC balance
     */
    function getBalance() external view returns (uint256) {
        return usdc.balanceOf(address(this));
    }

    /**
     * @notice Calculates the bridge fee for an amount
     * @param _amount The amount to calculate fee for
     * @return The fee amount
     */
    function calculateFee(uint256 _amount) external view returns (uint256) {
        return (_amount * bridgeFeeBps) / 10000;
    }
}

