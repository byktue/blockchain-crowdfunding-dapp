<script setup>
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import DonateForm from '../components/DonateForm.vue'
import DonorList from '../components/DonorList.vue'
import ActionPanel from '../components/ActionPanel.vue'
import {
  fetchProjectDetail,
  fmtEth,
  shortAddr,
  fmtCountdown,
  projectStatus,
  STATUS_LABEL,
  STATUS_COLOR,
  getContractRO,
  percentOf,
} from '../utils/web3.js'

const props = defineProps({
  id: { type: Number, default: null },
})
const toast = inject('toast')
const wallet = inject('wallet')

const project = ref(null)
const myDonation = ref(0n)
const loading = ref(false)
const nowTick = ref(Math.floor(Date.now() / 1000))
let timer = null

async function load() {
  if (!props.id) {
    project.value = null
    return
  }
  loading.value = true
  try {
    project.value = await fetchProjectDetail(props.id)
    await loadMyDonation()
  } catch (err) {
    toast(err.message || '读取项目详情失败', 'error', 5000)
  } finally {
    loading.value = false
  }
}

async function loadMyDonation() {
  if (!wallet.address || !project.value) {
    myDonation.value = 0n
    return
  }
  try {
    const cf = await getContractRO()
    myDonation.value = await cf.getDonation(props.id, wallet.address)
  } catch {
    myDonation.value = 0n
  }
}

watch(
  () => wallet.address,
  () => loadMyDonation()
)

const status = computed(() =>
  project.value ? projectStatus(project.value) : null
)
const percent = computed(() =>
  project.value ? percentOf(project.value.raised, project.value.goal) : 0
)
const countdown = computed(() =>
  project.value ? fmtCountdown(project.value.deadline, nowTick.value) : ''
)
const donateDisabled = computed(() => {
  if (!project.value) return true
  return status.value !== 'active'
})

onMounted(() => {
  load()
  timer = setInterval(() => { nowTick.value = Math.floor(Date.now() / 1000) }, 1000)
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div v-if="loading && !project" class="muted">加载中…</div>
  <div v-else-if="!project" class="muted">项目不存在</div>
  <div v-else class="col" style="gap: 16px;">
    <router-link to="/" class="muted">← 返回项目列表</router-link>

    <div class="card">
      <div class="row" style="justify-content: space-between;">
        <h2 style="margin: 0;">#{{ project.id }} {{ project.name }}</h2>
        <span class="badge" :style="{ background: STATUS_COLOR[status] }">
          {{ STATUS_LABEL[status] }}
        </span>
      </div>
      <p class="muted" style="margin: 12px 0;">
        {{ project.description || '（无描述）' }}
      </p>

      <div class="progress"><div :style="{ width: percent + '%' }"></div></div>
      <div class="row" style="justify-content: space-between; margin-top: 8px;">
        <span class="mono">{{ fmtEth(project.raised) }} / {{ fmtEth(project.goal) }} ETH</span>
        <span class="muted">{{ percent.toFixed(2) }}%</span>
      </div>

      <div class="row muted" style="justify-content: space-between; margin-top: 12px;">
        <span>剩余时间: {{ countdown }}</span>
        <span>支持者: {{ project.donorCount }}</span>
      </div>
      <div class="muted mono" style="margin-top: 6px;">
        发起人: {{ shortAddr(project.creator) }}
      </div>
      <div v-if="myDonation > 0n" class="muted mono" style="margin-top: 4px;">
        我的累计捐款: <strong>{{ fmtEth(myDonation) }} ETH</strong>
      </div>
    </div>

    <ActionPanel
      :project="project"
      :wallet-address="wallet.address"
      :my-donation="myDonation"
      @updated="load"
    />

    <DonateForm
      :project-id="project.id"
      :disabled="donateDisabled"
      @donated="load"
    />

    <DonorList :donors="project.donors || []" />
  </div>
</template>
