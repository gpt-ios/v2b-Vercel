<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
import {
  Activity, CreditCard, Gauge, Gift, LayoutDashboard, LogOut,
  Menu, Moon, Package, Server, Settings2, Sun, Ticket, Wallet,
  X, Languages, UserRound,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const store = useStore()
const { t, locale } = useI18n()
const mobileOpen = ref(false)
const accountMenuOpen = ref(false)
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
function signOut() { accountMenuOpen.value = false; store.dispatch('logout'); router.push('/login') }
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
        <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="t('nav.workspace')" @click="mobileOpen = !mobileOpen"><Menu :size="19" /></button>
        <span class="text-sm font-medium">{{ title }}</span>
        <div class="ml-auto flex items-center gap-1">
          <button class="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :title="t('layout.language')" @click="toggleLocale"><Languages :size="17" /><span>{{ isChinese ? 'EN' : '中' }}</span></button>
          <button class="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :title="dark ? t('layout.lightTheme') : t('layout.darkTheme')" @click="toggleTheme"><Sun v-if="dark" :size="17" /><Moon v-else :size="17" /></button>
          <div class="relative ml-1">
            <button type="button" class="inline-flex h-9 items-center gap-2 rounded-md px-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :aria-expanded="accountMenuOpen" :title="t('layout.account')" @click="accountMenuOpen = !accountMenuOpen">
              <span class="grid size-7 place-items-center rounded-full border border-border"><UserRound :size="16" :stroke-width="1.7" /></span>
              <span class="text-xs">▼</span>
            </button>
            <div v-if="accountMenuOpen" class="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-lg shadow-black/10">
              <RouterLink to="/profile" class="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground" @click="accountMenuOpen = false">
                <UserRound :size="16" :stroke-width="1.7" class="text-muted-foreground" />
                <span>{{ t('nav.profile') }}</span>
              </RouterLink>
              <button type="button" class="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-destructive transition-colors hover:bg-destructive/10" @click="signOut">
                <LogOut :size="16" :stroke-width="1.7" />
                <span>{{ t('layout.signOut') }}</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8"><RouterView /></main>
    </div>
  </div>
</template>
