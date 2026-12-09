<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-vue-next'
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
function nodeTags(node) {
  const value = node?.tags ?? node?.tag
  if (Array.isArray(value)) return value.map(item => typeof item === 'object' ? item.name ?? item.label : item).filter(Boolean)
  if (typeof value === 'string' && value.trim()) return value.split(/[,，]/).map(item => item.trim()).filter(Boolean)
  return []
}
function nodeOnline(node) {
  const value = node?.online ?? node?.available ?? node?.is_online ?? node?.status
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value === null || value === undefined || value === '') return false
  const normalized = String(value).toLowerCase()
  return ['online', 'true', '1', 'available', '正常', '在线'].includes(normalized)
}
function nodeRate(node) {
  const value = node?.rate ?? node?.倍率 ?? node?.traffic_rate ?? node?.ratio ?? node?.倍率系数
  if (value === null || value === undefined || value === '') return '1x'
  const number = Number(value)
  return Number.isFinite(number) ? `${number}x` : `${String(value).replace(/x$/i, '')}x`
}
const visibleNodes = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return nodes.value
  return nodes.value.filter((node, index) => `${nodeName(node, index)} ${JSON.stringify(node)}`.toLowerCase().includes(term))
})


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
  <div class="space-y-6">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-semibold tracking-tight">{{ t('nav.servers') }}</h1>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="loadNodes">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}
      </button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>

    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('servers.loading') }}</div>
    <div v-else-if="!visibleNodes.length" class="rounded-xl border bg-card py-16 text-center">
      <p class="text-sm font-medium">{{ nodes.length ? t('servers.noMatch') : t('servers.noNodes') }}</p>
      <p class="mt-1 text-xs text-muted-foreground">{{ nodes.length ? t('servers.trySearch') : t('servers.emptyHint') }}</p>
    </div>
    <div v-else class="space-y-3">
      <article v-for="(node, index) in visibleNodes" :key="node.id ?? node.uuid ?? nodeName(node, index)" class="relative min-h-[124px] overflow-hidden rounded-xl border bg-card p-5 shadow-sm">
        <div class="absolute right-0 top-0 rounded-bl-lg px-3 py-1.5 text-xs font-semibold text-white" :class="nodeOnline(node) ? 'bg-blue-600' : 'bg-slate-500'">
          {{ nodeOnline(node) ? '在线' : '离线' }}
        </div>
        <div class="max-w-[75%]">
          <h2 class="break-words text-base font-semibold tracking-tight">{{ nodeName(node, nodes.indexOf(node)) }}</h2>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span v-for="(tag, tagIndex) in (nodeTags(node).length ? nodeTags(node) : ['无标签'])" :key="tagIndex" class="inline-flex rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white">{{ tag }}</span>
          </div>
        </div>
        <div class="mt-5 flex justify-end">
          <span class="font-mono text-2xl font-bold tracking-tight text-muted-foreground/60">{{ nodeRate(node) }}</span>
        </div>
      </article>
    </div>
  </div>
</template>
