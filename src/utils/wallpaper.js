/**
 * 桌面壁纸协议调用
 *
 * 浏览器无法直接修改系统壁纸，需要一个装在本机的小程序配合。
 * 该程序安装时会注册 bingwp:// 协议，网页通过协议链接把图片地址传过去，
 * 由它下载并设置壁纸。首次点击时浏览器会弹出一次「是否打开」的确认，
 * 允许之后就不再打扰。
 */

const PROTOCOL = 'bingwp'

/**
 * 安装包下载地址。
 *
 * 打包好的安装包放在 public/download/ 下，随网站一起发布，
 * 用户点一下就直接从本站下载，不需要额外的 CDN。
 */
export const HELPER_DOWNLOAD = {
  windows: '/download/BingWallpaperHelper-Setup.exe',
  macos: '/download/BingWallpaperHelper-mac.zip'
}

/**
 * 助手源码地址。
 * 用于向用户证明这是一个开源程序，代码可以自己审。
 */
export const HELPER_SOURCE_URL =
  'https://github.com/chendada00/bing-wallpaper/tree/main/wallpaper-helper'

/**
 * 当前平台。
 * @returns {'windows'|'macos'|'other'}
 */
export function getDesktopPlatform() {
  if (typeof navigator === 'undefined') {
    return 'other'
  }

  const ua = navigator.userAgent || ''
  const platform = navigator.userAgentData?.platform || navigator.platform || ''

  if (/Windows/i.test(ua) || /^Win/i.test(platform)) {
    return 'windows'
  }

  if (/Macintosh|Mac OS X/i.test(ua) || /^Mac/i.test(platform)) {
    return 'macos'
  }

  return 'other'
}

/**
 * 判断当前环境是否可能支持协议调用。
 * 移动端系统和内嵌浏览器没有注册表这个概念，直接返回 false。
 */
export function canSetDesktopWallpaper() {
  if (typeof navigator === 'undefined') {
    return false
  }

  const ua = navigator.userAgent || ''

  // 移动端不支持
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
    return false
  }

  // 桌面端需要能注册协议
  return /Windows NT|Macintosh/i.test(ua)
}

/**
 * 拼接 bingwp:// 链接。
 *
 * @param {object} options
 * @param {string[]} options.sources 图片地址，按优先级排列，程序会依次尝试
 * @param {string} options.name 保存的文件名（不含扩展名）
 * @param {string} options.date 备用文件名，通常是壁纸日期
 * @returns {string}
 */
export function buildWallpaperProtocolUrl({
  sources,
  name,
  date
}) {
  const valid = (sources || [])
    .filter(Boolean)
    .map((s) => String(s).trim())
    .filter(Boolean)

  if (valid.length === 0) {
    return ''
  }

  const params = new URLSearchParams()

  // 多个地址用逗号连接，程序会按顺序尝试
  params.set('src', valid.join(','))

  if (name) {
    params.set('name', name)
  }

  if (date) {
    params.set('date', date)
  }

  return `${PROTOCOL}://set?${params.toString()}`
}

/**
 * 触发协议调用。
 *
 * 用隐藏 iframe 而不是 location.href，这样浏览器不会被导航走，
 * 页面状态（滚动位置、已加载的图片）都能保留。
 *
 * @param {string} url
 * @returns {boolean} 是否成功发起
 */
export function invokeWallpaperProtocol(url) {
  if (!url) {
    return false
  }

  const frame = document.createElement('iframe')

  frame.style.display = 'none'
  frame.setAttribute('aria-hidden', 'true')
  frame.src = url

  document.body.appendChild(frame)

  // 协议处理程序启动后会立刻读走 src，之后这个 iframe 就没用了
  window.setTimeout(() => {
    frame.remove()
  }, 3000)

  return true
}

/**
 * 把壁纸对象转成协议链接。
 *
 * 图片优先级：sourceImage（Bing 官方加速链接）→ preview（自建镜像）。
 * 官方链接更快，挂了就自动退回镜像。
 *
 * @param {object} item 壁纸数据
 * @param {string} item.date
 * @param {string} item.title
 * @param {string} item.sourceImage
 * @param {string} item.preview
 * @param {string} item.image
 * @returns {string}
 */
export function buildWallpaperUrlForItem(item) {
  if (!item) {
    return ''
  }

  const sources = [item.sourceImage, item.preview, item.image].filter(
    Boolean
  )

  if (sources.length === 0) {
    return ''
  }

  return buildWallpaperProtocolUrl({
    sources,
    name: item.date || '',
    date: item.date || ''
  })
}

/**
 * 一键设置壁纸。
 *
 * @param {object} item 壁纸数据
 * @returns {boolean} 是否成功发起协议调用
 */
export function setWallpaperFromItem(item) {
  const url = buildWallpaperUrlForItem(item)

  if (!url) {
    return false
  }

  return invokeWallpaperProtocol(url)
}

/*
 * =========================================================
 * 协议是否已安装
 *
 * 浏览器出于安全原因，不允许网页查询「某个协议有没有注册」，
 * 调起失败也不会报错，只能靠侧信道推断。
 *
 * 这里用的是「用户手势」判断：
 *
 *   点击按钮会消耗一次手势（transient activation）。
 *   如果本机没有程序接管这个协议，浏览器什么都不做，
 *   手势会一直保留下来；
 *   如果协议被接走了，无论后面弹不弹确认框，
 *   这次手势都会被消耗掉。
 *
 * 所以在调用后 1.5 秒检查 navigator.userActivation.isActive：
 *   还有手势 → 说明调用被忽略了，即没有安装
 *   手势没了 → 说明确实交给了某个程序处理
 *
 * 这个判断比看 blur 更可靠：它不依赖窗口焦点，
 * 而且「弹了确认框但用户还没点」也会被判为已安装，不会误报。
 * =========================================================
 */

const PROBE_TIMEOUT = 1500

// 已知的探测结果：'installed' | 'missing' | 'unknown'
let helperState = 'unknown'

export function getHelperState() {
  return helperState
}

export function markHelperInstalled() {
  helperState = 'installed'
}

export function markHelperMissing() {
  helperState = 'missing'
}

/**
 * 浏览器是否支持用 userActivation 判断协议是否被接管。
 */
function supportsUserActivation() {
  return Boolean(
    typeof navigator !== 'undefined' &&
    navigator.userActivation &&
    typeof navigator.userActivation.isActive === 'boolean'
  )
}

/**
 * 探测壁纸助手是否已安装。
 *
 * 必须在用户点击的事件处理里调用（需要一次用户手势），
 * 否则一定返回 false。
 *
 * @param {object} options
 * @param {string} [options.url] 用来测试的协议链接，不传则用一个空请求
 * @returns {Promise<boolean>}
 */
export function detectWallpaperHelper({ url } = {}) {
  if (!canSetDesktopWallpaper()) {
    helperState = 'missing'
    return Promise.resolve(false)
  }

  // 老浏览器没有 userActivation，无法判断，直接当作失败，
  // 让界面给出安装引导（用户装过的话点一下就会成功）
  if (!supportsUserActivation()) {
    invokeWallpaperProtocol(url || `${PROTOCOL}://probe`)
    return Promise.resolve(false)
  }

  const hadGesture = navigator.userActivation.isActive

  invokeWallpaperProtocol(url || `${PROTOCOL}://probe`)

  return new Promise((resolve) => {
    window.setTimeout(() => {
      // 调用前本来就没有手势（比如是代码触发的），结果不可信，
      // 不写缓存，但仍然按「没装」给引导，避免静默失败
      const stillActive = navigator.userActivation.isActive

      const installed = hadGesture ? !stillActive : false

      if (hadGesture) {
        helperState = installed ? 'installed' : 'missing'
      }

      resolve(installed)
    }, PROBE_TIMEOUT)
  })
}

/**
 * 带探测的设置壁纸。
 *
 * 已经确认装过就直接调用；不确定时先探测，
 * 探不到就返回 'missing'，由界面弹出安装引导。
 *
 * @param {object} item
 * @returns {Promise<'applied'|'missing'|'error'>}
 */
export async function applyWallpaperWithDetection(item) {
  const url = buildWallpaperUrlForItem(item)

  if (!url) {
    return 'error'
  }

  if (helperState === 'installed') {
    invokeWallpaperProtocol(url)
    return 'applied'
  }

  const installed = await detectWallpaperHelper({ url })

  if (installed) {
    return 'applied'
  }

  return 'missing'
}
