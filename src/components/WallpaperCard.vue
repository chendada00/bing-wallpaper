<template>
  <article
    ref="cardElement"
    :id="`wallpaper-${item.date}`"
    class="wallpaper-card edge-glow-host"
    :class="{ 'is-visible': cardVisible }"
    :style="cardStyle"
    tabindex="0"
    role="group"
    :aria-label="`查看壁纸：${item.title || item.date}`"
    :aria-busy="loadState === 'loading'"
    @click="handleClick"
    @mouseenter="handleMouseEnter"
    @keydown.enter.self.prevent="handleKeyboardClick"
    @keydown.space.self.prevent="handleKeyboardClick"
  >
    <div class="card-image">
      <!-- Base64 模糊占位 -->
      <div
        class="card-placeholder"
        :class="{ loaded: imageLoaded }"
      />

      <!-- 真实图片 -->
      <img
        v-if="shouldLoad"
        :key="`${item.date}-${retryKey}`"
        class="wallpaper-image"
        :class="{ loaded: imageLoaded && cardVisible }"
        :src="item.preview || item.base64"
        :alt="item.title || item.copyright || item.date"
        loading="eager"
        decoding="async"
        @load="handleLoaded"
        @error="handleError"
      />

      <!-- 尚未进入加载队列 -->
      <div
        v-if="loadState === 'idle'"
        class="image-loading image-waiting"
        aria-label="等待加载"
      >
        <span class="waiting-dots">
          <i />
          <i />
          <i />
        </span>

        <span class="loading-label">
          等待加载
        </span>
      </div>

      <!-- 正在加载 -->
      <div
        v-else-if="loadState === 'loading'"
        class="image-loading"
        aria-label="正在加载"
      >
        <span class="loading-spinner" />

        <span class="loading-label">
          正在加载
        </span>
      </div>

      <!-- 加载失败 -->
      <div
        v-else-if="loadState === 'error'"
        class="image-error-state"
      >
        <span class="error-label">
          图片加载失败
        </span>

        <button
          class="retry-button"
          type="button"
          aria-label="重新加载图片"
          title="重新加载"
          @click.stop="handleRetry"
        >
          ↻
        </button>
      </div>

      <!-- 图片遮罩 -->
      <div class="image-mask" />


      <!-- 今日更新标记：只有日期等于设备当天的壁纸才会显示 -->
      <div
        v-if="isLatest"
        class="latest-badge"
        :class="{ 'has-top-badge': topBadgeVisible }"
        :style="todayBadgeStyle"
        aria-label="今日更新"
      >
        <span class="latest-badge-dot" aria-hidden="true" />
        今日更新
      </div>


      <!-- 顶部信息 -->
      <div class="card-top">
        <span
          class="date-badge"
          :title="calendarInfo?.fullText || ''"
        >
          <span class="date-badge-solar">
            {{ formatDate(item.date) }}
          </span>

          <span
            v-if="calendarInfo"
            class="date-badge-lunar"
          >
            {{ calendarInfo.lunarText }}
            <span
              class="date-badge-weekday"
              :class="{ 'is-new-year': calendarInfo.isLunarNewYear }"
            >
              · {{ calendarInfo.weekday }}
            </span>
          </span>

        </span>
      </div>

      <!-- 右上角统一徽标：分辨率档位与节气/节日合并，深烟熏玻璃 + 主色顶光 -->
      <div
        v-if="topBadgeVisible"
        class="card-top-badge"
        :style="todayBadgeStyle"
        :title="topBadgeTitle"
      >
        <span
          v-if="resolutionInfo"
          class="card-top-badge-tier"
        >
          {{ resolutionInfo.tier }}
        </span>

        <template v-if="calendarInfo?.festivalBadge">
          <span
            v-if="resolutionInfo"
            class="card-top-badge-sep"
            aria-hidden="true"
          />

          <span class="card-top-badge-festival">
            {{ calendarInfo.festivalBadge }}
          </span>
        </template>
      </div>

      <!-- 顶部居中：鼠标悬停时出现的设为壁纸入口 -->
      <div
        v-if="wallpaperSupported"
        class="card-wallpaper-anchor"
      >
        <button
          type="button"
          class="card-wallpaper-button"
          :class="{ 'is-applied': wallpaperApplied }"
          :aria-label="`把这张壁纸设为桌面壁纸`"
          :title="wallpaperTitle"
          :disabled="wallpaperChecking"
          @click.stop.prevent="applyWallpaper"
        >
          <svg
            v-if="wallpaperChecking"
            class="card-wallpaper-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 2.4" />
          </svg>

          <svg
            v-else-if="wallpaperApplied"
            class="card-wallpaper-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="M3.5 8.4 6.6 11.4 12.6 4.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>

          <svg
            v-else
            class="card-wallpaper-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2.25" y="3" width="11.5" height="8" rx="1.5" stroke="currentColor" stroke-width="1.25" />
            <path d="M4.4 9.2 6.7 6.9 8.4 8.5 10.2 6.5 11.8 9.2" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M6 13h4" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
          </svg>

          <span class="card-wallpaper-label">
            {{ wallpaperButtonLabel }}
          </span>
        </button>

        <span
          v-if="wallpaperHintVisible"
          class="card-wallpaper-hint"
        >
          没生效？点右下角插件下载重新安装即可
        </span>
      </div>

      <!-- 底部信息 -->
      <div class="card-content">
        <div class="card-title-row">
          <div class="card-title">
            {{ item.title || 'Bing Wallpaper' }}
          </div>

          <AiStoryPanel
            v-if="hasAiStory"
            :item="item"
            :accent-color="accentColor"
            variant="card"
          />
        </div>
        <div
          v-if="colorFingerprint.length"
          class="color-fingerprint"
          aria-label="图片色彩指纹"
        >
          <button
            v-for="(cell, index) in colorFingerprint"
            :key="index"
            type="button"
            class="color-fingerprint-cell"
            :class="{
              active: hoveredFingerprintIndex === index
            }"
            :style="{
              '--fingerprint-color': cell.color,
              '--fingerprint-opacity': cell.opacity
            }"
            :aria-label="cell.description"
            @mouseenter="hoveredFingerprintIndex = index"
            @mouseleave="hoveredFingerprintIndex = -1"
            @focus="hoveredFingerprintIndex = index"
            @blur="hoveredFingerprintIndex = -1"
            @click.stop
          />
        </div>

        <div
          v-if="hoveredFingerprintCell"
          class="color-fingerprint-info"
        >
          <span
            class="color-fingerprint-info-color"
            :style="{
              backgroundColor: hoveredFingerprintCell.color
            }"
          />

          <span class="color-fingerprint-info-main">
            {{ hoveredFingerprintCell.hueName }}
            ·
            {{ hoveredFingerprintCell.hueRange }}
          </span>

          <span class="color-fingerprint-info-total">
            {{ hoveredFingerprintCell.percentage }}%
          </span>

          <span class="color-fingerprint-info-detail">
            低 {{ hoveredFingerprintCell.saturationPercentages[0] }}%
            ·
            中 {{ hoveredFingerprintCell.saturationPercentages[1] }}%
            ·
            高 {{ hoveredFingerprintCell.saturationPercentages[2] }}%
          </span>
        </div>
        <div class="card-description">
          {{ item.copyright || '' }}
        </div>

      </div>

      <!-- 屏幕阅读器状态 -->
      <span class="sr-only" aria-live="polite">
        {{ statusText }}
      </span>
    </div>

    <!-- 未安装 / 情况不明时的引导 -->
    <WallpaperTargetDialog
      :visible="wallpaperTargetDialogVisible"
      :platform="getDesktopPlatform()"
      :busy="wallpaperChecking"
      @select="applyWallpaperTarget"
      @close="wallpaperTargetDialogVisible = false"
    />
    <WallpaperGuideModal
      :visible="guideVisible"
      :mode="guideMode"
      :show-apply="true"
      @close="closeGuide"
      @apply="applyWallpaperFromGuide"
    />
  </article>
</template>

<script setup>
import {
  computed,
  ref,
  watch,
  onMounted,
  onBeforeUnmount
} from 'vue'
import AiStoryPanel from './AiStoryPanel.vue'
import WallpaperGuideModal from './WallpaperGuideModal.vue'
import WallpaperTargetDialog from './WallpaperTargetDialog.vue'
import { useOverlayHistory } from '../composables/useOverlayHistory'

import { getCalendarInfo } from '../utils/calendar'
import { getResolutionInfo } from '../utils/resolution'

import {
  applyWallpaperNow,
  applyWallpaperWithDetection,
  canSetDesktopWallpaper,
  getDesktopPlatform
} from '../utils/wallpaper'

const props = defineProps({
  isLatest: {
    type: Boolean,
    default: false
  },
  item: {
    type: Object,
    required: true
  },

  shouldLoad: {
    type: Boolean,
    default: false
  },

  loadState: {
    type: String,
    default: 'idle'
  },

  retryKey: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits([
  'click',
  'image-loaded',
  'image-error',
  'retry-image',
  'mouseenter'
])

const imageLoaded = ref(false)

// ================================
// 桌面壁纸
//
// 通过 bingwp:// 协议交给本机安装的壁纸助手，桌面端才显示按钮。
//
// 浏览器查不到「协议有没有注册」，而且没装时调协议会弹出系统的
// 「去 Microsoft Store 找应用」窗口。所以不再静默探测：
// 有「已安装」证据就直接调起，没有就先弹引导让用户自己确认。
// ================================

const wallpaperSupported = canSetDesktopWallpaper()

const wallpaperApplied = ref(false)

// 正在探测 / 正在设置，防止连点重复弹窗
const wallpaperChecking = ref(false)

// 设置位置选择弹窗
const wallpaperTargetDialogVisible = ref(false)

// 引导安装后沿用用户选择的位置与显示器
const pendingWallpaperTarget = ref('home')
const pendingWallpaperMonitor = ref(undefined)

// 未安装助手时的引导弹窗
const guideVisible = ref(false)
const guideOverlay = useOverlayHistory('card-guide', () => {
  guideVisible.value = false
})

const guideMode = ref('install')

// 「已设置」之后在顶部按钮下方留一行兜底提示，几秒后自己收起
const wallpaperHintVisible = ref(false)

let wallpaperTimer = null

let wallpaperHintTimer = null

const platformLabel = computed(() => {
  return getDesktopPlatform() === 'macos' ? 'macOS' : 'Windows'
})

const wallpaperTitle = computed(() => {
  if (wallpaperChecking.value) {
    return '正在设置…'
  }

  if (wallpaperApplied.value) {
    return '已设为壁纸'
  }

  return `设为桌面壁纸（需要安装 ${platformLabel.value} 版壁纸助手）`
})

const wallpaperButtonLabel = computed(() => {
  if (wallpaperChecking.value) return '设置中'
  return wallpaperApplied.value ? '已设置' : '设为壁纸'
})

function applyWallpaper() {
  if (wallpaperChecking.value) {
    return
  }

  pendingWallpaperTarget.value = 'home'
  pendingWallpaperMonitor.value = undefined
  wallpaperTargetDialogVisible.value = true
}

async function applyWallpaperTarget(target, monitor) {
  if (wallpaperChecking.value) {
    return
  }

  pendingWallpaperTarget.value = target
  pendingWallpaperMonitor.value = monitor
  wallpaperTargetDialogVisible.value = false
  wallpaperChecking.value = true

  let result = 'error'

  try {
    result = await applyWallpaperWithDetection(
      props.item,
      target,
      monitor
    )
  } finally {
    wallpaperChecking.value = false
  }

  // 装过（本页确认过或这台浏览器装过）直接调起，一次点击生效
  if (result === 'applied') {
    markApplied()
    return
  }

  // 只有「这台浏览器从没装过」才弹引导，不悄悄调协议 ——
  // 没装时那一下就会把浏览器的「去 Microsoft Store 找应用」弹窗顶出来。
  openWallpaperGuide()
}

/**
 * 打开安装引导。
 *
 * 引导里会多给一个「已装过，直接设置壁纸」入口，
 * 装过但本页还没确认过的用户点一下就能直接生效。
 */
function openWallpaperGuide() {
  guideMode.value = 'install'
  guideVisible.value = true
  guideOverlay.open()
}

/**
 * 用户在引导里点了「已装过，直接设置壁纸」：这时才真正调起协议。
 */
function applyWallpaperFromGuide() {
  guideOverlay.reset()
  guideVisible.value = false

  const result = applyWallpaperNow(
    props.item,
    pendingWallpaperTarget.value,
    pendingWallpaperMonitor.value
  )

  if (result === 'applied') {
    markApplied()
  }
}

/**
 * 关掉引导。
 *
 * 只收起弹窗，不动「装过没有」的结论：用户很可能只是先看一眼，
 * 或者正在这个弹窗里下载安装包。反复清结论会让装好的人再被问一遍。
 */
function closeGuide() {
  guideOverlay.close()
}

function markApplied() {
  wallpaperApplied.value = true

  if (wallpaperTimer) {
    clearTimeout(wallpaperTimer)
  }

  wallpaperTimer = window.setTimeout(() => {
    wallpaperApplied.value = false
    wallpaperTimer = null
  }, 4000)

  // 底部兜底提示留久一点，够看完再收
  wallpaperHintVisible.value = true

  if (wallpaperHintTimer) {
    clearTimeout(wallpaperHintTimer)
  }

  wallpaperHintTimer = window.setTimeout(() => {
    wallpaperHintVisible.value = false
    wallpaperHintTimer = null
  }, 12000)
}

// ================================
// Card Viewport Entrance Animation
// ================================

const cardElement = ref(null)

/*
 * 触屏统一判定：优先读 main.js 写在 <html> 上的 class，
 * 与 CSS 使用同一个来源，避免 JS 认为自己是触屏、CSS 却还在跑
 * 桌面那一套滤镜动画——上一轮移动端闪烁正是这种不一致。
 * 平板外接鼠标时媒体查询会返回 hover: hover，所以 class 才是准的。
 */
const isTouchDevice =
  typeof document !== 'undefined' &&
  (document.documentElement.classList.contains('is-touch-device') ||
    window.matchMedia?.('(hover: none), (pointer: coarse)').matches)

// 触屏设备不做「进入视口才揭幕」，也不等图片揭幕动画，加载完即可稳定显示
const cardVisible = ref(Boolean(isTouchDevice))

let cardObserver = null

onMounted(() => {
  // 触屏设备直接显示：快速滑动时 IntersectionObserver 来不及回调，
  // 卡片会停在 opacity:0 的深色占位状态。
  if (isTouchDevice) {
    cardVisible.value = true
    return
  }

  // 兼容不支持 IntersectionObserver 的浏览器
  if (!('IntersectionObserver' in window)) {
    cardVisible.value = true
    return
  }

  cardObserver = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue
        }

        // 卡片进入视口，触发动画
        cardVisible.value = true

        // 只触发一次，之后不再监听
        cardObserver?.unobserve(entry.target)
      }
    },
    {
      root: null,

      // 卡片进入视口一定比例后开始动画
      threshold: 0.08,

      // 提前一点触发，避免快速滚动时卡片还是透明的
      rootMargin: '200px 0px 200px 0px'
    }
  )

  if (cardElement.value) {
    cardObserver.observe(cardElement.value)
  }
})

onBeforeUnmount(() => {
  cardObserver?.disconnect()
  cardObserver = null

  if (wallpaperTimer) {
    clearTimeout(wallpaperTimer)
    wallpaperTimer = null
  }

  if (wallpaperHintTimer) {
    clearTimeout(wallpaperHintTimer)
    wallpaperHintTimer = null
  }
})

const HUE_DEFINITIONS = [
  {
    name: '红',
    range: '0°–30°',
    degrees: 0
  },
  {
    name: '橙',
    range: '30°–60°',
    degrees: 30
  },
  {
    name: '黄',
    range: '60°–90°',
    degrees: 60
  },
  {
    name: '黄绿',
    range: '90°–120°',
    degrees: 90
  },
  {
    name: '绿',
    range: '120°–150°',
    degrees: 120
  },
  {
    name: '青绿',
    range: '150°–180°',
    degrees: 150
  },
  {
    name: '青',
    range: '180°–210°',
    degrees: 180
  },
  {
    name: '蓝',
    range: '210°–240°',
    degrees: 210
  },
  {
    name: '蓝紫',
    range: '240°–270°',
    degrees: 240
  },
  {
    name: '紫',
    range: '270°–300°',
    degrees: 270
  },
  {
    name: '品红',
    range: '300°–330°',
    degrees: 300
  },
  {
    name: '玫红',
    range: '330°–360°',
    degrees: 330
  }
]

const SATURATION_NAMES = [
  '低饱和度',
  '中饱和度',
  '高饱和度'
]

const SATURATION_VALUES = [
  25,
  60,
  90
]

const VALUE_VALUES = [
  35,
  65,
  92
]

const colorFingerprint = computed(() => {
  const histogram = props.item?.colorHistogram

  if (
    !histogram ||
    histogram.version !== 1 ||
    !Array.isArray(histogram.bins) ||
    histogram.bins.length !== 108
  ) {
    return []
  }

  const bins = histogram.bins.map(
    value => Number(value) || 0
  )

  const total = bins.reduce(
    (sum, value) => sum + value,
    0
  )

  if (total <= 0) {
    return []
  }

  const cells = []

  /*
   * 首页只展示 12 个 Hue。
   *
   * 每个 Hue：
   * 12 × 3 × 3
   *      ↓
   * 1 个色块
   *
   * 也就是说：
   *
   * 108 个原始 bin
   *        ↓
   * 12 个首页色块
   */
  for (let hue = 0; hue < 12; hue += 1) {
    let totalWeight = 0

    const saturationWeights = [
      0,
      0,
      0
    ]

    let saturationWeightedSum = 0
    let valueWeightedSum = 0

    for (let saturation = 0; saturation < 3; saturation += 1) {
      for (let value = 0; value < 3; value += 1) {
        const index =
          hue * 9 +
          saturation * 3 +
          value

        const weight = bins[index]

        totalWeight += weight

        saturationWeights[saturation] += weight

        saturationWeightedSum +=
          weight * SATURATION_VALUES[saturation]

        valueWeightedSum +=
          weight * VALUE_VALUES[value]
      }
    }

    const percentage =
      totalWeight / total * 100

    const averageSaturation =
      totalWeight > 0
        ? saturationWeightedSum / totalWeight
        : 60

    const averageValue =
      totalWeight > 0
        ? valueWeightedSum / totalWeight
        : 65

    const hueInfo =
      HUE_DEFINITIONS[hue]

    const saturationPercentages =
      saturationWeights.map(weight => {
        return (
          weight / total * 100
        ).toFixed(1)
      })

    cells.push({
      color: `hsl(
        ${hueInfo.degrees}
        ${Math.round(averageSaturation)}%
        ${Math.round(averageValue)}%
      )`,

      weight: totalWeight,

      percentage:
        percentage.toFixed(1),

      opacity:
        totalWeight > 0
          ? 0.28 + (
              percentage / 100
            ) * 0.72
          : 0.08,

      hueName: hueInfo.name,

      hueRange: hueInfo.range,

      saturationPercentages,

      description:
        `${hueInfo.name} · ` +
        `${hueInfo.range} · ` +
        `占整张图片 ${percentage.toFixed(1)}%`
    })
  }

  return cells
})

const hoveredFingerprintIndex = ref(-1)

const hoveredFingerprintCell = computed(() => {
  if (hoveredFingerprintIndex.value < 0) {
    return null
  }

  return (
    colorFingerprint.value[
      hoveredFingerprintIndex.value
    ] || null
  )
})

const accentColor = computed(() => {
  const color = props.item?.color || {}

  return (
    color.Vibrant ||
    color.LightVibrant ||
    color.Muted ||
    color.DarkVibrant ||
    color.LightMuted ||
    color.DarkMuted ||
    ''
  )
})

/*
 * 「今日更新」角标跟随这张图的主色调，但必须一眼看得清。
 *
 * 关键：文字和玻璃底不能同色相。之前文字用高饱和主色，和同样带主色的
 * 玻璃底糊在一起发虚。现在文字去饱和 —— 往中性深/浅色混合，只留一点
 * 主色倾向，把对比真正拉开；主色调交给玻璃底 tint 去呼应。
 *   - 浅色主题：近黑深字 + 偏白的浅色玻璃底
 *   - 暗色主题：近白浅字 + 偏黑的深色玻璃底
 */
const todayBadgeStyle = computed(() => {
  const hex = accentColor.value

  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    return {}
  }

  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)

  return {
    '--badge-accent': hex,
    '--badge-accent-soft': `rgba(${r}, ${g}, ${b}, 0.62)`
  }
})

const hasAiStory = computed(() => {
  const story = props.item?.aiStory?.story
  return typeof story === 'string' && story.trim().length > 0
})

const cardStyle = computed(() => {
  const style = {}
  const base64 = props.item?.base64

  if (base64) {
    style['--placeholder-image'] = `url("${base64}")`
  }

  if (accentColor.value) {
    style['--accent-color'] = accentColor.value
  }

  return style
})

const statusText = computed(() => {
  const statusMap = {
    idle: '图片等待加载',
    loading: '图片正在加载',
    loaded: '图片加载完成',
    error: '图片加载失败'
  }

  return statusMap[props.loadState] || ''
})

function handleClick() {
  emit('click', props.item)
}

function handleMouseEnter() {
  emit('mouseenter', props.item)
}

function handleKeyboardClick() {
  emit('click', props.item)
}

function handleLoaded() {
  imageLoaded.value = true

  // 触屏兜底：图片既然已经加载，就不要再等 IntersectionObserver，
  // 否则快速上滑时卡片仍是 opacity:0 + 深色底，看起来就是黑屏。
  if (isTouchDevice) {
    cardVisible.value = true
    cardObserver?.disconnect()
  }

  emit('image-loaded', props.item.date)
}

function handleError() {
  imageLoaded.value = false

  emit('image-error', props.item.date)
}

function handleRetry() {
  imageLoaded.value = false

  emit('retry-image', props.item.date)
}

function formatDate(date) {
  if (!date) {
    return ''
  }

  const parts = date.split('-')

  if (parts.length !== 3) {
    return date
  }

  return `${parts[0]}.${parts[1]}.${parts[2]}`
}

/* 卡片左上角徽标的农历/节日信息，随 item.date 变化 */
const calendarInfo = computed(() => {
  return getCalendarInfo(props.item?.date)
})

/* 右上角统一徽标：只显示分辨率档位（4K / 2K…），与节气、节日合并 */
const resolutionInfo = computed(() => getResolutionInfo(props.item))

const topBadgeVisible = computed(() => {
  return Boolean(
    resolutionInfo.value ||
    calendarInfo.value?.festivalBadge
  )
})

const topBadgeTitle = computed(() => {
  const parts = []

  if (resolutionInfo.value) {
    parts.push(resolutionInfo.value.title)
  }

  if (calendarInfo.value?.fullText) {
    parts.push(calendarInfo.value.fullText)
  }

  return parts.join(' · ')
})

// 重新加载时先恢复占位图状态
watch(
  () => props.retryKey,
  () => {
    imageLoaded.value = false
  }
)
</script>

<style scoped>
/* 卡片在列表中的渲染优化（由全局 style.css 迁入） */

/* V1 渲染优化只对桌面细指针生效。
   触屏设备上快速滚动时，content-visibility 会让离屏卡片跳过绘制，
   即使图片早已加载，也会先显示卡片底色（深色下就是黑块），停稳才补画。 */
@media (hover: hover) and (pointer: fine) {
  .wallpaper-card {
    content-visibility: auto;
    contain-intrinsic-size: auto 220px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .wallpaper-card {
    transition: none;
  }

  .wallpaper-card:hover {
    transform: none;
    box-shadow: none;
  }
}

.wallpaper-card {
  scroll-margin-top: 110px;

  --accent-color: #ffffff;

  /* 卡片上的所有浮层统一使用同一套「深烟熏玻璃」材质 */
  --hud-radius: 8px;
  --hud-surface: linear-gradient(
    145deg,
    rgba(24, 28, 36, 0.56) 0%,
    rgba(9, 11, 15, 0.44) 100%
  );
  --hud-surface-solid: linear-gradient(
    145deg,
    rgba(18, 22, 29, 0.78) 0%,
    rgba(8, 10, 14, 0.72) 100%
  );
  --hud-border: rgba(255, 255, 255, 0.16);
  --hud-shadow:
    0 8px 24px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 0 -1px 0 rgba(0, 0, 0, 0.14);

  position: relative;

  min-width: 0;

  /*
   * Bing 原图本身就是 16:9，
   * 让图片主体尽可能完整地展示。
   */
  aspect-ratio: 16 / 9;

  cursor: pointer;

  border-radius: 17px;

  overflow: hidden;

  background: #111;

  box-shadow: none;

  /* 卡片进入视口之前 */
  opacity: 0;

  translate: 0 28px;

  transition:
    opacity 0.75s cubic-bezier(.22, 1, .36, 1),
    translate 0.75s cubic-bezier(.22, 1, .36, 1),
    transform 0.45s cubic-bezier(.2, .8, .2, 1),
    box-shadow 0.45s ease;
}

/* 卡片进入视口后 */
.wallpaper-card.is-visible {
  opacity: 1;

  translate: 0 0;
}


/* 主色调只做很轻的视觉强调 */

.wallpaper-card::after {
  content: "";

  position: absolute;

  left: 12%;
  right: 12%;
  bottom: -30px;

  height: 60px;

  background: var(--accent-color);

  opacity: 0;

  filter: blur(28px);

  pointer-events: none;

  transition: opacity 0.45s ease;
}

.wallpaper-card:hover {
  transform: translateY(-4px);
}

/* 卡片边缘发光：柔和的主色调辉光 + 呼吸动画，深浅色模式通用。
   用 (hover: hover) and (pointer: fine) 判定，与 hero 一致：
   有鼠标的触屏笔记本也能看到，纯触屏则不触发、不粘滞。 */
@media (hover: hover) and (pointer: fine) {
  .wallpaper-card:hover {
    --glow-color: var(--accent-color);
    /* 静态辉光 = 呼吸动画 0% 帧，配合 transition 平滑淡入；
       延迟一个过渡周期后再启动呼吸，进出都不生硬 */
    box-shadow:
      0 0 8px 1px color-mix(in srgb, var(--accent-color) 30%, transparent),
      0 0 20px 3px color-mix(in srgb, var(--accent-color) 16%, transparent),
      0 0 36px 5px color-mix(in srgb, var(--accent-color) 8%, transparent);
    animation: edge-glow-breathe 2.8s ease-in-out 0.45s infinite;
  }
}

.wallpaper-card:hover::after {
  opacity: 0.22;
}


/* ================================
   Image
================================ */

.card-image {
  position: relative;

  width: 100%;
  height: 100%;

  overflow: hidden;
}


/* Base64 模糊占位 */

.card-placeholder {
  position: absolute;

  inset: 0;

  background-image: var(--placeholder-image);

  background-size: cover;

  background-position: center;

  filter: blur(18px);

  transform: scale(1.12);

  opacity: 1;

  transition:
    opacity 0.6s ease;
}

.card-placeholder.loaded {
  opacity: 0;
}


/* ================================
   Wallpaper Image Reveal
================================ */

.wallpaper-image {
  position: absolute;

  inset: 0;

  width: 100%;
  height: 100%;

  object-fit: cover;

  opacity: 0;

  transform: scale(1.08);

  filter: blur(10px);

  transition:
    opacity 0.85s cubic-bezier(.22, 1, .36, 1),
    transform 1.1s cubic-bezier(.22, 1, .36, 1),
    filter 0.85s cubic-bezier(.22, 1, .36, 1);
}

/* 图片加载完成且卡片进入视口 */
.wallpaper-image.loaded {
  opacity: 1;

  transform: scale(1);

  filter: blur(0);
}


/* ================================
   Touch Device: 去掉揭幕滤镜
   ================================
   移动端快速滑动时，多张卡片会同时做 blur(10px)→0、scale(1.08)→1，
   占位层还挂着一个 blur(18px) 的滤镜。解码 + 滤镜 + 合成挤在同一帧，
   GPU 直接打满，表现就是闪一下又掉帧。

   触屏直接跳过这套效果：图片插入即可见，占位保留清晰缩略图。
   桌面端的渐显、模糊、缩放动画完全不动。
*/
html.is-touch-device .wallpaper-card {
  opacity: 1;

  translate: 0 0;

  transition: none;
}

html.is-touch-device .wallpaper-card::after {
  display: none;
}

html.is-touch-device .card-placeholder {
  filter: none;

  transform: none;

  transition: opacity 0.2s ease;
}

/*
 * 图片仍然会揭幕，但只做极短的透明度淡入。
 * opacity 走合成器，开销远小于 blur / scale，不会把滚动拖回卡顿；
 * 完全不淡入时高清图会「啪」地出现，观感太生硬。
 */
html.is-touch-device .wallpaper-image {
  opacity: 0;

  transform: none;

  filter: none;

  transition: opacity 0.22s ease;
}

html.is-touch-device .wallpaper-image.loaded {
  opacity: 1;

  transform: none;

  filter: none;
}

/* 触屏 :hover 会粘滞：手指离开后效果仍留在卡片上，既占合成层又影响观感。
   发光已由 @media (hover: hover) and (pointer: fine) 判定，此处只需禁用位移/缩放。 */
html.is-touch-device .wallpaper-card:hover {
  transform: none;
}

html.is-touch-device .wallpaper-card:hover .wallpaper-image {
  transform: none;

  filter: none;
}

html.is-touch-device .wallpaper-card:hover .image-mask {
  opacity: 0.72;
}

html.is-touch-device .wallpaper-card:hover .date-badge {
  transform: none;
}

/* 每张卡一个 backdrop-filter，滚动时会各自重新采样身后背景，
   一屏十几张叠起来开销很明显；触屏换成等价的半透明实色。 */
html.is-touch-device .date-badge {
  backdrop-filter: none;

  -webkit-backdrop-filter: none;

  background: rgba(0, 0, 0, 0.42);
}


/*
 * Hover 时轻微放大，
 * 不要过度裁剪图片主体。
 */

.wallpaper-card:hover .wallpaper-image {
  transform: scale(1.045);

  filter: brightness(1.045);
}


/* ================================
   Image Mask
================================ */

.image-mask {
  position: absolute;

  inset: 0;

  background:
    linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0.02) 0%,
      rgba(0, 0, 0, 0.01) 38%,
      rgba(0, 0, 0, 0.78) 100%
    );

  opacity: 0.72;

  transition:
    opacity 0.45s ease;
}

.wallpaper-card:hover .image-mask {
  opacity: 0.9;
}


/* ================================
   Top
================================ */

.card-top {
  position: absolute;

  top: 14px;
  left: 14px;
  right: 14px;

  display: flex;
  align-items: center;
  justify-content: space-between;

  z-index: 3;
}

.date-badge {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;

  padding: 6px 10px;

  border-radius: var(--hud-radius);

  color: #fff;

  background: var(--hud-surface);

  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);

  border: 1px solid var(--hud-border);
  box-shadow: var(--hud-shadow);

  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);

  font-size: 11px;
  font-weight: 600;

  letter-spacing: 0.02em;

  transition:
    background 0.3s ease,
    border-color 0.3s ease;
}

.date-badge-solar {
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;
}

.date-badge-lunar {
  font-size: 9.5px;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.74);
  line-height: 1.35;
}

/* 星期默认降为淡色小字，春节当天才强调 */
.date-badge-weekday {
  color: rgba(255, 255, 255, 0.46);
  font-weight: 400;
}

.date-badge-weekday.is-new-year {
  color: #fff;
  font-weight: 700;
}

/*
 * 右上角统一徽标：分辨率档位（4K / 2K…）+ 节气/节日。
 * 与左上角日期、顶部按钮共用深烟熏玻璃，主色只做顶缘一道 1px 高光；
 * 用字重与明度区分主次信息，不再堆彩色圆点。
 */
.card-top-badge {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 6;

  display: inline-flex;
  align-items: center;
  gap: 8px;

  min-height: 26px;
  max-width: calc(100% - 90px);

  padding: 0 11px;
  box-sizing: border-box;

  color: #fff;

  background: var(--hud-surface);

  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);

  border: 1px solid var(--hud-border);
  border-radius: var(--hud-radius);

  box-shadow: var(--hud-shadow);

  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);

  font-size: 10.5px;
  line-height: 1;

  white-space: nowrap;
  overflow: hidden;

  pointer-events: none;
}

.card-top-badge::before {
  content: '';

  position: absolute;

  top: 0;
  left: 18%;
  right: 18%;

  height: 1px;

  background: linear-gradient(
    90deg,
    transparent,
    var(--badge-accent, rgba(255, 255, 255, 0.65)),
    transparent
  );

  opacity: 0.72;
}

.card-top-badge-tier {
  flex: 0 0 auto;

  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.09em;
  font-variant-numeric: tabular-nums;
}

.card-top-badge-sep {
  width: 1px;
  height: 10px;
  flex: 0 0 1px;

  background: linear-gradient(
    to bottom,
    transparent,
    rgba(255, 255, 255, 0.34),
    transparent
  );
}

.card-top-badge-festival {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.78);

  overflow: hidden;
  text-overflow: ellipsis;
}

/* 右上角有统一徽标时，「今日更新」下移一行，两者不打架 */
.latest-badge.has-top-badge {
  top: 46px;
}

.wallpaper-card:hover .date-badge {
  background: var(--hud-surface-solid);

  border-color: color-mix(
    in srgb,
    var(--accent-color) 42%,
    rgba(255, 255, 255, 0.16)
  );
}


/* ================================
   Content
================================ */

.card-content {
  position: absolute;

  left: 17px;
  right: 17px;
  bottom: 16px;

  z-index: 3;

  color: #fff;
}

.card-title {
  font-size: 17px;
  font-weight: 650;

  line-height: 1.35;

  overflow: hidden;

  text-overflow: ellipsis;

  white-space: nowrap;

  text-shadow:
    0 2px 8px rgba(0, 0, 0, 0.35);
}

.card-description {
  margin-top: 5px;

  font-size: 11px;

  line-height: 1.5;

  color: rgba(255, 255, 255, 0.78);

  display: -webkit-box;

  -webkit-line-clamp: 1;

  -webkit-box-orient: vertical;

  overflow: hidden;

  opacity: 0.9;
}


/* ================================
   顶部居中的「设为壁纸」入口
================================ */

/*
 * 与原先底部按钮行一样只在鼠标 hover 卡片时出现；
 * 点击图片本身就是打开高清查看器，所以底部不再重复放「查看高清」。
 */
.card-wallpaper-anchor {
  position: absolute;

  top: 13px;
  left: 50%;
  z-index: 6;

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;

  transform: translate(-50%, -6px);

  opacity: 0;

  pointer-events: none;

  transition:
    opacity 0.3s ease,
    transform 0.38s cubic-bezier(.22, 1, .36, 1);
}

.wallpaper-card:hover .card-wallpaper-anchor {
  opacity: 1;

  transform: translate(-50%, 0);

  pointer-events: auto;
}

/* 设置后的兜底提示，挂在按钮下方，几秒后自动收起 */
.card-wallpaper-hint {
  padding: 4px 9px;

  border-radius: 6px;

  color: rgba(255, 255, 255, 0.86);

  background: rgba(10, 12, 16, 0.66);

  font-size: 10px;
  font-weight: 500;
  line-height: 1.4;

  white-space: nowrap;

  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
}


/* ================================
   Loading
================================ */

.image-loading {
  position: absolute;

  inset: 0;

  display: flex;

  align-items: center;
  justify-content: center;

  z-index: 2;
}

.loading-spinner {
  width: 22px;
  height: 22px;

  border: 2px solid rgba(255, 255, 255, 0.25);

  border-top-color: rgba(255, 255, 255, 0.95);

  border-radius: 50%;

  animation:
    spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}


/* ================================
   Mobile
================================ */

/* 窄屏仅做尺寸适配；展示逻辑（标题/色彩/作者常显、按钮行 hover 显隐）与宽屏同一套 */
@media (max-width: 700px) {
  .wallpaper-card {
    border-radius: 14px;

    box-shadow:
      0 6px 20px rgba(0, 0, 0, 0.08);
  }

  .card-title {
    font-size: 15px;
  }

  .card-description {
    font-size: 11px;
  }
}
/* 键盘聚焦 */
.wallpaper-card:focus-visible {
  outline: 3px solid var(--accent-color);
  outline-offset: 4px;
}

/* 加载文字 */
.loading-label,
.error-label {
  margin-top: 10px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 12px;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.35);
}

/* 等待加载状态 */
.image-waiting {
  gap: 2px;
}

.waiting-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.waiting-dots i {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  animation: waiting-pulse 1.4s ease-in-out infinite;
}

.waiting-dots i:nth-child(2) {
  animation-delay: 0.2s;
}

.waiting-dots i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes waiting-pulse {
  0%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }

  50% {
    opacity: 1;
    transform: translateY(-4px);
  }
}

/* 加载失败 */
.image-error-state {
  position: absolute;
  inset: 0;
  z-index: 3;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  background: rgba(8, 10, 14, 0.2);
}

.retry-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  width: 34px;
  height: 34px;
  margin-top: 10px;

  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 50%;

  color: #fff;
  background: rgba(20, 24, 32, 0.8);

  font-size: 20px;
  cursor: pointer;

  transition:
    background 0.2s ease,
    transform 0.2s ease;
}

.retry-button:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: rotate(-30deg) scale(1.08);
}

.retry-button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

/* 隐藏但可被屏幕阅读器识别 */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
/* ================================
   Color Fingerprint
================================ */

.color-fingerprint {
  position: relative;

  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: stretch;

  width: 100%;
  height: 9px;

  margin: 10px 0 0;
  padding: 0;
  gap: 0;

  box-sizing: border-box;

  overflow: visible;

  border-radius: 999px;

  background: rgba(255, 255, 255, 0.08);

  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.08),
    0 3px 12px rgba(0, 0, 0, 0.12);

  isolation: isolate;

  transition: height 0.22s ease;
}

.color-fingerprint-cell {
  position: relative;

  display: block;

  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;

  margin: 0;
  padding: 0;

  box-sizing: border-box;

  border: 0;
  border-radius: 0;

  appearance: none;
  -webkit-appearance: none;

  background: var(--fingerprint-color);
  opacity: var(--fingerprint-opacity);

  cursor: crosshair;

  transition:
    transform 0.18s cubic-bezier(.2, .8, .2, 1),
    opacity 0.18s ease,
    filter 0.18s ease,
    box-shadow 0.18s ease;

  z-index: 1;
}

/*
 * 让整条色彩带保持连续，
 * 只有最外侧两个色块拥有圆角。
 */
.color-fingerprint-cell:first-child {
  border-radius: 999px 0 0 999px;
}

.color-fingerprint-cell:last-child {
  border-radius: 0 999px 999px 0;
}

/*
 * Hover 时：
 *
 * - 色块变高
 * - 稍微放大
 * - 提升亮度
 * - 覆盖相邻色块
 *
 * 但不改变它原本的位置。
 */
.color-fingerprint-cell:hover,
.color-fingerprint-cell.active {
  opacity: 1;

  transform:
    scaleY(2.5)
    scaleX(1.12);

  filter:
    saturate(1.12)
    brightness(1.08);

  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.7),
    0 5px 14px rgba(0, 0, 0, 0.35);

  z-index: 10;
}



/*
 * 键盘聚焦
 */
.color-fingerprint-cell:focus-visible {
  outline:
    2px solid
    rgba(255, 255, 255, 0.95);

  outline-offset: 3px;

  opacity: 1;

  transform:
    scaleY(2.5)
    scaleX(1.12);

  z-index: 10;
}

/* ================================
   Fingerprint Detail
================================ */
.color-fingerprint-info {
  position: absolute;

  left: 50%;

  bottom: calc(100% + 12px);

  transform: translateX(-50%);

  z-index: 30;

  display: flex;

  align-items: center;

  gap: 7px;

  width: max-content;

  max-width: min(
    280px,
    calc(100vw - 32px)
  );

  min-height: 26px;

  padding: 6px 9px;

  box-sizing: border-box;

  border:
    1px solid
    rgba(255, 255, 255, 0.12);

  border-radius: 8px;

  background:
    rgba(15, 15, 18, 0.88);

  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.28),
    0 1px 2px rgba(0, 0, 0, 0.18);

  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);

  color:
    rgba(255, 255, 255, 0.7);

  font-size: 9px;

  line-height: 1.3;

  white-space: nowrap;

  pointer-events: none;

  opacity: 0;

  animation:
    color-fingerprint-info-in
    0.16s ease forwards;
}

.color-fingerprint-info::after {
  content: '';

  position: absolute;

  left: 50%;

  top: 100%;

  width: 7px;
  height: 7px;

  transform:
    translate(-50%, -4px)
    rotate(45deg);

  border-right:
    1px solid
    rgba(255, 255, 255, 0.12);

  border-bottom:
    1px solid
    rgba(255, 255, 255, 0.12);

  background:
    rgba(15, 15, 18, 0.88);
}

@keyframes color-fingerprint-info-in {
  from {
    opacity: 0;

    transform:
      translateX(-50%)
      translateY(3px);
  }

  to {
    opacity: 1;

    transform:
      translateX(-50%)
      translateY(0);
  }
}

.color-fingerprint-info-color {
  width: 10px;
  height: 10px;

  flex-shrink: 0;

  border-radius: 50%;

  border:
    1px solid
    rgba(255, 255, 255, 0.65);

  box-shadow:
    0 0 7px rgba(255, 255, 255, 0.16);
}

.color-fingerprint-info-main {
  color:
    rgba(255, 255, 255, 0.92);

  font-weight: 600;
}

.color-fingerprint-info-total {
  color:
    rgba(255, 255, 255, 0.88);

  font-weight: 600;
}

.color-fingerprint-info-detail {
  min-width: 0;

  overflow: hidden;

  text-overflow: ellipsis;

  color:
    rgba(255, 255, 255, 0.48);
}

@media (max-width: 700px) {
  .color-fingerprint {
    height: 7px;

    margin-top: 8px;
  }

  .wallpaper-card:hover .color-fingerprint {
    height: 8px;
  }

  .color-fingerprint-info {
    margin-top: 5px;

    font-size: 8px;
  }

  .color-fingerprint-cell:hover,
  .color-fingerprint-cell.active {
    transform:
      scaleY(2.2)
      scaleX(1.08);
  }
}
/* 设为壁纸：与角标同一套烟熏玻璃，细线图标 + 克制的掠光反馈 */
.card-wallpaper-button {
  position: relative;

  display: inline-flex;

  align-items: center;

  gap: 6px;

  min-height: 26px;
  padding: 0 11px;

  overflow: hidden;

  border: 1px solid var(--hud-border);

  border-radius: var(--hud-radius);

  color: rgba(255, 255, 255, 0.92);

  background: var(--hud-surface-solid);

  box-shadow: var(--hud-shadow);

  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);

  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);

  font-family: inherit;

  font-size: 10.5px;

  font-weight: 500;

  letter-spacing: 0.04em;

  line-height: 1;

  white-space: nowrap;

  cursor: pointer;

  transition:
    background 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease;
}

.card-wallpaper-button::before {
  content: '';

  position: absolute;

  top: 0;
  left: 18%;
  right: 18%;

  height: 1px;

  background: linear-gradient(
    90deg,
    transparent,
    var(--badge-accent, var(--accent-color)),
    transparent
  );

  opacity: 0.65;
}

.card-wallpaper-button::after {
  content: '';

  position: absolute;

  inset: 0;

  background: linear-gradient(
    115deg,
    transparent 32%,
    rgba(255, 255, 255, 0.14) 48%,
    transparent 64%
  );

  transform: translateX(-130%);
  transition: transform 0.85s cubic-bezier(0.22, 0.9, 0.24, 1);
}

.card-wallpaper-button:hover {
  border-color: color-mix(
    in srgb,
    var(--accent-color, #fff) 46%,
    rgba(255, 255, 255, 0.22)
  );

  color: #fff;

  background: linear-gradient(
    145deg,
    rgba(30, 36, 46, 0.84) 0%,
    rgba(12, 15, 20, 0.76) 100%
  );
}

.card-wallpaper-button:hover::after {
  transform: translateX(130%);
}

.card-wallpaper-icon {
  width: 13px;
  height: 13px;
  flex: 0 0 13px;

  opacity: 0.86;
}

.card-wallpaper-button.is-applied {
  border-color: rgba(140, 235, 180, 0.5);

  color: #a6f2c5;
}

.card-wallpaper-button:disabled {
  opacity: 0.55;

  cursor: progress;
}

/* 窄屏放到左/右角标下方，避免与日期、4K 胶囊挤在同一行 */
@media (max-width: 520px) {
  .card-wallpaper-anchor {
    top: 46px;
  }
}

html.is-touch-device .card-wallpaper-button {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}



.latest-badge {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 6;

  display: inline-flex;
  align-items: center;
  gap: 6px;

  min-height: 24px;
  padding: 0 10px;

  color: #fff;

  background: var(--hud-surface);

  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);

  border: 1px solid var(--hud-border);
  border-radius: var(--hud-radius);

  box-shadow: var(--hud-shadow);

  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);

  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.06em;

  pointer-events: none;
}

.latest-badge::before {
  content: '';

  position: absolute;

  top: 0;
  left: 18%;
  right: 18%;

  height: 1px;

  background: linear-gradient(
    90deg,
    transparent,
    var(--badge-accent, rgba(255, 255, 255, 0.65)),
    transparent
  );

  opacity: 0.72;
}

/* 仅「今日更新」保留一枚细小的主色光点，用来区分语义 */
.latest-badge-dot {
  width: 4px;
  height: 4px;
  flex: 0 0 4px;

  border-radius: 50%;

  background: var(--badge-accent, #fff);

  box-shadow: 0 0 6px var(--badge-accent-soft, rgba(255, 255, 255, 0.6));
}

/* 标题与 AI 解读入口并排，按钮点击由组件内部 stop 阻止卡片跳转 */
.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.card-title-row .card-title {
  flex: 1 1 auto;
  min-width: 0;
}

.card-title-row .ai-story-trigger {
  margin-left: auto;
}

@media (max-width: 420px) {
  .card-title-row {
    gap: 6px;
  }

  .card-title-row .ai-story-trigger {
    min-height: 28px;
    padding: 0 9px;
    font-size: 10px;
  }
}

/*
 * 卡片信息随整体入场并始终置底：
 * 标题 / 色彩指纹 / 作者贴着卡片底边，hover 不再上浮（底部已无按钮行）。
 */
.card-content {
  opacity: 0;

  translate: 0 8px;

  transition:
    opacity 0.65s ease,
    translate 0.65s cubic-bezier(.22, 1, .36, 1);
}

.wallpaper-card.is-visible .card-content {
  opacity: 1;

  translate: 0 0;

  transition-delay: 0.12s;
}

/*
 * 只在「没有 hover 能力」的设备上隐藏顶部居中的「设为壁纸」：
 * 触屏直接点卡片进大图查看器，那里有完整操作。
 *
 * 注意这里不能用 html.is-touch-device 判断有无鼠标：
 * main.js 把 navigator.maxTouchPoints > 0 的设备都标为触屏，
 * 带触摸屏的桌面笔记本（实测 256）也会带上这个 class，
 * 但它有精确指针，必须继续享受 hover 出现的按钮。
 */
@media (hover: none), (pointer: coarse) {
  .card-wallpaper-anchor {
    display: none;
  }
}

.card-top {
  opacity: 0;

  translate: 0 -6px;

  transition:
    opacity 0.6s ease,
    translate 0.6s cubic-bezier(.22, 1, .36, 1);
}

.wallpaper-card.is-visible .card-top {
  opacity: 1;

  translate: 0 0;

  transition-delay: 0.08s; 
}

@media (prefers-reduced-motion: reduce) {
  .wallpaper-card,
  .wallpaper-card.is-visible,
  .wallpaper-image,
  .wallpaper-image.loaded,
  .card-top {
    opacity: 1 !important;

    translate: none !important;

    transform: none !important;

    filter: none !important;

    transition: none !important;
  }

  .card-content {
    opacity: 1 !important;

    translate: none !important;

    transition: none !important;
  }

  .card-wallpaper-anchor {
    transition: none !important;
  }
}


/* ================================
   深色模式
   ================================ */

/* 图片占位与加载态：卡片底改成深灰，避免加载时出现纯黑方块 */
html[data-theme="dark"] .wallpaper-card {
  background: #1a1c1f;
}

/* 深色下图片整体压一档亮度，夜里翻列表不会刺眼 */
html[data-theme="dark"] .wallpaper-image {
  filter: brightness(0.94) saturate(0.98);
}

html[data-theme="dark"] .wallpaper-card:hover .wallpaper-image {
  filter: brightness(1) saturate(1);
}

/* 底部文字遮罩再加深一点，保证白字对比度 */
html[data-theme="dark"] .image-mask {
  background:
    linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0.12) 0%,
      rgba(0, 0, 0, 0.04) 34%,
      rgba(0, 0, 0, 0.84) 100%
    );
}

html[data-theme="dark"] .date-badge {
  background: rgba(12, 13, 16, 0.46);
  border-color: rgba(255, 255, 255, 0.14);
}

html[data-theme="dark"] .card-wallpaper-hint {
  color: rgba(255, 255, 255, 0.72);
}

html[data-theme="dark"] .retry-button {
  background: rgba(26, 28, 32, 0.88);
  border-color: rgba(255, 255, 255, 0.3);
}

html[data-theme="dark"] .retry-button:hover {
  background: rgba(255, 255, 255, 0.16);
}

html[data-theme="dark"] .color-fingerprint-info {
  background: rgba(18, 19, 22, 0.94);
  border-color: rgba(255, 255, 255, 0.1);
}
</style>