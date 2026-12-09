<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { AlertCircle, Check, KeyRound, LoaderCircle, RefreshCw, Shield, UserRound, Wallet, Gift, Repeat2 } from 'lucide-vue-next'
import { getUserInfo, changePassword, resetSecurity, updateRemindSettings, redeemGiftCard } from '@/api/user'
import { createOrderDeposit } from '@/api/wallet'
import { appConfig } from '@/config'

const { t, locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
const router = useRouter()
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const user = ref({})
const giftCard = ref('')
const showRechargeModal = ref(false)
const showResetConfirm = ref(false)
const rechargeAmount = ref('6')
const rechargePresets = [6, 30, 68, 128, 256, 328, 648, 1280]
const showPasswordForm = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const remindExpire = ref(false)
const remindTraffic = ref(false)
const autoRenew = ref(false)
const hasRemindExpire = ref(false)
const hasRemindTraffic = ref(false)
const hasAutoRenew = ref(false)

function unwrap(value) {
  let data = value
  for (let i = 0; i < 5; i += 1) {
    if (data && typeof data === 'object' && !Array.isArray(data) && data.data !== undefined) data = data.data
    else break
  }
  return data
}
function pick(obj, keys, fallback = undefined) {
  for (const key of keys) if (obj?.[key] !== undefined && obj?.[key] !== null && obj[key] !== '') return obj[key]
  return fallback
}
function enabled(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}
function formatDate(value) {
  if (!value) return '—'
  const date = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : value)
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false }).format(date).replaceAll('/', '-')
}
const email = computed(() => pick(user.value, ['email', 'username'], '—'))
const createdAt = computed(() => formatDate(pick(user.value, ['created_at', 'createdAt', 'register_time'])))
const balance = computed(() => {
  const value = pick(user.value, ['balance', 'money', 'wallet_balance'], 0)
  const amount = Number(value)
  return Number.isFinite(amount) ? (amount / 100).toFixed(2) : '0.00'
})
async function loadProfile() {
  loading.value = true
  error.value = ''
  try {
    const data = unwrap(await getUserInfo())
    user.value = data && typeof data === 'object' ? data : {}
    const expire = pick(user.value, ['remind_expire', 'remindExpire'])
    const traffic = pick(user.value, ['remind_traffic', 'remindTraffic'])
    const renew = pick(user.value, ['auto_renewal', 'auto_renew', 'is_auto_renew', 'autoRenew'])
    hasRemindExpire.value = expire !== undefined
    hasRemindTraffic.value = traffic !== undefined
    hasAutoRenew.value = renew !== undefined
    remindExpire.value = enabled(expire)
    remindTraffic.value = enabled(traffic)
    autoRenew.value = enabled(renew)
  } catch (e) { error.value = e?.message || t('profile.loadError') }
  finally { loading.value = false }
}
async function saveSetting(key, value, previous) {
  busy.value = true; error.value = ''; notice.value = ''
  try {
    const field = key === 'auto_renew' ? 'auto_renewal' : key
    await updateRemindSettings({ [field]: Number(value) })
    notice.value = t('profile.remindersSaved')
    await loadProfile()
  } catch (e) {
    if (key === 'remind_expire') remindExpire.value = previous
    if (key === 'remind_traffic') remindTraffic.value = previous
    if (key === 'auto_renew') autoRenew.value = previous
    error.value = e?.message || t('profile.remindersError')
  } finally { busy.value = false }
}
async function submitRecharge() {
  const value = Number(rechargeAmount.value)
  if (!Number.isFinite(value) || value < 1) {
    error.value = tr('自定义充值金额最低为 1 元。', 'The minimum custom top-up amount is CNY 1.')
    return
  }
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const response = unwrap(await createOrderDeposit(value))
    const tradeNo = typeof response === 'string' ? response : pick(response, ['trade_no', 'tradeNo', 'order_no'], '')
    if (!tradeNo) {
      showRechargeModal.value = false
      error.value = tr('充值订单已创建，但接口没有返回订单号，暂时无法打开订单详情。', 'The top-up order was created, but no order number was returned.')
      return
    }
    showRechargeModal.value = false
    router.push({ path: `/order/${encodeURIComponent(String(tradeNo))}` })
  } catch (e) {
    error.value = e?.message || tr('无法创建充值订单。', 'Unable to create the top-up order.')
  } finally { busy.value = false }
}
async function redeemCard() {
  if (!giftCard.value.trim()) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await redeemGiftCard(giftCard.value.trim())
    giftCard.value = ''
    notice.value = tr('礼品卡兑换请求已提交。', 'Gift card redemption request submitted.')
    await loadProfile()
  } catch (e) { error.value = e?.message || tr('礼品卡兑换失败。', 'Gift card redemption failed.') }
  finally { busy.value = false }
}
async function submitPassword() {
  error.value = ''; notice.value = ''
  if (!oldPassword.value || !newPassword.value) { error.value = t('profile.passwordRequired'); return }
  if (newPassword.value !== confirmPassword.value) { error.value = t('profile.passwordMismatch'); return }
  if (newPassword.value.length < 8) { error.value = t('profile.passwordLength'); return }
  busy.value = true
  try {
    await changePassword({ old_password: oldPassword.value, new_password: newPassword.value })
    oldPassword.value = ''; newPassword.value = ''; confirmPassword.value = ''
    showPasswordForm.value = false
    notice.value = t('profile.passwordSaved')
  } catch (e) { error.value = e?.message || t('profile.passwordError') }
  finally { busy.value = false }
}
async function doResetSecurity() {
  showResetConfirm.value = false
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await resetSecurity()
    notice.value = t('profile.resetDone')
    await loadProfile()
  } catch (e) { error.value = e?.message || t('profile.resetError') }
  finally { busy.value = false }
}
onMounted(loadProfile)
</script>

<template>
  <div class="space-y-6">
    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="flex items-center gap-2 rounded-lg border bg-secondary/50 px-4 py-3 text-sm"><Check :size="15" />{{ notice }}</div>
    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground"><LoaderCircle :size="16" class="animate-spin" />{{ t('common.loading') }}</div>
    <template v-else>
      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-3">
          <div class="grid size-11 place-items-center rounded-full bg-secondary"><UserRound :size="21" /></div>
          <div class="min-w-0"><h1 class="text-lg font-semibold">{{ tr('你好，', 'Hello, ') }}{{ email }}</h1><p class="mt-1 text-xs text-muted-foreground">{{ tr('创建时间：', 'Created: ') }}{{ createdAt }}</p></div>
        </div>
      </section>

      <section class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Wallet :size="17" />{{ tr('钱包余额', 'Wallet balance') }}</div>
        <div class="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div><div class="text-3xl font-semibold tracking-tight tabular-nums">{{ balance }} <span class="text-base font-medium text-muted-foreground">CNY</span></div><p class="mt-1 text-xs text-muted-foreground">{{ tr('账户余额（仅消费）', 'Balance for purchases only') }}</p></div>
          <div class="flex items-center gap-2">
            <button class="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary" @click="showRechargeModal = true">{{ tr('充值', 'Top up') }}</button>
          </div>
        </div>
        <div class="mt-4 flex items-center justify-between border-t pt-4">
          <div><p class="text-sm font-medium">{{ tr('自动续费', 'Auto-renewal') }}</p></div>
          <button type="button" role="switch" :aria-checked="autoRenew" :disabled="busy" class="relative h-6 w-11 rounded-full transition-colors disabled:opacity-50" :class="autoRenew ? 'bg-primary' : 'bg-muted'" @click="saveSetting('auto_renew', !autoRenew, autoRenew)"><span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="autoRenew ? 'left-[22px]' : 'left-0.5'" /></button>
        </div>
      </section>

      <section v-if="appConfig.showGiftCardRedeem" class="rounded-xl border bg-card p-5">
        <div class="flex items-center gap-2 text-sm font-semibold"><Gift :size="17" />{{ tr('礼品卡', 'Gift card') }}</div>
        <form class="mt-3 flex gap-2" @submit.prevent="redeemCard">
          <input v-model="giftCard" class="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"  :placeholder="tr('请输入礼品卡卡密', 'Enter gift card code')" />
          <button class="h-10 shrink-0 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy || !giftCard.trim()">{{ tr('兑换', 'Redeem') }}</button>
        </form>
      </section>

      <div class="pt-1"><h2 class="text-base font-semibold">{{ tr('个性化', 'Preferences') }}</h2></div>
      <section class="space-y-3">
        <div v-if="hasRemindExpire" class="rounded-xl border bg-card p-4">
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0"><p class="text-sm font-medium">{{ tr('到期邮件提醒', 'Expiry email reminder') }}</p><p class="mt-1 text-xs leading-5 text-muted-foreground">{{ tr('订阅即将到期时将会收到邮件提醒', 'Receive an email when your subscription is about to expire') }}</p></div>
            <button type="button" role="switch" :aria-checked="remindExpire" :disabled="busy" class="relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50" :class="remindExpire ? 'bg-primary' : 'bg-muted'" @click="saveSetting('remind_expire', !remindExpire, remindExpire)"><span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="remindExpire ? 'left-[22px]' : 'left-0.5'" /></button>
          </div>
        </div>
        <div v-if="hasRemindTraffic" class="rounded-xl border bg-card p-4">
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0"><p class="text-sm font-medium">{{ tr('流量邮件提醒', 'Traffic email reminder') }}</p><p class="mt-1 text-xs leading-5 text-muted-foreground">{{ tr('当订阅流量即将耗净会收到邮件提醒', 'Receive an email when your traffic is nearly used up') }}</p></div>
            <button type="button" role="switch" :aria-checked="remindTraffic" :disabled="busy" class="relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50" :class="remindTraffic ? 'bg-primary' : 'bg-muted'" @click="saveSetting('remind_traffic', !remindTraffic, remindTraffic)"><span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="remindTraffic ? 'left-[22px]' : 'left-0.5'" /></button>
          </div>
        </div>
      </section>

      <section class="rounded-xl border bg-card p-4">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0"><div class="flex items-center gap-2 text-sm font-medium"><KeyRound :size="16" />{{ tr('修改密码', 'Change password') }}</div><p class="mt-1 text-xs leading-5 text-muted-foreground">{{ tr('如果您的密码发生泄漏，可以在此重置密码', 'Reset your password here if it has been compromised') }}</p></div>
          <button class="h-9 shrink-0 rounded-md border px-3 text-sm hover:bg-secondary" @click="showPasswordForm = !showPasswordForm">{{ tr('修改密码', 'Change password') }}</button>
        </div>
        <form v-if="showPasswordForm" class="mt-4 space-y-3 border-t pt-4" @submit.prevent="submitPassword">
          <input v-model="oldPassword" type="password" autocomplete="current-password" required  :placeholder="tr('请输入当前密码', 'Enter current password')" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <input v-model="newPassword" type="password" autocomplete="new-password" minlength="8" required  :placeholder="tr('请输入新密码（至少8位）', 'Enter new password (at least 8 characters)')" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <input v-model="confirmPassword" type="password" autocomplete="new-password" minlength="8" required  :placeholder="tr('请再次输入新密码', 'Confirm new password')" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <button class="h-9 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy">{{ tr('确认修改', 'Save changes') }}</button>
        </form>
      </section>

      <section class="rounded-xl border bg-card p-4">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0"><div class="flex items-center gap-2 text-sm font-medium"><RefreshCw :size="16" />{{ tr('重置订阅链接', 'Reset subscription') }}</div><p class="mt-1 text-xs leading-5 text-muted-foreground">{{ tr('当你的订阅地址或账户发生泄漏被他人滥用时，可以在此重置订阅信息。避免带来不必要的损失。', 'If your subscription link or account has been exposed or abused, reset your subscription information here to prevent further loss.') }}</p></div>
          <button class="h-9 shrink-0 rounded-md border border-destructive/40 px-3 text-sm text-destructive hover:bg-destructive/5 disabled:opacity-50" :disabled="busy" @click="showResetConfirm = true">{{ tr('重置订阅', 'Reset subscription') }}</button>
        </div>
      </section>
    </template>
  </div>
    <Teleport to="body">
    <div v-if="showRechargeModal" class="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" @click.self="showRechargeModal = false">
      <section role="dialog" aria-modal="true" aria-labelledby="recharge-title" class="w-full max-w-md rounded-2xl border bg-card p-5 shadow-xl">
        <div class="flex items-center justify-between">
          <h2 id="recharge-title" class="text-lg font-semibold">{{ tr('充值余额', 'Add balance') }}</h2>
          <button type="button" class="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary"  :aria-label="tr('关闭', 'Close')" @click="showRechargeModal = false">×</button>
        </div>
        <div class="mt-4 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-sm text-amber-700 dark:text-amber-300">
          <AlertCircle :size="17" class="mt-0.5 shrink-0" />
          <span>{{ tr('充值后的余额仅限消费，无法提现', 'Added balance is for purchases only and cannot be withdrawn.') }}</span>
        </div>
        <div class="mt-5 grid grid-cols-3 gap-2">
          <button v-for="preset in rechargePresets" :key="preset" type="button" class="h-11 rounded-lg border text-sm font-medium transition-colors" :class="Number(rechargeAmount) === preset ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-secondary'" @click="rechargeAmount = String(preset)">￥{{ preset }}</button>
        </div>
        <div class="mt-5">
          <label class="mb-2 block text-sm font-medium">{{ tr('自定义余额', 'Custom amount') }}</label>
          <div class="flex h-11 items-center rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring">
            <span class="pl-3 text-sm text-muted-foreground">￥</span>
            <input v-model="rechargeAmount" type="number" min="1" step="0.01" inputmode="decimal"  :placeholder="tr('请输入自定义充值余额', 'Enter a custom top-up amount')" class="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
          </div>
        </div>
        <button type="button" class="mt-5 h-11 w-full rounded-lg bg-foreground text-sm font-semibold text-background disabled:opacity-50" :disabled="busy || !Number.isFinite(Number(rechargeAmount)) || Number(rechargeAmount) < 1" @click="submitRecharge">{{ busy ? tr('正在创建订单…', 'Creating order…') : tr('立即充值', 'Top up now') }}</button>
      </section>
    </div>
    <div v-if="showResetConfirm" class="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-4" @click.self="showResetConfirm = false">
      <section role="dialog" aria-modal="true" aria-labelledby="reset-subscription-title" class="w-full max-w-md rounded-2xl border bg-card p-5 shadow-xl">
        <h2 id="reset-subscription-title" class="text-lg font-semibold">{{ tr('确定要重置订阅信息？', 'Are you sure you want to reset your subscription?') }}</h2>
        <p class="mt-3 text-sm leading-6 text-muted-foreground">{{ tr('如果您的订阅地址或信息发生泄露可以执行此操作。重置后您的 UUID 及订阅将会变更，需要重新导入订阅。', 'Use this if your subscription link or information has been exposed. Your UUID and subscription link will change, and you will need to import the subscription again.') }}</p>
        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="h-9 rounded-lg border px-4 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="showResetConfirm = false">{{ tr('取消', 'Cancel') }}</button>
          <button type="button" class="h-9 rounded-lg bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50" :disabled="busy" @click="doResetSecurity">{{ busy ? tr('正在重置…', 'Resetting…') : tr('确认', 'Confirm') }}</button>
        </div>
      </section>
    </div>
    </Teleport>

</template>
