
import { Capacitor, registerPlugin } from '@capacitor/core'

const NativeWallpaper = registerPlugin('NativeWallpaper')

/**
 * 是否运行在 Android 原生 App 中
 */
export function isAndroidApp() {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'android'
  )
}

/**
 * 设置 Android 壁纸
 *
 * @param {Object} item 壁纸数据
 * @param {'home'|'lock'|'both'} target 设置目标
 */
export async function setAndroidWallpaper(
  item,
  target = 'home'
) {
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

  if (!['home', 'lock', 'both'].includes(target)) {
    throw new Error('不支持的壁纸设置类型')
  }

  const result = await NativeWallpaper.setWallpaper({
    sources,
    target
  })

  if (!result?.success) {
    throw new Error('系统没有确认壁纸设置成功')
  }

  return result
}
