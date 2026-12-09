<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import QrcodeVue from 'qrcode.vue'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
const { t, locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
const noticeMarkdown = new MarkdownIt({ html: true, linkify: true, breaks: true })
function renderNoticeContent(value) {
  if (!value) return ''
  return DOMPurify.sanitize(noticeMarkdown.render(String(value)), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  })
}
const router = useRouter()
import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDollarSign, Database, Gauge, RefreshCw, ChevronLeft, ChevronRight, X, ArrowRight, Package, BookOpen, ShoppingBag, Headset } from 'lucide-vue-next'
import { getSubscribe, getUserInfo, getUserStats, getNotices, getUserConfig } from '@/api/dashboard'
import { fetchPlanById, submitOrder } from '@/api/shop'
import { fetchOrderList } from '@/api/orderlist'
import { fetchTicketList } from '@/api/ticket'
import { appConfig } from '@/config'

const loading = ref(true)
const error = ref('')
const user = ref(null)
const subscribe = ref(null)
const currentPlan = ref(null)
const stats = ref(null)
const pendingOrderCount = ref(null)
const processingTicketCount = ref(null)
const notices = ref([])
const siteConfig = ref(null)
const resetConfirmOpen = ref(false)
const resetSubmitting = ref(false)
const subscriptionDialogOpen = ref(false)
const subscriptionTab = ref('IOS')
const subscriptionCopied = ref(false)
const subscriptionQrVisible = ref(false)

const activeNoticeIndex = ref(0)
const noticeDialogOpen = ref(false)
const selectedNotice = ref(null)
const activeNotice = computed(() => notices.value[activeNoticeIndex.value] || null)
const hasPlan = computed(() => { const id = pick(subscribe.value, ['plan_id', 'planId']); const name = pick(subscribe.value, ['plan_name', 'name']); return (id !== null && Number(id) > 0) || Boolean(name) })
const planExpired = computed(() => { if (!hasPlan.value) return false; const raw = pick(subscribe.value, ['expired_at', 'expire_at']); if (raw === null || raw === '') return false; let ts = Number(raw); if (!Number.isFinite(ts)) ts = new Date(raw).getTime() / 1000; else if (ts > 1e12) ts /= 1000; return Number.isFinite(ts) && ts > 0 && ts * 1000 < Date.now() })
const planName = computed(() => {
  const nested = pick(subscribe.value, ['plan', 'plan_info'])
  return pick(subscribe.value, ['plan_name', 'name'])
    || pick(nested, ['name', 'plan_name', 'title'])
    || pick(currentPlan.value, ['name', 'plan_name', 'title'])
    || tr('套餐', 'Plan')
})
function timestamp(value) {
  if (value === null || value === undefined || value === '') return null
  let ts = Number(value)
  if (!Number.isFinite(ts)) ts = new Date(value).getTime() / 1000
  else if (ts > 1e12) ts /= 1000
  return Number.isFinite(ts) && ts > 0 ? ts : null
}
function formatPlanDate(value) {
  const ts = timestamp(value)
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0')
}
const expiryDays = computed(() => {
  const ts = timestamp(pick(subscribe.value, ['expired_at', 'expire_at']))
  return ts ? Math.max(0, Math.ceil((ts * 1000 - Date.now()) / 86400000)) : null
})
const usedTraffic = computed(() => {
  const up = Number(pick(subscribe.value, ['u', 'upload']) || 0)
  const down = Number(pick(subscribe.value, ['d', 'download']) || 0)
  return formatBytes(up + down)
})
function formatTrafficGB(value) {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  return Number.isFinite(n) ? (n / (1024 ** 3)).toFixed(2) + ' GB' : String(value)
}
const totalTraffic = computed(() => formatTrafficGB(pick(subscribe.value, ['transfer_enable', 'traffic_limit', 'total_traffic'])))
const trafficPercent = computed(() => {
  const total = Number(pick(subscribe.value, ['transfer_enable', 'traffic_limit', 'total_traffic']))
  const up = Number(pick(subscribe.value, ['u', 'upload']) || 0)
  const down = Number(pick(subscribe.value, ['d', 'download']) || 0)
  if (!Number.isFinite(total) || total <= 0) return 0
  return Math.min(100, Math.max(0, (up + down) / total * 100))
})
const remainingTrafficPercent = computed(() => Math.max(0, 100 - trafficPercent.value))
const showResetTrafficButton = computed(() => {
  if (!appConfig.enableResetTraffic) return false
  if (appConfig.resetTrafficDisplayMode === 'always') return true
  if (appConfig.resetTrafficDisplayMode === 'depleted') return remainingTrafficPercent.value <= 0
  return remainingTrafficPercent.value < appConfig.lowTrafficThreshold
})
const resetMethod = computed(() => {
  const planInfo = pick(subscribe.value, ['plan', 'plan_info'])
  return pick(subscribe.value, ['reset_traffic_method'])
    ?? pick(planInfo, ['reset_traffic_method'])
    ?? pick(currentPlan.value, ['reset_traffic_method'])
})
const resetDays = computed(() => {
  // V2Board's reset_day is already the API-calculated number of days until reset,
  // not a calendar day-of-month.
  if (Number(resetMethod.value) === 2) return null
  const apiDays = pick(subscribe.value, ['reset_day', 'traffic_reset_day'])
  if (apiDays !== null && apiDays !== undefined && apiDays !== '') {
    const days = Number(apiDays)
    return Number.isFinite(days) && days >= 0 ? Math.ceil(days) : null
  }
  const direct = timestamp(pick(subscribe.value, ['next_reset_at', 'reset_at', 'traffic_reset_at']))
  if (direct) return Math.max(0, Math.ceil((direct * 1000 - Date.now()) / 86400000))
  return null
})
const resetDescription = computed(() => {
  if (Number(resetMethod.value) === 2) return tr('流量不重置', 'Traffic does not reset')
  if (resetDays.value !== null) return tr(`已用流量将在 ${resetDays.value} 日后重置`, `Used traffic resets in ${resetDays.value} days`)
  return tr('流量重置时间以套餐规则为准', 'Traffic reset timing follows your plan rules')
})
const onlineDevices = computed(() => pick(subscribe.value, ['online_devices', 'online_count', 'device_online']) ?? 0)
const deviceLimit = computed(() => pick(subscribe.value, ['device_limit', 'device_limit_count', 'max_devices']) ?? '∞')
function noticeImage(n) { return pick(n, ['image_url', 'img_url', 'cover_url', 'image', 'cover', 'background', 'banner']) }
function noticeDate(n) { const raw = pick(n, ['created_at', 'published_at', 'updated_at', 'date']); if (raw === null || raw === '') return ''; const numeric = typeof raw === 'number' || /^\d+$/.test(String(raw)); const d = numeric ? new Date(Number(raw) * (Number(raw) > 1e12 ? 1 : 1000)) : new Date(raw); if (Number.isNaN(d.getTime())) return String(raw); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') }
function openNotice(n) { selectedNotice.value = n; noticeDialogOpen.value = true }
function changeNotice(step) { if (notices.value.length) activeNoticeIndex.value = (activeNoticeIndex.value + step + notices.value.length) % notices.value.length }
function goShop() { router.push('/shop') }
const siteLogo = computed(() => {
  const seen = new Set()
  function search(value, key = '') {
    if (typeof value === 'string') return /^https?:\/\//i.test(value) && /(logo|icon)/i.test(key) ? value : ''
    if (!value || typeof value !== 'object' || seen.has(value)) return ''
    seen.add(value)
    for (const [childKey, child] of Object.entries(value)) {
      const found = search(child, childKey)
      if (found) return found
    }
    return ''
  }
  return search(siteConfig.value) || search(user.value) || search(subscribe.value)
})
const qrImageSettings = computed(() => siteLogo.value ? { src: siteLogo.value, width: 44, height: 44, excavate: true } : undefined)
const subscriptionUrl = computed(() => {
  const seen = new Set()
  function search(value, key = '') {
    if (typeof value === 'string') return /^https?:\/\//i.test(value) && /(subscribe|subscription|sub_url|url|link)/i.test(key) ? value : ''
    if (!value || typeof value !== 'object' || seen.has(value)) return ''
    seen.add(value)
    for (const [childKey, child] of Object.entries(value)) {
      const found = search(child, childKey)
      if (found) return found
    }
    return ''
  }
  return search(subscribe.value)
})
const appLogo = (name) => 'https://v2raysocks.com/applogo/?img=' + encodeURIComponent(name)
const clientGroups = {
  IOS: [
    { name: 'Shadowrocket', logo: appLogo('shadowrocket'), scheme: 'shadowrocket://add/sub?url=' },
    { name: 'Quantumult X', logo: appLogo('quantumultx'), scheme: 'quantumult-x://add-resource?remote-resource=' },
    { name: 'Surge', logo: appLogo('surge'), scheme: 'surge:///install-config?url=' },
    { name: 'Loon', logo: appLogo('loon'), scheme: 'loon://import?sub=' },
  ],
  Android: [
    { name: 'Clash For Android', logo: appLogo('clashforandroid'), scheme: 'clash://install-config?url=' },
    { name: 'Clash Meta', logo: appLogo('clashmeta'), scheme: 'clash://install-config?url=' },
    { name: 'FlClash', logo: 'https://icon.103516.xyz/App/FlClash.png', scheme: 'flclash://install-config?url=' },
  ],
  MacOS: [
    { name: 'ClashX', logo: 'https://icon.103516.xyz/App/ClashX-01.png', scheme: 'clashx://install-config?url=' },
    { name: 'FlClash', logo: 'https://icon.103516.xyz/App/FlClash.png', scheme: 'flclash://install-config?url=' },
    { name: 'Shadowrocket', logo: appLogo('shadowrocket'), scheme: 'shadowrocket://add/sub?url=' },
    { name: 'Surge', logo: appLogo('surge'), scheme: 'surge:///install-config?url=' },
  ],
  Windows: [
    { name: 'FlClash', logo: 'https://icon.103516.xyz/App/FlClash.png', scheme: 'flclash://install-config?url=' },
    { name: 'Clash For Windows', logo: appLogo('clashforwindows'), scheme: 'clash://install-config?url=' },
    { name: 'ClashVerge', logo: appLogo('clashverge'), scheme: 'clash-verge://install-config?url=' },
  ],
}
function openSubscriptionDialog() { subscriptionTab.value = 'IOS'; subscriptionCopied.value = false; subscriptionQrVisible.value = false; subscriptionDialogOpen.value = true }
async function copySubscriptionUrl() {
  if (!subscriptionUrl.value) return
  try { await navigator.clipboard.writeText(subscriptionUrl.value); subscriptionCopied.value = true }
  catch { error.value = tr('复制订阅链接失败，请检查浏览器剪贴板权限。', 'Failed to copy subscription link. Check browser clipboard permissions.') }
}
function importToClient(client) {
  if (!subscriptionUrl.value) { error.value = tr('暂未获取到订阅链接，请刷新页面后重试。', 'Subscription link is not available yet. Refresh and try again.'); return }
  window.location.href = client.scheme + encodeURIComponent(subscriptionUrl.value)
}
function findResetPeriod(plan) {
  if (!plan || typeof plan !== 'object') return ''
  const explicit = plan.periods || plan.prices
  if (Array.isArray(explicit)) {
    const option = explicit.find(item => {
      const value = pick(item, ['period', 'key', 'value', 'type'])
      const label = pick(item, ['label', 'name', 'title'])
      return /(reset|重置)/i.test(String(value ?? '')) || /(reset|重置)/i.test(String(label ?? ''))
    })
    return option ? pick(option, ['period', 'key', 'value', 'type']) : ''
  }
  const key = Object.keys(plan).find(name => /(reset|重置)/i.test(name) && /price$|reset/i.test(name) && plan[name] !== null && plan[name] !== undefined && plan[name] !== '')
  return key || ''
}
function unwrapOrder(value) {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
async function confirmTrafficReset() {
  const planId = pick(subscribe.value, ['plan_id', 'planId'])
  const period = findResetPeriod(currentPlan.value)
  if (!planId || !period) {
    error.value = tr('当前套餐未返回可用的流量重置包选项，暂时无法创建订单。', 'No traffic reset package is available for the current plan.')
    resetConfirmOpen.value = false
    return
  }
  resetSubmitting.value = true
  error.value = ''
  try {
    const result = unwrapOrder(await submitOrder({ plan_id: planId, period }))
    const tradeNo = typeof result === 'string' ? result : pick(result, ['trade_no', 'tradeNo', 'order_no'])
    if (!tradeNo) throw new Error(tr('订单创建成功，但未获取到订单号。', 'Order created, but no order number was returned.'))
    resetConfirmOpen.value = false
    await router.push({ name: 'OrderDetail', params: { tradeNo: String(tradeNo) }, query: { planId: String(planId), period: String(period) } })
  } catch (e) {
    error.value = e?.message || tr('创建流量重置包订单失败，请稍后重试。', 'Failed to create traffic reset order. Please try again.')
  } finally {
    resetSubmitting.value = false
  }
}
function goRenew() {
  const planId = pick(subscribe.value, ['plan_id', 'planId'])
  if (planId !== null && String(planId).trim() !== '') {
    router.push(`/shop/${encodeURIComponent(String(planId))}`)
    return
  }
  router.push('/shop')
}

function unwrapList(value, keys = ['list', 'orders', 'items', 'records', 'tickets']) {
  let data = value
  for (let i = 0; i < 5; i += 1) {
    if (data && typeof data === 'object' && !Array.isArray(data) && data.data !== undefined) data = data.data
    else break
  }
  if (Array.isArray(data)) return data
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key]
  return []
}
function isPendingOrder(order) {
  const raw = pick(order, ['status', 'status_text', 'state'], '')
  if (String(raw) === '0') return true
  return /pending|unpaid|待支付|待付款|未支付/i.test(String(raw))
}
function isProcessingTicket(ticket) {
  const raw = pick(ticket, ['status', 'ticket_status'], '')
  if (String(raw) === '0') return true
  return /open|pending|处理中|待处理|进行中/i.test(String(raw))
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
    const results = await Promise.allSettled([getUserInfo(), getSubscribe(), getUserStats(), getNotices(), getUserConfig(), fetchOrderList(), fetchTicketList()])
    if (results[0].status === 'fulfilled') user.value = results[0].value?.data || results[0].value
    if (results[1].status === 'fulfilled') {
      subscribe.value = results[1].value?.data || results[1].value
      currentPlan.value = null
      const planId = pick(subscribe.value, ['plan_id', 'planId'])
      if (planId !== null && String(planId).trim() !== '') {
        try {
          const planResponse = await fetchPlanById(planId)
          let planData = planResponse?.data || planResponse
          for (let i = 0; i < 3 && planData?.data !== undefined; i += 1) planData = planData.data
          currentPlan.value = Array.isArray(planData) ? planData[0] : (planData?.plan || planData?.item || planData)
        } catch {
          currentPlan.value = null
        }
      }
    }
    if (results[2].status === 'fulfilled') stats.value = results[2].value?.data || results[2].value
    if (results[3].status === 'fulfilled') {
      const data = results[3].value?.data || results[3].value
      notices.value = Array.isArray(data) ? data : (data?.data || data?.list || [])
      activeNoticeIndex.value = 0
    }
    if (results[4].status === 'fulfilled') siteConfig.value = results[4].value?.data || results[4].value
    if (results[5].status === 'fulfilled') pendingOrderCount.value = unwrapList(results[5].value, ['list', 'orders', 'items', 'data']).filter(isPendingOrder).length
    if (results[6].status === 'fulfilled') processingTicketCount.value = unwrapList(results[6].value, ['list', 'tickets', 'items', 'records']).filter(isProcessingTicket).length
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
  <Teleport to="body">
    <div v-if="subscriptionDialogOpen" class="fixed inset-0 z-[135] flex items-center justify-center bg-black/50 px-4 py-6" @click.self="subscriptionDialogOpen = false">
      <section class="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl sm:p-6">
        <div class="flex items-center justify-between gap-3"><h2 class="text-lg font-semibold text-foreground">{{ tr('订阅配置', 'Subscription settings') }}</h2><button type="button" class="rounded-lg p-2 text-muted-foreground hover:bg-secondary"  :aria-label="tr('关闭', 'Close')" @click="subscriptionDialogOpen = false"><X :size="18" /></button></div>
        <div class="mt-4 grid grid-cols-2 gap-2">
          <button type="button" class="h-10 rounded-lg border text-sm font-semibold transition hover:bg-secondary/60 disabled:opacity-50" :disabled="!subscriptionUrl" @click="copySubscriptionUrl">{{ subscriptionCopied ? tr('已复制订阅链接', 'Subscription link copied') : tr('复制订阅链接', 'Copy subscription link') }}</button>
          <button type="button" class="h-10 rounded-lg border text-sm font-semibold transition" :class="subscriptionQrVisible ? 'border-foreground bg-secondary' : 'hover:bg-secondary/60'" @click="subscriptionQrVisible = !subscriptionQrVisible">{{ tr('扫描二维码订阅', 'Subscribe via QR code') }}</button>
        </div>
        
        <div class="mt-5"><h3 class="mb-3 text-sm font-semibold text-foreground">{{ tr('选择客户端', 'Choose a client') }}</h3><div class="grid grid-cols-4 gap-2"><button v-for="tab in ['IOS', 'Android', 'MacOS', 'Windows']" :key="tab" type="button" class="h-9 rounded-lg border text-xs font-semibold transition" :class="subscriptionTab === tab ? 'border-foreground bg-secondary' : 'hover:bg-secondary/60'" @click="subscriptionTab = tab">{{ tab }}</button></div>
          <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"><button v-for="client in clientGroups[subscriptionTab]" :key="client.name" type="button" class="flex min-h-14 items-center gap-3 rounded-xl border bg-background px-3 py-2 text-left transition hover:bg-secondary/60" @click="importToClient(client)"><img :src="client.logo" :alt="client.name + ' Logo'" class="size-10 shrink-0 rounded-xl object-contain" loading="lazy" /><span class="text-sm font-medium">{{ tr('导入到', 'Import to') }} {{ client.name }}</span></button></div>
        </div>
      </section>
    </div>
    <div v-if="subscriptionQrVisible" class="fixed inset-0 z-[145] flex items-center justify-center bg-black/55 px-4 py-6" @click.self="subscriptionQrVisible = false">
      <section class="relative w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-2xl">
        <button type="button" class="absolute right-3 top-3 rounded-lg p-2 text-muted-foreground hover:bg-secondary"  :aria-label="tr('关闭二维码', 'Close QR code')" @click="subscriptionQrVisible = false"><X :size="18" /></button>
        <h3 class="pr-6 text-base font-semibold text-foreground">{{ tr('扫描二维码订阅', 'Subscribe via QR code') }}</h3>
        <div v-if="subscriptionUrl" class="mx-auto mt-5 inline-flex rounded-xl bg-white p-3">
          <QrcodeVue :value="subscriptionUrl" :size="220" level="H" :image-settings="qrImageSettings" />
        </div>
        <p v-else class="mt-6 text-sm text-muted-foreground">{{ tr('暂未获取到订阅链接', 'Subscription link is not available') }}</p>
        <p class="mt-4 text-sm text-muted-foreground">{{ tr('使用支持扫码的客户端进行订阅', 'Scan with a compatible client to subscribe') }}</p>
      </section>
    </div>
  </Teleport>
  <Teleport to="body">
    <div v-if="resetConfirmOpen" class="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 px-4 py-6" @click.self="resetConfirmOpen = false">
      <section class="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl">
        <h2 class="text-lg font-semibold text-foreground">{{ tr('确定重置当前已用流量？', 'Reset your currently used traffic?') }}</h2>
        <p class="mt-3 text-sm leading-6 text-muted-foreground">{{ tr('点击「确定」将会跳转到收银台，支付订单后系统将会清空您当月已使用流量。并不会添加有效期', 'Selecting Confirm will take you to checkout. After payment, the system clears your traffic usage for this month. No subscription time will be added.') }}</p>
        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="h-10 rounded-lg border px-5 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="resetSubmitting" @click="resetConfirmOpen = false">{{ tr('取消', 'Cancel') }}</button>
          <button type="button" class="h-10 rounded-lg bg-foreground px-5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50" :disabled="resetSubmitting" @click="confirmTrafficReset">{{ resetSubmitting ? tr('处理中…', 'Processing…') : tr('确认', 'Confirm') }}</button>
        </div>
      </section>
    </div>
  </Teleport>
  <div v-if="loading" class="space-y-6"  :aria-label="tr('正在加载仪表盘', 'Loading dashboard')">
    <section class="min-h-[248px] animate-pulse rounded-2xl bg-secondary/70" />
    <section class="space-y-3">
      <div class="h-5 w-28 animate-pulse rounded bg-secondary/70" />
      <div class="h-40 animate-pulse rounded-2xl bg-secondary/70" />
    </section>
    <section class="grid gap-3 sm:grid-cols-3">
      <div v-for="n in 3" :key="'dashboard-action-loading-' + n" class="min-h-[112px] animate-pulse rounded-2xl bg-secondary/70" />
    </section>
  </div>
  <div v-else class="space-y-7">
    <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>
    <section v-if="notices.length > 0" class="relative flex min-h-[248px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-cover bg-center text-white shadow-lg shadow-black/10" :style="{ backgroundImage: 'linear-gradient(180deg,rgba(8,12,20,.48) 0%,rgba(8,12,20,.18) 42%,rgba(8,12,20,.72) 100%),url(' + JSON.stringify(noticeImage(activeNotice) || '/images/background.jpg') + ')' }">
      <div class="relative z-10 flex items-center justify-between gap-3 px-5 pt-4">
        <h2 class="text-sm font-semibold tracking-wide drop-shadow">{{ tr('网站公告', 'Announcements') }}</h2>
        <span v-if="notices.length" class="rounded-full border border-white/25 bg-black/20 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">{{ tr(`第 ${activeNoticeIndex + 1} 条，共 ${notices.length} 条`, `${activeNoticeIndex + 1} of ${notices.length}`) }}</span>
      </div>
      <div v-if="loading" class="relative z-10 flex flex-1 items-center justify-center px-5 py-8 text-sm text-white/85">{{ t('common.loading') }}</div>
      <div v-else-if="!notices.length" class="relative z-10 flex flex-1 items-center justify-center px-5 py-8 text-sm text-white/85">{{ t('dashboard.noAnnouncements') }}</div>
      <template v-else>
        <button type="button" class="relative z-10 flex min-h-36 flex-1 flex-col items-start justify-end px-5 pb-5 pt-8 text-left text-white outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80" @click="openNotice(activeNotice)">
          <span class="block max-w-full text-left text-xl font-bold leading-snug tracking-tight drop-shadow-lg">{{ activeNotice?.title || activeNotice?.subject || t('dashboard.announcement') }}</span>
          <span v-if="noticeDate(activeNotice)" class="mt-2 block text-sm font-medium text-white/85 drop-shadow">{{ noticeDate(activeNotice) }}</span>
        </button>
        <div class="relative z-10 flex items-center justify-between gap-3 border-t border-white/15 bg-black/10 px-4 py-3 backdrop-blur-[2px]">
          <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-4 text-sm font-medium text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 active:scale-[.98]" @click="changeNotice(-1)"><ChevronLeft :size="16" />{{ tr('上一条', 'Previous') }}</button>
          <button type="button" class="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-4 text-sm font-medium text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 active:scale-[.98]" @click="changeNotice(1)">{{ tr('下一条', 'Next') }}<ChevronRight :size="16" /></button>
        </div>
      </template>
    </section>
    <section v-if="(pendingOrderCount !== null && pendingOrderCount > 0) || (processingTicketCount !== null && processingTicketCount > 0)" class="space-y-2 rounded-2xl border border-slate-200/70 bg-white p-2 dark:border-white/10 dark:bg-white/[0.04]">
      <button v-if="processingTicketCount !== null && processingTicketCount > 0" type="button" class="flex w-full items-center justify-between gap-3 rounded-xl bg-sky-50 px-4 py-3 text-left text-sky-800 transition hover:bg-sky-100 dark:bg-sky-950/45 dark:text-sky-200 dark:hover:bg-sky-900/55" @click="router.push('/tickets')">
        <span class="min-w-0 text-sm font-medium">{{ tr('您有', 'You have') }} <strong class="font-bold tabular-nums">{{ processingTicketCount }}</strong> {{ tr('个处理中工单', 'open support tickets') }}</span>
        <span class="shrink-0 text-sm font-medium underline underline-offset-4">{{ tr('查看详情', 'View details') }}</span>
      </button>
      <button v-if="pendingOrderCount !== null && pendingOrderCount > 0" type="button" class="flex w-full items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-left text-amber-800 transition hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/50" @click="router.push('/orders')">
        <span class="min-w-0 text-sm font-medium">{{ tr('您有', 'You have') }} <strong class="font-bold tabular-nums">{{ pendingOrderCount }}</strong> {{ tr('笔待支付订单', 'pending orders') }}</span>
        <span class="shrink-0 text-sm font-medium underline underline-offset-4">{{ tr('查看详情', 'View details') }}</span>
      </button>
    </section>
    <template v-if="planExpired">
      <section class="flex min-h-48 flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-black px-6 py-8 text-center text-white shadow-sm">
        <h2 class="text-2xl font-bold tracking-tight">{{ tr('套餐已过期', 'Plan expired') }}</h2>
        <p class="mt-2 text-sm text-white/75">{{ tr('请先续费后再使用流量与订阅功能', 'Renew your plan to use traffic and subscription features') }}</p>
        <button type="button" class="mt-6 rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-orange-400 shadow-lg ring-1 ring-white/10 transition hover:bg-black/80" @click="goRenew">{{ tr('立即续费', 'Renew now') }} <ArrowRight class="ml-1 inline" :size="15" /></button>
      </section>
      <div class="grid gap-3 sm:grid-cols-3">
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/docs')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><BookOpen :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('查看教程', 'View tutorial') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr(`学习如何使用${appConfig.siteName}`, `Learn how to use ${appConfig.siteName}`) }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goRenew">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShoppingBag :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('续费订阅', 'Renew subscription') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('对您当前的订阅进行续费', 'Renew your current subscription') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/tickets')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Headset :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('遇到问题', 'Need help?') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('通过工单与我们取得联系', 'Contact us through a support ticket') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
      </div>
    </template>
    <template v-else-if="hasPlan">
      <section class="rounded-2xl border border-slate-200/80 bg-card p-5 shadow-sm shadow-black/[0.03] sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-xs font-medium tracking-wide text-muted-foreground">{{ tr('我的订阅', 'My subscription') }}</p>
            <h2 class="mt-1 text-xl font-bold tracking-tight text-foreground">{{ planName }}</h2>
            <p class="mt-1 text-sm leading-6 text-muted-foreground">
              {{ tr('于', 'Expires on') }} {{ formatPlanDate(pick(subscribe, ['expired_at', 'expire_at'])) }}<span v-if="expiryDays !== null">{{ tr('，距离到期还有 ', ', ') }}{{ expiryDays }} {{ tr('天', 'days remaining') }}</span>。<span>{{ resetDescription }}</span>
            </p>
          </div>
        </div>
        <div class="mt-6">
          <div class="mb-3 flex flex-wrap gap-2">
            <button type="button" class="inline-flex h-9 items-center justify-center rounded-lg bg-foreground px-4 text-sm font-semibold text-background transition hover:opacity-90" @click="openSubscriptionDialog">{{ tr('一键订阅', 'Subscribe') }}</button>
            <button v-if="showResetTrafficButton" type="button" class="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-background px-4 text-sm font-semibold text-foreground transition hover:bg-secondary" @click="resetConfirmOpen = true">{{ tr('购买流量重置包', 'Buy traffic reset package') }}</button>
          </div>
          <div class="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div class="h-full rounded-full bg-slate-900 transition-all dark:bg-slate-100" :style="{ width: trafficPercent + '%' }"></div>
          </div>
          <div class="mt-3 flex items-center justify-between gap-3 text-sm">
            <span class="font-semibold tabular-nums text-foreground">{{ tr('已用', 'Used') }} {{ usedTraffic }}</span>
            <span class="font-semibold tabular-nums text-foreground">{{ tr('总可用', 'Total') }} {{ totalTraffic }}</span>
          </div>
        </div>
      </section>
      <div class="grid gap-3 sm:grid-cols-3">
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/docs')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><BookOpen :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('查看教程', 'View tutorial') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr(`学习如何使用${appConfig.siteName}`, `Learn how to use ${appConfig.siteName}`) }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goShop">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShoppingBag :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('续费订阅', 'Renew subscription') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('对您当前的订阅进行续费', 'Renew your current subscription') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/tickets')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Headset :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('遇到问题', 'Need help?') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('通过工单与我们取得联系', 'Contact us through a support ticket') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
      </div>
    </template>
    <template v-else-if="!hasPlan">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goShop">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Package :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('尚未订阅套餐', 'No active plan') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('选购套餐后即可使用加速服务', 'Choose a plan to start using the service') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/docs')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><BookOpen :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('查看教程', 'View tutorial') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr(`学习如何使用${appConfig.siteName}`, `Learn how to use ${appConfig.siteName}`) }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="goShop">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShoppingBag :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('购买订阅', 'Purchase subscription') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('购买新的订阅', 'Purchase a new subscription') }}</span></span>
          <ArrowRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
        <button type="button" class="flex min-h-[112px] w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-card px-4 py-4 text-left shadow-sm shadow-black/[0.03] transition hover:border-slate-300 hover:shadow-md" @click="router.push('/tickets')">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Headset :size="20" /></span>
          <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ tr('遇到问题', 'Need help?') }}</span><span class="mt-1 block text-xs leading-5 text-muted-foreground">{{ tr('通过工单与我们取得联系', 'Contact us through a support ticket') }}</span></span>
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
          <button type="button" class="rounded-full p-1.5 text-muted-foreground hover:bg-secondary"  :aria-label="tr('关闭公告', 'Close announcement')" @click="noticeDialogOpen = false"><X :size="20" /></button>
        </header>
        <div class="max-h-[calc(85dvh-4rem)] overflow-y-auto px-5 py-5">
          <div class="break-words text-sm leading-7 text-foreground [&_h1]:mb-3 [&_h1]:mt-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_p]:my-2 [&_a]:text-primary [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2 [&_td]:border [&_td]:border-border [&_td]:p-2 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg" v-html="renderNoticeContent(selectedNotice.content || selectedNotice.message || selectedNotice.body || '')"></div>
        </div>
      </section>
    </div>
  </Teleport>
</template>
