<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import GalleryDaySection from '../components/GalleryDaySection.vue'
import { useGalleryData } from '../composables/useGalleryData'
import { useViewer } from '../composables/useViewer'

const props = defineProps({
  device: { type: String, required: true }
})

const { loadDeviceIndex, loadBatch, error } = useGalleryData()
const { open } = useViewer()

const PAGE_BATCHES = 4

// 索引里的 batches 已是倒序（最新在前），不再二次排序，保证每次先看到新壁纸
const batches = ref([])
const visible = ref(0)
const groups = ref([])
const allItems = ref([])
const loading = ref(false)

const keyword = ref('')
const activeTag = ref('')

const label = computed(() => (props.device === 'phone' ? '手机' : '电脑'))

const popularTags = computed(() => {
  const counter = new Map()
  for (const item of allItems.value) {
    for (const tag of item.tags || []) {
      counter.set(tag, (counter.get(tag) || 0) + 1)
    }
  }
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag]) => tag)
})

/*
 * 标签配色：按标签名做 hash 得到固定色相，再用黄金角把相邻标签拉开，
 * 避免一串标签挤在同一个色系里。饱和度/亮度压得比较低，只做淡彩点缀。
 */
const GOLDEN_ANGLE = 137.508

function tagStyle(tag, index = 0) {
  let hash = 2166136261
  for (const ch of String(tag)) {
    hash ^= ch.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  const jitter = (hash >>> 0) % 47
  return { '--tag-hue': Math.round((index * GOLDEN_ANGLE + jitter) % 360) }
}

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return allItems.value.filter(item => {
    if (activeTag.value && !(item.tags || []).includes(activeTag.value)) {
      return false
    }
    if (kw) {
      const hay = `${(item.tags || []).join(' ')} ${item.name || ''}`.toLowerCase()
      if (!hay.includes(kw)) return false
    }
    return true
  })
})

const visibleGroups = computed(() => {
  const allowed = new Set(filtered.value.map(item => `${item.device}/${item.batch}`))
  return groups.value
    .filter(group => allowed.has(`${props.device}/${group.batch}`))
    .map(group => ({
      batch: group.batch,
      items: filtered.value.filter(item => item.batch === group.batch)
    }))
    .filter(group => group.items.length)
})

async function init() {
  loading.value = true
  error.value = ''
  keyword.value = ''
  activeTag.value = ''
  try {
    const index = await loadDeviceIndex(props.device)
    batches.value = Array.isArray(index?.batches) ? [...index.batches] : []
    visible.value = Math.min(PAGE_BATCHES, batches.value.length)
    await fill(visible.value)
  } catch (err) {
    error.value = err.message || '加载失败'
  } finally {
    loading.value = false
  }
}

async function fill(upto) {
  const selected = batches.value.slice(0, upto)
  const loaded = await Promise.all(
    selected.map(async batch => ({ batch, items: await loadBatch(props.device, batch) }))
  )
  groups.value = loaded.filter(group => group.items.length)
  allItems.value = loaded.flatMap(group => group.items)
}

async function loadMore() {
  const next = Math.min(visible.value + PAGE_BATCHES, batches.value.length)
  if (next === visible.value) return
  loading.value = true
  try {
    visible.value = next
    await fill(next)
  } finally {
    loading.value = false
  }
}

function openAt(item) {
  const index = filtered.value.findIndex(entry => entry.id === item.id)
  open(filtered.value, index >= 0 ? index : 0)
}

function toggleTag(tag) {
  activeTag.value = activeTag.value === tag ? '' : tag
}

watch(() => props.device, init)
onMounted(init)
</script>

<template>
  <div>
    <section class="device-hero">
      <div>
        <span class="eyebrow">{{ device === 'phone' ? 'PHONE' : 'DESKTOP' }} COLLECTION</span>
        <h1>{{ label }}壁纸</h1>
      </div>
      <span class="device-hero-icon" aria-hidden="true">
        <svg v-if="device === 'phone'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="6" y="2.5" width="12" height="19" rx="3" />
          <path d="M10 18.5h4" stroke-linecap="round" />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="2.5" y="4" width="19" height="13" rx="2.5" />
          <path d="M8 20.5h8M12 17v3.5" stroke-linecap="round" />
        </svg>
      </span>
    </section>

    <div class="filters">
      <input
        v-model="keyword"
        type="search"
        class="filter-search"
        placeholder="搜索标签…"
        aria-label="搜索标签"
      />
    </div>

    <div v-if="popularTags.length" class="tag-row">
      <button
        v-for="(tag, i) in popularTags"
        :key="tag"
        type="button"
        class="filter-chip tag-chip"
        :class="{ active: activeTag === tag }"
        :style="tagStyle(tag, i)"
        @click="toggleTag(tag)"
      >
        {{ tag }}
      </button>
    </div>

    <div v-if="error" class="state-box">
      <p>{{ error }}</p>
      <button type="button" class="state-btn" @click="init">重新加载</button>
    </div>

    <div v-else-if="loading && !allItems.length" class="state-box">
      <span class="loading-dots"><i /><i /><i /></span>
      <p>正在整理{{ label }}壁纸…</p>
    </div>

    <div v-else-if="allItems.length && !filtered.length" class="state-box">
      <p>当前筛选下没有匹配的壁纸</p>
      <button
        type="button"
        class="state-btn"
        @click="keyword = ''; activeTag = ''"
      >
        清除筛选
      </button>
    </div>

    <div v-else-if="!allItems.length" class="state-box">
      <p>{{ label }}壁纸还没有收录内容。</p>
    </div>

    <template v-else>
      <GalleryDaySection
        v-for="group in visibleGroups"
        :key="group.batch"
        :batch="group.batch"
        :device="device"
        :items="group.items"
        @open="openAt"
      />

      <div v-if="visible < batches.length" class="more-row">
        <button
          type="button"
          class="state-btn"
          :disabled="loading"
          @click="loadMore"
        >
          {{ loading ? '加载中…' : '加载更多' }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* 页头卡片：保留浅色底衬，透明度沿用 AI 视界同款，不再是纯白实块 */
.device-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 28px;
  border-radius: 20px;
  background: var(--gal-elevated);
  border: 1px solid var(--gal-border);
  box-shadow: var(--gal-shadow-sm);
  margin-bottom: 22px;
}

.eyebrow {
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--gal-accent);
}

.device-hero h1 {
  margin: 6px 0 0;
  font-size: 23px;
  font-weight: 500;
  letter-spacing: 0.01em;
}

.device-hero-icon {
  width: 46px;
  height: 46px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  background: var(--gal-accent-soft);
  color: var(--gal-accent);
  flex-shrink: 0;
}

.device-hero-icon svg {
  width: 24px;
  height: 24px;
}

.filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.filter-search {
  width: 240px;
  max-width: 100%;
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid var(--gal-border);
  background: var(--gal-elevated);
  color: var(--gal-text);
  font-size: 13px;
  outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.filter-search:focus {
  border-color: var(--gal-accent);
  box-shadow: 0 0 0 3px var(--gal-accent-soft);
}

.filter-chip {
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--gal-muted);
  background: transparent;
  transition: background-color 0.25s ease, color 0.25s ease;
  white-space: nowrap;
}

.filter-chip:hover {
  color: var(--gal-text);
}

.filter-chip.active {
  color: var(--gal-text);
  background: var(--gal-elevated);
  box-shadow: var(--gal-shadow-sm);
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 28px;
}

/* 每个标签由自己的色相生成一组低饱和淡彩，深浅主题各一套 */
.tag-chip {
  padding: 5px 12px;
  color: hsla(var(--tag-hue), 36%, 32%, 1);
  background: hsla(var(--tag-hue), 46%, 92%, 0.7);
  border: 1px solid hsla(var(--tag-hue), 38%, 74%, 0.5);
}

.tag-chip:hover {
  color: hsla(var(--tag-hue), 42%, 26%, 1);
  background: hsla(var(--tag-hue), 50%, 87%, 0.85);
}

.tag-chip.active {
  color: hsla(var(--tag-hue), 44%, 26%, 1);
  background: hsla(var(--tag-hue), 56%, 84%, 0.92);
  border-color: hsla(var(--tag-hue), 46%, 62%, 0.75);
}

html[data-theme='dark'] .tag-chip {
  color: hsla(var(--tag-hue), 50%, 76%, 1);
  background: hsla(var(--tag-hue), 30%, 28%, 0.58);
  border-color: hsla(var(--tag-hue), 30%, 46%, 0.5);
}

html[data-theme='dark'] .tag-chip:hover,
html[data-theme='dark'] .tag-chip.active {
  color: hsla(var(--tag-hue), 58%, 82%, 1);
  background: hsla(var(--tag-hue), 36%, 34%, 0.8);
  border-color: hsla(var(--tag-hue), 36%, 56%, 0.7);
}

.state-box {
  padding: 64px 24px;
  text-align: center;
  color: var(--gal-muted);
}

.state-btn {
  margin-top: 12px;
  padding: 9px 22px;
  border-radius: 999px;
  background: var(--gal-soft);
  color: var(--gal-text);
  font-size: 13px;
  transition: background-color 0.25s ease, transform 0.25s var(--gal-ease);
}

.state-btn:hover:not(:disabled) {
  background: var(--gal-hover);
  transform: translateY(-2px);
}

.state-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.more-row {
  display: flex;
  justify-content: center;
  margin-top: 8px;
}

.loading-dots {
  display: inline-flex;
  gap: 5px;
}

.loading-dots i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--gal-accent);
  animation: pulse 1.1s infinite ease-in-out;
}

.loading-dots i:nth-child(2) {
  animation-delay: 0.15s;
}

.loading-dots i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes pulse {
  0%, 80%, 100% { opacity: 0.25; transform: scale(0.85); }
  40% { opacity: 1; transform: scale(1); }
}

@media (max-width: 768px) {
  /* 窄屏收紧顶部区块，让壁纸更早出现在首屏 */
  .device-hero {
    padding: 16px 18px;
    border-radius: 16px;
    margin-bottom: 16px;
  }
  .device-hero h1 {
    margin: 4px 0 0;
    font-size: 19px;
  }
  .device-hero-icon {
    width: 38px;
    height: 38px;
    border-radius: 12px;
  }
  .device-hero-icon svg {
    width: 22px;
    height: 22px;
  }
  .filters {
    margin-bottom: 10px;
  }
  .filter-search {
    width: 100%;
  }
  /* 标签改成单行横向滚动，避免换好几行把壁纸往下挤 */
  .tag-row {
    flex-wrap: nowrap;
    max-width: 100%;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    margin-bottom: 20px;
    padding-bottom: 2px;
  }
  .tag-row::-webkit-scrollbar {
    display: none;
  }
  .tag-chip {
    flex: 0 0 auto;
  }
}
</style>
