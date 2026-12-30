import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

/*
 * 下拉弹性刷新
 *
 * 只在触屏、页面已经滚到顶部、且当前没有弹层占用手势时接管。
 * 位移用指数阻尼，越往下拉越「重」，松手后由 CSS 过渡弹回，
 * 视觉上接近原生橡皮筋；不改写历史、不影响横向滑动返回。
 */

const NO_PULL_SELECTOR = [
  '.viewer',
  '[role="dialog"]',
  '.month-select-pop',
  '.floating-panel',
  '.viewer-scroll',
  '.mood-map-scroll',
  '.mood-primary-scroll',
  '.filter-tags-scroll',
  '.month-select-scroll',
  '.tag-row',
  '.gal-viewer',
  '.chrome-restore-handle',
  '[data-no-pull]'
].join(',')

function easePull(distance, maxPull) {
  if (distance <= 0) return 0
  return Math.min(maxPull, maxPull * (1 - Math.exp(-distance / 260)))
}

function wait(ms) {
  return new Promise(resolve => window.setTimeout(resolve, ms))
}

/**
 * @param {Function} onRefresh 异步刷新函数
 * @param {Object} options
 * @param {number} [options.threshold] 触发刷新的位移
 * @param {number} [options.maxPull] 最大下拉位移
 * @param {Function} [options.enabled] 该页面是否允许刷新
 */
export function usePullToRefresh(onRefresh, options = {}) {
  const {
    threshold = 68,
    maxPull = 96,
    enabled = () => true
  } = options

  const distance = ref(0)
  const refreshing = ref(false)
  const ready = computed(() => distance.value >= threshold)

  let startY = null
  let startX = null
  let tracking = false

  function canStart(event) {
    if (!enabled()) return false
    if (refreshing.value) return false
    if (!document.documentElement.classList.contains('is-touch-device')) return false
    if (window.scrollY > 1) return false
    if (document.body.style.overflow === 'hidden') return false

    const target = event.target
    if (!target || typeof target.closest !== 'function') return false

    if (target.closest(NO_PULL_SELECTOR)) return false
    if (target.closest('input, textarea, select, button, a')) return false

    return true
  }

  function onTouchStart(event) {
    if (event.touches.length !== 1 || !canStart(event)) {
      startY = null
      startX = null
      tracking = false
      return
    }

    const touch = event.touches[0]
    startX = touch.clientX
    startY = touch.clientY
    tracking = true
  }

  function onTouchMove(event) {
    if (!tracking || startY === null || event.touches.length !== 1) return

    const touch = event.touches[0]
    const dy = touch.clientY - startY
    const dx = touch.clientX - startX

    // 明显是横向手势（返回 / 详情切换）时立即让位。
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
      startY = null
      tracking = false
      distance.value = 0
      return
    }

    if (dy <= 0) {
      distance.value = 0
      return
    }

    distance.value = easePull(dy, maxPull)

    // 只有真正开始下拉且可取消时才拦截，保留页面正常滚动。
    if (distance.value > 6 && event.cancelable) {
      event.preventDefault()
    }
  }

  async function triggerRefresh() {
    refreshing.value = true
    distance.value = 56

    try {
      await Promise.all([
        Promise.resolve().then(() => onRefresh?.()),
        wait(480)
      ])
    } catch (error) {
      console.error('下拉刷新失败:', error)
    } finally {
      refreshing.value = false
      distance.value = 0
    }
  }

  function onTouchEnd() {
    if (!tracking) return

    tracking = false
    startY = null
    startX = null

    if (distance.value >= threshold) {
      void triggerRefresh()
      return
    }

    distance.value = 0
  }

  function onTouchCancel() {
    tracking = false
    startY = null
    startX = null
    distance.value = 0
  }

  onMounted(() => {
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchCancel, { passive: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('touchstart', onTouchStart)
    window.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('touchend', onTouchEnd)
    window.removeEventListener('touchcancel', onTouchCancel)
  })

  return {
    distance,
    refreshing,
    ready,
    threshold,
    refresh: triggerRefresh
  }
}
