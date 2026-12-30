<template>
  <Teleport to="body">
    <Transition name="guide-fade">
      <div
        v-if="visible"
        class="guide-mask"
        @click.self="close"
      >
        <div
          class="guide-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-title"
        >
          <!-- ================================
          * 关闭
          * ================================ -->
          <button
            type="button"
            class="guide-close"
            aria-label="关闭"
            @click="close"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <div class="guide-scroll">
            <!-- ================================
            * 标题
            * ================================ -->
            <header class="guide-head">
              <span class="guide-badge">
                {{ platformLabel }}
              </span>

              <h2 id="guide-title" class="guide-title">
                {{ headline }}
              </h2>

              <p class="guide-subtitle">
                {{ subtitle }}
              </p>
            </header>

            <!-- ================================
            * 操作区（放在最上面，方便点）
            * ================================ -->
            <div class="guide-actions">
              <button
                v-if="mode === 'install' && downloadUrl && !isUpToDate"
                type="button"
                class="guide-cta"
                @click="download"
              >
                <span class="guide-cta-icon" aria-hidden="true">
                  ↓
                </span>

                <span class="guide-cta-text">
                  <strong>{{ ctaTitle }}</strong>
                  <small>{{ ctaMeta }}</small>
                </span>
              </button>

              <!-- 已是最新版：不展示下载按钮，仅显示状态（与 App 一致） -->
              <div
                v-else-if="mode === 'install' && isUpToDate"
                class="guide-uptodate"
              >
                <span class="guide-uptodate-icon" aria-hidden="true">✓</span>

                <span class="guide-uptodate-text">
                  <strong>已是最新版</strong>
                  <small>{{ upToDateMeta }}</small>
                </span>
              </div>

              <p
                v-if="downloadError"
                class="guide-release-error"
              >
                {{ downloadError }}
              </p>

              <p
                v-if="downloadNotice"
                class="guide-download-notice"
              >
                {{ downloadNotice }}
                <button
                  type="button"
                  class="guide-download-open"
                  @click="viewDownloads"
                >打开下载目录</button>
              </p>

              <!-- 没有对应平台安装包：只在确实没有下载按钮时提示 -->
              <p
                v-if="
                  mode === 'install' &&
                  !downloadUrl &&
                  !downloadError &&
                  !releaseLoading &&
                  !releaseLoadFailed
                "
                class="guide-unsupported"
              >
                {{ unsupportedText }}
              </p>

              <a
                v-if="mode === 'install'"
                class="guide-release-link"
                :href="releasePageUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span class="guide-release-link-left">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M9 19c-5 1.5-5-2.5-7-3" />
                    <path d="M16 22v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                  </svg>

                  <span>查看所有版本和更新日志</span>
                </span>

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M7 17 17 7" />
                  <path d="M7 7h10v10" />
                </svg>
              </a>

              <!-- 装过但本页还没确认过的用户，给一个直接设置的入口 -->
              <button
                v-if="showApply && platform !== 'android'"
                type="button"
                class="guide-secondary"
                @click="apply"
              >
                {{
                  mode === 'install'
                    ? '✅ 已装过？直接设置壁纸'
                    : '🔄 再试一次（直接设置）'
                }}
              </button>
            </div>
            <!-- 最新发布版本信息 -->
            <div
              v-if="releaseInfo && mode === 'install'"
              class="guide-release-meta"
            >
              <div class="guide-release-main">
                <div class="guide-release-version">
                  <span class="guide-release-label">
                    LATEST RELEASE
                  </span>

                  <strong>v{{ releaseInfo.version }}</strong>
                </div>

                <div class="guide-release-right">
                  <span class="guide-release-official">
                    <span class="guide-release-dot"></span>
                    {{ isUpToDate ? '已是最新版' : '正式版' }}
                  </span>

                  <button
                    v-if="platform === 'windows'"
                    type="button"
                    class="guide-release-check"
                    :disabled="releaseLoading || updateChecking"
                    @click="runUpdateCheck"
                  >
                    <svg
                      class="guide-release-check-icon"
                      :class="{ 'is-spinning': releaseLoading || updateChecking }"
                      xmlns="http://www.w3.org/2000/svg"
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                      <path d="M20 4v7h-7" />
                    </svg>
                    <span>
                      {{
                        releaseLoading || updateChecking ? '检测中' : '检测更新'
                      }}
                    </span>
                  </button>
                </div>
              </div>

              <p
                v-if="nativeAndroid && releaseInfo.currentVersion"
                class="guide-release-current"
              >
                当前安装版本 v{{ releaseInfo.currentVersion }}
              </p>

              <div class="guide-release-date">
                <span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>

                  发布时间
                </span>

                <time :datetime="releasePublishedAt">
                  {{ formattedReleaseTime }}
                </time>
              </div>

              <p
                v-if="updateCheckText"
                class="guide-release-check-status"
                :class="updateCheckTone"
                role="status"
              >
                {{ updateCheckText }}
              </p>
            </div>

            <!-- 正在读取发布信息 -->
            <p
              v-else-if="mode === 'install' && releaseLoading"
              class="guide-release-loading"
            >
              正在获取最新安装包...
            </p>

            <!-- 获取失败时，不回退下载旧文件 -->
            <p
              v-else-if="mode === 'install' && releaseLoadFailed"
              class="guide-release-error"
            >
              暂时无法获取最新安装包。

              <a
                :href="releasePageUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                前往 GitHub Releases 查看
              </a>
            </p>
            <!-- ================================
            * 未安装：三步
            * ================================ -->
            <ol
              v-if="mode === 'install'"
              class="guide-steps"
            >
              <li
                v-for="(step, index) in steps"
                :key="index"
                class="guide-step"
              >
                <span class="guide-step-icon">
                  {{ step.icon }}
                </span>
                <span class="guide-step-text">
                  {{ step.text }}
                </span>
              </li>
            </ol>

            <!-- ================================
            * 已安装但设置失败
            * ================================ -->
            <ol
              v-else
              class="guide-steps"
            >
              <li
                v-for="(reason, index) in troubleshoot"
                :key="index"
                class="guide-step"
              >
                <span class="guide-step-icon">
                  {{ reason.icon }}
                </span>
                <span class="guide-step-text">
                  {{ reason.text }}
                </span>
              </li>
            </ol>

            <!-- ================================
            * 底注：安全说明 + 信任说明，各一行
            * ================================ -->
            <p class="guide-safe">
              不含病毒、捆绑和推广，随时可在「设置 › 应用」里卸载。
            </p>

            <p class="guide-trust">
              代码公开，只下载图片和设置壁纸，不常驻后台、不上报数据。
              <a
                :href="sourceUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                查看源码 ↗
              </a>
            </p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import {
  HELPER_SOURCE_URL,
  getDesktopPlatform,
  markHelperInstalled
} from '../utils/wallpaper'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },

  // 'install' 未安装引导；'troubleshoot' 已安装但没成功
  mode: {
    type: String,
    default: 'install'
  },

  /**
   * 是否显示「已装过，直接设置壁纸」入口。
   *
   * 页面无法判断本机到底装没装，所以「情况不明」时由用户自己选：
   * 不提供这个入口的地方（比如页脚的安装说明）就不用传。
   */
  showApply: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'apply'])

import {
  downloadUrlToSystem,
  openSystemDownloads
} from '../utils/deviceDownload'

import { isAndroidBrowser } from '../utils/platform'
import { isAndroidApp } from '../utils/androidWallpaper'
import { checkAndroidAppUpdate } from '../utils/appUpdate'
import { compareVersions, getHelperVersion } from '../utils/helperUpdate'
import { getCachedMonitors } from '../utils/monitors'

const nativeAndroid = isAndroidApp()

const platform =
  nativeAndroid || isAndroidBrowser()
    ? 'android'
    : getDesktopPlatform()

const sourceUrl = platform === 'android'
  ? 'https://github.com/chendada00/bing-wallpaper/tree/main/android'
  : HELPER_SOURCE_URL

const platformLabel = computed(() => {
  if (platform === 'windows') return 'Windows'

  if (platform === 'macos') {
    return 'macOS（未测试，有问题GitHub反馈）'
  }

  if (platform === 'android') {
    return nativeAndroid ? 'Android App' : 'Android'
  }

  return '桌面端'
})

const headline = computed(() => {
  if (nativeAndroid) {
    return 'App 更新'
  }

  if (platform === 'android') {
    return '下载 Android 版 App'
  }

  if (props.mode === 'troubleshoot') {
    return '壁纸助手故障排查'
  }

  return '安装 Bing 壁纸助手'
})

const ctaTitle = computed(() => {
  if (nativeAndroid) {
    return isUpToDate.value ? '已是最新版本' : '更新到最新版本'
  }

  if (platform === 'android') {
    return '下载 Android APK'
  }

  if (platform === 'macos') {
    return '下载 macOS 版本'
  }

  if (platform === 'windows') {
    return '下载 Windows 安装包'
  }

  return '下载壁纸助手'
})

const isMac = computed(() => platform === 'macos')


const releaseInfo = ref(null)
const releaseLoading = ref(false)
const releaseLoadFailed = ref(false)
const downloadError = ref('')
const downloadNotice = ref('')
const updateCheckText = ref('')
const updateCheckTone = ref('')
const localHelperVersion = ref('')
const updateChecking = ref(false)

/**
 * 点击「检测更新」：重新读取站内 helper-release.json 拿到最新版本，
 * 再强制触发一次 bingwp://detect，实时读取本机已安装助手的版本号后比对。
 * 不使用显示器检测缓存里的 version，避免本机升级/降级后仍拿旧版本判断。
 */
async function runUpdateCheck() {
  if (releaseLoading.value || updateChecking.value) return

  /* 保留原有状态行的位置与高度，只更新文案，避免整块消失造成闪烁 */
  updateCheckText.value = '检测中…'
  updateCheckTone.value = 'muted'

  updateChecking.value = true

  try {
    await loadReleaseInfo({ refreshing: true })

    const latest = releaseInfo.value?.version
    if (!latest) {
      updateCheckText.value = '暂时无法获取版本信息，请稍后重试'
      updateCheckTone.value = 'muted'
      return
    }

    // 强制重新 detect，读取本机实际安装的助手版本
    const installed = (await getHelperVersion({ force: true })) || ''
    localHelperVersion.value = installed

    if (installed) {
      if (compareVersions(latest, installed) > 0) {
        updateCheckText.value = `发现新版本 v${latest}，本机为 v${installed}`
        updateCheckTone.value = 'warn'
      } else {
        updateCheckText.value = `已是最新版本 v${installed}`
        updateCheckTone.value = 'ok'
      }
    } else {
      updateCheckText.value = `最新版本 v${latest}，未读取到本机助手版本，可直接下载安装`
      updateCheckTone.value = 'muted'
    }
  } finally {
    updateChecking.value = false
  }
}

/* 已装版本与最新版本一致时，只展示「已是最新版」状态，不再提供下载按钮
 * - App 内：由 checkAndroidAppUpdate 的 hasUpdate 判断
 * - Windows 桌面：本机助手版本（检测显示器时顺带缓存）不低于最新版即视为最新
 */
const isUpToDate = computed(() => {
  if (nativeAndroid) {
    return releaseInfo.value?.hasUpdate === false
  }

  if (
    platform === 'windows' &&
    localHelperVersion.value &&
    releaseInfo.value?.version
  ) {
    return (
      compareVersions(
        releaseInfo.value.version,
        localHelperVersion.value
      ) <= 0
    )
  }

  return false
})

const upToDateMeta = computed(() => {
  if (nativeAndroid) {
    return `v${releaseInfo.value?.currentVersion} · 无需更新`
  }
  return `本机 v${localHelperVersion.value} · 无需重复下载`
})

const releasePageUrl =
  'https://github.com/chendada00/bing-wallpaper/releases/'

const releasePublishedAt = computed(() => {
  return releaseInfo.value?.publishedAt || ''
})

const formattedReleaseTime = computed(() => {
  if (!releasePublishedAt.value) return ''

  const date = new Date(releasePublishedAt.value)

  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
})

const downloadUrl = computed(() => {
  if (!releaseInfo.value) {
    return ''
  }

  /* App 内用检查更新返回的绝对地址：优先本站 APK，失败时才是 GitHub */
  if (nativeAndroid) {
    return releaseInfo.value.downloads?.android || ''
  }

  const version = releaseInfo.value.version

  let expectedUrl = ''

  if (platform === 'windows') {
    expectedUrl =
      `/download/BingWallpaperHelper-Setup-v${version}.exe`

  } else if (platform === 'macos') {
    expectedUrl =
      `/download/BingWallpaperHelper-mac-v${version}.zip`

  } else if (platform === 'android') {
    expectedUrl =
      `/download/BingWallpaper-Android-v${version}.apk`
  }

  const actualUrl = releaseInfo.value.downloads?.[platform]

  return actualUrl === expectedUrl
    ? expectedUrl
    : ''
})

let releaseFetchController = null

async function loadReleaseInfo({ refreshing = false } = {}) {
  releaseFetchController?.abort()

  releaseFetchController = new AbortController()

  releaseLoading.value = true
  releaseLoadFailed.value = false

  /*
   * 刷新时保留上一次的版本信息与本机版本：
   * 否则 v-if="releaseInfo" 会先卸载整个版本卡，等网络回来再重挂，肉眼可见地闪一下。
   */
  if (!refreshing) {
    releaseInfo.value = null
    downloadError.value = ''
    downloadNotice.value = ''
    localHelperVersion.value = getCachedMonitors()?.version || ''
  }

  try {
    /*
     * 手机 App 内是 file:// 环境，读不到相对路径的 helper-release.json，
     * 走与「检查更新」相同的入口：由它读本站绝对地址的 json，
     * GitHub Releases 只作兜底，确保展示最新版本。
     */
    if (nativeAndroid) {
      const result = await checkAndroidAppUpdate(true)

      if (!result.latestVersion || !result.apkUrl) {
        throw new Error('发布信息不完整')
      }

      releaseInfo.value = {
        version: result.latestVersion,
        publishedAt: result.publishedAt,
        releaseNotes: result.releaseNotes,
        downloads: { android: result.apkUrl },
        tag: `v${result.latestVersion}`,
        currentVersion: result.currentVersion,
        hasUpdate: result.hasUpdate
      }

      return
    }

    const response = await fetch(
      `/download/helper-release.json?t=${Date.now()}`,
      {
        cache: 'no-store',
        signal: releaseFetchController.signal
      }
    )

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const data = await response.json()

    if (
      !data ||
      typeof data.version !== 'string' ||
      !/^\d+\.\d+\.\d+$/.test(data.version) ||
      !data.publishedAt ||
      !data.downloads ||
      !data.downloads[platform]
    ) {
      throw new Error('发布信息不完整')
    }

    const publishedDate = new Date(data.publishedAt)

    if (Number.isNaN(publishedDate.getTime())) {
      throw new Error('发布时间无效')
    }

    const expectedWindows =
      `/download/BingWallpaperHelper-Setup-v${data.version}.exe`

    const expectedMacos =
      `/download/BingWallpaperHelper-mac-v${data.version}.zip`

    const expectedAndroid =
      `/download/BingWallpaper-Android-v${data.version}.apk`

    const expectedUrls = {
      windows: expectedWindows,
      macos: expectedMacos,
      android: expectedAndroid
    }

    if (
      data.tag !== `v${data.version}` ||
      data.downloads[platform] !== expectedUrls[platform]
    ) {
      throw new Error('当前平台发布信息与下载地址不匹配')
    }

    releaseInfo.value = data
  } catch (error) {
    if (error.name !== 'AbortError') {
      if (refreshing && releaseInfo.value) {
        updateCheckText.value = '暂时无法获取版本信息，请稍后重试'
        updateCheckTone.value = 'muted'
      } else {
        releaseLoadFailed.value = true
      }
      console.warn('读取助手发布信息失败：', error)
    }
  } finally {
    releaseLoading.value = false
  }
}



const ctaMeta = computed(() => {
  if (nativeAndroid) {
    const current = releaseInfo.value?.currentVersion
    const latest = releaseInfo.value?.version

    if (current && latest) {
      return isUpToDate.value
        ? `v${current} · 无需更新`
        : `v${current} → v${latest} · APK 更新`
    }

    return 'APK · 系统下载后安装'
  }

  if (platform === 'android') {
    return 'APK · 下载后安装，打开 App 即可设置手机壁纸'
  }

  if (isMac.value) {
    return 'ZIP · 解压后运行 install-macos.command'
  }

  return 'EXE · 双击安装，不需要管理员权限'
})

const unsupportedText = computed(() => {
  return '当前系统暂未提供安装包。暂时只能自行下载设置壁纸。'
})


const subtitle = computed(() => {
  if (nativeAndroid) {
    return '当前已安装 Bing Wallpaper App。这里展示的是本站最新发布版本，可以直接下载更新，更新后即可一键设置手机壁纸。'
  }

  if (platform === 'android') {
    return 'Android 浏览器无法直接修改手机系统壁纸。安装 Bing Wallpaper App 后，就可以一键将喜欢的 Bing 壁纸设置为手机桌面壁纸。'
  }

  if (props.mode === 'troubleshoot') {
    return '助手可能没有运行，或者被系统拦下了。按下面的顺序查一下。'
  }

  return '网页不能直接改系统壁纸，需要安装本机助手。装过一次，以后点一下就能换。'
})

const steps = computed(() => {
  if (nativeAndroid) {
    if (isUpToDate.value) {
      return [
        { icon: '✅', text: '当前已是最新版本，可以直接浏览并设置壁纸。' }
      ]
    }

    return [
      { icon: '⬆️', text: '点击上方「更新到最新版本」，打开 APK 下载页面。' },
      { icon: '📦', text: '下载完成后打开 APK，覆盖安装即可。' },
      { icon: '🖼️', text: '回到 App 打开任意壁纸，即可一键设为手机壁纸。' }
    ]
  }

  if (isMac.value) {
    return [
      { icon: '📦', text: '解压后右键 install-macos.command，选「打开」。' },
      { icon: '🔐', text: '按提示允许它控制「系统事件」，第一次会弹窗。' },
      { icon: '🔄', text: '回来点「设为壁纸」，浏览器询问时选「始终允许」。' }
    ]
  }

  if (platform === 'windows') {
    if (isUpToDate.value) {
      return [
        { icon: '✅', text: '本机助手已是最新版本，可以直接浏览并设置壁纸。' }
      ]
    }

    return [
      { icon: '📥', text: '双击安装包，装到当前用户目录，不需要管理员权限。' },
      { icon: '🔄', text: '回来点「设为壁纸」，浏览器问「是否打开」时选「始终允许」。' },
      { icon: '⚠️', text: '弹的是「去 Microsoft Store 找应用」而不是确认框，说明没装好，重装一遍。' }
    ]
  }
  if (platform === 'android') {
    return [
      {
        icon: '📥',
        text: '点击上方按钮下载 Android APK 安装包。'
      },
      {
        icon: '📦',
        text: '下载完成后，打开 APK 文件开始安装。'
      },
      {
        icon: '🔐',
        text: '如果系统提示，请允许当前浏览器或文件管理器安装未知应用。'
      }
    ]
  }

  return [
    { icon: '📥', text: '下载并安装对应平台的版本。' },
    { icon: '🔄', text: '回来点「设为壁纸」，允许浏览器打开本地程序。' },
    { icon: '⚠️', text: '被系统拦下了，在安全设置里放行一次。' }
  ]
})

const troubleshoot = computed(() => {
  if (isMac.value) {
    return [
      { icon: '⚙️', text: '「系统设置 › 隐私与安全性 › 自动化」里勾上「系统事件」。' },
      { icon: '🌐', text: '地址栏右侧的拦截提示里，允许一次协议跳转再重试。' },
      { icon: '📦', text: '重新装一遍，或在终端执行 lsregister -f 重新注册协议。' }
    ]
  }

  if (platform === 'windows') {
    return [
      { icon: '🔍', text: '「设置 › 应用」里应该还能看到「Bing 壁纸助手」。' },
      { icon: '🌐', text: '地址栏右侧的拦截提示里，允许一次协议跳转再重试。' },
      { icon: '📦', text: '覆盖安装一遍通常就能修好，不用先卸载。' }
    ]
  }

  return [
    { icon: '🌐', text: '确认浏览器允许打开外部程序。' },
    { icon: '📦', text: '重新安装一次助手。' }
  ]
})

function close() {
  emit('close')
}

/**
 * 用户确认「这台电脑已经装过助手」，由页面去真正调起协议。
 */
function apply() {
  emit('apply')
}

async function download() {
  if (!downloadUrl.value || isUpToDate.value) {
    return
  }

  /* App 内直接交给系统下载管理器，不再跳转浏览器 */
  if (nativeAndroid) {
    try {
      downloadError.value = ''
      downloadNotice.value = ''

      const version = releaseInfo.value?.version || ''
      const fileName = `BingWallpaper-Android-v${version}.apk`

      await downloadUrlToSystem(
        downloadUrl.value,
        fileName,
        {
          mimeType: 'application/vnd.android.package-archive',
          title: `伴随·光影 v${version} 更新包`,
          description: '下载完成后点击通知即可安装'
        }
      )

      downloadNotice.value =
        '已开始下载更新包，完成后点击通知安装；' +
        '文件保存在「下载 / BingWallpaper」。'
    } catch (error) {
      console.error('App 内下载更新包失败:', error)
      downloadError.value =
        '下载失败，请稍后重试，或前往官网下载更新包。'
    }

    return
  }

  const link = document.createElement('a')

  link.href = downloadUrl.value
  link.download = ''
  document.body.appendChild(link)
  link.click()
  link.remove()

  /*
   * 点了下载就等于「我要装」，先把结论记成「装过」。
   * 这样装完回来第一次点「设为壁纸」就能直接生效，
   * 不会再被引导问一遍（正是之前每几分钟弹一次的那个毛病）。
   */
  if (platform === 'windows' || platform === 'macos') {
    markHelperInstalled()
  }
}

/** 打开系统「下载」列表，方便找到刚下载的安装包 */
async function viewDownloads() {
  const opened = await openSystemDownloads()

  if (!opened) {
    downloadNotice.value =
      '文件保存在「下载 / BingWallpaper」目录。'
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape' && props.visible) {
    event.preventDefault()
    close()
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      window.addEventListener('keydown', handleKeydown)
      updateCheckText.value = ''
      updateCheckTone.value = ''
      loadReleaseInfo({ refreshing: Boolean(releaseInfo.value) })
    } else {
      window.removeEventListener('keydown', handleKeydown)
      releaseFetchController?.abort()
    }
  },
  {
    immediate: true
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  releaseFetchController?.abort()
})
</script>

<style scoped>
/* =========================================================
 * 遮罩
 * ========================================================= */

.guide-mask {
  position: fixed;
  inset: 0;
  z-index: 100000;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: calc(20px + env(safe-area-inset-top, 0px)) 20px
    calc(20px + env(safe-area-inset-bottom, 0px));

  box-sizing: border-box;

  background: rgba(6, 8, 12, 0.7);

  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

/* =========================================================
 * 面板
 * ========================================================= */

.guide-panel {
  position: relative;

  /* 窄一点、矮一点，正文默认一屏放得下 */
  width: min(460px, 100%);
  max-height: min(88vh, 620px);

  box-sizing: border-box;

  border-radius: 18px;

  background:
    linear-gradient(
      180deg,
      rgba(30, 32, 38, 0.98),
      rgba(19, 20, 25, 0.99)
    );

  border: 1px solid rgba(255, 255, 255, 0.14);

  box-shadow:
    0 30px 70px -22px rgba(0, 0, 0, 0.8),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);

  color: rgba(255, 255, 255, 0.9);

  overflow: hidden;
}

/* 内容超出面板高度才出现滚动条，正常一屏放得下 */
.guide-scroll {
  max-height: min(88vh, 620px);

  overflow-y: auto;
  overscroll-behavior: contain;

  padding: 22px 22px 16px;

  box-sizing: border-box;

  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.guide-scroll::-webkit-scrollbar {
  width: 6px;
  background: transparent;
  border: 0;
}

.guide-scroll::-webkit-scrollbar-track,
.guide-scroll::-webkit-scrollbar-track-piece,
.guide-scroll::-webkit-scrollbar-button {
  background: transparent;
  border: 0;
}

.guide-scroll::-webkit-scrollbar-button {
  display: none;
}

.guide-scroll::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
}

/* =========================================================
 * 关闭
 * ========================================================= */

.guide-close {
  position: absolute;

  top: 12px;
  right: 12px;

  z-index: 2;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 28px;
  height: 28px;

  padding: 0;

  border: none;
  border-radius: 8px;

  background: transparent;

  color: rgba(255, 255, 255, 0.45);

  cursor: pointer;

  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.guide-close:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}

/* =========================================================
 * 标题
 * ========================================================= */

.guide-head {
  /* 给右上角关闭按钮让位 */
  padding-right: 28px;

  margin-bottom: 16px;
}

.guide-badge {
  display: inline-block;

  margin-bottom: 8px;

  padding: 2px 8px;

  border-radius: 999px;

  background: rgba(96, 165, 250, 0.14);

  border: 1px solid rgba(96, 165, 250, 0.3);

  color: #93c5fd;

  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 0.04em;
}

.guide-title {
  margin: 0 0 8px;

  font-size: 19px;
  font-weight: 650;
  line-height: 1.4;

  color: #fff;
}

.guide-subtitle {
  margin: 0;

  font-size: 12.5px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.6);
}

/* =========================================================
 * 操作区
 * ========================================================= */

.guide-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;

  margin-bottom: 18px;
}

/* 主操作：下载。整个弹窗只有这一个下载入口 */
.guide-cta {
  display: flex;
  align-items: center;
  gap: 11px;

  width: 100%;

  padding: 11px 14px;

  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 13px;

  background:
    linear-gradient(
      135deg,
      #79b6ff 0%,
      #9b93ff 100%
    );

  box-shadow: 0 12px 28px -16px rgba(121, 182, 255, 0.85);

  color: #0b1020;

  text-align: left;

  cursor: pointer;

  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.guide-cta:hover {
  transform: translateY(-1px);

  background:
    linear-gradient(
      135deg,
      #8fc3ff 0%,
      #aca5ff 100%
    );

  box-shadow: 0 16px 32px -16px rgba(121, 182, 255, 1);
}

.guide-cta:active {
  transform: translateY(0);
}

/* App 已是最新版：按钮只作为状态展示，不重复下载 */
.guide-cta:disabled {
  cursor: default;
  opacity: 0.78;
  background: linear-gradient(
    135deg,
    rgba(121, 182, 255, 0.45) 0%,
    rgba(155, 147, 255, 0.45) 100%
  );
  box-shadow: none;
  transform: none;
}

.guide-cta-icon {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 30px;
  height: 30px;

  border-radius: 9px;

  background: rgba(11, 16, 32, 0.16);

  font-size: 15px;
  font-weight: 700;

  color: #0b1020;
}

.guide-cta-text {
  flex: 1;
  min-width: 0;

  display: flex;
  flex-direction: column;
  gap: 2px;
}

.guide-cta-text strong {
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.4;

  color: #0b1020;
}

.guide-cta-text small {
  font-size: 10.5px;
  line-height: 1.5;

  color: rgba(11, 16, 32, 0.62);

  overflow-wrap: anywhere;
}

/* 已是最新版：非下载按钮，仅作状态展示 */
.guide-uptodate {
  display: flex;
  align-items: center;
  gap: 11px;

  width: 100%;

  padding: 11px 14px;

  border: 1px solid rgba(74, 222, 128, 0.22);
  border-radius: 13px;

  background: rgba(34, 197, 94, 0.08);
}

.guide-uptodate-icon {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 30px;
  height: 30px;

  border-radius: 9px;

  background: rgba(34, 197, 94, 0.16);

  color: #86efac;

  font-size: 15px;
  font-weight: 700;
}

.guide-uptodate-text {
  flex: 1;
  min-width: 0;

  display: flex;
  flex-direction: column;
  gap: 2px;
}

.guide-uptodate-text strong {
  color: #bbf7d0;

  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.4;
}

.guide-uptodate-text small {
  color: rgba(187, 247, 208, 0.62);

  font-size: 10.5px;
  line-height: 1.5;

  overflow-wrap: anywhere;
}

/* 装过但没确认过的用户 */
.guide-secondary {
  width: 100%;

  padding: 10px 14px;

  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 11px;

  background: rgba(255, 255, 255, 0.06);

  color: rgba(255, 255, 255, 0.8);

  font-size: 12.5px;
  font-weight: 600;

  cursor: pointer;

  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.guide-secondary:hover {
  background: rgba(255, 255, 255, 0.12);

  border-color: rgba(255, 255, 255, 0.24);
}

.guide-unsupported {
  padding: 12px 14px;

  border-radius: 11px;

  background: rgba(255, 255, 255, 0.05);

  border: 1px dashed rgba(255, 255, 255, 0.16);

  font-size: 11.5px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.6);
}

/* =========================================================
 * 步骤
 * ========================================================= */

.guide-steps {
  margin: 0;
  padding: 0;

  list-style: none;

  display: flex;
  flex-direction: column;
  gap: 9px;
}

.guide-step {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.guide-step-icon {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 16px;

  margin-top: 2px;

  /* emoji 换成小图标，只调大小，不参与背景装饰 */
  font-size: 13px;
  line-height: 1.6;
}

.guide-step-text {
  flex: 1;
  min-width: 0;

  font-size: 12px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.7);

  overflow-wrap: anywhere;
}

/* =========================================================
 * 底注
 * ========================================================= */

.guide-safe {
  margin: 16px 0 0;
  padding-top: 13px;

  border-top: 1px solid rgba(255, 255, 255, 0.08);

  font-size: 11px;
  line-height: 1.6;

  color: rgba(255, 255, 255, 0.52);
}

.guide-trust {
  margin: 5px 0 0;

  font-size: 11px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.42);
}

.guide-trust a {
  color: #86efac;

  text-decoration: none;
  border-bottom: 1px solid rgba(134, 239, 172, 0.35);

  transition: color 0.15s ease;
}

.guide-trust a:hover {
  color: #d1fae5;
}

/* =========================================================
 * 动画
 * ========================================================= */

.guide-fade-enter-active,
.guide-fade-leave-active {
  transition: opacity 0.22s ease;
}

.guide-fade-enter-from,
.guide-fade-leave-to {
  opacity: 0;
}

.guide-fade-enter-active .guide-panel {
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.guide-fade-enter-from .guide-panel {
  transform: translateY(16px) scale(0.97);
}

.guide-fade-leave-active .guide-panel {
  transition: transform 0.18s ease;
}

.guide-fade-leave-to .guide-panel {
  transform: translateY(8px) scale(0.99);
}

/* =========================================================
 * 小屏 / 矮屏：才允许滚动
 * ========================================================= */

@media (max-width: 560px) {
  .guide-mask {
    padding: 0;
    align-items: flex-end;
  }

  .guide-panel {
    width: 100%;
    max-height: 92vh;

    border-radius: 18px 18px 0 0;
  }

  .guide-scroll {
    max-height: 92vh;

    /* 底部抽屉贴到屏幕底边，内容要给小白条留出空间 */
    padding: 20px 18px calc(16px + env(safe-area-inset-bottom, 0px));
  }
}

/* 屏幕很矮（例如笔记本开缩放）时，压缩留白，尽量还是不出滚动 */
@media (max-height: 620px) {
  .guide-head {
    margin-bottom: 12px;
  }

  .guide-title {
    font-size: 17px;
  }

  .guide-actions {
    margin-bottom: 14px;
  }

  .guide-steps {
    gap: 7px;
  }
}
/* =========================================================
 * 助手发布时间
 * ========================================================= */

.guide-release-time {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  margin: -7px 0 16px;
  padding: 0 2px;

  font-size: 11px;
  line-height: 1.6;
}

.guide-release-time span {
  color: rgba(255, 255, 255, 0.42);
}

.guide-release-time time {
  color: rgba(255, 255, 255, 0.68);
  font-variant-numeric: tabular-nums;
}


/* =========================================================
 * 最新发布版本信息
 * ========================================================= */

.guide-release-meta {
  margin: -7px 0 16px;
  padding: 13px 15px;

  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 12px;

  background:
    linear-gradient(
      135deg,
      rgba(96, 165, 250, 0.09),
      rgba(139, 126, 255, 0.06)
    );
}

.guide-release-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.guide-release-version {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.guide-release-label {
  color: rgba(147, 197, 253, 0.72);

  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.guide-release-version strong {
  color: #dbeafe;

  font-size: 21px;
  font-weight: 750;
  line-height: 1.25;
  letter-spacing: -0.035em;

  font-variant-numeric: tabular-nums;
}

.guide-release-official {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  padding: 5px 9px;

  border: 1px solid rgba(74, 222, 128, 0.2);
  border-radius: 999px;

  background: rgba(34, 197, 94, 0.08);

  color: #86efac;

  font-size: 10px;
  font-weight: 600;
}

.guide-release-dot {
  width: 6px;
  height: 6px;

  border-radius: 50%;

  background: #4ade80;
  box-shadow: 0 0 8px rgba(74, 222, 128, 0.5);
}

.guide-release-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.guide-release-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;

  padding: 5px 10px;

  border: 1px solid rgba(147, 197, 253, 0.24);
  border-radius: 999px;

  background: rgba(96, 165, 250, 0.1);

  color: #bfdbfe;

  font-size: 10px;
  font-weight: 600;
  line-height: 1.3;
  cursor: pointer;
  transition:
    background 0.16s ease,
    border-color 0.16s ease;
}

.guide-release-check:hover:not(:disabled) {
  background: rgba(96, 165, 250, 0.2);
  border-color: rgba(147, 197, 253, 0.42);
}

.guide-release-check:disabled {
  opacity: 0.6;
  cursor: default;
}

.guide-release-check-icon.is-spinning {
  animation: guide-release-spin 0.9s linear infinite;
}

@keyframes guide-release-spin {
  to {
    transform: rotate(360deg);
  }
}

.guide-release-check-status {
  margin: 9px 0 0;
  padding-top: 9px;

  border-top: 1px solid rgba(255, 255, 255, 0.08);

  font-size: 10.5px;
  line-height: 1.5;
}

.guide-release-check-status.ok {
  color: #86efac;
}

.guide-release-check-status.warn {
  color: #fcd34d;
}

.guide-release-check-status.muted {
  color: rgba(255, 255, 255, 0.56);
}

.guide-release-date {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  margin-top: 11px;
  padding-top: 10px;

  border-top: 1px solid rgba(255, 255, 255, 0.08);

  color: rgba(255, 255, 255, 0.48);

  font-size: 10.5px;
  line-height: 1.5;
}

.guide-release-date > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.guide-release-date time {
  color: rgba(255, 255, 255, 0.76);
  font-variant-numeric: tabular-nums;
}

/* App 内额外展示已安装版本，方便与最新版本对比 */
.guide-release-current {
  margin: 9px 0 0;

  color: rgba(255, 255, 255, 0.58);

  font-size: 10.5px;
  line-height: 1.5;
}

.guide-release-loading,
.guide-release-error {
  margin: -7px 0 16px;

  font-size: 11px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.48);
}

.guide-release-error a {
  color: #93c5fd;
  text-decoration: none;
}

.guide-release-error a:hover {
  text-decoration: underline;
}

.guide-download-notice {
  margin: -7px 0 16px;

  font-size: 11px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.75);
}

.guide-download-open {
  display: inline-block;
  margin-left: 6px;
  padding: 3px 9px;

  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 8px;

  color: #93c5fd;
  background: rgba(255, 255, 255, 0.08);

  font-size: 11px;
  cursor: pointer;
}

/* =========================================================
 * GitHub 历史版本入口
 * ========================================================= */

.guide-release-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;

  width: 100%;
  box-sizing: border-box;

  padding: 10px 13px;

  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 11px;

  background: rgba(255, 255, 255, 0.045);

  color: rgba(255, 255, 255, 0.7);

  font-size: 11.5px;
  font-weight: 550;

  text-decoration: none;

  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.guide-release-link:hover {
  background: rgba(255, 255, 255, 0.09);

  border-color: rgba(147, 197, 253, 0.28);

  color: #bfdbfe;
}

.guide-release-link-left {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

.guide-release-link-left svg {
  flex-shrink: 0;
}
</style>
