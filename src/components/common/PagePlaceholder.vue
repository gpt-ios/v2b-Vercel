<script setup>
defineProps({ title: { type: String, required: true }, description: { type: String, default: 'This section is being connected to the XiaoV2Board API.' } })
</script>
<template>
  <div class="space-y-6">
    <div><p class="text-sm text-muted-foreground">Workspace</p><h1 class="mt-1 text-2xl font-semibold tracking-tight">{{ title }}</h1><p class="mt-1 text-sm text-muted-foreground">{{ description }}</p></div>
    <div class="rounded-xl border bg-card px-6 py-16 text-center"><div class="mx-auto grid size-11 place-items-center rounded-full bg-secondary text-muted-foreground"><span class="text-lg">✦</span></div><h2 class="mt-4 text-sm font-medium">Coming soon</h2><p class="mt-1 text-sm text-muted-foreground">The page layout and live data integration will be added in the next development step.</p></div>
  </div>
</template>
