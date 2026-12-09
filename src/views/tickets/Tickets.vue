<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t, locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
import { AlertCircle, ArrowLeft, Check, ChevronRight, ImagePlus, LoaderCircle, MessageSquare, Plus, Send, X } from 'lucide-vue-next'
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
const imageInput = ref(null)
const replyImageInput = ref(null)
const imageFiles = ref([])
const imagePreviews = ref([])
const draggingImage = ref(false)
const uploadingImages = ref(false)
const imageHostingEnabled = import.meta.env.VITE_TICKET_IMAGE_HOSTING !== 'false'
const imgbbApiKey = import.meta.env.VITE_IMGBB_API_KEY || ''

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
  const value = pick(ticket, ['status', 'ticket_status'], t('tickets.unknown'))
  // XiaoV2Board 工单状态：0 = 处理中，1 = 已关闭
  if (String(value) === '0' || /^(处理中|待处理|进行中|open|pending|processing)$/i.test(String(value))) return tr('处理中', 'In progress')
  if (String(value) === '1' || /^(已关闭|关闭|closed|close|resolved)$/i.test(String(value))) return tr('已关闭', 'Closed')
  return String(value)
}
function priorityOf(ticket) {
  const value = pick(ticket, ['level', 'priority'], null)
  if (value === null) return '—'
  const normalized = String(value).toLowerCase()
  // 工单详情接口返回 0/1/2 时分别对应低/中/高；
  // 同时兼容创建工单时使用的 1/2/3 编码及文字值。
  if (['0', 'low', '低'].includes(normalized)) return t('tickets.low')
  if (['1', 'medium', '中'].includes(normalized)) return t('tickets.medium')
  if (['2', '3', 'high', '高'].includes(normalized)) return t('tickets.high')
  return String(value)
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
  // XiaoV2Board / EZ-Theme 返回的工单消息字段是 data.message
  for (const key of ['message', 'messages', 'replies', 'records', 'conversation']) {
    if (Array.isArray(data?.[key])) return data[key]
  }
  return []
}
const ticketData = computed(() => unwrap(detail.value) || {})
const messages = computed(() => normalizeMessages(detail.value))
const ticketId = computed(() => idOf(unwrap(selected.value) || {}))
const isClosed = computed(() => /closed|close|关闭|已关闭|resolved|完成/i.test(statusOf(unwrap(selected.value) || {})))
function isStaffMessage(item) {
  if (item?.is_me === true || item?.is_me === 1 || item?.is_me === '1') return false
  if (item?.is_me === false || item?.is_me === 0 || item?.is_me === '0') return true
  const role = String(pick(item, ['role', 'user_type', 'sender_type', 'author_type', 'type'], '')).toLowerCase()
  if (/admin|staff|客服|管理员|support/.test(role)) return true
  if (item?.is_admin === true || item?.is_staff === true || item?.admin_id) return true
  return false
}
function messageValueToText(value, depth = 0) {
  if (value === null || value === undefined || depth > 5) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map(item => messageValueToText(item, depth + 1)).filter(Boolean).join('\n')
  if (typeof value === 'object') {
    for (const key of ['message', 'content', 'text', 'body', 'description', 'url', 'link']) {
      if (value[key] !== undefined && value[key] !== null) {
        const result = messageValueToText(value[key], depth + 1)
        if (result) return result
      }
    }
  }
  return ''
}
function messageParts(value) {
  const raw = messageValueToText(value)
  const images = []
  let text = raw
  // 同时兼容 EZ-Theme 使用的 Markdown 图片语法和旧消息中的纯图片 URL
  text = text.replace(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g, (match, url) => {
    if (!images.includes(url)) images.push(url)
    return ''
  })
  const urls = text.match(/https?:\/\/[^\s]+/g) || []
  for (const rawUrl of urls) {
    const url = rawUrl.replace(/[),.;]+$/, '')
    if (/\.(png|jpe?g|gif|webp)(?:[?#].*)?$/i.test(url) || /(^|\.)i\.ibb\.co\//i.test(url)) {
      if (!images.includes(url)) images.push(url)
      text = text.replace(rawUrl, '')
    }
  }
  if (images.length) text = text.replace(/^\s*图片链接：?\s*$/gm, '')
  return { text: text.trim(), images }
}
function messageText(item) {
  // 消息内容尚未返回时保持空白，不要把工单主题误当成聊天消息
  const value = pick(item, ['message', 'content', 'reply', 'body'], '')
  return messageValueToText(value)
}
const initialMessageParts = computed(() => messageParts(
  pick(ticketData.value, ['message', 'content', 'description'], '')
))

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
function openImagePicker() {
  if (imageHostingEnabled) imageInput.value?.click()
}
function addImageFiles(fileList) {
  if (!imageHostingEnabled) return
  const allowed = ['image/jpeg', 'image/png', 'image/gif']
  for (const file of Array.from(fileList || [])) {
    if (!allowed.includes(file.type)) { error.value = t('tickets.imageFormatError'); continue }
    if (file.size > 5 * 1024 * 1024) { error.value = t('tickets.imageSizeError'); continue }
    if (imageFiles.value.length >= 5) { error.value = t('tickets.imageLimitError'); break }
    imageFiles.value.push(file)
    imagePreviews.value.push({ name: file.name, url: URL.createObjectURL(file) })
  }
  if (imageInput.value) imageInput.value.value = ''
}
function removeImage(index) {
  const preview = imagePreviews.value[index]
  if (preview?.url) URL.revokeObjectURL(preview.url)
  imageFiles.value.splice(index, 1)
  imagePreviews.value.splice(index, 1)
}
async function uploadTicketImages() {
  if (!imageFiles.value.length) return []
  if (!imgbbApiKey) throw new Error(t('tickets.imageApiKeyMissing'))
  const urls = []
  for (const file of imageFiles.value) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    const form = new FormData()
    form.append('image', base64)
    const response = await fetch('https://api.imgbb.com/1/upload?key=' + encodeURIComponent(imgbbApiKey), { method: 'POST', body: form })
    const result = await response.json()
    if (!response.ok || !result?.success || !result?.data?.url) throw new Error(result?.error?.message || t('tickets.imageUploadError'))
    urls.push(result.data.url)
  }
  return urls
}

function ticketErrorMessage(errorValue) {
  const response = errorValue?.response?.data || errorValue
  const validation = response?.errors
  if (validation && typeof validation === 'object') {
    const details = Object.values(validation).flat().filter(Boolean).join('；')
    if (details) return details
  }
  return response?.message || errorValue?.message || t('tickets.createError')
}

async function submitTicket() {
  if (!subject.value.trim() || !message.value.trim()) { error.value = t('tickets.required'); return }
  busy.value = true; error.value = ''; notice.value = ''
  try {
    uploadingImages.value = true
    const imageUrls = await uploadTicketImages()
    const messageContent = [
      message.value.trim(),
      ...(imageUrls.length ? ['图片链接：', ...imageUrls] : []),
    ].join('\n\n')
    await createTicket({ subject: subject.value.trim(), level: Number(level.value), message: messageContent })
    imagePreviews.value.forEach(item => URL.revokeObjectURL(item.url))
    imageFiles.value = []; imagePreviews.value = []
    subject.value = ''; message.value = ''; level.value = '1'; showCreate.value = false
    notice.value = t('tickets.created')
    await loadTickets()
  } catch (e) { error.value = ticketErrorMessage(e) }
  finally { busy.value = false; uploadingImages.value = false }
}
async function submitReply() {
  if (!ticketId.value || (!replyMessage.value.trim() && !imageFiles.value.length)) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    uploadingImages.value = true
    const imageUrls = await uploadTicketImages()
    const content = [replyMessage.value.trim(), ...(imageUrls.length ? ['图片链接：', ...imageUrls] : [])].filter(Boolean).join('\n\n')
    await replyTicket(ticketId.value, content)
    replyMessage.value = ''
    imagePreviews.value.forEach(item => URL.revokeObjectURL(item.url))
    imageFiles.value = []; imagePreviews.value = []
    detail.value = await getTicketDetail(ticketId.value)
    notice.value = t('tickets.replySent')
  } catch (e) { error.value = ticketErrorMessage(e) }
  finally { busy.value = false; uploadingImages.value = false }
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
    <div v-if="!selected" class="flex items-center justify-between gap-3">
      <h1 class="text-xl font-semibold tracking-tight">{{ t('tickets.history') }}</h1>
      <button class="inline-flex h-10 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90" @click="showCreate = true"><Plus :size="16" />{{ t('tickets.newTicket') }}</button>
    </div>

    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="rounded-lg border bg-secondary/50 px-4 py-3 text-sm">{{ notice }}</div>

    <Teleport to="body">
    <div v-if="showCreate && !selected" class="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" @click.self="showCreate = false">
      <section class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-5 shadow-xl sm:p-6">
        <div class="mb-5 flex items-center justify-between"><h2 class="text-lg font-semibold tracking-tight">{{ t('tickets.createTitle') }}</h2><button type="button" class="rounded-md p-1.5 text-muted-foreground hover:bg-secondary" @click="showCreate = false"><X :size="18" /></button></div>
        <form class="space-y-4" @submit.prevent="submitTicket">
          <div class="grid gap-4 sm:grid-cols-2">
            <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.subject') }}</label><input v-model="subject" required maxlength="160" :placeholder="t('tickets.subjectPlaceholder')" class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
            <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.priority') }}</label><div class="grid grid-cols-3 gap-2"><button v-for="option in [{ value: '1', label: t('tickets.low') }, { value: '2', label: t('tickets.medium') }, { value: '3', label: t('tickets.high') }]" :key="option.value" type="button" :aria-pressed="level === option.value" class="h-10 rounded-md border text-sm font-medium transition-colors" :class="level === option.value ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:bg-secondary'" @click="level = option.value">{{ option.label }}</button></div></div>
          </div>
          <div><label class="mb-2 block text-sm font-medium">{{ t('tickets.message') }}</label><textarea v-model="message" required rows="5" :placeholder="t('tickets.messagePlaceholder')" class="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <div v-if="imageHostingEnabled" class="space-y-3">
            <input ref="imageInput" type="file" accept="image/jpeg,image/png,image/gif" multiple class="hidden" @change="addImageFiles($event.target.files)" />
            <button type="button" class="flex min-h-24 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-500/70 bg-blue-500/[0.03] px-3 py-3 text-center transition-colors hover:bg-blue-500/[0.07]" :class="draggingImage ? 'border-blue-600 bg-blue-500/10' : ''" @click="openImagePicker" @dragover.prevent="draggingImage = true" @dragleave.prevent="draggingImage = false" @drop.prevent="draggingImage = false; addImageFiles($event.dataTransfer.files)">
              <ImagePlus :size="22" class="mb-1.5 text-blue-500" />
              <span class="text-sm font-medium">{{ t('tickets.imageDropHint') }}</span>
              <span class="mt-1 text-xs text-muted-foreground">{{ t('tickets.imageFormatHint') }}</span>
            </button>
            <div v-if="imagePreviews.length" class="flex flex-wrap gap-3">
              <div v-for="(item, index) in imagePreviews" :key="item.url" class="relative">
                <img :src="item.url" :alt="item.name" class="h-16 w-16 rounded-md border object-cover" />
                <button type="button" class="absolute -right-2 -top-2 rounded-full border bg-card p-1 shadow" :aria-label="t('common.close')" @click="removeImage(index)"><X :size="12" /></button>
              </div>
            </div>
            <p v-if="uploadingImages" class="text-xs text-blue-600">{{ t('tickets.imageUploading') }}</p>
          </div>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" class="inline-flex h-10 items-center rounded-md border px-4 text-sm hover:bg-secondary" @click="showCreate = false">{{ t('common.close') }}</button>
            <button class="inline-flex h-10 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy"><LoaderCircle v-if="busy" :size="15" class="animate-spin" /><Send v-else :size="15" />{{ t('tickets.submit') }}</button>
          </div>
        </form>
      </section>
    </div>
    </Teleport>

    <section v-if="selected" class="space-y-4">
      <div class="flex min-w-0 items-center gap-2">
        <button type="button" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" :aria-label="t('common.back')" @click="selected = null; detail = null; error = ''; notice = ''">
          <ArrowLeft :size="19" />
        </button>
        <h1 class="min-w-0 truncate text-xl font-semibold tracking-tight">{{ titleOf(ticketData.subject ? ticketData : selected) }}</h1>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="rounded-full border px-2.5 py-1" :class="statusClass(selected)">{{ statusOf(selected) }}</span>
        <span class="rounded-full border border-border px-2.5 py-1 text-muted-foreground">{{ priorityOf(ticketData.subject ? ticketData : selected) }}</span>
      </div>

      <div class="space-y-4">
        <template v-if="messages.length">
          <div v-for="(item, index) in messages" :key="item.id ?? index" class="flex" :class="isStaffMessage(item) ? 'justify-start' : 'justify-end'">
            <div class="max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%]" :class="isStaffMessage(item) ? 'rounded-tl-md border bg-card text-foreground' : 'rounded-tr-md bg-sky-100 text-slate-800 dark:bg-slate-700 dark:text-slate-100'">
              <p class="mb-1 text-[11px] opacity-60">{{ isStaffMessage(item) ? pick(item, ['username', 'user_name', 'author'], t('tickets.support')) : t('tickets.me') }} · {{ dateOf(pick(item, ['created_at', 'createdAt', 'time'], pick(ticketData, ['created_at', 'createdAt'], pick(selected, ['created_at', 'createdAt'])))) }}</p>
              <p v-if="messageParts(messageText(item)).text" class="whitespace-pre-wrap break-words text-sm leading-6">{{ messageParts(messageText(item)).text }}</p>
              <div v-if="messageParts(messageText(item)).images.length" class="mt-2 space-y-2">
                <a v-for="url in messageParts(messageText(item)).images" :key="url" :href="url" target="_blank" rel="noopener noreferrer" class="block">
                  <img :src="url" alt="Ticket attachment" loading="lazy" class="max-h-72 max-w-full rounded-lg object-contain" />
                </a>
              </div>
            </div>
          </div>
        </template>
        <div v-else-if="initialMessageParts.text || initialMessageParts.images.length" class="flex justify-end">
          <div class="max-w-[85%] rounded-2xl rounded-tr-md bg-sky-100 px-4 py-3 text-slate-800 dark:bg-slate-700 dark:text-slate-100 sm:max-w-[75%]">
            <p class="mb-1 text-[11px] opacity-60">{{ t('tickets.me') }} · {{ dateOf(pick(ticketData, ['created_at', 'createdAt'], pick(selected, ['created_at', 'createdAt']))) }}</p>
            <p v-if="initialMessageParts.text" class="whitespace-pre-wrap break-words text-sm leading-6">{{ initialMessageParts.text }}</p>
            <div v-if="initialMessageParts.images.length" class="mt-2 space-y-2">
              <a v-for="url in initialMessageParts.images" :key="url" :href="url" target="_blank" rel="noopener noreferrer" class="block">
                <img :src="url" alt="Ticket attachment" loading="lazy" class="max-h-72 max-w-full rounded-lg object-contain" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <section v-if="!isClosed" class="space-y-3 border-t pt-4">
        <form class="space-y-3" @submit.prevent="submitReply">
          <textarea v-model="replyMessage" rows="4" :placeholder="t('tickets.replyPlaceholder')" class="w-full resize-y rounded-lg border bg-background px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-ring" />
          <div v-if="imageHostingEnabled" class="space-y-2">
            <input ref="replyImageInput" type="file" accept="image/jpeg,image/png,image/gif" multiple class="hidden" @change="addImageFiles($event.target.files); $event.target.value = ''" />
            <button type="button" class="flex min-h-20 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-500/60 bg-blue-500/[0.03] px-3 py-2 text-center hover:bg-blue-500/[0.07]" @click="replyImageInput?.click()">
              <ImagePlus :size="20" class="mb-1 text-blue-500" />
              <span class="text-sm font-medium">{{ t('tickets.imageDropHint') }}</span>
              <span class="mt-1 text-xs text-muted-foreground">{{ t('tickets.imageFormatHint') }}</span>
            </button>
            <div v-if="imagePreviews.length" class="flex flex-wrap gap-3">
              <div v-for="(item, index) in imagePreviews" :key="item.url" class="relative">
                <img :src="item.url" :alt="item.name" class="h-16 w-16 rounded-md border object-cover" />
                <button type="button" class="absolute -right-2 -top-2 rounded-full border bg-card p-1 shadow" :aria-label="t('common.close')" @click="removeImage(index)"><X :size="12" /></button>
              </div>
            </div>
          </div>
          <p v-if="uploadingImages" class="text-xs text-blue-600">{{ t('tickets.imageUploading') }}</p>
          <div class="flex flex-wrap gap-2">
            <button class="inline-flex h-10 items-center gap-2 rounded-md bg-foreground px-5 text-sm font-medium text-background disabled:opacity-50" :disabled="busy || (!replyMessage.trim() && !imageFiles.length)"><LoaderCircle v-if="busy" :size="15" class="animate-spin" /><Send v-else :size="15" />{{ t('tickets.sendReply') }}</button>
            <button type="button" class="inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="resolveTicket"><Check :size="15" />{{ t('tickets.closeTicket') }}</button>
          </div>
        </form>
      </section>
      <div v-else class="rounded-lg border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground">{{ t('tickets.closedHint') }}</div>
    </section>

    <section v-else class="space-y-3">
      <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><LoaderCircle :size="16" class="animate-spin" />{{ t('common.loading') }}</div>
      <div v-else-if="!tickets.length" class="py-16 text-center"><MessageSquare :size="26" class="mx-auto text-muted-foreground" /><p class="mt-3 text-sm font-medium">{{ t('tickets.emptyTitle') }}</p><p class="mt-1 text-xs text-muted-foreground">{{ t('tickets.emptyHint') }}</p></div>
      <button v-else v-for="(ticket, index) in tickets" :key="idOf(ticket) ?? index" class="flex w-full items-center justify-between gap-4 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-secondary/40" @click="openTicket(ticket)">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{{ dateOf(pick(ticket, ['created_at', 'createdAt', 'created_time'])) }}</span>
            <span>{{ t('tickets.priority') }}：{{ priorityOf(ticket) }}</span>
          </div>
          <p class="mt-2 truncate text-sm font-semibold text-foreground">{{ titleOf(ticket) }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <span class="rounded-full border px-2.5 py-1 text-xs" :class="statusClass(ticket)">{{ statusOf(ticket) }}</span>
          <ChevronRight :size="16" class="text-muted-foreground" />
        </div>
      </button>
    </section>
  </div>
</template>
