<script setup>
import { provide, reactive } from 'vue'
import WalletButton from './components/WalletButton.vue'

// 全局 toast：通过 provide 传给所有子组件
const toasts = reactive([])
let toastId = 0
function pushToast(msg, type = 'info', duration = 3000) {
  const item = { id: ++toastId, msg, type }
  toasts.push(item)
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === item.id)
    if (i >= 0) toasts.splice(i, 1)
  }, duration)
}
provide('toast', pushToast)

// 全局钱包状态：组件改之后通知所有订阅方
const wallet = reactive({ address: '' })
provide('wallet', wallet)
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <h1>
        <span>🌐</span>
        <span>区块链众筹系统</span>
      </h1>
      <nav class="app-nav">
        <router-link to="/" exact-active-class="active">项目列表</router-link>
        <router-link to="/create" exact-active-class="active">创建项目</router-link>
        <WalletButton />
      </nav>
    </header>

    <main>
      <router-view />
    </main>

    <div class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" :class="['toast', t.type]">
        {{ t.msg }}
      </div>
    </div>
  </div>
</template>
