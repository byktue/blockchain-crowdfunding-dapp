<script setup>
import { computed, inject, onMounted, onUnmounted, ref } from 'vue'
import ProjectCard from '../components/ProjectCard.vue'
import { fetchAllProjects, projectStatus } from '../utils/web3.js'

const toast = inject('toast')

const projects = ref([])
const loading = ref(false)
const tab = ref('active')   // 'active' | 'ended' | 'all'
const nowTick = ref(Math.floor(Date.now() / 1000))
let timer = null

async function load() {
  loading.value = true
  try {
    projects.value = await fetchAllProjects()
  } catch (err) {
    toast(err.message || '读取项目列表失败', 'error', 5000)
  } finally {
    loading.value = false
  }
}

const filtered = computed(() => {
  if (tab.value === 'all') return projects.value
  return projects.value.filter((p) => {
    const s = projectStatus(p)
    if (tab.value === 'active') return s === 'active'
    return s !== 'active'
  })
})

onMounted(() => {
  load()
  timer = setInterval(() => { nowTick.value = Math.floor(Date.now() / 1000) }, 1000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <div>
    <div class="row" style="justify-content: space-between; margin-bottom: 16px;">
      <div class="row">
        <button
          v-for="t in [
            { k: 'active', label: '进行中' },
            { k: 'ended',  label: '已结束' },
            { k: 'all',    label: '全部' },
          ]"
          :key="t.k"
          :class="{ primary: tab === t.k }"
          @click="tab = t.k"
        >{{ t.label }}</button>
      </div>
      <button @click="load" :disabled="loading">
        {{ loading ? '加载中…' : '刷新' }}
      </button>
    </div>

    <p v-if="!loading && filtered.length === 0" class="muted">
      暂无项目。<router-link to="/create">立即创建一个</router-link>
    </p>

    <div class="grid-cards">
      <ProjectCard
        v-for="p in filtered"
        :key="p.id"
        :project="p"
        :now-tick="nowTick"
      />
    </div>
  </div>
</template>
