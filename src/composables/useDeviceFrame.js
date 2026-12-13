import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue'

import {
  getDeviceFrameInfo
} from '../utils/androidWallpaper'

const DRAG_HINT_KEY = 'bing-wallpaper-frame-drag-hint'

/**
 * 详情页设备边框状态。
 *
 * - 只有 Android App 才展示手机 / 平板边框并允许拖动焦点
 * - 浏览器沿用原来的显示器样式
 * - 边框比例、焦点位置都来自原生设备信息
 */
export function useDeviceFrame(props) {
  const deviceInfo = ref(null)
  const focus = ref({ x: 0.5, y: 0.5 })
  const dragHintVisible = ref(false)

  let refreshTimer = null

  const showDeviceFrame = computed(() => {
    return Boolean(deviceInfo.value)
  })

  const frameClass = computed(() => {
    if (!deviceInfo.value) {
      return ''
    }

    return `is-${deviceInfo.value.deviceType} is-${deviceInfo.value.orientation}`
  })

  const WALLPAPER_RATIO = 16 / 9

  const frameStyle = computed(() => {
    if (!deviceInfo.value) {
      return {}
    }

    const ratio = deviceInfo.value.screenRatio

    // 壁纸比边框更宽 → 只能横向拖动，纵向留给页面滚动
    // 否则纵向拖动，横向留给页面滚动
    const touchAction =
      ratio > 0 && ratio < WALLPAPER_RATIO
        ? 'pan-y'
        : 'pan-x'

    return {
      aspectRatio: Number.isFinite(ratio) && ratio > 0
        ? String(ratio)
        : '9 / 16',
      touchAction
    }
  })

  const imageStyle = computed(() => {
    if (!showDeviceFrame.value) {
      return {}
    }

    return {
      objectPosition:
        `${(focus.value.x * 100).toFixed(2)}% ` +
        `${(focus.value.y * 100).toFixed(2)}%`
    }
  })

  /*
   * 预览框和原生裁剪都以 screenRatio 为准，保证「所见即所得」。
   * desktopRatio 仅保留给旧版原生插件/调试使用，新版原生层不再用它裁图。
   */
  const framePayload = computed(() => {
    if (!deviceInfo.value) {
      return null
    }

    return {
      focusX: focus.value.x,
      focusY: focus.value.y,
      screenRatio: deviceInfo.value.screenRatio,
      desktopRatio: deviceInfo.value.desktopRatio
    }
  })

  function resetFocus() {
    focus.value = { x: 0.5, y: 0.5 }
  }

  function clamp(value) {
    return Math.min(1, Math.max(0, value))
  }

  async function refreshDeviceInfo() {
    const info = await getDeviceFrameInfo()

    if (!info) {
      deviceInfo.value = null
      return
    }

    const previous = deviceInfo.value

    deviceInfo.value = info

    // 设备形态或方向变化后，焦点回到中心，避免比例变化后位置错乱
    if (
      !previous ||
      previous.deviceType !== info.deviceType ||
      previous.orientation !== info.orientation
    ) {
      resetFocus()
    }

    // 设备信息就绪后才判断是否需要展示首次拖动提示
    if (props.visible) {
      maybeShowDragHint()
    }
  }

  function scheduleRefresh() {
    if (refreshTimer) {
      clearTimeout(refreshTimer)
    }

    refreshTimer = setTimeout(() => {
      refreshTimer = null
      refreshDeviceInfo()
    }, 200)
  }

  function hideDragHint() {
    dragHintVisible.value = false

    try {
      localStorage.setItem(DRAG_HINT_KEY, '1')
    } catch (error) {
      // 隐私模式下写入失败时忽略即可
    }
  }

  function maybeShowDragHint() {
    if (!showDeviceFrame.value) {
      return
    }

    try {
      if (localStorage.getItem(DRAG_HINT_KEY) === '1') {
        return
      }
    } catch (error) {
      // 读取失败时按首次处理
    }

    dragHintVisible.value = true
  }

  /**
   * 计算拖动灵敏度。
   *
   * object-fit: cover 下图片会按较大比例缩放，
   * 超出边框的方向才能拖动；超出越多，拖动 1px 对应的焦点变化越小。
   */
  function measureOverflow(wrapper, image) {
    const frameRect = wrapper.getBoundingClientRect()
    const naturalWidth = image?.naturalWidth || 0
    const naturalHeight = image?.naturalHeight || 0

    if (
      !frameRect.width ||
      !frameRect.height ||
      !naturalWidth ||
      !naturalHeight
    ) {
      return {
        overflowX: frameRect.width,
        overflowY: frameRect.height
      }
    }

    const scale = Math.max(
      frameRect.width / naturalWidth,
      frameRect.height / naturalHeight
    )

    const renderedWidth = naturalWidth * scale
    const renderedHeight = naturalHeight * scale

    const overflowX = renderedWidth - frameRect.width
    const overflowY = renderedHeight - frameRect.height

    return {
      // 没有溢出的方向不允许拖动，用 Infinity 让位移换算成 0
      overflowX: overflowX > 1 ? overflowX : Infinity,
      overflowY: overflowY > 1 ? overflowY : Infinity
    }
  }

  /**
   * 生成指针拖动处理器，绑定到图片容器上。
   */
  function createDragHandlers(getImage) {
    let dragging = false
    let pointerId = null
    let startX = 0
    let startY = 0
    let startFocus = { x: 0.5, y: 0.5 }
    let overflow = { overflowX: 1, overflowY: 1 }

    function onPointerDown(event) {
      if (!showDeviceFrame.value) {
        return
      }

      const wrapper = event.currentTarget

      dragging = true
      pointerId = event.pointerId
      startX = event.clientX
      startY = event.clientY
      startFocus = { ...focus.value }
      overflow = measureOverflow(wrapper, getImage?.())

      wrapper.setPointerCapture?.(pointerId)

      if (dragHintVisible.value) {
        hideDragHint()
      }
    }

    function onPointerMove(event) {
      if (!dragging || event.pointerId !== pointerId) {
        return
      }

      const dx = event.clientX - startX
      const dy = event.clientY - startY

      focus.value = {
        x: clamp(startFocus.x - dx / overflow.overflowX),
        y: clamp(startFocus.y - dy / overflow.overflowY)
      }
    }

    function onPointerUp(event) {
      if (!dragging || event.pointerId !== pointerId) {
        return
      }

      dragging = false

      const wrapper = event.currentTarget

      if (
        wrapper.hasPointerCapture?.(pointerId)
      ) {
        wrapper.releasePointerCapture(pointerId)
      }

      pointerId = null
    }

    // v-on="obj" 需要裸事件名（Vue 内部会转成 onXxx）
    return {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerUp
    }
  }

  watch(
    () => props.visible,
    visible => {
      if (visible) {
        refreshDeviceInfo()
      } else {
        dragHintVisible.value = false
      }
    },
    {
      immediate: true
    }
  )

  watch(
    () => props.item,
    () => {
      resetFocus()
    }
  )

  onMounted(() => {
    window.addEventListener(
      'resize',
      scheduleRefresh
    )
    window.addEventListener(
      'orientationchange',
      scheduleRefresh
    )
  })

  onBeforeUnmount(() => {
    window.removeEventListener(
      'resize',
      scheduleRefresh
    )
    window.removeEventListener(
      'orientationchange',
      scheduleRefresh
    )

    if (refreshTimer) {
      clearTimeout(refreshTimer)
      refreshTimer = null
    }
  })

  return {
    deviceInfo,
    focus,
    dragHintVisible,
    showDeviceFrame,
    frameClass,
    frameStyle,
    imageStyle,
    framePayload,
    resetFocus,
    refreshDeviceInfo,
    hideDragHint,
    createDragHandlers
  }
}
