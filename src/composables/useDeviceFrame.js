import {
  computed,
  nextTick,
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

  // 最近一次测得的图片溢出量（px），非响应式；供松手后 imageStyle 与拖动中的 DOM 写入保持一致
  let dragOverflow = { overflowX: 0, overflowY: 0 }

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

  /*
   * 用 translate3d 代替 object-position 调整显示区域：
   * object-position 每帧都会触发大图重绘，而 transform 只在合成层移动，
   * 120Hz 屏幕上也能跟手。focus 语义不变，原生裁剪仍按 focus 计算。
   */
  const imageStyle = computed(() => {
    if (!showDeviceFrame.value) {
      return {}
    }

    const tx = (0.5 - focus.value.x) * dragOverflow.overflowX
    const ty = (0.5 - focus.value.y) * dragOverflow.overflowY

    return {
      transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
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

    // 屏幕比例可能刚变，按新的边框尺寸重排 cover 图片
    scheduleCoverLayout()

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

    // resize / 转屏时立刻按新尺寸重排，不必等原生设备信息往返
    scheduleCoverLayout()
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

  /*
   * =========================================================
   * cover 图片的真实渲染尺寸
   *
   * 之前 img 与屏幕等大（100%×100% + object-fit:cover），图片是在 img 盒子
   * 内部被缩放裁剪的；拖动时 translate3d 移动的是这个盒子，于是整块已裁剪的
   * 画面被挪走，屏幕两侧直接露出 .viewer-image-wrapper 的 #000 背景 —— 黑边。
   *
   * 正确做法：让 img 盒子本身就等于 object-fit:cover 计算出的渲染尺寸，
   * 居中放进屏幕（overflow:hidden 负责裁边）。此时富余量正好等于溢出量，
   * translate3d 的可动范围 ±overflow/2 永远不会越过图片边界，任何焦点位置
   * 都铺满屏幕；同时位移依然只走合成层 transform，不掉帧。
   * =========================================================
   */
  let coverLayoutRaf = null
  let coverObserver = null
  let observedWrapper = null

  function measureCover(wrapper, image) {
    const frameRect = wrapper.getBoundingClientRect()
    const naturalWidth = image?.naturalWidth || 0
    const naturalHeight = image?.naturalHeight || 0

    if (
      !frameRect.width ||
      !frameRect.height ||
      !naturalWidth ||
      !naturalHeight
    ) {
      return null
    }

    const scale = Math.max(
      frameRect.width / naturalWidth,
      frameRect.height / naturalHeight
    )

    const renderedWidth = naturalWidth * scale
    const renderedHeight = naturalHeight * scale

    return {
      frameWidth: frameRect.width,
      frameHeight: frameRect.height,
      renderedWidth,
      renderedHeight,
      overflowX: Math.max(0, renderedWidth - frameRect.width),
      overflowY: Math.max(0, renderedHeight - frameRect.height)
    }
  }

  function getCoverWrapper() {
    return document.querySelector(
      '.viewer-image-wrapper.is-device-screen'
    )
  }

  function ensureCoverObserver(wrapper) {
    if (typeof ResizeObserver === 'undefined') return

    if (!coverObserver) {
      coverObserver = new ResizeObserver(
        () => scheduleCoverLayout()
      )
    }

    if (observedWrapper !== wrapper) {
      if (observedWrapper) coverObserver.unobserve(observedWrapper)
      observedWrapper = wrapper
      coverObserver.observe(wrapper)
    }
  }

  /*
   * 把 cover 尺寸写到每张图片上，并同步 dragOverflow（供 imageStyle 使用）。
   * 占位图与高清图同源同比例，两张一起写，切换时不会出现尺寸跳变。
   */
  function applyCoverLayout(explicitWrapper) {
    if (!showDeviceFrame.value) return

    const wrapper = explicitWrapper || getCoverWrapper()
    if (!wrapper) return

    ensureCoverObserver(wrapper)

    const images = Array.from(
      wrapper.querySelectorAll('.viewer-image.is-cover')
    )
    if (!images.length) {
      dragOverflow = { overflowX: 0, overflowY: 0 }
      return
    }

    // 优先用已解码的高清图，其次用 base64 占位图（两者同源同比例）
    const ready = images.filter(
      img => img.naturalWidth && img.naturalHeight
    )
    const source =
      ready.find(img => img.classList.contains('viewer-high-res')) ||
      ready[0]
    const metrics = measureCover(wrapper, source)
    if (!metrics) {
      dragOverflow = { overflowX: 0, overflowY: 0 }
      return
    }

    dragOverflow = {
      overflowX: metrics.overflowX > 1 ? metrics.overflowX : 0,
      overflowY: metrics.overflowY > 1 ? metrics.overflowY : 0
    }

    const left =
      (metrics.frameWidth - metrics.renderedWidth) / 2
    const top =
      (metrics.frameHeight - metrics.renderedHeight) / 2

    for (const img of images) {
      img.style.width = `${metrics.renderedWidth.toFixed(2)}px`
      img.style.height = `${metrics.renderedHeight.toFixed(2)}px`
      img.style.left = `${left.toFixed(2)}px`
      img.style.top = `${top.toFixed(2)}px`
      // 覆盖 .viewer-placeholder / .viewer-high-res 的 inset:0
      img.style.right = 'auto'
      img.style.bottom = 'auto'
    }
  }

  function scheduleCoverLayout() {
    if (coverLayoutRaf !== null) return

    coverLayoutRaf = requestAnimationFrame(() => {
      coverLayoutRaf = null
      applyCoverLayout()
    })
  }

  /**
   * 生成指针拖动处理器，绑定到图片容器上。
   *
   * 跟手阶段完全绕过 Vue：用 rAF 合并 pointermove，直接写图片的合成层
   * transform；松手后才同步一次响应式 focus，供 framePayload 交给原生裁剪。
   */
  function createDragHandlers() {
    let dragging = false
    let pointerId = null
    let startX = 0
    let startY = 0
    let startFocus = { x: 0.5, y: 0.5 }
    let overflow = { overflowX: 0, overflowY: 0 }
    let imageEls = []
    let rafId = null
    let latestDx = 0
    let latestDy = 0
    let latestFocus = { x: 0.5, y: 0.5 }

    function computeFocus(dx, dy) {
      return {
        x: overflow.overflowX > 0
          ? clamp(startFocus.x - dx / overflow.overflowX)
          : startFocus.x,
        y: overflow.overflowY > 0
          ? clamp(startFocus.y - dy / overflow.overflowY)
          : startFocus.y
      }
    }

    function writeImageTransform(focusValue) {
      const tx = (0.5 - focusValue.x) * overflow.overflowX
      const ty = (0.5 - focusValue.y) * overflow.overflowY
      const transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
      for (const img of imageEls) {
        img.style.transform = transform
      }
    }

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
      latestFocus = startFocus

      // 拖动前必须先让图片盒子等于 cover 渲染尺寸，否则平移会露出黑边
      applyCoverLayout(wrapper)

      // 与 imageStyle 共用同一份溢出量，松手前后位置才不会跳
      overflow = { ...dragOverflow }
      imageEls = Array.from(wrapper.querySelectorAll('.viewer-image.is-cover'))

      // 拖动期间关闭 transition 并提升合成层，保证每帧直接跟手
      for (const img of imageEls) {
        img.style.transition = 'none'
        img.style.willChange = 'transform'
      }

      wrapper.setPointerCapture?.(pointerId)

      if (dragHintVisible.value) {
        hideDragHint()
      }
    }

    function onPointerMove(event) {
      if (!dragging || event.pointerId !== pointerId) {
        return
      }

      latestDx = event.clientX - startX
      latestDy = event.clientY - startY
      if (rafId !== null) return

      rafId = requestAnimationFrame(() => {
        rafId = null
        latestFocus = computeFocus(latestDx, latestDy)
        writeImageTransform(latestFocus)
      })
    }

    function onPointerUp(event) {
      if (!dragging || event.pointerId !== pointerId) {
        return
      }

      dragging = false
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
        if (event && Number.isFinite(event.clientX)) {
          latestDx = event.clientX - startX
          latestDy = event.clientY - startY
        }
        latestFocus = computeFocus(latestDx, latestDy)
        writeImageTransform(latestFocus)
      }

      for (const img of imageEls) {
        img.style.transition = ''
        img.style.willChange = ''
      }
      imageEls = []

      // 松手后只同步一次响应式状态，供 framePayload 使用
      focus.value = latestFocus

      const wrapper = event?.currentTarget
      if (pointerId !== null && wrapper?.hasPointerCapture?.(pointerId)) {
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
        // 查看器是 Teleport + v-if，等 DOM 挂上后再写 cover 尺寸
        nextTick(scheduleCoverLayout)
      } else {
        dragHintVisible.value = false
        coverObserver?.disconnect()
        coverObserver = null
        observedWrapper = null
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
      nextTick(scheduleCoverLayout)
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

    if (coverLayoutRaf !== null) {
      cancelAnimationFrame(coverLayoutRaf)
      coverLayoutRaf = null
    }

    coverObserver?.disconnect()
    coverObserver = null
    observedWrapper = null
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
    createDragHandlers,
    scheduleCoverLayout
  }
}
