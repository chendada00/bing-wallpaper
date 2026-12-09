<template>
  <!--
    月份行默认收起，顶部只留一枚小拉手。
    展开后作为 header 第二行，左右两端固定「回到顶部 / 回到底部」两个按钮。
  -->
  <div
    v-if="months.length > 1"
    ref="barRef"
    class="month-bar"
    :class="{ 'is-expanded': expanded }"
    @wheel="onWheel"
  >
    <button
      type="button"
      class="month-toggle"
      :aria-expanded="expanded"
      aria-controls="month-chip-list"
      :aria-label="expanded ? '收起月份列表' : '展开月份列表'"
      :title="expanded ? '收起月份列表' : '展开月份列表'"
      @click.stop="expanded = !expanded"
    >
      <svg
        class="toggle-chevron"
        viewBox="0 0 12 12"
        aria-hidden="true"
      >
        <path
          d="M2.8 4.4 6 7.6 9.2 4.4"
          fill="none" stroke="currentColor" stroke-width="1.5"
          stroke-linecap="round" stroke-linejoin="round"
        />
      </svg>
    </button>

    <div
      class="month-row"
      :aria-hidden="!expanded"
      :inert="!expanded"
      @click.stop
    >
      <button
        type="button"
        class="edge-button edge-top"
        aria-label="回到顶部"
        title="回到顶部"
        @click="emit('top')"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M3 5 6 2.2 9 5M3 9.2 6 6.4 9 9.2"
            fill="none" stroke="currentColor" stroke-width="1.4"
            stroke-linecap="round" stroke-linejoin="round"
          />
        </svg>
      </button>

      <div
        id="month-chip-list"
        ref="scrollerRef"
        class="month-chips"
        role="tablist"
        aria-label="按月份浏览壁纸"
      >
        <button
          v-for="month in months"
          :key="month.key"
          type="button"
          role="tab"
          class="month-chip"
          :class="{ active: month.key === activeMonth }"
          :style="{ '--accent': month.accent, '--accent-l': `${month.accentLight}%` }"
          :data-month="month.key"
          :aria-selected="month.key === activeMonth"
          :title="`跳转到 ${month.label}`"
          @click="handleSelect(month)"
        >
          <span class="chip-dot" aria-hidden="true" />
          <span class="chip-label">{{ month.label }}</span>
        </button>
      </div>

      <button
        type="button"
        class="edge-button edge-bottom"
        aria-label="回到底部"
        title="回到底部"
        @click="emit('bottom')"
      >
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M3 2.8 6 5.6 9 2.8M3 7 6 9.8 9 7"
            fill="none" stroke="currentColor" stroke-width="1.4"
            stroke-linecap="round" stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  items: {
    type: Array,
    default: () => []
  },

  activeMonth: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['select', 'top', 'bottom'])

/*
 * 每个月份一个独立的色相，沿着一年走一圈完整的色环。
 *
 * 早先按季度分四色，但一个季度连着的三个月份色完全相同，
 * 一长条看过去就是「三块同色」的斑块。这里改成逐月错开：
 * 同季度内的相邻月份至少差 22°，跨季节处直接跳到另一段色域，
 * 视觉上是连续的冷暖节奏，又不会出现两个挨着的胶囊撞色。
 *
 *   冬 12/1/2  196 → 228 → 262   霜蓝到靛蓝
 *   春 3/4/5   176 → 136 →  96   薄荷到嫩青
 *   夏 6/7/8    60 →  34 →   8   麦黄到橘
 *   秋 9/10/11 342 → 316 → 290   朱砂到绛紫
 */
const HUE_BY_MONTH = {
  1: 228, 2: 262, 3: 176, 4: 136, 5: 96, 6: 60,
  7: 34, 8: 8, 9: 342, 10: 316, 11: 290, 12: 196
}

/*
 * 光靠色相不够：绿色那一段人眼分辨力弱，差 30° 看着还是一家人。
 * 所以每个季度内的三个月再加一档明度差（深 / 浅 / 中），
 * 相邻两个点既有色相差又有明暗差，小圆点上也一眼分得开。
 */
const SEASON_ORDER = { 12: 0, 1: 1, 2: 2, 3: 0, 4: 1, 5: 2, 6: 0, 7: 1, 8: 2, 9: 0, 10: 1, 11: 2 }
const LIGHT_BY_ORDER = [46, 58, 50]

const months = computed(() => {
  const monthMap = new Map()

  for (const item of props.items) {
    const date = String(item?.date || '')

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      continue
    }

    const key = date.slice(0, 7)

    if (!monthMap.has(key)) {
      const [year, month] = key.split('-')

      monthMap.set(key, {
        key,
        label: `${year}.${month}`,
        firstDate: date,
        accent: HUE_BY_MONTH[Number(month)] ?? 210,
        accentLight:
          LIGHT_BY_ORDER[SEASON_ORDER[Number(month)] ?? 0] ?? 48
      })
    }
  }

  return Array.from(monthMap.values()).sort((a, b) => {
    return b.key.localeCompare(a.key)
  })
})

const scrollerRef = ref(null)
const barRef = ref(null)

/*
 * 月份条默认收起：导航下面只留一个小拉手，不占任何一行高度。
 * 展开后是悬浮在内容之上的月份面板；选完月份自动收起。
 */
const expanded = ref(false)

function handleSelect(month) {
  expanded.value = false
  // 等收起后的布局生效再跳转，避免页面 ScrollTo 时 header 高度正在变化
  nextTick(() => emit('select', month))
}

/*
 * 当前月份始终滚到可视区中间。
 *
 * 用容器的 scrollTo 而不是 scrollIntoView：后者会连带把整个页面滚一下，
 * 在吸顶导航下表现为页面莫名跳动。
 */
function centerActive(smooth = true) {
  const el = scrollerRef.value

  // 收起时容器是 display:none，此时算出来的尺寸都是 0，不要滚
  if (!expanded.value || !el || !props.activeMonth) {
    return
  }

  const target = el.querySelector(`[data-month="${props.activeMonth}"]`)

  if (!target) {
    return
  }

  const offset =
    target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2

  el.scrollTo({
    left: Math.max(0, offset),
    behavior: smooth ? 'smooth' : 'auto'
  })
}

/*
 * 鼠标滚轮直接左右滚动，不用先按住 Shift。
 *
 * 竖向滚轮在这里被翻译成横向位移，代价是吃掉了默认的页面滚动，
 * 所以只在「这一下确实还能往前滚」的时候拦截；一旦滚到两端就放行，
 * 让页面照常上下滚，不会出现「滚不动又卡在那」的憋闷感。
 *
 * 触控板的横向手势（|deltaX| > |deltaY|）交回浏览器原生处理，不去干扰。
 */
let smoothRestoreTimer = 0

function onWheel(event) {
  const el = scrollerRef.value

  if (!expanded.value || !el) {
    return
  }

  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
    return
  }

  const max = el.scrollWidth - el.clientWidth

  if (max <= 0) {
    return
  }

  // deltaMode：0 = 像素，1 = 行，2 = 页（部分老鼠标 / 特殊设备）
  const unit =
    event.deltaMode === 1
      ? 16
      : event.deltaMode === 2
        ? el.clientWidth
        : 1

  const delta = event.deltaY * unit

  if (!delta) {
    return
  }

  const atStart = el.scrollLeft <= 0
  const atEnd = el.scrollLeft >= max - 1

  if ((delta < 0 && atStart) || (delta > 0 && atEnd)) {
    return
  }

  event.preventDefault()

  // scroll-behavior: smooth 会追着每一帧的增量做动画，滚轮会很拖沓；这里临时关掉
  el.style.scrollBehavior = 'auto'
  el.scrollLeft = Math.min(max, Math.max(0, el.scrollLeft + delta))

  window.clearTimeout(smoothRestoreTimer)
  smoothRestoreTimer = window.setTimeout(() => {
    el.style.scrollBehavior = ''
  }, 160)
}

watch(
  () => props.activeMonth,
  async () => {
    await nextTick()
    centerActive(true)
  },
  { flush: 'post' }
)

watch(
  () => months.value.length,
  async () => {
    await nextTick()
    centerActive(false)
  },
  { flush: 'post' }
)

// 展开后把当前月份滚到可视区；收起时容器不可见，centerActive 会直接跳过
watch(
  expanded,
  async (value) => {
    if (!value) {
      return
    }

    await nextTick()
    centerActive(false)
  },
  { flush: 'post' }
)

function onDocumentPointerDown(event) {
  if (expanded.value && barRef.value && !barRef.value.contains(event.target)) {
    expanded.value = false
  }
}

function onDocumentKeydown(event) {
  if (event.key === 'Escape' && expanded.value) {
    expanded.value = false
  }
}

onMounted(async () => {
  await nextTick()
  centerActive(false)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  window.clearTimeout(smoothRestoreTimer)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<style scoped>
/*
 * 月份条本身回到文档流里，展开时作为 header 的第二行，和导航共用同一块玻璃。
 * 收起时它高度为 0，只有一枚绝对定位的小拉手挂在导航正中下方，不占任何一行。
 */
.month-bar {
  position: relative;

  --month-row-max: 44px;
}


/* =========================================================
   小拉手：收起时贴在导航底边；展开时跟着月份行滑到它的下沿
   ========================================================= */

.month-toggle {
  position: absolute;

  top: 0;
  left: 50%;

  z-index: 2;

  transform: translateX(-50%);

  display: flex;
  align-items: center;
  justify-content: center;

  width: 34px;
  height: 17px;

  padding: 0;

  border:
    1px solid
    rgba(0, 0, 0, 0.07);

  border-top: 0;

  border-radius: 0 0 11px 11px;

  background:
    rgba(247, 247, 247, 0.82);

  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);

  color:
    rgba(45, 48, 56, 0.5);

  cursor: pointer;

  transition:
    top 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background 0.2s ease,
    color 0.2s ease;
}

.month-bar.is-expanded .month-toggle {
  top: 100%;
}

.month-toggle .toggle-chevron {
  width: 11px;
  height: 11px;

  opacity: 0.8;

  transition:
    transform 0.22s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.2s ease;
}

/* 收起时箭头朝下（点开）；展开后翻成朝上（可收起） */
.month-toggle[aria-expanded="true"] .toggle-chevron {
  transform: rotate(180deg);
}

.month-toggle:hover {
  color:
    rgba(20, 22, 28, 0.86);

  background:
    rgba(255, 255, 255, 0.95);
}

.month-toggle:active .toggle-chevron {
  opacity: 0.55;
}

.month-toggle:focus-visible {
  outline:
    2px solid
    rgba(80, 120, 200, 0.5);

  outline-offset: 2px;
}


/* =========================================================
   月份行：和导航同一块玻璃，左右两端固定跳转按钮
   ========================================================= */

.month-row {
  display: flex;
  align-items: center;

  gap: 8px;

  width: min(1500px, calc(100% - 44px));

  min-width: 0;

  max-height: 0;

  margin: 0 auto;

  padding: 0;

  opacity: 0;

  overflow: hidden;

  pointer-events: none;

  transition:
    max-height 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.22s ease;
}

.month-bar.is-expanded .month-row {
  max-height: var(--month-row-max);

  padding: 4px 0 9px;

  opacity: 1;

  pointer-events: auto;
}

.month-chips {
  display: flex;
  align-items: center;

  gap: 6px;

  flex: 1 1 auto;

  min-width: 0;

  overflow-x: auto;

  scrollbar-width: none;

  scroll-behavior: smooth;

  overscroll-behavior-x: contain;
}

.month-chips::-webkit-scrollbar {
  display: none;
}


/* 左 / 右两端按钮：不随月份横向滚动，始终固定在行的边缘 */
.edge-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  flex: 0 0 auto;

  width: 27px;
  height: 27px;

  padding: 0;

  border:
    1px solid
    rgba(0, 0, 0, 0.07);

  border-radius: 999px;

  background:
    rgba(255, 255, 255, 0.55);

  color:
    rgba(45, 48, 56, 0.58);

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.edge-button svg {
  width: 12px;
  height: 12px;
}

.edge-button:hover {
  color:
    rgba(20, 22, 28, 0.9);

  background:
    rgba(255, 255, 255, 0.92);

  transform: translateY(-1px);
}

.edge-button:active {
  transform: translateY(0) scale(0.96);
}

.edge-button:focus-visible {
  outline:
    2px solid
    rgba(80, 120, 200, 0.5);

  outline-offset: 2px;
}


/* =========================================================
   月份胶囊
   ========================================================= */

/* 色相由每个月份的 accent 内联注入（见 HUE_BY_MONTH），这里只留兜底值 */
.month-chip {
  --accent: 210;

  position: relative;

  display: inline-flex;
  align-items: center;

  gap: 6px;

  flex: 0 0 auto;

  height: 27px;

  padding: 0 12px;

  border:
    1px solid
    rgba(0, 0, 0, 0.07);

  border-radius: 999px;

  background:
    rgba(255, 255, 255, 0.55);

  color:
    rgba(45, 48, 56, 0.62);

  font-size: 12px;

  font-weight: 500;

  letter-spacing: 0.01em;

  white-space: nowrap;

  cursor: pointer;

  transition:
    background 0.22s ease,
    border-color 0.22s ease,
    color 0.22s ease,
    transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}


.month-chip .chip-dot {
  width: 5px;
  height: 5px;

  border-radius: 50%;

  background:
    hsl(var(--accent) 62% var(--accent-l, 48%) / 0.72);

  transition:
    background 0.22s ease,
    transform 0.22s ease,
    box-shadow 0.22s ease;
}

.month-chip:hover {
  color:
    rgba(20, 22, 28, 0.88);

  background:
    rgba(255, 255, 255, 0.9);

  border-color:
    hsl(var(--accent) 45% 62% / 0.42);

  transform: translateY(-1px);
}

.month-chip:hover .chip-dot {
  background:
    hsl(var(--accent) 58% 46%);

  transform: scale(1.12);
}


/* 当前月份：用季节色做淡底 + 同色文字，一眼能定位，又不会抢壁纸 */
.month-chip.active {
  color:
    hsl(var(--accent) 52% 30%);

  background:
    hsl(var(--accent) 72% 96%);

  border-color:
    hsl(var(--accent) 52% 78%);

  font-weight: 700;
}

.month-chip.active .chip-dot {
  background:
    hsl(var(--accent) 62% 46%);

  box-shadow:
    0 0 0 3px hsl(var(--accent) 62% 46% / 0.16);
}

.month-chip:active {
  transform: translateY(0) scale(0.97);
}

.month-chip:focus-visible {
  outline:
    2px solid
    hsl(var(--accent) 62% 52% / 0.55);

  outline-offset: 2px;
}


/* =========================================================
   深色模式
   ========================================================= */

html[data-theme="dark"] .month-chip {
  color:
    rgba(230, 235, 242, 0.64);

  background:
    rgba(255, 255, 255, 0.045);

  border-color:
    rgba(255, 255, 255, 0.075);
}

html[data-theme="dark"] .month-chip:hover {
  color:
    rgba(248, 250, 255, 0.92);

  background:
    rgba(255, 255, 255, 0.1);

  border-color:
    hsl(var(--accent) 55% 60% / 0.35);
}

html[data-theme="dark"] .month-chip.active {
  color:
    hsl(var(--accent) 82% 84%);

  background:
    hsl(var(--accent) 46% 25% / 0.92);

  border-color:
    hsl(var(--accent) 55% 52% / 0.55);
}

html[data-theme="dark"] .month-chip.active .chip-dot {
  background:
    hsl(var(--accent) 70% 62%);

  box-shadow:
    0 0 0 3px hsl(var(--accent) 70% 62% / 0.18);
}

html[data-theme="dark"] .month-toggle {
  color:
    rgba(230, 235, 242, 0.6);

  background:
    rgba(16, 16, 16, 0.82);

  border-color:
    rgba(255, 255, 255, 0.08);
}

html[data-theme="dark"] .month-toggle:hover {
  color:
    rgba(248, 250, 255, 0.94);

  background:
    rgba(28, 28, 28, 0.95);
}

html[data-theme="dark"] .edge-button {
  color:
    rgba(230, 235, 242, 0.68);

  background:
    rgba(255, 255, 255, 0.045);

  border-color:
    rgba(255, 255, 255, 0.075);
}

html[data-theme="dark"] .edge-button:hover {
  color:
    rgba(248, 250, 255, 0.94);

  background:
    rgba(255, 255, 255, 0.1);
}

/* =========================================================
   响应式
   ========================================================= */

@media (max-width: 900px) {
  .month-bar {
    --month-row-max: 40px;
  }

  .month-row {
    width: calc(100% - 28px);

    gap: 6px;
  }

  .month-bar.is-expanded .month-row {
    padding: 6px 0 7px;
  }

  .month-chip,
  .edge-button {
    height: 24px;
  }

  .month-chip {
    padding: 0 9px;

    font-size: 11px;
  }

  .edge-button {
    width: 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .month-chips {
    scroll-behavior: auto;
  }

  .month-toggle,
  .month-row,
  .edge-button,
  .month-toggle .toggle-chevron,
  .month-chip {
    transition: none;
  }
}
</style>
