<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { getWebsiteConfig, register, sendEmailVerify } from '@/api/auth'

const router = useRouter()
const store = useStore()
const { locale } = useI18n()
const email = ref('')
const emailLocal = ref('')
const emailSuffixes = ref([])
const selectedEmailSuffix = ref('')
const whitelistEnabled = computed(() => emailSuffixes.value.length > 0)
const emailAddress = computed(() => whitelistEnabled.value ? `${emailLocal.value.trim()}@${selectedEmailSuffix.value}` : email.value.trim())
const password = ref('')
const confirmPassword = ref('')
const emailCode = ref('')
const inviteCode = ref('')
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
  password: '密码', passwordPlaceholder: '请设置登录密码',
  confirmPassword: '确认密码', confirmPasswordPlaceholder: '请再次输入密码',
  invite: '邀请码（选填）', invitePlaceholder: '请输入邀请码（如有）',
  submit: '注册', submitting: '正在注册…', sending: '发送中…',
  sent: '验证码已发送，请检查邮箱。', wait: '秒后重新发送',
  login: '已有账户？返回登录', failed: '注册失败', sendFailed: '验证码发送失败',
  missingCredential: '注册成功，但响应中未包含登录凭据。请返回登录。',
  switchLanguage: '切换语言', switchTheme: '切换主题',
} : {
  title: 'Create an account', subtitle: 'Sign up for your XiaoV2Board account.',
  email: 'Email', emailPlaceholder: 'Enter your email',
  code: 'Email verification code', codePlaceholder: 'Enter verification code', sendCode: 'Send code',
  password: 'Password', passwordPlaceholder: 'Create a password',
  confirmPassword: 'Confirm password', confirmPasswordPlaceholder: 'Enter your password again',
  invite: 'Invitation code (optional)', invitePlaceholder: 'Enter invitation code if you have one',
  submit: 'Create account', submitting: 'Creating account…', sending: 'Sending…',
  sent: 'Verification code sent. Check your inbox.', wait: 's before resending',
  login: 'Already have an account? Sign in', failed: 'Registration failed', sendFailed: 'Unable to send verification code',
  missingCredential: 'Registration succeeded, but no login credentials were returned. Please sign in.',
  switchLanguage: 'Switch language', switchTheme: 'Switch theme',
})

let countdownTimer
onBeforeUnmount(() => clearInterval(countdownTimer))

async function loadEmailSuffixes() {
  try {
    const response = await getWebsiteConfig()
    const config = response?.data || response || {}
    const suffixes = config?.email_whitelist_suffix
    if (Array.isArray(suffixes)) {
      emailSuffixes.value = suffixes
        .map((item) => String(item).trim().replace(/^@/, '').toLowerCase())
        .filter(Boolean)
      selectedEmailSuffix.value = emailSuffixes.value[0] || ''
    }
  } catch (e) {
    // Keep the standard email input available if public configuration cannot be loaded.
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
    error.value = isChinese.value ? '两次输入的密码不一致。' : 'The passwords do not match.'
    return
  }
  busy.value = true
  try {
    const payload = {
      email: emailAddress.value,
      password: password.value,
      email_code: emailCode.value.trim(),
    }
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
  <main class="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-background px-5 pb-10 pt-20 text-foreground sm:px-6 sm:py-12">
    <div class="absolute right-4 top-4 flex items-center gap-1 sm:right-6 sm:top-6">
      <button class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="isChinese ? 'Switch to English' : '切换到简体中文'" :title="copy.switchLanguage" @click="toggleLocale">
        <Languages :size="16" /><span>{{ isChinese ? 'EN' : '中文' }}</span>
      </button>
      <button class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" type="button" :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'" :title="copy.switchTheme" @click="toggleTheme">
        <Sun v-if="dark" :size="17" /><Moon v-else :size="17" />
      </button>
    </div>

    <section class="w-full max-w-[420px] min-w-0">
      <header class="mb-10 flex flex-col items-center justify-center text-center">
        <span class="text-3xl font-semibold tracking-tight">XiaoV2Board</span>
        <h1 class="mt-3 text-xl font-medium">{{ copy.title }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ copy.subtitle }}</p>
      </header>

      <form class="space-y-4" @submit.prevent="submit">
        <div v-if="whitelistEnabled" class="flex h-12 w-full min-w-0 overflow-hidden rounded-lg border bg-background focus-within:ring-2 focus-within:ring-ring">
          <input id="register-email" v-model.trim="emailLocal" type="text" required autocomplete="off" class="min-w-0 flex-1 bg-transparent px-3 text-base outline-none" :placeholder="isChinese ? '邮箱' : 'Email'" />
          <span class="flex shrink-0 items-center text-base text-muted-foreground">@</span>
          <select v-model="selectedEmailSuffix" required class="w-[40%] min-w-0 shrink bg-transparent px-2 text-base outline-none" aria-label="Email domain">
            <option v-for="suffix in emailSuffixes" :key="suffix" :value="suffix">{{ suffix }}</option>
          </select>
        </div>
        <input v-else id="register-email" v-model.trim="email" type="email" required autocomplete="email" class="h-12 w-full rounded-lg border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.emailPlaceholder" />

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input id="email-code" v-model.trim="emailCode" required autocomplete="one-time-code" class="h-12 min-w-0 rounded-lg border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.codePlaceholder" />
          <button type="button" class="h-12 w-full rounded-lg border bg-background px-4 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto" :disabled="sending || countdown > 0 || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))" @click="sendCode">
            {{ sending ? copy.sending : countdown > 0 ? countdown + copy.wait : copy.sendCode }}
          </button>
        </div>

        <input id="register-password" v-model="password" type="password" required minlength="8" autocomplete="new-password" class="h-12 w-full rounded-lg border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.passwordPlaceholder" />
        <input id="confirm-password" v-model="confirmPassword" type="password" required minlength="8" autocomplete="new-password" class="h-12 w-full rounded-lg border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.confirmPasswordPlaceholder" />
        <input id="invite-code" v-model.trim="inviteCode" autocomplete="off" class="h-12 w-full rounded-lg border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-ring" :placeholder="copy.invitePlaceholder" />

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <p v-if="notice" class="text-sm text-muted-foreground">{{ notice }}</p>
        <button class="h-12 w-full rounded-lg bg-foreground text-base font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy || (whitelistEnabled && (!emailLocal.trim() || !selectedEmailSuffix))">
          {{ busy ? copy.submitting : copy.submit }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-muted-foreground">
        <RouterLink to="/login" class="font-medium text-foreground hover:underline">{{ copy.login }}</RouterLink>
      </p>
    </section>
  </main>
</template>
