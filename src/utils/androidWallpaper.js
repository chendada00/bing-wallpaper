import { Capacitor, registerPlugin } from '@capacitor/core'

const NativeWallpaper = registerPlugin('NativeWallpaper')

export function isAndroidApp() {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'android'
  )
}

export async function setAndroidWallpaper(item) {
  if (!isAndroidApp()) {
    throw new Error('当前不是 Android App')
  }

  const sources = [
    item?.sourceImage,
    item?.image
  ].filter(Boolean)

  if (!sources.length) {
    throw new Error('没有可用的高清图片')
  }

  return NativeWallpaper.setWallpaper({
    sources,
    target: 'home'
  })
}