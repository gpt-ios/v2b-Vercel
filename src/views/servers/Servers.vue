<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, Cpu, LoaderCircle, RefreshCw, Server, Wifi } from 'lucide-vue-next'
import { fetchServerNodes } from '@/api/servers'

const loading = ref(true)
const error = ref('')
const nodes = ref([])
const search = ref('')

function unwrap(value) {
  let current = value
  for (let i = 0; i < 4; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function extractNodes(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  if (!data || typeof data !== 'object') return []
  for (const key of ['list', 'servers', 'nodes', 'items']) {
    if (Array.isArray(data[key])) return data[key]
  }
  return []
}
function nodeName(node, index) {
  for (const key of ['name', 'server_name', 'remarks', 'label', 'title']) {
    if (node?.[key] !== undefined && node[key] !== null && node[key] !== '') return String(node[key])
  }
  return `Node ${index + 1}`
}
function formatValue(value) {
  if (value === null) return 'null'
  if (value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}
function prettyKey(key) {
  return String(key).replace(/[_-]/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
}
function isLikelyInternal(value) {
  return ['id', 'created_at', 'updated_at', 'deleted_at'].includes(String(value).toLowerCase())
}
const visibleNodes = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return nodes.value
  return nodes.value.filter((node, index) => `${nodeName(node, index)} ${JSON.stringify(node)}`.toLowerCase().includes(term))
})
const onlineCount = computed(() => nodes.value.filter(node => node?.available === true || node?.online === true || node?.status === 'online').length)

async function loadNodes() {
  loading.value = true
  error.value = ''
  try {
    nodes.value = extractNodes(await fetchServerNodes())
  } catch (e) {
    error.value = e?.message || 'Unable to load server nodes.'
  } finally {
    loading.value = false
  }
}
onMounted(loadNodes)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">Network</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight"{{ t('nav.servers') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">Browse the server nodes returned by your XiaoV2Board account.</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="loadNodes">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}
      </button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-xl border bg-card p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><Server :size="16" />Total nodes</div>
        <p class="mt-3 text-2xl font-semibold tabular-nums">{{ nodes.length }}</p>
      </div>
      <div class="rounded-xl border bg-card p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><Wifi :size="16" />Available status indicators</div>
        <p class="mt-3 text-2xl font-semibold tabular-nums">{{ onlineCount }}</p>
        <p class="mt-1 text-xs text-muted-foreground">Counted only when the API explicitly returns an online/available status.</p>
      </div>
    </div>

    <section class="rounded-xl border bg-card">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div><h2 class="font-semibold tracking-tight">Node list</h2><p class="mt-1 text-xs text-muted-foreground">{{ visibleNodes.length }} of {{ nodes.length }} nodes</p></div>
        <input v-model="search" type="search" placeholder="Search nodes…" class="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring sm:w-56" />
      </div>

      <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />Loading server nodes…</div>
      <div v-else-if="!visibleNodes.length" class="py-16 text-center">
        <Cpu :size="27" class="mx-auto text-muted-foreground" />
        <p class="mt-3 text-sm font-medium">{{ nodes.length ? 'No matching nodes' : 'No server nodes returned' }}</p>
        <p class="mt-1 text-xs text-muted-foreground">{{ nodes.length ? 'Try another search term.' : 'The server list is empty or the response did not contain a node list.' }}</p>
      </div>
      <div v-else class="grid gap-3 p-4 md:grid-cols-2">
        <article v-for="(node, index) in visibleNodes" :key="node.id ?? node.uuid ?? nodeName(node, index)" class="min-w-0 rounded-lg border bg-background p-4">
          <div class="flex items-start gap-3">
            <span class="rounded-lg bg-secondary p-2.5 text-muted-foreground"><Server :size="17" /></span>
            <div class="min-w-0 flex-1">
              <h3 class="break-words text-sm font-semibold">{{ nodeName(node, nodes.indexOf(node)) }}</h3>
              <p v-if="node.country || node.region || node.location" class="mt-1 text-xs text-muted-foreground">{{ [node.country, node.region, node.location].filter(Boolean).join(' · ') }}</p>
            </div>
            <span v-if="node.status !== undefined || node.online !== undefined || node.available !== undefined" class="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium" :class="node.status === 'online' || node.online === true || node.available === true ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600' : 'border-border bg-secondary text-muted-foreground'">{{ formatValue(node.status ?? (node.online ?? node.available)) }}</span>
          </div>
          <dl class="mt-4 space-y-2 border-t pt-3">
            <div v-for="([key, value]) in Object.entries(node || {}).filter(([key]) => !isLikelyInternal(key) && !['name', 'server_name', 'remarks', 'label', 'title', 'country', 'region', 'location', 'status', 'online', 'available'].includes(key))" :key="key" class="flex items-start justify-between gap-4 text-xs">
              <dt class="shrink-0 text-muted-foreground">{{ prettyKey(key) }}</dt>
              <dd class="min-w-0 break-all text-right font-medium">{{ formatValue(value) }}</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
    <p class="text-xs text-muted-foreground">Node attributes are rendered from the API response. No speed, latency, or availability information is estimated when the server does not provide it.</p>
  </div>
</template>
