<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const router = useRouter()
import { Check, ChevronRight, LoaderCircle, Package, Tag, X } from 'lucide-vue-next'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import PaymentResult from '@/components/common/PaymentResult.vue'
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

const activeFilter = ref('all')
const markdown = new MarkdownIt({ html: true, linkify: true, breaks: true })

function renderDescription(value) {
  if (!value) return ''
  return DOMPurify.sanitize(markdown.render(String(value)), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  })
}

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
    })).filter((item) => item.value !== '' && !/(reset|重置包)/i.test(String(item.value)) && !/(reset|重置包)/i.test(String(item.label)))
  }
  return Object.entries(plan)
    .filter(([key, value]) => /_price$/.test(key) && !/(reset|重置包)/i.test(key) && value !== null && value !== undefined && value !== '')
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
  // V2Board stores monetary amounts in cents; convert to CNY before display.
  return Number.isFinite(n) ? (n / 100).toFixed(2) : String(value)
}
const currentPeriods = computed(() => priceOptions(selectedPlan.value))
function recurringPrices(plan) {
  return priceOptions(plan).filter((item) => item.value !== 'onetime_price' && !/one.?time/i.test(String(item.value)))
}
function isOneTimeOnly(plan) {
  const options = priceOptions(plan)
  return options.some((item) => item.value === 'onetime_price' || /one.?time/i.test(String(item.value)))
    && recurringPrices(plan).length === 0
}
const visiblePlans = computed(() => plans.value.filter((plan) => {
  if (activeFilter.value === 'periodic') return recurringPrices(plan).length > 0
  if (activeFilter.value === 'traffic') return isOneTimeOnly(plan)
  return true
}))
function displayPrice(plan) {
  const options = priceOptions(plan)
  const recurring = recurringPrices(plan)
  if (recurring.length) {
    const monthly = recurring.find((item) => item.value === 'month_price')
    return { price: (monthly || recurring[0]).price, label: monthly ? t('shop.monthly') : t('shop.periodicPay') }
  }
  const oneTime = options.find((item) => item.value === 'onetime_price' || /one.?time/i.test(String(item.value)))
  return oneTime ? { price: oneTime.price, label: t('shop.oneTime') } : { price: '', label: '' }
}
function formatTraffic(value) {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  const gb = bytes / (1024 ** 3)
  return `${Number.isInteger(gb) ? gb : gb.toFixed(2)} GB`
}
const orderNo = computed(() => { const value = unwrap(createdOrder.value); return typeof value === 'string' ? value : field(value, ['trade_no', 'tradeNo', 'order_no'], '') })
const orderAmount = computed(() => field(unwrap(createdOrder.value), ['total_amount', 'total', 'amount'], selectedPlan.value && selectedPeriod.value ? priceOptions(selectedPlan.value).find(item => item.value === selectedPeriod.value)?.price ?? '' : ''))

async function loadPlans() {
  loading.value = true
  error.value = ''
  try {
    const response = await fetchPlans()
    plans.value = listFrom(response, ['plans', 'list', 'items'])
  } catch (e) {
    error.value = e?.message || t('shop.loadError')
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
    error.value = t('shop.planIdCoupon')
    return
  }
  couponLoading.value = true
  error.value = ''
  notice.value = ''
  try {
    await verifyCoupon(couponCode.value.trim(), planId)
    couponVerified.value = true
    notice.value = t('shop.couponAccepted')
  } catch (e) {
    couponVerified.value = false
    error.value = e?.message || t('shop.couponError')
  } finally {
    couponLoading.value = false
  }
}
async function createPlanOrder() {
  if (!selectedPlan.value || !selectedPeriod.value) return
  const planId = field(selectedPlan.value, ['id', 'plan_id'])
  if (planId === '') {
    error.value = t('shop.planIdOrder')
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
    if (!orderNo.value) notice.value = t('shop.orderNoMissing')
  } catch (e) {
    error.value = e?.message || t('shop.createError')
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
    paymentResult.value = response
    notice.value = t('shop.paymentSubmitted')
  } catch (e) {
    error.value = e?.message || t('shop.paymentError')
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
    notice.value = t('shop.cancelled')
  } catch (e) {
    error.value = e?.message || t('shop.cancelError')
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
    <h1 class="text-3xl font-semibold tracking-tight">{{ t('shop.choosePlanTitle') }}</h1>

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
    <div v-else class="space-y-5">
      <div class="flex flex-wrap gap-2">
        <button v-for="filter in [{ value: 'all', label: t('shop.filterAll') }, { value: 'periodic', label: t('shop.filterPeriodic') }, { value: 'traffic', label: t('shop.filterTraffic') }]" :key="filter.value" class="h-9 rounded-md border px-4 text-sm font-medium transition-colors" :class="activeFilter === filter.value ? 'border-foreground bg-foreground text-background' : 'bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'" @click="activeFilter = filter.value">
          {{ filter.label }}
        </button>
      </div>
      <div v-if="!visiblePlans.length" class="rounded-xl border bg-card px-6 py-14 text-center text-sm text-muted-foreground">{{ t('shop.noFilteredPlans') }}</div>
      <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article v-for="(plan, index) in visiblePlans" :key="field(plan, ['id', 'plan_id'], index)" class="flex flex-col rounded-xl border bg-card p-6 shadow-sm shadow-black/[0.02]">
          <div>
            <h2 class="text-lg font-semibold tracking-tight">{{ field(plan, ['name', 'plan_name', 'title'], t('shop.plan')) }}</h2>
            <div class="mt-3">
              <div class="text-lg font-semibold tracking-tight tabular-nums">{{ displayPrice(plan).price !== '' ? `¥ ${formatPrice(displayPrice(plan).price)} CNY` : '—' }}</div>
              <div v-if="displayPrice(plan).label" class="mt-1 text-sm text-muted-foreground">{{ displayPrice(plan).label }}</div>
            </div>
            <div v-if="field(plan, ['content', 'description', 'desc'])" class="plan-description mt-3 text-sm leading-5 text-muted-foreground" v-html="renderDescription(field(plan, ['content', 'description', 'desc']))" />
          </div>
          <div class="mt-auto pt-6">
            <button class="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90" @click="router.push(`/shop/${field(plan, ['id', 'plan_id'])}`)">
              {{ t('shop.subscribeNow') }} <ChevronRight :size="15" />
            </button>
          </div>
        </article>
      </div>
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
              <div class="relative min-w-0 flex-1"><Tag :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input v-model="couponCode" class="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" :placeholder="t('shop.couponPlaceholder')" @input="couponVerified = false" /></div>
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
            <p class="mt-1 break-all font-mono text-sm">{{ orderNo || t('shop.notReturned') }}</p>
            <p v-if="orderAmount !== ''" class="mt-3 text-lg font-semibold tabular-nums">¥ {{ formatPrice(orderAmount) }} CNY</p>
          </div>
          <div v-if="paymentMethods.length">
            <label class="mb-2 block text-sm font-medium">{{ t('shop.paymentMethod') }}</label>
            <select v-model="selectedMethod" class="h-10 w-full rounded-md border bg-background px-3 text-sm">
              <option v-for="(method, index) in paymentMethods" :key="field(method, ['id', 'method'], index)" :value="String(field(method, ['id', 'method', 'value'], ''))">{{ field(method, ['name', 'title', 'payment_name'], t('shop.paymentMethod')) }}</option>
            </select>
            <button class="mt-3 h-10 w-full rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50" :disabled="submitting || !selectedMethod || !orderNo" @click="payOrder">{{ submitting ? t('shop.pleaseWait') : t('shop.continuePayment') }}</button>
          </div>
          <p v-else class="text-sm text-muted-foreground">{{ t('shop.noPaymentMethods') }}</p>
          <PaymentResult v-if="paymentResult" :result="paymentResult" :qr-label="t('shop.paymentSubmitted')" :open-label="t('shop.continuePayment')" :response-label="t('shop.paymentResponse')" />
          <button v-if="orderNo" class="flex h-9 w-full items-center justify-center gap-2 rounded-md border text-sm hover:bg-secondary disabled:opacity-50" :disabled="submitting" @click="abandonOrder"><X :size="14" />{{ t('shop.cancelOrder') }}</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.plan-description :deep(p) { margin: 0.1rem 0; }
.plan-description :deep(p:first-child) { margin-top: 0; }
.plan-description :deep(h1), .plan-description :deep(h2), .plan-description :deep(h3) { margin: 0.25rem 0 0.1rem; color: hsl(var(--foreground)); font-weight: 600; line-height: 1.35; }
.plan-description :deep(h1) { font-size: 0.9rem; }
.plan-description :deep(h2) { font-size: 0.85rem; }
.plan-description :deep(h3) { font-size: 0.8rem; }
.plan-description :deep(ul) { margin: 0.1rem 0; padding-left: 1.1rem; list-style: disc; }
.plan-description :deep(ol) { margin: 0.2rem 0; padding-left: 1.1rem; list-style: decimal; }
.plan-description :deep(li) { margin: 0; }
.plan-description :deep(a) { color: hsl(var(--primary)); text-decoration: underline; text-underline-offset: 3px; }
.plan-description :deep(strong) { color: hsl(var(--foreground)); font-weight: 600; }
.plan-description :deep(blockquote) { margin: 0.15rem 0; border-left: 2px solid hsl(var(--border)); padding-left: 0.75rem; }
.plan-description :deep(code) { border-radius: 0.25rem; background: hsl(var(--secondary)); padding: 0.1rem 0.3rem; font-size: 0.875em; }
.plan-description :deep(pre) { overflow-x: auto; margin: 0.25rem 0; border-radius: 0.5rem; background: hsl(var(--secondary)); padding: 0.5rem; }
.plan-description :deep(pre code) { background: transparent; padding: 0; }
.plan-description :deep(hr) { margin: 0.15rem 0; border-color: hsl(var(--border)); }
.plan-description :deep(img) { max-width: 100%; height: auto; border-radius: 0.5rem; }
.plan-description :deep(table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; }
.plan-description :deep(th), .plan-description :deep(td) { border: 1px solid hsl(var(--border)); padding: 0.35rem 0.6rem; text-align: left; }
</style>
