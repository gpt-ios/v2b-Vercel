<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { BookOpen, CalendarDays, ChevronRight, LoaderCircle, Search, X } from 'lucide-vue-next'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import { fetchKnowledge, fetchKnowledgeDetail } from '@/api/knowledge'

const { locale } = useI18n()
const tr = (zh, en) => locale.value === 'zh-CN' ? zh : en
const search = ref('')
const categories = ref([])
const selectedDoc = ref(null)
const articleBody = ref('')
const loading = ref(true)
const detailLoading = ref(false)
const error = ref('')
let searchTimer

const markdown = new MarkdownIt({ html: true, linkify: true, breaks: true })
function unwrap(value) {
  let current = value
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && !Array.isArray(current) && current.data !== undefined) current = current.data
    else break
  }
  return current
}
function valueOf(item, keys, fallback = '') {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null && item[key] !== '') return item[key]
  }
  return fallback
}
function normalizeCategories(payload) {
  const data = unwrap(payload)
  if (Array.isArray(data)) {
    const grouped = new Map()
    data.forEach((article) => {
      const category = String(valueOf(article, ['category'], tr('未分类', 'Uncategorized')))
      if (!grouped.has(category)) grouped.set(category, [])
      grouped.get(category).push(article)
    })
    return [...grouped.entries()].map(([name, articles]) => ({ name, articles }))
  }
  if (data && typeof data === 'object') {
    return Object.entries(data).map(([name, articles]) => ({
      name,
      articles: Array.isArray(articles) ? articles : [],
    })).filter((group) => group.articles.length)
  }
  return []
}
function formatDate(value) {
  if (!value) return ''
  if (typeof value === 'number' || /^\d+$/.test(String(value))) {
    const numeric = Number(value)
    const date = new Date(numeric < 100000000000 ? numeric * 1000 : numeric)
    return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toISOString().slice(0, 10)
}
function articleTitle(article) {
  return valueOf(article, ['title', 'name'], tr('未命名文档', 'Untitled document'))
}
function articleDate(article) {
  return formatDate(valueOf(article, ['updated_at', 'updatedAt', 'created_at', 'createdAt']))
}
function renderBody(value) {
  if (!value) return ''
  return DOMPurify.sanitize(markdown.render(String(value)), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  })
}
const filteredCategories = computed(() => {
  const keyword = search.value.trim().toLocaleLowerCase()
  if (!keyword) return categories.value
  return categories.value.map((group) => ({
    ...group,
    articles: group.articles.filter((article) =>
      [articleTitle(article), String(valueOf(article, ['body', 'content'], ''))]
        .some((value) => value.toLocaleLowerCase().includes(keyword)),
    ),
  })).filter((group) => group.articles.length)
})
async function loadKnowledge(keyword = '') {
  loading.value = true
  error.value = ''
  try {
    const response = await fetchKnowledge({ language: locale.value, ...(keyword ? { keyword } : {}) })
    categories.value = normalizeCategories(response)
  } catch (err) {
    error.value = err?.message || tr('文档加载失败，请稍后重试。', 'Failed to load documentation. Please try again.')
    categories.value = []
  } finally {
    loading.value = false
  }
}
async function openArticle(article) {
  selectedDoc.value = article
  articleBody.value = ''
  detailLoading.value = true
  try {
    const response = await fetchKnowledgeDetail(article.id)
    const detail = unwrap(response)
    const record = Array.isArray(detail) ? detail[0] : detail
    articleBody.value = valueOf(record, ['body', 'content', 'html'], '')
    selectedDoc.value = { ...article, ...record }
  } catch (err) {
    articleBody.value = ''
    error.value = err?.message || tr('文章内容加载失败，请稍后重试。', 'Failed to load article. Please try again.')
  } finally {
    detailLoading.value = false
  }
}
function closeDrawer() {
  selectedDoc.value = null
  articleBody.value = ''
}
watch([search, locale], ([keyword]) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadKnowledge(keyword.trim()), 300)
})
onMounted(() => loadKnowledge())
onBeforeUnmount(() => clearTimeout(searchTimer))
</script>

<template>
  <div class="space-y-7">
    <div class="relative">
      <Search :size="18" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        v-model="search"
        type="search"
         :placeholder="tr('搜索文档...', 'Search documentation...')"
        class="h-11 w-full rounded-xl border bg-card pl-10 pr-4 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
      />
    </div>

    <div v-if="loading" class="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
      <LoaderCircle :size="17" class="animate-spin" />
      {{ tr('正在加载文档...', 'Loading documentation...') }}
    </div>
    <div v-else-if="error && !categories.length" class="rounded-xl border border-dashed bg-card px-4 py-10 text-center text-sm text-muted-foreground">
      {{ error }}
    </div>
    <div v-else-if="!filteredCategories.length" class="rounded-xl border border-dashed bg-card px-4 py-10 text-center text-sm text-muted-foreground">
      {{ tr('没有找到相关文档', 'No matching documents found') }}
    </div>
    <section v-for="group in filteredCategories" :key="group.name" class="space-y-4">
      <div class="flex items-center gap-2">
        <BookOpen :size="18" class="text-muted-foreground" />
        <h2 class="text-base font-semibold">{{ group.name }}</h2>
      </div>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <button
          v-for="item in group.articles"
          :key="item.id"
          type="button"
          class="group flex min-h-28 w-full flex-col rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-accent/40"
          @click="openArticle(item)"
        >
          <div class="flex items-start justify-between gap-3">
            <span class="text-sm font-semibold">{{ articleTitle(item) }}</span>
            <ChevronRight :size="17" class="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </div>
          <div class="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays :size="13" />
            <span>{{ tr('最后更新：', 'Last updated: ') }}{{ articleDate(item) || '—' }}</span>
          </div>
        </button>
      </div>
    </section>

    <Teleport to="body">
      <Transition name="doc-fade">
        <div v-if="selectedDoc" class="fixed inset-0 z-[130] m-0 h-[100dvh] w-screen" style="top: 0; left: 0; right: 0; bottom: 0; position: fixed; background-color: rgba(0, 0, 0, 0.48);" @click.self="closeDrawer">
        <Transition name="doc-drawer" appear>
          <aside
            v-if="selectedDoc"
            role="dialog"
            aria-modal="true"
            :aria-label="articleTitle(selectedDoc)"
            class="fixed right-0 top-0 bottom-0 flex h-[100dvh] w-[80vw] flex-col border-l bg-card text-card-foreground shadow-2xl"
          >
            <header class="flex h-16 shrink-0 items-center justify-between border-b px-5 sm:px-7">
              <h2 class="text-base font-semibold">{{ articleTitle(selectedDoc) }}</h2>
              <button
                type="button"
                 :aria-label="tr('关闭', 'Close')"
                class="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                @click="closeDrawer"
              >
                <X :size="19" />
              </button>
            </header>
            <div class="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
              <div v-if="detailLoading" class="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <LoaderCircle :size="17" class="animate-spin" />
                {{ tr('正在加载文章...', 'Loading article...') }}
              </div>
              <article v-else class="doc-content text-sm leading-7" v-html="renderBody(articleBody)" />
            </div>
          </aside>
        </Transition>
        </div>
      </Transition>
    </Teleport>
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
.doc-content :deep(p) { margin: 0.65rem 0; }
.doc-content :deep(h1), .doc-content :deep(h2), .doc-content :deep(h3) { margin: 1.2rem 0 0.6rem; font-weight: 600; line-height: 1.4; }
.doc-content :deep(ul), .doc-content :deep(ol) { margin: 0.7rem 0; padding-left: 1.5rem; }
.doc-content :deep(ul) { list-style: disc; }
.doc-content :deep(ol) { list-style: decimal; }
.doc-content :deep(a) { color: hsl(var(--primary)); text-decoration: underline; }
.doc-content :deep(img) { max-width: 100%; height: auto; border-radius: 0.65rem; }
.doc-content :deep(pre) { overflow-x: auto; border-radius: 0.65rem; padding: 1rem; background: hsl(var(--secondary)); }
.doc-content :deep(code) { overflow-wrap: anywhere; }
</style>
