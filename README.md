# 区块链众筹系统 (Blockchain Crowdfunding)

> 区块链期末大作业 —— 基于 Hardhat + Vue 3 + ethers.js v6 的众筹 DApp。
>
> 本仓库根目录 README。详细设计见 [`docs/共识文档.md`](docs/共识文档.md)，演示流程见 [`docs/功能展示流程.md`](docs/功能展示流程.md)。

---

## 项目结构

```
final_lab/
├── docs/        答辩 PPT、共识文档、功能展示流程
├── src/
│   ├── contracts/   Hardhat 智能合约项目（Solidity 0.8.24 + ethers v6）
│   ├── frontend/    Vue 3 + Vite 前端
│   └── tests/       跨层端到端自动化脚本（与 contracts/test 单元测试互补）
└── README.md        本文件
```

---

## 环境准备

### 1. conda 环境

项目通过 conda 锁定独立的 Node.js 运行环境，避免与系统 Node 冲突。

```bash
# 一次性创建（已创建可跳过）
conda create -n blockchain-final nodejs=20 -c conda-forge -y

# 每次开发前激活
conda activate blockchain-final
```

预期版本：

- Node.js `v20.x`
- npm `v10.x`

### 2. 安装依赖

```bash
# 合约项目
cd src/contracts
npm install

# 前端项目
cd ../frontend
npm install
```

### 3. 浏览器钱包

安装 [MetaMask](https://metamask.io/)，并在演示时手动添加 Hardhat 本地网络：

| 字段 | 值 |
|---|---|
| Network Name | Hardhat Local |
| RPC URL | http://127.0.0.1:8545 |
| Chain ID | 31337 |
| Currency Symbol | ETH |

---

## 启动命令

> 以下命令默认 `conda activate blockchain-final` 已执行。

### Terminal 1：启动本地链

```bash
cd src/contracts
npx hardhat node
```

终端会列出 20 个测试账户与对应私钥；任选几个导入 MetaMask 即可演示多账户捐款。

### Terminal 2：部署合约并同步 ABI / 地址

```bash
cd src/contracts
npx hardhat run scripts/deploy.js --network localhost
```

部署成功后，`src/frontend/src/contracts/` 下会自动写入：

- `Crowdfunding.json`：合约 ABI
- `address.js`：部署地址与 chainId

### Terminal 3：启动前端

```bash
cd src/frontend
npm run dev
```

打开浏览器访问 Vite 输出的本地地址（默认 `http://localhost:5173`）。

---

## 功能说明

- 创建众筹项目：名称、描述、目标金额、持续天数。
- 项目列表：进行中 / 已结束 / 全部 Tab，展示进度条、剩余时间、状态。
- 项目详情：展示发起人、目标金额、已筹金额、捐赠者列表。
- 捐款：连接 MetaMask 后向进行中项目捐款。
- 截止后结算：任何人可点击「结算项目」。
- 达标提款：项目成功后，仅发起人可提取全部筹款。
- 未达标退款：项目失败后，捐赠者可各自取回自己的捐款。

---

## 演示流程

1. 启动 Hardhat node，并把测试账户导入 MetaMask。
2. 部署合约，确认前端 `address.js` 已更新。
3. 启动前端，连接 MetaMask 到 Hardhat Local。
4. 创建项目：目标金额可设为 `1` ETH，持续天数可设为较短值用于演示。
5. 切换账户（Account 2、Account 3），向项目捐款。
6. 等待截止或使用 e2e 脚本中的时间快进逻辑验证：
   - **达标**：任何人结算后，发起人点击「提取资金」。
   - **未达标**：任何人结算后，捐赠者点击「申请退款」。
7. 列表页和详情页会同步显示项目状态。

更详细的答辩脚本见 [`docs/demo.md`](docs/demo.md)。

---

## 测试

```bash
# 合约单元测试（17 个用例）
cd src/contracts
npx hardhat test

# 成功路径 e2e：部署→创建→捐款→结算→提款
# 需要另一个终端先运行 npx hardhat node
cd src/contracts
npx hardhat run ../tests/e2e_full_lifecycle.js --network localhost

# 失败路径 e2e：部署→创建→捐款不足→结算→退款
cd src/contracts
npx hardhat run ../tests/e2e_refund_path.js --network localhost

# 前端构建检查
cd src/frontend
npm run build
```

---

## 当前进度

- [x] **M1 脚手架**：conda 环境 + Hardhat + Vue 3 + 目录结构
- [x] **M2 合约骨架**：`Crowdfunding.sol` + `deploy.js` + ABI 同步
- [x] **M3 合约单元测试**：17/17 通过
- [x] **M4 前端 MVP**：列表 / 创建 / 详情 / 捐款
- [x] **M5 结束流程**：finalize / withdraw / refund + 2 个 e2e 脚本
- [x] **M6 打磨与文档**：审查修复、README、demo 文档、最终验证

---

## 参考

- 设计共识：[`docs/共识文档.md`](docs/共识文档.md)
- 题目原件：[`docs/区块链期末大作业.pptx`](docs/区块链期末大作业.pptx)
