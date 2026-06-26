# PPT 代码信息补充建议

> 对应 PPT：`docs/基于区块链的众筹系统.pptx`  
> 目的：答辩时不仅讲功能，还能指出代码放在哪里、每页适合展示哪些关键代码。  
> 建议：PPT 不要塞大段源码，每页只放 1～2 个核心代码片段或文件路径，详细代码放在答辩讲稿/报告中说明。

---

## 一、按 PPT 页面加入代码信息的建议

### 第 1 页：标题页

当前内容是项目标题和汇报人信息。

**建议：不加代码。**

这一页保持简洁即可，不需要展示源码。

---

### 第 2 页：目录

当前目录包括：

1. 项目功能概览；
2. 系统架构与技术栈；
3. 智能合约与业务逻辑；
4. 前端页面与功能演示。

**建议：不加具体代码。**

如果想增强技术感，可以在目录下方加一句：

```text
核心代码：Solidity 智能合约 + Vue 前端 + ethers.js 链交互封装
```

---

### 第 4 页：项目介绍

这一页讲项目创建、资金捐赠、截止后结算、提款/退款。

**建议加入：核心功能与合约函数对应表。**

可以加一个小表格：

| 功能 | 对应合约函数 | 所在文件 |
|---|---|---|
| 项目创建 | `createProject` | `Crowdfunding.sol` |
| 资金捐赠 | `donate` | `Crowdfunding.sol` |
| 到期结算 | `finalize` | `Crowdfunding.sol` |
| 成功提款 | `withdrawFunds` | `Crowdfunding.sol` |
| 失败退款 | `refund` | `Crowdfunding.sol` |

**适合展示的代码片段：**

```solidity
function createProject(...) external returns (uint256 id)
function donate(uint256 id) external payable
function finalize(uint256 id) external
function withdrawFunds(uint256 id) external nonReentrant
function refund(uint256 id) external nonReentrant
```

**讲的时候可以说：**

> PPT 上的五个核心功能，在合约中分别对应五个主要函数，前端按钮本质上就是通过 ethers.js 调用这些合约函数。

---

### 第 5 页：功能实现概览

这一页列出了项目创建、捐赠、列表、详情、捐赠者列表、结算、提款、退款等功能。

**建议加入：功能实现位置。**

可以在原表格后面增加一列“主要代码位置”：

| 功能 | 实现情况 | 主要代码位置 |
|---|---|---|
| 项目创建 | 已实现 | `CreateProjectView.vue` + `createProjectTx` + `createProject` |
| 资金捐赠 | 已实现 | `DonateForm.vue` + `donateTx` + `donate` |
| 项目列表 | 已实现 | `ProjectListView.vue` + `getAllProjects` |
| 项目详情 | 已实现 | `ProjectDetailView.vue` + `getProject` |
| 捐赠者列表 | 已实现 | `DonorList.vue` + `getDonation` |
| 截止后结算 | 已实现 | `ActionPanel.vue` + `finalizeTx` + `finalize` |
| 发起人提款 | 已实现 | `ActionPanel.vue` + `withdrawTx` + `withdrawFunds` |
| 捐赠者退款 | 已实现 | `ActionPanel.vue` + `refundTx` + `refund` |

---

### 第 8 页：系统整体架构

这一页是用户、MetaMask、Vue、ethers.js、Hardhat、本地链和智能合约。

**强烈建议加入：代码文件流向图。**

可以在架构图旁边加一小块：

```text
前端页面
views/*.vue / components/*.vue
        ↓
链交互封装
utils/web3.js
        ↓
合约 ABI + 地址
contracts/Crowdfunding.json + address.js
        ↓
智能合约
Crowdfunding.sol
```

**对应代码文件：**

| 架构层 | 代码位置 |
|---|---|
| Vue 前端 | `src/frontend/src/views/`、`src/frontend/src/components/` |
| ethers.js 封装 | `src/frontend/src/utils/web3.js` |
| 合约地址 | `src/frontend/src/contracts/address.js` |
| 合约 ABI | `src/frontend/src/contracts/Crowdfunding.json` |
| Solidity 合约 | `src/contracts/contracts/Crowdfunding.sol` |
| 部署同步 | `src/contracts/scripts/deploy.js` |

**适合展示的代码片段：**

来自 `web3.js`：

```js
_contractRW = new Contract(CONTRACT_ADDRESS, ABI, signer)
```

说明前端通过“合约地址 + ABI + signer”创建可写合约对象。

---

### 第 9 页：技术栈选择

这一页介绍 Solidity、Hardhat、Vue、ethers.js、MetaMask、conda + Node.js。

**建议加入：每个技术栈对应的配置/代码文件。**

| 技术 | 对应文件 |
|---|---|
| Solidity | `src/contracts/contracts/Crowdfunding.sol` |
| Hardhat | `src/contracts/hardhat.config.js`、`src/contracts/scripts/deploy.js` |
| Vue 3 + Vite | `src/frontend/src/App.vue`、`src/frontend/vite.config.js` |
| ethers.js v6 | `src/frontend/src/utils/web3.js` |
| MetaMask | `WalletButton.vue`、`web3.js` |
| 测试 | `src/contracts/test/Crowdfunding.test.js` |

**讲的时候可以说：**

> Solidity 负责链上业务规则，Hardhat 负责编译部署和测试，Vue 负责页面展示，ethers.js 是连接前端和合约的桥梁，MetaMask 负责账户授权和交易签名。

---

### 第 11 页：项目数据结构设计

这一页已经列出了 `Project` 字段。

**强烈建议加入：`Project` 结构体代码。**

这是最适合放 Solidity 代码的位置。

```solidity
struct Project {
    uint256 id;
    address payable creator;
    string name;
    string description;
    uint256 goal;
    uint256 deadline;
    uint256 raised;
    bool finalized;
    bool successful;
    bool creatorWithdrawn;
    bool refundEnabled;
}
```

**代码位置：**

```text
src/contracts/contracts/Crowdfunding.sol
```

**讲的时候可以说：**

> 每个项目都用一个 Project 结构体保存，金额在合约中统一使用 wei，前端显示时再转换成 ETH。状态字段用于控制结算、提款和退款流程。

---

### 第 12 页：捐赠记录与核心函数

这一页包含 `donations[projectId][donor]`、`donorList[projectId]` 和核心函数。

**强烈建议加入：mapping 代码和 donate 核心代码。**

可以放：

```solidity
mapping(uint256 => mapping(address => uint256)) public donations;
mapping(uint256 => mapping(address => bool)) public hasDonated;
mapping(uint256 => address[]) private _donorList;
```

再放一个捐款核心逻辑：

```solidity
p.raised += msg.value;
donations[id][msg.sender] += msg.value;
if (!hasDonated[id][msg.sender]) {
    hasDonated[id][msg.sender] = true;
    _donorList[id].push(msg.sender);
}
```

**讲的时候可以说：**

> 双层 mapping 用来精确记录每个项目中每个地址的累计捐款金额。由于 mapping 不能遍历，所以额外维护 donorList，方便前端展示捐赠者列表。

---

### 第 13 页：项目结算与资金流向

这一页讲 `raised >= goal`，成功提款、失败退款。

**强烈建议加入：`_finalize` 核心代码。**

```solidity
function _finalize(Project storage p) internal {
    p.finalized = true;
    p.successful = (p.raised >= p.goal);
    if (!p.successful) {
        p.refundEnabled = true;
    }
}
```

还可以加入提款和退款的函数名：

```text
成功：withdrawFunds(id)
失败：refund(id)
```

**讲的时候可以说：**

> 结算函数本身不转账，只写入项目状态。合约根据 raised 是否大于等于 goal 自动判断成功或失败。成功后由发起人主动提款，失败后由捐赠者主动退款，这是 Pull Payment 模式。

---

### 第 14 页：权限控制与资金安全

这一页讲权限、重复提款、重复退款、防重入。

**强烈建议加入：提款/退款安全代码。**

提款核心：

```solidity
require(msg.sender == p.creator, "only creator");
require(!p.creatorWithdrawn, "already withdrawn");
p.creatorWithdrawn = true;
(bool ok, ) = p.creator.call{value: amount}("");
```

退款核心：

```solidity
uint256 amount = donations[id][msg.sender];
require(amount > 0, "nothing to refund");
donations[id][msg.sender] = 0;
(bool ok, ) = payable(msg.sender).call{value: amount}("");
```

防重入：

```solidity
contract Crowdfunding is ReentrancyGuard
function withdrawFunds(...) external nonReentrant
function refund(...) external nonReentrant
```

**讲的时候可以说：**

> 这里体现了智能合约中非常重要的 Checks-Effects-Interactions 模式：先检查权限和状态，再修改内部状态，最后才进行外部转账。同时提款和退款函数都加了 nonReentrant，进一步防止重入攻击。

---

### 第 17 页：前端页面与账户分工

这一页讲列表页、创建页、详情页，以及 Account 1/2/3 的角色。

**建议加入：页面文件对应关系。**

| 页面 | 前端文件 | 关键调用 |
|---|---|---|
| 项目列表页 | `ProjectListView.vue` | `fetchAllProjects()` |
| 创建项目页 | `CreateProjectView.vue` | `createProjectTx()` |
| 项目详情页 | `ProjectDetailView.vue` | `fetchProjectDetail()` |
| 钱包连接 | `WalletButton.vue` | `connectWallet()` |
| 操作按钮 | `ActionPanel.vue` | `finalizeTx()` / `withdrawTx()` / `refundTx()` |

**适合展示的代码片段：**

```js
await createProjectTx(name, description, goal, seconds)
await donateTx(projectId, amount)
await withdrawTx(project.id)
await refundTx(project.id)
```

**讲的时候可以说：**

> 页面组件不直接操作区块链，而是统一调用 `utils/web3.js` 中封装好的交易函数，这样代码结构更清晰。

---

### 第 18 页：演示路径

这一页有达标提款路径和未达标退款路径。

**建议加入：演示路径对应代码调用链。**

#### 达标提款路径

```text
CreateProjectView.vue
  → createProjectTx()
  → Crowdfunding.createProject()

DonateForm.vue
  → donateTx()
  → Crowdfunding.donate()

ActionPanel.vue
  → finalizeTx()
  → Crowdfunding.finalize()

ActionPanel.vue
  → withdrawTx()
  → Crowdfunding.withdrawFunds()
```

#### 未达标退款路径

```text
CreateProjectView.vue
  → createProjectTx()
  → Crowdfunding.createProject()

DonateForm.vue
  → donateTx()
  → Crowdfunding.donate()

ActionPanel.vue
  → finalizeTx()
  → Crowdfunding.finalize()

ActionPanel.vue
  → refundTx()
  → Crowdfunding.refund()
```

**讲的时候可以说：**

> 演示时看到的是前端按钮，但背后每一步都会通过 ethers.js 发起链上交易，并最终调用 Solidity 合约函数。

---

### 第 19 页：可演示功能清单

这一页只列功能。

**建议加入：功能、前端按钮、合约函数三列对应。**

| 演示功能 | 前端入口 | 合约函数 |
|---|---|---|
| 创建项目 | 创建项目页按钮 | `createProject` |
| 资金捐赠 | 详情页捐款表单 | `donate` |
| 查看项目详情 | 项目卡片点击进入 | `getProject` |
| 查看捐赠者列表 | 详情页捐赠者列表 | `getDonation` / `getDonors` |
| 结算项目 | 操作面板按钮 | `finalize` |
| 提前结束众筹 | 操作面板按钮 | `closeEarly` |
| 成功后提款 | 操作面板按钮 | `withdrawFunds` |
| 失败后退款 | 操作面板按钮 | `refund` |
| 成功后开放退款 | 操作面板按钮 | `enableRefunds` |

---

### 第 21～26 页：功能截图页

这些页看起来是具体功能截图：创建项目、项目列表、捐款、提前结束、申请退款、提取筹款。

建议在每页右下角或备注区加入“小代码标签”，不要加大段源码。

#### 第 21 页：创建项目

加入：

```text
前端：CreateProjectView.vue → createProjectTx()
合约：Crowdfunding.createProject()
```

可选代码：

```js
await createProjectTx(name, description, goal, seconds)
```

---

#### 第 22 页：项目列表

加入：

```text
前端：ProjectListView.vue → fetchAllProjects()
合约：Crowdfunding.getAllProjects()
```

可选代码：

```js
projects.value = await fetchAllProjects()
```

---

#### 第 23 页：捐款

加入：

```text
前端：DonateForm.vue → donateTx()
合约：Crowdfunding.donate() payable
```

可选代码：

```js
await donateTx(projectId, amount)
```

或：

```solidity
function donate(uint256 id) external payable
```

---

#### 第 24 页：提前结束

加入：

```text
前端：ActionPanel.vue → closeEarlyTx()
合约：Crowdfunding.closeEarly()
```

可选代码：

```solidity
require(msg.sender == p.creator, "Crowdfunding: only creator");
_finalize(p);
```

---

#### 第 25 页：申请退款

加入：

```text
前端：ActionPanel.vue → refundTx()
合约：Crowdfunding.refund()
```

可选代码：

```solidity
donations[id][msg.sender] = 0;
(bool ok, ) = payable(msg.sender).call{value: amount}("");
```

---

#### 第 26 页：提取筹款

加入：

```text
前端：ActionPanel.vue → withdrawTx()
合约：Crowdfunding.withdrawFunds()
```

可选代码：

```solidity
require(msg.sender == p.creator, "Crowdfunding: only creator");
p.creatorWithdrawn = true;
```

---

### 第 27 页：THE END

**建议：不加代码。**

可以在结束前总结一句：

```text
核心代码：Crowdfunding.sol 控制链上规则，web3.js 负责前端链交互。
```

---

## 二、最推荐加入 PPT 的 5 个代码片段

如果 PPT 空间有限，优先加入下面 5 个代码片段。

### 代码片段 1：项目结构体

适合放在第 11 页。

```solidity
struct Project {
    uint256 id;
    address payable creator;
    string name;
    string description;
    uint256 goal;
    uint256 deadline;
    uint256 raised;
    bool finalized;
    bool successful;
    bool creatorWithdrawn;
    bool refundEnabled;
}
```

---

### 代码片段 2：捐赠记录 mapping

适合放在第 12 页。

```solidity
mapping(uint256 => mapping(address => uint256)) public donations;
mapping(uint256 => mapping(address => bool)) public hasDonated;
mapping(uint256 => address[]) private _donorList;
```

---

### 代码片段 3：捐款核心逻辑

适合放在第 12 页或第 23 页。

```solidity
p.raised += msg.value;
donations[id][msg.sender] += msg.value;
if (!hasDonated[id][msg.sender]) {
    hasDonated[id][msg.sender] = true;
    _donorList[id].push(msg.sender);
}
```

---

### 代码片段 4：结算逻辑

适合放在第 13 页。

```solidity
p.finalized = true;
p.successful = (p.raised >= p.goal);
if (!p.successful) {
    p.refundEnabled = true;
}
```

---

### 代码片段 5：前端调用合约

适合放在第 8 页或第 17 页。

```js
const tx = await cf.donate(BigInt(id), {
  value: parseEther(String(amountEth))
})
return tx.wait()
```

说明前端通过 ethers.js 发起交易，MetaMask 会弹窗确认。

---

## 三、PPT 代码信息加入顺序建议

如果你只想改少量页面，建议按优先级这样改：

1. **第 11 页加入 `Project` 结构体代码**  
   用来说明链上数据怎么存。

2. **第 12 页加入 mapping 和 donate 核心逻辑**  
   用来说明捐赠记录和捐赠者列表怎么实现。

3. **第 13 页加入 `_finalize` 结算逻辑**  
   用来说明成功/失败由合约自动判断。

4. **第 14 页加入提款/退款安全代码**  
   用来说明权限控制、防重复、防重入。

5. **第 17 或第 18 页加入前端到合约的调用链**  
   用来说明点击按钮后如何真正调用智能合约。

---

## 四、答辩时可以这样串起来讲

> 我的项目代码分为三层：第一层是 Solidity 合约，核心文件是 `Crowdfunding.sol`，负责保存项目数据、捐赠记录和资金流转规则；第二层是前端链交互封装，核心文件是 `web3.js`，它通过 ethers.js 创建合约对象，并封装创建项目、捐款、结算、提款、退款这些交易函数；第三层是 Vue 页面和组件，例如创建页、列表页、详情页、捐款表单和操作面板。用户在页面上点击按钮后，前端会调用 `web3.js`，再通过 MetaMask 签名交易，最后执行 Solidity 合约中的对应函数。

---

## 五、建议不要放进 PPT 的内容

以下内容不建议直接放入 PPT，避免页面过满：

- 完整的 `Crowdfunding.sol` 源码；
- 完整的 `web3.js` 源码；
- `package-lock.json`；
- `node_modules/`；
- 大段测试用例；
- 自动生成的完整 ABI JSON。

如果老师追问，可以打开源码文件展示对应位置即可。
