<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, ArrowLeft, ArrowRight, Copy, Gift, LoaderCircle, RefreshCw, Share2, Wallet, ArrowLeftRight } from 'lucide-vue-next'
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
const withdrawAccount = ref('')
const withdrawMethod = ref('')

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
const inviteCode = computed(() => pick(data.value, ['invite_code', 'code', 'inviteCode'], pick(config.value, ['invite_code', 'code'], data.value?.codes?.[0]?.code)))
const inviteUrl = computed(() => pick(data.value, ['invite_url', 'url', 'invite_link', 'link'], pick(config.value, ['invite_url', 'invite_link'])))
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
    await transferCommission(value)
    notice.value = t('invite.transferDone')
    transferAmount.value = ''
    await loadAll()
  } catch (e) { error.value = e?.message || t('invite.transferError') }
  finally { busy.value = false }
}
async function submitWithdrawal() {
  if (!withdrawAccount.value.trim() || !withdrawMethod.value.trim()) {
    error.value = t('invite.withdrawInvalid')
    return
  }
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await withdrawCommission(value, withdrawAccount.value.trim(), withdrawMethod.value.trim())
    notice.value = t('invite.withdrawDone')
    withdrawAccount.value = ''; withdrawMethod.value = ''
    await loadAll()
  } catch (e) { error.value = e?.message || t('invite.withdrawError') }
  finally { busy.value = false }
}
onMounted(loadAll)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">{{ t('invite.rewards') }}</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('nav.invite') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('invite.subtitle') }}</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading || busy" @click="loadAll"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}</button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <section class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex items-center gap-2"><Share2 :size="18" /><h2 class="font-semibold tracking-tight">{{ t('invite.yourInvitation') }}</h2></div>
      <div v-if="loading" class="mt-5 h-16 animate-pulse rounded-lg bg-secondary" />
      <div v-else-if="inviteCode || inviteUrl" class="mt-4 space-y-3">
        <div v-if="inviteCode" class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary/50 p-4">
          <div><p class="text-xs text-muted-foreground">{{ t('invite.code') }}</p><p class="mt-1 font-mono text-lg font-semibold">{{ inviteCode }}</p></div>
          <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm hover:bg-secondary" @click="copyValue(inviteCode)"><Copy :size="14" />{{ t('invite.copyCode') }}</button>
        </div>
        <div v-if="inviteUrl" class="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div class="min-w-0 flex-1"><p class="text-xs text-muted-foreground">{{ t('invite.link') }}</p><p class="mt-1 break-all text-sm">{{ inviteUrl }}</p></div>
          <button class="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary" @click="copyValue(inviteUrl)"><Copy :size="14" />{{ t('invite.copyLink') }}</button>
        </div>
      </div>
      <div v-else class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4">
        <div><p class="text-sm font-medium">{{ t('invite.noCode') }}</p><p class="mt-1 text-xs text-muted-foreground">{{ t('invite.noCodeHint') }}</p></div>
        <button class="h-9 rounded-md bg-foreground px-3 text-sm font-medium text-background disabled:opacity-50" :disabled="busy" @click="createCode">{{ t('invite.generate') }}</button>
      </div>
    </section>

    <section>
      <div class="mb-3 flex items-center gap-2"><Gift :size="18" /><h2 class="font-semibold tracking-tight">{{ t('invite.overview') }}</h2></div>
      <div v-if="summaryItems.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="item in summaryItems" :key="item.key" class="rounded-xl border bg-card p-4">
          <p class="text-sm text-muted-foreground">{{ item.label }}</p><p class="mt-3 text-2xl font-semibold tabular-nums">{{ item.value }}</p>
        </div>
      </div>
      <div v-else class="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{{ loading ? t('common.loading') : t('invite.noStats') }}</div>
      <div v-if="extraItems.length" class="mt-3 rounded-xl border bg-card p-4">
        <h3 class="text-sm font-medium">{{ t('invite.additionalData') }}</h3>
        <dl class="mt-3 grid gap-3 sm:grid-cols-2">
          <div v-for="[key, value] in extraItems" :key="key" class="min-w-0"><dt class="text-xs text-muted-foreground">{{ label(key) }}</dt><dd class="mt-1 break-all text-sm">{{ display(key, value) }}</dd></div>
        </dl>
      </div>
    </section>

    <section class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex items-center gap-2"><ArrowLeftRight :size="18" /><h2 class="font-semibold tracking-tight">{{ t('invite.transfer') }}</h2></div>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('invite.transferHint') }}</p>
      <form class="mt-4 flex max-w-xl flex-col gap-3 sm:flex-row" @submit.prevent="submitTransfer">
        <input v-model="transferAmount" type="number" min="0.01" step="0.01" required :placeholder="t('invite.transferAmount')" class="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
        <button class="h-10 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy">{{ t('invite.transferAction') }}</button>
      </form>
    </section>

    <section class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex items-center gap-2"><Wallet :size="18" /><h2 class="font-semibold tracking-tight">{{ t('invite.withdraw') }}</h2></div>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('invite.withdrawHint') }}</p>
      <form class="mt-4 grid gap-3 sm:grid-cols-2" @submit.prevent="submitWithdrawal">
        <input v-model="withdrawMethod" type="text" required :placeholder="t('invite.withdrawMethod')" class="h-10 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
        <input v-model="withdrawAccount" type="text" required :placeholder="t('invite.withdrawAccount')" class="h-10 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:col-span-2" />
        <div class="sm:col-span-2"><button class="h-10 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy">{{ t('invite.submitWithdrawal') }}</button></div>
      </form>
    </section>

    <section class="overflow-hidden rounded-xl border bg-card">
      <div class="border-b p-4"><h2 class="font-semibold tracking-tight">{{ t('invite.details') }}</h2><p class="mt-1 text-xs text-muted-foreground">{{ t('invite.detailsHint') }}</p></div>
      <div v-if="loading" class="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground"><LoaderCircle :size="16" class="animate-spin" />{{ t('common.loading') }}</div>
      <div v-else-if="!rows.length" class="py-14 text-center text-sm text-muted-foreground">{{ t('invite.noDetails') }}</div>
      <div v-else class="divide-y">
        <div v-for="(row, index) in rows" :key="row.id ?? row.user_id ?? index" class="grid gap-2 p-4 sm:grid-cols-2">
          <div v-for="([key, value]) in Object.entries(row).slice(0, 8)" :key="key" class="min-w-0"><p class="text-xs text-muted-foreground">{{ label(key) }}</p><p class="mt-1 break-all text-sm">{{ display(key, value) }}</p></div>
        </div>
      </div>
      <div v-if="rows.length" class="flex items-center justify-between border-t p-3">
        <button class="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs disabled:opacity-40" :disabled="!canPrevious || busy" @click="changePage(page - 1)"><ArrowLeft :size="13" />{{ t('common.previous') }}</button>
        <span class="text-xs text-muted-foreground">{{ t('common.page', { page }) }}</span>
        <button class="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs disabled:opacity-40" :disabled="!canNext || busy" @click="changePage(page + 1)">{{ t('common.next') }}<ArrowRight :size="13" /></button>
      </div>
    </section>
  </div>
</template>
