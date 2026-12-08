<script setup>
import { computed } from 'vue'
import QrcodeVue from 'qrcode.vue'

const props = defineProps({
  result: { type: [Object, String, Number], default: null },
  qrLabel: { type: String, default: 'Scan to pay' },
  openLabel: { type: String, default: 'Open payment page' },
  responseLabel: { type: String, default: 'Payment response' },
})
const payment = computed(() => {
  let value = props.result
  for (let i = 0; i < 4; i += 1) {
    if (value && typeof value === 'object' && !Array.isArray(value) && value.type !== undefined) return value
    if (value && typeof value === 'object' && !Array.isArray(value) && value.data && typeof value.data === 'object') {
      value = value.data
      continue
    }
    break
  }
  return value
})
const paymentType = computed(() => Number(payment.value?.type))
const paymentData = computed(() => payment.value?.data)
const isQr = computed(() => paymentType.value === 0 && typeof paymentData.value === 'string' && paymentData.value.length > 0)
const isLink = computed(() => paymentType.value === 1 && typeof paymentData.value === 'string' && paymentData.value.length > 0)
</script>

<template>
  <section class="rounded-lg border p-4">
    <div v-if="isQr" class="flex flex-col items-center gap-3 text-center">
      <p class="text-sm font-medium">{{ qrLabel }}</p>
      <div class="rounded-lg border bg-white p-3">
        <QrcodeVue :value="paymentData" :size="220" level="M" render-as="svg" />
      </div>
      <p class="max-w-full break-all text-xs text-muted-foreground">{{ paymentData }}</p>
    </div>
    <div v-else-if="isLink" class="space-y-3">
      <p class="text-sm font-medium">{{ responseLabel }}</p>
      <a :href="paymentData" target="_blank" rel="noopener noreferrer" class="inline-flex min-h-10 items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90">
        {{ openLabel }}
      </a>
      <p class="break-all text-xs text-muted-foreground">{{ paymentData }}</p>
    </div>
    <div v-else>
      <p class="mb-2 text-sm font-medium">{{ responseLabel }}</p>
      <pre class="max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs text-muted-foreground">{{ JSON.stringify(result, null, 2) }}</pre>
    </div>
  </section>
</template>
