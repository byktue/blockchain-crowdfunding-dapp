<script setup>
import { computed } from 'vue'
import {
  fmtEth,
  shortAddr,
  fmtCountdown,
  projectStatus,
  STATUS_LABEL,
  STATUS_COLOR,
  percentOf,
} from '../utils/web3.js'

const props = defineProps({
  project: { type: Object, required: true },
  /** 当前秒级时间戳，让倒计时实时更新 */
  nowTick: { type: Number, default: () => Math.floor(Date.now() / 1000) },
})

const status = computed(() => projectStatus(props.project))
const percent = computed(() => percentOf(props.project.raised, props.project.goal))

// nowTick 变化时让 countdown 重算（依赖 nowTick 即可）
const countdown = computed(() =>
  fmtCountdown(props.project.deadline, props.nowTick)
)
</script>

<template>
  <router-link
    :to="`/project/${project.id}`"
    class="card project-card"
  >
    <div class="row" style="justify-content: space-between;">
      <strong style="font-size: 16px;">#{{ project.id }} {{ project.name }}</strong>
      <span
        class="badge"
        :style="{ background: STATUS_COLOR[status] }"
      >{{ STATUS_LABEL[status] }}</span>
    </div>
    <p class="muted" style="margin: 8px 0; min-height: 38px;">
      {{ project.description || '（无描述）' }}
    </p>

    <div class="progress"><div :style="{ width: percent + '%' }"></div></div>
    <div class="row muted" style="justify-content: space-between; margin-top: 6px;">
      <span>{{ fmtEth(project.raised) }} / {{ fmtEth(project.goal) }} ETH</span>
      <span>{{ percent.toFixed(1) }}%</span>
    </div>

    <div class="row muted" style="justify-content: space-between; margin-top: 8px;">
      <span>剩余: {{ countdown }}</span>
      <span>{{ project.donorCount }} 位支持者</span>
    </div>
    <div class="muted mono" style="margin-top: 6px; font-size: 12px;">
      发起人: {{ shortAddr(project.creator) }}
    </div>
  </router-link>
</template>

<style scoped>
.project-card {
  display: block;
  text-decoration: none;
  color: inherit;
  transition: transform 120ms, box-shadow 120ms;
}
.project-card:hover {
  text-decoration: none;
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
}
</style>
