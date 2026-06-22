// 端到端：失败路径
// 部署 → 创建项目 → 多账户捐款（合计 < 目标）→ 发起人提前结束 → 各捐赠者退款
//
// 运行：在已启动 `npx hardhat node` 的前提下
//   cd src/contracts
//   npx hardhat run ../tests/e2e_refund_path.js --network localhost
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
  console.log("  address:", await cf.getAddress());

  logStep("创建项目（目标 300 ETH，1 小时）—— 故意筹不到");
  const goal = ethers.parseEther("300");
  const duration = 3600;
  const tx = await cf
    .connect(creator)
    .createProject("E2E Refund", "End-to-end refund path", goal, duration);
  const receipt = await tx.wait();
  const ev = parseEvent(cf, receipt, "ProjectCreated");
  const id = Number(ev.args.id);
  console.log("  projectId:", id);

  logStep("多账户捐款（alice 100 / bob 100 → 共 200 ETH，低于目标）");
  await (await cf.connect(alice).donate(id, { value: ethers.parseEther("100") })).wait();
  await (await cf.connect(bob  ).donate(id, { value: ethers.parseEther("100") })).wait();
  let [summary] = await cf.getProject(id);
  console.log("  raised:", ethers.formatEther(summary.raised), "ETH");

  logStep("发起人提前结束众筹");
  await (await cf.connect(creator).closeEarly(id)).wait();
  [summary] = await cf.getProject(id);
  assert(summary.finalized, "finalized 应为 true");
  assert(!summary.successful, "successful 应为 false（未达标）");
  assert(summary.refundEnabled, "refundEnabled 应为 true");
  console.log("  finalized + failed + refund enabled ✓");

  logStep("发起人提款应被阻断");
  let creatorRev = false;
  try { await cf.connect(creator).withdrawFunds(id); } catch (e) {
    creatorRev = true;
    console.log("  blocked:", errorMessage(e));
  }
  assert(creatorRev, "失败项目下 withdrawFunds 必须 revert");

  logStep("alice 申请退款");
  const balAliceBefore = await ethers.provider.getBalance(alice.address);
  const aRcpt = await (await cf.connect(alice).refund(id)).wait();
  const aGas = aRcpt.gasUsed * aRcpt.gasPrice;
  const balAliceAfter = await ethers.provider.getBalance(alice.address);
  const aliceDelta = balAliceAfter - balAliceBefore + aGas;
  assert(aliceDelta === ethers.parseEther("100"), "alice 应净收 100 ETH");
  console.log("  alice +100 ETH ✓");

  logStep("alice 二次退款应被阻断");
  let twiceRev = false;
  try { await cf.connect(alice).refund(id); } catch (e) {
    twiceRev = true;
    console.log("  blocked:", errorMessage(e));
  }
  assert(twiceRev, "二次退款必须 revert");

  logStep("bob 申请退款");
  const balBobBefore = await ethers.provider.getBalance(bob.address);
  const bRcpt = await (await cf.connect(bob).refund(id)).wait();
  const bGas = bRcpt.gasUsed * bRcpt.gasPrice;
  const balBobAfter = await ethers.provider.getBalance(bob.address);
  const bobDelta = balBobAfter - balBobBefore + bGas;
  assert(bobDelta === ethers.parseEther("100"), "bob 应净收 100 ETH");
  console.log("  bob +100 ETH ✓");

  logStep("非捐赠者 creator 申请退款应被阻断");
  let creatorRefundRev = false;
  try { await cf.connect(creator).refund(id); } catch (e) {
    creatorRefundRev = true;
    console.log("  blocked:", errorMessage(e));
  }
  assert(creatorRefundRev, "非捐赠者 refund 必须 revert");

  // 合约余额清零
  const cfBal = await ethers.provider.getBalance(await cf.getAddress());
  assert(cfBal === 0n, "退款后合约余额应为 0");
  console.log("\n  contract balance after refunds:", ethers.formatEther(cfBal), "ETH");

  console.log("\n✅ e2e_refund_path: 全部断言通过\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
