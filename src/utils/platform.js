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

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined') {
    return false
  }

  return (
    !isAndroidApp() &&
    /Android/i.test(navigator.userAgent)
  )
}