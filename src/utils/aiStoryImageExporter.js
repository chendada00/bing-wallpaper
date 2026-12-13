import { createApp, nextTick } from 'vue'
import { toBlob } from 'html-to-image'
import AiStoryPanel from '../components/AiStoryPanel.vue'
import { saveBlobToDevice } from './deviceDownload'

const EXPORT_WIDTH = 560
const MAX_SIDE = 16000
const MAX_PIXELS = 24000000

function waitFrame() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

async function waitImages(root, timeoutMs = 15000) {
  const images = Array.from(root.querySelectorAll('img'))
  await Promise.all(images.map(img => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('预览图片加载超时')), timeoutMs)
      const done = () => { clearTimeout(timer); resolve() }
      img.addEventListener('load', done, { once: true })
      img.addEventListener('error', () => { clearTimeout(timer); reject(new Error('预览图片加载失败')) }, { once: true })
    })
  }))
}

function pixelRatio(width, height) {
  return Math.max(1, Math.min(3, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height))))
}

async function clipRoundedCorners(blob, width, height, radius) {
  let bitmap
  if (typeof createImageBitmap === 'function') {
    bitmap = await createImageBitmap(blob)
  } else {
    const url = URL.createObjectURL(blob)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      bitmap = image
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  try {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return blob
    const r = Math.min(radius, width / 2, height / 2)
    context.beginPath()
    context.moveTo(r, 0)
    context.lineTo(width - r, 0)
    context.quadraticCurveTo(width, 0, width, r)
    context.lineTo(width, height - r)
    context.quadraticCurveTo(width, height, width - r, height)
    context.lineTo(r, height)
    context.quadraticCurveTo(0, height, 0, height - r)
    context.lineTo(0, r)
    context.quadraticCurveTo(0, 0, r, 0)
    context.closePath()
    context.clip()
    context.drawImage(bitmap, 0, 0, width, height)
    return await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error('圆角图片处理失败')), 'image/png')
    })
  } finally {
    bitmap.close?.()
  }
}

/** 渲染独立 AI 视界卡片并返回 PNG Blob，不触发下载。 */
export async function exportAiStoryImage(item, { signal } = {}) {
  if (!item?.aiStory || typeof item.aiStory.story !== 'string' || !item.aiStory.story.trim()) {
    throw new Error('该日期没有有效的 AI 视界内容')
  }
  if (signal?.aborted) throw new DOMException('任务已取消', 'AbortError')

  const host = document.createElement('div')
  Object.assign(host.style, {
    position: 'fixed', left: '-10000px', top: '0',
    width: `${EXPORT_WIDTH}px`, minWidth: `${EXPORT_WIDTH}px`,
    maxWidth: `${EXPORT_WIDTH}px`, height: 'auto',
    overflow: 'visible', pointerEvents: 'none', zIndex: '-1'
  })
  document.body.appendChild(host)
  // 直接复用页面弹窗组件，避免独立导出卡片与页面样式逐渐不一致。
  const app = createApp(AiStoryPanel, { item, exportMode: true })
  let blob

  try {
    app.mount(host)
    await nextTick()
    if (document.fonts?.ready) await document.fonts.ready
    await waitFrame()
    const root = host.querySelector('.ai-story-dialog')
    if (!root) throw new Error('AI 视界卡片渲染失败')
    await waitImages(root)
    await waitFrame()
    if (signal?.aborted) throw new DOMException('任务已取消', 'AbortError')

    const rect = root.getBoundingClientRect()
    const width = Math.ceil(rect.width)
    const height = Math.ceil(Math.max(root.scrollHeight, rect.height))
    if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) {
      throw new Error(`截图尺寸异常：${width} × ${height}`)
    }
    const ratio = pixelRatio(width, height)
    blob = await toBlob(root, {
      pixelRatio: ratio,
      width, height, cacheBust: false, backgroundColor: 'transparent'
    })
    if (!blob?.size) throw new Error('PNG 生成失败')
    // html-to-image 的 foreignObject 在部分 Android WebView 上会丢失圆角裁切，
    // 用 Canvas 再裁一次，确保四个角真正透明，而不是被黑色填满。
    blob = await clipRoundedCorners(blob, Math.round(width * ratio), Math.round(height * ratio), 23 * ratio)
    if (signal?.aborted) throw new DOMException('任务已取消', 'AbortError')
    return blob
  } finally {
    app.unmount()
    host.remove()
  }
}

/** 将 Blob 保存到设备，返回原生保存结果（Android App 内会等待真正落盘）。 */
export function downloadAiStoryBlob(blob, fileName) {
  return saveBlobToDevice(blob, fileName, 'image/png')
}
