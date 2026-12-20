/*
 * 通用滑动手势（仅触屏）
 *
 * 这一套手势是给手机 / 平板用的，桌面端不接管鼠标拖拽（原有点击、键盘照常）：
 * - 只监听 touch 事件，水平位移要明显大于垂直位移，避免和竖向滚动抢手势；
 * - 可限定「从屏幕左边缘起手」用于返回，也可忽略边缘起手用于内容切换；
 * - 只监听 passive 事件，不 preventDefault，页面原有滚动行为不受影响。
 *
 * 返回的对象可直接用 v-on 绑定到任意元素：
 *   <div v-on="swipeHandlers">...</div>
 */

const DEFAULT_THRESHOLD = 52
const DEFAULT_EDGE_WIDTH = 34
const DEFAULT_MAX_DURATION = 1200

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * 创建一组滑动事件处理器。
 *
 * @param {Object} options
 * @param {Function} [options.onSwipeLeft]
 * @param {Function} [options.onSwipeRight]
 * @param {Function} [options.onSwipeDown]
 * @param {Function} [options.onSwipeUp]
 * @param {boolean} [options.edgeOnly] 只接受从左边缘起手的右滑
 * @param {number} [options.edgeWidth] 边缘判定宽度
 * @param {boolean} [options.ignoreEdgeStart] 忽略从左边缘起手的水平滑动
 * @param {number} [options.threshold] 触发距离
 * @param {number} [options.verticalRatio] 垂直位移相对水平位移的最大比例
 * @param {Function} [options.enabled] 动态开关
 * @param {Function} [options.shouldIgnore] 按事件目标过滤（例如设备边框内的裁剪拖拽）
 * @param {Function} [options.onDragStart] 拖动开始，参数 (dx, dy, event)
 * @param {Function} [options.onDragMove] 拖动中，参数 (dx, dy, event)
 * @param {Function} [options.onDragEnd] 拖动结束（无论是否触发）
 */
export function createSwipeHandlers(options = {}) {
  const {
    onSwipeLeft,
    onSwipeRight,
    onSwipeDown,
    onSwipeUp,
    edgeOnly = false,
    edgeWidth = DEFAULT_EDGE_WIDTH,
    ignoreEdgeStart = false,
    threshold = DEFAULT_THRESHOLD,
    verticalRatio = 1.35,
    maxDuration = DEFAULT_MAX_DURATION,
    enabled = () => true,
    shouldIgnore = () => false,
    onDragStart,
    onDragMove,
    onDragEnd
  } = options

  let startX = 0
  let startY = 0
  let startTime = 0
  let tracking = false
  let lastDx = 0
  let lastDy = 0

  function reset() {
    tracking = false
    lastDx = 0
    lastDy = 0
  }

  function begin(x, y, event) {
    if (!enabled()) return

    tracking = true
    startX = x
    startY = y
    startTime = Date.now()
    lastDx = 0
    lastDy = 0

    onDragStart?.(0, 0, event)
  }

  function move(x, y, event) {
    if (!tracking) return

    lastDx = x - startX
    lastDy = y - startY

    onDragMove?.(lastDx, lastDy, event)
  }

  function end(x, y, event) {
    if (!tracking) return

    const dx = x - startX
    const dy = y - startY
    const duration = Date.now() - startTime
    const fromEdge = startX <= edgeWidth

    const details = {
      dx,
      dy,
      duration,
      startX,
      startY,
      fromEdge,
      event
    }

    reset()
    // 第 4 个参数 details 携带 duration，供调用方按「距离 + 速度」决策。
    onDragEnd?.(dx, dy, event, details)

    if (duration > maxDuration) return

    // 向下拖动关闭：从页面上部起手，且竖直位移占主导。
    if (
      onSwipeDown &&
      dy >= threshold &&
      dy > Math.abs(dx) * verticalRatio &&
      startY <= 140
    ) {
      onSwipeDown(details)
      return
    }

    if (
      onSwipeUp &&
      -dy >= threshold &&
      -dy > Math.abs(dx) * verticalRatio
    ) {
      onSwipeUp(details)
      return
    }

    if (
      Math.abs(dx) < threshold ||
      Math.abs(dx) <= Math.abs(dy) * verticalRatio
    ) {
      return
    }

    if (dx > 0) {
      if (edgeOnly && !fromEdge) return
      if (ignoreEdgeStart && fromEdge) return
      onSwipeRight?.(details)
      return
    }

    if (edgeOnly) return
    onSwipeLeft?.(details)
  }

  const handlers = {
    onTouchStart(event) {
      if (event.touches.length !== 1 || shouldIgnore(event)) {
        reset()
        return
      }
      const touch = event.touches[0]
      begin(touch.clientX, touch.clientY, event)
    },
    onTouchMove(event) {
      if (!tracking || event.touches.length !== 1) return
      const touch = event.touches[0]
      move(touch.clientX, touch.clientY, event)
    },
    onTouchEnd(event) {
      const touch = event.changedTouches?.[0]
      if (!touch) {
        reset()
        return
      }
      end(touch.clientX, touch.clientY, event)
    },
    onTouchCancel() {
      reset()
      onDragEnd?.(0, 0, null)
    }
  }

  /*
   * 供模板 `v-on="handlers"` 使用。
   *
   * Vue 编译 `v-on="obj"` 时会调用 `toHandlers(obj, true)`：
   * - `onTouchStart` 这类键会变成 `on:onTouchStart`，被当成自定义事件，原生事件根本不触发；
   * - 必须用事件名 `touchstart` 作键，才会转成 `onTouchstart` 绑定到原生 DOM 事件。
   *
   * 这里同时保留两套键：事件名给模板 v-on，onXxx 给 addEventListener 手动绑定。
   */
  return {
    touchstart: handlers.onTouchStart,
    touchmove: handlers.onTouchMove,
    touchend: handlers.onTouchEnd,
    touchcancel: handlers.onTouchCancel,
    ...handlers
  }
}

/**
 * 弹层/页面返回手势：左边缘右滑，或者从顶部向下滑。
 * 与浏览器自身的返回手势不冲突——Web 端由 history/popstate 负责，
 * 这里只在 App 环境接管，避免一次滑动触发两次返回。
 */
export function createSwipeBackHandlers(onBack, options = {}) {
  const {
    enabled = () => true,
    edgeWidth = 34,
    threshold = 56
  } = options

  return createSwipeHandlers({
    enabled,
    edgeWidth,
    threshold,
    edgeOnly: false,
    onSwipeRight(details) {
      if (!details.fromEdge) return
      onBack(details)
    },
    onSwipeDown(details) {
      onBack(details)
    }
  })
}

export { clamp }
