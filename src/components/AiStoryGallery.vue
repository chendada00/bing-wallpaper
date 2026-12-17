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
      <div class="gallery-spinner" aria-hidden="true" />
      <p>正在汇聚散落的光影故事…</p>
      <span v-if="totalMonths">
        已读取 {{ loadedMonths }} / {{ totalMonths }} 个月
      </span>
    </div>

    <!-- 错误态 -->
    <div v-else-if="error && !stories.length" class="gallery-error" role="alert">
      <strong>故事加载失败</strong>
      <p>{{ error }}</p>
      <button type="button" @click="load">重新加载</button>
    </div>

    <template v-else>
      <!-- 情绪地图 -->
      <section v-if="moodEntries.length" class="gallery-section">
        <div class="gallery-section-head">
          <h3>情绪地图</h3>
          <span>点选情绪，筛选对应的故事</span>
        </div>
        <div class="mood-map-scroll">
          <div class="mood-map">
            <button
              v-for="entry in visibleMoods"
              :key="entry.name"
              type="button"
              class="mood-tile"
              :class="{ active: selectedMoods.includes(entry.name) }"
              :style="moodTileStyle(entry)"
              :aria-pressed="selectedMoods.includes(entry.name)"
              :title="`${entry.name} · ${entry.count} 篇`"
              @click="toggleMood(entry.name)"
            >
              <span class="mood-tile-name">{{ entry.name }}</span>
              <span class="mood-tile-count">{{ entry.count }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 筛选栏 -->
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
              @click.stop="monthOpen = !monthOpen"
            >
              <span class="month-select-label">月份</span>
              <span class="month-select-value">{{ selectedMonth || '全部' }}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <Transition name="month-pop">
              <div v-if="monthOpen" class="month-select-pop" role="listbox" aria-label="选择月份">
                <div class="month-select-scroll">
                  <button
                    type="button"
                    class="month-option"
                    :class="{ active: selectedMonth === '' }"
                    role="option"
                    :aria-selected="selectedMonth === ''"
                    @click="selectMonthValue('')"
                  >全部月份</button>
                  <button
                    v-for="m in monthOptions"
                    :key="m"
                    type="button"
                    class="month-option"
                    :class="{ active: selectedMonth === m }"
                    role="option"
                    :aria-selected="selectedMonth === m"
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
        </div>

        <div v-if="visualEntries.length" class="visual-block">
          <div class="visual-block-head">
            <h4>画面意象</h4>
            <span>点选意象，找到有相同细节的风景</span>
          </div>
          <div class="filter-tags-scroll">
            <div class="filter-tags">
              <button
                v-for="entry in visibleVisuals"
                :key="entry.name"
                type="button"
                class="filter-chip"
                :class="{ active: selectedVisuals.includes(entry.name) }"
                :aria-pressed="selectedVisuals.includes(entry.name)"
                :title="entry.name"
                @click="toggleVisual(entry.name)"
              >
                {{ entry.name }}
              </button>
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

    <!-- 故事详情抽屉：复用壁纸数据展示完整故事，并提供打开壁纸入口 -->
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
  cancel
} = useAiStoryGallery(props.dataBaseUrl)

const keyword = ref('')
const selectedMoods = ref([])
const selectedVisuals = ref([])
const selectedMonth = ref('')
const pageSize = ref(24)
const activeStory = ref(null)
const multiSelect = ref(false)
const monthOpen = ref(false)
const monthSelectRef = ref(null)

onMounted(() => {
  load()
  document.addEventListener('click', handleMonthOutsideClick)
})
onBeforeUnmount(() => {
  cancel()
  document.removeEventListener('click', handleMonthOutsideClick)
})

function handleMonthOutsideClick(event) {
  if (monthOpen.value && monthSelectRef.value &&
      !monthSelectRef.value.contains(event.target)) {
    monthOpen.value = false
  }
}

function selectMonthValue(value) {
  selectedMonth.value = value
  monthOpen.value = false
  pageSize.value = 24
}

function countEntries(getter) {
  const counter = new Map()
  const accentByKey = new Map()

  for (const story of stories.value) {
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

const moodEntries = computed(() => countEntries(story => story.mood))
const visualEntries = computed(() => countEntries(story => story.visualElements))

// 全部情绪 / 意象都渲染，由容器内部滚动承载，不再撑长整个页面。
const visibleMoods = computed(() => moodEntries.value)
const visibleVisuals = computed(() => visualEntries.value)

const monthOptions = computed(() =>
  Array.from(new Set(stories.value.map(story => story.date.slice(0, 7))))
    .sort()
    .reverse()
)

const hasFilter = computed(() =>
  Boolean(keyword.value.trim()) ||
  selectedMoods.value.length > 0 ||
  selectedVisuals.value.length > 0 ||
  selectedMonth.value !== ''
)

const filteredStories = computed(() => {
  const query = keyword.value.trim().toLowerCase()

  return stories.value.filter(story => {
    if (selectedMonth.value && !story.date.startsWith(selectedMonth.value)) return false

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

function moodTileStyle(entry) {
  const max = Math.max(moodEntries.value[0]?.count || 1, 1)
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
})

function clearFilters() {
  keyword.value = ''
  selectedMoods.value = []
  selectedVisuals.value = []
  selectedMonth.value = ''
  pageSize.value = 24
}

function openStory(story) {
  activeStory.value = story
}

function closeDetail() {
  activeStory.value = null
}

function openWallpaper() {
  if (!activeStory.value) return
  const date = activeStory.value.date
  closeDetail()
  emit('open', date)
}

watch([keyword, selectedMonth], () => {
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
  color: var(--gallery-muted);
  font-size: 13px;
  text-align: center;
}
.gallery-loading p, .gallery-error p { margin: 0; }
.gallery-loading span { font-size: 11px; opacity: 0.7; }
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
.gallery-spinner {
  width: 26px;
  height: 26px;
  border: 2px solid var(--gallery-border);
  border-top-color: var(--story-accent);
  border-radius: 50%;
  animation: gallery-spin 0.9s linear infinite;
}
@keyframes gallery-spin { to { transform: rotate(360deg); } }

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

/* 情绪地图：固定高度区域内部滚动，默认五行可见（滚动条样式在全局 style.css） */
.mood-map-scroll {
  position: relative;
  height: 250px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 2px 10px 6px 2px;
  -webkit-overflow-scrolling: touch;
}
.mood-map {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.mood-tile {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 16px;
  border: 1px solid color-mix(in srgb, var(--tile-accent) 26%, var(--gallery-border));
  border-radius: 12px;
  background: color-mix(in srgb, var(--tile-accent) var(--tile-strength), var(--gallery-surface));
  color: var(--gallery-text);
  font: inherit;
  font-size: var(--tile-size);
  font-weight: 500;
  cursor: pointer;
  overflow: hidden;
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}
.mood-tile::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--tile-accent);
  opacity: 0.75;
  transition: width 0.2s ease;
}
.mood-tile:hover { transform: translateY(-2px); }

/* 选中态：描边加粗 + 双层光晕 + 更浓底色 + 加粗文字，一眼可辨 */
.mood-tile.active {
  border: 2px solid var(--tile-accent);
  background: color-mix(in srgb, var(--tile-accent) 42%, var(--gallery-surface));
  font-weight: 700;
  color: var(--gallery-text);
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--tile-accent) 22%, transparent),
    0 6px 18px color-mix(in srgb, var(--tile-accent) 28%, transparent);
  transform: translateY(-1px);
  z-index: 2;
}
.mood-tile.active::before { width: 5px; opacity: 1; }
.mood-tile.active .mood-tile-count { color: var(--gallery-text); opacity: 0.8; }
/* 选中时右上角显示对勾 */
.mood-tile.active::after {
  content: '✓';
  position: absolute;
  top: -1px;
  right: 5px;
  font-size: 11px;
  font-weight: 700;
  color: var(--tile-accent);
}
.mood-tile-count {
  font-size: 10px;
  color: var(--gallery-muted);
  font-variant-numeric: tabular-nums;
}
.gallery-expand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  margin-top: 12px;
  padding: 0 12px;
  border: 1px solid var(--gallery-border);
  border-radius: 9px;
  background: transparent;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease;
}
.gallery-expand:hover {
  color: var(--gallery-text);
  border-color: color-mix(in srgb, var(--story-accent) 45%, transparent);
}
.filter-chip-more {
  border-style: dashed;
  color: var(--story-accent);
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

.visual-block { margin-top: 16px; }
.visual-block-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--gallery-border);
}
.visual-block-head h4 { margin: 0; font-size: 12px; font-weight: 600; }
.visual-block-head span { font-size: 11px; color: var(--gallery-muted); }
.filter-tags-scroll {
  height: 206px;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin-top: 10px;
  padding-right: 10px;
  -webkit-overflow-scrolling: touch;
}
.filter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.filter-chip {
  min-height: 27px;
  padding: 0 11px;
  border: 1px solid var(--gallery-border);
  border-radius: 999px;
  background: transparent;
  color: var(--gallery-muted);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.18s ease;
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

/* 详情抽屉 */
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

.story-detail-enter-active, .story-detail-leave-active { transition: opacity 0.2s ease; }
.story-detail-enter-active .story-detail, .story-detail-leave-active .story-detail { transition: transform 0.24s cubic-bezier(.2,.8,.2,1), opacity 0.2s ease; }
.story-detail-enter-from, .story-detail-leave-to { opacity: 0; }
.story-detail-enter-from .story-detail, .story-detail-leave-to .story-detail { opacity: 0; transform: translateY(12px) scale(0.985); }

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
  .story-detail-backdrop { align-items: flex-end; padding: 0; }
  .story-detail { width: 100%; max-height: 88dvh; border-radius: 20px 20px 0 0; border-bottom: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .mood-tile, .story-card, .story-card-media img, .story-detail-open,
  .story-card-enter-active, .story-card-leave-active,
  .story-detail-enter-active, .story-detail-leave-active,
  .story-detail-enter-active .story-detail, .story-detail-leave-active .story-detail {
    transition: none;
  }
  .gallery-spinner { animation: none; }
}
</style>
