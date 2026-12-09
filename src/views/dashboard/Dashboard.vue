<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
const { t } = useI18n()
const router = useRouter()
import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDollarSign, Database, Gauge, RefreshCw, ChevronLeft, ChevronRight, X, ArrowRight, Package, BookOpen, ShoppingBag, Headset } from 'lucide-vue-next'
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
function noticeDate(n) { const raw = pick(n, ['created_at', 'published_at', 'updated_at', 'date']); if (raw === null || raw === '') return ''; const numeric = typeof raw === 'number' || /^\d+$/.test(String(raw)); const d = numeric ? new Date(Number(raw) * (Number(raw) > 1e12 ? 1 : 1000)) : new Date(raw); if (Number.isNaN(d.getTime())) return String(raw); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') }
function openNotice(n) { selectedNotice.value = n; noticeDialogOpen.value = true }
function changeNotice(step) { if (notices.value.length) activeNoticeIndex.value = (activeNoticeIndex.value + step + notices.value.length) % notices.value.length }
function goShop() { router.push('/shop') }
function goRenew() {
  const planId = pick(subscribe.value, ['plan_id', 'planId'])
  if (planId !== null && String(planId).trim() !== '') {
    router.push(`/shop/${encodeURIComponent(String(planId))}`)
    return
  }
  router.push('/shop')
}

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
    <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>
    <section class="relative flex min-h-[248px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-cover bg-center text-white shadow-lg shadow-black/10" :style="noticeImage(activeNotice) ? { backgroundImage: 'linear-gradient(180deg,rgba(8,12,20,.48) 0%,rgba(8,12,20,.18) 42%,rgba(8,12,20,.72) 100%),url(' + JSON.stringify(noticeImage(activeNotice)) + ')' } : { backgroundImage: 'linear-gradient(135deg,#202938,#475569)' }">
      <div class="relative z-10 flex items-center justify-between gap-3 px-5 pt-4">
        <h2 class="text-sm font-semibold tracking-wide drop-shadow">网站公告</h2>
        <span v-if="notices.length" class="rounded-full border border-white/25 bg-black/20 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">第 {{ activeNoticeIndex + 1 }} 条，共 {{ notices.length }} 条</span>
      </div>
      <div v-if="loading" class="relative z-10 flex flex-1 items-center justify-center px-5 py-8 text-sm text-white/85">{{ t('common.loading') }}</div>
      <div v-else-if="!notices.length" class="relative z-10 flex flex-1 items-center justify-center px-5 py-8 text-sm text-white/85">{{ t('dashboard.noAnnouncements') }}</div>
      <template v-else>
        <button type="button" class="relative z-10 flex min-h-36 flex-1 flex-col items-start justify-end px-5 pb-5 pt-8 text-left text-white outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80" @click="openNotice(activeNotice)">
          <span class="block max-w-full text-left text-xl font-bold leading-snug tracking-tight drop-shadow-lg">{{ activeNotice?.title || activeNotice?.subject || t('dashboard.announcement') }}</span>
          <span v-if="noticeDate(activeNotice)" class="mt-2 block text-sm font-medium text-white/85 drop-shadow">{{ noticeDate(activeNotice) }}</span>
        </button>
        <div class="relative z-10 flex items-center justify-between gap-3 border-t border-white/15 bg-black/10 px-4 py-3 backdrop-blur-[2px]">
          <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-4 text-sm font-medium text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 active:scale-[.98]" @click="changeNotice(-1)"><ChevronLeft :size="16" />上一条</button>
          <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-4 text-sm font-medium text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 active:scale-[.98]" @click="changeNotice(1)">下一条<ChevronRight :size="16" /></button>
        </div>
      </template>
    </section>
    <template v-if="planExpired">
      <section class="flex min-h-48 flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-black px-6 py-8 text-center text-white shadow-sm">
        <h2 class="text-2xl font-bold tracking-tight">套餐已过期</h2>
        <p class="mt-2 text-sm text-white/75">请先续费后再使用流量与订阅功能</p>
        <button type="button" class="mt-6 rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-orange-400 shadow-lg ring-1 ring-white/10 transition hover:bg-black/80" @click="goRenew">立即续费 <ArrowRight class="ml-1 inline" :size="15" /></button>
      </section>
      <div class="grid gap-3 sm:grid-cols-3">
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/docs')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><BookOpen :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">查看教程</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">学习如何使用机场名字</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goRenew">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShoppingBag :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">续费订阅</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">对您当前的订阅进行续费</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/tickets')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Headset :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">遇到问题</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">通过工单与我们取得联系</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
      </div>
    </template>
    <template v-else-if="!hasPlan">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goShop">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Package :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">尚未订阅套餐</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">选购套餐后即可使用加速服务</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/docs')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><BookOpen :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">查看教程</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">学习如何使用机场名字</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goShop">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShoppingBag :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">购买订阅</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">购买新的订阅</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/tickets')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Headset :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">遇到问题</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">通过工单与我们取得联系</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
      </div>
    </template>
  </div>
  <Teleport to="body">
    <div v-if="noticeDialogOpen && selectedNotice" class="fixed inset-0 z-[160] flex items-center justify-center bg-black/50 p-4" @click.self="noticeDialogOpen = false">
      <section class="max-h-[85dvh] w-full max-w-xl overflow-hidden rounded-2xl bg-background shadow-2xl">
        <header class="flex items-center justify-between border-b px-5 py-4">
          <h2 class="pr-4 font-semibold">{{ selectedNotice.title || selectedNotice.subject || t('dashboard.announcement') }}</h2>
          <button type="button" class="rounded-full p-1.5 text-muted-foreground hover:bg-secondary" aria-label="关闭公告" @click="noticeDialogOpen = false"><X :size="20" /></button>
        </header>
        <div class="max-h-[calc(85dvh-4rem)] overflow-y-auto px-5 py-5">
          <p v-if="noticeDate(selectedNotice)" class="mb-4 text-xs text-muted-foreground">{{ noticeDate(selectedNotice) }}</p>
          <div class="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">{{ selectedNotice.content || selectedNotice.message || selectedNotice.body || '' }}</div>
        </div>
      </section>
    </div>
  </Teleport>
</template>
