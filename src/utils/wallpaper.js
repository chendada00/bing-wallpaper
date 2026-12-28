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
 * @param {'home'|'lock'|'both'} [options.target] 设置位置，缺省为桌面
 * @param {number} [options.monitor] 0 起始显示器序号；省略则应用到所有显示器
 * @returns {string}
 */
export function buildWallpaperProtocolUrl({
  sources,
  name,
  date,
  target,
  monitor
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

  // 只有明确指定的位置才写入链接，旧版助手会忽略这个参数并保持桌面行为。
  if (target && ['home', 'lock', 'both'].includes(target)) {
    params.set('target', target)
  }

  // 指定显示器序号；旧版助手会忽略这个参数并保持「所有显示器」行为。
  if (
    typeof monitor === 'number' &&
    Number.isInteger(monitor) &&
    monitor >= 0
  ) {
    params.set('monitor', String(monitor))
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
 * @param {'home'|'lock'|'both'} [target] 设置位置，缺省为桌面
 * @param {number} [monitor] 0 起始显示器序号；省略则应用到所有显示器
 * @returns {string}
 */
export function buildWallpaperUrlForItem(item, target, monitor) {
  if (!item) {
    return ''
  }

  const sources = [
    ...new Set([item.sourceImage, item.preview, item.image].filter(Boolean))
  ]

  if (sources.length === 0) {
    return ''
  }

  return buildWallpaperProtocolUrl({
    sources,
    name: item.date || '',
    date: item.date || '',
    target,
    monitor
  })
}

/**
 * 一键设置壁纸（旧接口）。
 *
 * @deprecated 用 applyWallpaperNow()，它会顺带更新「已安装」证据。
 * @param {object} item 壁纸数据
 * @returns {boolean} 是否成功发起协议调用
 */
export function setWallpaperFromItem(item) {
  return applyWallpaperNow(item) === 'applied'
}

/*
 * =========================================================
 * 协议是否已安装
 *
 * 浏览器不允许网页查询「某个自定义协议有没有注册」，也没有任何 API
 * 能查一个本机程序在不在。只能靠调起协议后的副作用去推断，而这条路
 * 有三个绕不开的坑：
 *
 *   1. 用户勾过「始终允许打开 bingwp://」之后，浏览器调起程序是静默的，
 *      助手本身没有窗口，页面既不会 blur 也不会 hidden ——
 *      「装了」和「没装」在页面里表现完全一样。
 *
 *   2. 没装时调起协议，Chrome / Edge 会弹出它自己的确认框
 *      「获取打开此'bingwp'链接的应用 … 浏览 Microsoft Store」。
 *      这是浏览器的 UI，网页关不掉、也读不到。
 *
 *   3. 每一次「静默探测」本身就是一次协议调用，等于主动给没装的人
 *      弹一次商店窗口。
 *
 * 所以静默探测既不可靠、又有副作用，不能再拿它当判据。
 *
 * ---------------------------------------------------------
 * v3：信任优先，结论写进 localStorage
 *
 *   installed → 直接调起协议，一次点击就生效
 *   missing   → 只给安装引导，不调用协议（不会再弹商店）
 *   unknown   → 先弹一次引导，让用户自己选：
 *               装过 → 「已装过？直接设置壁纸」
 *               没装 → 「下载 Windows 版助手」
 *
 * 为什么「已安装」不再设有效期：
 *   早先给过 10 分钟 TTL，并且「页面切走 2 秒再回来」就作废，本意是
 *   抓住「装完又卸载」。但现实里没人会为了卸载助手特意离开页面再回来，
 *   代价却是——装好的正常用户每隔几分钟就被弹一次「已装过？直接设置」
 *   的确认层，每次都要多点一下，比「万一真卸载了会看到一次浏览器的
 *   商店弹窗」难受得多。
 *   现在结论持久化：装过一次就永久直连，刷新、换页、隔天点都是直接生效；
 *   卸载检测降到最低优先级 —— 真卸载了，用户从页脚 / 官网重新装一次即可。
 *
 * 为什么点了「下载」就算装过：
 *   点下载基本等于「我要装」，装完回来第一次点击就能直接生效，
 *   不必再被引导问一遍。
 * =========================================================
 */

// 「装过助手」的持久化标记，存在 localStorage 里，不会随刷新丢失
const STORAGE_KEY = 'bingwp:helper-installed'

/**
 * 「确认没装」结论的有效期。
 * 只用于用户明确告诉过我们「没装」之后的一小段时间，之后重新判断。
 */
const MISSING_TTL = 20 * 1000

// 本次页面加载内的判定结果：'installed' | 'missing' | 'unknown'
let helperState = 'unknown'

// 当前结论是什么时候得出的
let stateAt = 0

/**
 * 读持久化标记：这台浏览器是不是装过助手（装过一次就一直算装过）。
 */
function readInstalledFlag() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch (error) {
    // 隐私模式下 localStorage 可能被禁用，那就退回「不确定」
    return false
  }
}

function writeInstalledFlag(installed) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return
  }

  try {
    if (installed) {
      window.localStorage.setItem(STORAGE_KEY, '1')
    } else {
      window.localStorage.removeItem(STORAGE_KEY)
    }
  } catch (error) {
    // 存不进去就算了，顶多下次多问一句
  }
}

export function getHelperState() {
  // 「确认没装」只在短时间内有效，过期后重新判断
  if (helperState === 'missing') {
    if (Date.now() - stateAt <= MISSING_TTL) {
      return 'missing'
    }

    helperState = 'unknown'
    stateAt = 0
  }

  if (helperState === 'installed' || readInstalledFlag()) {
    return 'installed'
  }

  return 'unknown'
}

export function markHelperInstalled() {
  helperState = 'installed'
  stateAt = Date.now()

  writeInstalledFlag(true)
}

/**
 * 用户明确表示「没装」，或者设置失败需要引导时调用。
 * 会同时清掉持久化标记，否则下次又直接调协议去撞商店弹窗。
 */
export function markHelperMissing() {
  helperState = 'missing'
  stateAt = Date.now()

  writeInstalledFlag(false)
}

/**
 * 清掉本次页面内的结论，让下次点击重新判断。
 *
 * 注意：默认不动 localStorage —— 关掉引导不代表「没装」，
 * 反复清掉才会回到「装好了还总弹窗」的老问题。
 *
 * @param {object} [options]
 * @param {boolean} [options.forget] 是否连持久化标记一起忘掉
 */
export function resetHelperState({ forget = false } = {}) {
  helperState = 'unknown'
  stateAt = 0

  if (forget) {
    writeInstalledFlag(false)
  }
}

/**
 * 直接调用协议设置壁纸，不做任何探测。
 *
 * 只有两种情况会走到这里：
 *   1. 已经确认装过助手（含持久化标记，刷新、隔天都算装过）；
 *   2. 用户自己在引导里点了「已装过，直接设置壁纸」。
 *
 * @param {object} item 壁纸数据
 * @param {'home'|'lock'|'both'} [target] 设置位置，缺省为桌面
 * @param {number} [monitor] 0 起始显示器序号；省略则应用到所有显示器
 * @returns {'applied'|'error'}
 */
export function applyWallpaperNow(item, target, monitor) {
  const url = buildWallpaperUrlForItem(item, target, monitor)

  if (!url) {
    return 'error'
  }

  if (!invokeWallpaperProtocol(url)) {
    return 'error'
  }

  markHelperInstalled()

  return 'applied'
}

/**
 * 带判定的一键设置壁纸。
 *
 * 优先级：装过就直接调起，不打扰；只有「这台浏览器从没装过」时
 * 才交给界面去问一句 —— 没装时调用协议就会弹出浏览器的商店窗口，
 * 那个弹窗网页关不掉也读不到，只能从源头上避免。
 *
 * @param {object} item 壁纸数据
 * @param {'home'|'lock'|'both'} [target] 设置位置，缺省为桌面
 * @param {number} [monitor] 0 起始显示器序号；省略则应用到所有显示器
 * @returns {Promise<'applied'|'confirm'|'missing'|'error'>}
 *   applied 已调起协议
 *   confirm 本浏览器从没记录过安装，没有调用任何协议
 *   missing 确认没装，直接给安装引导
 *   error   壁纸数据里没有可用图片地址
 */
export async function applyWallpaperWithDetection(item, target, monitor) {
  const url = buildWallpaperUrlForItem(item, target, monitor)

  if (!url) {
    return 'error'
  }

  const state = getHelperState()

  // 装过（本次会话或历史记录）：直接调起，一次点击就生效
  if (state === 'installed') {
    return applyWallpaperNow(item, target, monitor)
  }

  // 确认没装：不碰协议，免得弹商店
  if (state === 'missing') {
    return 'missing'
  }

  // 从没记录过：先弹一次引导，让用户选「下载」还是「已装过」
  return 'confirm'
}
