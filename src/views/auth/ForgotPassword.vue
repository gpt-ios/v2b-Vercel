<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { getWebsiteConfig, resetPassword, sendEmailVerify } from '@/api/auth'

const store = useStore()
const { locale, t } = useI18n()
const email = ref('')
const emailLocal = ref('')
const emailSuffixes = ref([])
const selectedEmailSuffix = ref('')
const configLoaded = ref(false)
const whitelistEnabled = computed(() => emailSuffixes.value.length > 0)
const emailAddress = computed(() => whitelistEnabled.value ? `${emailLocal.value.trim()}@${selectedEmailSuffix.value}` : email.value.trim())
const emailCode = ref('')
const password = ref('')
const confirmPassword = ref('')
const busy = ref(false)
const sending = ref(false)
const countdown = ref(0)
const error = ref('')
const notice = ref('')
const dark = computed(() => store.state.theme === 'dark')
const isChinese = computed(() => locale.value === 'zh-CN')

let countdownTimer
onBeforeUnmount(() => clearInterval(countdownTimer))

async function loadConfig() {
  try {
    const response = await getWebsiteConfig()
    const config = response?.data?.data || response?.data || response || {}
    const suffixes = config?.email_whitelist_suffix
    const suffixList = Array.isArray(suffixes)
      ? suffixes
      : typeof suffixes === 'string'
        ? suffixes.split(/[,，\s]+/)
        : []
    emailSuffixes.value = suffixList
      .map((item) => String(item).trim().replace(/^@/, '').toLowerCase())
      .filter(Boolean)
    selectedEmailSuffix.value = emailSuffixes.value[0] || ''
  } catch (e) {
    // Keep the standard email input available when public configuration is unavailable.
  } finally {
    configLoaded.value = true
  }
}
loadConfig()

function toggleTheme() {
  store.dispatch('toggleTheme')
}
function toggleLocale() {
  locale.value = isChinese.value ? 'en-US' : 'zh-CN'
  localStorage.setItem('locale', locale.value)
}

async function sendCode() {
  error.value = ''
  notice.value = ''
  if (!emailAddress.value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress.value)) {
    error.value = isChinese.value ? '请先输入有效的邮箱地址。' : 'Enter a valid email address first.'
    return
  }
  sending.value = true
  try {
    await sendEmailVerify({ email: emailAddress.value, isForgetPassword: true })
    notice.value = t('forgot.sent')
    countdown.value = 60
    clearInterval(countdownTimer)
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(countdownTimer)
    }, 1000)
  } catch (e) {
    error.value = e?.message || e?.msg || t('forgot.sendFailed')
  } finally {
    sending.value = false
  }
}

async function submit() {
  error.value = ''
  notice.value = ''
  if (password.value.length < 8) {
    error.value = t('forgot.passwordLength')
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = t('forgot.passwordMismatch')
    return
  }
  busy.value = true
  try {
    await resetPassword({
      email: emailAddress.value,
      password: password.value,
      email_code: emailCode.value.trim(),
    })
    notice.value = t('forgot.success')
    emailCode.value = ''
    password.value = ''
    confirmPassword.value = ''
  } catch (e) {
    error.value = e?.message || e?.msg || t('forgot.failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="relative grid min-h-screen place-items-center bg-background px-4 pb-10 pt-24 text-foreground sm:pt-28">
    <div class="absolute right-4 top-4 flex h-9 items-center gap-1 sm:right-6 sm:top-6">
      <button class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="isChinese ? 'Switch to English' : '切换到简体中文'" :title="t('forgot.switchLanguage')" @click="toggleLocale">
        <Languages :size="16" /><span>{{ isChinese ? 'EN' : 'ZH' }}</span>
      </button>
      <button class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'" :title="t('forgot.switchTheme')" @click="toggleTheme">
        <Sun v-if="dark" :size="17" /><Moon v-else :size="17" />
      </button>
    </div>

    <div class="w-full min-w-0 max-w-[380px]">
      <div class="absolute left-4 top-4 flex h-9 items-center text-left sm:left-6 sm:top-6"><span class="text-2xl font-semibold tracking-tight">XiaoV2Board</span></div>
      <div class="min-w-0 rounded-xl border bg-card p-5 shadow-sm sm:p-7">
        <h1 class="text-xl font-semibold tracking-tight">{{ t('forgot.title') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('forgot.subtitle') }}</p>
        <form v-if="configLoaded" class="mt-6 space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <label for="forgot-email" class="text-sm font-medium">{{ t('forgot.email') }}</label>
            <div v-if="whitelistEnabled" class="flex h-10 w-full min-w-0 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
              <input id="forgot-email" v-model.trim="emailLocal" type="text" required autocomplete="off" class="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" :placeholder="t('forgot.emailUsername')" />
              <div class="relative flex h-full min-w-0 shrink-0 items-center border-l bg-background pl-2 pr-6">
                <select v-model="selectedEmailSuffix" required class="h-full w-auto appearance-none bg-transparent pr-0 text-sm font-medium text-foreground outline-none" aria-label="Email domain">
                  <option v-for="suffix in emailSuffixes" :key="suffix" :value="suffix">@{{ suffix }}</option>
                </select>
                <span class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 border-x-[3px] border-t-[4px] border-x-transparent border-t-current text-muted-foreground" aria-hidden="true"></span>
              </div>
            </div>
            <input v-else id="forgot-email" v-model.trim="email" type="email" required autocomplete="email" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('forgot.emailPlaceholder')" />
          </div>
          <div class="space-y-2">
            <label for="forgot-code" class="text-sm font-medium">{{ t('forgot.code') }}</label>
            <div class="flex h-10 w-full min-w-0 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
              <input id="forgot-code" v-model.trim="emailCode" required autocomplete="one-time-code" class="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" :placeholder="t('forgot.codePlaceholder')" />
              <button type="button" class="h-full shrink-0 border-l bg-background px-3 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50" :disabled="sending || countdown > 0 || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))" @click="sendCode">
                {{ sending ? t('forgot.sending') : countdown > 0 ? countdown + t('forgot.wait') : t('forgot.sendCode') }}
              </button>
            </div>
          </div>
          <div class="space-y-2">
            <label for="forgot-password" class="text-sm font-medium">{{ t('forgot.password') }}</label>
            <input id="forgot-password" v-model="password" type="password" required minlength="8" autocomplete="new-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('forgot.passwordPlaceholder')" />
          </div>
          <div class="space-y-2">
            <label for="forgot-confirm-password" class="text-sm font-medium">{{ t('forgot.confirmPassword') }}</label>
            <input id="forgot-confirm-password" v-model="confirmPassword" type="password" required minlength="8" autocomplete="new-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('forgot.confirmPasswordPlaceholder')" />
          </div>
          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <p v-if="notice" class="text-sm text-muted-foreground">{{ notice }}</p>
          <button class="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))">
            {{ busy ? t('forgot.submitting') : t('forgot.submit') }}
          </button>
        </form>
        <div v-else class="mt-6 space-y-4" aria-hidden="true">
          <div v-for="item in 4" :key="item" class="space-y-2">
            <div class="h-4 w-24 animate-pulse rounded bg-muted"></div>
            <div class="h-10 w-full animate-pulse rounded-md border bg-muted/60"></div>
          </div>
          <div class="h-10 w-full animate-pulse rounded-md bg-muted"></div>
        </div>
        <p class="mt-5 text-center text-sm text-muted-foreground">
          <RouterLink to="/login" class="font-medium text-foreground underline-offset-4 hover:underline">{{ t('forgot.backLogin') }}</RouterLink>
        </p>
      </div>
    </div>
  </main>
</template>
