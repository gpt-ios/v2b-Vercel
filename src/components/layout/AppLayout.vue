<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
import {
  Activity, ArrowUpRight, Bell, ChevronDown, CircleHelp, CreditCard, Gauge,
  Gift, LayoutDashboard, LogOut, Menu, Moon, Package, Server, Settings2,
  Sun, Ticket, Wallet, X,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const store = useStore()
const mobileOpen = ref(false)
const dark = computed(() => store.state.theme === 'dark')
const nav = [
  { label: 'Overview', group: 'Workspace' },
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Plans', to: '/shop', icon: Package },
  { label: 'Subscription', to: '/subscription', icon: Activity },
  { label: 'Servers', to: '/servers', icon: Server },
  { label: 'Traffic usage', to: '/traffic', icon: Gauge },
  { label: 'Account', group: 'Manage' },
  { label: 'Orders', to: '/orders', icon: CreditCard },
  { label: 'Wallet', to: '/wallet', icon: Wallet },
  { label: 'Referral', to: '/invite', icon: Gift },
  { label: 'Support tickets', to: '/tickets', icon: Ticket },
  { label: 'Settings', to: '/profile', icon: Settings2 },
]
const title = computed(() => nav.find((item) => item.to === route.path)?.label || 'Dashboard')
function toggleTheme() { store.dispatch('toggleTheme'); document.documentElement.classList.toggle('dark', !dark.value) }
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
        <div v-for="item in nav" :key="item.label">
          <p v-if="item.group" class="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{{ item.group }}</p>
          <RouterLink v-else :to="item.to" @click="mobileOpen = false" :class="['mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors', route.path === item.to ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground']">
            <component :is="item.icon" :size="16" :stroke-width="1.8" />{{ item.label }}
          </RouterLink>
        </div>
      </nav>
      <div class="border-t p-3">
        <div class="flex items-center gap-3 rounded-md p-2">
          <div class="grid size-8 place-items-center rounded-full bg-secondary text-xs font-semibold">U</div>
          <div class="min-w-0 flex-1"><p class="truncate text-xs font-medium">Your account</p><p class="text-[11px] text-muted-foreground">XiaoV2Board</p></div>
          <button class="text-muted-foreground hover:text-foreground" title="Sign out" @click="signOut"><LogOut :size="16" /></button>
        </div>
      </div>
    </aside>

    <div class="lg:pl-[248px]">
      <header class="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl sm:px-6">
        <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary lg:hidden" @click="mobileOpen = true"><Menu :size="18" /></button>
        <div class="flex items-center gap-2 text-sm"><span class="text-muted-foreground">Workspace</span><span class="text-muted-foreground">/</span><span class="font-medium">{{ title }}</span></div>
        <div class="ml-auto flex items-center gap-1">
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" title="Help"><CircleHelp :size="17" /></button>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" title="Notifications"><Bell :size="17" /></button>
          <button class="rounded-md p-2 text-muted-foreground hover:bg-secondary" :title="dark ? 'Light theme' : 'Dark theme'" @click="toggleTheme"><Sun v-if="dark" :size="17" /><Moon v-else :size="17" /></button>
          <div class="ml-2 flex items-center gap-2 border-l pl-3"><div class="grid size-7 place-items-center rounded-full bg-secondary text-[11px] font-semibold">U</div><ChevronDown :size="14" class="text-muted-foreground" /></div>
        </div>
      </header>
      <main class="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8"><RouterView /></main>
    </div>
  </div>
</template>
