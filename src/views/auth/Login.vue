<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStore } from 'vuex'
import { Languages, Moon, Sun } from 'lucide-vue-next'
import { login } from '@/api/auth'

const router = useRouter()
const store = useStore()
const { locale } = useI18n()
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
    if (!data?.auth_data && !data?.token) throw new Error(result?.message || 'Login response did not include an authentication credential.')
    await router.replace('/dashboard')
  } catch (e) {
    error.value = e?.message || e?.msg || 'Login failed'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="relative grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
    <div class="absolute right-4 top-4 flex items-center gap-1 sm:right-6 sm:top-6">
      <button
        class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        type="button"
        :aria-label="isChinese ? 'Switch to English' : '切换到简体中文'"
        :title="isChinese ? 'Switch language' : '切换语言'"
        @click="toggleLocale"
      >
        <Languages :size="16" />
        <span>{{ isChinese ? 'EN' : '中文' }}</span>
      </button>
      <button
        class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        type="button"
        :aria-label="dark ? 'Switch to light theme' : 'Switch to dark theme'"
        :title="dark ? 'Light theme' : 'Dark theme'"
        @click="toggleTheme"
      >
        <Sun v-if="dark" :size="17" />
        <Moon v-else :size="17" />
      </button>
    </div>

    <div class="w-full max-w-[380px]">
      <div class="mb-8 flex items-center justify-center gap-3"><div class="grid size-9 place-items-center rounded-lg bg-foreground text-background font-bold">V</div><span class="text-lg font-semibold tracking-tight">XiaoV2Board</span></div>
      <div class="rounded-xl border bg-card p-7 shadow-sm">
        <h1 class="text-xl font-semibold tracking-tight">Welcome back</h1><p class="mt-1 text-sm text-muted-foreground">Sign in to your account to continue.</p>
        <form class="mt-6 space-y-4" @submit.prevent="submit">
          <div class="space-y-2"><label for="email" class="text-sm font-medium">Email</label><input id="email" v-model.trim="email" type="email" required autocomplete="username" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="name@example.com" /></div>
          <div class="space-y-2"><label for="password" class="text-sm font-medium">Password</label><input id="password" v-model="password" type="password" required autocomplete="current-password" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" placeholder="Your password" /></div>
          <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
          <button class="h-10 w-full rounded-md bg-foreground text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50" :disabled="busy">{{ busy ? 'Signing in…' : 'Sign in' }}</button>
        </form>
      </div>
      <p class="mt-6 text-center text-xs text-muted-foreground">Secure access to your XiaoV2Board account</p>
    </div>
  </main>
</template>
