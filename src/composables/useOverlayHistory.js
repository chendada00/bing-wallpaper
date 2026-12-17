import { onBeforeUnmount } from 'vue'
import { App as CapacitorApp } from '@capacitor/app'
import { isAndroidApp } from '../utils/androidWallpaper'
import { isAppEnvironment } from '../utils/platform'

let overlaySequence = 0

/*
 * Android：系统返回事件 -> 统一弹层栈，不再往 WebView 历史里塞弹层记录。
 * Web：保留 history.pushState/popstate，兼容浏览器返回和侧滑。
 */
const nativeOverlays = []
let nativeFallback = null
let nativeListenerStarting = false
let nativeBackActivityHandler = null

// 弹层打开或接管返回时，取消根页面的“双击退出”确认状态。
export function setNativeBackActivityHandler(handler) {
  nativeBackActivityHandler = handler
}

function startNativeBackListener() {
  if (!isAndroidApp() || nativeListenerStarting) return
  nativeListenerStarting = true

  CapacitorApp.addListener('backButton', () => {
    const overlay = nativeOverlays.pop()
    if (overlay) {
      nativeBackActivityHandler?.()
      overlay.onClose?.()
      return
    }
    nativeFallback?.()
  }).catch(error => {
    console.error('注册原生返回监听失败:', error)
  })
}

/** 由 App 根组件设置：弹层都关闭后，返回详情/月份首页或退出应用。 */
export function setNativeBackFallback(handler) {
  nativeFallback = handler
  startNativeBackListener()
}

export function useOverlayHistory(name, onClose) {
  let currentId = null
  let listening = false

  function removeListener() {
    if (!listening || typeof window === 'undefined') return
    window.removeEventListener('popstate', handlePopState)
    listening = false
  }

  function handlePopState() {
    if (!currentId) return
    const state = window.history.state || {}
    if (state.overlayId !== currentId) {
      currentId = null
      removeListener()
      onClose?.()
    }
  }

  function open() {
    if (typeof window === 'undefined' || currentId) return
    currentId = `${name}-${++overlaySequence}`

    // App 环境（真机 Android / iOS 与开发预览）统一用原生弹层栈：
    // 既不往 WebView 历史写记录，也不会在关闭时触发 popstate 误切页面。
    if (isAppEnvironment()) {
      nativeBackActivityHandler?.()
      nativeOverlays.push({ id: currentId, onClose })
      startNativeBackListener()
      return
    }

    window.history.pushState(
      {
        ...(window.history.state || {}),
        overlayId: currentId,
        overlayName: name
      },
      '',
      window.location.href
    )

    if (!listening) {
      window.addEventListener('popstate', handlePopState)
      listening = true
    }
  }

  function removeNativeOverlay() {
    const index = nativeOverlays.findIndex(overlay => overlay.id === currentId)
    if (index >= 0) nativeOverlays.splice(index, 1)
  }

  function close() {
    if (!currentId) {
      onClose?.()
      return
    }

    if (isAppEnvironment()) {
      removeNativeOverlay()
      currentId = null
      onClose?.()
      return
    }

    if (window.history.state?.overlayId === currentId) {
      window.history.back()
      return
    }

    currentId = null
    removeListener()
    onClose?.()
  }

  // 兼容现有调用：原生同步关闭，Web 等回退完成后再打开下一个弹层。
  async function closeAndWait() {
    if (!currentId) {
      onClose?.()
      return
    }

    if (isAppEnvironment()) {
      removeNativeOverlay()
      currentId = null
      onClose?.()
      return
    }

    const ownsTopEntry = window.history.state?.overlayId === currentId
    reset()
    onClose?.()
    if (!ownsTopEntry) return

    await new Promise(resolve => {
      window.addEventListener('popstate', resolve, { once: true })
      window.history.back()
    })
  }

  // 程序性关闭：只移除登记，不触发返回，也不操作历史。
  function reset() {
    if (isAppEnvironment()) removeNativeOverlay()
    currentId = null
    removeListener()
  }

  // 当前弹层接管返回并被程序性关闭时，只移除自己。
  function discard() {
    reset()
    onClose?.()
  }

  onBeforeUnmount(() => {
    if (!isAppEnvironment() && currentId && window.history.state?.overlayId === currentId) {
      window.history.replaceState(
        {
          ...(window.history.state || {}),
          overlayId: null,
          overlayName: null
        },
        '',
        window.location.href
      )
    }
    reset()
  })

  return { open, close, closeAndWait, reset, discard }
}
