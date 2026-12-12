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
 * Android App 内必须走原生插件：WebView 的 a[download] + blob: 不会落盘，
 * 之前的代码没有等待保存结果就提示成功，属于假成功。
 *
 * @returns {Promise<{success: boolean, uri?: string, name?: string, location?: string}>}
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
