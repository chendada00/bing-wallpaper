import { nextTick, ref } from 'vue'
import { updateIntroTheme } from '../utils/color'

// 背景切换参数：CSS 中 .ambient-background-layer.active 的淡入时长必须与之保持一致
const BACKGROUND_FADE_MS = 1500
const BACKGROUND_LOCK_MS = BACKGROUND_FADE_MS + 60
const BACKGROUND_HOVER_DEBOUNCE_MS = 130

/**
 * 首页环境背景：两层常驻图层交叉淡入，避免切换时亮度跳变 / 闪白。
 *
 * 新层在旧层之上平滑淡入覆盖，旧层满不透明托底，直到新层完全盖住后才撤下。
 * 动画锁定期内只允许排队，不允许打断；防抖等待期间进入新一轮动画则改为排队。
 */
export function useAmbientBackground() {
  const backgroundLayers = ref([null, null])
  const backgroundIndex = ref(0)
  const leavingIndex = ref(-1)

  let backgroundLeaveTimer = null
  let backgroundSwitchTimer = null
  let backgroundPendingFrame = null
  let pendingBackgroundItem = null
  // 动画锁定期最后一次悬停目标；解锁后立刻补切换，不再要求用户重新划入
  let queuedBackgroundItem = null
  let backgroundUnmounted = false

  function isSameBackground(first, second) {
    if (!first || !second) return false
    if (first.date && second.date) return first.date === second.date
    return first.base64 === second.base64
  }

  /*
   * 鼠标划过卡片时切换背景。
   * 动画期间不打断当前淡入，但会记住最后一次悬停目标；动画结束后立刻补切换，
   * 避免用户必须把鼠标移出再移回才生效。
   */
  function setBackground(item) {
    if (!item?.base64) {
      return
    }

    // 淡入动画进行中：只记录目标，不重启动画
    if (backgroundLeaveTimer !== null) {
      queuedBackgroundItem = item
      return
    }

    // 短防抖：快速滑过多张卡片期间不切换，停稳约 130ms 后才开始一次切换
    pendingBackgroundItem = item

    if (backgroundSwitchTimer !== null) {
      clearTimeout(backgroundSwitchTimer)
    }

    backgroundSwitchTimer = window.setTimeout(() => {
      backgroundSwitchTimer = null
      const target = pendingBackgroundItem
      pendingBackgroundItem = null
      if (!target) return

      // 防抖等待期间可能已经进入新一轮动画，改为排队而不是丢弃
      if (backgroundLeaveTimer !== null) {
        queuedBackgroundItem = target
        return
      }

      applyBackground(target)
    }, BACKGROUND_HOVER_DEBOUNCE_MS)
  }

  /* 真正执行背景切换 */
  function applyBackground(item) {
    if (!item?.base64) {
      return
    }

    const current = backgroundLayers.value[backgroundIndex.value]

    if (isSameBackground(current, item)) {
      // 目标与当前一致时，清掉队列里的同一目标，避免解锁后空转一次
      if (isSameBackground(queuedBackgroundItem, item)) {
        queuedBackgroundItem = null
      }
      return
    }

    // 兜底：动画锁定期不并发启动新动画，只记录最后一次目标
    if (backgroundLeaveTimer !== null) {
      queuedBackgroundItem = item
      return
    }

    updateIntroTheme(item)

    const nextIndex = backgroundIndex.value === 0 ? 1 : 0

    const nextLayers = [...backgroundLayers.value]
    nextLayers[nextIndex] = item
    backgroundLayers.value = nextLayers

    // 旧层保持满不透明托底，新层在它上面淡入覆盖
    leavingIndex.value = backgroundIndex.value
    backgroundIndex.value = nextIndex

    // 动画锁定时长 = 淡入时长 + 少量余量。期间只允许排队，不允许打断。
    backgroundLeaveTimer = window.setTimeout(() => {
      backgroundLeaveTimer = null

      // 旧层失去 leaving 后必须瞬间回到透明，不能带着一次缓慢淡出被下次复用，
      // 否则下一次切换会让新图从半透明突然出现，看起来就是“跳一下”。
      leavingIndex.value = -1

      const target = queuedBackgroundItem
      queuedBackgroundItem = null

      if (
        !target ||
        isSameBackground(target, backgroundLayers.value[backgroundIndex.value])
      ) {
        return
      }

      // 等 Vue 把旧层复位为透明并提交到 DOM 后，再复用它淡入新图。
      // 这里必须用两帧 rAF：一帧只等 DOM 更新还不够，浏览器可能把复位和复用
      // 合并成同一次样式计算，导致 opacity 从 1 直接变 1，动画被吞掉。
      nextTick(() => {
        if (backgroundUnmounted) return

        backgroundPendingFrame = window.requestAnimationFrame(() => {
          backgroundPendingFrame = window.requestAnimationFrame(() => {
            backgroundPendingFrame = null
            if (backgroundUnmounted || backgroundLeaveTimer !== null) return
            applyBackground(target)
          })
        })
      })
    }, BACKGROUND_LOCK_MS)
  }

  function cleanup() {
    backgroundUnmounted = true
    if (backgroundLeaveTimer !== null) {
      clearTimeout(backgroundLeaveTimer)
      backgroundLeaveTimer = null
    }
    if (backgroundSwitchTimer !== null) {
      clearTimeout(backgroundSwitchTimer)
      backgroundSwitchTimer = null
    }
    if (backgroundPendingFrame !== null) {
      cancelAnimationFrame(backgroundPendingFrame)
      backgroundPendingFrame = null
    }
    pendingBackgroundItem = null
    queuedBackgroundItem = null
  }

  return {
    backgroundLayers,
    backgroundIndex,
    leavingIndex,
    setBackground,
    applyBackground,
    cleanup
  }
}
