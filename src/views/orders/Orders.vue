<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, CheckCircle2, Clock3, CreditCard, Eye, LoaderCircle, RefreshCw, X } from 'lucide-vue-next'
import PaymentResult from '@/components/common/PaymentResult.vue'
import {
  cancelOrder, checkOrderStatus, checkoutOrder, fetchOrderList,
  getOrderDetail, getPaymentMethods,
} from '@/api/orderlist'

const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const orders = ref([])
const filter = ref('all')
const activeOrder = ref(null)
const detailLoading = ref(false)
const detail = ref(null)
const paymentMethods = ref([])
const selectedMethod = ref('')
const paymentResult = ref(null)

function unwrap(value) {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function listFrom(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['list', 'orders', 'items', 'data']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
function field(item, keys, fallback = '—') {
  for (const key of keys) if (item?.[key] !== undefined && item?.[key] !== null && item[key] !== '') return item[key]
  return fallback
}
function tradeNo(order) {
  return field(order, ['trade_no', 'tradeNo', 'order_no', 'no'], '')
}
function statusValue(order) {
  const raw = field(order, ['status', 'status_text', 'state'], '')
  if (Number(raw) === 0 && String(raw) === '0') return 'pending'
  if (Number(raw) === 3 && String(raw) === '3') return 'paid'
  if (Number(raw) === 2 && String(raw) === '2') return 'cancelled'
  const text = String(raw).toLowerCase()
  if (/pending|unpaid|待支付|待付款|未支付/.test(text)) return 'pending'
  if (/paid|complete|success|已支付|已完成/.test(text)) return 'paid'
  if (/cancel|关闭|已取消/.test(text)) return 'cancelled'
  if (/expire|过期/.test(text)) return 'expired'
  return text || 'unknown'
}
function statusLabel(order) {
  const status = statusValue(order)
  return ({ pending: t('orders.statusPending'), paid: t('orders.paid'), cancelled: t('orders.cancelled'), expired: t('orders.expired'), unknown: t('orders.unknownStatus') })[status] || String(field(order, ['status', 'status_text', 'state']))
}
function statusClass(order) {
  const status = statusValue(order)
  if (status === 'paid') return 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600'
  if (status === 'pending') return 'border-amber-500/20 bg-amber-500/10 text-amber-600'
  if (status === 'cancelled' || status === 'expired') return 'border-muted bg-muted text-muted-foreground'
  return 'border-border bg-secondary text-muted-foreground'
}
const filteredOrders = computed(() => filter.value === 'all' ? orders.value : orders.value.filter(order => statusValue(order) === filter.value))
const pendingCount = computed(() => orders.value.filter(order => statusValue(order) === 'pending').length)

async function loadOrders() {
  loading.value = true
  error.value = ''
  try {
    orders.value = listFrom(await fetchOrderList())
  } catch (e) {
    error.value = e?.message || t('orders.loadError')
  } finally {
    loading.value = false
  }
}
async function openDetail(order) {
  const no = tradeNo(order)
  if (!no) {
    error.value = t('orders.missingTradeNo')
    return
  }
  activeOrder.value = order
  detail.value = null
  paymentResult.value = null
  error.value = ''
  detailLoading.value = true
  try {
    detail.value = unwrap(await getOrderDetail(no))
    if (statusValue(detail.value || order) === 'pending') await loadMethods()
  } catch (e) {
    error.value = e?.message || t('orders.detailError')
  } finally {
    detailLoading.value = false
  }
}
function closeDetail() {
  activeOrder.value = null
  detail.value = null
  paymentResult.value = null
}
async function refreshStatus(order = activeOrder.value) {
  const no = tradeNo(order)
  if (!no) return
  busy.value = true
  error.value = ''
  try {
    const response = unwrap(await checkOrderStatus(no))
    paymentResult.value = response
    if (activeOrder.value && (typeof response === 'number' || typeof response === 'string')) {
      activeOrder.value = { ...activeOrder.value, status: response }
      detail.value = { ...(detail.value && typeof detail.value === 'object' ? detail.value : {}), status: response }
    } else if (activeOrder.value && response && typeof response === 'object') detail.value = response
    await loadOrders()
    notice.value = t('orders.statusRefreshed')
  } catch (e) {
    error.value = e?.message || t('orders.checkError')
  } finally {
    busy.value = false
  }
}
async function loadMethods() {
  const response = await getPaymentMethods()
  paymentMethods.value = listFrom(response)
  selectedMethod.value = paymentMethods.value.length
    ? String(field(paymentMethods.value[0], ['id', 'method', 'value'], ''))
    : ''
}
async function startPayment() {
  const no = tradeNo(activeOrder.value)
  if (!no || !selectedMethod.value) return
  busy.value = true
  error.value = ''
  try {
    paymentResult.value = await checkoutOrder(no, Number(selectedMethod.value))
    notice.value = t('orders.paymentSubmitted')
    await loadOrders()
  } catch (e) {
    error.value = e?.message || t('orders.paymentError')
  } finally {
    busy.value = false
  }
}
async function cancelPendingOrder(order = activeOrder.value) {
  const no = tradeNo(order)
  if (!no || !window.confirm(t('orders.cancelConfirm'))) return
  busy.value = true
  error.value = ''
  try {
    await cancelOrder(no)
    notice.value = t('orders.cancelledNotice')
    closeDetail()
    await loadOrders()
  } catch (e) {
    error.value = e?.message || t('orders.cancelError')
  } finally {
    busy.value = false
  }
}
function formatDate(value) {
  if (!value) return '—'
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}
function formatAmount(order) {
  const value = field(order, ['total_amount', 'amount', 'total', 'price'], '')
  const amount = Number(value)
  return value === '' || !Number.isFinite(amount) ? '—' : (amount / 100).toFixed(2)
}
function periodLabel(order) {
  const value = String(field(order, ['period', 'cycle', 'billing_period'], '—'))
  const labels = {
    month_price: t('shop.monthly'),
    quarter_price: t('shop.quarterly'),
    half_year_price: t('shop.halfYear'),
    year_price: t('shop.yearly'),
    two_year_price: t('shop.twoYears'),
    three_year_price: t('shop.threeYears'),
    onetime_price: t('shop.oneTime'),
  }
  return labels[value] || value
}
function flattenResponse(value, prefix = '') {
  if (value === null || value === undefined) return []
  if (Array.isArray(value)) return value.flatMap((item, index) => flattenResponse(item, prefix ? `${prefix}[${index}]` : String(index)))
  if (typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => flattenResponse(item, prefix ? `${prefix}.${key}` : key))
  return [{ key: prefix || 'value', value: String(value) }]
}
function isHttpUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch { return false }
}
const paymentFields = computed(() => flattenResponse(paymentResult.value))

onMounted(loadOrders)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">{{ t('orders.billing') }}</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('nav.orders') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('orders.subtitle') }}</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="loadOrders">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}
      </button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <section class="rounded-xl border bg-card">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div><h2 class="font-semibold tracking-tight">{{ t('orders.history') }}</h2><p class="mt-1 text-xs text-muted-foreground">{{ t('orders.countSummary', { count: orders.length, pending: pendingCount }) }}</p></div>
        <div class="flex flex-wrap gap-1 rounded-lg bg-secondary p-1">
          <button v-for="tab in [{ value: 'all', label: t('orders.all') }, { value: 'pending', label: t('orders.pending') }, { value: 'paid', label: t('orders.paid') }, { value: 'cancelled', label: t('orders.cancelled') }]" :key="tab.value" class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors" :class="filter === tab.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'" @click="filter = tab.value">{{ tab.label }}</button>
        </div>
      </div>

      <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('common.loading') }}</div>
      <div v-else-if="!filteredOrders.length" class="py-16 text-center">
        <Clock3 :size="27" class="mx-auto text-muted-foreground" />
        <p class="mt-3 text-sm font-medium">{{ t('orders.empty') }}</p>
        <p class="mt-1 text-xs text-muted-foreground">{{ filter === 'all' ? t('orders.emptyAll') : t('orders.emptyFiltered') }}</p>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[760px] text-left text-sm">
          <thead class="border-b bg-secondary/30 text-xs text-muted-foreground">
            <tr>
              <th class="px-4 py-3 font-medium">订单号</th>
              <th class="px-4 py-3 font-medium">创建时间</th>
              <th class="px-4 py-3 font-medium">周期</th>
              <th class="px-4 py-3 text-right font-medium">订单金额</th>
              <th class="px-4 py-3 font-medium">订单状态</th>
              <th class="px-4 py-3 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="(order, index) in filteredOrders" :key="tradeNo(order) || index" class="hover:bg-secondary/20">
              <td class="px-4 py-4 font-mono text-xs">{{ tradeNo(order) || '—' }}</td>
              <td class="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{{ formatDate(field(order, ['created_at', 'createdAt', 'create_time', 'created'], '')) }}</td>
              <td class="whitespace-nowrap px-4 py-4">{{ periodLabel(order) }}</td>
              <td class="whitespace-nowrap px-4 py-4 text-right font-medium tabular-nums">{{ formatAmount(order) }}</td>
              <td class="whitespace-nowrap px-4 py-4">
                <span class="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium" :class="statusClass(order)">{{ statusLabel(order) }}</span>
              </td>
              <td class="whitespace-nowrap px-4 py-4">
                <div class="flex justify-end gap-2">
                  <button class="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-secondary" @click="openDetail(order)"><Eye :size="13" />查看详细</button>
                  <button class="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40" :disabled="busy || statusValue(order) !== 'pending'" @click="cancelPendingOrder(order)"><X :size="13" />取消</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div v-if="activeOrder" class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" @click.self="closeDetail">
      <section class="my-auto max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border bg-card p-5 shadow-xl sm:p-6">
        <div class="flex items-start justify-between gap-3">
          <div><p class="text-xs text-muted-foreground">{{ t('orders.details') }}</p><h2 class="mt-1 break-all font-mono text-base font-semibold">{{ tradeNo(activeOrder) }}</h2></div>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" aria-label="Close" @click="closeDetail"><X :size="17" /></button>
        </div>

        <div v-if="detailLoading" class="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('orders.loadingDetails') }}</div>
        <div v-else class="mt-5 space-y-4">
          <div class="grid grid-cols-2 gap-3 rounded-lg border bg-secondary/30 p-4">
            <div><p class="text-xs text-muted-foreground">Status</p><p class="mt-1 text-sm font-medium">{{ statusLabel(detail && field(detail, ['status', 'status_text', 'state'], '') !== '' ? detail : activeOrder) }}</p></div>
            <div><p class="text-xs text-muted-foreground">Amount</p><p class="mt-1 text-sm font-semibold">{{ field(detail, ['total_amount', 'amount', 'total', 'price'], field(activeOrder, ['total_amount', 'amount', 'total', 'price'])) }}</p></div>
            <div class="col-span-2"><p class="text-xs text-muted-foreground">Created</p><p class="mt-1 text-sm">{{ formatDate(field(detail, ['created_at', 'create_time', 'created'], field(activeOrder, ['created_at', 'create_time', 'created'], ''))) }}</p></div>
          </div>

          <div v-if="detail && typeof detail === 'object'" class="rounded-lg border p-4">
            <p class="mb-2 text-sm font-medium">Order data returned by API</p>
            <pre class="max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs text-muted-foreground">{{ JSON.stringify(detail, null, 2) }}</pre>
          </div>

          <div v-if="statusValue(detail && field(detail, ['status', 'status_text', 'state'], '') !== '' ? detail : activeOrder) === 'pending'" class="space-y-3">
            <div>
              <label class="mb-2 block text-sm font-medium">{{ t('orders.paymentMethod') }}</label>
              <select v-model="selectedMethod" class="h-10 w-full rounded-md border bg-background px-3 text-sm">
                <option v-for="(method, index) in paymentMethods" :key="field(method, ['id', 'method'], index)" :value="String(field(method, ['id', 'method', 'value'], ''))">{{ field(method, ['name', 'title', 'payment_name'], t('orders.paymentMethod')) }}</option>
              </select>
              <p v-if="!paymentMethods.length" class="mt-1 text-xs text-muted-foreground">{{ t('orders.noMethods') }}</p>
            </div>
            <button class="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50" :disabled="busy || !selectedMethod" @click="startPayment"><CreditCard :size="15" />{{ busy ? t('common.pleaseWait') : t('orders.payNow') }}</button>
            <button class="h-9 w-full rounded-md border text-sm hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="cancelPendingOrder()">{{ t('orders.cancelOrder') }}</button>
          </div>

          <PaymentResult v-if="paymentResult" :result="paymentResult" :qr-label="t('orders.paymentResult')" :open-label="t('orders.openPayment')" :response-label="t('orders.paymentResult')" />
          <div class="grid grid-cols-2 gap-2">
            <button class="h-9 rounded-md border text-sm hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="refreshStatus()">{{ busy ? t('common.checking') : t('orders.checkStatus') }}</button>
            <button class="h-9 rounded-md border text-sm hover:bg-secondary" @click="closeDetail">Close</button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
