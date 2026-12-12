/**
 * 轻量 Markdown 渲染，用于展示 GitHub Release 的更新说明。
 *
 * Release 正文是外部数据，直接用 v-html 会有注入风险，
 * 所以这里统一「先 HTML 转义，再解析语法」，链接只允许 http/https。
 * 只覆盖更新说明常见语法：标题、列表、分隔线、粗斜体、行内代码、链接。
 */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * 输入的是已转义的字符串：引号已经变成 &quot;，不会逃出 href 属性。
 */
function safeUrl(value) {
  const url = String(value).trim()
  return /^https?:\/\//i.test(url) ? url : ''
}

function renderInline(text) {
  let out = escapeHtml(text)

  // 行内代码先抽出来占位，避免其中的 * 等符号被后续规则误解析
  const codes = []
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${code}</code>`)
    return `\u0000${codes.length - 1}\u0000`
  })

  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (match, label, url) => {
      const safe = safeUrl(url)
      if (!safe) return match
      return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`
    }
  )

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')

  return out.replace(/\u0000(\d+)\u0000/g, (_, index) => codes[Number(index)])
}

/** 把 Markdown 文本渲染成可安全用于 v-html 的 HTML 字符串。 */
export function renderMarkdown(source) {
  let text = String(source || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')

  /*
   * 发布工作流允许用字面 \n 表示换行，这里兼容一下；
   * 但行内代码里的 \n 是字面量（更新说明里就会写到 `\n`），
   * 先把代码段保护起来再替换，否则列表会被截断、<code> 不闭合。
   */
  const inlineCodes = []
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    inlineCodes.push(`\`${code}\``)
    return `\u0001${inlineCodes.length - 1}\u0001`
  })

  text = text
    .replace(/\\n/g, '\n')
    .replace(/\u0001(\d+)\u0001/g, (_, index) =>
      inlineCodes[Number(index)]
    )

  const lines = text.split('\n')
  const html = []

  let paragraph = []
  let listType = null
  let listItems = []

  function flushParagraph() {
    if (!paragraph.length) return
    html.push(`<p>${paragraph.map(renderInline).join('<br>')}</p>`)
    paragraph = []
  }

  function flushList() {
    if (!listType) return
    const items = listItems
      .map(item => `<li>${renderInline(item)}</li>`)
      .join('')
    html.push(`<${listType}>${items}</${listType}>`)
    listType = null
    listItems = []
  }

  function flushAll() {
    flushParagraph()
    flushList()
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      flushAll()
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flushAll()
      html.push('<hr>')
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      flushAll()
      const level = Math.min(6, heading[1].length)
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      continue
    }

    const bullet = line.match(/^[-*+]\s+(.+)$/)
    const ordered = line.match(/^\d+[.)]\s+(.+)$/)
    if (bullet || ordered) {
      const type = bullet ? 'ul' : 'ol'
      flushParagraph()
      if (listType && listType !== type) flushList()
      listType = type
      listItems.push((bullet ? bullet[1] : ordered[1]).trim())
      continue
    }

    flushList()
    paragraph.push(line)
  }

  flushAll()
  return html.join('\n')
}
