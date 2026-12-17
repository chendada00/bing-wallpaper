import { Capacitor } from '@capacitor/core'
import { isAndroidApp } from './androidWallpaper'

/**
 * 是否运行在原生 App（Capacitor）环境。
 *
 * 用 Capacitor 注入的运行时信息判断，而不是屏幕宽度：
 * 手机浏览器即使窗口很窄也不是 App，桌面端窗口缩小也不应被误判为 App。
 */
export function isNativeApp() {
  return Capacitor.isNativePlatform()
}

/**
 * 是否启用 App 专用界面。
 *
 * 真机/打包环境等同于原生平台；开发模式下额外支持 ?appPreview=1，
 * 方便直接在浏览器里检查 App 底部导航与安全区布局。
 * 生产构建里 DEV 为 false，这个分支不会生效。
 */
export function isAppEnvironment() {
  if (isNativeApp()) return true

  return (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('appPreview')
  )
}

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined') {
    return false
  }

  return (
    !isAndroidApp() &&
    /Android/i.test(navigator.userAgent)
  )
}