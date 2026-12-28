<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import GalleryDaySection from '../components/GalleryDaySection.vue'
import { useGalleryData } from '../composables/useGalleryData'
import { useViewer } from '../composables/useViewer'

const props = defineProps({
  device: { type: String, required: true }
})

const { overview, loadDeviceIndex, loadBatch, error } = useGalleryData()
const { open } = useViewer()
const emit = defineEmits(['switch-device'])

/* 数量只展示约数（如 200+），不暴露精确张数 */
function approximateCount(total) {
  const n = Number(total) || 0
  if (n >= 100) return `${Math.floor(n / 100) * 100}+`
  if (n >= 10) return `${Math.floor(n / 10) * 10}+`
  return n > 0 ? `${n}+` : ''
}

const deviceTabs = computed(() => {
  const devices = overview.value?.devices || {}
  return [
    { key: 'phone', label: '手机', count: approximateCount(devices.phone?.total) },
    { key: 'desktop', label: '电脑', count: approximateCount(devices.desktop?.total) }
  ]
})

// 当前设备的约数（如 200+），展示在标题后面，与 AI 视界标题旁数量位置一致
const activeCount = computed(
  () => deviceTabs.value.find(tab => tab.key === props.device)?.count || ''
)

const isTouchDevice =
  typeof document !== 'undefined' &&
  (document.documentElement.classList.contains('is-touch-device') ||
    window.matchMedia?.('(hover: none), (pointer: coarse)').matches)

// 画廊原图 1.6~4.6MB，一次铺开几百张会让快滑时满屏都是 base64 模糊占位。
// 改为渐进放开：视口内图片就绪后才渲染下一批，并限制并发让当前视口优先。
const INITIAL_RENDER_LIMIT = isTouchDevice ? 16 : 20
const RENDER_STEP = 16
const GALLERY_CONCURRENCY = isTouchDevice ? 3 : 4

const renderLimit = ref(INITIAL_RENDER_LIMIT)
const loadQueue = ref(new Set())
const finishedIds = ref(new Set())
const loadingIds = new Set()
const visibleItems = computed(() => filtered.value.slice(0, renderLimit.value))

function resetGalleryQueue() {
  renderLimit.value = INITIAL_RENDER_LIMIT
  loadQueue.value = new Set()
  finishedIds.value = new Set()
  loadingIds.clear()
}

function fillGalleryQueue() {
  if (typeof document === 'undefined') {
    return
  }

  const vh = window.innerHeight || 800
  const center = vh / 2
  const buffer = Math.max(1800, vh * 2.5)

  const candidates = []
  for (const item of visibleItems.value) {
    const el = document.getElementById(`gal-card-${item.id}`)
    if (!el) {
      continue
    }
    const rect = el.getBoundingClientRect()
    const distance = Math.abs(rect.top + rect.height / 2 - center)
    const withinBuffer = rect.bottom >= -buffer && rect.top <= vh + buffer
    candidates.push({ id: item.id, distance, withinBuffer })
  }
  candidates.sort((a, b) => a.distance - b.distance)

  const activeSet = new Set(
    candidates.filter(c => c.withinBuffer).map(c => c.id)
  )

  // 取消滑出缓冲区的「加载中」请求，把带宽让给当前视口；已加载完的保持挂载
  const released = new Set()
  for (const id of [...loadingIds]) {
    if (!activeSet.has(id)) {
      loadingIds.delete(id)
      released.add(id)
    }
  }
  if (released.size) {
    loadQueue.value = new Set(
      [...loadQueue.value].filter(id => !released.has(id))
    )
  }

  const added = []
  for (const { id, withinBuffer } of candidates) {
    if (loadingIds.size >= GALLERY_CONCURRENCY || !withinBuffer) {
      break
    }
    if (finishedIds.value.has(id) || loadQueue.value.has(id)) {
      continue
    }
    loadingIds.add(id)
    added.push(id)
  }
  if (added.length) {
    loadQueue.value = new Set([...loadQueue.value, ...added])
  }
}

function handleCardDone(id) {
  loadingIds.delete(id)
  if (!finishedIds.value.has(id)) {
    finishedIds.value = new Set([...finishedIds.value, id])
  }
  fillGalleryQueue()
  maybeExpandGalleryLimit()
}

function maybeExpandGalleryLimit() {
  if (renderLimit.value >= filtered.value.length || typeof document === 'undefined') {
    return
  }

  const gate = document.querySelector('.gal-load-gate')
  if (gate && gate.getBoundingClientRect().top > window.innerHeight + 600) {
    return
  }

  const vh = window.innerHeight || 800
  let inViewCount = 0
  let pendingCount = 0
  for (const item of visibleItems.value) {
    const el = document.getElementById(`gal-card-${item.id}`)
    if (!el) {
      continue
    }
    const rect = el.getBoundingClientRect()
    if (rect.bottom <= 0 || rect.top >= vh) {
      continue
    }
    inViewCount++
    if (!finishedIds.value.has(item.id)) {
      pendingCount++
    }
  }

  if (!inViewCount || pendingCount > 0) {
    return
  }

  renderLimit.value = Math.min(
    filtered.value.length,
    renderLimit.value + RENDER_STEP
  )
  nextTick(fillGalleryQueue)
}

let galleryScrollFrame = null
function handleGalleryScroll() {
  if (galleryScrollFrame !== null) {
    return
  }
  galleryScrollFrame = requestAnimationFrame(() => {
    galleryScrollFrame = null
    fillGalleryQueue()
    maybeExpandGalleryLimit()
  })
}

const PAGE_BATCHES = 4

// 索引里的 batches 已是倒序（最新在前），不再二次排序，保证每次先看到新壁纸
const batches = ref([])
const visible = ref(0)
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

async function init() {
  loading.value = true
  error.value = ''
  keyword.value = ''
  activeTag.value = ''
  resetGalleryQueue()
  try {
    const index = await loadDeviceIndex(props.device)
    batches.value = Array.isArray(index?.batches) ? [...index.batches] : []
    visible.value = Math.min(PAGE_BATCHES, batches.value.length)
    await fill(visible.value)
    await nextTick()
    fillGalleryQueue()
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
  allItems.value = loaded.flatMap(group => group.items)
}

async function loadMore() {
  const next = Math.min(visible.value + PAGE_BATCHES, batches.value.length)
  if (next === visible.value) return
  loading.value = true
  try {
    visible.value = next
    await fill(next)
    await nextTick()
    fillGalleryQueue()
    maybeExpandGalleryLimit()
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
watch([keyword, activeTag], () => {
  resetGalleryQueue()
  nextTick(fillGalleryQueue)
})

onMounted(() => {
  init()
  window.addEventListener('scroll', handleGalleryScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleGalleryScroll)
  if (galleryScrollFrame !== null) {
    cancelAnimationFrame(galleryScrollFrame)
    galleryScrollFrame = null
  }
})
</script>

<template>
  <div>
    <!-- 顶部标题区：与 AI 视界同一套版式，去掉原先占满一横条的卡片 -->
    <header class="gal-intro">
      <div class="gal-intro-copy">
        <p class="gal-kicker">
          <span class="gal-kicker-line" />
          {{ device === 'phone' ? 'PHONE' : 'DESKTOP' }} COLLECTION
        </p>
        <h1 class="gal-title">
          <span class="gal-title-main">{{ label }}</span><span class="gal-title-accent">壁纸</span>
          <span class="gal-title-mark" aria-hidden="true">✳</span>
          <span class="gal-title-count" v-if="activeCount">{{ activeCount }} 张壁纸</span>
        </h1>
        <p class="gal-lead">
          把每一帧心动收进屏幕，按标签与意象慢慢翻看。<br />
          从手机到桌面，收藏属于你的那一束光。
        </p>
      </div>
    </header>

    <!-- 设备切换 + 搜索融合为一条筛选栏 -->
    <div class="gal-filter-bar">
      <nav class="gal-segment" aria-label="设备分类">
        <button
          v-for="tab in deviceTabs"
          :key="tab.key"
          type="button"
          class="gal-segment-item"
          :class="{ active: device === tab.key }"
          @click="emit('switch-device', tab.key)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <span class="gal-filter-divider" aria-hidden="true" />

      <label class="gal-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" stroke-linecap="round" />
        </svg>
        <input
          v-model="keyword"
          type="search"
          class="filter-search"
          placeholder="搜索标签…"
          aria-label="搜索标签"
        />
      </label>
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
        :device="device"
        :items="visibleItems"
        :load-queue="loadQueue"
        @open="openAt"
        @loaded="handleCardDone"
        @failed="handleCardDone"
      />

      <div
        v-if="renderLimit < filtered.length"
        class="gal-load-gate"
      >
        <span class="gal-load-gate-spinner" aria-hidden="true" />
        <span>正在加载图片，加载完成后继续下滑</span>
      </div>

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
/* 顶部标题区：透明叠在主站氛围背景上，与 AI 视界保持一致 */
/* 与 AI 视界 .gallery-intro 完全同一套尺寸与间距，切换视图不跳动 */
.gal-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 24px;
  padding: 40px 0 24px;
}
.gal-kicker {
  display: flex;
  align-items: center;
  gap: 9px;
  width: fit-content;
  margin: 0 0 12px;
  color: color-mix(in srgb, var(--gal-accent) 72%, var(--gal-muted));
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}
.gal-kicker-line {
  display: inline-block;
  width: 22px;
  height: 1.5px;
  border-radius: 2px;
  background: currentColor;
}
.gal-title {
  position: relative;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  row-gap: 8px;
  width: fit-content;
  margin: 0;
  font-size: clamp(38px, 6.4vw, 60px);
  font-weight: 600;
  letter-spacing: -0.055em;
  line-height: 1.1;
}
.gal-title-main { color: var(--gal-text); }
.gal-title-count {
  align-self: center;
  margin-left: 14px;
  padding: 5px 11px;
  border: 1px solid var(--gal-border);
  border-radius: 999px;
  background: var(--gal-elevated);
  color: var(--gal-muted);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
  white-space: nowrap;
}
.gal-title-accent {
  background: linear-gradient(100deg,
    var(--gal-accent),
    color-mix(in srgb, var(--gal-accent) 45%, #d8a2c4));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.gal-title-mark {
  align-self: flex-start;
  margin-left: 10px;
  color: var(--gal-accent);
  font-size: 19px;
  font-weight: 400;
  line-height: 1.4;
  opacity: 0.7;
}
.gal-lead {
  margin: 14px 0 0;
  color: var(--gal-muted);
  font-size: 13px;
  line-height: 1.9;
}

/* 设备切换 + 搜索融合为一条胶囊筛选栏，标签后跟约数（如「手机 200+」） */
.gal-filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  width: fit-content;
  max-width: 100%;
  padding: 5px 16px 5px 5px;
  margin-bottom: 14px;
  border-radius: 999px;
  border: 1px solid var(--gal-border);
  background: var(--gal-elevated);
  box-shadow: var(--gal-shadow-sm);
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}
.gal-filter-bar:focus-within {
  border-color: var(--gal-accent);
  box-shadow: 0 0 0 3px var(--gal-accent-soft);
}
.gal-segment {
  display: inline-flex;
  gap: 2px;
  flex-shrink: 0;
}
.gal-segment-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 13px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--gal-muted);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.25s ease, color 0.25s ease;
}
.gal-segment-item:hover { color: var(--gal-text); }
.gal-segment-item.active {
  background: var(--gal-soft);
  color: var(--gal-text);
  font-weight: 500;
  box-shadow: var(--gal-shadow-sm);
}
.gal-filter-divider {
  width: 1px;
  height: 20px;
  flex-shrink: 0;
  background: var(--gal-border);
}
.gal-search {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 200px;
  width: 200px;
  min-width: 0;
  color: var(--gal-faint);
}
.gal-search svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
.filter-search {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--gal-text);
  font-size: 13px;
  outline: none;
}
.filter-search::placeholder { color: var(--gal-faint); }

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

/* 渐进放开下滑的提示条：始终很矮，不撑出大块空白 */
.gal-load-gate {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  margin-top: 16px;
  color: var(--gal-muted);
  font-size: 12px;
  border-radius: 10px;
  background: var(--gal-elevated);
  border: 1px solid var(--gal-border);
}

.gal-load-gate-spinner {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-top-color: transparent;
  animation: gal-gate-spin 0.8s linear infinite;
}

@keyframes gal-gate-spin {
  to { transform: rotate(360deg); }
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
  .gal-filter-bar {
    width: 100%;
    gap: 8px;
    padding: 4px 12px 4px 4px;
    margin-bottom: 10px;
  }
  .gal-segment-item {
    height: 30px;
    padding: 0 10px;
  }
  .gal-search { flex: 1 1 auto; width: auto; gap: 6px; }
  .gal-search svg { width: 14px; height: 14px; }
  .filter-search { font-size: 12px; }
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

@media (max-width: 640px) {
  /* 与 AI 视界移动端标题区间距保持一致 */
  .gal-intro { padding: 30px 0 18px; }
  .gal-title-count { margin-left: 8px; }
}
</style>
