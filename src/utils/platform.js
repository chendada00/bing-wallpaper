import { isAndroidApp } from './androidWallpaper'

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined') {
    return false
  }

  return (
    !isAndroidApp() &&
    /Android/i.test(navigator.userAgent)
  )
}