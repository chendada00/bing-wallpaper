import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import './style/motion.css'
import './style/liquid-glass.css'
import './style/app-shell.css'

// App 专用界面：真机由 Capacitor 判定，开发预览用 ?appPreview=1
import { isAppEnvironment } from './utils/platform'

if (isAppEnvironment()) {
  document.documentElement.classList.add('native-app')
}

// 主题：默认跟随系统，可在「跟随系统 / 深色 / 浅色」之间手动切换
import { useTheme } from './composables/useTheme'

/*
 * 触屏判定必须在挂载前完成：首帧就要用这个 class 决定是否启用
 * 图片揭幕滤镜、鼠标视差和全屏模糊合成层，否则会先闪一下再降级。
 *
 * 除了 (pointer: coarse)，还要看 maxTouchPoints：
 * 「平板 + 外接鼠标 / 触控板」的媒体查询会返回 hover: hover，
 * 但它依然是触屏滚动，不能按桌面那一套重效果处理。
 *
 * 统一用 html.is-touch-device 作为唯一判定来源，避免 JS 与 CSS
 * 两套判断不一致——上一轮移动端闪烁就是这种不一致造成的。
 */
const hasTouchPoints =
  typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0

const hasCoarsePointer =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(hover: none), (pointer: coarse)').matches

if (hasTouchPoints || hasCoarsePointer) {
  document.documentElement.classList.add('is-touch-device')
}

useTheme()

/*
 * 单入口挂载：画廊是 App.vue 内的一个视图（#gallery），
 * 不再单独挂载、不再 reload，主站 hash 约定（#YYYY-MM、#stories）保持不变。
 * 兼容旧版 #/gallery、#/gallery/phone、#/gallery/desktop 链接。
 */
if (/^#\/gallery(?:\/|$|\?)/.test(window.location.hash)) {
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${window.location.search}#gallery`
  )
}

createApp(App).mount('#app')
