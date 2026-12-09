<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, Check, LoaderCircle, Tag } from 'lucide-vue-next'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import PaymentResult from '@/components/common/PaymentResult.vue'
import { cancelOrder, checkoutOrder, fetchPlanById, getPaymentMethods, submitOrder, verifyCoupon } from '@/api/shop'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const loading = ref(true)
const submitting = ref(false)
const couponLoading = ref(false)
const error = ref('')
const notice = ref('')
const plan = ref(null)
const selectedPeriod = ref('')
const couponCode = ref('')
const couponVerified = ref(false)
const createdOrder = ref(null)
const paymentMethods = ref([])
const selectedMethod = ref('')
const paymentResult = ref(null)
const markdown = new MarkdownIt({ html: true, linkify: true, breaks: true })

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
function renderDescription(value) {
  return value ? DOMPurify.sanitize(markdown.render(String(value)), { USE_PROFILES: { html: true }, ADD_ATTR: ['target', 'rel'] }) : ''
}
function priceOptions(item) {
  if (!item || typeof item !== 'object') return []
  const explicit = Array.isArray(item.periods) ? item.periods : Array.isArray(item.prices) ? item.prices : []
  const options = explicit.map((p) => ({
    value: field(p, ['period', 'key', 'value', 'type']),
    label: field(p, ['label', 'name', 'title', 'period']),
    price: field(p, ['price', 'amount', 'total_amount']),
  })).filter(p => p.value !== '')
  const known = new Set(options.map(p => String(p.value)))
  // V2Board returns reset_price as a top-level price field; always include it
  // even when the API also supplies a periods/prices array.
  for (const [key, price] of Object.entries(item)) {
    if (!/_price$/.test(key) || price === null || price === undefined || price === '' || known.has(key)) continue
    options.push({ value: key, label: key.replace(/_price$/, ''), price })
  }
  return options
}
function periodLabel(option) {
  const labels = { reset: 'shop.resetPackage', reset_price: 'shop.resetPackage', month_price: 'shop.monthly', quarter_price: 'shop.quarterly', half_year_price: 'shop.halfYear', year_price: 'shop.yearly', two_year_price: 'shop.twoYears', three_year_price: 'shop.threeYears', onetime_price: 'shop.oneTime' }
  return labels[option.value] ? t(labels[option.value]) : option.label
}
function formatPrice(value) {
  const n = Number(value)
  return value === '' || value === null || value === undefined || !Number.isFinite(n) ? '—' : (n / 100).toFixed(2)
}
const periods = computed(() => priceOptions(plan.value))
const selectedOption = computed(() => periods.value.find(p => p.value === selectedPeriod.value))
const planName = computed(() => field(plan.value, ['name', 'plan_name', 'title'], t('shop.plan')))
const totalPrice = computed(() => selectedOption.value?.price ?? '')
const orderNo = computed(() => {
  const value = unwrap(createdOrder.value)
  return typeof value === 'string' ? value : field(value, ['trade_no', 'tradeNo', 'order_no'], '')
})
const orderAmount = computed(() => field(unwrap(createdOrder.value), ['total_amount', 'total', 'amount'], totalPrice.value))

async function loadPlan() {
  loading.value = true
  error.value = ''
  try {
    const response = unwrap(await fetchPlanById(route.params.id))
    let detail = response
    if (Array.isArray(detail)) {
      detail = detail.find(item => String(field(item, ['id', 'plan_id'])) === String(route.params.id))
    } else if (detail && typeof detail === 'object') {
      detail = detail.plan || detail.item || detail.data || detail
    }
    if (Array.isArray(detail)) {
      detail = detail.find(item => String(field(item, ['id', 'plan_id'])) === String(route.params.id))
    }
    plan.value = detail && typeof detail === 'object' && String(field(detail, ['id', 'plan_id'])) === String(route.params.id) ? detail : null
    if (plan.value) selectedPeriod.value = priceOptions(plan.value)[0]?.value || ''
  } catch (e) {
    error.value = e?.message || t('shop.loadError')
  } finally {
    loading.value = false
  }
}
async function applyCoupon() {
  if (!couponCode.value.trim() || !plan.value) return
  couponLoading.value = true
  couponVerified.value = false
  error.value = ''
  try {
    await verifyCoupon(couponCode.value.trim(), field(plan.value, ['id', 'plan_id']))
    couponVerified.value = true
    notice.value = t('shop.couponAccepted')
  } catch (e) {
    error.value = e?.message || t('shop.couponInvalid')
  } finally {
    couponLoading.value = false
  }
}
async function createOrder() {
  if (!plan.value || !selectedPeriod.value) return
  submitting.value = true
  error.value = ''
  notice.value = ''
  try {
    const payload = { plan_id: field(plan.value, ['id', 'plan_id']), period: selectedPeriod.value }
    if (couponVerified.value && couponCode.value.trim()) payload.coupon_code = couponCode.value.trim()
    createdOrder.value = unwrap(await submitOrder(payload))
    const response = unwrap(await getPaymentMethods())
    paymentMethods.value = Array.isArray(response) ? response : response?.payment_methods || response?.methods || response?.list || []
    selectedMethod.value = paymentMethods.value.length ? String(field(paymentMethods.value[0], ['id', 'method', 'value'])) : ''
    notice.value = t('shop.orderCreated')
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
async function cancelCreatedOrder() {
  if (!orderNo.value) return
  submitting.value = true
  try {
    await cancelOrder(orderNo.value)
    router.push('/shop')
  } catch (e) {
    error.value = e?.message || t('shop.cancelError')
  } finally {
    submitting.value = false
  }
}
onMounted(loadPlan)
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <button class="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground" @click="router.push('/shop')"><ArrowLeft :size="16" />{{ t('shop.backToPlans') }}</button>
    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('common.loading') }}</div>
    <div v-else-if="!plan" class="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">{{ error || t('shop.planNotFound') }}</div>
    <template v-else>
      <div v-if="error" class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{{ error }}</div>
      <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>
      <section class="rounded-xl border bg-card p-5 sm:p-6">
        <h1 class="text-2xl font-semibold tracking-tight">{{ planName }}</h1>
        <div v-if="field(plan, ['content', 'description', 'desc'])" class="plan-description mt-4 text-sm leading-5 text-muted-foreground" v-html="renderDescription(field(plan, ['content', 'description', 'desc']))" />
      </section>

      <section v-if="!createdOrder" class="space-y-6 rounded-xl border bg-card p-5 sm:p-6">
        <div>
          <label class="mb-2 block text-sm font-medium">{{ t('shop.couponCode') }}</label>
          <div class="flex gap-2">
            <div class="relative min-w-0 flex-1"><Tag :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input v-model="couponCode" class="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" :placeholder="t('shop.couponInputHint')" @input="couponVerified = false" /></div>
            <button class="h-10 rounded-md border px-4 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="couponLoading || !couponCode.trim()" @click="applyCoupon">{{ couponLoading ? t('shop.checking') : t('shop.verifyCoupon') }}</button>
          </div>
          <p v-if="couponVerified" class="mt-2 flex items-center gap-1 text-xs text-emerald-600"><Check :size="13" />{{ t('shop.couponVerified') }}</p>
        </div>
        <div>
          <h2 class="mb-3 text-sm font-semibold">{{ t('shop.billingPeriod') }}</h2>
          <div class="grid gap-3 sm:grid-cols-2">
            <button v-for="option in periods" :key="option.value" class="flex items-center justify-between rounded-lg border p-4 text-left transition-colors" :class="selectedPeriod === option.value ? 'border-foreground bg-secondary/60' : 'hover:bg-secondary/40'" @click="selectedPeriod = option.value">
              <span class="text-sm font-medium">{{ periodLabel(option) }}</span>
              <span class="text-sm font-semibold tabular-nums">¥ {{ formatPrice(option.price) }} CNY</span>
            </button>
          </div>
        </div>
        <div class="rounded-lg border bg-secondary/20 p-4">
          <h2 class="mb-4 text-sm font-semibold">{{ t('shop.orderConfig') }}</h2>
          <div class="space-y-3 text-sm">
            <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('shop.subscriptionItem') }}</span><span class="text-right font-medium">{{ planName }}</span></div>
            <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('shop.period') }}</span><span class="font-medium">{{ selectedOption ? periodLabel(selectedOption) : '—' }}</span></div>
            <div class="flex justify-between gap-4"><span class="text-muted-foreground">{{ t('shop.amount') }}</span><span class="font-medium tabular-nums">¥ {{ formatPrice(totalPrice) }} CNY</span></div>
          </div>
          <div class="my-4 border-t" />
          <div class="flex items-center justify-between gap-4"><span class="font-semibold">{{ t('shop.total') }}</span><span class="text-xl font-semibold tabular-nums">¥ {{ formatPrice(totalPrice) }} CNY</span></div>
        </div>
        <button class="flex h-11 w-full items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50" :disabled="submitting || !selectedPeriod" @click="createOrder">{{ submitting ? t('shop.creating') : t('shop.placeOrder') }}</button>
      </section>
      <section v-else class="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
        <div class="rounded-lg border bg-secondary/20 p-4">
          <div class="flex justify-between gap-4 text-sm"><span class="text-muted-foreground">{{ t('shop.orderNumber') }}</span><span class="break-all font-mono">{{ orderNo || t('shop.notReturned') }}</span></div>
          <div class="mt-3 flex justify-between text-sm"><span class="text-muted-foreground">{{ t('shop.total') }}</span><span class="font-semibold">¥ {{ formatPrice(orderAmount) }} CNY</span></div>
        </div>
        <div v-if="paymentMethods.length">
          <label class="mb-2 block text-sm font-medium">{{ t('shop.paymentMethod') }}</label>
          <select v-model="selectedMethod" class="h-10 w-full rounded-md border bg-background px-3 text-sm"><option v-for="(method, index) in paymentMethods" :key="field(method, ['id', 'method'], index)" :value="String(field(method, ['id', 'method', 'value']))">{{ field(method, ['name', 'title', 'payment_name'], t('shop.paymentMethod')) }}</option></select>
          <button class="mt-3 h-10 w-full rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="submitting || !selectedMethod || !orderNo" @click="payOrder">{{ submitting ? t('shop.pleaseWait') : t('shop.continuePayment') }}</button>
        </div>
        <p v-else class="text-sm text-muted-foreground">{{ t('shop.noPaymentMethods') }}</p>
        <PaymentResult v-if="paymentResult" :result="paymentResult" :qr-label="t('shop.paymentSubmitted')" :open-label="t('shop.continuePayment')" :response-label="t('shop.paymentResponse')" />
        <button v-if="orderNo" class="w-full rounded-md border py-2 text-sm hover:bg-secondary disabled:opacity-50" :disabled="submitting" @click="cancelCreatedOrder">{{ t('shop.cancelOrder') }}</button>
      </section>
    </template>
  </div>
</template>

<style scoped>
.plan-description :deep(p) { margin: 0.1rem 0; }
.plan-description :deep(p:first-child) { margin-top: 0; }
.plan-description :deep(h1), .plan-description :deep(h2), .plan-description :deep(h3) { margin: 0.25rem 0 0.1rem; color: hsl(var(--foreground)); font-weight: 600; line-height: 1.35; }
.plan-description :deep(h1) { font-size: 1.15rem; }
.plan-description :deep(h2) { font-size: 1.05rem; }
.plan-description :deep(h3) { font-size: 1rem; }
.plan-description :deep(ul) { margin: 0.1rem 0; padding-left: 1.1rem; list-style: disc; }
.plan-description :deep(ol) { margin: 0.1rem 0; padding-left: 1.1rem; list-style: decimal; }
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
