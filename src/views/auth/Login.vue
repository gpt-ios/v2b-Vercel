<script setup>
import { appConfig } from '@/config'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { login } from '@/api/auth'
import { RouterLink } from 'vue-router'

const router = useRouter()
const store = useStore()
const { locale, t } = useI18n()
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const dark = computed(() => store.state.theme === 'dark')
const isChinese = computed(() => locale.value === 'zh-CN')

function toggleTheme() {
  store.dispatch('toggleTheme')
}
function toggleLocale() {
  locale.value = isChinese.value ? 'en-US' : 'zh-CN'
  localStorage.setItem('locale', locale.value)
}

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const result = await login({ email: email.value, password: password.value, rememberMe: true })
    const data = result?.data || result
    if (data?.auth_data) localStorage.setItem('auth_data', data.auth_data)
    if (data?.token) localStorage.setItem('token', data.token)
    if (!data?.auth_data && !data?.token) throw new Error(result?.message || t('auth.missingCredential'))
    await router.replace('/dashboard')
  } catch (e) {
    error.value = e?.message || e?.msg || t('auth.loginFailed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="relative grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
    <div class="absolute right-4 top-4 flex h-9 items-center gap-1 sm:right-6 sm:top-6">
      <button
        class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        type="button"
        :aria-label="isChinese ? 'Switch to English' : '切换到简体中文'"
        :title="t('auth.switchLanguage')"
        @click="toggleLocale"
      >
        <Languages :size="16" />
        <span>{{ isChinese ? 'EN' : 'ZH' }}</span>
      </button>
      <button
        class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        type="button"
        :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'"
        :title="t('auth.switchTheme')"
        @click="toggleTheme"
      >
        <Sun v-if="dark" :size="17" />
        <Moon v-else :size="17" />
      </button>
    </div>

    <div class="w-full max-w-[380px]">
      <div class="absolute left-4 top-4 flex h-9 items-center gap-2 text-left sm:left-6 sm:top-6"><img v-if="appConfig.showLogo" src="/images/logo.png" :alt="appConfig.siteName" class="size-8 shrink-0 rounded-md object-contain" /><span class="max-w-[55vw] truncate text-xl font-semibold tracking-tight">{{ appConfig.siteName }}</span></div>
      <div class="rounded-xl border bg-card p-7 shadow-sm">
        <h1 class="text-xl font-semibold tracking-tight">{{ t('auth.welcome') }}</h1><p class="mt-1 text-sm text-muted-foreground">{{ t('auth.subtitle') }}</p>
        <form class="mt-6 space-y-4" @submit.prevent="submit">
          <div class="space-y-2"><label for="email" class="text-sm font-medium">{{ t('auth.email') }}</label><input id="email" v-model.trim="email" type="email" required autocomplete="username" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('auth.emailPlaceholder')" /></div>
          <div class="space-y-2"><label for="password" class="text-sm font-medium">{{ t('auth.password') }}</label><input id="password" v-model="password" type="password" required autocomplete="current-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" :placeholder="t('auth.passwordPlaceholder')" /></div>
          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <button class="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy">{{ busy ? t('auth.signingIn') : t('auth.signIn') }}</button>
        </form>
        <p class="mt-5 text-center text-sm text-muted-foreground"><RouterLink to="/register" class="font-medium text-foreground underline-offset-4 hover:underline">{{ isChinese ? '注册' : 'Sign up' }}</RouterLink><span class="mx-2">|</span><RouterLink to="/forgot-password" class="font-medium text-foreground underline-offset-4 hover:underline">{{ isChinese ? '忘记密码' : 'Forgot password' }}</RouterLink></p>
      </div>
    </div>
  </main>
</template>
