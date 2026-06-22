<script setup>
import { inject, onMounted, onUnmounted, ref } from 'vue'
import {
  connectWallet,
  getCurrentSigner,
  watchWalletChange,
  shortAddr,
  hasInjectedWallet,
} from '../utils/web3.js'

const toast = inject('toast')
const wallet = inject('wallet')

const connecting = ref(false)
let unwatch = null

async function syncFromInjection() {
  if (!hasInjectedWallet()) return
  const signer = await getCurrentSigner()
  if (signer) {
    wallet.address = await signer.getAddress()
  } else {
    wallet.address = ''
  }
}

async function onConnect() {
  if (connecting.value) return
  connecting.value = true
  try {
    const { address } = await connectWallet()
    wallet.address = address
    toast(`已连接 ${shortAddr(address)}`, 'success')
  } catch (err) {
    toast(err.message || '连接失败', 'error')
  } finally {
    connecting.value = false
  }
}

onMounted(() => {
  syncFromInjection()
  unwatch = watchWalletChange(syncFromInjection)
})
onUnmounted(() => {
  if (typeof unwatch === 'function') unwatch()
})
</script>

<template>
  <button v-if="!wallet.address" class="primary" :disabled="connecting" @click="onConnect">
    {{ connecting ? '连接中…' : '连接钱包' }}
  </button>
  <button v-else class="mono" @click="onConnect" title="点击切换账户">
    {{ shortAddr(wallet.address) }}
  </button>
</template>
