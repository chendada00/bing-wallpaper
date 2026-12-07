import { onBeforeUnmount } from 'vue'

let overlaySequence = 0

/*
 * 给弹层加一层「返回历史」：
 * 打开时 pushState，侧滑/浏览器返回时只关闭最上层弹层，
 * 不会直接跳回上一张壁纸或离开网站。
 *
 * 用法：
 * const overlay = useOverlayHistory('name', () => { visible.value = false })
 * open()   -> visible.value = true; overlay.open()
 * close()  -> overlay.close()  // 内部走 history.back()
 * reset()  -> 父级程序性关闭时用，不产生历史回退
 */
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

  function close() {
    if (!currentId) {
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

  function reset() {
    currentId = null
    removeListener()
  }

  onBeforeUnmount(() => {
    if (
      currentId &&
      window.history.state?.overlayId === currentId
    ) {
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

  return { open, close, reset }
}
