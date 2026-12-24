/**
 * 桌面壁纸助手更新检测
 *
 * 最新版本信息来自站内 public/download/helper-release.json（由发布流程生成，
 * 国内无需访问 github.com）。本机当前版本则由 bingwp://detect 临时服务顺带
 * 返回，不需要额外起服务、也不需要常驻进程。
 *
 * 检测流程与显示器检测共用同一次协议调用和缓存：
 *   1. 从 detect 结果里取本机的 version
 *   2. fetch 站内 release.json 取 latestVersion
 *   3. 版本号比对，得出是否有新版本及对应平台的下载地址
 */

import { detectMonitors } from './monitors'
import { getDesktopPlatform } from './wallpaper'

const SITE_URL = (
  import.meta.env.VITE_SITE_URL || ''
).replace(/\/+$/, '')

const RELEASE_URL = SITE_URL
  ? `${SITE_URL}/download/helper-release.json`
  : '/download/helper-release.json'

// 更新检测缓存，避免每次打开弹窗都请求远端 json
const CACHE_KEY = 'bingwp:helper-update-check'
const CHECK_INTERVAL = 6 * 60 * 60 * 1000

export function compareVersions(a, b) {
  const left = String(a || '').split('.').map(Number)
  const right = String(b || '').split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const diff = (left[i] || 0) - (right[i] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

function readCache() {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) || 'null')
  } catch {
    return null
  }
}

function writeCache(data) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // 隐私模式可能禁用 localStorage
  }
}

/**
 * 只读站内最新发布信息，不触发 bingwp:// 协议。
 * 供下载页展示最新版本号与各平台下载地址。
 * @returns {Promise<{version:string, downloads:object, releaseNotes:string, publishedAt:string}>}
 */
export async function fetchHelperLatestRelease() {
  const resp = await fetch(`${RELEASE_URL}?t=${Date.now()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000)
  })
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)

  const data = await resp.json()
  if (
    !data ||
    !/^\d+\.\d+\.\d+$/.test(data?.version || '') ||
    !data.downloads
  ) {
    throw new Error('发布信息格式不正确')
  }

  return {
    version: data.version,
    downloads: data.downloads,
    releaseNotes: data.releaseNotes || '',
    publishedAt: data.publishedAt || ''
  }
}

/**
 * 获取本机助手版本。
 * 优先复用显示器检测缓存里的 version；没有则触发一次 detect（会短暂起服务）。
 * @param {object} [options]
 * @param {boolean} [options.force] 是否强制重新检测
 * @returns {Promise<string|null>}
 */
export async function getHelperVersion({ force = false } = {}) {
  const result = await detectMonitors({ force })
  if (!result.ok) return null
  return result.version || null
}

/**
 * 检查桌面助手是否有新版本。
 *
 * @param {object} [options]
 * @param {boolean} [options.force] 是否忽略缓存强制检查
 * @param {string} [options.currentVersion] 已知的本机版本，传入则不再触发 detect
 * @returns {Promise<{supported:boolean, hasUpdate?:boolean, version?:string, latestVersion?:string, downloadUrl?:string, releaseNotes?:string, skipped?:boolean, error?:string}>}
 */
export async function checkHelperUpdate({ force = false, currentVersion } = {}) {
  const platform = getDesktopPlatform()
  if (platform !== 'windows' && platform !== 'macos') {
    return { supported: false }
  }

  const version = currentVersion || (await getHelperVersion({ force }))

  // 拿不到本机版本（多半是没装助手或检测失败），不打扰
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
    return { supported: true, hasUpdate: false, error: '无法读取本机助手版本' }
  }

  const cached = readCache()
  if (
    !force &&
    cached &&
    cached.version === version &&
    Date.now() - cached.checkedAt < CHECK_INTERVAL
  ) {
    return {
      supported: true,
      skipped: true,
      hasUpdate: cached.hasUpdate,
      version: version,
      latestVersion: cached.latestVersion,
      downloadUrl: cached.downloadUrl
    }
  }

  let latest
  try {
    latest = await fetchHelperLatestRelease()
  } catch (error) {
    return {
      supported: true,
      hasUpdate: false,
      version,
      error: error?.message || '读取最新版本信息失败'
    }
  }

  const latestVersion = latest.version
  const hasUpdate = compareVersions(latestVersion, version) > 0
  const downloadUrl =
    latest.downloads[platform === 'macos' ? 'macos' : 'windows'] || ''

  const result = {
    supported: true,
    hasUpdate,
    version,
    latestVersion,
    downloadUrl,
    releaseNotes: latest.releaseNotes
  }

  writeCache({
    version,
    hasUpdate,
    latestVersion,
    downloadUrl,
    checkedAt: Date.now()
  })

  return result
}
