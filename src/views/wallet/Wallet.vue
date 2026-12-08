<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, ArrowDownToLine, CheckCircle2, CreditCard, ExternalLink, LoaderCircle, RefreshCw, Wallet as WalletIcon } from 'lucide-vue-next'
import { getUserInfo } from '@/api/user'
import { getUserConfig, createOrderDeposit } from '@/api/wallet'
import { getPaymentMethods, checkoutOrder, checkOrderStatus, cancelOrder } from '@/api/orderlist'

const loading = ref(true)
const submitting = ref(false)
const checking = ref(false)
const error = ref('')
const notice = ref('')
const amount = ref('')
const user = ref(null)
const config = ref(null)
const methods = ref([])
const selectedMethod = ref('')
const order = ref(null)
const payment = ref(null)
const status = ref('')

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
function listFrom(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['list', 'methods', 'payment_methods', 'items']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
const userData = computed(() => unwrap(user.value) || {})
const balance = computed(() => pick(userData.value, ['balance', 'money', 'account_balance', 'wallet_balance']))
const currency = computed(() => pick(unwrap(config.value), ['currency', 'currency_symbol', 'currencySymbol'], ''))
const tradeNo = computed(() => pick(unwrap(order.value), ['trade_no', 'tradeNo', 'order_no'], ''))
const orderAmount = computed(() => pick(unwrap(order.value), ['total_amount', 'amount', 'deposit_amount', 'total']))
const paymentLinks = computed(() => {
  const found = []
  const visit = (value, key = '') => {
    if (!value || typeof value !== 'object') return
    for (const [name, item] of Object.entries(value)) {
      if (typeof item === 'string' && /^https?:\/\//i.test(item) && /(url|link|pay|checkout|qr|qrcode)/i.test(name)) {
        if (!found.some(entry => entry.url === item)) found.push({ label: name, url: item, image: /(qr|qrcode)/i.test(name) })
      } else if (item && typeof item === 'object') visit(item, name)
    }
  }
  visit(unwrap(payment.value))
  return found
})
const qrImage = computed(() => paymentLinks.value.find(item => item.image)?.url || '')

async function loadWallet() {
  loading.value = true
  error.value = ''
  try {
    const results = await Promise.allSettled([getUserInfo(), getUserConfig(), getPaymentMethods()])
    if (results[0].status === 'fulfilled') user.value = results[0].value
    else throw results[0].reason
    if (results[1].status === 'fulfilled') config.value = results[1].value
    if (results[2].status === 'fulfilled') {
      methods.value = listFrom(results[2].value)
      selectedMethod.value = String(pick(methods.value[0], ['id', 'method', 'value'], ''))
    }
  } catch (e) {
    error.value = e?.message || 'Unable to load wallet information.'
  } finally {
    loading.value = false
  }
}
async function createDeposit() {
  const value = Number(amount.value)
  if (!Number.isFinite(value) || value <= 0) {
    error.value = 'Enter a valid amount greater than zero.'
    return
  }
  submitting.value = true
  error.value = ''
  notice.value = ''
  try {
    order.value = unwrap(await createOrderDeposit(value))
    payment.value = null
    status.value = ''
    if (!tradeNo.value) {
      notice.value = 'The deposit request was submitted, but the response did not include a recognizable order number. Check Order Management.'
      return
    }
    notice.value = '{{ t('wallet.depositOrder') }} created. Choose a payment method to continue.'
  } catch (e) {
    error.value = e?.message || 'Unable to create deposit order.'
  } finally {
    submitting.value = false
  }
}
async function startPayment() {
  if (!tradeNo.value || !selectedMethod.value) return
  submitting.value = true
  error.value = ''
  try {
    payment.value = unwrap(await checkoutOrder(tradeNo.value, selectedMethod.value))
    notice.value = 'Payment request created. Complete payment using the details below.'
  } catch (e) {
    error.value = e?.message || 'Unable to start payment.'
  } finally {
    submitting.value = false
  }
}
async function refreshStatus() {
  if (!tradeNo.value) return
  checking.value = true
  error.value = ''
  try {
    const response = unwrap(await checkOrderStatus(tradeNo.value))
    status.value = String(pick(response, ['status', 'trade_status', 'message'], 'Status refreshed'))
    notice.value = 'Order status refreshed.'
    if (/success|paid|完成|已支付/i.test(status.value)) await loadWallet()
  } catch (e) {
    error.value = e?.message || 'Unable to check order status.'
  } finally {
    checking.value = false
  }
}
async function cancelDeposit() {
  if (!tradeNo.value) return
  submitting.value = true
  error.value = ''
  try {
    await cancelOrder(tradeNo.value)
    order.value = null
    payment.value = null
    status.value = ''
    notice.value = '{{ t('wallet.depositOrder') }} cancelled.'
  } catch (e) {
    error.value = e?.message || 'Unable to cancel order.'
  } finally {
    submitting.value = false
  }
}
onMounted(loadWallet)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">Account</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight"{{ t('nav.wallet') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">Manage your account balance and add funds.</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="loadWallet">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />Refresh
      </button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><WalletIcon :size="16" />Current balance</div>
        <div v-if="loading" class="mt-4 h-8 w-28 animate-pulse rounded bg-secondary" />
        <p v-else class="mt-3 text-3xl font-semibold tabular-nums">{{ balance !== undefined ? `${currency}${balance}` : '—' }}</p>
        <p class="mt-2 text-xs text-muted-foreground">Balance is read from your account information.</p>
      </div>
      <div class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><CreditCard :size="16" />{{ t('wallet.paymentMethod') }}s</div>
        <p class="mt-3 text-3xl font-semibold tabular-nums">{{ methods.length }}</p>
        <p class="mt-2 text-xs text-muted-foreground">Methods configured by the panel.</p>
      </div>
    </div>

    <section class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex items-center gap-2"><ArrowDownToLine :size="18" /><h2 class="font-semibold tracking-tight">{{ t('wallet.addBalance') }}</h2></div>
      <p class="mt-1 text-sm text-muted-foreground">{{ t('wallet.depositHint') }}</p>

      <form class="mt-5 max-w-xl space-y-4" @submit.prevent="createDeposit">
        <div>
          <label for="deposit-amount" class="mb-2 block text-sm font-medium">{{ t('wallet.depositAmount') }}</label>
          <div class="flex h-11 items-center rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
            <span v-if="currency" class="pl-3 text-sm text-muted-foreground">{{ currency }}</span>
            <input id="deposit-amount" v-model="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" class="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
          </div>
        </div>
        <button type="submit" class="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50" :disabled="submitting || loading || !amount">
          <LoaderCircle v-if="submitting" :size="15" class="animate-spin" />{{ t('wallet.createDeposit') }}
        </button>
      </form>
    </section>

    <section v-if="order" class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-semibold tracking-tight">{{ t('wallet.depositOrder') }}</h2><p class="mt-1 text-xs text-muted-foreground">{{ t('wallet.paymentHint') }}</p></div>
        <span v-if="status" class="rounded-full border px-2.5 py-1 text-xs">{{ status }}</span>
      </div>
      <div class="mt-4 grid gap-3 rounded-lg bg-secondary/40 p-4 sm:grid-cols-2">
        <div><p class="text-xs text-muted-foreground">{{ t('wallet.orderNumber') }}</p><p class="mt-1 break-all font-mono text-sm">{{ tradeNo || 'Not returned' }}</p></div>
        <div><p class="text-xs text-muted-foreground">{{ t('wallet.orderAmount') }}</p><p class="mt-1 text-lg font-semibold tabular-nums">{{ orderAmount ?? '—' }}</p></div>
      </div>

      <div v-if="methods.length" class="mt-5 max-w-xl">
        <label class="mb-2 block text-sm font-medium">{{ t('wallet.paymentMethod') }}</label>
        <select v-model="selectedMethod" class="h-10 w-full rounded-md border bg-background px-3 text-sm">
          <option v-for="(method, index) in methods" :key="pick(method, ['id', 'method'], index)" :value="String(pick(method, ['id', 'method', 'value'], ''))">{{ pick(method, ['name', 'title', 'payment_name'], '{{ t('wallet.paymentMethod') }}') }}</option>
        </select>
        <button class="mt-3 h-10 w-full rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:opacity-50 sm:w-auto sm:px-5" :disabled="submitting || !selectedMethod || !tradeNo" @click="startPayment">{{ submitting ? t('wallet.pleaseWait') : t('wallet.continuePayment') }}</button>
      </div>
      <p v-else class="mt-4 text-sm text-muted-foreground">{{ t('wallet.noMethods') }}</p>

      <div v-if="payment" class="mt-5 space-y-3 rounded-lg border p-4">
        <div class="flex items-center gap-2 text-sm font-medium"><CheckCircle2 :size="16" />{{ t('wallet.paymentDetails') }}</div>
        <img v-if="qrImage" :src="qrImage" alt="Payment QR code" class="mx-auto max-h-64 max-w-64 rounded-md border bg-white p-2" />
        <div v-for="item in paymentLinks" :key="item.url" class="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span class="text-muted-foreground">{{ item.label.replace(/[_-]/g, ' ') }}</span>
          <a :href="item.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-medium underline underline-offset-4">{{ t('wallet.openPayment') }} <ExternalLink :size="13" /></a>
        </div>
        <pre v-if="!paymentLinks.length" class="max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs text-muted-foreground">{{ JSON.stringify(payment, null, 2) }}</pre>
      </div>

      <div class="mt-5 flex flex-wrap gap-2">
        <button class="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary disabled:opacity-50" :disabled="checking || !tradeNo" @click="refreshStatus"><RefreshCw :size="14" :class="checking ? 'animate-spin' : ''" />{{ t('wallet.checkStatus') }}</button>
        <button class="h-9 rounded-md border px-3 text-sm text-muted-foreground hover:bg-secondary disabled:opacity-50" :disabled="submitting || !tradeNo" @click="cancelDeposit">{{ t('wallet.cancelOrder') }}</button>
      </div>
    </section>
  </div>
</template>
