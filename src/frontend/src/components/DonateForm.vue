<script setup>
import { inject, ref } from 'vue'
import { donateTx, parseRevert, validateEthAmount } from '../utils/web3.js'

const props = defineProps({
  projectId: { type: Number, required: true },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['donated'])

const toast = inject('toast')
const wallet = inject('wallet')

const amount = ref('')
const submitting = ref(false)

async function onSubmit() {
  if (!wallet.address) {
    toast('请先连接钱包', 'error')
    return
  }
  const validation = validateEthAmount(amount.value, { max: 1000, label: '捐款金额' })
  if (validation) {
    toast(validation, 'error')
    return
  }
  if (!window.confirm(`确认向项目 #${props.projectId} 捐款 ${amount.value} ETH？`)) {
    return
  }
  submitting.value = true
  try {
    await donateTx(props.projectId, amount.value)
    toast(`捐款 ${amount.value} ETH 成功`, 'success')
    amount.value = ''
    emit('donated')
  } catch (err) {
    toast(parseRevert(err), 'error', 5000)
  } finally {
    submitting.value = false
  }
}

</script>

<template>
  <div class="card">
    <h3 style="margin-top: 0;">捐款支持</h3>
    <div class="row">
      <input
        v-model="amount"
        type="number"
        min="0"
        step="0.01"
        placeholder="ETH 金额，例如 0.1"
        :disabled="disabled || submitting"
      />
      <button
        class="primary"
        style="white-space: nowrap;"
        :disabled="disabled || submitting"
        @click="onSubmit"
      >
        {{ submitting ? '提交中…' : '捐款' }}
      </button>
    </div>
    <p v-if="disabled" class="muted" style="margin: 8px 0 0;">
      项目已结束，无法继续捐款。
    </p>
  </div>
</template>
