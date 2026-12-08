<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { Check, ChevronRight, LoaderCircle, Package, RefreshCw, Tag, X } from 'lucide-vue-next'
import {
  cancelOrder, checkoutOrder, fetchPlans, getPaymentMethods, submitOrder, verifyCoupon,
} from '@/api/shop'

const loading = ref(true)
const submitting = ref(false)
const couponLoading = ref(false)
const error = ref('')
const notice = ref('')
const plans = ref([])
const selectedPlan = ref(null)
const selectedPeriod = ref('')
const couponCode = ref('')
const couponVerified = ref(false)
const paymentMethods = ref([])
const selectedMethod = ref('')
const createdOrder = ref(null)
const paymentResult = ref(null)

function unwrap(value) {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function listFrom(value, keys = []) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key]
  return []
}
function field(item, keys, fallback = '') {
  for (const key of keys) if (item?.[key] !== undefined && item?.[key] !== null && item[key] !== '') return item[key]
  return fallback
}
function priceOptions(plan) {
  if (!plan || typeof plan !== 'object') return []
  const explicit = plan.periods || plan.prices
  if (Array.isArray(explicit)) {
    return explicit.map((item) => ({
      value: field(item, ['period', 'key', 'value', 'type']),
      label: field(item, ['label', 'name', 'title', 'period']),
      price: field(item, ['price', 'amount', 'total_amount']),
    })).filter((item) => item.value !== '')
  }
  return Object.entries(plan)
    .filter(([key, value]) => /_price$/.test(key) && value !== null && value !== undefined && value !== '')
    .map(([key, price]) => ({
      // The API example uses the complete field name as the period value (e.g. month_price).
      value: key,
      label: key.replace(/_price$/, '').replace(/_/g, ' '),
      price,
    }))
}
function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  return Number.isFinite(n) ? n.toFixed(2) : String(value)
}
const currentPeriods = computed(() => priceOptions(selectedPlan.value))
const orderNo = computed(() => field(unwrap(createdOrder.value), ['trade_no', 'tradeNo', 'order_no'], ''))
const orderAmount = computed(() => field(unwrap(createdOrder.value), ['total_amount', 'total', 'amount'], ''))

async function loadPlans() {
  loading.value = true
  error.value = ''
  try {
    const response = await fetchPlans()
    plans.value = listFrom(response, ['plans', 'list', 'items'])
  } catch (e) {
    error.value = e?.message || 'Failed to load plans'
  } finally {
    loading.value = false
  }
}
function choosePlan(plan) {
  selectedPlan.value = plan
  selectedPeriod.value = priceOptions(plan)[0]?.value || ''
  couponCode.value = ''
  couponVerified.value = false
  notice.value = ''
}
async function applyCoupon() {
  if (!selectedPlan.value || !couponCode.value.trim()) return
  const planId = field(selectedPlan.value, ['id', 'plan_id'])
  if (planId === '') {
    error.value = 'The selected plan does not include an ID; coupon validation cannot be submitted.'
    return
  }
  couponLoading.value = true
  error.value = ''
  notice.value = ''
  try {
    await verifyCoupon(couponCode.value.trim(), planId)
    couponVerified.value = true
    notice.value = 'Coupon accepted by the server.'
  } catch (e) {
    couponVerified.value = false
    error.value = e?.message || 'Coupon validation failed'
  } finally {
    couponLoading.value = false
  }
}
async function createPlanOrder() {
  if (!selectedPlan.value || !selectedPeriod.value) return
  const planId = field(selectedPlan.value, ['id', 'plan_id'])
  if (planId === '') {
    error.value = 'The selected plan does not include an ID; order cannot be submitted.'
    return
  }
  submitting.value = true
  error.value = ''
  notice.value = ''
  try {
    const payload = { plan_id: planId, period: selectedPeriod.value }
    if (couponVerified.value && couponCode.value.trim()) payload.coupon_code = couponCode.value.trim()
    const response = await submitOrder(payload)
    createdOrder.value = unwrap(response)
    const methodsResponse = await getPaymentMethods()
    paymentMethods.value = listFrom(methodsResponse, ['payment_methods', 'methods', 'list'])
    selectedMethod.value = paymentMethods.value.length
      ? String(field(paymentMethods.value[0], ['id', 'method', 'value'], ''))
      : ''
    if (!orderNo.value) notice.value = 'Order request completed. The response did not include a recognizable trade number; check your order list.'
  } catch (e) {
    error.value = e?.message || 'Unable to create order'
  } finally {
    submitting.value = false
  }
}
async function payOrder() {
  if (!orderNo.value || !selectedMethod.value) return
  submitting.value = true
  error.value = ''
  try {
    const response = await checkoutOrder(orderNo.value, selectedMethod.value)
    paymentResult.value = unwrap(response)
    notice.value = 'Payment request submitted. Follow the payment details returned by the server.'
  } catch (e) {
    error.value = e?.message || 'Unable to start payment'
  } finally {
    submitting.value = false
  }
}
async function abandonOrder() {
  if (!orderNo.value) return
  submitting.value = true
  error.value = ''
  try {
    await cancelOrder(orderNo.value)
    createdOrder.value = null
    paymentResult.value = null
    notice.value = 'Order cancelled.'
  } catch (e) {
    error.value = e?.message || 'Unable to cancel order'
  } finally {
    submitting.value = false
  }
}
function closeSelection() {
  selectedPlan.value = null
  createdOrder.value = null
  paymentResult.value = null
  error.value = ''
}
onMounted(loadPlans)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">{{ t('shop.store') }}</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('nav.plans') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('shop.subtitle') }}</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary" :disabled="loading" @click="loadPlans">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}
      </button>
    </div>

    <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground">
      <LoaderCircle :size="17" class="animate-spin" />{{ t('common.loading') }}
    </div>
    <div v-else-if="!plans.length" class="rounded-xl border bg-card px-6 py-16 text-center">
      <Package :size="28" class="mx-auto text-muted-foreground" />
      <h2 class="mt-3 font-medium">{{ t('shop.noPlans') }}</h2>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('shop.noPlansHint') }}</p>
    </div>
    <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <article v-for="(plan, index) in plans" :key="field(plan, ['id', 'plan_id'], index)" class="flex flex-col rounded-xl border bg-card p-5 shadow-sm shadow-black/[0.02]">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="font-semibold tracking-tight">{{ field(plan, ['name', 'plan_name', 'title'], t('shop.plan')) }}</h2>
            <p v-if="field(plan, ['content', 'description', 'desc'])" class="mt-2 line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{{ field(plan, ['content', 'description', 'desc']) }}</p>
          </div>
          <span class="rounded-md bg-secondary p-2 text-muted-foreground"><Package :size="17" /></span>
        </div>
        <div class="mt-6 space-y-2">
          <div v-for="period in priceOptions(plan).slice(0, 3)" :key="period.value" class="flex items-center justify-between text-sm">
            <span class="capitalize text-muted-foreground">{{ period.label }}</span>
            <span class="font-medium tabular-nums">{{ formatPrice(period.price) }}</span>
          </div>
          <p v-if="!priceOptions(plan).length" class="text-sm text-muted-foreground">Price details are provided by the plan API.</p>
        </div>
        <div class="mt-auto pt-6">
          <button class="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90" @click="choosePlan(plan)">
            {{ t('shop.selectPlan') }} <ChevronRight :size="15" />
          </button>
        </div>
      </article>
    </div>

    <div v-if="selectedPlan" class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" @click.self="closeSelection">
      <section class="my-auto w-full max-w-lg rounded-xl border bg-card p-5 shadow-xl sm:p-6">
        <div class="flex items-start justify-between gap-3">
          <div><p class="text-xs text-muted-foreground">{{ t('shop.selection') }}</p><h2 class="mt-1 text-lg font-semibold">{{ field(selectedPlan, ['name', 'plan_name', 'title'], 'Selected plan') }}</h2></div>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" @click="closeSelection" aria-label="Close"><X :size="17" /></button>
        </div>

        <div v-if="!createdOrder" class="mt-6 space-y-5">
          <div>
            <label class="mb-2 block text-sm font-medium">{{ t('shop.billingPeriod') }}</label>
            <select v-model="selectedPeriod" class="h-10 w-full rounded-md border bg-background px-3 text-sm">
              <option v-for="period in currentPeriods" :key="period.value" :value="period.value">{{ period.label }} · {{ formatPrice(period.price) }}</option>
            </select>
            <p v-if="!currentPeriods.length" class="mt-2 text-xs text-muted-foreground">{{ t('shop.noPeriods') }}</p>
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium">{{ t('shop.couponCode') }} <span class="font-normal text-muted-foreground">(optional)</span></label>
            <div class="flex gap-2">
              <div class="relative min-w-0 flex-1"><Tag :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input v-model="couponCode" class="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" placeholder="{{ t('shop.couponPlaceholder') }}" @input="couponVerified = false" /></div>
              <button class="h-10 rounded-md border px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="couponLoading || !couponCode.trim()" @click="applyCoupon">{{ couponLoading ? t('shop.checking') : t('shop.apply') }}</button>
            </div>
            <p v-if="couponVerified" class="mt-2 flex items-center gap-1 text-xs text-emerald-600"><Check :size="13" />{{ t('shop.couponVerified') }}</p>
          </div>
          <button class="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50" :disabled="submitting || !selectedPeriod" @click="createPlanOrder">
            {{ submitting ? t('shop.creating') : t('shop.createOrder') }}
          </button>
        </div>

        <div v-else class="mt-6 space-y-5">
          <div class="rounded-lg border bg-secondary/30 p-4">
            <p class="text-xs text-muted-foreground">{{ t('shop.orderNumber') }}</p>
            <p class="mt-1 break-all font-mono text-sm">{{ orderNo || '{{ t('shop.notReturned') }}' }}</p>
            <p v-if="orderAmount !== ''" class="mt-3 text-lg font-semibold tabular-nums">{{ orderAmount }}</p>
          </div>
          <div v-if="paymentMethods.length">
            <label class="mb-2 block text-sm font-medium">{{ t('shop.paymentMethod') }}</label>
            <select v-model="selectedMethod" class="h-10 w-full rounded-md border bg-background px-3 text-sm">
              <option v-for="(method, index) in paymentMethods" :key="field(method, ['id', 'method'], index)" :value="String(field(method, ['id', 'method', 'value'], ''))">{{ field(method, ['name', 'title', 'payment_name'], t('shop.paymentMethod')) }}</option>
            </select>
            <button class="mt-3 h-10 w-full rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50" :disabled="submitting || !selectedMethod || !orderNo" @click="payOrder">{{ submitting ? t('shop.pleaseWait') : t('shop.continuePayment') }}</button>
          </div>
          <p v-else class="text-sm text-muted-foreground">{{ t('shop.noPaymentMethods') }}</p>
          <div v-if="paymentResult" class="rounded-lg border p-3 text-xs">
            <p class="mb-2 font-medium">{{ t('shop.paymentResponse') }}</p>
            <pre class="max-h-40 overflow-auto whitespace-pre-wrap break-all text-muted-foreground">{{ JSON.stringify(paymentResult, null, 2) }}</pre>
          </div>
          <button v-if="orderNo" class="flex h-9 w-full items-center justify-center gap-2 rounded-md border text-sm hover:bg-secondary disabled:opacity-50" :disabled="submitting" @click="abandonOrder"><X :size="14" />{{ t('shop.cancelOrder') }}</button>
        </div>
      </section>
    </div>
  </div>
</template>
