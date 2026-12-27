/**
 * 画廊「设为壁纸」：与主站共用同一套协议 / 原生插件 / 安装引导。
 * 这里只负责把画廊条目（url / id）适配成主站壁纸对象的格式。
 */
import {
  canSetDesktopWallpaper,
  getDesktopPlatform,
  applyWallpaperWithDetection,
  applyWallpaperNow
} from '../../utils/wallpaper'
import {
  isAndroidApp,
  getDeviceFrameInfo,
  setAndroidWallpaper
} from '../../utils/androidWallpaper'

export function toWallpaperItem(item) {
  return {
    sourceImage: item?.url || '',
    preview: '',
    image: item?.url || '',
    date: item?.id || ''
  }
}

/** 桌面浏览器（非 App、非移动端） */
export function isDesktopBrowser() {
  return !isAndroidApp() && canSetDesktopWallpaper()
}

/** 位置选择框的平台：App 用 android，其余按桌面系统区分 */
export function wallpaperPlatform() {
  return isAndroidApp() ? 'android' : getDesktopPlatform()
}

/** Android 原生插件需要的取景参数 */
export async function androidFramePayload() {
  const info = await getDeviceFrameInfo()
  return {
    focusX: 0.5,
    focusY: 0.5,
    screenRatio: info?.screenRatio || 0,
    desktopRatio: info?.desktopRatio || 0
  }
}

/**
 * 按用户在位置选择框里的选择执行设置。
 * @returns {Promise<'applied'|'confirm'|'missing'|'error'>}
 */
export async function setWallpaperForTarget(item, target, monitor) {
  if (isAndroidApp()) {
    const result = await setAndroidWallpaper(
      toWallpaperItem(item),
      target,
      await androidFramePayload()
    )
    if (!result?.success) throw new Error('系统没有确认设置成功')
    return 'applied'
  }

  return applyWallpaperWithDetection(toWallpaperItem(item), target, monitor)
}

/** 用户在安装引导里确认「已经装过」后直接调起协议 */
export function setWallpaperWithoutDetection(item, target, monitor) {
  return applyWallpaperNow(toWallpaperItem(item), target, monitor)
}
