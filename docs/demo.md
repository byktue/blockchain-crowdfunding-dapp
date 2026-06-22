# 区块链众筹系统演示说明

本文档用于答辩/验收演示，按顺序执行即可展示 PPT 要求的完整功能。

---

## 1. 准备环境

```bash
conda activate blockchain-final
```

如果环境不存在：

```bash
conda create -n blockchain-final nodejs=20 -c conda-forge -y
conda activate blockchain-final
```

---

## 2. 启动本地链

Terminal 1：

```bash
cd src/contracts
npx hardhat node
```

保留该终端运行。Hardhat 会输出 20 个测试账户与私钥。

MetaMask 中添加网络：

| 字段 | 值 |
|---|---|
| Network Name | Hardhat Local |
| RPC URL | http://127.0.0.1:8545 |
| Chain ID | 31337 |
| Currency Symbol | ETH |

导入至少 3 个 Hardhat 测试账户，用于演示：

- Account 1：项目发起人
- Account 2：捐赠者 A
- Account 3：捐赠者 B

---

## 3. 部署合约

Terminal 2：

```bash
cd src/contracts
npx hardhat run scripts/deploy.js --network localhost
```

期望输出：

```text
[deploy] network : localhost
[deploy] deployer: 0xf39F...
[deploy] Crowdfunding deployed to: 0x...
[deploy] ABI synced  -> ..\frontend\src\contracts\Crowdfunding.json
[deploy] addr synced -> ..\frontend\src\contracts\address.js
```

说明：部署脚本会自动把 ABI 与合约地址同步给前端，无需手动复制。

---

## 4. 启动前端

Terminal 3：

```bash
cd src/frontend
npm run dev
```

打开浏览器访问 Vite 输出的地址，通常是：

```text
http://localhost:5173/
```

页面标题应为「区块链众筹系统」。

---

## 5. 演示路径 A：达标后发起人提款

### 5.1 创建项目

1. MetaMask 切到 Account 1。
2. 点击右上角「连接钱包」。
3. 进入「创建项目」。
4. 填写：
   - 项目名称：`成功演示项目`
   - 项目描述：`用于展示达标后发起人提款`
   - 目标金额：`1`
   - 持续天数：`1`
5. 点击「创建项目」。

预期：返回项目列表，可以看到项目卡片，状态为「进行中」。

### 5.2 多账户捐款

1. 点击项目卡片进入详情页。
2. MetaMask 切到 Account 2，连接/刷新后输入 `0.6` ETH，点击「捐款」。
3. MetaMask 切到 Account 3，输入 `0.5` ETH，点击「捐款」。

预期：

- 已筹金额显示 `1.1 / 1 ETH`。
- 进度条达到 100%。
- 捐赠者列表出现两个地址。

### 5.3 结算和提款

前端手动演示时可以等待截止时间；更适合答辩的是使用自动脚本证明时间逻辑：

```bash
cd src/contracts
npx hardhat run ../tests/e2e_full_lifecycle.js --network localhost
```

该脚本会自动：

1. 部署合约。
2. 创建目标 1.5 ETH 的项目。
3. 3 个账户捐款共 1.6 ETH。
4. 快进时间越过 deadline。
5. 任意账户 finalize。
6. 发起人 withdraw。
7. 验证二次提款被阻断，成功项目退款被阻断。

期望结尾：

```text
✅ e2e_full_lifecycle: 全部断言通过
```

---

## 6. 演示路径 B：未达标后捐赠者退款

运行失败路径脚本：

```bash
cd src/contracts
npx hardhat run ../tests/e2e_refund_path.js --network localhost
```

该脚本会自动：

1. 部署合约。
2. 创建目标 5 ETH 的项目。
3. 两个账户共捐 1.5 ETH，故意不达标。
4. 快进时间越过 deadline。
5. 任意账户 finalize，项目失败。
6. 发起人提款被阻断。
7. 捐赠者分别退款。
8. 二次退款和非捐赠者退款被阻断。
9. 验证合约余额为 0。

期望结尾：

```text
✅ e2e_refund_path: 全部断言通过
```

---

## 7. 自动测试与构建验证

```bash
# 合约单元测试：17 个用例
cd src/contracts
npx hardhat test

# 前端构建
cd ../frontend
npm run build
```

期望：

- `17 passing`
- `vite build` 成功

---

## 8. 对照 PPT 要求

| PPT 要求 | 实现位置 | 状态 |
|---|---|---|
| 项目创建：名称、描述、目标金额、截止日期 | `Crowdfunding.createProject` + 前端创建页 | ✅ |
| 唯一项目 ID | `projectCount` 自增 | ✅ |
| 资金捐赠并记录捐赠者和金额 | `donate` / `donations` / `donorList` | ✅ |
| 展示进行中和已结束项目 | 项目列表 Tab + 状态徽章 | ✅ |
| 展示名称、描述、目标、已筹、剩余时间、捐赠者 | 项目卡片 + 详情页 + DonorList | ✅ |
| 截止后任何人可结束项目 | `finalize` + ActionPanel | ✅ |
| 达标后发起人提款 | `withdrawFunds` | ✅ |
| 未达标后捐赠者退款 | `refund` | ✅ |

---

## 9. 注意事项

1. 每次重启 `npx hardhat node` 后链状态都会重置，需要重新执行部署脚本。
2. 若 MetaMask 提示网络错误，确认 Chain ID 是 `31337`。
3. 若前端显示合约读取失败，优先重新运行部署脚本以刷新 `address.js`。
4. E2E 脚本会各自部署新合约，不依赖前端当前地址。
