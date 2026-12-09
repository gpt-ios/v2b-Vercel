<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { appConfig } from '@/config'
import {
  BookOpen, CreditCard, Gift, LayoutDashboard, LogOut,
  Menu, Moon, Package, Server, Sun, Ticket,
  Languages, UserRound,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const store = useStore()
const { t, locale } = useI18n()
const mobileOpen = ref(false)
const accountMenuOpen = ref(false)
const dark = computed(() => store.state.theme === 'dark')
const nav = [
  { key: 'nav.dashboard', to: '/dashboard', icon: LayoutDashboard },
  { key: 'nav.docs', to: '/docs', icon: BookOpen },
  { key: 'nav.plans', to: '/shop', icon: Package },
  { key: 'nav.servers', to: '/servers', icon: Server },
  { key: 'nav.orders', to: '/orders', icon: CreditCard },
  { key: 'nav.invite', to: '/invite', icon: Gift },
  { key: 'nav.tickets', to: '/tickets', icon: Ticket },
  { key: 'nav.profile', to: '/profile', icon: UserRound },
]
const title = computed(() => {
  if (route.path.startsWith('/order/')) return t('orders.detailTitle')
  if (route.path.startsWith('/shop/')) return t('shop.checkoutTitle')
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
    <div v-if="mobileOpen" class="fixed inset-0 z-[104] bg-black/40 lg:hidden" @click="mobileOpen = false" />
    <aside :class="['fixed left-0 inset-y-0 z-[105] flex w-[248px] flex-col border-r bg-card transition-transform lg:inset-y-0 lg:z-50 lg:translate-x-0', mobileOpen ? 'translate-x-0' : '-translate-x-full']">
      <div class="flex h-16 items-center border-b px-5">
        <div class="flex min-w-0 items-center gap-2"><img v-if="appConfig.showLogo" src="/images/logo.png" :alt="appConfig.siteName" class="size-8 shrink-0 rounded-md object-contain" /><span class="truncate font-semibold tracking-tight">{{ appConfig.siteName }}</span></div>
      </div>
      <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <div v-for="item in nav" :key="item.key">
          <span v-if="item.disabled" class="mb-1 flex cursor-default items-center gap-3 rounded-md px-3 py-2 text-[13px] text-muted-foreground/60">
            <component :is="item.icon" :size="16" :stroke-width="1.8" />{{ t(item.key) }}
          </span>
          <RouterLink v-else :to="item.to" @click="mobileOpen = false" :class="['mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors', route.path === item.to ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground']">
            <component :is="item.icon" :size="16" :stroke-width="1.8" />{{ t(item.key) }}
          </RouterLink>
        </div>
      </nav>
    </aside>

    <div class="lg:pl-[248px]">
      <header class="sticky top-0 z-[100] flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl sm:px-6">
        <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="t('nav.workspace')" @click="mobileOpen = !mobileOpen"><Menu :size="19" /></button>
        <span class="min-w-0 truncate text-sm font-medium">{{ title }}</span>
        <div class="ml-auto flex items-center gap-1">
          <button class="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :title="t('layout.language')" @click="toggleLocale"><Languages :size="17" /><span>{{ isChinese ? 'EN' : 'ZH' }}</span></button>
          <button class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :title="dark ? t('layout.lightTheme') : t('layout.darkTheme')" @click="toggleTheme"><Sun v-if="dark" :size="17" /><Moon v-else :size="17" /></button>
          <div class="relative ml-1 inline-flex shrink-0">
            <button type="button" class="grid size-9 place-items-center rounded-md border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :aria-expanded="accountMenuOpen" :title="t('layout.account')" @click="accountMenuOpen = !accountMenuOpen">
              <UserRound :size="17" :stroke-width="1.7" />
            </button>
            <div v-if="accountMenuOpen" class="absolute right-0 top-[calc(100%+8px)] z-[110] w-48 origin-top-right rounded-lg border border-border bg-card p-1.5 text-foreground shadow-xl shadow-black/20" style="background-color: hsl(var(--card)); opacity: 1;">
              <RouterLink to="/profile" class="flex min-h-10 w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 text-sm leading-none transition-colors hover:bg-accent hover:text-accent-foreground" @click="accountMenuOpen = false">
                <UserRound :size="16" :stroke-width="1.7" class="shrink-0 text-muted-foreground" />
                <span>{{ t('nav.profile') }}</span>
              </RouterLink>
              <button type="button" class="flex min-h-10 w-full items-center gap-2.5 whitespace-nowrap rounded-md px-3 text-left text-sm leading-none text-destructive transition-colors hover:bg-destructive/10" @click="signOut">
                <LogOut :size="16" :stroke-width="1.7" class="shrink-0" />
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
