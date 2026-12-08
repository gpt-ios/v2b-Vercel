<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, Check, Copy, ExternalLink, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-vue-next'
import { getSubscribe } from '@/api/dashboard'

const loading = ref(true)
const error = ref('')
const copied = ref('')
const responseData = ref(null)

function unwrap(value) {
  let current = value
  for (let i = 0; i < 4; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function flatten(value, prefix = '') {
  if (value === null || value === undefined) return []
  if (Array.isArray(value)) return value.flatMap((item, index) => flatten(item, prefix ? `${prefix}[${index}]` : String(index)))
  if (typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return [{ key: prefix || 'value', value: String(value) }]
}
function isUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch { return false }
}
const entries = computed(() => flatten(responseData.value))
const linkEntries = computed(() => entries.value.filter(item => isUrl(item.value) && /subscribe|subscription|url|link/i.test(item.key)))
const displayEntries = computed(() => entries.value.filter(item => !linkEntries.value.includes(item)))
async function copyValue(value, key) {
  try {
    await navigator.clipboard.writeText(value)
    copied.value = key
  } catch {
    error.value = 'Clipboard access is unavailable in this browser.'
  }
}
async function load() {
  loading.value = true
  error.value = ''
  copied.value = ''
  try {
    responseData.value = unwrap(await getSubscribe())
  } catch (e) {
    error.value = e?.message || 'Unable to load subscription information.'
  } finally {
    loading.value = false
  }
}
function label(key) {
  return key.replace(/[._]/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
}
onMounted(load)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div><p class="text-sm text-muted-foreground">{{ t('layout.account') }}</p><h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('nav.subscription') }}</h1><p class="mt-1 text-sm text-muted-foreground">{{ t('subscription.subtitle') }}</p></div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-secondary disabled:opacity-50" :disabled="loading" @click="load"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}</button>
    </div>
    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground"><LoaderCircle :size="17" class="animate-spin" />{{ t('common.loading') }}</div>
    <template v-else-if="responseData !== null">
      <section class="rounded-xl border bg-card p-5 sm:p-6">
        <div class="flex items-center gap-3"><span class="rounded-lg bg-secondary p-2.5"><ShieldCheck :size="19" class="text-muted-foreground" /></span><div><h2 class="font-semibold tracking-tight">{{ t('subscription.data') }}</h2><p class="mt-1 text-xs text-muted-foreground">{{ t('subscription.dataHint') }}</p></div></div>
        <div v-if="linkEntries.length" class="mt-6 space-y-3">
          <h3 class="text-sm font-medium">{{ t('subscription.links') }}</h3>
          <div v-for="item in linkEntries" :key="item.key" class="rounded-lg border bg-secondary/20 p-3">
            <p class="mb-2 text-xs text-muted-foreground">{{ label(item.key) }}</p><p class="break-all font-mono text-xs">{{ item.value }}</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button class="inline-flex h-8 items-center gap-2 rounded-md border bg-background px-3 text-xs font-medium hover:bg-secondary" @click="copyValue(item.value, item.key)"><Check v-if="copied === item.key" :size="13" /><Copy v-else :size="13" />{{ copied === item.key ? t('subscription.copied') : t('subscription.copyLink') }}</button>
              <a :href="item.value" target="_blank" rel="noopener noreferrer" class="inline-flex h-8 items-center gap-2 rounded-md border bg-background px-3 text-xs font-medium hover:bg-secondary"><ExternalLink :size="13" />{{ t('subscription.openLink') }}</a>
            </div>
          </div>
        </div>
        <div class="mt-6">
          <h3 class="mb-3 text-sm font-medium">{{ t('subscription.details') }}</h3>
          <div v-if="displayEntries.length" class="divide-y rounded-lg border">
            <div v-for="item in displayEntries" :key="item.key" class="flex flex-col gap-1 px-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6"><span class="shrink-0 text-xs text-muted-foreground">{{ label(item.key) }}</span><span class="break-all text-sm font-medium sm:text-right">{{ item.value }}</span></div>
          </div>
          <p v-else class="rounded-lg border px-4 py-8 text-center text-sm text-muted-foreground">{{ t('subscription.noDetails') }}</p>
        </div>
      </section>
      <p class="text-xs text-muted-foreground">{{ t('subscription.apiNote') }}</p>
    </template>
    <div v-else class="rounded-xl border bg-card px-6 py-14 text-center"><p class="text-sm font-medium">{{ t('subscription.noData') }}</p><p class="mt-1 text-xs text-muted-foreground">{{ t('subscription.emptyHint') }}</p></div>
  </div>
</template>
