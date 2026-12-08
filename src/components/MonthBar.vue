<template>
  <div
    v-if="months.length > 1"
    class="month-bar"
    role="tablist"
    aria-label="按月份浏览壁纸"
    @wheel="onWheel"
  >
    <div
      ref="scrollerRef"
      class="month-bar-inner"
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
        @click="emit('select', month)"
      >
        <span class="chip-dot" aria-hidden="true" />
        <span class="chip-label">{{ month.label }}</span>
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

const emit = defineEmits(['select'])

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

/*
 * 当前月份始终滚到可视区中间。
 *
 * 用容器的 scrollTo 而不是 scrollIntoView：后者会连带把整个页面滚一下，
 * 在吸顶导航下表现为页面莫名跳动。
 */
function centerActive(smooth = true) {
  const el = scrollerRef.value

  if (!el || !props.activeMonth) {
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

  if (!el) {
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

onMounted(async () => {
  await nextTick()
  centerActive(false)
})

onBeforeUnmount(() => {
  window.clearTimeout(smoothRestoreTimer)
})
</script>

<style scoped>
/*
 * 尺寸落在和 .header-inner 同一个栅格里：同样的 max-width、同样的左右留白，
 * 这样月份条的左右边界和上方导航严丝合缝，不会看起来像另贴上去的一条。
 */
/*
 * 不再画分隔线。
 * 导航本身就是一块玻璃，加一条横线会把它切成「两条并排的工具栏」；
 * 靠留白和胶囊本身区分层级，反而更像同一条导航的第二行。
 */
.month-bar {
  position: relative;
}


.month-bar-inner {
  position: relative;

  display: flex;
  align-items: center;

  gap: 6px;

  width: min(1500px, calc(100% - 44px));

  margin: 0 auto;

  padding: 4px 0 9px;

  overflow-x: auto;

  scrollbar-width: none;

  scroll-behavior: smooth;

  overscroll-behavior-x: contain;
}

.month-bar-inner::-webkit-scrollbar {
  display: none;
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


/* =========================================================
   响应式
   ========================================================= */

@media (max-width: 900px) {
  .month-bar-inner {
    width: calc(100% - 28px);

    padding: 6px 0 7px;

    gap: 5px;
  }

  .month-chip {
    height: 24px;

    padding: 0 9px;

    font-size: 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .month-bar-inner {
    scroll-behavior: auto;
  }

  .month-chip {
    transition: none;
  }
}
</style>
