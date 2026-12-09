<script setup>
import { computed, ref } from 'vue'
import { BookOpen, CalendarDays, ChevronRight, Search, X } from 'lucide-vue-next'

const search = ref('')
const selectedDoc = ref(null)
const documents = [
  {
    id: 'software-selection',
    category: '新手必看教程',
    title: '软件选择',
    updatedAt: '2026-10-28',
    detailTitle: '软件选择教程',
    summary: '了解不同设备可使用的客户端，选择适合自己的软件。',
  },
]
const filteredDocuments = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword) return documents
  return documents.filter((item) =>
    [item.category, item.title, item.summary].some((value) => value.toLowerCase().includes(keyword)),
  )
})
function closeDrawer() {
  selectedDoc.value = null
}
</script>

<template>
  <div class="space-y-7">
    <div class="relative">
      <Search :size="18" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        v-model="search"
        type="search"
        placeholder="搜索文档..."
        class="h-11 w-full rounded-xl border bg-card pl-10 pr-4 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
      />
    </div>

    <section>
      <div class="mb-4 flex items-center gap-2">
        <BookOpen :size="18" class="text-muted-foreground" />
        <h2 class="text-base font-semibold">新手必看教程</h2>
      </div>

      <div v-if="filteredDocuments.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <button
          v-for="item in filteredDocuments"
          :key="item.id"
          type="button"
          class="group flex min-h-32 w-full flex-col rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-accent/40"
          @click="selectedDoc = item"
        >
          <div class="flex items-start justify-between gap-3">
            <span class="text-sm font-semibold">{{ item.title }}</span>
            <ChevronRight :size="17" class="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <p class="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{{ item.summary }}</p>
          <div class="mt-auto flex items-center gap-1.5 pt-4 text-xs text-muted-foreground">
            <CalendarDays :size="13" />
            <span>最后更新：{{ item.updatedAt }}</span>
          </div>
        </button>
      </div>
      <div v-else class="rounded-xl border border-dashed bg-card px-4 py-10 text-center text-sm text-muted-foreground">
        没有找到相关文档
      </div>
    </section>

    <Transition name="doc-fade">
      <div v-if="selectedDoc" class="fixed inset-0 z-[130] bg-black/45" @click.self="closeDrawer">
        <Transition name="doc-drawer" appear>
          <aside
            v-if="selectedDoc"
            role="dialog"
            aria-modal="true"
            :aria-label="selectedDoc.detailTitle"
            class="absolute inset-y-0 right-0 flex w-[80vw] flex-col border-l bg-card text-card-foreground shadow-2xl"
          >
            <header class="flex h-16 shrink-0 items-center justify-between border-b px-5 sm:px-7">
              <h2 class="text-base font-semibold">{{ selectedDoc.detailTitle }}</h2>
              <button
                type="button"
                aria-label="关闭"
                class="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                @click="closeDrawer"
              >
                <X :size="19" />
              </button>
            </header>
            <div class="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
              <p class="text-sm leading-7 text-muted-foreground">
                {{ selectedDoc.summary }}本教程将帮助你了解客户端软件的选择方向，并根据自己的设备和使用习惯选择合适的软件。
              </p>
            </div>
          </aside>
        </Transition>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.doc-fade-enter-active,
.doc-fade-leave-active {
  transition: opacity 220ms ease;
}
.doc-fade-enter-from,
.doc-fade-leave-to {
  opacity: 0;
}
.doc-drawer-enter-active,
.doc-drawer-leave-active {
  transition: transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.doc-drawer-enter-from,
.doc-drawer-leave-to {
  transform: translateX(100%);
}
</style>
