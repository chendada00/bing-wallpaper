<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import GalleryDaySection from '../components/GalleryDaySection.vue'
import { useGalleryData } from '../composables/useGalleryData'
import { useViewer } from '../composables/useViewer'
import { mountCustomScrollbar } from '../../utils/customScrollbar'

const props = defineProps({
  device: { type: String, required: true }
})

const { overview, loadOverview, loadDeviceIndex, loadBatch, error } = useGalleryData()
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

/*
 * 筛选区与 AI 视界对齐：搜索行常驻，标签收进可折叠面板。
 * 触屏（App / 移动浏览器）默认收起，让壁纸直接进入首屏；桌面端默认展开。
 */
const filtersOpen = ref(!isTouchDevice)
const categoriesRef = ref(null)
let scrollbarCleanup = null

/*
 * 标签配色与 AI 视界一致：每个标签取首次出现那张壁纸的主色，
 * 再把灰度/过暗过亮收敛到可读区间，深浅主题都能看清且各不相同。
 */
function tagAccent(hex) {
  const raw = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim())
  if (!raw) return '#9588df'

  const n = parseInt(raw[1], 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const l = (max + min) / 2

  let h = 0
  let s = 0
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }

  /* 灰图给一个稳定色相，避免一整排灰扑扑的胶囊 */
  if (s < 0.28) {
    let hash = 0
    for (const ch of String(hex || '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
    h = hash % 360
  }
  s = Math.min(Math.max(s, 0.45), 0.72)
  const light = Math.min(Math.max(l, 0.46), 0.62)
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(light * 100)}%)`
}

const popularTags = computed(() => {
  const counter = new Map()
  const accentByTag = new Map()
  for (const item of allItems.value) {
    for (const tag of item.tags || []) {
      counter.set(tag, (counter.get(tag) || 0) + 1)
      if (!accentByTag.has(tag)) accentByTag.set(tag, tagAccent(item.dominantColor))
    }
  }
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'))
    .map(([tag, count]) => ({ tag, count, accent: accentByTag.get(tag) || '#9588df' }))
})

/* 与 AI 视界相同：三行独立 flex 行，chip 按自身内容宽度排布，不互相撑出空白 */
function splitRows(list) {
  const rows = [[], [], []]
  list.forEach((entry, index) => rows[index % 3].push(entry))
  return rows
}
const tagRows = computed(() => splitRows(popularTags.value))

/* 与 AI 视界 chipStyle 同样的底色浓度归一化；字号统一，不随热度变化 */
function chipStyle(entry, entries) {
  const max = Math.max(entries[0]?.count || 1, 1)
  const weight = Math.min(1, 0.45 + entry.count / max * 0.55)
  return {
    '--tile-accent': entry.accent,
    '--tile-strength': `${Math.round(9 + weight * 10)}%`
  }
}

const hasFilter = computed(() => Boolean(activeTag.value || keyword.value.trim()))

function clearFilters() {
  keyword.value = ''
  activeTag.value = ''
}

function syncTagScrollbar() {
  scrollbarCleanup?.()
  scrollbarCleanup = null
  const root = categoriesRef.value
  if (!root || !filtersOpen.value) return
  root.querySelectorAll('.filter-tags-scroll').forEach(el => {
    scrollbarCleanup = mountCustomScrollbar(el, 'var(--gal-accent)')
  })
}

/*
 * 桌面端把竖向滚轮映射成标签区横向滚动；触屏直接放行，
 * 避免筛选区域吞掉 App 端的上下滑动。
 */
function onFilterWheel(event) {
  if (
    window.matchMedia?.('(pointer: coarse)').matches ||
    document.documentElement.classList.contains('is-touch-device')
  ) return

  const scope = event.target?.closest?.('.filter-tags-scroll')
  if (!scope || scope.scrollWidth <= scope.clientWidth) return

  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
  const delta = horizontal ? event.deltaX : event.deltaY
  if (!delta) return
  const unit = event.deltaMode === 1 ? 16 : 1
  const max = scope.scrollWidth - scope.clientWidth
  const next = scope.scrollLeft + delta * unit

  if ((delta < 0 && scope.scrollLeft <= 0) || (delta > 0 && scope.scrollLeft >= max)) return
  event.preventDefault()
  scope.scrollLeft = Math.min(Math.max(next, 0), max)
}

watch([filtersOpen, popularTags], () => nextTick(syncTagScrollbar))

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

async function init({ preserveFilters = false } = {}) {
  loading.value = true
  error.value = ''
  if (!preserveFilters) {
    keyword.value = ''
    activeTag.value = ''
  }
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

/* 下拉刷新：清掉总览 / 索引 / 批次缓存后重取，保留用户当前的搜索与标签筛选 */
async function refresh() {
  await loadOverview(true)
  await init({ preserveFilters: true })
}

defineExpose({ refresh })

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

watch(() => props.device, () => init())
watch([keyword, activeTag], () => {
  resetGalleryQueue()
  nextTick(fillGalleryQueue)
})

onMounted(() => {
  init()
  nextTick(syncTagScrollbar)
  window.addEventListener('scroll', handleGalleryScroll, { passive: true })
})

onUnmounted(() => {
  scrollbarCleanup?.()
  scrollbarCleanup = null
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

    <!-- 筛选区：与 AI 视界同一套容器 / 搜索 / 折叠标签结构 -->
    <section class="gal-filter">
      <div class="filter-row">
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

        <label class="filter-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" stroke-linecap="round" />
          </svg>
          <input
            v-model="keyword"
            type="search"
            placeholder="搜索标签…"
            aria-label="搜索标签"
          />
        </label>

        <button
          v-if="hasFilter"
          type="button"
          class="filter-clear"
          @click="clearFilters"
        >
          清除筛选
        </button>

        <button
          v-if="popularTags.length"
          type="button"
          class="filter-toggle"
          :class="{ open: filtersOpen }"
          :aria-expanded="filtersOpen"
          @click="filtersOpen = !filtersOpen"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          <span>标签</span>
          <span v-if="activeTag" class="filter-toggle-count">1</span>
          <svg class="filter-toggle-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      <div
        v-if="filtersOpen && popularTags.length"
        ref="categoriesRef"
        class="filter-categories"
        @wheel="onFilterWheel"
      >
        <div class="filter-tags-scroll">
          <div class="filter-tags">
            <div v-for="(row, rowIndex) in tagRows" :key="rowIndex" class="filter-tags-row">
              <button
                v-for="entry in row"
                :key="entry.tag"
                type="button"
                class="filter-chip mood-chip"
                :class="{ active: activeTag === entry.tag }"
                :style="chipStyle(entry, popularTags)"
                :aria-pressed="activeTag === entry.tag"
                :aria-label="`${entry.tag} · ${entry.count} 张`"
                @click="toggleTag(entry.tag)"
              >{{ entry.tag }}<span class="chip-count">{{ entry.count }}</span></button>
            </div>
          </div>
        </div>
      </div>

      <p v-if="hasFilter" class="filter-result">
        筛选出 <strong>{{ filtered.length }}</strong> 张壁纸
      </p>
    </section>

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

/* 筛选区：与 AI 视界 .gallery-filter 完全同一套容器 / 间距 / 圆角 / 尺寸 */
.gal-filter {
  /* 与 AI 视界 --story-accent 同色，两页切换时筛选区配色连贯 */
  --gal-accent: #9588df;
  --gal-accent-soft: rgba(149, 136, 223, 0.11);
  --gal-surface-strong: rgba(255, 255, 255, 0.78);
  margin: 28px 0 18px;
  padding: 16px 18px;
  border: 1px solid var(--gal-border);
  border-radius: 16px;
  background: var(--gal-elevated);
  max-width: 100%;
  min-width: 0;
}
html[data-theme='dark'] .gal-filter {
  --gal-surface-strong: rgba(30, 30, 34, 0.82);
}
/* 触屏端 backdrop-filter 已全局关闭，仅桌面端声明，避免 WebView 合成闪屏 */
html:not(.is-touch-device) .gal-filter {
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

/* 设备分段控件：与 AI 视界的操作项等高、同圆角 */
.gal-segment {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
  min-height: 38px;
  padding: 3px;
  border: 1px solid var(--gal-border);
  border-radius: 10px;
  background: var(--gal-surface-strong);
}
.gal-segment-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--gal-muted);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}
.gal-segment-item:hover { color: var(--gal-text); }
.gal-segment-item.active {
  background: color-mix(in srgb, var(--gal-accent) 18%, transparent);
  color: var(--gal-text);
  font-weight: 600;
}
.filter-search {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 240px;
  min-height: 38px;
  min-width: 0;
  padding: 0 12px;
  border: 1px solid var(--gal-border);
  border-radius: 10px;
  background: var(--gal-surface-strong);
}
.filter-search svg { width: 16px; height: 16px; flex: 0 0 auto; opacity: 0.5; }
.filter-search input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
}
.filter-search input::placeholder { color: var(--gal-muted); }

.filter-clear,
.filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid var(--gal-border);
  border-radius: 10px;
  background: transparent;
  color: var(--gal-muted);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}
.filter-clear { padding: 0 14px; }
.filter-clear:hover,
.filter-toggle:hover { color: var(--gal-text); }
.filter-toggle svg { width: 14px; height: 14px; flex: 0 0 14px; }
.filter-toggle-chevron { transition: transform 0.22s ease; opacity: 0.7; }
.filter-toggle.open {
  color: var(--gal-text);
  border-color: color-mix(in srgb, var(--gal-accent) 45%, transparent);
  background: color-mix(in srgb, var(--gal-accent) 8%, transparent);
}
.filter-toggle.open .filter-toggle-chevron { transform: rotate(180deg); }
.filter-toggle-count {
  display: inline-grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--gal-accent);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

/* 折叠标签面板：与 AI 视界同款三行横向延伸 + 自定义主色粗滚动条 */
.filter-categories {
  margin-top: 16px;
  padding-top: 4px;
  border-top: 1px solid var(--gal-border);
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
}
.filter-tags-wrap {
  position: relative;
  margin-top: 10px;
}
.filter-tags-scroll {
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  /* 不设 overscroll-behavior: contain，触屏上下滑可正常传递给页面 */
  padding: 2px 2px 12px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.filter-tags-scroll::-webkit-scrollbar { display: none; }

/* 两侧渐隐遮罩，提示还有更多标签可横向滑动 */
.filter-tags-wrap::before,
.filter-tags-wrap::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 16px;
  width: 22px;
  z-index: 2;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.18s ease;
}
.filter-tags-wrap::before {
  left: 0;
  background: linear-gradient(90deg, var(--gal-elevated), transparent);
}
.filter-tags-wrap::after {
  right: 0;
  background: linear-gradient(270deg, var(--gal-elevated), transparent);
}
.filter-tags-wrap.can-scroll-left::before,
.filter-tags-wrap.can-scroll-right::after { opacity: 1; }

/* mountCustomScrollbar 动态注入，不带 scoped 属性 */
:global(.h-scrollbar) {
  position: absolute;
  left: 2px;
  right: 2px;
  bottom: 0;
  height: 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--gal-text) 12%, transparent);
  cursor: pointer;
  touch-action: none;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}
:global(.h-scrollbar.visible) { opacity: 1; pointer-events: auto; }
:global(.h-scrollbar-thumb) {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  min-width: 40px;
  border-radius: 999px;
  background: var(--scroll-accent, var(--gal-accent));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.22);
  transition: transform 0.06s linear, width 0.12s ease;
}
:global(.h-scrollbar.dragging .h-scrollbar-thumb) { filter: brightness(1.08); }

/* 与 AI 视界完全一致：三行独立 flex，chip 宽度只跟自身内容走，不预留空格 */
.filter-tags {
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: max-content;
  padding: 2px 0;
}
.filter-tags-row {
  display: flex;
  align-items: center;
  gap: 7px;
  width: max-content;
}
.filter-chip {
  display: inline-flex;
  align-items: center;
  min-height: 30px;
  padding: 0 12px;
  border: 1px solid var(--gal-border);
  border-radius: 999px;
  color: var(--gal-muted);
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.18s ease;
}
.mood-chip {
  border-color: color-mix(in srgb, var(--tile-accent, var(--gal-accent)) 30%, var(--gal-border));
  background: color-mix(in srgb, var(--tile-accent, var(--gal-accent)) var(--tile-strength, 14%), var(--gal-elevated));
  font-size: 11px;
}
.mood-chip:hover {
  color: var(--gal-text);
  background: color-mix(in srgb, var(--tile-accent, var(--gal-accent)) 26%, var(--gal-elevated));
}
.mood-chip.active {
  border-color: var(--tile-accent, var(--gal-accent));
  background: color-mix(in srgb, var(--tile-accent, var(--gal-accent)) 34%, var(--gal-elevated));
  color: var(--gal-text);
  font-weight: 700;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--tile-accent, var(--gal-accent)) 20%, transparent);
}
.chip-count {
  margin-left: 5px;
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--tile-accent, var(--gal-accent)) 60%, var(--gal-text));
}
.filter-result {
  margin: 14px 0 0;
  font-size: 11px;
  color: var(--gal-muted);
}
.filter-result strong { color: var(--gal-text); font-weight: 600; }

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

@media (max-width: 640px) {
  /* 与 AI 视界移动端标题 / 筛选区间距保持一致 */
  .gal-intro { padding: 30px 0 18px; }
  .gal-title-count { margin-left: 8px; }
  .gal-filter { padding: 14px; }
  .filter-row { gap: 8px; }
  .filter-search { flex: 1 1 160px; }
}
</style>
