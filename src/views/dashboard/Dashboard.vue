<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
const { t } = useI18n()
const router = useRouter()
import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDollarSign, Database, Gauge, RefreshCw, ChevronLeft, ChevronRight, X, ArrowRight, Package } from 'lucide-vue-next'
import { getSubscribe, getUserInfo, getUserStats, getNotices } from '@/api/dashboard'

const loading = ref(true)
const error = ref('')
const user = ref(null)
const subscribe = ref(null)
const stats = ref(null)
const notices = ref([])

const activeNoticeIndex = ref(0)
const noticeDialogOpen = ref(false)
const selectedNotice = ref(null)
const activeNotice = computed(() => notices.value[activeNoticeIndex.value] || null)
const hasPlan = computed(() => { const id = pick(subscribe.value, ['plan_id', 'planId']); const name = pick(subscribe.value, ['plan_name', 'name']); return (id !== null && Number(id) > 0) || Boolean(name) })
const planExpired = computed(() => { if (!hasPlan.value) return false; const raw = pick(subscribe.value, ['expired_at', 'expire_at']); if (raw === null || raw === '') return false; let ts = Number(raw); if (!Number.isFinite(ts)) ts = new Date(raw).getTime() / 1000; else if (ts > 1e12) ts /= 1000; return Number.isFinite(ts) && ts > 0 && ts * 1000 < Date.now() })
function noticeImage(n) { return pick(n, ['image_url', 'img_url', 'cover_url', 'image', 'cover', 'background', 'banner']) }
function noticeDate(n) { const raw = pick(n, ['created_at', 'published_at', 'updated_at', 'date']); if (raw === null || raw === '') return ''; const numeric = typeof raw === 'number' || /^\\d+$/.test(String(raw)); const d = numeric ? new Date(Number(raw) * (Number(raw) > 1e12 ? 1 : 1000)) : new Date(raw); if (Number.isNaN(d.getTime())) return String(raw); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') }
function openNotice(n) { selectedNotice.value = n; noticeDialogOpen.value = true }
function changeNotice(step) { if (notices.value.length) activeNoticeIndex.value = (activeNoticeIndex.value + step + notices.value.length) % notices.value.length }
function goShop() { router.push('/shop') }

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
      activeNoticeIndex.value = 0
    }
    if (results.every((result) => result.status === 'rejected')) {
      throw new Error(t('dashboard.loadError'))
    }
  } catch (e) {
    error.value = e?.message || t('dashboard.loadError')
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div><p class="text-sm text-muted-foreground">{{ t('dashboard.overview') }}</p><h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('nav.dashboard') }}</h1><p class="mt-1 text-sm text-muted-foreground">{{ t('dashboard.subtitle') }}</p></div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary" :disabled="loading" @click="load"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}</button>
    </div>

    <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>


    <section class="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div class="flex items-center justify-between gap-3 px-5 pt-4"><h2 class="font-semibold tracking-tight">网站公告</h2><span v-if="notices.length" class="text-xs text-muted-foreground">第 {{ activeNoticeIndex + 1 }} 条，共 {{ notices.length }} 条</span></div>
      <div v-if="loading" class="px-5 py-8 text-center text-sm text-muted-foreground">{{ t('common.loading') }}</div>
      <div v-else-if="!notices.length" class="px-5 py-8 text-center text-sm text-muted-foreground">{{ t('dashboard.noAnnouncements') }}</div>
      <template v-else>
        <button type="button" class="group relative mx-4 mt-3 flex min-h-36 w-[calc(100%-2rem)] flex-col items-center justify-center overflow-hidden rounded-xl bg-slate-800 bg-cover bg-center px-5 py-6 text-center text-white transition hover:brightness-105" :style="noticeImage(activeNotice) ? { backgroundImage: 'linear-gradient(90deg,rgba(0,0,0,.48),rgba(0,0,0,.28)),url(' + JSON.stringify(noticeImage(activeNotice)) + ')' } : { backgroundImage: 'linear-gradient(120deg,#202938,#475569)' }" @click="openNotice(activeNotice)">
          <span class="text-lg font-semibold drop-shadow">{{ activeNotice?.title || activeNotice?.subject || t('dashboard.announcement') }}<span v-if="noticeDate(activeNotice)" class="ml-2 text-sm font-medium opacity-90">（{{ noticeDate(activeNotice) }}）</span></span><span class="mt-2 text-xs text-white/75">点击查看公告内容</span>
        </button>
        <div class="flex items-center justify-between gap-3 px-4 py-3"><button type="button" class="inline-flex h-9 items-center gap-1 rounded-lg border border-border/70 bg-background/70 px-3 text-sm text-foreground transition hover:bg-secondary" @click="changeNotice(-1)"><ChevronLeft :size="16" />上一条</button><button type="button" class="inline-flex h-9 items-center gap-1 rounded-lg border border-border/70 bg-background/70 px-3 text-sm text-foreground transition hover:bg-secondary" @click="changeNotice(1)">下一条<ChevronRight :size="16" /></button></div>
      
  <Teleport to="body"><div v-if="noticeDialogOpen && selectedNotice" class="fixed inset-0 z-[160] flex items-center justify-center bg-black/50 p-4" @click.self="noticeDialogOpen = false"><section class="max-h-[85dvh] w-full max-w-xl overflow-hidden rounded-2xl bg-background shadow-2xl"><header class="flex items-center justify-between border-b px-5 py-4"><h2 class="pr-4 font-semibold">{{ selectedNotice.title || selectedNotice.subject || t('dashboard.announcement') }}</h2><button type="button" class="rounded-full p-1.5 text-muted-foreground hover:bg-secondary" aria-label="关闭公告" @click="noticeDialogOpen = false"><X :size="20" /></button></header><div class="max-h-[calc(85dvh-4rem)] overflow-y-auto px-5 py-5"><p v-if="noticeDate(selectedNotice)" class="mb-4 text-xs text-muted-foreground">{{ noticeDate(selectedNotice) }}</p><div class="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">{{ selectedNotice.content || selectedNotice.message || selectedNotice.body || '' }}</div></div></section></div></Teleport>
</template>
    </section>
    <section v-if="planExpired" class="flex min-h-48 flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-black px-6 py-8 text-center text-white shadow-sm"><h2 class="text-2xl font-bold tracking-tight">套餐已过期</h2><p class="mt-2 text-sm text-white/75">请先续费后再使用流量与订阅功能</p><button type="button" class="mt-6 rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-orange-400 shadow-lg ring-1 ring-white/10 transition hover:bg-black/80" @click="goShop">立即续费 <ArrowRight class="ml-1 inline" :size="15" /></button></section>
    <button v-else-if="!hasPlan" type="button" class="flex w-full items-center gap-4 rounded-2xl border border-slate-200/80 bg-card px-4 py-5 text-left shadow-sm shadow-black/[0.03] transition hover:shadow-md" @click="goShop"><span class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Package :size="23" /></span><span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">尚未订阅套餐</span><span class="mt-1 block text-sm text-muted-foreground">选购套餐后即可使用加速服务</span></span><ArrowRight :size="20" class="shrink-0 text-muted-foreground" /></button>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="card in [
        { label: t('dashboard.balance'), value: pick(user, ['balance', 'money']) == null ? '—' : pick(user, ['balance', 'money']), note: t('dashboard.availableBalance'), icon: CircleDollarSign },
        { label: t('dashboard.upload'), value: formatBytes(pick(subscribe, ['u', 'upload'])), note: t('dashboard.totalUploaded'), icon: ArrowUpRight },
        { label: t('dashboard.download'), value: formatBytes(pick(subscribe, ['d', 'download'])), note: t('dashboard.totalDownloaded'), icon: ArrowDownRight },
        { label: t('dashboard.expiry'), value: pick(subscribe, ['expired_at', 'expire_at']) ?? '—', note: t('dashboard.currentExpiry'), icon: CalendarClock },
      ]" :key="card.label" class="rounded-xl border bg-card p-5 shadow-sm shadow-black/[0.02]">
        <div class="flex items-center justify-between"><span class="text-sm text-muted-foreground">{{ card.label }}</span><component :is="card.icon" :size="17" class="text-muted-foreground" /></div>
        <div class="mt-4 text-2xl font-semibold tracking-tight">{{ loading ? '…' : card.value }}</div>
        <p class="mt-1 text-xs text-muted-foreground">{{ card.note }}</p>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center justify-between"><div><h2 class="font-semibold tracking-tight">{{ t('dashboard.usage') }}</h2><p class="mt-1 text-xs text-muted-foreground">{{ t('dashboard.quotaDescription') }}</p></div><Database :size="18" class="text-muted-foreground" /></div>
        <div class="mt-6 space-y-4">
          <div class="flex items-center justify-between text-sm"><span class="text-muted-foreground">{{ t('dashboard.usedTraffic') }}</span><span class="font-medium">{{ loading ? '…' : formatUsedTraffic() }}</span></div>
          <div class="h-2 overflow-hidden rounded-full bg-secondary"><div class="h-full rounded-full bg-foreground" :style="{ width: '0%' }"></div></div>
          <div class="flex justify-between text-xs text-muted-foreground"><span>Quota: {{ formatBytes(pick(subscribe, ['transfer_enable', 'total'])) }}</span><span>{{ t('dashboard.trafficDetails') }}</span></div>
        </div>
      </section>
      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2"><Gauge :size="17" class="text-muted-foreground" /><h2 class="font-semibold tracking-tight">{{ t('layout.account') }}</h2></div>
        <div class="mt-5 space-y-3 text-sm">
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">{{ t('common.email') }}</span><span class="truncate font-medium">{{ pick(user, ['email']) ?? '—' }}</span></div>
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">{{ t('dashboard.userId') }}</span><span class="font-mono text-xs">{{ pick(user, ['id', 'uuid']) ?? '—' }}</span></div>
          <div class="flex justify-between gap-3"><span class="text-muted-foreground">{{ t('dashboard.plan') }}</span><span class="font-medium">{{ pick(subscribe, ['plan_name', 'name']) ?? '—' }}</span></div>
        </div>
      </section>
    </div>

    
  </div>
</template>
