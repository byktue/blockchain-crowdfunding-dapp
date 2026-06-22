// 与链交互的统一封装：Provider / Signer / Contract / 连接钱包
// 设计原则：组件层不直接 import ethers，所有链交互走这里
import { BrowserProvider, Contract, formatEther, parseEther } from 'ethers'
import { CONTRACT_ADDRESS, CHAIN_ID } from '../contracts/address.js'
import artifact from '../contracts/Crowdfunding.json'

const ABI = artifact.abi
const EXPECTED_CHAIN_ID = BigInt(CHAIN_ID)

// 单例缓存：同一个会话内复用 provider 与 contract
let _provider = null
let _signer = null
let _contractRO = null   // 只读：用 provider，不需要钱包
let _contractRW = null   // 读写：用 signer

/**
 * 是否检测到 MetaMask 注入
 */
export function hasInjectedWallet() {
  return typeof window !== 'undefined' && !!window.ethereum
}

/**
 * 拿一个只读 provider（用于 view 调用）。
 * 优先用钱包注入的；没钱包就抛错（因为本地链没法直接命中）。
 */
export function getProvider() {
  if (_provider) return _provider
  if (!hasInjectedWallet()) {
    throw new Error('未检测到 MetaMask，请安装并连接钱包')
  }
  _provider = new BrowserProvider(window.ethereum)
  return _provider
}

/**
 * 主动连接钱包：弹出授权 → 返回当前 signer 与地址
 */
export async function connectWallet() {
  if (!hasInjectedWallet()) {
    throw new Error('未检测到 MetaMask，请安装并连接钱包')
  }
  // eth_requestAccounts 会触发授权弹窗
  await window.ethereum.request({ method: 'eth_requestAccounts' })

  let provider = new BrowserProvider(window.ethereum)
  provider = await ensureExpectedChain(provider, true)

  _provider = provider
  _signer = await _provider.getSigner()

  // 重置合约缓存
  _contractRO = null
  _contractRW = null

  const address = await _signer.getAddress()
  return { address, signer: _signer }
}

/**
 * 获取当前已连接的 signer（若未连接则返回 null）
 */
export async function getCurrentSigner() {
  if (_signer && _provider) {
    _provider = await ensureExpectedChain(_provider, false)
    return _signer
  }
  if (!hasInjectedWallet()) return null
  const provider = _provider || new BrowserProvider(window.ethereum)
  // 不主动弹窗：仅查询已经授权的账号
  const accounts = await provider.send('eth_accounts', [])
  if (!accounts || accounts.length === 0) return null
  _provider = await ensureExpectedChain(provider, false)
  _signer = await _provider.getSigner()
  return _signer
}

/**
 * 只读合约实例（用 provider）
 */
export async function getContractRO() {
  if (_contractRO) return _contractRO
  const provider = await ensureExpectedChain(getProvider(), false)
  _contractRO = new Contract(CONTRACT_ADDRESS, ABI, provider)
  return _contractRO
}

/**
 * 读写合约实例（需先 connectWallet）
 */
export async function getContractRW() {
  if (_contractRW) return _contractRW
  const signer = await getCurrentSigner()
  if (!signer) {
    throw new Error('请先连接钱包')
  }
  _contractRW = new Contract(CONTRACT_ADDRESS, ABI, signer)
  return _contractRW
}

/**
 * 监听账户与链切换：回调中刷新 signer 缓存并通知上层
 */
export function watchWalletChange(onChange) {
  if (!hasInjectedWallet()) return () => {}
  const handler = () => {
    _signer = null
    _contractRO = null
    _contractRW = null
    if (typeof onChange === 'function') onChange()
  }
  window.ethereum.on('accountsChanged', handler)
  window.ethereum.on('chainChanged', handler)
  return () => {
    window.ethereum.removeListener('accountsChanged', handler)
    window.ethereum.removeListener('chainChanged', handler)
  }
}

async function ensureExpectedChain(provider, trySwitch) {
  let network = await provider.getNetwork()
  if (network.chainId === EXPECTED_CHAIN_ID) return provider

  if (trySwitch && hasInjectedWallet()) {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x' + CHAIN_ID.toString(16) }],
      })
      // ethers 的 BrowserProvider 会缓存首次看到的 network；切链后必须重建。
      provider = new BrowserProvider(window.ethereum)
      network = await provider.getNetwork()
      if (network.chainId === EXPECTED_CHAIN_ID) {
        _provider = provider
        _contractRO = null
        _contractRW = null
        return provider
      }
    } catch (err) {
      // 下面统一抛出中文提示
    }
  }

  _signer = null
  _contractRO = null
  _contractRW = null
  throw new Error(
    `当前网络不是 Hardhat 本地链（chainId=${CHAIN_ID}）。请在 MetaMask 添加并切换。`
  )
}

// ---------- 业务封装：把链交互收成函数，组件层不再触碰 ethers ----------

/**
 * 拉所有项目摘要（轻量），按 id 升序返回
 */
export async function fetchAllProjects() {
  const cf = await getContractRO()
  const list = await cf.getAllProjects()
  return list.map(rowToSummary)
}

/**
 * 拉某个项目的详情（含 donors 列表）
 */
export async function fetchProjectDetail(id) {
  assertValidProjectId(id)
  const cf = await getContractRO()
  const [summary, donors] = await cf.getProject(id)
  const amounts = await Promise.all(
    donors.map((addr) => cf.getDonation(id, addr))
  )
  const result = rowToSummary(summary)
  result.donors = donors.map((addr, i) => ({ address: addr, amount: amounts[i] }))
  return result
}

export async function createProjectTx(name, description, goalEth, durationSeconds) {
  const cf = await getContractRW()
  const tx = await cf.createProject(
    name,
    description,
    parseEther(String(goalEth)),
    BigInt(durationSeconds)
  )
  return tx.wait()
}

export async function donateTx(id, amountEth) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.donate(BigInt(id), { value: parseEther(String(amountEth)) })
  return tx.wait()
}

export async function finalizeTx(id) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.finalize(BigInt(id))
  return tx.wait()
}

export async function closeEarlyTx(id) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.closeEarly(BigInt(id))
  return tx.wait()
}

export async function enableRefundsTx(id) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.enableRefunds(BigInt(id))
  return tx.wait()
}

export async function withdrawTx(id) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.withdrawFunds(BigInt(id))
  return tx.wait()
}

export async function refundTx(id) {
  assertValidProjectId(id)
  const cf = await getContractRW()
  const tx = await cf.refund(BigInt(id))
  return tx.wait()
}

// ---------- 工具 ----------

function assertValidProjectId(id) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('项目 ID 非法')
  }
}

function rowToSummary(row) {
  // ethers v6 返回的是 Result（类似数组+具名属性）；统一成 plain object
  return {
    id: Number(row.id),
    creator: row.creator,
    name: row.name,
    description: row.description,
    goal: row.goal,                       // BigInt(wei)
    deadline: Number(row.deadline),       // 秒
    raised: row.raised,                   // BigInt(wei)
    finalized: row.finalized,
    successful: row.successful,
    creatorWithdrawn: row.creatorWithdrawn,
    refundEnabled: row.refundEnabled,
    donorCount: Number(row.donorCount),
  }
}

/** 计算项目当前状态字符串（前端展示用） */
export function projectStatus(p) {
  const now = Math.floor(Date.now() / 1000)
  if (!p.finalized && now < p.deadline) return 'active'
  if (!p.finalized && now >= p.deadline) return 'pending-finalize'
  if (p.finalized && p.refundEnabled) return p.successful ? 'refund-open' : 'failed'
  if (p.finalized && p.successful && p.creatorWithdrawn) return 'withdrawn'
  if (p.finalized && p.successful) return 'succeeded'
  return 'failed'
}

export const STATUS_LABEL = {
  'active': '进行中',
  'pending-finalize': '待结算',
  'succeeded': '成功',
  'refund-open': '退款开放',
  'withdrawn': '已提款',
  'failed': '失败',
}

export const STATUS_COLOR = {
  'active': '#1976d2',
  'pending-finalize': '#ef6c00',
  'succeeded': '#2e7d32',
  'refund-open': '#6a1b9a',
  'withdrawn': '#616161',
  'failed': '#c62828',
}

/** 格式化 wei → ETH 字符串（最多保留 4 位小数，不用 Number 避免大额精度丢失） */
export function fmtEth(wei) {
  if (wei === undefined || wei === null) return '0'
  const safeWei = typeof wei === 'bigint' ? wei : BigInt(wei)
  const s = formatEther(safeWei)
  const [int, frac = ''] = s.split('.')
  const trimmed = frac.slice(0, 4).replace(/0+$/, '')
  return trimmed ? `${int}.${trimmed}` : int
}

/** BigInt 安全百分比，返回 Number；保留 2 位小数 */
export function percentOf(raised, goal) {
  if (!goal || goal <= 0n) return 0
  const basisPoints = (raised * 10000n) / goal // 100.00% = 10000
  const clamped = basisPoints > 10000n ? 10000n : basisPoints
  return Number(clamped) / 100
}

export function validateEthAmount(value, { max = 1000, label = '金额' } = {}) {
  const s = String(value).trim()
  if (!/^\d+(\.\d{1,18})?$/.test(s)) {
    return `${label}格式非法（最多 18 位小数）`
  }
  const v = Number(s)
  if (!Number.isFinite(v) || v <= 0) return `${label}必须大于 0`
  if (v > max) return `${label}过大，请确认是否输入有误`
  return ''
}

export function parseRevert(err, fallback = '交易失败') {
  return err?.shortMessage || err?.reason || err?.message || fallback
}

/** 缩短地址：0x1234...abcd */
export function shortAddr(addr) {
  if (!addr) return ''
  return addr.slice(0, 6) + '...' + addr.slice(-4)
}

/** 倒计时格式化：秒数 → "2d 03:14:09" / "已结束" */
export function fmtCountdown(deadlineSec, nowSec = Math.floor(Date.now() / 1000)) {
  const remain = deadlineSec - nowSec
  if (remain <= 0) return '已结束'
  const d = Math.floor(remain / 86400)
  const h = Math.floor((remain % 86400) / 3600)
  const m = Math.floor((remain % 3600) / 60)
  const s = remain % 60
  const pad = (n) => String(n).padStart(2, '0')
  if (d > 0) return `${d}d ${pad(h)}:${pad(m)}:${pad(s)}`
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}
