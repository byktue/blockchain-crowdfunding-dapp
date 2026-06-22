# 跨层自动化测试脚本 / End-to-End Tests

本目录存放**跨层端到端脚本**，与 `src/contracts/test/` 中的 Hardhat 单元测试分工：

| 目录 | 用途 | 运行方式 |
|---|---|---|
| `src/contracts/test/` | 合约级单元测试（细粒度断言） | `npx hardhat test`（在 `src/contracts/` 下） |
| `src/tests/`（本目录） | 多账户端到端流程脚本 | `npx hardhat run ../tests/<file>.js --network localhost`（在 `src/contracts/` 下） |

## 已实现脚本

- `e2e_full_lifecycle.js` —— 成功路径：部署 → 创建项目 → 多账户捐款 → 时间快进 → finalize → 发起人提款。
- `e2e_refund_path.js` —— 失败路径：部署 → 创建项目 → 捐款未达标 → 时间快进 → finalize → 捐赠者退款。

## 使用前提

1. 已激活 conda 环境：`conda activate blockchain-final`。
2. 已在单独终端中执行 `npx hardhat node` 启动本地链。

## 运行命令

```bash
cd src/contracts

# 成功路径
npx hardhat run ../tests/e2e_full_lifecycle.js --network localhost

# 失败路径
npx hardhat run ../tests/e2e_refund_path.js --network localhost
```

> 这两个脚本会各自部署一个新的 Crowdfunding 合约，因此不依赖 `scripts/deploy.js` 或前端地址文件。
