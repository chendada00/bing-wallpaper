/** 画廊正式数据域名（部署完成后自动生效） */
export const PRIMARY_BASE_URL = 'https://gallery.xn--xpqp35o.cn'

export const DATA_BASE_URL = (
  import.meta.env.VITE_GALLERY_DATA_BASE_URL || PRIMARY_BASE_URL
).replace(/\/+$/, '')

/** 数据仓库已设为私有，浏览器没有匿名读取途径，只保留部署域名这一个数据源 */
export const DATA_BASE_CANDIDATES = [DATA_BASE_URL]

export function imageUrl(item, base = DATA_BASE_URL) {
  if (!item || !item.path) return ''
  return `${base.replace(/\/+$/, '')}/${item.path.replace(/^\/+/, '')}`
}

export function dominantTint(color, alpha = 0.22) {
  if (!/^#[0-9a-f]{6}$/i.test(color || '')) return 'transparent'
  const r = parseInt(color.slice(1, 3), 16)
  const g = parseInt(color.slice(3, 5), 16)
  const b = parseInt(color.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** 按长边显示直观的清晰度档位，替代 "2329 × 1039" 这类宽高数字 */
export function formatResolution(width, height) {
  const long = Math.max(Number(width) || 0, Number(height) || 0)
  if (long <= 0) return ''
  if (long >= 7000) return '8K'
  if (long >= 4800) return '5K'
  if (long >= 3400) return '4K'
  if (long >= 2000) return '2K'
  if (long >= 1500) return '1080P'
  return '720P'
}
