<script setup>
import { appConfig } from '@/config'
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'
import { resetPassword, sendEmailVerify } from '@/api/auth'

const store = useStore()
const { locale, t } = useI18n()
const email = ref('')
const emailAddress = computed(() => email.value.trim())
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
      <div class="absolute left-4 top-4 flex h-9 items-center gap-2 text-left sm:left-6 sm:top-6"><img v-if="appConfig.showLogo" src="/images/logo.png" :alt="appConfig.siteName" class="size-8 shrink-0 rounded-md object-contain" /><span class="max-w-[55vw] truncate text-xl font-semibold tracking-tight">{{ appConfig.siteName }}</span></div>
      <div class="min-w-0 rounded-xl border bg-card p-5 shadow-sm sm:p-7">
        <h1 class="text-xl font-semibold tracking-tight">{{ t('forgot.title') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('forgot.subtitle') }}</p>
        <form class="mt-6 space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <label for="forgot-email" class="text-sm font-medium">{{ t('forgot.email') }}</label>
            <input id="forgot-email" v-model.trim="email" type="email" required autocomplete="email" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('forgot.emailPlaceholder')" />
          </div>
          <div class="space-y-2">
            <label for="forgot-code" class="text-sm font-medium">{{ t('forgot.code') }}</label>
            <div class="flex h-10 w-full min-w-0 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
              <input id="forgot-code" v-model.trim="emailCode" required autocomplete="one-time-code" class="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" :placeholder="t('forgot.codePlaceholder')" />
              <button type="button" class="h-full shrink-0 border-l bg-background px-3 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50" :disabled="sending || countdown > 0" @click="sendCode">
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
          <button class="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy">
            {{ busy ? t('forgot.submitting') : t('forgot.submit') }}
          </button>
        </form>
        <p class="mt-5 text-center text-sm text-muted-foreground">
          <RouterLink to="/login" class="font-medium text-foreground underline-offset-4 hover:underline">{{ t('forgot.backLogin') }}</RouterLink>
        </p>
      </div>
    </div>
  </main>
</template>
