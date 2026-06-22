// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title 区块链众筹合约 Crowdfunding
/// @notice 任何人可创建项目；任何人可捐款；截止后任何人可触发结算；
///         达标则发起人提款，未达标则捐赠者各自退款。
/// @dev    安全：Checks-Effects-Interactions + OpenZeppelin ReentrancyGuard。
contract Crowdfunding is ReentrancyGuard {
    // ---------------------------------------------------------------------
    // 数据结构
    // ---------------------------------------------------------------------

    struct Project {
        uint256 id;                // 自增 ID（从 1 开始）
        address payable creator;   // 发起人
        string  name;              // 项目名称
        string  description;       // 项目描述
        uint256 goal;              // 目标金额（wei）
        uint256 deadline;          // 截止时间戳（秒）
        uint256 raised;            // 已筹金额（wei）
        bool    finalized;         // 是否已结算
        bool    successful;        // 结算后是否达标
        bool    creatorWithdrawn;  // 发起人是否已提款
        bool    refundEnabled;     // 是否开放捐赠者退款
    }

    /// @notice 列表/详情视图用的轻量摘要（不含 donorList，避免 gas 爆炸）
    struct ProjectSummary {
        uint256 id;
        address creator;
        string  name;
        string  description;
        uint256 goal;
        uint256 deadline;
        uint256 raised;
        bool    finalized;
        bool    successful;
        bool    creatorWithdrawn;
        bool    refundEnabled;
        uint256 donorCount;
    }

    // ---------------------------------------------------------------------
    // 状态变量
    // ---------------------------------------------------------------------

    uint256 public projectCount;

    /// @dev id => Project
    mapping(uint256 => Project) private _projects;

    /// @dev id => donor => 累计捐款额（refund 后清零）
    mapping(uint256 => mapping(address => uint256)) public donations;

    /// @dev id => donor => 是否已加入 donorList，避免重复
    mapping(uint256 => mapping(address => bool)) public hasDonated;

    /// @dev id => donor 列表，前端枚举用
    mapping(uint256 => address[]) private _donorList;

    // ---------------------------------------------------------------------
    // 事件
    // ---------------------------------------------------------------------

    event ProjectCreated(
        uint256 indexed id,
        address indexed creator,
        string  name,
        uint256 goal,
        uint256 deadline
    );

    event Donated(
        uint256 indexed id,
        address indexed donor,
        uint256 amount,
        uint256 newRaised
    );

    event Finalized(
        uint256 indexed id,
        bool    successful,
        uint256 raised
    );

    event EarlyClosed(
        uint256 indexed id,
        address indexed creator,
        bool    successful,
        uint256 raised
    );

    event RefundEnabled(
        uint256 indexed id,
        address indexed creator
    );

    event Withdrawn(
        uint256 indexed id,
        address indexed creator,
        uint256 amount
    );

    event Refunded(
        uint256 indexed id,
        address indexed donor,
        uint256 amount
    );

    // ---------------------------------------------------------------------
    // 修饰符
    // ---------------------------------------------------------------------

    modifier projectExists(uint256 id) {
        require(id > 0 && id <= projectCount, "Crowdfunding: project not found");
        _;
    }

    // ---------------------------------------------------------------------
    // 写函数
    // ---------------------------------------------------------------------

    /// @notice 创建项目
    /// @param name            项目名称
    /// @param description     项目描述
    /// @param goal            目标金额（wei）
    /// @param durationSeconds 持续秒数（截止时间 = block.timestamp + durationSeconds）
    /// @return id             新项目 ID
    function createProject(
        string calldata name,
        string calldata description,
        uint256 goal,
        uint256 durationSeconds
    ) external returns (uint256 id) {
        require(bytes(name).length > 0, "Crowdfunding: name empty");
        require(goal > 0, "Crowdfunding: goal must be positive");
        require(durationSeconds > 0, "Crowdfunding: duration must be positive");

        unchecked {
            projectCount += 1;
        }
        id = projectCount;

        uint256 deadline = block.timestamp + durationSeconds;

        _projects[id] = Project({
            id: id,
            creator: payable(msg.sender),
            name: name,
            description: description,
            goal: goal,
            deadline: deadline,
            raised: 0,
            finalized: false,
            successful: false,
            creatorWithdrawn: false,
            refundEnabled: false
        });

        emit ProjectCreated(id, msg.sender, name, goal, deadline);
    }

    /// @notice 向项目捐款（项目必须仍在进行中）
    function donate(uint256 id)
        external
        payable
        projectExists(id)
    {
        require(msg.value > 0, "Crowdfunding: amount must be positive");
        Project storage p = _projects[id];
        require(!p.finalized, "Crowdfunding: project finalized");
        require(block.timestamp < p.deadline, "Crowdfunding: project ended");

        // Effects
        p.raised += msg.value;
        donations[id][msg.sender] += msg.value;
        if (!hasDonated[id][msg.sender]) {
            hasDonated[id][msg.sender] = true;
            _donorList[id].push(msg.sender);
        }

        emit Donated(id, msg.sender, msg.value, p.raised);
        // 无外部调用，无需 Interactions 阶段
    }

    /// @notice 截止后任何人可触发结算
    function finalize(uint256 id)
        external
        projectExists(id)
    {
        Project storage p = _projects[id];
        require(!p.finalized, "Crowdfunding: already finalized");
        require(block.timestamp >= p.deadline, "Crowdfunding: not yet ended");

        _finalize(p);
        emit Finalized(id, p.successful, p.raised);
    }

    /// @notice 项目发起人在截止前也可以提前结束众筹，结果仍由已筹金额自动判断
    function closeEarly(uint256 id)
        external
        projectExists(id)
    {
        Project storage p = _projects[id];
        require(!p.finalized, "Crowdfunding: already finalized");
        require(msg.sender == p.creator, "Crowdfunding: only creator");
        require(block.timestamp < p.deadline, "Crowdfunding: project already ended");

        _finalize(p);
        emit EarlyClosed(id, msg.sender, p.successful, p.raised);
    }

    /// @notice 达标成功后，发起人可放弃提款并开放捐赠者退款
    function enableRefunds(uint256 id)
        external
        projectExists(id)
    {
        Project storage p = _projects[id];
        require(p.finalized, "Crowdfunding: not finalized");
        require(p.successful, "Crowdfunding: project failed");
        require(msg.sender == p.creator, "Crowdfunding: only creator");
        require(!p.creatorWithdrawn, "Crowdfunding: already withdrawn");
        require(!p.refundEnabled, "Crowdfunding: refund already enabled");

        p.refundEnabled = true;
        emit RefundEnabled(id, msg.sender);
    }

    /// @notice 发起人在项目成功结算后提取全部资金
    function withdrawFunds(uint256 id)
        external
        projectExists(id)
        nonReentrant
    {
        Project storage p = _projects[id];
        require(p.finalized, "Crowdfunding: not finalized");
        require(p.successful, "Crowdfunding: project failed");
        require(!p.refundEnabled, "Crowdfunding: refund enabled");
        require(msg.sender == p.creator, "Crowdfunding: only creator");
        require(!p.creatorWithdrawn, "Crowdfunding: already withdrawn");

        uint256 amount = p.raised;
        require(amount > 0, "Crowdfunding: nothing to withdraw");

        // Effects
        p.creatorWithdrawn = true;

        // Interactions
        (bool ok, ) = p.creator.call{value: amount}("");
        require(ok, "Crowdfunding: withdraw transfer failed");

        emit Withdrawn(id, p.creator, amount);
    }

    /// @notice 捐赠者在项目失败结算后取回自己捐的资金
    function refund(uint256 id)
        external
        projectExists(id)
        nonReentrant
    {
        Project storage p = _projects[id];
        require(p.finalized, "Crowdfunding: not finalized");
        require(!p.successful || p.refundEnabled, "Crowdfunding: refund not enabled");

        uint256 amount = donations[id][msg.sender];
        require(amount > 0, "Crowdfunding: nothing to refund");

        // Effects（先清零防重入）
        donations[id][msg.sender] = 0;

        // Interactions
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "Crowdfunding: refund transfer failed");

        emit Refunded(id, msg.sender, amount);
    }

    function _finalize(Project storage p) internal {
        p.finalized = true;
        p.successful = (p.raised >= p.goal);
        if (!p.successful) {
            p.refundEnabled = true;
        }
    }

    // ---------------------------------------------------------------------
    // 读函数（view）
    // ---------------------------------------------------------------------

    /// @notice 返回单个项目的完整信息（含捐赠者数组）
    function getProject(uint256 id)
        external
        view
        projectExists(id)
        returns (
            ProjectSummary memory summary,
            address[] memory donors
        )
    {
        Project storage p = _projects[id];
        donors = _donorList[id];
        summary = ProjectSummary({
            id: p.id,
            creator: p.creator,
            name: p.name,
            description: p.description,
            goal: p.goal,
            deadline: p.deadline,
            raised: p.raised,
            finalized: p.finalized,
            successful: p.successful,
            creatorWithdrawn: p.creatorWithdrawn,
            refundEnabled: p.refundEnabled,
            donorCount: donors.length
        });
    }

    /// @notice 返回所有项目摘要数组（不含捐赠者列表，避免 gas 爆炸）
    function getAllProjects()
        external
        view
        returns (ProjectSummary[] memory list)
    {
        uint256 n = projectCount;
        list = new ProjectSummary[](n);
        for (uint256 i = 1; i <= n; i++) {
            Project storage p = _projects[i];
            list[i - 1] = ProjectSummary({
                id: p.id,
                creator: p.creator,
                name: p.name,
                description: p.description,
                goal: p.goal,
                deadline: p.deadline,
                raised: p.raised,
                finalized: p.finalized,
                successful: p.successful,
                creatorWithdrawn: p.creatorWithdrawn,
                refundEnabled: p.refundEnabled,
                donorCount: _donorList[i].length
            });
        }
    }

    /// @notice 查询某地址在某项目的捐款额（refund 后会清零）
    function getDonation(uint256 id, address donor)
        external
        view
        projectExists(id)
        returns (uint256)
    {
        return donations[id][donor];
    }

    /// @notice 返回某项目的全部捐赠者地址
    function getDonors(uint256 id)
        external
        view
        projectExists(id)
        returns (address[] memory)
    {
        return _donorList[id];
    }
}
