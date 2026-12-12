// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PramaanSetuFoundation
 * @notice Minimal Phase 0 initialization contract verifying Solidity, Hardhat,
 *         and OpenZeppelin integration. Full medical report commitment,
 *         issuer registry, and revocation logic will be implemented in Phase 5.
 */
contract PramaanSetuFoundation is Ownable {
    string public constant PROTOCOL_NAME = "PramaanSetu";
    string public constant PROTOCOL_VERSION = "0.1.0-phase0";

    event WorkspaceInitialized(address indexed deployer, string version);

    constructor(address initialOwner) Ownable(initialOwner) {
        emit WorkspaceInitialized(initialOwner, PROTOCOL_VERSION);
    }
}
