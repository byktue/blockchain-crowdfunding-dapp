// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ICrowdfundingForAttack {
    function createProject(
        string calldata name,
        string calldata description,
        uint256 goal,
        uint256 durationSeconds
    ) external returns (uint256);

    function donate(uint256 id) external payable;
    function finalize(uint256 id) external;
    function refund(uint256 id) external;
    function withdrawFunds(uint256 id) external;
}

/// @title 仅用于测试 Crowdfunding 合约的重入防护
/// @notice 在 receive() 中尝试再次调用 refund / withdrawFunds，
///         如果重入成功测试就能复现资金被多次提走；
///         若 ReentrancyGuard 起作用，外层调用应回滚。
contract ReentrancyAttacker {
    ICrowdfundingForAttack public immutable target;
    uint256 public targetProjectId;
    uint8   public mode; // 0 = refund, 1 = withdraw

    constructor(address _target) {
        target = ICrowdfundingForAttack(_target);
    }

    function setProject(uint256 id) external {
        targetProjectId = id;
    }

    function setMode(uint8 m) external {
        mode = m;
    }

    function donate(uint256 id) external payable {
        target.donate{value: msg.value}(id);
    }

    function attackRefund(uint256 id) external {
        target.refund(id);
    }

    function attackWithdraw(uint256 id) external {
        target.withdrawFunds(id);
    }

    receive() external payable {
        // 在收款回调中尝试重入
        if (mode == 0) {
            // refund 路径：再次调用 refund
            try target.refund(targetProjectId) {} catch {}
        } else if (mode == 1) {
            // withdraw 路径：再次调用 withdrawFunds
            try target.withdrawFunds(targetProjectId) {} catch {}
        }
    }
}
