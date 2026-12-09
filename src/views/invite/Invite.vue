<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
const { t, locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
import { AlertCircle, ArrowLeft, ArrowRight, Copy, Gift, LoaderCircle, RefreshCw, Share2, Wallet, ArrowLeftRight } from 'lucide-vue-next'
import QrcodeVue from 'qrcode.vue'
import { getInviteData, getInviteDetails, getCommissionConfig, generateInviteCode, transferCommission, withdrawCommission } from '@/api/invite'

const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const inviteData = ref(null)
const commissionConfig = ref(null)
const details = ref([])
const page = ref(1)
const pageSize = 10
const hasMore = ref(false)
const transferAmount = ref('')
const withdrawAmount = ref('')
const withdrawAccount = ref('')
const withdrawMethod = ref('')
const showTransferForm = ref(false)
const showTransferModal = ref(false)
const showQrModal = ref(false)
const activeInviteCode = ref('')
const qrImage = ref('')
const qrCanvasHost = ref(null)
const showWithdrawForm = ref(false)

function unwrap(value) {
  let current = value
  for (let i = 0; i < 5; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function pick(object, keys, fallback = undefined) {
  for (const key of keys) if (object?.[key] !== undefined && object?.[key] !== null && object[key] !== '') return object[key]
  return fallback
}
function extractList(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['list', 'data', 'records', 'items', 'details']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
function label(key) {
  const labels = {
    invite_code: t('invite.code'), code: t('invite.code'), invite_url: t('invite.link'), url: t('invite.link'),
    commission_rate: t('invite.commissionRate'), rate: t('invite.commissionRate'), total_commission: t('invite.totalCommission'),
    pending_commission: t('invite.pendingCommission'), available_commission: t('invite.availableCommission'),
    commission: t('invite.commission'), balance: t('invite.commissionBalance'), invited_count: t('invite.invitedUsers'),
    user_count: t('invite.invitedUsers'), click_count: t('invite.clicks'), register_count: t('invite.registrations'),
    order_count: t('invite.orders'), withdraw_amount: t('invite.withdrawAmount'), transfer_amount: t('invite.transferAmount'),
    created_at: t('invite.createdAt'), amount: t('invite.amount'), status: t('invite.status'), email: t('invite.user'),
  }
  return labels[String(key).toLowerCase()] || String(key).replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
function display(key, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (/(time|date|created_at)$/i.test(key)) {
    const d = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : value)
    if (!Number.isNaN(d.getTime())) return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  }
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no')
  return String(value)
}
const data = computed(() => unwrap(inviteData.value) || {})
const config = computed(() => unwrap(commissionConfig.value) || {})
const withdrawalEnabled = computed(() => {
  const value = config.value?.withdraw_close
  return !(value === 1 || value === '1' || value === true)
})
const withdrawMethods = computed(() => {
  const source = pick(config.value, ['withdraw_methods'], [])
  if (!Array.isArray(source)) return []
  return source.map(item => {
    if (typeof item === 'string' || typeof item === 'number') {
      const value = String(item)
      const labels = { usdt: 'USDT', alipay: tr('支付宝', 'Alipay'), wechat: tr('微信', 'WeChat'), paypal: 'PayPal' }
      return { value, label: labels[value.toLowerCase()] || value.toUpperCase() }
    }
    if (item && typeof item === 'object') {
      const value = pick(item, ['value', 'key', 'method', 'type', 'code'], '')
      if (!value) return null
      return { value: String(value), label: String(pick(item, ['label', 'name', 'title'], value)) }
    }
    return null
  }).filter(Boolean)
})
watch(withdrawMethods, methods => {
  if (!methods.some(item => item.value === withdrawMethod.value)) {
    withdrawMethod.value = methods[0]?.value || ''
  }
}, { immediate: true })

const inviteOverview = computed(() => {
  const stat = Array.isArray(data.value?.stat) ? data.value.stat : null
  const all = { ...config.value, ...data.value }
  const get = (keys, index) => {
    const value = pick(all, keys, stat && stat[index] !== undefined ? stat[index] : 0)
    return value
  }
  const money = value => `¥${(Number(value || 0) / 100).toFixed(2)}`
  return [
    { key: 'invited', label: t('invite.invitedUsers'), value: display('invited_count', get(['invited_count', 'user_count', 'invite_count'], 0)) },
    { key: 'rate', label: t('invite.commissionRate'), value: `${get(['commission_rate', 'rate'], 3)}%` },
    { key: 'available', label: t('invite.availableCommission'), value: money(get(['available_commission', 'commission_balance', 'balance'], 4)) },
    { key: 'pending', label: t('invite.pendingCommission'), value: money(get(['pending_commission'], 2)) },
  ]
})
const availableCommissionRaw = computed(() => {
  const stat = Array.isArray(data.value?.stat) ? data.value.stat : null
  return pick({ ...config.value, ...data.value }, ['available_commission', 'commission_balance', 'balance'], stat?.[4] ?? 0)
})
const availableCommissionAmount = computed(() => Math.max(0, Number(availableCommissionRaw.value || 0) / 100))
const availableCommissionText = computed(() => `¥${availableCommissionAmount.value.toFixed(2)}`)
function fillAllTransfer() {
  transferAmount.value = availableCommissionAmount.value.toFixed(2)
}
function fillAllWithdrawal() {
  withdrawAmount.value = availableCommissionAmount.value.toFixed(2)
}
const inviteCodes = computed(() => {
  const source = pick(data.value, ['codes', 'invite_codes', 'list'], null)
  const list = Array.isArray(source) ? source : (inviteCode.value ? [{ code: inviteCode.value, created_at: pick(data.value, ['created_at', 'createdAt']) }] : [])
  return list.map(item => ({
    code: pick(item, ['code', 'invite_code', 'inviteCode'], ''),
    createdAt: display('created_at', pick(item, ['created_at', 'createdAt'], '—')),
  })).filter(item => item.code)
})

const inviteCode = computed(() => pick(data.value, ['invite_code', 'code', 'inviteCode'], pick(config.value, ['invite_code', 'code'], data.value?.codes?.[0]?.code)))
const inviteUrl = computed(() => {
  const code = activeInviteCode.value || inviteCode.value || ''
  return code ? `${window.location.origin}/register?code=${encodeURIComponent(code)}` : ''
})
const qrValue = computed(() => inviteUrl.value)
watch([showQrModal, qrValue], async ([visible]) => {
  qrImage.value = ''
  if (!visible) return
  await nextTick()
  await nextTick()
  const canvas = qrCanvasHost.value?.querySelector('canvas')
  if (canvas) qrImage.value = canvas.toDataURL('image/png')
})
function openInviteQr(item) {
  activeInviteCode.value = item.code
  showQrModal.value = true
}
async function copyInviteLink() {
  await copyValue(inviteUrl.value || activeInviteCode.value)
}
const summaryItems = computed(() => {
  const stats = data.value?.stat
  if (Array.isArray(stats)) {
    const rows = [
      ['invited_count', stats[0]],
      ['total_commission', stats[1]],
      ['pending_commission', stats[2]],
      ['commission_rate', stats[3]],
      ['available_commission', stats[4]],
    ]
    return rows.filter(([, value]) => value !== undefined).map(([key, value]) => ({
      key, label: label(key), value: key === 'commission_rate' ? `${value}%` : (key.includes('commission') ? (Number(value) / 100).toFixed(2) : display(key, value)),
    }))
  }
  const preferred = ['click_count', 'invited_count', 'register_count', 'order_count', 'pending_commission', 'available_commission', 'total_commission']
  const all = { ...config.value, ...data.value }
  const keys = preferred.filter(key => all[key] !== undefined)
  return keys.map(key => ({ key, label: label(key), value: display(key, all[key]) }))
})
const extraItems = computed(() => Object.entries(data.value).filter(([key, value]) => !['invite_code', 'code', 'invite_url', 'url', 'invite_link', 'link'].includes(key) && !summaryItems.value.some(item => item.key === key) && (typeof value !== 'object' || value === null)).slice(0, 12))
const pageInfo = computed(() => unwrap(details.value) || {})
const rows = computed(() => extractList(details.value))
const canPrevious = computed(() => page.value > 1)
const canNext = computed(() => hasMore.value)

async function loadAll() {
  loading.value = true
  error.value = ''
  try {
    const [inviteResult, configResult] = await Promise.all([getInviteData(), getCommissionConfig()])
    inviteData.value = inviteResult
    commissionConfig.value = configResult
    await loadDetails(1)
  } catch (e) {
    error.value = e?.message || t('invite.loadError')
  } finally {
    loading.value = false
  }
}
async function loadDetails(nextPage = page.value) {
  const response = await getInviteDetails(nextPage, pageSize)
  details.value = response
  page.value = nextPage
  const data = unwrap(response)
  const total = Number(pick(data, ['total', 'total_count'], NaN))
  const list = extractList(response)
  hasMore.value = Number.isFinite(total) ? nextPage * pageSize < total : list.length >= pageSize
}
async function changePage(nextPage) {
  busy.value = true
  error.value = ''
  try { await loadDetails(nextPage) } catch (e) { error.value = e?.message || t('invite.detailsError') }
  finally { busy.value = false }
}
async function createCode() {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const result = await generateInviteCode()
    inviteData.value = result
    notice.value = t('invite.codeCreated')
    await loadAll()
  } catch (e) { error.value = e?.message || t('invite.codeError') }
  finally { busy.value = false }
}
async function copyValue(value) {
  if (!value) return
  try {
    await navigator.clipboard.writeText(String(value))
    notice.value = t('invite.copied')
  } catch { error.value = t('invite.clipboardError') }
}
async function submitTransfer() {
  const value = Number(transferAmount.value)
  if (!Number.isFinite(value) || value <= 0) { error.value = t('invite.transferInvalid'); return }
  busy.value = true; error.value = ''; notice.value = ''
  try {
    if (value > availableCommissionAmount.value) { error.value = tr('划转金额不能超过可用佣金', 'Transfer amount cannot exceed available commission'); return }
    await transferCommission(value)
    showTransferModal.value = false
    notice.value = t('invite.transferDone')
    transferAmount.value = ''
    await loadAll()
  } catch (e) { error.value = e?.message || t('invite.transferError') }
  finally { busy.value = false }
}
async function submitWithdrawal() {
  const amount = Number(withdrawAmount.value)
  if (!Number.isFinite(amount) || amount <= 0) {
    error.value = tr('请输入有效的提现金额', 'Enter a valid withdrawal amount')
    return
  }
  if (amount > availableCommissionAmount.value) {
    error.value = tr('提现金额不能超过可提现佣金', 'Withdrawal amount exceeds available commission')
    return
  }
  if (Math.round(amount * 100) !== Math.round(availableCommissionAmount.value * 100)) {
    error.value = tr('当前提现接口仅支持全额提现，请点击“全部提现”', 'This withdrawal API only supports full withdrawals. Select “Withdraw all”.')
    return
  }
  if (!withdrawAccount.value.trim() || !withdrawMethod.value || !withdrawMethods.value.some(item => item.value === withdrawMethod.value)) {
    error.value = t('invite.withdrawInvalid')
    return
  }
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await withdrawCommission(withdrawAccount.value.trim(), withdrawMethod.value)
    showWithdrawForm.value = false
    notice.value = t('invite.withdrawDone')
    withdrawAmount.value = ''; withdrawAccount.value = ''; withdrawMethod.value = withdrawMethods.value[0]?.value || ''
    await loadAll()
  } catch (e) { error.value = e?.message || t('invite.withdrawError') }
  finally { busy.value = false }
}
onMounted(loadAll)
</script>

<template>
  <div class="space-y-6">
    <div v-if="loading" class="space-y-6"  :aria-label="tr('正在加载邀请信息', 'Loading invitation information')">
      <section class="grid grid-cols-2 gap-3">
        <div v-for="n in 4" :key="'overview-loading-'+n" class="min-h-[112px] animate-pulse rounded-xl bg-secondary/70" />
      </section>
      <section class="space-y-3">
        <div class="h-12 animate-pulse rounded-full bg-secondary/70" />
        <div class="grid grid-cols-2 gap-3">
          <div class="h-12 animate-pulse rounded-full bg-secondary/70" />
          <div class="h-12 animate-pulse rounded-full bg-secondary/70" />
        </div>
      </section>
      <section class="space-y-3">
        <div class="h-4 w-24 animate-pulse rounded bg-secondary/70" />
        <div class="h-28 animate-pulse rounded-xl bg-secondary/70" />
      </section>
      <section class="space-y-3">
        <div class="h-4 w-24 animate-pulse rounded bg-secondary/70" />
        <div class="h-20 animate-pulse rounded-xl bg-secondary/70" />
      </section>
    </div>
    <template v-else>
    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <section class="grid grid-cols-2 gap-3">
      <template v-if="!loading">
        <div v-for="item in inviteOverview" :key="item.key" class="flex min-h-[112px] flex-col items-center justify-center rounded-xl border border-border/60 bg-card p-4 text-center shadow-sm">
          <p class="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{{ item.value }}</p>
          <p class="mt-2 text-xs text-muted-foreground">{{ item.label }}</p>
        </div>
      </template>
      <template v-else>
        <div v-for="n in 4" :key="'skeleton-'+n" class="min-h-[112px] animate-pulse rounded-xl bg-secondary/70" />
      </template>
    </section>

    <section class="space-y-3">
      <button class="flex h-12 w-full items-center justify-center rounded-full border bg-card text-sm font-semibold text-blue-600 shadow-sm transition-colors hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="createCode">+ {{ t('invite.generate') }}</button>
      <div class="grid grid-cols-2 gap-3">
        <button class="flex h-12 items-center justify-center gap-2 rounded-full border bg-card text-sm font-semibold text-blue-600 shadow-sm transition-colors hover:bg-secondary" @click="showTransferModal = true; showTransferForm = false; showWithdrawForm = false"><ArrowLeftRight :size="17" />{{ t('invite.transfer') }}</button>
        <button v-if="withdrawalEnabled" class="flex h-12 items-center justify-center gap-2 rounded-full border bg-card text-sm font-semibold text-emerald-600 shadow-sm transition-colors hover:bg-secondary" @click="showWithdrawForm = true; showTransferModal = false; showTransferForm = false; fillAllWithdrawal()"><Wallet :size="17" />{{ t('invite.withdraw') }}</button>
      </div>



      
    </section>

    <Teleport to="body">
    <div v-if="showWithdrawForm" class="fixed inset-0 z-[155] flex items-center justify-center bg-black/50 p-4" @click.self="showWithdrawForm = false">
      <form class="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl" @submit.prevent="submitWithdrawal">
        <h2 class="text-center text-lg font-semibold tracking-tight">{{ tr('佣金提现', 'Withdraw commission') }}</h2>
        <div class="mt-5 rounded-xl bg-secondary/50 p-4 text-center">
          <p class="text-xs text-muted-foreground">{{ tr('可提现佣金', 'Available to withdraw') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ availableCommissionText }}</p>
        </div>
        <div class="mt-5 space-y-2">
          <label class="text-sm font-medium">{{ tr('提现方式', 'Withdrawal method') }}</label>
          <div v-if="withdrawMethods.length" class="flex flex-wrap gap-3">
            <button v-for="method in withdrawMethods" :key="method.value" type="button" class="min-w-[112px] flex-1 h-10 rounded-lg border px-3 text-sm font-medium transition-colors" :class="withdrawMethod === method.value ? 'border-blue-600 bg-blue-600/10 text-blue-600' : 'bg-background'" @click="withdrawMethod = method.value">{{ method.label }}</button>
          </div>
          <p v-else class="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">{{ tr('后台尚未配置可用提现方式', 'No withdrawal methods are configured') }}</p>
        </div>
        <div class="mt-4 space-y-2">
          <label for="withdraw-amount" class="text-sm font-medium">{{ tr('提现金额', 'Withdrawal amount') }}</label>
          <div class="flex items-center gap-2 rounded-xl border bg-background px-3">
            <span class="text-sm text-muted-foreground">￥</span>
            <input id="withdraw-amount" v-model="withdrawAmount" type="number" min="0.01" :max="availableCommissionAmount" step="0.01" required  :placeholder="tr('请输入提现金额', 'Enter withdrawal amount')" class="h-12 min-w-0 flex-1 bg-transparent text-base outline-none" />
            <button type="button" class="shrink-0 text-sm font-medium text-blue-600" @click="fillAllWithdrawal">{{ tr('全部提现', 'Withdraw all') }}</button>
          </div>
        </div>
        <div class="mt-4 space-y-2">
          <label for="withdraw-account" class="text-sm font-medium">{{ tr('提现账户', 'Withdrawal account') }}</label>
          <input id="withdraw-account" v-model.trim="withdrawAccount" type="text" required   :placeholder="tr('请输入', 'Enter ') + (withdrawMethods.find(item => item.value === withdrawMethod)?.label || tr('提现', 'withdrawal')) + tr('账户', ' account')" class="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div class="mt-6 grid grid-cols-2 gap-3">
          <button type="button" class="h-11 rounded-full border bg-card text-sm font-medium" :disabled="busy" @click="showWithdrawForm = false">{{ tr('取消', 'Cancel') }}</button>
          <button type="submit" class="h-11 rounded-full bg-blue-600 text-sm font-semibold text-white disabled:opacity-50"  :disabled="busy || availableCommissionAmount <= 0 || !withdrawMethods.length || !withdrawMethod">{{ busy ? t('common.loading') : '确认提现' }}</button>
        </div>
      </form>
    </div>
    </Teleport>


    <Teleport to="body">
    <div v-if="showTransferModal" class="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4" @click.self="showTransferModal = false">
      <form class="w-full max-w-md -translate-y-8 rounded-2xl border bg-card p-6 shadow-2xl" @submit.prevent="submitTransfer">
        <h2 class="text-center text-lg font-semibold tracking-tight">{{ t('invite.transfer') }}</h2>
        <p class="mt-2 text-center text-sm text-muted-foreground">{{ tr('将佣金余额转入账户余额', 'Transfer commission to your account balance') }}</p>
        <p class="mt-1 text-center text-xs text-muted-foreground">{{ tr('划转后仅可用于站内消费，不可提现', 'Transferred funds can only be used for purchases and cannot be withdrawn') }}</p>
        <div class="mt-6 rounded-xl bg-secondary/50 p-4 text-center">
          <p class="text-xs text-muted-foreground">{{ tr('可用佣金', 'Available commission') }}</p>
          <p class="mt-1 text-2xl font-semibold tabular-nums">{{ availableCommissionText }}</p>
        </div>
        <div class="mt-4 flex items-center gap-2 rounded-xl border bg-background px-3">
          <span class="text-sm text-muted-foreground">￥</span>
          <input v-model="transferAmount" type="number" min="0.01" :max="availableCommissionAmount" step="0.01" required  :placeholder="tr('请输入划转金额', 'Enter transfer amount')" class="h-12 min-w-0 flex-1 bg-transparent text-base outline-none" />
          <button type="button" class="shrink-0 text-sm font-medium text-blue-600" @click="fillAllTransfer">{{ tr('全部划转', 'Transfer all') }}</button>
        </div>
        <div class="mt-6 grid grid-cols-2 gap-3">
          <button type="button" class="h-11 rounded-full border bg-card text-sm font-medium" :disabled="busy" @click="showTransferModal = false">{{ tr('取消', 'Cancel') }}</button>
          <button type="submit" class="h-11 rounded-full bg-blue-600 text-sm font-semibold text-white disabled:opacity-50" :disabled="busy || availableCommissionAmount <= 0">{{ busy ? t('common.loading') : '确认' }}</button>
        </div>
      </form>
    </div>
    </Teleport>


    
    <Teleport to="body">
    <div v-if="showQrModal" class="fixed inset-0 z-[160] flex items-center justify-center bg-black/50 p-4" @click.self="showQrModal = false">
      <div class="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-2xl">
        <h2 class="text-lg font-semibold tracking-tight">{{ tr('邀请二维码', 'Invitation QR code') }}</h2>
        <p class="mt-2 text-sm text-muted-foreground">{{ tr('扫码注册 · 邀请码', 'Scan to register · Invite code') }} {{ activeInviteCode }}</p>
        <p class="mt-1 text-xs text-muted-foreground">{{ tr('长按二维码可保存图片', 'Long-press the QR code to save it') }}</p>
        <div ref="qrCanvasHost" class="pointer-events-none fixed -left-[9999px] top-0 opacity-0" aria-hidden="true">
          <QrcodeVue :value="qrValue" :size="240" level="M" render-as="canvas" />
        </div>
        <div class="mx-auto mt-5 flex w-fit items-center justify-center rounded-xl bg-white p-3">
          <img v-if="qrImage" :src="qrImage"  :alt="tr('邀请二维码', 'Invitation QR code')" width="240" height="240" draggable="true" class="block h-[240px] w-[240px] select-auto object-contain" />
          <div v-else class="h-[240px] w-[240px] animate-pulse bg-gray-100" />
        </div>
        <div class="mt-6 grid grid-cols-2 gap-3">
          <button type="button" class="h-11 rounded-full bg-blue-600 text-sm font-semibold text-white" @click="copyInviteLink">{{ tr('复制邀请链接', 'Copy invitation link') }}</button>
          <button type="button" class="h-11 rounded-full border bg-card text-sm font-medium" @click="showQrModal = false">{{ tr('关闭', 'Close') }}</button>
        </div>
      </div>
    </div>
    </Teleport>


    <section class="space-y-3">
      <h2 class="px-1 text-sm font-medium text-muted-foreground">{{ tr('我的邀请码', 'My invitation code') }}</h2>
      <div v-if="loading" class="h-28 animate-pulse rounded-xl bg-secondary/70" />
      <div v-else-if="inviteCodes.length" class="space-y-3">
        <button v-for="(item, index) in inviteCodes" :key="item.code || index" type="button" class="w-full rounded-xl border border-border/60 bg-card p-4 text-left shadow-sm transition-colors hover:bg-secondary/40" @click="openInviteQr(item)">
          <p class="break-all font-mono text-base font-semibold tracking-wide text-foreground">{{ item.code }}</p>
          <p class="mt-2 text-xs text-muted-foreground">{{ t('invite.createdAt') }} {{ item.createdAt }}</p>
          <p class="mt-3 text-xs font-medium text-muted-foreground">{{ tr('点击查看', 'Tap to view') }}</p>
        </button>
      </div>
      <div v-else class="rounded-xl border border-border/60 bg-card p-4 text-sm text-muted-foreground shadow-sm">{{ t('invite.noCodeHint') }}</div>
    </section>

    <section v-if="rows.length || loading" class="space-y-3">
      <h2 class="px-1 text-sm font-medium text-muted-foreground">{{ t('invite.details') }}</h2>
      <div v-if="loading" class="h-20 animate-pulse rounded-xl bg-secondary/70" />
      <div v-else class="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div v-for="(row, index) in rows" :key="row.id ?? row.user_id ?? index" class="grid gap-2 border-b p-4 last:border-0 sm:grid-cols-2">
          <div v-for="([key, value]) in Object.entries(row).slice(0, 8)" :key="key" class="min-w-0"><p class="text-xs text-muted-foreground">{{ label(key) }}</p><p class="mt-1 break-all text-sm">{{ display(key, value) }}</p></div>
        </div>
        <div v-if="rows.length" class="flex items-center justify-between border-t p-3">
          <button class="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs disabled:opacity-40" :disabled="!canPrevious || busy" @click="changePage(page - 1)"><ArrowLeft :size="13" />{{ t('common.previous') }}</button>
          <span class="text-xs text-muted-foreground">{{ t('common.page', { page }) }}</span>
          <button class="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs disabled:opacity-40" :disabled="!canNext || busy" @click="changePage(page + 1)">{{ t('common.next') }}<ArrowRight :size="13" /></button>
        </div>
      </div>
    </section>
    </template>
  </div>
</template>