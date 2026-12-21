<template>
  <section class="story-gallery" :style="galleryStyle">
    <!-- 顶部导航：胶囊面包屑（App 端有底部导航，不再重复展示） -->
    <nav v-if="showBackNav" class="gallery-nav" aria-label="AI 视界导航">
      <button type="button" class="gallery-nav-back" @click="$emit('back')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        <span>全部壁纸</span>
      </button>
      <span class="gallery-nav-divider" aria-hidden="true">/</span>
      <span class="gallery-nav-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
          <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
        </svg>
        AI 视界
      </span>
      <span class="gallery-nav-count" v-if="stories.length">{{ stories.length }} 篇故事</span>
    </nav>

    <!-- 介绍区 -->
    <header class="gallery-intro">
      <div class="gallery-intro-copy">
        <p class="gallery-kicker"><span class="gallery-kicker-line" />A LITTLE STORY BEHIND EVERY VIEW</p>
        <h2 class="gallery-title">
          <span class="gallery-title-main">光影</span><span class="gallery-title-accent">札记</span>
          <span class="gallery-title-mark" aria-hidden="true">✳</span>
        </h2>
        <p class="gallery-lead">
          每一张壁纸背后，都藏着一段未说完的故事。<br />
          按情绪与意象漫游，重新遇见那些被收藏的光。
        </p>
      </div>
      <div class="gallery-stats" v-if="stories.length">
        <div class="gallery-stat">
          <strong>{{ stories.length }}</strong>
          <span>篇故事</span>
        </div>
        <div class="gallery-stat">
          <strong>{{ moodEntries.length }}</strong>
          <span>种情绪</span>
        </div>
        <div class="gallery-stat">
          <strong>{{ monthOptions.length }}</strong>
          <span>个月份</span>
        </div>
      </div>
    </header>

    <!-- 加载态 -->
    <div v-if="loading && !stories.length" class="gallery-loading">
      <div class="gallery-progress">
        <LoadingProgressBar
          label="正在汇聚散落的光影故事…"
          :progress="galleryProgress"
          :detail="totalMonths ? `已读取 ${loadedMonths} / ${totalMonths} 个月` : ''"
        />
      </div>
    </div>

    <!-- 错误态 -->
    <div v-else-if="error && !stories.length" class="gallery-error" role="alert">
      <strong>故事加载失败</strong>
      <p>{{ error }}</p>
      <button type="button" @click="load">重新加载</button>
    </div>

    <template v-else>
      <!-- 分类筛选：搜索行常驻，情绪 / 意象收进可折叠面板，移动端默认收起，首屏直接看到故事墙 -->
      <section class="gallery-filter">
        <div class="filter-row">
          <label class="filter-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.2-3.2" stroke-linecap="round" />
            </svg>
            <input
              v-model="keyword"
              type="search"
              placeholder="搜索故事、标题或意象…"
              aria-label="搜索故事"
            />
          </label>

          <div ref="monthSelectRef" class="month-select">
            <button
              type="button"
              class="month-select-trigger"
              :class="{ open: monthOpen }"
              :aria-expanded="monthOpen"
              aria-haspopup="listbox"
              @click.stop="toggleMonthOpen"
            >
              <span class="month-select-label">月份</span>
              <span class="month-select-value">{{ monthSelectLabel }}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <Transition name="month-pop">
              <div
                v-if="monthOpen"
                class="month-select-pop"
                role="listbox"
                aria-label="选择月份"
                :aria-multiselectable="multiSelect"
              >
                <div class="month-select-scroll">
                  <button
                    type="button"
                    class="month-option"
                    :class="{ active: !selectedMonths.length }"
                    role="option"
                    :aria-selected="!selectedMonths.length"
                    @click="selectMonthValue('')"
                  >全部月份</button>
                  <button
                    v-for="m in monthOptions"
                    :key="m"
                    type="button"
                    class="month-option"
                    :class="{ active: selectedMonths.includes(m) }"
                    role="option"
                    :aria-selected="selectedMonths.includes(m)"
                    @click="selectMonthValue(m)"
                  >{{ m }}</button>
                </div>
              </div>
            </Transition>
          </div>

          <label class="filter-multi" title="开启后可同时选择多个情绪与意象">
            <input type="checkbox" v-model="multiSelect" />
            <span class="filter-multi-box" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7" /></svg>
            </span>
            <span>多选</span>
          </label>

          <button
            v-if="hasFilter"
            type="button"
            class="filter-clear"
            @click="clearFilters"
          >
            清除筛选
          </button>

          <!-- 分类面板开关：移动端默认收起，避免挤压首屏故事墙 -->
          <button
            v-if="moodEntries.length || visualEntries.length"
            type="button"
            class="filter-toggle"
            :class="{ open: filtersOpen }"
            :aria-expanded="filtersOpen"
            @click="filtersOpen = !filtersOpen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <span>情绪 / 意象</span>
            <span v-if="categoryFilterCount" class="filter-toggle-count">{{ categoryFilterCount }}</span>
            <svg class="filter-toggle-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>

        <!-- 可折叠分类内容：展开后每类占三行，滚轮转成横向滑动且不带动页面 -->
        <div v-if="filtersOpen" class="filter-categories" @wheel="onFilterWheel">
          <div v-if="moodEntries.length" class="gallery-section">
            <div class="gallery-section-head">
              <h3>情绪地图</h3>
              <span>滚轮 / 横向滑动，点选情绪筛选</span>
            </div>
            <div class="filter-tags-scroll">
              <div class="filter-tags">
                <div v-for="(row, rowIndex) in moodRows" :key="rowIndex" class="filter-tags-row">
                  <button
                    v-for="entry in row"
                    :key="entry.name"
                    type="button"
                    class="filter-chip mood-chip"
                    :class="{ active: selectedMoods.includes(entry.name) }"
                    :style="chipStyle(entry, moodEntries)"
                    :aria-pressed="selectedMoods.includes(entry.name)"
                    :title="`${entry.name} · ${entry.count} 篇`"
                    @click="toggleMood(entry.name)"
                  >
                    {{ entry.name }}<span class="chip-count">{{ entry.count }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="visualEntries.length" class="gallery-section visual-block">
            <div class="gallery-section-head">
              <h3>画面意象</h3>
              <span>滚轮 / 横向滑动，点选意象筛选</span>
            </div>
            <div class="filter-tags-scroll">
              <div class="filter-tags">
                <div v-for="(row, rowIndex) in visualRows" :key="rowIndex" class="filter-tags-row">
                  <button
                    v-for="entry in row"
                    :key="entry.name"
                    type="button"
                    class="filter-chip visual-chip"
                    :class="{ active: selectedVisuals.includes(entry.name) }"
                    :style="chipStyle(entry, visualEntries)"
                    :aria-pressed="selectedVisuals.includes(entry.name)"
                    :title="`${entry.name} · ${entry.count} 篇`"
                    @click="toggleVisual(entry.name)"
                  >
                    {{ entry.name }}<span class="chip-count">{{ entry.count }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p class="filter-result">
          共 <strong>{{ filteredStories.length }}</strong> 篇
          <span v-if="loading"> · 仍在加载更多月份…</span>
        </p>
      </section>

      <!-- 故事墙 -->
      <TransitionGroup v-if="filteredStories.length" name="story-card" tag="div" class="story-grid">
        <article
          v-for="story in pagedStories"
          :key="story.date"
          class="story-card"
          :style="cardStyle(story)"
          tabindex="0"
          role="button"
          :aria-label="`查看 ${story.date} 的壁纸与故事`"
          @click="openStory(story)"
          @keydown.enter="openStory(story)"
          @keydown.space.prevent="openStory(story)"
        >
          <div class="story-card-media">
            <img
              v-if="story.preview"
              :src="story.preview"
              :alt="story.wallpaperTitle"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
            />
            <div class="story-card-shade" />
            <time class="story-card-date" :datetime="story.date">{{ story.date }}</time>
          </div>

          <div class="story-card-body">
            <h4 class="story-card-title">{{ story.title }}</h4>
            <p v-if="story.subtitle" class="story-card-subtitle">{{ story.subtitle }}</p>
            <p class="story-card-excerpt">{{ story.excerpt }}</p>
            <div class="story-card-tags">
              <span
                v-for="tag in story.mood.slice(0, 3)"
                :key="tag"
                class="story-tag story-tag-mood"
              >{{ tag }}</span>
            </div>
          </div>
          <span class="story-card-open" aria-hidden="true">↗</span>
        </article>
      </TransitionGroup>

      <div v-else class="gallery-empty">
        <p>没有匹配的故事</p>
        <span>换个情绪或关键词试试</span>
      </div>

      <button
        v-if="filteredStories.length > pageSize"
        type="button"
        class="gallery-more"
        @click="pageSize += 24"
      >
        加载更多 <span>{{ pagedStories.length }} / {{ filteredStories.length }}</span>
      </button>
    </template>

    <!-- 故事详情：沿用原有居中卡片 / 移动端底部抽屉外观，入场保留弹性动画 -->
    <Teleport to="body">
      <Transition name="story-detail">
        <div
          v-if="activeStory"
          class="story-detail-backdrop"
          :style="galleryStyle"
          @click.self="closeDetail"
        >
          <section class="story-detail" role="dialog" aria-modal="true" aria-label="故事详情">
            <button type="button" class="story-detail-close" aria-label="关闭故事" @click="closeDetail">×</button>
            <div class="story-detail-hero" :style="detailHeroStyle">
              <img
                v-if="activeStory.preview"
                :src="activeStory.preview"
                :alt="activeStory.wallpaperTitle"
                referrerpolicy="no-referrer"
              />
              <div class="story-detail-hero-shade" />
              <div class="story-detail-hero-copy">
                <time :datetime="activeStory.date">{{ activeStory.date }}</time>
                <h3>{{ activeStory.title }}</h3>
                <p v-if="activeStory.subtitle">{{ activeStory.subtitle }}</p>
              </div>
            </div>
            <div class="story-detail-body">
              <p
                v-for="(paragraph, index) in activeParagraphs"
                :key="index"
                class="story-detail-paragraph"
              >{{ paragraph }}</p>

              <div v-if="activeStory.visualElements.length" class="story-detail-visuals">
                <span
                  v-for="tag in activeStory.visualElements"
                  :key="tag"
                  class="story-tag story-tag-visual"
                >{{ tag }}</span>
              </div>

              <button type="button" class="story-detail-open" @click="openWallpaper">
                查看这张壁纸 <span aria-hidden="true">↗</span>
              </button>
              <p class="story-detail-note">AI 生成内容，仅供欣赏与参考</p>
            </div>
          </section>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useAiStoryGallery } from '../composables/useAiStoryGallery'
import { useOverlayHistory } from '../composables/useOverlayHistory'
import LoadingProgressBar from './LoadingProgressBar.vue'

const props = defineProps({
  dataBaseUrl: {
    type: String,
    required: true
  },
  // App 端有底部导航，隐藏顶部的「返回全部壁纸」胶囊
  showBackNav: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['back', 'open'])

const {
  stories,
  loading,
  loaded,
  error,
  loadedMonths,
  totalMonths,
  load,
  cancel,
  refresh
} = useAiStoryGallery(props.dataBaseUrl)

const galleryProgress = computed(() => {
  if (!totalMonths.value) return null
  return Math.min(100, Math.round((loadedMonths.value / totalMonths.value) * 100))
})

defineExpose({ refresh })

// 故事详情抽屉与月份下拉都纳入统一返回栈：
// App 走返回键 / 侧滑，Web 走浏览器返回。
const detailOverlay = useOverlayHistory('story-detail', () => {
  activeStory.value = null
})
const monthOverlay = useOverlayHistory('story-month', () => {
  monthOpen.value = false
})

const keyword = ref('')
const selectedMoods = ref([])
const selectedVisuals = ref([])
const selectedMonths = ref([])

// 月份选择器标题：单选直接显示月份，多选显示数量
const monthSelectLabel = computed(() => {
  const list = selectedMonths.value
  if (!list.length) return '全部'
  return list.length === 1 ? list[0] : `${list.length} 个月份`
})
const pageSize = ref(24)
const activeStory = ref(null)
const multiSelect = ref(false)
const monthOpen = ref(false)
const monthSelectRef = ref(null)

// 分类筛选面板：触屏（App / 移动浏览器）默认收起，让故事墙直接进入首屏；
// 桌面端默认展开，保持原有可发现性。
const isTouch =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(hover: none)').matches ||
    document.documentElement?.classList?.contains('is-touch-device'))
const filtersOpen = ref(!isTouch)

/*
 * 展开的筛选面板独占滚轮：竖向滚轮映射到横向滚动，方便浏览三行标签；
 * 只要指针在面板内就吞掉 wheel，页面不会跟着上下滚。
 * overscroll-behavior: contain 再兜一层，避免滚动链传到页面。
 */
function onFilterWheel(event) {
  event.preventDefault()
  const panel = event.currentTarget
  const scope =
    event.target?.closest?.('.filter-tags-scroll') ||
    panel.querySelector('.filter-tags-scroll')
  if (!scope || scope.scrollWidth <= scope.clientWidth) return

  const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
  const delta = horizontal ? event.deltaX : event.deltaY
  if (!delta) return
  // deltaMode 1 是按行滚动，换算成像素避免一次滚得太少
  const unit = event.deltaMode === 1 ? 16 : 1
  scope.scrollLeft += delta * unit
}

// 已选的情绪 / 意象数量，折叠时也在开关上提示
const categoryFilterCount = computed(() =>
  selectedMoods.value.length + selectedVisuals.value.length
)

onMounted(() => {
  load()
  document.addEventListener('click', handleMonthOutsideClick)
  document.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  cancel()
  document.removeEventListener('click', handleMonthOutsideClick)
  document.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(event) {
  if (event.key !== 'Escape') return
  if (activeStory.value) {
    closeDetail()
    return
  }
  if (monthOpen.value) monthOverlay.close()
}

function handleMonthOutsideClick(event) {
  if (monthOpen.value && monthSelectRef.value &&
      !monthSelectRef.value.contains(event.target)) {
    monthOverlay.close()
  }
}

function toggleMonthOpen() {
  if (monthOpen.value) {
    monthOverlay.close()
    return
  }
  monthOpen.value = true
  monthOverlay.open()
}

function selectMonthValue(value) {
  // 空值 = 全部月份；其余按「多选」开关决定累加还是单选
  selectedMonths.value = value
    ? toggleTag(selectedMonths.value, value)
    : []
  // 多选时保持下拉打开，方便连续挑选
  if (!multiSelect.value) monthOverlay.close()
  pageSize.value = 24
}

/*
 * 统计池：只按月份收窄，不受当前情绪 / 意象 / 关键词影响。
 * 否则选中某个情绪后其它情绪会从面板里消失，无法再切换。
 */
const monthScopedStories = computed(() => {
  const months = selectedMonths.value
  if (!months.length) return stories.value
  return stories.value.filter(story =>
    months.some(month => story.date.startsWith(month))
  )
})

function countEntries(getter, pool = stories.value) {
  const counter = new Map()
  const accentByKey = new Map()

  for (const story of pool) {
    const values = Array.from(new Set(getter(story)))
    for (const value of values) {
      counter.set(value, (counter.get(value) || 0) + 1)
      if (!accentByKey.has(value)) accentByKey.set(value, story.accent)
    }
  }

  return Array.from(counter.entries())
    .map(([name, count]) => ({ name, count, accent: accentByKey.get(name) || '#9588df' }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
}

// 选了月份后，情绪地图与画面意象的标签、数量都按该月份范围重新统计
const moodEntries = computed(() =>
  countEntries(story => story.mood, monthScopedStories.value)
)
const visualEntries = computed(() =>
  countEntries(story => story.visualElements, monthScopedStories.value)
)

// 全部情绪 / 意象都渲染，由容器内部滚动承载，不再撑长整个页面。
const visibleMoods = computed(() => moodEntries.value)
const visibleVisuals = computed(() => visualEntries.value)

/*
 * 三行横向排布用独立 flex 行实现，而不是 grid 列：
 * grid 每列宽度由该列最宽的标签决定，短标签右侧会留出一大片空白。
 * 按 i % 3 分行可保持与原来「按列填充」一致的视觉顺序。
 */
function splitRows(list) {
  const rows = [[], [], []]
  list.forEach((entry, index) => rows[index % 3].push(entry))
  return rows
}
const moodRows = computed(() => splitRows(visibleMoods.value))
const visualRows = computed(() => splitRows(visibleVisuals.value))

const monthOptions = computed(() =>
  Array.from(new Set(stories.value.map(story => story.date.slice(0, 7))))
    .sort()
    .reverse()
)

const hasFilter = computed(() =>
  Boolean(keyword.value.trim()) ||
  selectedMoods.value.length > 0 ||
  selectedVisuals.value.length > 0 ||
  selectedMonths.value.length > 0
)

const filteredStories = computed(() => {
  const query = keyword.value.trim().toLowerCase()

  return stories.value.filter(story => {
    if (selectedMonths.value.length &&
        !selectedMonths.value.some(month => story.date.startsWith(month))) return false

    if (selectedMoods.value.length &&
        !selectedMoods.value.some(tag => story.mood.includes(tag))) return false

    if (selectedVisuals.value.length &&
        !selectedVisuals.value.some(tag => story.visualElements.includes(tag))) return false

    if (query) {
      const haystack = [
        story.title,
        story.subtitle,
        story.wallpaperTitle,
        story.excerpt,
        story.story,
        story.date,
        story.mood.join(' '),
        story.visualElements.join(' ')
      ].join(' ').toLowerCase()

      if (!haystack.includes(query)) return false
    }

    return true
  })
})

const pagedStories = computed(() => filteredStories.value.slice(0, pageSize.value))

const activeParagraphs = computed(() => {
  const story = activeStory.value?.story || ''
  return story
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n\s*\n+/)
    .map(p => p.trim())
    .filter(Boolean)
})

const galleryStyle = computed(() => ({
  '--story-accent': '#9588df'
}))

// 情绪 / 意象共用：按各自分类的最高数量归一化强调色浓度与字号
function chipStyle(entry, entries) {
  const max = Math.max(entries[0]?.count || 1, 1)
  const weight = Math.min(1, 0.45 + entry.count / max * 0.55)
  return {
    '--tile-accent': entry.accent,
    '--tile-strength': `${Math.round(9 + weight * 10)}%`,
    '--tile-size': `${(12 + weight * 2).toFixed(1)}px`
  }
}

function cardStyle(story) {
  return { '--card-accent': story.accent }
}

const detailHeroStyle = computed(() => ({
  '--detail-accent': activeStory.value?.accent || '#9588df'
}))

function toggleTag(list, name) {
  // 单选：再次点击已选项则取消，否则只保留当前项。
  if (!multiSelect.value) {
    return list.includes(name) && list.length === 1 ? [] : [name]
  }
  // 多选：可累加，再次点击取消。
  return list.includes(name)
    ? list.filter(tag => tag !== name)
    : [...list, name]
}

function toggleMood(name) {
  selectedMoods.value = toggleTag(selectedMoods.value, name)
  pageSize.value = 24
}

function toggleVisual(name) {
  selectedVisuals.value = toggleTag(selectedVisuals.value, name)
  pageSize.value = 24
}

// 切到单选时，每个维度只保留第一个已选项。
watch(multiSelect, enabled => {
  if (enabled) return
  if (selectedMoods.value.length > 1) {
    selectedMoods.value = selectedMoods.value.slice(0, 1)
  }
  if (selectedVisuals.value.length > 1) {
    selectedVisuals.value = selectedVisuals.value.slice(0, 1)
  }
  if (selectedMonths.value.length > 1) {
    selectedMonths.value = selectedMonths.value.slice(0, 1)
  }
})

/*
 * 切换月份（含切回全部）后清空下面的分类筛选：
 * 已选的情绪 / 意象可能在新月份里根本不存在，留着会把结果直接筛空。
 * 搜索关键词与月份选择同一行，不属于「下面的筛选」，予以保留。
 */
watch(selectedMonths, () => {
  selectedMoods.value = []
  selectedVisuals.value = []
})

function clearFilters() {
  keyword.value = ''
  selectedMoods.value = []
  selectedVisuals.value = []
  selectedMonths.value = []
  pageSize.value = 24
}

function openStory(story) {
  activeStory.value = story
  detailOverlay.open()
}

function closeDetail() {
  detailOverlay.close()
}

async function openWallpaper() {
  if (!activeStory.value) return
  const date = activeStory.value.date

  // 先让详情抽屉走完回退，再打开壁纸详情，避免两个弹层叠在返回栈里。
  await detailOverlay.closeAndWait()
  activeStory.value = null
  emit('open', date)
}

watch([keyword, selectedMonths], () => {
  pageSize.value = 24
})

watch(activeStory, story => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = story ? 'hidden' : ''
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<style scoped>
.story-gallery {
  --story-accent: #9588df;
  --gallery-text: #1c1c1c;
  --gallery-muted: rgba(28, 28, 28, 0.55);
  --gallery-surface: rgba(255, 255, 255, 0.62);
  --gallery-surface-strong: rgba(255, 255, 255, 0.86);
  --gallery-border: rgba(0, 0, 0, 0.08);
  --gallery-hover: rgba(149, 136, 223, 0.08);

  color: var(--gallery-text);
}

:global(html[data-theme="dark"] .story-gallery) {
  --gallery-text: #eee;
  --gallery-muted: rgba(238, 238, 238, 0.55);
  --gallery-surface: rgba(255, 255, 255, 0.055);
  --gallery-surface-strong: rgba(30, 30, 34, 0.92);
  --gallery-border: rgba(255, 255, 255, 0.09);
  --gallery-hover: rgba(149, 136, 223, 0.14);
}

/* 顶部导航：胶囊面包屑 */
.gallery-nav {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  box-sizing: border-box;
  padding: 5px 6px;
  margin: 4px 0 6px;
  border: 1px solid var(--gallery-border);
  border-radius: 999px;
  background: var(--gallery-surface);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.gallery-nav-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 12px 0 9px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}
.gallery-nav-back svg { width: 14px; height: 14px; }
.gallery-nav-back:hover {
  color: var(--gallery-text);
  background: color-mix(in srgb, var(--story-accent) 12%, transparent);
}
.gallery-nav-divider { opacity: 0.3; font-size: 12px; }
.gallery-nav-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--story-accent) 15%, transparent);
  color: var(--gallery-text);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.gallery-nav-title svg { width: 13px; height: 13px; color: var(--story-accent); }
.gallery-nav-count {
  padding: 0 10px 0 4px;
  color: var(--gallery-muted);
  font-size: 11px;
  white-space: nowrap;
}

/* 介绍区 */
.gallery-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 24px;
  padding: 26px 0 24px;
}
.gallery-kicker {
  display: flex;
  align-items: center;
  gap: 9px;
  width: fit-content;
  margin: 0 0 12px;
  color: color-mix(in srgb, var(--story-accent) 72%, var(--gallery-muted));
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.18em;
}
.gallery-kicker-line {
  display: inline-block;
  width: 22px;
  height: 1.5px;
  border-radius: 2px;
  background: currentColor;
}
.gallery-title {
  position: relative;
  display: flex;
  align-items: baseline;
  width: fit-content;
  margin: 0;
  font-size: clamp(38px, 6.4vw, 60px);
  font-weight: 600;
  letter-spacing: -0.055em;
  line-height: 1.1;
}
.gallery-title-main { color: var(--gallery-text); }
.gallery-title-accent {
  background: linear-gradient(100deg,
    var(--story-accent),
    color-mix(in srgb, var(--story-accent) 45%, #d8a2c4));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.gallery-title-mark {
  align-self: flex-start;
  margin-left: 10px;
  color: var(--story-accent);
  font-size: 19px;
  font-weight: 400;
  line-height: 1.4;
  opacity: 0.7;
}
.gallery-lead {
  margin: 14px 0 0;
  color: var(--gallery-muted);
  font-size: 13px;
  line-height: 1.9;
}
.gallery-stats { display: flex; gap: 26px; }
.gallery-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 62px;
}
.gallery-stat strong {
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
}
.gallery-stat span { font-size: 11px; color: var(--gallery-muted); }

/* 加载 / 错误 */
.gallery-loading,
.gallery-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 320px;
  /* 加载 / 错误文案浮在氛围壁纸上，用主文字色而非 55% 透明度的弱化色 */
  color: var(--gallery-text);
  font-size: 13px;
  text-align: center;
}
.gallery-loading p, .gallery-error p { margin: 0; }

.gallery-progress {
  width: min(460px, 90%);
}
.gallery-error strong { color: var(--gallery-text); font-size: 15px; }
.gallery-error button {
  margin-top: 6px;
  padding: 8px 18px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: var(--gallery-surface);
  color: inherit;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
/* 分区标题 */
.gallery-section { margin-top: 8px; }
.gallery-section-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 14px;
}
.gallery-section-head h3 { margin: 0; font-size: 15px; font-weight: 600; }
.gallery-section-head span { font-size: 11px; color: var(--gallery-muted); }

/* 情绪 / 画面意象 chip：沿用各自 entry 的强调色，浓度由数量归一化 */
.mood-chip,
.visual-chip {
  border-color: color-mix(in srgb, var(--tile-accent) 30%, var(--gallery-border));
  background: color-mix(in srgb, var(--tile-accent) var(--tile-strength), var(--gallery-surface));
  font-size: var(--tile-size, 12px);
}
.mood-chip.active,
.visual-chip.active {
  border-color: var(--tile-accent);
  background: color-mix(in srgb, var(--tile-accent) 34%, var(--gallery-surface));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--tile-accent) 20%, transparent);
}
.chip-count {
  margin-left: 5px;
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  /*
   * 数量单独着色：跟随该情绪的强调色，画面意象等没有强调色时退回故事主色。
   * 混主文字色压住亮度：60% 强调色保留彩度，40% 文字色保证 10px 小数字
   * 在浅色/深色底上都读得清，又不抢标签主体。
   */
  color: color-mix(
    in srgb,
    var(--tile-accent, var(--story-accent)) 60%,
    var(--gallery-text)
  );
}

/* 筛选栏 */
.gallery-filter {
  margin: 28px 0 18px;
  padding: 16px 18px;
  border: 1px solid var(--gallery-border);
  border-radius: 16px;
  background: var(--gallery-surface);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

/* 单选 / 多选切换复选框 */
.filter-multi {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: var(--gallery-surface-strong);
  color: var(--gallery-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
  transition: border-color 0.2s ease, color 0.2s ease;
}
.filter-multi input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}
.filter-multi-box {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  border: 1.5px solid color-mix(in srgb, var(--story-accent) 45%, var(--gallery-border));
  border-radius: 5px;
  color: transparent;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}
.filter-multi-box svg { width: 12px; height: 12px; }
.filter-multi input:checked + .filter-multi-box {
  background: var(--story-accent);
  border-color: var(--story-accent);
  color: #fff;
}
.filter-multi input:focus-visible + .filter-multi-box {
  outline: 2px solid var(--story-accent);
  outline-offset: 2px;
}
.filter-multi:has(input:checked) { color: var(--gallery-text); }

.filter-search {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 240px;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: var(--gallery-surface-strong);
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
.filter-search input::placeholder { color: var(--gallery-muted); }
/* 自定义月份下拉 */
.month-select {
  position: relative;
  flex: 0 0 auto;
}
.month-select-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 10px 0 12px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: var(--gallery-surface-strong);
  color: var(--gallery-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.month-select-trigger:hover,
.month-select-trigger.open {
  border-color: color-mix(in srgb, var(--story-accent) 50%, transparent);
}
.month-select-label { color: var(--gallery-muted); }
.month-select-value { font-weight: 600; font-variant-numeric: tabular-nums; }
.month-select-trigger svg {
  width: 14px;
  height: 14px;
  opacity: 0.6;
  transition: transform 0.2s ease;
}
.month-select-trigger.open svg { transform: rotate(180deg); }

.month-select-pop {
  position: absolute;
  z-index: 40;
  top: calc(100% + 6px);
  left: 0;
  min-width: 130px;
  padding: 6px;
  border: 1px solid var(--gallery-border);
  border-radius: 12px;
  background: var(--gallery-surface-strong);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
}
.month-select-scroll {
  max-height: 256px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 4px;
}
.month-option {
  display: block;
  width: 100%;
  min-height: 32px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--gallery-text);
  font: inherit;
  font-size: 12px;
  text-align: left;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 0.15s ease;
}
.month-option:hover { background: var(--gallery-hover); }
.month-option.active {
  background: color-mix(in srgb, var(--story-accent) 18%, transparent);
  color: var(--gallery-text);
  font-weight: 600;
}
.month-pop-enter-active, .month-pop-leave-active { transition: opacity 0.16s ease, transform 0.16s ease; }
.month-pop-enter-from, .month-pop-leave-to { opacity: 0; transform: translateY(-4px); }
.filter-clear {
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: transparent;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.filter-clear:hover { color: var(--gallery-text); }

/* 可折叠分类面板 */
.filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  padding: 0 12px;
  border: 1px solid var(--gallery-border);
  border-radius: 10px;
  background: transparent;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}
.filter-toggle svg { width: 14px; height: 14px; flex: 0 0 14px; }
.filter-toggle-chevron { transition: transform 0.22s ease; opacity: 0.7; }
.filter-toggle.open {
  color: var(--gallery-text);
  border-color: color-mix(in srgb, var(--story-accent) 45%, transparent);
  background: color-mix(in srgb, var(--story-accent) 8%, transparent);
}
.filter-toggle.open .filter-toggle-chevron { transform: rotate(180deg); }
.filter-toggle-count {
  display: inline-grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--story-accent);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

.filter-categories {
  margin-top: 16px;
  padding-top: 4px;
  border-top: 1px solid var(--gallery-border);
  /* 面板内滚轮不向外传递，页面上下滚动被隔离 */
  overscroll-behavior: contain;
}
.filter-categories .gallery-section { margin-top: 14px; }
.filter-categories .gallery-section + .gallery-section { margin-top: 18px; }

/* 分类内容固定三行，按列向右排布，横向滚动查看 */
.filter-tags-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior: contain;
  margin-top: 10px;
  padding: 2px 2px 8px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}
/* 三行独立 flex 行：chip 按自身内容宽度排布，间距固定，不会互相撑出空白 */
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
  border: 1px solid var(--gallery-border);
  border-radius: 999px;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.18s ease;
}
/* 柔和底色：只给没有强调色的普通 chip，避免盖掉情绪/意象的配色 */
.filter-chip:not(.mood-chip):not(.visual-chip) {
  background: color-mix(in srgb, var(--gallery-surface-strong) 42%, transparent);
}
.filter-chip:not(.mood-chip):not(.visual-chip):hover {
  background: color-mix(in srgb, var(--gallery-surface-strong) 68%, transparent);
}
.filter-chip:hover { color: var(--gallery-text); }
.filter-chip.active {
  border-color: var(--story-accent);
  background: color-mix(in srgb, var(--story-accent) 30%, transparent);
  color: var(--gallery-text);
  font-weight: 700;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--story-accent) 18%, transparent);
}
.filter-result { margin: 14px 0 0; font-size: 11px; color: var(--gallery-muted); }
.filter-result strong { color: var(--gallery-text); font-weight: 600; }

/* 故事墙 */
.story-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.story-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--gallery-border);
  border-radius: 16px;
  background: var(--gallery-surface);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
}
.story-card:hover {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--card-accent) 45%, var(--gallery-border));
  box-shadow: 0 14px 34px color-mix(in srgb, var(--card-accent) 18%, transparent);
}
.story-card:focus-visible { outline: 2px solid var(--card-accent); outline-offset: 2px; }
.story-card-media {
  position: relative;
  aspect-ratio: 16 / 10;
  background: color-mix(in srgb, var(--card-accent) 18%, var(--gallery-surface));
  overflow: hidden;
}
.story-card-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s ease;
}
.story-card:hover .story-card-media img { transform: scale(1.04); }
.story-card-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,0.28) 0%, transparent 42%, rgba(0,0,0,0.42) 100%);
}
.story-card-date {
  position: absolute;
  left: 12px;
  top: 10px;
  color: rgba(255,255,255,0.92);
  font-size: 10px;
  letter-spacing: 0.05em;
}
.story-card-body { padding: 14px 15px 16px; }
.story-card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
}
.story-card-subtitle {
  margin: 5px 0 0;
  color: color-mix(in srgb, var(--card-accent) 55%, var(--gallery-muted));
  font-size: 11px;
  line-height: 1.5;
}
.story-card-excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 10px 0 0;
  color: var(--gallery-muted);
  font-size: 11.5px;
  line-height: 1.75;
}
.story-card-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.story-tag {
  display: inline-flex;
  align-items: center;
  min-height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 10px;
}
.story-tag-mood {
  border: 1px solid color-mix(in srgb, var(--card-accent) 30%, transparent);
  color: var(--gallery-text);
  background: color-mix(in srgb, var(--card-accent) 12%, transparent);
}
.story-tag-visual {
  border: 1px solid var(--gallery-border);
  color: var(--gallery-muted);
}
.story-card-open {
  position: absolute;
  right: 13px;
  top: 12px;
  color: rgba(255,255,255,0.9);
  font-size: 15px;
  opacity: 0;
  transform: translate(-3px, 3px);
  transition: all 0.2s ease;
}
.story-card:hover .story-card-open { opacity: 1; transform: none; }

.story-card-enter-active, .story-card-leave-active { transition: opacity 0.2s ease, transform 0.2s ease; }
.story-card-enter-from, .story-card-leave-to { opacity: 0; transform: translateY(8px); }

.gallery-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 70px 0;
  color: var(--gallery-muted);
}
.gallery-empty p { margin: 0; font-size: 15px; color: var(--gallery-text); }
.gallery-empty span { font-size: 12px; }

.gallery-more {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  margin-top: 22px;
  border: 1px solid var(--gallery-border);
  border-radius: 12px;
  background: var(--gallery-surface);
  color: var(--gallery-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.gallery-more:hover { border-color: color-mix(in srgb, var(--story-accent) 45%, transparent); }
.gallery-more span { font-size: 11px; color: var(--gallery-muted); }

/* 详情抽屉：桌面居中卡片，窄屏贴底（还原原有外观） */
.story-detail-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10040;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  background: rgba(7, 9, 14, 0.66);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.story-detail {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(560px, 100%);
  max-height: min(860px, calc(100dvh - 48px));
  border: 1px solid rgba(255,255,255,0.16);
  border-radius: 22px;
  background: linear-gradient(150deg, #24252d, #14151b 65%);
  color: #f7f7fa;
  overflow: hidden;
  box-shadow: 0 30px 90px rgba(0,0,0,0.5);
}
.story-detail-close {
  position: absolute;
  z-index: 2;
  right: 14px;
  top: 14px;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255,255,255,0.16);
  border-radius: 10px;
  background: rgba(10,10,14,0.5);
  color: rgba(255,255,255,0.85);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.story-detail-hero {
  position: relative;
  flex: 0 0 auto;
  aspect-ratio: 16 / 9;
  background: color-mix(in srgb, var(--detail-accent) 30%, #14151b);
}
.story-detail-hero img { width: 100%; height: 100%; object-fit: cover; display: block; }
.story-detail-hero-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 30%, rgba(10,11,15,0.92) 100%);
}
.story-detail-hero-copy {
  position: absolute;
  left: 24px;
  right: 24px;
  bottom: 18px;
}
.story-detail-hero-copy time { font-size: 10px; color: rgba(255,255,255,0.6); letter-spacing: 0.06em; }
.story-detail-hero-copy h3 { margin: 7px 0 0; font-size: clamp(22px, 4vw, 30px); font-weight: 600; letter-spacing: -0.03em; }
.story-detail-hero-copy p { margin: 6px 0 0; font-size: 12px; color: color-mix(in srgb, var(--detail-accent) 55%, #ddd); }
.story-detail-body {
  padding: 22px 25px 26px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.story-detail-paragraph {
  margin: 0 0 15px;
  color: rgba(241,242,246,0.82);
  font-size: 13px;
  line-height: 2;
  text-indent: 2em;
}
.story-detail-visuals { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 6px; }
.story-detail-visuals .story-tag-visual {
  border-color: rgba(255,255,255,0.1);
  color: rgba(255,255,255,0.65);
  background: rgba(255,255,255,0.05);
}
.story-detail-open {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  margin-top: 20px;
  padding: 0 16px;
  border: 1px solid color-mix(in srgb, var(--detail-accent) 50%, rgba(255,255,255,0.2));
  border-radius: 10px;
  background: color-mix(in srgb, var(--detail-accent) 20%, rgba(255,255,255,0.05));
  color: #fff;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease;
}
.story-detail-open:hover { background: color-mix(in srgb, var(--detail-accent) 34%, rgba(255,255,255,0.08)); transform: translateY(-1px); }
.story-detail-note { margin: 16px 0 0; font-size: 10px; color: rgba(255,255,255,0.32); }

/*
 * 弹性入场 / 退场动画只在非触屏设备声明。
 * 原因同 AiStoryPanel：opacity 过渡加在遮罩 (.story-detail-backdrop) 本体上，
 * 淡入中间帧遮罩半透明，触屏端禁用了 blur 后底层首页会透出来形成「两层叠加」
 * 闪。触屏设备不声明这些动画，弹窗瞬间到位；桌面端动画完全不变。
 */
html:not(.is-touch-device) .story-detail-enter-active,
html:not(.is-touch-device) .story-detail-leave-active { transition: opacity 0.28s ease; }
html:not(.is-touch-device) .story-detail-enter-active .story-detail {
  transition: transform 0.46s cubic-bezier(0.18, 1.12, 0.32, 1), opacity 0.28s ease;
}
html:not(.is-touch-device) .story-detail-leave-active .story-detail {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.72, 0.18), opacity 0.24s ease;
}
html:not(.is-touch-device) .story-detail-enter-from,
html:not(.is-touch-device) .story-detail-leave-to { opacity: 0; }
html:not(.is-touch-device) .story-detail-enter-from .story-detail { opacity: 0; transform: translateY(28px) scale(0.96); }
html:not(.is-touch-device) .story-detail-leave-to .story-detail { opacity: 0; transform: translateY(18px) scale(0.98); }

@media (max-width: 1100px) {
  .story-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 820px) {
  .story-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .gallery-intro { padding: 22px 0 18px; }
  .gallery-stats { gap: 18px; }
  .gallery-stat strong { font-size: 22px; }
  .gallery-filter { padding: 14px; }
  .story-grid { grid-template-columns: 1fr; gap: 12px; }
  .story-card-media { aspect-ratio: 16 / 9; }
  .story-detail-backdrop {
    align-items: flex-end;
    padding: 0;
    /* 半透明底：入场动画已在源头去掉（触屏瞬间到位），不再有半透明中间帧闪屏。
       保留一点通透感；触屏无 blur 兜底，不透明度不宜过低，否则会清晰透出
       底层首页卡片。想要更透/更实，调这里第二个数值即可。 */
    background: rgba(9,10,14,.88);
  }
  .story-detail { width: 100%; max-height: 88dvh; border-radius: 20px 20px 0 0; border-bottom: 0; }
  /* 贴底抽屉从屏幕底部滑入：仅桌面声明动画，触屏端该过渡已不生效，无需位移初始态 */
  html:not(.is-touch-device) .story-detail-enter-from .story-detail,
  html:not(.is-touch-device) .story-detail-leave-to .story-detail { transform: translateY(100%); }
}

@media (prefers-reduced-motion: reduce) {
  .filter-chip, .story-card, .story-card-media img, .story-detail-open,
  .story-card-enter-active, .story-card-leave-active,
  .story-detail-enter-active, .story-detail-leave-active,
  .story-detail-enter-active .story-detail, .story-detail-leave-active .story-detail {
    transition: none;
  }
}
</style>
