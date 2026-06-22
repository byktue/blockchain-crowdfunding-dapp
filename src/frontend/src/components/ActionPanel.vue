<script setup>
import { computed, inject, ref } from 'vue'
import {
  finalizeTx,
  closeEarlyTx,
  enableRefundsTx,
  withdrawTx,
  refundTx,
  projectStatus,
  parseRevert,
} from '../utils/web3.js'

const props = defineProps({
  project: { type: Object, required: true },
  /** 当前钱包地址 */
  walletAddress: { type: String, default: '' },
  /** 该地址在本项目当前剩余可退款金额（BigInt）；0 表示无可退 */
  myDonation: { type: BigInt, default: 0n },
})
const emit = defineEmits(['updated'])

const toast = inject('toast')
const submitting = ref(false)

const status = computed(() => projectStatus(props.project))
const isCreator = computed(
  () =>
    !!props.walletAddress &&
    props.walletAddress.toLowerCase() === props.project.creator.toLowerCase()
)
const canCloseEarly = computed(
  () => status.value === 'active' && isCreator.value
)
const canRefund = computed(
  () => ['failed', 'refund-open'].includes(status.value) && props.myDonation > 0n
)
const canWithdraw = computed(
  () =>
    status.value === 'succeeded' &&
    isCreator.value &&
    !props.project.creatorWithdrawn &&
    !props.project.refundEnabled
)
const canEnableRefunds = computed(
  () =>
    status.value === 'succeeded' &&
    isCreator.value &&
    !props.project.creatorWithdrawn &&
    !props.project.refundEnabled
)
const canFinalize = computed(() => status.value === 'pending-finalize')

const showPanel = computed(
  () => canCloseEarly.value || canFinalize.value || canWithdraw.value || canEnableRefunds.value || canRefund.value
)

async function run(fn, okMsg, confirmMsg) {
  if (submitting.value) return
  if (confirmMsg && !window.confirm(confirmMsg)) return
  submitting.value = true
  try {
    await fn()
    toast(okMsg, 'success')
    emit('updated')
  } catch (err) {
    toast(parseRevert(err), 'error', 5000)
  } finally {
    submitting.value = false
  }
}

const onCloseEarly = () =>
  run(
    () => closeEarlyTx(props.project.id),
    '已提前结束众筹',
    `确认提前结束项目 #${props.project.id}？合约会根据当前已筹金额自动判断成功或失败。`
  )
const onFinalize = () =>
  run(
    () => finalizeTx(props.project.id),
    '已结算项目',
    `确认结算项目 #${props.project.id}？合约会根据已筹金额自动判断成功或失败。`
  )
const onWithdraw = () =>
  run(
    () => withdrawTx(props.project.id),
    '已提取资金',
    `确认提取项目 #${props.project.id} 的全部筹款？`
  )
const onEnableRefunds = () =>
  run(
    () => enableRefundsTx(props.project.id),
    '已开放退款',
    `确认放弃项目 #${props.project.id} 的筹款并开放退款？开放后将不能再提款。`
  )
const onRefund = () =>
  run(
    () => refundTx(props.project.id),
    '已取回捐款',
    `确认取回你在项目 #${props.project.id} 的捐款？`
  )

</script>

<template>
  <div v-if="showPanel" class="card">
    <h3 style="margin-top: 0;">操作</h3>
    <div class="col">
      <button
        v-if="canCloseEarly"
        class="primary"
        :disabled="submitting"
        @click="onCloseEarly"
      >
        {{ submitting ? '提交中…' : '提前结束众筹' }}
      </button>

      <button
        v-if="canFinalize"
        class="primary"
        :disabled="submitting"
        @click="onFinalize"
      >
        {{ submitting ? '提交中…' : '结算项目（任何人可触发）' }}
      </button>

      <button
        v-if="canWithdraw"
        class="primary"
        :disabled="submitting"
        @click="onWithdraw"
      >
        {{ submitting ? '提交中…' : '发起人：提取全部筹款' }}
      </button>

      <button
        v-if="canEnableRefunds"
        class="danger"
        :disabled="submitting"
        @click="onEnableRefunds"
      >
        {{ submitting ? '提交中…' : '放弃筹款，开放退款' }}
      </button>

      <button
        v-if="canRefund"
        class="danger"
        :disabled="submitting"
        @click="onRefund"
      >
        {{ submitting ? '提交中…' : '取回捐款' }}
      </button>

      <p v-if="canCloseEarly" class="muted" style="margin: 0;">
        只有项目发起人可以提前结束众筹；结束后合约自动按已筹金额判断成功或失败。
      </p>
      <p v-else-if="canFinalize" class="muted" style="margin: 0;">
        截止时间已到。任何人都可以触发结算，根据是否达标决定走「提款」或「退款」分支。
      </p>
      <p v-else-if="canWithdraw || canEnableRefunds" class="muted" style="margin: 0;">
        项目已成功结算。发起人可选择提取筹款，也可放弃筹款并开放退款。
      </p>
      <p v-else-if="canRefund" class="muted" style="margin: 0;">
        退款已开放。点击按钮取回你的全部捐款。
      </p>
    </div>
  </div>
</template>
