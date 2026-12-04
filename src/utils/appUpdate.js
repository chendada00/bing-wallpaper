
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

const RELEASE_API =
  'https://api.github.com/repos/chendada00/bing-wallpaper/releases/latest'

const CACHE_KEY = 'bing-wallpaper:app-update-check'
const CHECK_INTERVAL = 12 * 60 * 60 * 1000

/**
 * 是否 Android 原生 App
 */
export function isAndroidNativeApp() {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'android'
  )
}

/**
 * 版本号比较
 * 例如 1.2.0 > 1.1.9
 */
function compareVersions(a, b) {
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)

  for (let i = 0; i < 3; i++) {
    const diff =
      (left[i] || 0) - (right[i] || 0)

    if (diff !== 0) {
      return diff > 0 ? 1 : -1
    }
  }

  return 0
}

/**
 * 检查是否需要请求最新版本
 */
function shouldCheck(currentVersion, force) {
  if (force) return true

  try {
    const cached = JSON.parse(
      localStorage.getItem(CACHE_KEY) || 'null'
    )

    if (
      cached?.version === currentVersion &&
      Date.now() - cached.checkedAt < CHECK_INTERVAL
    ) {
      return false
    }
  } catch {
    // 缓存异常时重新请求
  }

  return true
}

/**
 * 获取 Android 当前安装版本
 */
export async function getInstalledAppVersion() {
  if (!isAndroidNativeApp()) {
    return null
  }

  const info = await App.getInfo()

  return {
    version: info.version,
    build: info.build
  }
}

/**
 * 检查 Android App 更新
 *
 * @param {boolean} force 是否强制检查
 */
export async function checkAndroidAppUpdate(
  force = false
) {
  if (!isAndroidNativeApp()) {
    return {
      supported: false
    }
  }

  const installed = await getInstalledAppVersion()

  const currentVersion = installed.version

  if (!/^\d+\.\d+\.\d+$/.test(currentVersion)) {
    throw new Error('当前 App 版本号格式不正确')
  }

  if (!shouldCheck(currentVersion, force)) {
    return {
      supported: true,
      skipped: true,
      currentVersion
    }
  }

  const response = await fetch(
    RELEASE_API,
    {
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json'
      },
      signal: AbortSignal.timeout(15000)
    }
  )

  if (!response.ok) {
    throw new Error(
      `获取最新版本失败：HTTP ${response.status}`
    )
  }

  const release = await response.json()

  if (
    release.draft ||
    release.prerelease ||
    typeof release.tag_name !== 'string'
  ) {
    throw new Error('最新发布信息不符合要求')
  }

  const match = release.tag_name.match(
    /^v?(\d+\.\d+\.\d+)$/
  )

  if (!match) {
    throw new Error('最新版本号格式不正确')
  }

  const latestVersion = match[1]

  const expectedFile =
    `BingWallpaper-Android-v${latestVersion}.apk`

  const asset = release.assets?.find(
    item => item.name === expectedFile
  )

  if (!asset?.browser_download_url) {
    throw new Error('最新版本没有提供 Android APK')
  }

  const apkUrl = asset.browser_download_url

  // 防止错误或异常下载地址
  const parsedUrl = new URL(apkUrl)

  if (
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.hostname !== 'github.com' ||
    !parsedUrl.pathname.startsWith(
      '/chendada00/bing-wallpaper/releases/download/'
    )
  ) {
    throw new Error('APK 下载地址不合法')
  }

  // 只有成功取得有效发布信息才更新缓存
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({
      version: currentVersion,
      checkedAt: Date.now()
    })
  )

  return {
    supported: true,
    currentVersion,
    latestVersion,

    hasUpdate:
      compareVersions(
        latestVersion,
        currentVersion
      ) > 0,

    apkUrl,
    releaseUrl: release.html_url,
    releaseNotes: release.body || '',
    publishedAt: release.published_at
  }
}
