
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

const RELEASE_API =
  'https://api.github.com/repos/chendada00/bing-wallpaper/releases/latest'

const RELEASE_PAGE =
  'https://github.com/chendada00/bing-wallpaper/releases/latest'

/*
 * 站内发布信息：public/download/helper-release.json 由发布流程生成，
 * APK 与版本信息都在本站，国内访问不依赖 github.com。
 *
 * App 内是本地 WebView（file:// / capacitor://localhost），
 * 相对路径 /download/... 读的是打包进 APK 的旧资源，不是线上站点，
 * 所以必须用 VITE_SITE_URL 拼出绝对地址。
 */
const SITE_URL = (
  import.meta.env.VITE_SITE_URL || ''
).replace(/\/+$/, '')

const SITE_METADATA_URL = SITE_URL
  ? `${SITE_URL}/download/helper-release.json`
  : ''

const CACHE_KEY = 'bing-wallpaper:app-update-check'
const CHECK_INTERVAL = 12 * 60 * 60 * 1000

// 站内 / GitHub 版本交叉验证结果缓存，避免每次启动都访问 GitHub
const SYNC_CHECK_KEY = 'bing-wallpaper:app-source-check'
const SYNC_CHECK_INTERVAL = 30 * 60 * 1000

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
 * 校验并整理站内发布信息。
 *
 * json 形如：
 * {
 *   version, tag, publishedAt, releaseNotes,
 *   downloads: { android: "/download/BingWallpaper-Android-v1.2.9.apk", ... }
 * }
 */
function normalizeSiteRelease(data) {
  if (!SITE_URL) {
    throw new Error('未配置站点地址')
  }

  if (!data || typeof data !== 'object') {
    throw new Error('站内发布信息格式不正确')
  }

  const version = data.version

  if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
    throw new Error('站内最新版本号格式不正确')
  }

  if (data.tag !== `v${version}`) {
    throw new Error('站内版本号和 Tag 不一致')
  }

  if (
    !data.publishedAt ||
    Number.isNaN(new Date(data.publishedAt).getTime())
  ) {
    throw new Error('站内发布时间无效')
  }

  const expectedFile =
    `BingWallpaper-Android-v${version}.apk`

  // APK 与 helper-release.json 同在 /download/，路径必须和版本号严格对应
  const expectedPath = `/download/${expectedFile}`

  if (data.downloads?.android !== expectedPath) {
    throw new Error('站内 Android 下载地址与版本号不匹配')
  }

  const apkUrl = `${SITE_URL}${data.downloads.android}`

  const parsedUrl = new URL(apkUrl)
  const siteOrigin = new URL(SITE_URL).origin

  if (
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.origin !== siteOrigin ||
    parsedUrl.pathname !== expectedPath
  ) {
    throw new Error('站内 APK 下载地址不合法')
  }

  /*
   * SITE_URL 是中文域名（如 bing.伴随.cn）。JS 的 URL 会自动转 punycode
   * 做校验，但把原始中文 host 交给 Android DownloadManager 时，
   * java.net.URL 不接受非 ASCII hostname，下载任务会创建失败，
   * 表现为「下载项没有地址、一直失败」。这里统一回写 punycode 形式。
   */
  return {
    latestVersion: version,
    apkUrl: parsedUrl.href,
    releaseUrl: RELEASE_PAGE,
    releaseNotes:
      typeof data.releaseNotes === 'string'
        ? data.releaseNotes
        : '',
    publishedAt: data.publishedAt,
    source: 'site'
  }
}

/**
 * 主源：直接读站点上的发布 json。
 */
async function fetchSiteRelease() {
  const response = await fetch(
    `${SITE_METADATA_URL}?t=${Date.now()}`,
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(15000)
    }
  )

  if (!response.ok) {
    throw new Error(
      `读取站内发布信息失败：HTTP ${response.status}`
    )
  }

  return normalizeSiteRelease(await response.json())
}

/**
 * 兜底源：GitHub Releases 最新发布。
 * 站内 json 读不到 / 格式异常 / 版本落后时走这里。
 *
 * 说明：站点把 .json 配了 CORS，但 APK 静态文件没有，WebView 内无法读取
 * APK 内容做探测；因此用「版本是否落后」作为站内 APK 是否同步部署的判断
 * 依据——发布流程里 json 与 APK 是同一次同步更新的。
 */
async function fetchGithubRelease() {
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

  return {
    latestVersion,
    apkUrl,
    releaseUrl: release.html_url,
    releaseNotes: release.body || '',
    publishedAt: release.published_at,
    source: 'github'
  }
}

/**
 * 判断站内 APK 是否已随发布同步。
 *
 * 发布流程里 helper-release.json 与 APK 是同一次部署的：若 GitHub 上已有
 * 更新版本、而站点 json 还停在旧版本，说明站点的 APK 多半没传上去
 * （旧版地址会返回 SPA 首页 HTML）。此时改用 GitHub 的真实 APK。
 *
 * GitHub 只作交叉验证，访问失败不影响站内主流程；结果做短时缓存，
 * 避免每次冷启动都访问 github.com。
 */
async function resolveFreshRelease(siteRelease) {
  const siteVersion = siteRelease.latestVersion

  // 缓存存的是「站点是否滞后」的判定；命中时无需重复访问 GitHub
  let cached = null
  try {
    cached = JSON.parse(localStorage.getItem(SYNC_CHECK_KEY) || 'null')
  } catch {
    // 缓存异常时重新校验
  }

  if (
    cached &&
    cached.siteVersion === siteVersion &&
    Date.now() - cached.checkedAt < SYNC_CHECK_INTERVAL &&
    cached.useGithub === false
  ) {
    return siteRelease
  }

  let github
  try {
    github = await fetchGithubRelease()
  } catch (error) {
    console.warn('GitHub 交叉验证不可用，沿用站内地址：', error)
    return siteRelease
  }

  // GitHub 版本更高 => 站点滞后，APK 很可能没同步部署
  const useGithub =
    compareVersions(github.latestVersion, siteVersion) > 0

  try {
    localStorage.setItem(
      SYNC_CHECK_KEY,
      JSON.stringify({ siteVersion, useGithub, checkedAt: Date.now() })
    )
  } catch {
    // 缓存写入失败不影响本次结果
  }

  /*
   * 站点滞后时整体切到 GitHub：版本号、更新说明、APK 地址取自同一次发布，
   * 避免「显示站内旧版本、却下载 GitHub 新版本 APK」的错位。
   */
  return useGithub ? github : siteRelease
}

/**
 * 检查 Android App 更新
 *
 * 站内发布 json 为主源，失败时回退 GitHub Releases，
 * 两者都失败才抛错。返回结构对 UI 保持不变。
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

  let release

  try {
    const siteRelease = await fetchSiteRelease()

    // 站内优先；仅当站点版本明显落后于 GitHub（APK 未同步）时才切 GitHub
    release = await resolveFreshRelease(siteRelease)
  } catch (error) {
    console.warn(
      '站内发布信息不可用，回退 GitHub Release：',
      error
    )

    release = await fetchGithubRelease()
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
    latestVersion: release.latestVersion,

    hasUpdate:
      compareVersions(
        release.latestVersion,
        currentVersion
      ) > 0,

    apkUrl: release.apkUrl,
    releaseUrl: release.releaseUrl,
    releaseNotes: release.releaseNotes,
    publishedAt: release.publishedAt,
    source: release.source
  }
}
