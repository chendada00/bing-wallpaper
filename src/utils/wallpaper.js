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
 * 这里用「页面失焦」作为唯一判据：
 *
 *   协议被本机程序接管 → 浏览器会先弹一次确认框，或者直接启动程序，
 *   两种情况都会把焦点从页面上拿走，页面会收到 blur 或
 *   visibilitychange（切到别的窗口）。
 *
 *   协议没被接管 → 浏览器什么都不做，页面始终保有焦点。
 *
 * 之前用 navigator.userActivation.isActive 判断，实测不可靠：
 * 页面刚加载的一段时间里它可能一直是 true，而且拉起外部程序时
 * 手势也不会立刻消耗，导致装了助手也总被判成「没装」。
 *
 * 另外还有一种情况：调用协议时页面本来就没有焦点（用户先切到了
 * 别的窗口）。这种探测没有意义，不能据此断定没装。
 * =========================================================
 */

const PROBE_TIMEOUT = 1600

/**
 * 「确认没装」这个结论的有效期。
 *
 * 用户很可能在弹窗里装完助手后直接回来再点一次，不刷新页面。
 * 如果一直缓存 missing，就会永远弹引导。
 * 所以隔一段时间允许重新探测一次。
 */
const MISSING_CACHE_TTL = 20000

// 已知的探测结果：'installed' | 'missing' | 'unknown'
let helperState = 'unknown'

// 判定为 missing 的时间点
let missingAt = 0

export function getHelperState() {
  if (
    helperState === 'missing' &&
    Date.now() - missingAt > MISSING_CACHE_TTL
  ) {
    return 'unknown'
  }

  return helperState
}

export function markHelperInstalled() {
  helperState = 'installed'
  missingAt = 0
}

export function markHelperMissing() {
  helperState = 'missing'
  missingAt = Date.now()
}

/**
 * 允许外部在用户装完助手后重置状态，下一次点击重新探测。
 */
export function resetHelperState() {
  helperState = 'unknown'
  missingAt = 0
}

/**
 * 探测壁纸助手是否已安装。
 *
 * @param {object} options
 * @param {string} [options.url] 用来测试的协议链接，不传则用一个空请求
 * @returns {Promise<boolean>}
 */
export function detectWallpaperHelper({ url } = {}) {
  if (!canSetDesktopWallpaper()) {
    markHelperMissing()
    return Promise.resolve(false)
  }

  // 页面此刻是否还有焦点。没有焦点时任何结论都不可信。
  const hadFocus = document.hasFocus() && !document.hidden

  return new Promise((resolve) => {
    let settled = false

    function finish(installed) {
      if (settled) {
        return
      }

      settled = true

      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onHidden)

      window.clearTimeout(timer)

      // 只有页面本来有焦点时，结论才可信，才写入缓存
      if (hadFocus) {
        if (installed) {
          markHelperInstalled()
        } else {
          markHelperMissing()
        }
      }

      resolve(installed)
    }

    function onBlur() {
      finish(true)
    }

    function onHidden() {
      if (document.hidden) {
        finish(true)
      }
    }

    const timer = window.setTimeout(() => {
      // 超时都没失焦。页面本来有焦点 → 确实没有程序接管这个协议。
      // 页面本来无焦点 → 无法判断，按「已安装」放行，
      // 让用户真正去点一次（真装了就会成功，没装再走引导）。
      finish(!hadFocus)
    }, PROBE_TIMEOUT)

    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onHidden)

    invokeWallpaperProtocol(url || `${PROTOCOL}://probe`)
  })
}

/**
 * 带探测的设置壁纸。
 *
 * 策略：
 *   已确认装过 → 直接调用
 *   已确认没装（且在有效期内）→ 返回 missing，由界面弹引导
 *   不确定     → 先调用，同时探测；探不到失焦也按成功处理
 *
 * @param {object} item
 * @returns {Promise<'applied'|'missing'|'error'>}
 */
export async function applyWallpaperWithDetection(item) {
  const url = buildWallpaperUrlForItem(item)

  if (!url) {
    return 'error'
  }

  const state = getHelperState()

  if (state === 'installed') {
    invokeWallpaperProtocol(url)
    return 'applied'
  }

  if (state === 'missing') {
    return 'missing'
  }

  const installed = await detectWallpaperHelper({ url })

  return installed ? 'applied' : 'missing'
}
