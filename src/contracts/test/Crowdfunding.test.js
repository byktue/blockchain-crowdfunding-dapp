const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("Crowdfunding", function () {
  // 通用部署 fixture
  async function deployFixture() {
    const [alice, bob, carol] = await ethers.getSigners();
    const Crowdfunding = await ethers.getContractFactory("Crowdfunding");
    const cf = await Crowdfunding.deploy();
    await cf.waitForDeployment();
    return { cf, alice, bob, carol };
  }

  const ONE_ETH = ethers.parseEther("1");
  const TWO_ETH = ethers.parseEther("2");
  const HALF_ETH = ethers.parseEther("0.5");

  // 默认创建一个 1 ETH 目标、1 小时持续期的项目；返回项目 id 与 deadline
  async function createSampleProject(cf, creator, goal = ONE_ETH, duration = 3600) {
    const tx = await cf
      .connect(creator)
      .createProject("Demo", "Demo description", goal, duration);
    const receipt = await tx.wait();
    // 从事件中拿 id（更稳）
    const log = receipt.logs.find((l) => {
      try {
        return cf.interface.parseLog(l)?.name === "ProjectCreated";
      } catch { return false; }
    });
    const parsed = cf.interface.parseLog(log);
    return Number(parsed.args.id);
  }

  // -------------------------------------------------------------------------
  // 1) 创建项目
  // -------------------------------------------------------------------------
  describe("createProject", function () {
    it("成功创建：projectCount 自增、字段正确、事件 ProjectCreated 触发", async function () {
      const { cf, alice } = await deployFixture();

      const before = await cf.projectCount();
      expect(before).to.equal(0);

      await expect(
        cf.connect(alice).createProject("PA", "desc", ONE_ETH, 3600)
      )
        .to.emit(cf, "ProjectCreated")
        .withArgs(1, alice.address, "PA", ONE_ETH, anyDeadline());

      expect(await cf.projectCount()).to.equal(1);

      const [summary] = await cf.getProject(1);
      expect(summary.id).to.equal(1);
      expect(summary.creator).to.equal(alice.address);
      expect(summary.name).to.equal("PA");
      expect(summary.description).to.equal("desc");
      expect(summary.goal).to.equal(ONE_ETH);
      expect(summary.raised).to.equal(0n);
      expect(summary.finalized).to.equal(false);
      expect(summary.successful).to.equal(false);
      expect(summary.creatorWithdrawn).to.equal(false);
    });

    it("非法入参回滚：name 空 / goal=0 / duration=0", async function () {
      const { cf, alice } = await deployFixture();

      await expect(
        cf.connect(alice).createProject("", "d", ONE_ETH, 3600)
      ).to.be.revertedWith("Crowdfunding: name empty");

      await expect(
        cf.connect(alice).createProject("n", "d", 0n, 3600)
      ).to.be.revertedWith("Crowdfunding: goal must be positive");

      await expect(
        cf.connect(alice).createProject("n", "d", ONE_ETH, 0)
      ).to.be.revertedWith("Crowdfunding: duration must be positive");
    });
  });

  // -------------------------------------------------------------------------
  // 2) 捐款
  // -------------------------------------------------------------------------
  describe("donate", function () {
    it("成功捐款：raised 累加、donations 记录、首次入 donorList、事件触发", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice);

      await expect(cf.connect(bob).donate(id, { value: HALF_ETH }))
        .to.emit(cf, "Donated")
        .withArgs(id, bob.address, HALF_ETH, HALF_ETH);

      const [summary, donors] = await cf.getProject(id);
      expect(summary.raised).to.equal(HALF_ETH);
      expect(summary.donorCount).to.equal(1);
      expect(donors).to.deep.equal([bob.address]);
      expect(await cf.donations(id, bob.address)).to.equal(HALF_ETH);
    });

    it("同一地址多次捐款只入列一次，金额累加", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice);

      await cf.connect(bob).donate(id, { value: HALF_ETH });
      await cf.connect(bob).donate(id, { value: HALF_ETH });

      const [summary, donors] = await cf.getProject(id);
      expect(summary.raised).to.equal(ONE_ETH);
      expect(summary.donorCount).to.equal(1);
      expect(donors.length).to.equal(1);
      expect(await cf.donations(id, bob.address)).to.equal(ONE_ETH);
    });

    it("捐款金额必须 > 0", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice);
      await expect(
        cf.connect(bob).donate(id, { value: 0n })
      ).to.be.revertedWith("Crowdfunding: amount must be positive");
    });

    it("项目不存在 / 截止后 / 已 finalize 的项目不可捐款", async function () {
      const { cf, alice, bob } = await deployFixture();
      // 不存在
      await expect(
        cf.connect(bob).donate(999, { value: HALF_ETH })
      ).to.be.revertedWith("Crowdfunding: project not found");

      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      // 时间快进越过 deadline
      await time.increase(3601);
      await expect(
        cf.connect(bob).donate(id, { value: HALF_ETH })
      ).to.be.revertedWith("Crowdfunding: project ended");

      // finalize 之后（先撞 finalized 检查）
      await cf.connect(bob).finalize(id);
      await expect(
        cf.connect(bob).donate(id, { value: HALF_ETH })
      ).to.be.revertedWith("Crowdfunding: project finalized");
    });
  });

  // -------------------------------------------------------------------------
  // 3) finalize
  // -------------------------------------------------------------------------
  describe("finalize", function () {
    it("达标 → successful = true", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await time.increase(3601);

      await expect(cf.connect(bob).finalize(id))
        .to.emit(cf, "Finalized")
        .withArgs(id, true, ONE_ETH);

      const [summary] = await cf.getProject(id);
      expect(summary.finalized).to.equal(true);
      expect(summary.successful).to.equal(true);
    });

    it("未达标 → successful = false", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, TWO_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await time.increase(3601);

      await expect(cf.connect(bob).finalize(id))
        .to.emit(cf, "Finalized")
        .withArgs(id, false, ONE_ETH);

      const [summary] = await cf.getProject(id);
      expect(summary.finalized).to.equal(true);
      expect(summary.successful).to.equal(false);
    });

    it("截止前不可 finalize；不能重复 finalize", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);

      await expect(cf.connect(bob).finalize(id)).to.be.revertedWith(
        "Crowdfunding: not yet ended"
      );

      await time.increase(3601);
      await cf.connect(bob).finalize(id);

      await expect(cf.connect(bob).finalize(id)).to.be.revertedWith(
        "Crowdfunding: already finalized"
      );
    });
  });

  // -------------------------------------------------------------------------
  // 4) closeEarly
  // -------------------------------------------------------------------------
  describe("closeEarly", function () {
    it("发起人可提前结束，达标则成功", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });

      await expect(cf.connect(alice).closeEarly(id))
        .to.emit(cf, "EarlyClosed")
        .withArgs(id, alice.address, true, ONE_ETH);

      const [summary] = await cf.getProject(id);
      expect(summary.finalized).to.equal(true);
      expect(summary.successful).to.equal(true);
      expect(summary.refundEnabled).to.equal(false);
    });

    it("发起人可提前结束，未达标则失败并开放退款", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, TWO_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });

      await cf.connect(alice).closeEarly(id);

      const [summary] = await cf.getProject(id);
      expect(summary.finalized).to.equal(true);
      expect(summary.successful).to.equal(false);
      expect(summary.refundEnabled).to.equal(true);
      await expect(cf.connect(bob).refund(id)).to.changeEtherBalances(
        [bob, cf],
        [ONE_ETH, -ONE_ETH]
      );
    });

    it("非发起人不能提前结束；截止后不能走提前结束", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);

      await expect(cf.connect(bob).closeEarly(id)).to.be.revertedWith(
        "Crowdfunding: only creator"
      );

      await time.increase(3601);
      await expect(cf.connect(alice).closeEarly(id)).to.be.revertedWith(
        "Crowdfunding: project already ended"
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5) withdrawFunds
  // -------------------------------------------------------------------------
  describe("withdrawFunds", function () {
    it("成功项目：发起人可一次性提走全部资金", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await time.increase(3601);
      await cf.connect(bob).finalize(id);

      // 不能链式 .and.to.emit —— 拆成两次断言
      await expect(cf.connect(alice).withdrawFunds(id)).to.changeEtherBalances(
        [alice, cf],
        [ONE_ETH, -ONE_ETH]
      );

      // 第一次已提款，再次调用应被阻断 → 验证状态切换
      await expect(cf.connect(alice).withdrawFunds(id)).to.be.revertedWith(
        "Crowdfunding: already withdrawn"
      );

      const [summary] = await cf.getProject(id);
      expect(summary.creatorWithdrawn).to.equal(true);
    });

    it("withdrawFunds 触发 Withdrawn 事件", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await time.increase(3601);
      await cf.connect(bob).finalize(id);

      await expect(cf.connect(alice).withdrawFunds(id))
        .to.emit(cf, "Withdrawn")
        .withArgs(id, alice.address, ONE_ETH);
    });

    it("非发起人不能提款；不能重复提款；未 finalize 不能提款；项目失败不能提款", async function () {
      const { cf, alice, bob, carol } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });

      // 未 finalize
      await expect(cf.connect(alice).withdrawFunds(id)).to.be.revertedWith(
        "Crowdfunding: not finalized"
      );

      await time.increase(3601);
      await cf.connect(bob).finalize(id);

      // 非发起人
      await expect(cf.connect(carol).withdrawFunds(id)).to.be.revertedWith(
        "Crowdfunding: only creator"
      );

      // 第一次提款成功
      await cf.connect(alice).withdrawFunds(id);
      // 重复提款
      await expect(cf.connect(alice).withdrawFunds(id)).to.be.revertedWith(
        "Crowdfunding: already withdrawn"
      );

      // 项目失败 → 不能提款
      const id2 = await createSampleProject(cf, alice, TWO_ETH, 3600);
      await cf.connect(bob).donate(id2, { value: ONE_ETH });
      await time.increase(3601);
      await cf.connect(bob).finalize(id2);
      await expect(cf.connect(alice).withdrawFunds(id2)).to.be.revertedWith(
        "Crowdfunding: project failed"
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5) refund
  // -------------------------------------------------------------------------
  describe("refund", function () {
    it("失败项目：每个捐赠者可取回自己捐的资金；二次退款被阻断", async function () {
      const { cf, alice, bob, carol } = await deployFixture();
      const id = await createSampleProject(cf, alice, TWO_ETH, 3600); // 目标 2 ETH

      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await cf.connect(carol).donate(id, { value: HALF_ETH });
      // raised = 1.5 < 2，必然失败
      await time.increase(3601);
      await cf.connect(alice).finalize(id);

      // bob 退款（拆开断言：余额变化 + 事件 + 状态清零）
      await expect(cf.connect(bob).refund(id)).to.changeEtherBalances(
        [bob, cf],
        [ONE_ETH, -ONE_ETH]
      );
      expect(await cf.donations(id, bob.address)).to.equal(0n);

      // 二次退款被阻断
      await expect(cf.connect(bob).refund(id)).to.be.revertedWith(
        "Crowdfunding: nothing to refund"
      );

      // carol 退款 + 检查事件
      await expect(cf.connect(carol).refund(id))
        .to.emit(cf, "Refunded")
        .withArgs(id, carol.address, HALF_ETH);
      expect(await cf.donations(id, carol.address)).to.equal(0n);
    });

    it("成功项目默认不能退款；未 finalize 不能退款", async function () {
      const { cf, alice, bob } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });

      // 未 finalize
      await expect(cf.connect(bob).refund(id)).to.be.revertedWith(
        "Crowdfunding: not finalized"
      );

      // 成功项目默认未开放退款
      await time.increase(3601);
      await cf.connect(bob).finalize(id);
      await expect(cf.connect(bob).refund(id)).to.be.revertedWith(
        "Crowdfunding: refund not enabled"
      );
    });

    it("成功项目发起人可放弃筹款并开放退款，开放后不能提款", async function () {
      const { cf, alice, bob, carol } = await deployFixture();
      const id = await createSampleProject(cf, alice, ONE_ETH, 3600);
      await cf.connect(bob).donate(id, { value: ONE_ETH });
      await cf.connect(carol).donate(id, { value: HALF_ETH });
      await time.increase(3601);
      await cf.connect(bob).finalize(id);

      await expect(cf.connect(bob).enableRefunds(id)).to.be.revertedWith(
        "Crowdfunding: only creator"
      );

      await expect(cf.connect(alice).enableRefunds(id))
        .to.emit(cf, "RefundEnabled")
        .withArgs(id, alice.address);

      const [summary] = await cf.getProject(id);
      expect(summary.refundEnabled).to.equal(true);

      await expect(cf.connect(alice).withdrawFunds(id)).to.be.revertedWith(
        "Crowdfunding: refund enabled"
      );

      await expect(cf.connect(bob).refund(id)).to.changeEtherBalances(
        [bob, cf],
        [ONE_ETH, -ONE_ETH]
      );
      await expect(cf.connect(carol).refund(id)).to.changeEtherBalances(
        [carol, cf],
        [HALF_ETH, -HALF_ETH]
      );
    });
  });

  // -------------------------------------------------------------------------
  // 6) view 函数
  // -------------------------------------------------------------------------
  describe("getAllProjects / getDonors / getDonation", function () {
    it("getAllProjects 返回正确数量与字段", async function () {
      const { cf, alice, bob } = await deployFixture();
      await createSampleProject(cf, alice);
      await createSampleProject(cf, bob);

      const list = await cf.getAllProjects();
      expect(list.length).to.equal(2);
      expect(list[0].id).to.equal(1);
      expect(list[1].id).to.equal(2);
      expect(list[0].creator).to.equal(alice.address);
      expect(list[1].creator).to.equal(bob.address);
    });

    it("getDonors 返回完整捐赠者地址列表", async function () {
      const { cf, alice, bob, carol } = await deployFixture();
      const id = await createSampleProject(cf, alice);
      await cf.connect(bob).donate(id, { value: HALF_ETH });
      await cf.connect(carol).donate(id, { value: HALF_ETH });
      await cf.connect(bob).donate(id, { value: HALF_ETH }); // 重复，不应再加入

      expect(await cf.getDonors(id)).to.deep.equal([bob.address, carol.address]);
      expect(await cf.getDonation(id, bob.address)).to.equal(ONE_ETH);
      expect(await cf.getDonation(id, carol.address)).to.equal(HALF_ETH);
    });
  });

  // -------------------------------------------------------------------------
  // 7) 重入防护
  // -------------------------------------------------------------------------
  describe("ReentrancyGuard", function () {
    it("refund 重入：内层重入失败，外层 refund 仍只退一次", async function () {
      const { cf, alice } = await deployFixture();
      const Attacker = await ethers.getContractFactory("ReentrancyAttacker");
      const attacker = await Attacker.deploy(await cf.getAddress());
      await attacker.waitForDeployment();

      // 用 alice 创建一个未达标的项目（目标 5 ETH），attacker 捐 1 ETH
      const id = await createSampleProject(cf, alice, ethers.parseEther("5"), 3600);
      await attacker.setProject(id);
      await attacker.setMode(0); // refund 模式
      await attacker.donate(id, { value: ONE_ETH });

      await time.increase(3601);
      await cf.connect(alice).finalize(id);

      // 攻击者发起 refund：内部 receive 会再次尝试 refund，
      // 但由于 donations 已被清零（CEI）+ ReentrancyGuard 双重防护，
      // 内层 try/catch 会吞掉错误，外层 refund 仍正常完成且只退一次。
      const cfAddr = await cf.getAddress();
      const attackerAddr = await attacker.getAddress();

      const cfBefore = await ethers.provider.getBalance(cfAddr);
      const attBefore = await ethers.provider.getBalance(attackerAddr);
      await attacker.attackRefund(id);
      const cfAfter = await ethers.provider.getBalance(cfAddr);
      const attAfter = await ethers.provider.getBalance(attackerAddr);

      expect(cfBefore - cfAfter).to.equal(ONE_ETH);
      expect(attAfter - attBefore).to.equal(ONE_ETH);

      // 二次退款会显式失败
      await expect(attacker.attackRefund(id)).to.be.reverted;
    });
  });
});

// -------------------------------------------------------------------------
// helpers
// -------------------------------------------------------------------------
function anyDeadline() {
  // 占位匹配函数：deadline 由 block.timestamp 决定，难以精确预言
  // chai 的 .withArgs 支持传入 (val) => boolean 形式的 predicate
  return (val) => typeof val === "bigint" && val > 0n;
}
