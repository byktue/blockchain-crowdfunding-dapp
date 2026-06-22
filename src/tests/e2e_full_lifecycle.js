// 端到端：成功路径
// 部署 → 创建项目 → 多账户捐款 → 发起人提前结束 → 发起人提款
//
// 运行：在已启动 `npx hardhat node` 的前提下
//   cd src/contracts
//   npx hardhat run ../tests/e2e_full_lifecycle.js --network localhost
//
// 该脚本不依赖前端 dev server；仅校验链上完整生命周期。
const {
  assert,
  errorMessage,
  ethers,
  logStep,
  parseEvent,
} = require("./helpers");

async function main() {
  const [creator, alice, bob] = await ethers.getSigners();

  logStep("部署 Crowdfunding");
  const Crowdfunding = await ethers.getContractFactory("Crowdfunding");
  const cf = await Crowdfunding.deploy();
  await cf.waitForDeployment();
  console.log("  address      :", await cf.getAddress());
  console.log("  creator      :", creator.address);

  logStep("创建项目（目标 150 ETH，1 小时）");
  const goal = ethers.parseEther("150");
  const duration = 3600;
  const tx = await cf
    .connect(creator)
    .createProject("E2E Demo", "End-to-end success path", goal, duration);
  const receipt = await tx.wait();
  const ev = parseEvent(cf, receipt, "ProjectCreated");
  const id = Number(ev.args.id);
  console.log("  projectId    :", id);

  logStep("多账户捐款（alice 100 / bob 100 → 共 200 ETH）");
  await (await cf.connect(alice).donate(id, { value: ethers.parseEther("100") })).wait();
  await (await cf.connect(bob  ).donate(id, { value: ethers.parseEther("100") })).wait();

  let [summary] = await cf.getProject(id);
  assert(summary.raised === ethers.parseEther("200"), "raised 应为 200 ETH");
  assert(summary.donorCount === 2n, "donorCount 应为 2");
  console.log("  raised       :", ethers.formatEther(summary.raised), "ETH");
  console.log("  donorCount   :", summary.donorCount.toString());

  logStep("发起人提前结束众筹");
  await (await cf.connect(creator).closeEarly(id)).wait();
  [summary] = await cf.getProject(id);
  assert(summary.finalized, "finalized 应为 true");
  assert(summary.successful, "successful 应为 true（达标）");
  console.log("  successful   :", summary.successful);

  logStep("发起人提取全部资金");
  const cfAddr = await cf.getAddress();
  const balCfBefore = await ethers.provider.getBalance(cfAddr);
  const balCreatorBefore = await ethers.provider.getBalance(creator.address);
  const wTx = await cf.connect(creator).withdrawFunds(id);
  const wRcpt = await wTx.wait();
  const gasUsed = wRcpt.gasUsed * wRcpt.gasPrice;
  const balCfAfter = await ethers.provider.getBalance(cfAddr);
  const balCreatorAfter = await ethers.provider.getBalance(creator.address);

  const cfDelta = balCfBefore - balCfAfter;
  const creatorDelta = balCreatorAfter - balCreatorBefore + gasUsed; // 加回 gas
  assert(cfDelta === ethers.parseEther("200"), "合约应支出 200 ETH");
  assert(creatorDelta === ethers.parseEther("200"), "发起人应净收 200 ETH（含 gas 还原）");
  console.log("  contract -200 / creator +200 ETH ✓");

  logStep("第二次提款应被阻断（已提款）");
  let reverted = false;
  try {
    await cf.connect(creator).withdrawFunds(id);
  } catch (err) {
    reverted = true;
    console.log("  blocked with:", errorMessage(err));
  }
  assert(reverted, "二次提款必须 revert");

  logStep("确认成功项目下的捐赠者无法 refund");
  let refundReverted = false;
  try {
    await cf.connect(alice).refund(id);
  } catch (err) {
    refundReverted = true;
    console.log("  blocked with:", errorMessage(err));
  }
  assert(refundReverted, "refund 必须 revert（项目成功）");

  console.log("\n✅ e2e_full_lifecycle: 全部断言通过\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
