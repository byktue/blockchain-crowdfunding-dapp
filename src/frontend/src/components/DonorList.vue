<script setup>
import { fmtEth, shortAddr } from '../utils/web3.js'

defineProps({
  donors: { type: Array, default: () => [] },
})
</script>

<template>
  <div class="card">
    <h3 style="margin-top: 0;">捐赠者列表 ({{ donors.length }})</h3>
    <p v-if="donors.length === 0" class="muted">暂无捐赠者</p>
    <table v-else class="donor-table">
      <thead>
        <tr>
          <th>地址</th>
          <th style="text-align: right;">累计捐款 (ETH)</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(d, i) in donors" :key="d.address">
          <td>
            <span class="mono">{{ shortAddr(d.address) }}</span>
            <span v-if="i < 10" class="badge early">早期 #{{ i + 1 }}</span>
          </td>
          <td style="text-align: right;" class="mono">{{ fmtEth(d.amount) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.donor-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.donor-table th, .donor-table td {
  text-align: left;
  padding: 8px 4px;
  border-bottom: 1px solid var(--c-border);
}
.donor-table th { color: var(--c-text-muted); font-weight: 500; }
.badge.early {
  background: var(--c-warn);
  margin-left: 8px;
  font-size: 11px;
}
</style>
