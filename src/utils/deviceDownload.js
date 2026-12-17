import { registerPlugin } from '@capacitor/core'
import { isAndroidApp } from './androidWallpaper'

const NativeDownload = registerPlugin('NativeDownload')

// 单次桥接只传 1 MB 二进制（Base64 后约 1.3 MB），避免大 ZIP 撑爆 WebView 桥
const CHUNK_BYTES = 1024 * 1024

function readChunkAsBase64(chunk) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result || '')
      resolve(value.includes(',') ? value.slice(value.indexOf(',') + 1) : value)
    }
    reader.onerror = () =>
      reject(reader.error || new Error('读取文件内容失败'))
    reader.readAsDataURL(chunk)
  })
}

/**
 * 调用 Android 系统下载管理器下载线上文件。
 *
 * 相比在 WebView 里 fetch + Blob 分块写入，系统下载会显示通知栏进度、
 * 保留真实下载记录，用户能在系统「下载 / 文件」里找到文件。
 *
 * @returns {Promise<{success: boolean, downloadId?: number, name?: string,
 *   location?: string, viaSystemDownload?: boolean}>}
 */
export async function downloadUrlToSystem(url, fileName, options = {}) {
  if (!isAndroidApp()) {
    throw new Error('当前不是 Android App')
  }

  const name = String(fileName || '').trim()

  if (!url || !name) {
    throw new Error('缺少下载地址或文件名')
  }

  /*
   * Android DownloadManager 底层用 java.net.URL，不接受中文域名这类
   * 非 ASCII host（会导致下载项无地址且一直失败）。统一转成 punycode
   * 的 ASCII 地址；规整失败时保留原值，交给原生层报错。
   */
  let downloadUrl = url
  try {
    downloadUrl = new URL(url).href
  } catch {
    // 非法地址原样透传，由原生层校验并给出明确错误
  }

  const result = await NativeDownload.downloadUrl({
    url: downloadUrl,
    name,
    mimeType: options.mimeType || 'application/octet-stream',
    title: options.title || name,
    description: options.description || ''
  })

  if (!result?.success) {
    throw new Error('系统未创建下载任务')
  }

  return result
}

/** 打开系统「下载」列表 */
export async function openSystemDownloads() {
  if (!isAndroidApp()) {
    return false
  }

  try {
    await NativeDownload.openDownloads()
    return true
  } catch (error) {
    console.warn('打开系统下载列表失败:', error)
    return false
  }
}

function downloadInBrowser(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = fileName
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  // 延迟释放，给浏览器时间接管 blob
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * 把 Blob 真正保存到设备。
 *
 * Android App 内必须走原生插件：WebView 的 a[download] + blob: 不会落盘。
 * 原生层把临时文件交给系统 DownloadManager，因此通知栏和系统下载列表都可见；
 * 系统下载不可用时才回退 MediaStore 写入。
 *
 * @returns {Promise<{success: boolean, downloadId?: number, uri?: string,
 *   name?: string, location?: string, viaSystemDownload?: boolean}>}
 */
export async function saveBlobToDevice(blob, fileName, mimeType = '') {
  if (!blob || !blob.size) {
    throw new Error('文件内容为空，无法保存')
  }

  const name = String(fileName || '').trim()
  if (!name) {
    throw new Error('缺少保存文件名')
  }

  if (!isAndroidApp()) {
    downloadInBrowser(blob, name)
    return { success: true, location: 'browser' }
  }

  const beginResult = await NativeDownload.beginSave({
    name,
    mimeType: mimeType || blob.type || 'application/octet-stream',
    size: blob.size
  })
  const sessionId = beginResult?.sessionId

  if (!sessionId) {
    throw new Error('系统未返回保存任务，请重试')
  }

  try {
    for (let offset = 0; offset < blob.size; offset += CHUNK_BYTES) {
      const chunk = blob.slice(offset, Math.min(offset + CHUNK_BYTES, blob.size))
      const data = await readChunkAsBase64(chunk)
      await NativeDownload.appendChunk({ sessionId, data })
    }

    const result = await NativeDownload.finishSave({ sessionId })

    if (!result?.success) {
      throw new Error('系统未确认文件已保存，请重试')
    }

    return result
  } catch (error) {
    try {
      await NativeDownload.cancelSave({ sessionId })
    } catch {
      // 清理失败不影响主错误提示
    }
    throw error
  }
}
