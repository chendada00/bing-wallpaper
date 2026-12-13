/**
 * 全站共用的下载文件名规则。
 * App 与网页必须调用同一套函数，避免原生保存后名称与网页端不一致。
 */

export function safeFilePart(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[. ]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100) || 'Bing Wallpaper'
}

function itemDate(item) {
  return item?.date || 'wallpaper'
}

/** 单张壁纸原图：年月日 + 首页卡片标题，与批量壁纸命名保持一致。 */
export function wallpaperFileName(item) {
  const title = safeFilePart(item?.title || 'Bing Wallpaper')
  return `${itemDate(item)}-${title}.jpg`
}

/** 单张 AI 视界长图：网页端规则为“Bing-AI-日期-标题.png”。 */
export function aiStoryFileName(item) {
  const title = safeFilePart(
    item?.aiStory?.title ||
    item?.title ||
    'AI解读'
  )

  return `Bing-AI-${itemDate(item)}-${title}.png`
}

/** 批量下载中的单个文件：网页端规则为“日期-标题.扩展名”。 */
export function bulkItemFileName(item, type) {
  const title = safeFilePart(
    item?.aiStory?.title ||
    item?.title ||
    item?.description ||
    'Bing Wallpaper'
  )
  const extension = type === 'aiStory' ? 'png' : 'jpg'

  return `${itemDate(item)}-${title}.${extension}`
}
