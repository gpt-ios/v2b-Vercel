<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { Activity, AlertCircle, ArrowDownToLine, ArrowUpFromLine, CalendarClock, LoaderCircle, RefreshCw, Search } from 'lucide-vue-next'
import { get{{ t('traffic.amount') }}Log } from '@/api/trafficLog'

const loading = ref(true)
const error = ref('')
const records = ref([])
const search = ref('')

function unwrap(value) {
  let current = value
  for (let i = 0; i < 5; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}

function extractRecords(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  if (!data || typeof data !== 'object') return []
  for (const key of ['list', 'data', 'logs', 'records', 'items', 'traffic_log']) {
    if (Array.isArray(data[key])) return data[key]
  }
  // Some API responses wrap the list in a pagination object.
  for (const value of Object.values(data)) {
    if (Array.isArray(value)) return value
  }
  return []
}

function humanize(key) {
  const labels = {
    created_at: '{{ t('traffic.date') }}', record_at: '{{ t('traffic.date') }}', timestamp: '{{ t('traffic.date') }}', time: '{{ t('traffic.date') }}',
    u: '{{ t('traffic.upload') }}', upload: '{{ t('traffic.upload') }}', upload_traffic: '{{ t('traffic.upload') }}',
    d: '{{ t('traffic.download') }}', download: '{{ t('traffic.download') }}', download_traffic: '{{ t('traffic.download') }}',
    total: 'Total', total_traffic: 'Total', rate: '倍率', server_name: 'Server',
    server: 'Server', node_name: 'Node', node: 'Node', record_type: 'Type',
  }
  return labels[String(key).toLowerCase()] || String(key).replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function is{{ t('traffic.date') }}Key(key) {
  return /(^|_)(created_at|record_at|timestamp|time|date)$/i.test(key) || /时间|日期/.test(key)
}
function is{{ t('traffic.amount') }}Key(key) {
  return /(^|_)(u|d|upload|download|total|traffic|used|usage)(_|$)/i.test(key) || /流量|上传|下载/.test(key)
}
function format{{ t('traffic.date') }}(value) {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  const date = typeof value === 'number' || (String(value).length >= 10 && /^\d+$/.test(String(value)))
    ? new {{ t('traffic.date') }}(numeric < 1e12 ? numeric * 1000 : numeric)
    : new {{ t('traffic.date') }}(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.{{ t('traffic.date') }}TimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
function formatBytes(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value ?? '—')
  if (number === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(Math.abs(number)) / Math.log(1024)), units.length - 1)
  return `${(number / (1024 ** index)).toFixed(index > 1 ? 2 : 1)} ${units[index]}`
}
function displayValue(key, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (is{{ t('traffic.date') }}Key(key)) return format{{ t('traffic.date') }}(value)
  if (is{{ t('traffic.amount') }}Key(key) && (typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value)))) return formatBytes(value)
  if (typeof value === 'object') return JSON.stringify(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

const columns = computed(() => {
  const keys = []
  for (const row of records.value) {
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      for (const key of Object.keys(row)) if (!keys.includes(key)) keys.push(key)
    }
  }
  const preferred = ['created_at', 'record_at', 'timestamp', 'time', 'server_name', 'server', 'node_name', 'node', 'u', 'upload', 'upload_traffic', 'd', 'download', 'download_traffic', 'total', 'total_traffic', 'rate']
  return [...preferred.filter(key => keys.includes(key)), ...keys.filter(key => !preferred.includes(key))].slice(0, 8)
})
const filteredRecords = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return records.value
  return records.value.filter(row => JSON.stringify(row).toLowerCase().includes(term))
})
const total{{ t('traffic.upload') }} = computed(() => sum{{ t('traffic.amount') }}(['u', 'upload', 'upload_traffic', 'up']))
const total{{ t('traffic.download') }} = computed(() => sum{{ t('traffic.amount') }}(['d', 'download', 'download_traffic', 'down']))
function sum{{ t('traffic.amount') }}(keys) {
  let found = false
  const total = records.value.reduce((sum, row) => {
    if (!row || typeof row !== 'object') return sum
    const key = Object.keys(row).find(item => keys.includes(item.toLowerCase()))
    if (!key || row[key] === null || row[key] === '') return sum
    const number = Number(row[key])
    if (!Number.isFinite(number)) return sum
    found = true
    return sum + number
  }, 0)
  return found ? formatBytes(total) : '—'
}

async function loadRecords() {
  loading.value = true
  error.value = ''
  try {
    records.value = extractRecords(await get{{ t('traffic.amount') }}Log())
  } catch (e) {
    error.value = e?.message || 'Unable to load traffic records.'
  } finally {
    loading.value = false
  }
}
onMounted(loadRecords)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">Network</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight"{{ t('nav.traffic') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">Review traffic records returned by your XiaoV2Board account.</p>
      </div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="loadRecords">
        <RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />Refresh
      </button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}
    </div>

    <div class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-xl border bg-card p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><Activity :size="16" />Records</div>
        <p class="mt-3 text-2xl font-semibold tabular-nums">{{ records.length }}</p>
      </div>
      <div class="rounded-xl border bg-card p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><ArrowUpFromLine :size="16" />{{ t('traffic.upload') }} in records</div>
        <p class="mt-3 text-2xl font-semibold tabular-nums">{{ total{{ t('traffic.upload') }} }}</p>
      </div>
      <div class="rounded-xl border bg-card p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground"><ArrowDownToLine :size="16" />{{ t('traffic.download') }} in records</div>
        <p class="mt-3 text-2xl font-semibold tabular-nums">{{ total{{ t('traffic.download') }} }}</p>
      </div>
    </div>

    <section class="overflow-hidden rounded-xl border bg-card">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div>
          <h2 class="font-semibold tracking-tight">{{ t('traffic.amount') }} records</h2>
          <p class="mt-1 text-xs text-muted-foreground">{{ filteredRecords.length }} of {{ records.length }} records</p>
        </div>
        <div class="relative w-full sm:w-64">
          <Search :size="15" class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input v-model="search" type="search" placeholder="{{ t('traffic.search') }}" class="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring" />
        </div>
      </div>

      <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('common.loading') }}</div>
      <div v-else-if="!filteredRecords.length" class="py-16 text-center">
        <CalendarClock :size="27" class="mx-auto text-muted-foreground" />
        <p class="mt-3 text-sm font-medium">{{ records.length ? 'No matching records' : 'No traffic records returned' }}</p>
        <p class="mt-1 text-xs text-muted-foreground">{{ records.length ? 'Try another search term.' : 'There are no records to display, or the response did not contain a record list.' }}</p>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-left text-sm">
          <thead class="bg-secondary/50 text-xs text-muted-foreground">
            <tr><th v-for="column in columns" :key="column" class="whitespace-nowrap px-4 py-3 font-medium">{{ humanize(column) }}</th></tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="(row, index) in filteredRecords" :key="row.id ?? row.record_id ?? index" class="hover:bg-secondary/30">
              <td v-for="column in columns" :key="column" class="max-w-[260px] break-all px-4 py-3">{{ displayValue(column, row?.[column]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <p class="text-xs text-muted-foreground">Fields and values are rendered from the API response. {{ t('traffic.upload') }}/download totals are shown only when matching numeric fields are present in the returned records.</p>
  </div>
</template>
