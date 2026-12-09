<script setup>
import { appConfig } from '@/config'
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { getWebsiteConfig, register, sendEmailVerify } from '@/api/auth'

const router = useRouter()
const route = useRoute()
const store = useStore()
const { locale } = useI18n()
const email = ref('')
const emailLocal = ref('')
const emailSuffixes = ref([])
const selectedEmailSuffix = ref('')
const emailVerifyRequired = ref(true)
const inviteRequired = ref(false)
const configLoaded = ref(false)
const whitelistEnabled = computed(() => emailSuffixes.value.length > 0)
const emailAddress = computed(() => whitelistEnabled.value ? `${emailLocal.value.trim()}@${selectedEmailSuffix.value}` : email.value.trim())
const password = ref('')
const confirmPassword = ref('')
const emailCode = ref('')
const inviteCode = ref(typeof route.query.code === 'string' ? route.query.code : '')
const busy = ref(false)
const sending = ref(false)
const countdown = ref(0)
const error = ref('')
const notice = ref('')
const dark = computed(() => store.state.theme === 'dark')
const isChinese = computed(() => locale.value === 'zh-CN')
const copy = computed(() => isChinese.value ? {
  title: '创建账户', subtitle: '使用邮箱注册账号并完成验证。',
  email: '邮箱', emailPlaceholder: '请输入邮箱',
  code: '邮箱验证码', codePlaceholder: '请输入邮箱验证码', sendCode: '获取验证码',
  password: '密码', passwordPlaceholder: '请输入密码',
  confirmPassword: '确认密码', confirmPasswordPlaceholder: '请再次输入密码', passwordMismatch: '两次输入的密码不一致。',
  invite: '邀请码', invitePlaceholder: '请输入邀请码（选填）',
  submit: '注册', submitting: '正在注册…', sending: '发送中…',
  sent: '验证码已发送，请检查邮箱。', wait: '秒后重新发送',
  login: '登入', forgotPassword: '忘记密码', failed: '注册失败', sendFailed: '验证码发送失败',
  missingCredential: '注册成功，但响应中未包含登录凭据。请返回登录。',
  switchLanguage: '切换语言', switchTheme: '切换主题',
} : {
  title: 'Create an account', subtitle: 'Sign up for your XiaoV2Board account.',
  email: 'Email', emailPlaceholder: 'Enter your email',
  code: 'Email verification code', codePlaceholder: 'Enter verification code', sendCode: 'Send code',
  password: 'Password', passwordPlaceholder: 'Enter password',
  confirmPassword: 'Confirm password', confirmPasswordPlaceholder: 'Re-enter password', passwordMismatch: 'The passwords do not match.',
  invite: 'Invitation code', invitePlaceholder: 'Enter invitation code (optional)',
  submit: 'Create account', submitting: 'Creating account…', sending: 'Sending…',
  sent: 'Verification code sent. Check your inbox.', wait: 's before resending',
  login: 'Sign in', forgotPassword: 'Forgot password', failed: 'Registration failed', sendFailed: 'Unable to send verification code',
  missingCredential: 'Registration succeeded, but no login credentials were returned. Please sign in.',
  switchLanguage: 'Switch language', switchTheme: 'Switch theme',
})

let countdownTimer
onBeforeUnmount(() => clearInterval(countdownTimer))

async function loadEmailSuffixes() {
  try {
    const response = await getWebsiteConfig()
    const config = response?.data || response || {}
    emailVerifyRequired.value = Number(config?.is_email_verify) === 1
    inviteRequired.value = Number(config?.is_invite_force) === 1
    const suffixes = config?.email_whitelist_suffix
    if (Array.isArray(suffixes)) {
      emailSuffixes.value = suffixes
        .map((item) => String(item).trim().replace(/^@/, '').toLowerCase())
        .filter(Boolean)
      selectedEmailSuffix.value = emailSuffixes.value[0] || ''
    }
  } catch (e) {
    // Keep the standard email input available if public configuration cannot be loaded.
  } finally {
    configLoaded.value = true
  }
}

loadEmailSuffixes()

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
    await sendEmailVerify({ email: emailAddress.value, isForgetPassword: false })
    notice.value = copy.value.sent
    countdown.value = 60
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) clearInterval(countdownTimer)
    }, 1000)
  } catch (e) {
    error.value = e?.message || e?.msg || copy.value.sendFailed
  } finally {
    sending.value = false
  }
}

async function submit() {
  error.value = ''
  notice.value = ''
  if (password.value !== confirmPassword.value) {
    error.value = copy.value.passwordMismatch
    return
  }
  busy.value = true
  try {
    const payload = {
      email: emailAddress.value,
      password: password.value,
    }
    if (emailVerifyRequired.value) payload.email_code = emailCode.value.trim()
    if (inviteCode.value.trim()) payload.invite_code = inviteCode.value.trim()
    const result = await register(payload)
    const data = result?.data || result
    if (data?.auth_data) localStorage.setItem('auth_data', data.auth_data)
    if (data?.token) localStorage.setItem('token', data.token)
    if (data?.auth_data || data?.token) {
      await router.replace('/dashboard')
    } else {
      notice.value = copy.value.missingCredential
      await router.replace('/login')
    }
  } catch (e) {
    error.value = e?.message || e?.msg || copy.value.failed
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="relative grid min-h-screen place-items-center bg-background px-4 pb-10 pt-24 text-foreground sm:pt-28">
    <div class="absolute right-4 top-4 flex h-9 items-center gap-1 sm:right-6 sm:top-6">
      <button class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="isChinese ? 'Switch to English' : '切换到简体中文'" :title="copy.switchLanguage" @click="toggleLocale">
        <Languages :size="16" /><span>{{ isChinese ? 'EN' : 'ZH' }}</span>
      </button>
      <button class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'" :title="copy.switchTheme" @click="toggleTheme">
        <Sun v-if="dark" :size="17" /><Moon v-else :size="17" />
      </button>
    </div>

    <div class="w-full min-w-0 max-w-[380px]">
      <div class="absolute left-4 top-4 flex h-9 items-center gap-2 text-left sm:left-6 sm:top-6"><img v-if="appConfig.showLogo" src="/images/logo.png" :alt="appConfig.siteName" class="size-8 shrink-0 rounded-md object-contain" /><span class="max-w-[55vw] truncate text-xl font-semibold tracking-tight">{{ appConfig.siteName }}</span></div>
      <div class="min-w-0 rounded-xl border bg-card p-5 shadow-sm sm:p-7">
        <h1 class="text-xl font-semibold tracking-tight">{{ copy.title }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ copy.subtitle }}</p>
        <form v-if="configLoaded" class="mt-6 space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <label for="register-email" class="text-sm font-medium">{{ copy.email }}</label>
            <div v-if="whitelistEnabled" class="flex h-10 w-full min-w-0 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
              <input id="register-email" v-model.trim="emailLocal" type="text" required autocomplete="off" class="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" :placeholder="isChinese ? '邮箱用户名' : 'Email username'" />
              <div class="relative flex h-full min-w-0 shrink-0 items-center border-l bg-background pl-2 pr-6">
                <select v-model="selectedEmailSuffix" required class="h-full w-auto appearance-none bg-transparent pr-0 text-sm font-medium text-foreground outline-none" aria-label="Email domain">
                  <option v-for="suffix in emailSuffixes" :key="suffix" :value="suffix">@{{ suffix }}</option>
                </select>
                <span class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 border-x-[3px] border-t-[4px] border-x-transparent border-t-current text-muted-foreground" aria-hidden="true"></span>
              </div>
            </div>
            <input v-else id="register-email" v-model.trim="email" type="email" required autocomplete="email" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.emailPlaceholder" />
          </div>
          <div class="space-y-2">
            <label for="register-password" class="text-sm font-medium">{{ copy.password }}</label>
            <input id="register-password" v-model="password" type="password" required minlength="8" autocomplete="new-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.passwordPlaceholder" />
          </div>
          <div class="space-y-2">
            <label for="confirm-password" class="text-sm font-medium">{{ copy.confirmPassword }}</label>
            <input id="confirm-password" v-model="confirmPassword" type="password" required minlength="8" autocomplete="new-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.confirmPasswordPlaceholder" />
          </div>
          <div v-if="emailVerifyRequired" class="space-y-2">
            <label for="email-code" class="text-sm font-medium">{{ copy.code }}</label>
            <div class="flex h-10 w-full min-w-0 overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
              <input id="email-code" v-model.trim="emailCode" :required="emailVerifyRequired" autocomplete="one-time-code" class="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" :placeholder="copy.codePlaceholder" />
              <button type="button" class="h-full shrink-0 border-l bg-background px-3 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50" :disabled="sending || countdown > 0 || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))" @click="sendCode">
                {{ sending ? copy.sending : countdown > 0 ? countdown + copy.wait : copy.sendCode }}
              </button>
            </div>
          </div>
          <div class="space-y-2">
            <label for="invite-code" class="text-sm font-medium">{{ copy.invite }}</label>
            <input id="invite-code" v-model.trim="inviteCode" :required="inviteRequired" autocomplete="off" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.invitePlaceholder" />
          </div>
          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <p v-if="notice" class="text-sm text-muted-foreground">{{ notice }}</p>
          <button class="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))">
            {{ busy ? copy.submitting : copy.submit }}
          </button>
        </form>
        <div v-else class="mt-6 space-y-4" aria-hidden="true">
          <div v-for="item in 5" :key="item" class="space-y-2">
            <div class="h-4 w-24 animate-pulse rounded bg-muted"></div>
            <div class="h-10 w-full animate-pulse rounded-md border bg-muted/60"></div>
          </div>
          <div class="h-10 w-full animate-pulse rounded-md bg-muted"></div>
        </div>
        <p class="mt-5 text-center text-sm text-muted-foreground">
          <RouterLink to="/login" class="font-medium text-foreground underline-offset-4 hover:underline">{{ copy.login }}</RouterLink><span class="mx-2">|</span><RouterLink to="/forgot-password" class="font-medium text-foreground underline-offset-4 hover:underline">{{ copy.forgotPassword }}</RouterLink>
        </p>
      </div>
    </div>
  </main>
</template>
