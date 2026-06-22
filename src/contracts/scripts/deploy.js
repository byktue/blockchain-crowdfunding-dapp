// 部署 Crowdfunding 合约，并将 ABI 与地址同步写入前端 src/frontend/src/contracts/
const fs = require("fs");
const path = require("path");
const { ethers, artifacts, network } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`\n[deploy] network : ${network.name}`);
  console.log(`[deploy] deployer: ${deployer.address}`);
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`[deploy] balance : ${ethers.formatEther(balance)} ETH`);

  const Crowdfunding = await ethers.getContractFactory("Crowdfunding");
  const crowdfunding = await Crowdfunding.deploy();
  await crowdfunding.waitForDeployment();
  const address = await crowdfunding.getAddress();

  console.log(`[deploy] Crowdfunding deployed to: ${address}`);

  // 把 ABI / 地址 / chainId 写入前端
  syncToFrontend(address, network.config.chainId ?? 31337);
}

function syncToFrontend(contractAddress, chainId) {
  const frontendDir = path.resolve(
    __dirname,
    "..",
    "..",
    "frontend",
    "src",
    "contracts"
  );
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }

  // 1) ABI（从 artifacts 中拿，去掉 bytecode 等冗余）
  const artifact = artifacts.readArtifactSync("Crowdfunding");
  const abiPath = path.join(frontendDir, "Crowdfunding.json");
  fs.writeFileSync(
    abiPath,
    JSON.stringify(
      {
        contractName: artifact.contractName,
        abi: artifact.abi,
      },
      null,
      2
    )
  );

  // 2) 地址 + chainId（ES module 形式，前端直接 import）
  const addressPath = path.join(frontendDir, "address.js");
  const content =
    `// 由 src/contracts/scripts/deploy.js 自动生成，请勿手动修改\n` +
    `export const CONTRACT_ADDRESS = "${contractAddress}";\n` +
    `export const CHAIN_ID = ${chainId};\n`;
  fs.writeFileSync(addressPath, content);

  console.log(`[deploy] ABI synced  -> ${path.relative(process.cwd(), abiPath)}`);
  console.log(`[deploy] addr synced -> ${path.relative(process.cwd(), addressPath)}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
