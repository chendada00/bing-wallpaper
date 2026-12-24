/**
 * 显示器检测与缓存
 *
 * 网页无法直接读取本机显示器信息，也没有任何浏览器 API 能枚举物理屏幕。
 * 这里沿用项目已有的 bingwp:// 协议：网页生成一个随机端口和一次性 token，
 * 触发 bingwp://detect，本机助手枚举显示器后在 127.0.0.1:<port> 临时开一个
 * 服务返回 JSON，浏览器取走结果后该服务随即销毁、助手进程退出，不保活、不常驻。
 *
 * 为避免每次打开弹窗都调起一次助手，检测结果缓存在 localStorage：
 *   - 有缓存时直接返回，不触发协议
 *   - 用户点「重新检测」时强制重新请求并覆盖缓存
 */

import { invokeWallpaperProtocol, markHelperInstalled } from './wallpaper'

const CACHE_KEY = 'bingwp:monitors'

// 轮询窗口：助手冷启动 + 枚举显示器通常 1 秒内完成，给足 12 秒兜底
const DETECT_TIMEOUT = 12 * 1000
const POLL_INTERVAL = 220

/**
 * 读取缓存的显示器列表。
 * @returns {{count:number, monitors:Array, version?:string, detectedAt:number}|null}
 */
export function getCachedMonitors() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null
  }

  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null

    const data = JSON.parse(raw)
    if (
      !data ||
      typeof data.count !== 'number' ||
      !Array.isArray(data.monitors) ||
      data.monitors.length !== data.count
    ) {
      return null
    }
    return data
  } catch (error) {
    return null
  }
}

/**
 * 写入缓存。
 * @param {{count:number, monitors:Array, version?:string}} data
 */
export function saveMonitorsCache(data) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return
  }

  try {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        count: data.count,
        monitors: data.monitors,
        version: data.version || '',
        detectedAt: Date.now()
      })
    )
  } catch (error) {
    // 隐私模式可能禁用 localStorage，缓存失败不影响本次使用
  }
}

/** 清除缓存（换电脑 / 拔插显示器后想彻底重来时可用） */
export function clearMonitorsCache() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return
  }
  try {
    window.localStorage.removeItem(CACHE_KEY)
  } catch (error) {
    // ignore
  }
}

/** 生成随机端口与一次性 token */
function randomToken() {
  const bytes = new Uint8Array(12)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function randomPort() {
  // 49152~65535 是临时端口区间，避开常用服务端口
  return 49152 + Math.floor(Math.random() * (65535 - 49152))
}

function buildDetectProtocolUrl(port, token) {
  return `bingwp://detect?port=${port}&token=${token}`
}

/**
 * 轮询本地临时服务，直到拿到显示器列表或超时。
 */
function pollMonitors(url, timeout) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController()
    const started = Date.now()
    let timer = null
    let done = false

    const finish = (fn, value) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      controller.abort()
      fn(value)
    }

    const tick = async () => {
      if (done) return
      if (Date.now() - started > timeout) {
        finish(reject, new Error('检测超时'))
        return
      }

      try {
        const resp = await fetch(url, {
          mode: 'cors',
          cache: 'no-store',
          signal: controller.signal
        })
        if (resp.ok) {
          const data = await resp.json()
          if (data && data.ok && typeof data.count === 'number') {
            finish(resolve, data)
            return
          }
        }
      } catch (error) {
        // 助手还没起来时连接会被拒绝，继续轮询即可
      }

      if (!done) {
        timer = window.setTimeout(tick, POLL_INTERVAL)
      }
    }

    tick()
  })
}

/**
 * 检测显示器。
 *
 * @param {object} [options]
 * @param {boolean} [options.force] 是否忽略缓存、强制重新检测最新数量
 * @returns {Promise<{ok:boolean, count?:number, monitors?:Array, fromCache?:boolean, cached?:object|null, error?:string}>}
 */
export async function detectMonitors({ force = false } = {}) {
  const cached = getCachedMonitors()

  if (!force && cached) {
    return {
      ok: true,
      count: cached.count,
      monitors: cached.monitors,
      version: cached.version || '',
      detectedAt: cached.detectedAt,
      fromCache: true,
      cached
    }
  }

  const port = randomPort()
  const token = randomToken()
  const protocolUrl = buildDetectProtocolUrl(port, token)
  const localUrl = `http://127.0.0.1:${port}/monitors?token=${encodeURIComponent(token)}`

  if (!invokeWallpaperProtocol(protocolUrl)) {
    return { ok: false, cached, error: '无法调起壁纸助手' }
  }

  try {
    const data = await pollMonitors(localUrl, DETECT_TIMEOUT)
    const monitors = Array.isArray(data.monitors) ? data.monitors : []
    const result = {
      ok: true,
      count: typeof data.count === 'number' ? data.count : monitors.length,
      monitors,
      version: data.version || '',
      detectedAt: Date.now(),
      fromCache: false,
      cached: null
    }
    saveMonitorsCache(result)
    // 能成功调起助手并拿到回应，说明本机确实装了
    markHelperInstalled()
    return result
  } catch (error) {
    return {
      ok: false,
      cached,
      error: error?.message || '检测失败，请确认已安装壁纸助手'
    }
  }
}
