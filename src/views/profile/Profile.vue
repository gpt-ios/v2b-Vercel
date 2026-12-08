<script setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { AlertCircle, Check, KeyRound, LoaderCircle, Monitor, RefreshCw, Shield, UserRound } from 'lucide-vue-next'
import { getUserInfo, changePassword, resetSecurity, updateRemindSettings, getActiveSession } from '@/api/user'

const loading = ref(true)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const user = ref({})
const sessions = ref([])
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const remindExpire = ref(false)
const remindTraffic = ref(false)
const hasRemindExpire = ref(false)
const hasRemindTraffic = ref(false)

function unwrap(value) {
  let data = value
  for (let i = 0; i < 5; i += 1) {
    if (data && typeof data === 'object' && !Array.isArray(data) && data.data !== undefined) data = data.data
    else break
  }
  return data
}
function findValue(obj, keys) {
  for (const key of keys) if (obj?.[key] !== undefined && obj?.[key] !== null) return obj[key]
  return undefined
}
function display(value) {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled'
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}
function enabled(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}
function extractSessions(value) {
  const data = unwrap(value)
  if (Array.isArray(data)) return data
  for (const key of ['list', 'sessions', 'items', 'records']) if (Array.isArray(data?.[key])) return data[key]
  return []
}
const accountFields = computed(() => {
  const hidden = new Set(['password', 'password_hash', 'token', 'auth_data', 'subscribe', 'subscription'])
  return Object.entries(user.value || {}).filter(([key, value]) => !hidden.has(key.toLowerCase()) && (typeof value !== 'object' || value === null))
})
async function loadProfile() {
  loading.value = true
  error.value = ''
  try {
    const [userResult, sessionResult] = await Promise.allSettled([getUserInfo(), getActiveSession()])
    if (userResult.status === 'fulfilled') {
      const data = unwrap(userResult.value)
      user.value = data && typeof data === 'object' ? data : {}
      const expire = findValue(user.value, ['remind_expire', 'remindExpire'])
      const traffic = findValue(user.value, ['remind_traffic', 'remindTraffic'])
      hasRemindExpire.value = expire !== undefined
      hasRemindTraffic.value = traffic !== undefined
      remindExpire.value = enabled(expire)
      remindTraffic.value = enabled(traffic)
    } else throw userResult.reason
    if (sessionResult.status === 'fulfilled') sessions.value = extractSessions(sessionResult.value)
  } catch (e) { error.value = e?.message || t('profile.loadError') }
  finally { loading.value = false }
}
async function submitPassword() {
  error.value = ''; notice.value = ''
  if (!oldPassword.value || !newPassword.value) { error.value = t('profile.passwordRequired'); return }
  if (newPassword.value !== confirmPassword.value) { error.value = t('profile.passwordMismatch'); return }
  if (newPassword.value.length < 8) { error.value = t('profile.passwordLength'); return }
  busy.value = true
  try {
    await changePassword({ old_password: oldPassword.value, new_password: newPassword.value })
    oldPassword.value = ''; newPassword.value = ''; confirmPassword.value = ''
    notice.value = t('profile.passwordSaved')
  } catch (e) { error.value = e?.message || t('profile.passwordError') }
  finally { busy.value = false }
}
async function saveReminders() {
  if (!hasRemindExpire.value && !hasRemindTraffic.value) return
  busy.value = true; error.value = ''; notice.value = ''
  const payload = {}
  if (hasRemindExpire.value) payload.remind_expire = Number(remindExpire.value)
  if (hasRemindTraffic.value) payload.remind_traffic = Number(remindTraffic.value)
  try {
    await updateRemindSettings(payload)
    notice.value = t('profile.remindersSaved')
    await loadProfile()
  } catch (e) { error.value = e?.message || t('profile.remindersError') }
  finally { busy.value = false }
}
async function doResetSecurity() {
  if (!window.confirm(t('profile.resetConfirm'))) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    await resetSecurity()
    notice.value = t('profile.resetDone')
    await loadProfile()
  } catch (e) { error.value = e?.message || t('profile.resetError') }
  finally { busy.value = false }
}
onMounted(loadProfile)
</script>

<template>
  <div class="space-y-7">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div><p class="text-sm text-muted-foreground">Account</p><h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ t('profile.title') }}</h1><p class="mt-1 text-sm text-muted-foreground">{{ t('profile.subtitle') }}</p></div>
      <button class="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-secondary disabled:opacity-50" :disabled="loading || busy" @click="loadProfile"><RefreshCw :size="14" :class="loading ? 'animate-spin' : ''" />{{ t('common.refresh') }}</button>
    </div>
    <div v-if="error" class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><AlertCircle :size="16" class="mt-0.5 shrink-0" />{{ error }}</div>
    <div v-if="notice" class="flex items-center gap-2 rounded-lg border bg-secondary/50 px-4 py-3 text-sm"><Check :size="15" />{{ notice }}</div>
    <div v-if="loading" class="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground"><LoaderCircle :size="16" class="animate-spin" />{{ t('common.loading') }}</div>
    <template v-else>
      <section class="rounded-xl border bg-card">
        <div class="flex items-center gap-3 border-b p-5"><div class="grid size-9 place-items-center rounded-lg bg-secondary"><UserRound :size="18" /></div><div><h2 class="font-semibold">{{ t('profile.accountInfo') }}</h2><p class="text-xs text-muted-foreground">{{ t('profile.accountInfoHint') }}</p></div></div>
        <div v-if="accountFields.length" class="grid gap-x-8 sm:grid-cols-2">
          <div v-for="[key, value] in accountFields" :key="key" class="flex items-start justify-between gap-4 border-b px-5 py-3 text-sm last:border-0 sm:even:border-l"><span class="break-all text-muted-foreground">{{ key.replaceAll('_', ' ') }}</span><span class="max-w-[60%] break-all text-right font-medium">{{ display(value) }}</span></div>
        </div>
        <p v-else class="p-5 text-sm text-muted-foreground">{{ t('profile.noAccountInfo') }}</p>
      </section>

      <section class="rounded-xl border bg-card">
        <div class="flex items-center gap-3 border-b p-5"><div class="grid size-9 place-items-center rounded-lg bg-secondary"><KeyRound :size="18" /></div><div><h2 class="font-semibold">{{ t('profile.changePassword') }}</h2><p class="text-xs text-muted-foreground">{{ t('profile.passwordHint') }}</p></div></div>
        <form class="grid gap-4 p-5 sm:max-w-xl" @submit.prevent="submitPassword">
          <div><label class="mb-2 block text-sm font-medium">{{ t('profile.currentPassword') }}</label><input v-model="oldPassword" type="password" autocomplete="current-password" required class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label class="mb-2 block text-sm font-medium">{{ t('profile.newPassword') }}</label><input v-model="newPassword" type="password" autocomplete="new-password" minlength="8" required class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <div><label class="mb-2 block text-sm font-medium">{{ t('profile.confirmPassword') }}</label><input v-model="confirmPassword" type="password" autocomplete="new-password" minlength="8" required class="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <button class="inline-flex h-10 w-fit items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50" :disabled="busy"><LoaderCircle v-if="busy" :size="15" class="animate-spin" /><Check v-else :size="15" />{{ t('profile.updatePassword') }}</button>
        </form>
      </section>

      <section v-if="hasRemindExpire || hasRemindTraffic" class="rounded-xl border bg-card">
        <div class="flex items-center gap-3 border-b p-5"><div class="grid size-9 place-items-center rounded-lg bg-secondary"><Shield :size="18" /></div><div><h2 class="font-semibold">{{ t('profile.reminderPreferences') }}</h2><p class="text-xs text-muted-foreground">{{ t('profile.reminderHint') }}</p></div></div>
        <div class="space-y-4 p-5">
          <label v-if="hasRemindExpire" class="flex items-center justify-between gap-4 text-sm"><span>{{ t('profile.expiryReminder') }}</span><input v-model="remindExpire" type="checkbox" class="size-4 accent-foreground" /></label>
          <label v-if="hasRemindTraffic" class="flex items-center justify-between gap-4 text-sm"><span>{{ t('profile.trafficReminder') }}</span><input v-model="remindTraffic" type="checkbox" class="size-4 accent-foreground" /></label>
          <button class="h-9 rounded-md border px-3 text-sm hover:bg-secondary disabled:opacity-50" :disabled="busy" @click="saveReminders">{{ t('common.save') }}</button>
        </div>
      </section>

      <section class="rounded-xl border bg-card">
        <div class="flex items-center gap-3 border-b p-5"><div class="grid size-9 place-items-center rounded-lg bg-secondary"><Monitor :size="18" /></div><div><h2 class="font-semibold">{{ t('profile.activeSessions') }}</h2><p class="text-xs text-muted-foreground">{{ t('profile.sessionsHint') }}</p></div></div>
        <div v-if="sessions.length" class="divide-y">
          <div v-for="(session, index) in sessions" :key="session.id ?? index" class="flex items-start justify-between gap-4 p-4"><div class="min-w-0"><p class="break-all text-sm font-medium">{{ session.device || session.user_agent || session.name || 'Session' }}</p><p class="mt-1 break-all text-xs text-muted-foreground">{{ session.ip || session.ip_address || session.address || '' }}</p></div><p class="shrink-0 text-xs text-muted-foreground">{{ session.last_active || session.created_at || session.updated_at || '' }}</p></div>
        </div>
        <p v-else class="p-5 text-sm text-muted-foreground">{{ t('profile.noSessions') }}</p>
      </section>

      <section class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/20 bg-card p-5">
        <div><h2 class="font-semibold">{{ t('profile.resetSecurity') }}</h2><p class="mt-1 text-sm text-muted-foreground">{{ t('profile.resetHint') }}</p></div>
        <button class="h-9 rounded-md border border-destructive/40 px-3 text-sm text-destructive hover:bg-destructive/5 disabled:opacity-50" :disabled="busy" @click="doResetSecurity">{{ t('profile.resetSecurity') }}</button>
      </section>
    </template>
  </div>
</template>
