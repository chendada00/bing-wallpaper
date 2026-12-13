/**
 * =========================================================
 * 主题（浅色 / 深色）统一管理
 *
 * 设计要点：
 * 1. 默认跟随系统：system -> 系统是深色就是深色，系统是浅色就是浅色。
 * 2. 支持手动切换：light / dark 覆盖系统设置，并写入 localStorage。
 * 3. 所有深色样式统一挂在 html[data-theme="dark"] 下，
 *    不再依赖 prefers-color-scheme，避免「系统浅色 + 手动深色」失效。
 * 4. App（Capacitor）端同样生效，同时同步状态栏样式与 theme-color。
 * =========================================================
 */

import { computed, ref } from 'vue'
import { SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core'
import { isNativeApp } from '../utils/platform'

const NativeWallpaper = registerPlugin('NativeWallpaper')
const STORAGE_KEY = 'bing-wallpaper-theme'

// 主题模式：system | light | dark
const MODES = ['system', 'light', 'dark']

const THEME_COLOR = {
  light: '#f7f7f7',
  dark: '#101010'
}

const mode = ref('system')

// 系统当前是否为深色
const systemDark = ref(false)

// 主题切换时的高光扫过动画信号：每次切换主题递增，UI 层监听后播放一次扫光。
// 用递增数字而不是布尔值，保证连续点击时每次都能重新触发 CSS 动画。
const sweepKey = ref(0)

// 实际生效的主题：light | dark
const resolvedTheme = computed(() => {
  if (mode.value === 'dark') return 'dark'
  if (mode.value === 'light') return 'light'
  return systemDark.value ? 'dark' : 'light'
})

const isDark = computed(() => resolvedTheme.value === 'dark')

let initialized = false
let mediaQuery = null
let onSystemChange = null

function readStoredMode() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return MODES.includes(value) ? value : 'system'
  } catch (err) {
    return 'system'
  }
}

function persistMode(value) {
  try {
    if (value === 'system') {
      window.localStorage.removeItem(STORAGE_KEY)
    } else {
      window.localStorage.setItem(STORAGE_KEY, value)
    }
  } catch (err) {
    // 隐私模式等场景写入失败时忽略，仅当前会话生效
  }
}

/**
 * 同步到 <html>：
 * - data-theme：所有深色样式选择器依赖它
 * - color-scheme：让原生控件（滚动条、表单、输入框）跟随主题
 * - theme-color：移动端浏览器 / App 状态栏背景
 */
function writeThemeToDocument(theme) {
  const root = document.documentElement

  root.dataset.theme = theme
  root.style.colorScheme = theme

  let meta = document.querySelector('meta[name="theme-color"]')

  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    document.head.appendChild(meta)
  }

  meta.setAttribute('content', THEME_COLOR[theme])

  // WebView 原生底色同步主题，避免局部重绘时先闪出默认白色。
  if (isNativeApp()) {
    NativeWallpaper.setWebViewBackground({ color: THEME_COLOR[theme] }).catch(() => {})
  }
}

function applyToDocument() {
  if (typeof document === 'undefined') return

  writeThemeToDocument(resolvedTheme.value)
}

/**
 * 切换主题的「提交」动作：先关过渡，再翻主题。
 *
 * 顺序非常关键，这是之前反复闪的根源：
 * 原来是先改 data-theme、再到 Vue watcher（下一个微任务）里加抑制类，
 * 第一帧的 0.45s 过渡已经启动，随后又被 transition: none 掐断，
 * 于是每次点击都先「跳一下」再「定住」。连点就是连闪。
 *
 * 现在两件事在同一个任务里完成，只触发一次样式重算 + 一次绘制；
 * 抑制类用两层 rAF 移除（单层 rAF 还在同一帧绘制前，抑制不了这一次重绘）。
 */
// 抑制类的「令牌」：连续切换时，旧的那次过渡结束时不能把新过渡的抑制一起摘掉。
let suppressionSeq = 0

function commitTheme(theme, holdSignal) {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const token = ++suppressionSeq

  root.classList.add('theme-switching')

  writeThemeToDocument(theme)

  const release = () => {
    // 两层 rAF：单层 rAF 仍在本次绘制之前，抑制不住这一次重绘
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        // 期间又发生了新的切换：由新的那次负责摘除
        if (token !== suppressionSeq) return

        root.classList.remove('theme-switching')
      })
    })
  }

  /*
   * 有整页过渡（View Transition）时，抑制类必须一直挂到过渡播完。
   *
   * 如果只挂两帧就摘掉，页面会在快照「背后」启动那批 0.45s 的主题过渡：
   * 每帧重涂三张整屏纯色层 + 几十张卡片 —— 移动端顶不住，浏览器会把整页
   * 栅格降采样，糊屏就是这么来的。快照播完再摘，整页只重绘一次。
   */
  if (holdSignal && typeof holdSignal.then === 'function') {
    Promise.resolve(holdSignal)
      .catch(() => {})
      .then(release)
    return
  }

  release()
}

/**
 * 用 View Transitions 做主题切换动画。
 *
 * 浏览器会在切换前后各截一张整页快照，然后在合成层里交叉淡入 ——
 * 页面本身只重绘一次，不存在「逐帧重排上千个元素」的重绘风暴。
 * 这是目前 Chromium / Safari / Firefox 都推荐的做法，
 * 也是 Material、GitHub、Vercel 等站点现在用的方案。
 */
let activeViewTransition = null

function runViewTransition() {
  const theme = resolvedTheme.value

  // 上一次还没播完：直接跳到终点再开新的，避免动画叠加错位
  if (activeViewTransition) {
    try {
      activeViewTransition.skipTransition()
    } catch (err) {
      // skipTransition 不可用（早期实现）时忽略
    }
    activeViewTransition = null
  }

  let settle = null
  const hold = new Promise(resolve => {
    settle = resolve
  })

  let transition = null

  try {
    transition = document.startViewTransition(() => {
      commitTheme(theme, hold)
    })
  } catch (err) {
    // 页面不可见 / 已有其它整页过渡时可能抛错：退回瞬时翻色
    settle()
    commitTheme(theme)
    return
  }

  if (!transition) {
    settle()
    return
  }

  activeViewTransition = transition

  const finish = () => {
    settle()
    if (activeViewTransition === transition) {
      activeViewTransition = null
    }
  }

  Promise.resolve(transition.finished).catch(() => {}).then(finish, finish)

  // 兜底：finished 万一不 resolve，也不能让抑制类永久挂在 <html> 上
  setTimeout(finish, 1200)
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * 原生 App：状态栏 / 手势条图标颜色跟随主题。
 *
 * Capacitor 8+ 把状态栏能力内置成 SystemBars 插件，不需要额外依赖。
 * 注意枚举语义：Dark = 深色底 + 浅色图标，Light = 浅色底 + 深色图标。
 * 纯浏览器环境直接跳过。
 */
async function syncNativeStatusBar() {
  if (!isNativeApp()) return

  try {
    const style = isDark.value
      ? SystemBarsStyle.Dark
      : SystemBarsStyle.Light

    await SystemBars.setStyle({ bar: 'StatusBar', style })
    await SystemBars.setStyle({ bar: 'NavigationBar', style })
  } catch (err) {
    // 插件不可用（老版本 Capacitor / 浏览器）：保持系统默认
  }
}

function setMode(next) {
  if (!MODES.includes(next)) return

  mode.value = next
  persistMode(next)

  // 只有实际主题颜色发生变化时才播放动画，避免「深色 -> 深色」这类无效切换
  const willChange =
    resolvedTheme.value !== document.documentElement.dataset.theme

  if (!willChange) {
    applyToDocument()
    scheduleNativeStatusBar()
    return
  }

  const reduceMotion = prefersReducedMotion()
  const canUseViewTransition =
    typeof document.startViewTransition === 'function'

  if (canUseViewTransition && !reduceMotion) {
    // 推荐路径：整页快照交叉淡入，页面只重绘一次
    runViewTransition()
  } else {
    // 降级路径：瞬时翻色 + 两帧内关过渡，扫光带作为视觉过渡
    commitTheme(resolvedTheme.value)
    if (!reduceMotion) {
      sweepKey.value += 1
    }
  }

  // 原生状态栏延后同步：见 scheduleNativeStatusBar 说明
  scheduleNativeStatusBar()
}

/**
 * 原生状态栏 / 手势条样式延后同步。
 *
 * SystemBars.setStyle 会切换状态栏图标的前景模式。部分机型（尤其 MIUI）
 * 会连带触发 WebView 的 inset 重新计算，如果和页面翻色撞在同一帧，
 * 表现就是「切主题时整页闪一下」。等翻色结束（约 0.5s）再同步，
 * 肉眼几乎察觉不到延迟。
 */
let barSyncTimer = null

function scheduleNativeStatusBar(delay = 520) {
  if (!isNativeApp()) return

  if (barSyncTimer) clearTimeout(barSyncTimer)
  barSyncTimer = setTimeout(() => {
    barSyncTimer = null
    syncNativeStatusBar()
  }, delay)
}

/**
 * 在「跟随系统」和「手动」之间循环：
 * system -> dark -> light -> system
 */
function toggleTheme() {
  const order = ['system', 'dark', 'light']

  const index = order.indexOf(mode.value)
  const next = order[(index + 1) % order.length]

  setMode(next)
}

function initTheme() {
  if (initialized || typeof window === 'undefined') return

  initialized = true

  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  systemDark.value = mediaQuery.matches

  onSystemChange = event => {
    systemDark.value = event.matches

    // 跟随系统时，系统切换立即反映到页面
    if (mode.value === 'system') {
      applyToDocument()
      syncNativeStatusBar()
    }
  }

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onSystemChange)
  } else if (typeof mediaQuery.addListener === 'function') {
    mediaQuery.addListener(onSystemChange)
  }

  // App 端 WebView 在切到后台时不一定会派发系统主题变化，
  // 回到前台时重新读一次 matchMedia，保证「跟随系统」始终准确。
  if (isNativeApp() && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || mode.value !== 'system') return

      const matches = window.matchMedia('(prefers-color-scheme: dark)').matches
      if (matches !== systemDark.value) {
        systemDark.value = matches
        applyToDocument()
        // 延后再同步状态栏，避免和整页翻色撞在同一帧造成闪屏
        scheduleNativeStatusBar()
      }
    })
  }

  mode.value = readStoredMode()
  applyToDocument()
  syncNativeStatusBar()
}

/**
 * 组件内使用。
 *
 * 注意：不使用 onUnmounted 移除系统监听，
 * 主题是全局单例，监听只注册一次并跟随应用生命周期。
 */
export function useTheme() {
  initTheme()

  return {
    mode,
    systemDark,
    resolvedTheme,
    isDark,
    sweepKey,
    setMode,
    toggleTheme
  }
}

// 供非组件环境（如调试）使用
export const themeMode = mode
export const themeIsDark = isDark
