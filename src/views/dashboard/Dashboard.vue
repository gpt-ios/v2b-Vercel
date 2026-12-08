<script setup>
import { onMounted, ref } from 'vue'
import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDollarSign, Database, Gauge, RefreshCw } from 'lucide-vue-next'
import { getSubscribe, getUserInfo, getUserStats, getNotices } from '@/api/dashboard'

const loading = ref(true)
const error = ref('')
const user = ref(null)
const subscribe = ref(null)
const stats = ref(null)
const notices = ref([])

function pick(obj, keys) {
  for (const key of keys) {
    if (obj?.[key] !== undefined && obj?.[key] !== null) return obj[key]
  }
  return null
}
function formatBytes(value) {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  if (!n) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(Math.abs(n)) / Math.log(1024)), units.length - 1)
  return (n / Math.pow(1024, i)).toFixed(2) + ' ' + units[i]
}
function formatUsedTraffic() {
  const upload = pick(subscribe.value, ['u', 'upload'])
  const download = pick(subscribe.value, ['d', 'download'])
  if (upload === null || download === null) return '—'
  const total = Number(upload) + Number(download)
  return Number.isFinite(total) ? formatBytes(total) : '—'
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const results = await Promise.allSettled([getUserInfo(), getSubscribe(), getUserStats(), getNotices()])
    if (results[0].status === 'fulfilled') user.value = results[0].value?.data || results[0].value
    if (results[1].status === 'fulfilled') subscribe.value = results[1].value?.data || results[1].value
    if (results[2].status === 'fulfilled') stats.value = results[2].value?.data || results[2].value
    if (results[3].status === 'fulfilled') {
      const data = results[3].value?.data || results[3].value
      notices.value = Array.isArray(data) ? data : (data?.data || data?.list || [])
    }
    if (results.every((result) => result.status === 'rejected')) {
      throw new Error('Unable to load dashboard data. Check your API base URL and authentication.')
    }
  } catch (e) {
    error.value = e?.message || 'Failed to load data'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div><p class="text-sm text-muted-foreground">Workspace overview</p><h1 class="mt-1 text-2xl font-semibold tracking-tight">Dashboard</h1><p class="mt-1 text-sm text-muted-foreground">Your account at a glance.</p></div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary" :disabled="loading" @click="load"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />Refresh</button>
    </div>

    <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="card in [
        { label: 'Account balance', value: pick(user, ['balance', 'money']) == null ? '—' : pick(user, ['balance', 'money']), note: 'Available balance', icon: CircleDollarSign },
        { label: 'Upload traffic', value: formatBytes(pick(subscribe, ['u', 'upload'])), note: 'Total uploaded', icon: ArrowUpRight },
        { label: 'Download traffic', value: formatBytes(pick(subscribe, ['d', 'download'])), note: 'Total downloaded', icon: ArrowDownRight },
        { label: 'Subscription expires', value: pick(subscribe, ['expired_at', 'expire_at']) ?? '—', note: 'Current plan expiry', icon: CalendarClock },
      ]" :key="card.label" class="rounded-xl border bg-card p-5 shadow-sm shadow-black/[0.02]">
        <div class="flex items-center justify-between"><span class="text-sm text-muted-foreground">{{ card.label }}</span><component :is="card.icon" :size="17" class="text-muted-foreground" /></div>
        <div class="mt-4 text-2xl font-semibold tracking-tight">{{ loading ? '…' : card.value }}</div>
        <p class="mt-1 text-xs text-muted-foreground">{{ card.note }}</p>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center justify-between"><div><h2 class="font-semibold tracking-tight">Subscription usage</h2><p class="mt-1 text-xs text-muted-foreground">Traffic quota reported by your panel</p></div><Database :size="18" class="text-muted-foreground" /></div>
        <div class="mt-6 space-y-4">
          <div class="flex items-center justify-between text-sm"><span class="text-muted-foreground">Used traffic</span><span class="font-medium">{{ loading ? '…' : formatUsedTraffic() }}</span></div>
          <div class="h-2 overflow-hidden rounded-full bg-secondary"><div class="h-full rounded-full bg-foreground" :style="{ width: '0%' }"></div></div>
          <div class="flex justify-between text-xs text-muted-foreground"><span>Quota: {{ formatBytes(pick(subscribe, ['transfer_enable', 'total'])) }}</span><span>Usage details in Traffic</span></div>
        </div>
      </section>
      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2"><Gauge :size="17" class="text-muted-foreground" /><h2 class="font-semibold tracking-tight">Account</h2></div>
        <div class="mt-5 space-y-3 text-sm">
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">Email</span><span class="truncate font-medium">{{ pick(user, ['email']) ?? '—' }}</span></div>
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">User ID</span><span class="font-mono text-xs">{{ pick(user, ['id', 'uuid']) ?? '—' }}</span></div>
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">Plan</span><span class="font-medium">{{ pick(subscribe, ['plan_name', 'name']) ?? '—' }}</span></div>
        </div>
      </section>
    </div>

    <section class="rounded-xl border bg-card p-5">
      <div class="flex items-center justify-between"><div><h2 class="font-semibold tracking-tight">Announcements</h2><p class="mt-1 text-xs text-muted-foreground">Latest updates from the service</p></div></div>
      <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">Loading…</div>
      <div v-else-if="!notices.length" class="py-8 text-center text-sm text-muted-foreground">No announcements</div>
      <div v-else class="divide-y">
        <article v-for="(notice, index) in notices" :key="notice.id || index" class="py-4 first:pt-5 last:pb-0"><h3 class="text-sm font-medium">{{ notice.title || notice.subject || 'Announcement' }}</h3><p class="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{{ notice.content || notice.message || '' }}</p></article>
      </div>
    </section>
  </div>
</template>
