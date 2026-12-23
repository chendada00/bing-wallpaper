/*
 * 为横向滚动容器挂载自定义粗滚动条，隐藏原生细滚动条。
 *
 * 用于标签数量极多（如画面意象去重后 5000+）的场景：
 * 原生滚动条滑块会被压缩到不足 1px，既难看也无法拖动。
 * 这里在滚动容器的父级 .filter-tags-wrap 内注入一条固定最小宽度的
 * 圆角轨道 + 主色滑块，支持拖动、点击跳转，并随内容与视口尺寸实时更新。
 *
 * 返回清理函数，供组件卸载或重新挂载时调用。
 */
export function mountCustomScrollbar(scrollEl, accent = '') {
  const wrap = scrollEl.parentElement
  if (!wrap || wrap.querySelector('.h-scrollbar')) return () => {}

  wrap.classList.add('filter-tags-wrap')

  const track = document.createElement('div')
  track.className = 'h-scrollbar'
  const thumb = document.createElement('div')
  thumb.className = 'h-scrollbar-thumb'
  track.appendChild(thumb)
  wrap.appendChild(track)
  if (accent) track.style.setProperty('--scroll-accent', accent)

  const maxScroll = () => Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth)

  const update = () => {
    const max = maxScroll()
    const trackWidth = track.clientWidth
    if (max <= 1 || trackWidth <= 0) {
      track.classList.remove('visible')
      wrap.classList.remove('can-scroll-right', 'can-scroll-left')
      return
    }

    const ratio = scrollEl.clientWidth / scrollEl.scrollWidth
    const thumbWidth = Math.max(40, Math.round(trackWidth * ratio))
    const travel = Math.max(0, trackWidth - thumbWidth)
    const thumbLeft = (scrollEl.scrollLeft / max) * travel

    thumb.style.width = `${thumbWidth}px`
    thumb.style.transform = `translateX(${thumbLeft}px)`
    track.classList.add('visible')
    wrap.classList.toggle('can-scroll-right', scrollEl.scrollLeft < max - 2)
    wrap.classList.toggle('can-scroll-left', scrollEl.scrollLeft > 2)
  }

  let dragging = false
  let dragStartX = 0
  let dragStartScrollLeft = 0

  const onPointerDown = event => {
    dragging = true
    dragStartX = event.clientX
    dragStartScrollLeft = scrollEl.scrollLeft
    track.setPointerCapture?.(event.pointerId)
    track.classList.add('dragging')
    event.preventDefault()
  }
  const onPointerMove = event => {
    if (!dragging) return
    const travel = Math.max(1, track.clientWidth - thumb.offsetWidth)
    const dx = event.clientX - dragStartX
    scrollEl.scrollLeft = dragStartScrollLeft + (dx / travel) * maxScroll()
  }
  const onPointerUp = () => {
    dragging = false
    track.classList.remove('dragging')
  }
  const onTrackClick = event => {
    if (event.target === thumb) return
    const rect = track.getBoundingClientRect()
    const thumbWidth = thumb.offsetWidth
    const progress = (event.clientX - rect.left - thumbWidth / 2) /
      Math.max(1, rect.width - thumbWidth)
    scrollEl.scrollLeft = Math.max(0, Math.min(1, progress)) * maxScroll()
  }

  scrollEl.addEventListener('scroll', update, { passive: true })
  track.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  track.addEventListener('click', onTrackClick)

  const observer = new ResizeObserver(update)
  observer.observe(scrollEl)
  const content = scrollEl.querySelector('.filter-tags')
  if (content) observer.observe(content)

  update()

  return () => {
    scrollEl.removeEventListener('scroll', update)
    track.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    track.removeEventListener('click', onTrackClick)
    observer.disconnect()
    track.remove()
    wrap.classList.remove('filter-tags-wrap', 'can-scroll-right', 'can-scroll-left')
  }
}
