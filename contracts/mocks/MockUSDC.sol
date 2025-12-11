// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockUSDC
 * @notice A mock USDC token for testing cross-chain bridges
 * @dev This contract simulates USDC with 6 decimals and mint/burn capabilities
 */
contract MockUSDC is ERC20, Ownable {
    uint8 private constant _DECIMALS = 6;
    
    mapping(address => bool) public minters;

    event MinterAdded(address indexed minter);
    event MinterRemoved(address indexed minter);

    error NotMinter(address account);
    error InvalidAddress();

    modifier onlyMinter() {
        if (!minters[msg.sender] && msg.sender != owner()) {
            revert NotMinter(msg.sender);
        }
        _;
    }

    constructor(address initialOwner) ERC20("USD Coin", "USDC") Ownable(initialOwner) {
        // Mint initial supply to owner for testing (1,000,000 USDC)
        _mint(initialOwner, 1_000_000 * 10 ** _DECIMALS);
    }

    /**
     * @notice Returns the number of decimals (6 for USDC)
     */
    function decimals() public pure override returns (uint8) {
        return _DECIMALS;
    }

    /**
     * @notice Adds a new minter address
     * @param minter The address to grant minting privileges
     */
    function addMinter(address minter) external onlyOwner {
        if (minter == address(0)) revert InvalidAddress();
        minters[minter] = true;
        emit MinterAdded(minter);
    }

    /**
     * @notice Removes a minter address
     * @param minter The address to revoke minting privileges
     */
    function removeMinter(address minter) external onlyOwner {
        minters[minter] = false;
        emit MinterRemoved(minter);
    }

    /**
     * @notice Mints new tokens to an account
     * @param to The address to receive tokens
     * @param amount The amount to mint
     */
    function mint(address to, uint256 amount) external onlyMinter {
        _mint(to, amount);
    }

    /**
     * @notice Burns tokens from an account (must have approval)
     * @param from The address to burn tokens from
     * @param amount The amount to burn
     */
    function burn(address from, uint256 amount) external onlyMinter {
        _burn(from, amount);
    }

    /**
     * @notice Faucet function for testing - mints tokens to caller
     * @param amount The amount to mint (max 10,000 USDC per call)
     */
    function faucet(uint256 amount) external {
        require(amount <= 10_000 * 10 ** _DECIMALS, "Max 10,000 USDC per faucet call");
        _mint(msg.sender, amount);
    }
}

