const path = require("path");

// 脚本位于 src/tests/，hardhat 的 node_modules 在 src/contracts/。
// 该集中封装避免每个 e2e 脚本重复硬编码路径。
const hardhat = require(
  path.resolve(__dirname, "..", "contracts", "node_modules", "hardhat")
);

function logStep(title) {
  console.log("\n────────────────────────────────────────");
  console.log("▶ " + title);
}

async function increaseTime(seconds) {
  await hardhat.network.provider.send("evm_increaseTime", [seconds]);
  await hardhat.network.provider.send("evm_mine", []);
}

function assert(cond, msg) {
  if (!cond) {
    console.error("✗ ASSERT:", msg);
    process.exit(1);
  }
}

function parseEvent(contract, receipt, eventName) {
  const ev = receipt.logs
    .map((l) => {
      try {
        return contract.interface.parseLog(l);
      } catch {
        return null;
      }
    })
    .find((x) => x && x.name === eventName);
  assert(!!ev, `未找到事件 ${eventName}`);
  return ev;
}

function errorMessage(err) {
  return err?.shortMessage || err?.reason || err?.message;
}

module.exports = {
  ...hardhat,
  assert,
  errorMessage,
  increaseTime,
  logStep,
  parseEvent,
};
