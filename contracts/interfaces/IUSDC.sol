// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IUSDC
 * @notice Interface for USDC token with burn/mint capabilities
 * @dev Extends standard ERC20 with burn and mint functions for bridge operations
 */
interface IUSDC is IERC20 {
    /**
     * @notice Burns tokens from a specified account
     * @param account The account to burn tokens from
     * @param amount The amount of tokens to burn
     */
    function burn(address account, uint256 amount) external;

    /**
     * @notice Mints new tokens to a specified account
     * @param account The account to mint tokens to
     * @param amount The amount of tokens to mint
     */
    function mint(address account, uint256 amount) external;

    /**
     * @notice Returns the number of decimals used by the token
     * @return The number of decimals (typically 6 for USDC)
     */
    function decimals() external view returns (uint8);
}

