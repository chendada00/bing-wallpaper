/**
 * 颜色工具：壁纸主色调解析、混色与首屏强调色写入。
 */

export function hexToRgb(value) {
  if (typeof value !== 'string') {
    return null
  }

  const hex = value.trim().replace('#', '')

  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return null
  }

  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16)
  }
}

export function mixHex(a, b, weight = 0.5) {
  const first = hexToRgb(a)
  const second = hexToRgb(b)

  if (!first || !second) {
    return b
  }

  const w = Math.max(0, Math.min(1, weight))
  const mix = (x, y) => Math.round(x + (y - x) * w)

  return `rgb(
    ${mix(first.r, second.r)},
    ${mix(first.g, second.g)},
    ${mix(first.b, second.b)}
  )`
}

/**
 * 根据壁纸主色调，计算首屏标题的强调色 / 辅助色 / 阴影并写入 CSS 变量。
 * 亮色图用加深版、暗色图用提亮版，保证叠在图片上的文字始终清晰。
 */
export function updateIntroTheme(item) {
  const rgb = hexToRgb(item?.color)

  if (!rgb) {
    return
  }

  const luminance =
    (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255

  const darkBackground = luminance < 0.48

  const titleColor = darkBackground
    ? mixHex(item.color, '#ffffff', 0.72)
    : mixHex(item.color, '#111111', 0.62)

  document.documentElement.style.setProperty('--intro-title-color', titleColor)

  document.documentElement.style.setProperty(
    '--intro-muted-color',
    darkBackground ? 'rgba(255,255,255,.62)' : 'rgba(25,25,25,.52)'
  )

  document.documentElement.style.setProperty(
    '--intro-shadow',
    darkBackground
      ? '0 3px 26px rgba(0,0,0,.34)'
      : '0 2px 22px rgba(255,255,255,.42)'
  )
}
