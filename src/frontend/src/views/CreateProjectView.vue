<script setup>
import { computed, inject, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createProjectTx, parseRevert, validateEthAmount } from '../utils/web3.js'

const toast = inject('toast')
const wallet = inject('wallet')
const router = useRouter()

const form = ref({
  name: '',
  description: '',
  goal: '',
  durationDays: 7,
})
const submitting = ref(false)

const valid = computed(() => {
  const dur = Number(form.value.durationDays)
  return (
    form.value.name.trim().length > 0 &&
    !validateEthAmount(form.value.goal, { max: 1000000, label: '目标金额' }) &&
    Number.isFinite(dur) && dur > 0
  )
})

async function onSubmit() {
  if (!wallet.address) {
    toast('请先连接钱包', 'error')
    return
  }
  if (!valid.value) {
    toast('请检查表单：名称非空、金额合法、持续天数 > 0', 'error')
    return
  }
  if (!window.confirm(`确认创建项目「${form.value.name.trim()}」，目标 ${form.value.goal} ETH？`)) {
    return
  }
  submitting.value = true
  try {
    const seconds = Math.floor(Number(form.value.durationDays) * 86400)
    await createProjectTx(
      form.value.name.trim(),
      form.value.description.trim(),
      form.value.goal,
      seconds
    )
    toast('项目创建成功', 'success')
    router.push('/')
  } catch (err) {
    toast(parseRevert(err, '创建失败'), 'error', 5000)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="card" style="max-width: 600px; margin: 0 auto;">
    <h2 style="margin-top: 0;">创建众筹项目</h2>

    <div class="col">
      <label class="col">
        <span class="muted">项目名称</span>
        <input v-model="form.name" placeholder="例如：开源 IDE 插件" />
      </label>

      <label class="col">
        <span class="muted">项目描述</span>
        <textarea v-model="form.description" rows="3" placeholder="简要介绍项目目标与用途"></textarea>
      </label>

      <label class="col">
        <span class="muted">目标金额（ETH）</span>
        <input v-model="form.goal" type="number" min="0" step="0.01" placeholder="例如：1" />
      </label>

      <label class="col">
        <span class="muted">持续天数</span>
        <input v-model="form.durationDays" type="number" min="1" step="1" placeholder="7" />
      </label>

      <div class="row" style="justify-content: flex-end; margin-top: 12px;">
        <button @click="router.push('/')">取消</button>
        <button class="primary" :disabled="!valid || submitting" @click="onSubmit">
          {{ submitting ? '提交中…' : '创建项目' }}
        </button>
      </div>

      <p v-if="!wallet.address" class="muted">⚠️ 尚未连接钱包，提交时会被拦截。</p>
    </div>
  </div>
</template>
