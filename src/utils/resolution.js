/**
 * 根据 bing-data 中存储的 width / height 生成分辨率展示信息。
 *
 * 档位按长边判定，兼容历史壁纸里的 1920×1080、4596×2583 等非标准尺寸：
 *   3840×2160 → 4K
 *   4596×2583 → 4K+
 *   2560×1440 → 2K
 *   1920×1080 → 1080P
 */

const TIER_THRESHOLDS = [
  { min: 7680, tier: '8K' },
  { min: 5120, tier: '5K' },
  { min: 4096, tier: '4K+' },
  { min: 3800, tier: '4K' },
  { min: 2500, tier: '2K' },
  { min: 1900, tier: '1080P' },
  { min: 1280, tier: '720P' }
]

function greatestCommonDivisor(a, b) {
  while (b) {
    const next = b
    b = a % b
    a = next
  }
  return a
}

function getAspectRatio(width, height) {
  const divisor = greatestCommonDivisor(width, height)
  if (!divisor) return ''
  const w = width / divisor
  const h = height / divisor
  if (w > 32 || h > 32) return ''
  return `${w}:${h}`
}

export function getResolutionInfo(item) {
  const width = Math.max(0, Math.round(Number(item?.width) || 0))
  const height = Math.max(0, Math.round(Number(item?.height) || 0))

  if (!width || !height) return null

  const longEdge = Math.max(width, height)
  const matched = TIER_THRESHOLDS.find(
    entry => longEdge >= entry.min
  )
  const tier = matched ? matched.tier : `${longEdge}P`
  const dimensions = `${width} × ${height}`
  const aspect = getAspectRatio(width, height)
  const megapixels = (
    (width * height) / 1_000_000
  ).toFixed(1)

  return {
    width,
    height,
    tier,
    dimensions,
    aspect,
    megapixels,
    title: `原图分辨率 ${tier} · ${dimensions}${aspect ? ` · ${aspect}` : ''} · ${megapixels} MP`,
    ariaLabel: `分辨率 ${tier}，${width} 乘 ${height} 像素`
  }
}
