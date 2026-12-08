<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, ArrowLeft, Check, ChevronRight, LoaderCircle, MessageSquare, Plus, RefreshCw, Send, X } from 'lucide-vue-next'
import { fetchTicketList, createTicket, getTicketDetail, replyTicket, closeTicket } from '@/api/ticket'

const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const tickets = ref([])
const selected = ref(null)
const detail = ref(null)
const showCreate = ref(false)
const subject = ref('')
const level = ref('1')
const message = ref('')
const replyMessage = ref('')

function unwrap(value) {
  let current = value
  for (let i = 0; i < 5; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function pick(object, keys, fallback = undefined) {
  for (const key of keys) if (object?.[key] !== undefined && object?.[key] !== null && object[key] !== '') return object[key]
  return fallback
}
function extractList(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['list', 'tickets', 'items', 'records']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
function idOf(ticket) {
  return pick(ticket, ['id', 'ticket_id'])
}
function titleOf(ticket) {
  return pick(ticket, ['subject', 'title', 'name'], t('tickets.defaultSubject'))
}
function statusOf(ticket) {
  return String(pick(ticket, ['status', 'ticket_status'], t('tickets.unknown')))
}
function statusClass(ticket) {
  const status = statusOf(ticket).toLowerCase()
  if (/closed|close|关闭|已关闭|resolved|完成/.test(status)) return 'border-muted text-muted-foreground'
  if (/open|pending|处理中|待处理|进行中/.test(status)) return 'border-primary/30 bg-primary/5 text-foreground'
  return 'border-border text-muted-foreground'
}
function dateOf(value) {
  if (!value) return '—'
  const date = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : value)
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
function normalizeMessages(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['messages', 'replies', 'records', 'conversation']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
const ticketData = computed(() => unwrap(detail.value) || {})
const messages = computed(() => normalizeMessages(detail.value))
const ticketId = computed(() => idOf(unwrap(selected.value) || {}))
const isClosed = computed(() => /closed|close|关闭|已关闭|resolved|完成/i.test(statusOf(unwrap(selected.value) || {})))

async function loadTickets() {
  loading.value = true
  error.value = ''
  try {
    tickets.value = extractList(await fetchTicketList())
  } catch (e) { error.value = e?.message || t('tickets.loadError') }
  finally { loading.value = false }
}
async function openTicket(ticket) {
  selected.value = ticket
  detail.value = null
  error.value = ''
  try {
    detail.value = await getTicketDetail(idOf(ticket))
    const fresh = unwrap(detail.value)
    if (fresh && typeof fresh === 'object') selected.value = { ...ticket, ...fresh }
  } catch (e) { error.value = e?.message || t('tickets.detailError') }
}
function backToList() {
  selected.value = null
  detail.value = null
  replyMessage.value = ''
  error.value = ''
}
async function submitTicket() {
  if (!subject.value.trim() || !message.value.trim()) { error.value = t('tickets.required'); return }
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await createTicket({ subject: subject.value.trim(), level: Number(level.value), message: message.value.trim() })
    subject.value = ''; message.value = ''; level.value = '1'; showCreate.value = false
    notice.value = t('tickets.created')
    await loadTickets()
  } catch (e) { error.value = e?.message || t('tickets.createError') }
  finally { busy.value = false }
}
async function submitReply() {
  if (!ticketId.value || !replyMessage.value.trim()) return
  busy.value = true; error.value = ''
  try {
    await replyTicket(ticketId.value, replyMessage.value.trim())
    replyMessage.value = ''
    detail.value = await getTicketDetail(ticketId.value)
    notice.value = t('tickets.replySent')
  } catch (e) { error.value = e?.message || t('tickets.replyError') }
  finally { busy.value = false }
}
async function resolveTicket() {
  if (!ticketId.value) return
  busy.value = true; error.value = ''
  try {
    await closeTicket(ticketId.value)
    notice.value = t('tickets.closed')
    await Promise.all([openTicket(selected.value), loadTickets()])
  } catch (e) { error.value = e?.message || t('tickets.closeError') }
  finally { busy.value = false }
}
onMounted(loadTickets)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="text-sm text-muted-foreground">{{ t('tickets.helpCenter') }}</p>
        <h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('tickets.title') }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('tickets.subtitle') }}</p>
      </div>
      <div class="flex gap-2">
        <button class="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary disabled:opacity-50" :disabled="loading || busy" @click="loadTickets"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}</button>
        <button v-if="!selected" class="inline-flex h-9 items-center gap-2 rounded-md bg-foreground px-3 text-sm font-medium text-background hover:opacity-90" @click="showCreate = !showCreate"><Plus :size="15" />{{ t('tickets.newTicket') }}</button>
      </div>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <section v-if="showCreate && !selected" class="rounded-xl border bg-card p-5 sm:p-6">
      <div class="mb-4 flex items-center justify-between"><h2 class="font-semibold tracking-tight">{{ t('tickets.createTitle') }}</h2><button class="rounded-md p-1 text-muted-foreground hover:bg-secondary" @click="showCreate = false"><X :size="17" /></button></div>
      <form class="space-y-4" @submit.prevent="submitTicket">
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.subject') }}</label><input v-model="subject" required maxlength="160" placeholder="{{ t('tickets.subjectPlaceholder') }}" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.priority') }}</label><select v-model="level" class="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="1">{{ t('tickets.low') }}</option><option value="2">{{ t('tickets.medium') }}</option><option value="3">{{ t('tickets.high') }}</option></select></div>
        </div>
        <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.message') }}</label><textarea v-model="message" required rows="5" placeholder="{{ t('tickets.messagePlaceholder') }}" class="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
        <button class="inline-flex h-10 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy"><LoaderCircle v-if="busy" :size="15" class="animate-spin" /><Send v-else :size="15" />{{ t('tickets.submit') }}</button>
      </form>
    </section>

    <section v-if="selected" class="space-y-4">
      <button class="inline-flex h-8 items-center gap-1 text-sm text-muted-foreground hover:text-foreground" @click="backToList"><ArrowLeft :size="15" />{{ t('tickets.back') }}</button>
      <div class="rounded-xl border bg-card p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div><p class="text-xs text-muted-foreground">Ticket #{{ ticketId ?? '—' }}</p><h2 class="mt-1 text-lg font-semibold">{{ titleOf(ticketData.subject ? ticketData : selected) }}</h2></div>
          <span class="rounded-full border px-2.5 py-1 text-xs" :class="statusClass(selected)">{{ statusOf(selected) }}</span>
        </div>
        <dl class="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
          <div><dt class="text-xs text-muted-foreground">{{ t('tickets.createdAt') }}</dt><dd class="mt-1">{{ dateOf(pick(ticketData, ['created_at', 'createdAt'], pick(selected, ['created_at', 'createdAt']))) }}</dd></div>
          <div><dt class="text-xs text-muted-foreground">{{ t('tickets.priority') }}</dt><dd class="mt-1">{{ pick(ticketData, ['level', 'priority'], pick(selected, ['level', 'priority'], '—')) }}</dd></div>
          <div><dt class="text-xs text-muted-foreground">{{ t('tickets.updatedAt') }}</dt><dd class="mt-1">{{ dateOf(pick(ticketData, ['updated_at', 'updatedAt'], pick(selected, ['updated_at', 'updatedAt']))) }}</dd></div>
        </dl>
      </div>

      <div v-if="messages.length" class="space-y-3">
        <div v-for="(item, index) in messages" :key="item.id ?? index" class="rounded-xl border bg-card p-4">
          <div class="flex flex-wrap items-center justify-between gap-2"><p class="text-sm font-medium">{{ pick(item, ['username', 'user_name', 'author', 'role'], t('tickets.message') ) }}</p><p class="text-xs text-muted-foreground">{{ dateOf(pick(item, ['created_at', 'createdAt', 'time'])) }}</p></div>
          <p class="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{{ pick(item, ['message', 'content', 'reply', 'body'], JSON.stringify(item)) }}</p>
        </div>
      </div>
      <div v-else-if="pick(ticketData, ['message', 'content', 'description'])" class="rounded-xl border bg-card p-4"><p class="whitespace-pre-wrap text-sm leading-6">{{ pick(ticketData, ['message', 'content', 'description']) }}</p></div>
      <div v-else class="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{{ t('tickets.noMessages') }}</div>

      <section v-if="!isClosed" class="rounded-xl border bg-card p-5">
        <h3 class="font-semibold">{{ t('tickets.replyTitle') }}</h3>
        <form class="mt-3 space-y-3" @submit.prevent="submitReply">
          <textarea v-model="replyMessage" rows="4" required placeholder="{{ t('tickets.replyPlaceholder') }}" class="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <div class="flex flex-wrap gap-2"><button class="inline-flex h-9 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy || !replyMessage.trim()"><Send :size="14" />{{ t('tickets.sendReply') }}</button><button type="button" class="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="resolveTicket"><Check :size="14" />{{ t('tickets.closeTicket') }}</button></div>
        </form>
      </section>
      <div v-else class="rounded-lg border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground">{{ t('tickets.closedHint') }}</div>
    </section>

    <section v-else class="overflow-hidden rounded-xl border bg-card">
      <div class="border-b p-4"><div class="flex items-center gap-2"><MessageSquare :size="17" /><h2 class="font-semibold tracking-tight">>{{ t('tickets.yourTickets') }}</h2></div><p class="mt-1 text-xs text-muted-foreground">{{ tickets.length }} {{ t('tickets.requests') }}</p></div>
      <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="16" class="animate-spin" />{{ t('common.loading') }}</div>
      <div v-else-if="!tickets.length" class="py-16 text-center"><MessageSquare :size="26" class="mx-auto text-muted-foreground" /><p class="mt-3 text-sm font-medium">{{ t('tickets.emptyTitle') }}</p><p class="mt-1 text-xs text-muted-foreground">{{ t('tickets.emptyHint') }}</p></div>
      <div v-else class="divide-y">
        <button v-for="(ticket, index) in tickets" :key="idOf(ticket) ?? index" class="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-secondary/40" @click="openTicket(ticket)">
          <div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2"><p class="truncate text-sm font-medium">{{ titleOf(ticket) }}</p><span class="rounded-full border px-2 py-0.5 text-[11px]" :class="statusClass(ticket)">{{ statusOf(ticket) }}</span></div><p class="mt-1 text-xs text-muted-foreground">#{{ idOf(ticket) ?? '—' }} · {{ dateOf(pick(ticket, ['updated_at', 'created_at', 'createdAt'])) }}</p></div>
          <ChevronRight :size="17" class="shrink-0 text-muted-foreground" />
        </button>
      </div>
    </section>
  </div>
</template>
