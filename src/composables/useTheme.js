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
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { isNativeApp } from '../utils/platform'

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
function applyToDocument() {
  if (typeof document === 'undefined') return

  const theme = resolvedTheme.value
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

  // 只有实际主题颜色发生变化时才播放扫光，避免「深色 -> 深色」这类无效切换闪烁
  const willChange = resolvedTheme.value !== document.documentElement.dataset.theme

  if (willChange && typeof document !== 'undefined') {
    sweepKey.value += 1
  }

  applyToDocument()
  syncNativeStatusBar()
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
        syncNativeStatusBar()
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
