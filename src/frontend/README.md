# 区块链众筹系统前端

Vue 3 + Vite 前端项目，负责连接 MetaMask、读取 Crowdfunding 合约数据并发起交易。

## 开发命令

```bash
conda activate blockchain-final
cd src/frontend
npm install
npm run dev
```

默认访问地址：`http://localhost:5173/`。

## 依赖前提

1. `src/contracts` 中 Hardhat 本地链已启动：
   ```bash
   cd src/contracts
   npx hardhat node
   ```
2. 合约已部署且 ABI / 地址已同步：
   ```bash
   cd src/contracts
   npx hardhat run scripts/deploy.js --network localhost
   ```
3. MetaMask 已切换到 Hardhat Local：
   - RPC: `http://127.0.0.1:8545`
   - Chain ID: `31337`

## 关键文件

- `src/utils/web3.js`：ethers v6 交互封装。
- `src/contracts/Crowdfunding.json`：部署脚本同步的 ABI。
- `src/contracts/address.js`：部署脚本同步的合约地址与 chainId。
- `src/views/`：项目列表、创建页、详情页。
- `src/components/ActionPanel.vue`：结算 / 提款 / 退款操作面板。
