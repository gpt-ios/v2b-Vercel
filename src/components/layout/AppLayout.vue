<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
import {
  Activity, Bell, ChevronDown, CircleHelp, CreditCard, Gauge,
  Gift, LayoutDashboard, LogOut, Menu, Moon, Package, Server,
  Settings2, Sun, Ticket, Wallet, X, Languages,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const store = useStore()
const { t, locale } = useI18n()
const mobileOpen = ref(false)
const dark = computed(() => store.state.theme === 'dark')
const nav = [
  { group: 'nav.workspace' },
  { key: 'nav.dashboard', to: '/dashboard', icon: LayoutDashboard },
  { key: 'nav.plans', to: '/shop', icon: Package },
  { key: 'nav.subscription', to: '/subscription', icon: Activity },
  { key: 'nav.servers', to: '/servers', icon: Server },
  { key: 'nav.traffic', to: '/traffic', icon: Gauge },
  { group: 'nav.account' },
  { key: 'nav.orders', to: '/orders', icon: CreditCard },
  { key: 'nav.wallet', to: '/wallet', icon: Wallet },
  { key: 'nav.invite', to: '/invite', icon: Gift },
  { key: 'nav.tickets', to: '/tickets', icon: Ticket },
  { key: 'nav.profile', to: '/profile', icon: Settings2 },
]
const title = computed(() => {
  const item = nav.find((entry) => entry.to === route.path)
  return item ? t(item.key) : t('nav.dashboard')
})
const isChinese = computed(() => locale.value === 'zh-CN')
function toggleTheme() { store.dispatch('toggleTheme') }
function toggleLocale() {
  locale.value = isChinese.value ? 'en-US' : 'zh-CN'
  localStorage.setItem('locale', locale.value)
}
function signOut() { store.dispatch('logout'); router.push('/login') }
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <div v-if="mobileOpen" class="fixed inset-0 z-40 bg-black/40 lg:hidden" @click="mobileOpen = false" />
    <aside :class="['fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r bg-card transition-transform lg:translate-x-0', mobileOpen ? 'translate-x-0' : '-translate-x-full']">
      <div class="flex h-16 items-center gap-3 border-b px-5">
        <div class="grid size-8 place-items-center rounded-lg bg-foreground text-background"><span class="text-sm font-bold">V</span></div>
        <span class="font-semibold tracking-tight">XiaoV2Board</span>
        <button class="ml-auto rounded-md p-1 text-muted-foreground lg:hidden" @click="mobileOpen = false"><X :size="18" /></button>
      </div>
      <nav class="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        <div v-for="(item, index) in nav" :key="item.key || item.group + index">
          <p v-if="item.group" class="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{{ t(item.group) }}</p>
          <RouterLink v-else :to="item.to" @click="mobileOpen = false" :class="['mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors', route.path === item.to ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground']">
            <component :is="item.icon" :size="16" :stroke-width="1.8" />{{ t(item.key) }}
          </RouterLink>
        </div>
      </nav>
      <div class="border-t p-3">
        <div class="flex items-center gap-3 rounded-md p-2">
          <div class="grid size-8 place-items-center rounded-full bg-secondary text-xs font-semibold">U</div>
          <div class="min-w-0 flex-1"><p class="truncate text-xs font-medium">{{ t('layout.account') }}</p><p class="text-[11px] text-muted-foreground">XiaoV2Board</p></div>
          <button class="text-muted-foreground hover:text-foreground" :title="t('layout.signOut')" @click="signOut"><LogOut :size="16" /></button>
        </div>
      </div>
    </aside>

    <div class="lg:pl-[248px]">
      <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl sm:px-6">
        <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary lg:hidden" @click="mobileOpen = true"><Menu :size="18" /></button>
        <div class="flex items-center gap-2 text-sm"><span class="text-muted-foreground">{{ t('nav.workspace') }}</span><span class="text-muted-foreground">/</span><span class="font-medium">{{ title }}</span></div>
        <div class="ml-auto flex items-center gap-1">
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="t('layout.help')"><CircleHelp :size="17" /></button>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="t('layout.notifications')"><Bell :size="17" /></button>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="t('layout.language')" @click="toggleLocale"><Languages :size="17" /><span class="ml-1 text-xs">{{ isChinese ? 'EN' : '中' }}</span></button>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="dark ? t('layout.lightTheme') : t('layout.darkTheme')" @click="toggleTheme"><Sun v-if="dark" :size="17" /><Moon v-else :size="17" /></button>
          <div class="ml-2 flex items-center gap-2 border-l pl-3"><div class="grid size-7 place-items-center rounded-full bg-secondary text-[11px] font-semibold">U</div><ChevronDown :size="14" class="text-muted-foreground" /></div>
        </div>
      </header>
      <main class="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8"><RouterView /></main>
    </div>
  </div>
</template>
