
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
 * 读取设备形态与屏幕比例。
 * 返回 deviceType(phone/tablet)、orientation(portrait/landscape)、
 * screenRatio、desktopRatio 等信息；非 App 环境返回 null。
 */
export async function getDeviceFrameInfo() {
  if (!isAndroidApp()) {
    return null
  }

  try {
    const info = await NativeWallpaper.getDeviceInfo()

    if (!info) {
      return null
    }

    const screenRatio = Number(info.screenRatio) || 0
    const desktopRatio = Number(info.desktopRatio) || screenRatio

    return {
      deviceType: info.deviceType === 'tablet'
        ? 'tablet'
        : 'phone',
      orientation: info.orientation === 'landscape'
        ? 'landscape'
        : 'portrait',
      screenWidth: Number(info.screenWidth) || 0,
      screenHeight: Number(info.screenHeight) || 0,
      screenRatio,
      desktopRatio,
      smallestScreenWidthDp:
        Number(info.smallestScreenWidthDp) || 0
    }
  } catch (error) {
    console.error('读取设备信息失败:', error)
    return null
  }
}

/**
 * 设置 Android 壁纸
 *
 * 桌面与锁屏都按 screenRatio 裁剪，与 App 内预览框保持一致；
 * 原生层还会把系统期望壁纸尺寸收敛到一屏，避免被二次放大。
 *
 * @param {Object} item 壁纸数据
 * @param {'home'|'lock'|'both'} target 设置目标
 * @param {Object} frame 预览框信息：焦点位置与屏幕比例
 */
export async function setAndroidWallpaper(
  item,
  target = 'home',
  frame = null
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

  const focusX = clamp01(frame?.focusX)
  const focusY = clamp01(frame?.focusY)

  const result = await NativeWallpaper.setWallpaper({
    sources,
    target,
    focusX,
    focusY,
    screenRatio: Number(frame?.screenRatio) || 0,
    desktopRatio: Number(frame?.desktopRatio) || 0
  })

  if (!result?.success) {
    throw new Error('系统没有确认壁纸设置成功')
  }

  return result
}

function clamp01(value) {
  const number = Number(value)

  if (!Number.isFinite(number)) {
    return 0.5
  }

  return Math.min(1, Math.max(0, number))
}
