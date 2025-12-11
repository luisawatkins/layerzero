// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

/**
 * @title MockLzEndpoint
 * @notice A mock LayerZero endpoint for testing on chains where LZ isn't deployed
 * @dev This allows deployment and basic testing of the bridge contract
 */
contract MockLzEndpoint {
    address public delegate;
    
    mapping(address => mapping(uint32 => bytes32)) public peers;
    
    event PacketSent(bytes encodedPayload, bytes options, address sendLibrary);
    
    function setDelegate(address _delegate) external {
        delegate = _delegate;
    }
    
    function quote(
        address /*_sender*/,
        uint32 /*_dstEid*/,
        bytes calldata /*_message*/,
        bool /*_payInLzToken*/,
        bytes calldata /*_options*/
    ) external pure returns (uint256 nativeFee, uint256 lzTokenFee) {
        // Return a small fee for testing
        return (0.0001 ether, 0);
    }
    
    function send(
        uint32 /*_dstEid*/,
        bytes calldata _message,
        bytes calldata _options,
        address /*_refundAddress*/
    ) external payable returns (bytes32 guid, uint64 nonce) {
        emit PacketSent(_message, _options, address(this));
        return (keccak256(_message), 1);
    }
    
    // Required by OApp
    function eid() external pure returns (uint32) {
        return 30246; // Rootstock testnet EID
    }
}

