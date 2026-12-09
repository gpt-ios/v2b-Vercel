<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { CreditCard, LoaderCircle } from 'lucide-vue-next'
import PaymentResult from '@/components/common/PaymentResult.vue'
import { cancelOrder, checkOrderStatus, checkoutOrder, fetchPlanById, getOrderDetail, getPaymentMethods } from '@/api/shop'

const route = useRoute()
const { t, locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const detail = ref(null)
const plan = ref(null)
const methods = ref([])
const selectedMethod = ref('')
const paymentResult = ref(null)
const showPaymentModal = ref(false)
const paymentWindow = ref(null)
const paymentPolling = ref(null)
const paymentLoading = ref(false)
const paymentNotice = ref(tr('正在跳转收银台', 'Redirecting to checkout'))

function unwrap(value) {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function field(item, keys, fallback = '') {
  for (const key of keys) if (item?.[key] !== undefined && item?.[key] !== null && item[key] !== '') return item[key]
  return fallback
}
function formatPrice(value) {
  const n = Number(value)
  return value === '' || value === null || value === undefined || !Number.isFinite(n) ? t('orders.unknownValue') : `¥ ${(n / 100).toFixed(2)} CNY`
}
function formatDate(value) {
  if (!value) return t('orders.unknownValue')
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}
function trafficLabel(value, unit = 'bytes') {
  if (value === '' || value === null || value === undefined) return t('orders.unknownValue')
  const amount = Number(value)
  if (!Number.isFinite(amount)) return String(value)
  // Plan.transfer_enable is stored in GB; user-level transfer_enable is stored in bytes.
  const gb = unit === 'gb' ? amount : amount / (1024 ** 3)
  return `${Number(gb.toFixed(2))} GB`
}
const tradeNo = computed(() => String(route.params.tradeNo || ''))
const isDepositOrder = computed(() => String(field(detail.value, ['period', 'cycle', 'billing_period'], '')).toLowerCase() === 'deposit' || Number(field(detail.value, ['plan_id'], -1)) === 0)
const productName = computed(() => isDepositOrder.value ? '账户余额充值' : field(detail.value, ['plan_name', 'name', 'planName'], field(plan.value, ['name', 'plan_name', 'title'], t('shop.plan'))))
const periodRaw = computed(() => field(detail.value, ['period', 'cycle', 'billing_period'], String(route.query.period || '')))
const periodLabel = computed(() => {
  if (isDepositOrder.value) return tr('余额充值', 'Balance top-up')
  const labels = { month_price: 'shop.monthly', quarter_price: 'shop.quarterly', half_year_price: 'shop.halfYear', year_price: 'shop.yearly', two_year_price: 'shop.twoYears', three_year_price: 'shop.threeYears', onetime_price: 'shop.oneTime' }
  if (/^(reset|reset_price)$/i.test(String(periodRaw.value))) return tr('流量重置包', 'Traffic reset package')
  return labels[periodRaw.value] ? t(labels[periodRaw.value]) : (periodRaw.value || t('orders.unknownValue'))
})
const trafficValue = computed(() => {
  if (isDepositOrder.value) return ''
  const planTraffic = field(plan.value, ['transfer_enable', 'traffic', 'traffic_limit', 'traffic_quota'], '')
  const orderTraffic = field(detail.value, ['transfer_enable', 'traffic', 'traffic_limit', 'traffic_quota'], '')
  // The order detail may return 0 even when the selected plan has a configured quota.
  if (planTraffic !== '' && Number(planTraffic) > 0) return planTraffic
  if (orderTraffic !== '') return orderTraffic
  return planTraffic
})
const createdAt = computed(() => field(detail.value, ['created_at', 'create_time', 'created'], ''))
const fee = computed(() => field(detail.value, ['handling_fee', 'payment_fee', 'fee_amount', 'fee'], ''))
const orderAmount = computed(() => field(detail.value, ['total_amount', 'amount', 'total', 'price'], ''))
const totalAmount = computed(() => field(detail.value, ['total_payable', 'pay_amount', 'actual_amount', 'total_amount', 'amount', 'total'], ''))
const statusText = computed(() => {
  const raw = field(detail.value, ['status_text', 'status_name', 'status_label', 'status'], '')
  if (raw === '') return t('orders.unknownStatus')
  const normalized = String(raw).toLowerCase()
  if (['0', 'pending', 'unpaid'].includes(normalized) || /待支付|待付款|未支付/.test(normalized)) return t('orders.statusPending')
  if (['3', 'paid', 'completed', 'success'].includes(normalized) || /已支付|已完成/.test(normalized)) return t('orders.paid')
  if (['2', 'cancelled', 'canceled', 'closed'].includes(normalized) || /已取消|已关闭/.test(normalized)) return t('orders.cancelled')
  if (['4', 'expired'].includes(normalized) || /已过期/.test(normalized)) return t('orders.expired')
  return String(raw)
})
const normalizedPayment = computed(() => {
  let value = paymentResult.value
  for (let i = 0; i < 4; i += 1) {
    if (value && typeof value === 'object' && !Array.isArray(value) && value.type !== undefined) return value
    if (value && typeof value === 'object' && value.data && typeof value.data === 'object') value = value.data
    else break
  }
  return value
})
const paymentUrl = computed(() => Number(normalizedPayment.value?.type) === 1 && typeof normalizedPayment.value?.data === 'string' ? normalizedPayment.value.data : '')
const canPay = computed(() => {
  const raw = field(detail.value, ['status_text', 'status_name', 'status_label', 'status'], '')
  const normalized = String(raw).toLowerCase()
  if (['2', '3', '4'].includes(normalized)) return false
  return !/paid|complete|success|cancel|expire|已支付|已完成|已取消|已过期/i.test(normalized)
})
async function load() {
  loading.value = true
  error.value = ''
  try {
    const [orderResponse, methodsResponse] = await Promise.all([
      getOrderDetail(tradeNo.value),
      getPaymentMethods(),
    ])
    detail.value = unwrap(orderResponse)
    // V2Board order/detail already embeds the selected plan as data.plan.
    // Use it first so traffic is available even when the route has no planId query.
    const embeddedPlan = detail.value?.plan
    plan.value = embeddedPlan && typeof embeddedPlan === 'object' ? embeddedPlan : null
    const methodData = unwrap(methodsResponse)
    methods.value = Array.isArray(methodData) ? methodData : methodData?.payment_methods || methodData?.methods || methodData?.list || []
    selectedMethod.value = methods.value.length ? String(field(methods.value[0], ['id', 'method', 'value'])) : ''
    const requestedPlanId = route.query.planId || field(detail.value, ['plan_id'], '')
    if (!plan.value && requestedPlanId) {
      try {
        const planData = unwrap(await fetchPlanById(requestedPlanId))
        const planSource = planData?.plan || planData?.item || planData?.plans || planData?.list || planData?.items || planData
        if (Array.isArray(planSource)) {
          plan.value = planSource.find(item =>
            String(field(item, ['id', 'plan_id'], '')) === String(requestedPlanId)
          ) || null
        } else if (planSource && typeof planSource === 'object') {
          const returnedId = field(planSource, ['id', 'plan_id'], '')
          plan.value = returnedId === '' || String(returnedId) === String(requestedPlanId)
            ? planSource
            : null
        } else {
          plan.value = null
        }
      } catch { /* Order detail remains usable when plan lookup is unavailable. */ }
    }
  } catch (e) {
    error.value = e?.message || t('orders.detailLoadError')
  } finally {
    loading.value = false
  }
}
function stopPaymentPolling() {
  if (paymentPolling.value) {
    clearInterval(paymentPolling.value)
    paymentPolling.value = null
  }
}
function startPaymentPolling() {
  stopPaymentPolling()
  paymentPolling.value = setInterval(async () => {
    try {
      const response = unwrap(await checkOrderStatus(tradeNo.value))
      const status = Number(response?.status ?? response)
      if (status === 3) {
        stopPaymentPolling()
        paymentNotice.value = tr('支付成功，正在更新订单', 'Payment successful. Updating order…')
        await load()
        showPaymentModal.value = false
      } else if (status === 2 || status === 4) {
        stopPaymentPolling()
        paymentNotice.value = status === 2 ? tr('订单已取消', 'Order cancelled') : tr('订单已折抵', 'Order credited')
        await load()
        showPaymentModal.value = false
      }
    } catch { /* Keep waiting; the status endpoint may be temporarily unavailable. */ }
  }, 3000)
}
function reopenPayment() {
  if (paymentUrl.value) window.open(paymentUrl.value, '_blank', 'noopener,noreferrer')
}
function closePaymentModal() {
  showPaymentModal.value = false
}
async function settle() {
  if (!selectedMethod.value) {
    error.value = t('orders.paymentRequired')
    return
  }
  busy.value = true
  error.value = ''
  paymentResult.value = null
  paymentLoading.value = true
  paymentNotice.value = tr('正在跳转收银台', 'Redirecting to checkout')
  showPaymentModal.value = true
  // Open a blank tab synchronously from the click to avoid popup blockers.
  paymentWindow.value = window.open('about:blank', '_blank')
  try {
    paymentResult.value = await checkoutOrder(tradeNo.value, Number(selectedMethod.value))
    if (paymentUrl.value) {
      if (paymentWindow.value && !paymentWindow.value.closed) paymentWindow.value.location.href = paymentUrl.value
      else paymentWindow.value = window.open(paymentUrl.value, '_blank')
      paymentNotice.value = tr('已在新标签页中打开支付页面', 'Payment page opened in a new tab')
      startPaymentPolling()
    } else {
      if (paymentWindow.value && !paymentWindow.value.closed) paymentWindow.value.close()
      paymentWindow.value = null
      paymentNotice.value = tr('请完成支付并等待订单状态更新', 'Complete payment and wait for the order status to update')
      startPaymentPolling()
    }
  } catch (e) {
    if (paymentWindow.value && !paymentWindow.value.closed) paymentWindow.value.close()
    paymentWindow.value = null
    error.value = e?.message || t('orders.paymentError')
    paymentNotice.value = error.value
  } finally {
    paymentLoading.value = false
    busy.value = false
  }
}
async function cancel() {
  busy.value = true
  error.value = ''
  try {
    await cancelOrder(tradeNo.value)
    await load()
  } catch (e) {
    error.value = e?.message || t('orders.cancelError')
  } finally {
    busy.value = false
  }
}
onMounted(load)
onBeforeUnmount(stopPaymentPolling)
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-5">
    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground">
      <LoaderCircle :size="17" class="animate-spin" />{{ t('orders.loadingDetail') }}
    </div>
    <template v-else>
      <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>

      <section class="rounded-xl border bg-card p-5 sm:p-6">
        <h2 class="mb-4 text-base font-semibold">{{ t('orders.productInfo') }}</h2>
        <div class="space-y-4 text-sm">
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.productName') }}</span><span class="text-right font-medium">{{ productName || t('orders.unknownValue') }}</span></div>
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.productTypePeriod') }}</span><span class="text-right font-medium">{{ periodLabel }}</span></div>
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.productTraffic') }}</span><span class="text-right font-medium">{{ trafficLabel(trafficValue, plan?.transfer_enable !== undefined ? 'gb' : 'bytes') }}</span></div>
        </div>
      </section>

      <section class="rounded-xl border bg-card p-5 sm:p-6">
        <h2 class="mb-4 text-base font-semibold">{{ t('orders.orderInfo') }}</h2>
        <div class="space-y-4 text-sm">
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.orderNumber') }}</span><span class="max-w-[65%] break-all text-right font-mono text-xs">{{ tradeNo }}</span></div>
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.createdAtLabel') }}</span><span class="text-right">{{ formatDate(createdAt) }}</span></div>
          <div v-if="fee !== ''" class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.paymentFee') }}</span><span class="font-medium tabular-nums">{{ formatPrice(fee) }}</span></div>
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.amount') }}</span><span class="font-medium tabular-nums">{{ formatPrice(orderAmount) }}</span></div>
          <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('orders.orderStatus') }}</span><span class="font-medium">{{ statusText }}</span></div>
        </div>
      </section>

      <section v-if="canPay" class="rounded-xl border bg-card p-5 sm:p-6">
        <h2 class="mb-4 text-base font-semibold">{{ t('orders.paymentMethod') }}</h2>
        <select v-model="selectedMethod" class="h-11 w-full rounded-md border bg-background px-3 text-sm" :disabled="!methods.length || !canPay">
          <option v-for="(method, index) in methods" :key="field(method, ['id', 'method'], index)" :value="String(field(method, ['id', 'method', 'value']))">{{ field(method, ['name', 'title', 'payment_name'], t('orders.paymentMethod')) }}</option>
        </select>
        <p v-if="!methods.length" class="mt-2 text-xs text-muted-foreground">{{ t('orders.noMethods') }}</p>

      </section>

      <div v-if="canPay" class="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div><p class="text-sm text-muted-foreground">{{ t('orders.totalPayable') }}</p><p class="mt-1 text-2xl font-semibold tabular-nums">{{ formatPrice(totalAmount) }}</p></div>
        <button class="flex h-11 items-center justify-center gap-2 rounded-md bg-foreground px-8 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50" :disabled="busy || !canPay || !selectedMethod" @click="settle"><CreditCard :size="16" />{{ busy ? t('common.pleaseWait') : t('orders.settle') }}</button>
      </div>
    </template>

    <Teleport to="body">
      <div v-if="showPaymentModal" class="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4" @click.self="closePaymentModal">
        <section class="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl">
          <div class="text-center">
            <h2 class="text-lg font-semibold">{{ tr('完成支付', 'Complete payment') }}</h2>
            <p class="mt-2 text-sm text-muted-foreground">{{ paymentNotice }}</p>
          </div>
          <div v-if="paymentLoading" class="flex flex-col items-center gap-3 py-8 text-sm text-muted-foreground">
            <LoaderCircle :size="28" class="animate-spin" />
            {{ tr('正在跳转收银台', 'Redirecting to checkout') }}
          </div>
          <template v-else>
            <div v-if="paymentUrl" class="mt-5 space-y-4">
              <button class="h-10 w-full rounded-md border bg-background text-sm font-medium hover:bg-muted" @click="reopenPayment">{{ tr('重新打开支付页面', 'Reopen payment page') }}</button>
            </div>
            <PaymentResult v-else-if="paymentResult && Number(normalizedPayment?.type) === 0" class="mt-5" :result="paymentResult" :qr-label="t('orders.paymentResult')" :open-label="t('orders.openPayment')" :response-label="t('orders.paymentResult')" />
            <div class="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle :size="16" class="animate-spin" />
              {{ tr('正在等待支付结果', 'Waiting for payment result') }}
            </div>
          </template>
          <div class="mt-6 flex justify-center">
            <button class="h-10 rounded-md bg-foreground px-8 text-sm font-medium text-background hover:opacity-90" @click="closePaymentModal">{{ tr('关闭', 'Close') }}</button>
          </div>
        </section>
      </div>
    </Teleport>
  </div>
</template>
