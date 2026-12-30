<template>
  <section class="download-page" aria-label="下载中心">
    <header class="dl-page-head">
      <span class="dl-eyebrow">DOWNLOAD CENTER</span>
      <h1>下载中心</h1>
      <p>
        {{
          isApp
            ? '把喜欢的风景带走：单张收藏、批量打包，或在这里检查 App 版本与更新。'
            : '把喜欢的风景带走：单张收藏、批量打包，或安装壁纸助手自动换桌面。'
        }}
      </p>
    </header>

    <div class="dl-cards">
      <button
        type="button"
        class="dl-card dl-card-bulk"
        @click="emit('open-bulk')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3.5" y="4" width="17" height="16" rx="3" />
            <path d="M8 8h8M8 12h8M8 16h4" />
            <path d="M16.5 14.5 20 18l-3.5 3.5" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>批量打包下载</strong>
          <span>自选日期范围，把每日壁纸整理成 ZIP；支持普通壁纸与 AI 视界长图。</span>
          <span class="dl-card-action">选择日期并开始 <span aria-hidden="true">↗</span></span>
        </span>
      </button>

      <button
        v-if="!isApp"
        type="button"
        class="dl-card dl-card-helper"
        @click="emit('open-guide')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3.5" y="4" width="17" height="12" rx="2.5" />
            <path d="M8 20h8M12 16v4" />
            <path d="m10 8 2 2 2-2" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>壁纸助手 / 应用</strong>
          <span>下载桌面插件或最新版应用，定期自动更新壁纸，也能把今天设成桌面。</span>
          <span class="dl-card-action">查看安装方式 <span aria-hidden="true">↗</span></span>
        </span>
      </button>

      <button
        type="button"
        class="dl-card dl-card-single"
        :class="{ 'dl-card-wide': isApp }"
        @click="emit('navigate', 'home')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3.8v11m0 0 4-4m-4 4-4-4" />
            <path d="M4.5 17.5v2a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-2" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>单张壁纸</strong>
          <span>
            {{
              isApp
                ? '在首页、月份或画廊点开任意壁纸，进入大图后即可把高清原图保存到设备。'
                : '在首页点开任意一张壁纸，进入大图后即可下载预览图或高清原图。'
            }}
          </span>
          <span class="dl-card-action">回到首页挑一张 <span aria-hidden="true">↗</span></span>
        </span>
      </button>
    </div>

    <!-- App 版本与 APK 更新（仅 Android 原生 App） -->
    <section
      v-if="isApp"
      class="dl-helper dl-app"
      aria-label="App 版本与更新"
    >
      <div class="dl-helper-main">
        <span class="dl-helper-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="6" y="2.5" width="12" height="19" rx="2.6" />
            <path d="M10 5.5h4M11 18.5h2" />
          </svg>
        </span>

        <div class="dl-helper-copy">
          <div class="dl-helper-title">
            <strong>伴随·光影 App</strong>
            <span class="dl-helper-pill">Android</span>
            <span
              v-if="appInstalledVersion"
              class="dl-helper-version"
            >v{{ appInstalledVersion }}</span>
          </div>
          <p class="dl-helper-sub">
            <template v-if="appLatestVersion">
              最新版本 v{{ appLatestVersion }}
              <template v-if="appPublishedLabel"> · 发布于 {{ appPublishedLabel }}</template>
            </template>
            <template v-else>
              查看当前版本与最新发布版本，可直接下载 APK 更新包
            </template>
          </p>
        </div>
      </div>

      <div class="dl-helper-actions">
        <button
          v-if="canUpdateApp"
          type="button"
          class="dl-helper-btn dl-helper-btn-ghost"
          :disabled="appChecking"
          @click="refreshAppRelease(true)"
        >
          <svg
            class="dl-helper-refresh"
            :class="{ 'is-spinning': appChecking }"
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
          <span>{{ appChecking ? '检测中' : '检测更新' }}</span>
        </button>

        <button
          v-if="canUpdateApp && appApkUrl && appHasUpdate"
          type="button"
          class="dl-helper-btn dl-helper-btn-primary"
          :disabled="appDownloading"
          @click="downloadAppUpdate"
        >
          <span>{{ appDownloading ? '正在开始下载…' : '下载新版 APK' }}</span>
          <span aria-hidden="true">↗</span>
        </button>

        <button
          v-if="canUpdateApp && !appHasUpdate && appDownloaded"
          type="button"
          class="dl-helper-btn dl-helper-btn-ghost"
          @click="openAppDownloads"
        >
          <span>打开下载目录</span>
        </button>
      </div>

      <p
        v-if="appStatusText"
        class="dl-helper-status"
        :class="appStatusTone"
        role="status"
      >
        {{ appStatusText }}
      </p>

      <button
        type="button"
        class="dl-app-guide"
        @click="emit('open-guide')"
      >
        查看安装与更新说明 <span aria-hidden="true">↗</span>
      </button>
    </section>

    <!-- 壁纸助手版本与更新检测（仅 Windows 桌面端支持） -->
    <section
      v-if="helperUpdateSupported"
      class="dl-helper"
      aria-label="壁纸助手版本与更新"
    >
      <div class="dl-helper-main">
        <span class="dl-helper-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2.8" y="4" width="18.4" height="12.5" rx="2.4" />
            <path d="M8 20h8M12 16.5V20" />
            <path d="m9.6 8.4 2.4 2.4 2.4-2.4" />
          </svg>
        </span>

        <div class="dl-helper-copy">
          <div class="dl-helper-title">
            <strong>壁纸助手</strong>
            <span class="dl-helper-pill">桌面版</span>
            <span
              v-if="latestVersion"
              class="dl-helper-version"
            >v{{ latestVersion }}</span>
          </div>
          <p class="dl-helper-sub">
            <template v-if="publishedLabel">发布于 {{ publishedLabel }}</template>
            <template v-else>装一次即可在网页一键换桌面</template>
            <span
              v-if="installedVersion"
              class="dl-helper-installed"
            > · 本机 v{{ installedVersion }}</span>
          </p>
        </div>
      </div>

      <div class="dl-helper-actions">
        <button
          type="button"
          class="dl-helper-btn dl-helper-btn-ghost"
          :disabled="checking"
          @click="runCheck"
        >
          <svg
            class="dl-helper-refresh"
            :class="{ 'is-spinning': checking }"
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
          <span>{{ checking ? '检测中' : '检测更新' }}</span>
        </button>

        <button
          v-if="latestDownloadUrl"
          type="button"
          class="dl-helper-btn dl-helper-btn-primary"
          @click="downloadLatest"
        >
          <span>{{ hasUpdate ? '下载新版' : '下载安装' }}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      <p
        v-if="statusText"
        class="dl-helper-status"
        :class="statusTone"
        role="status"
      >
        {{ statusText }}
      </p>
    </section>

    <aside class="dl-note">
      <span class="dl-note-mark" aria-hidden="true">i</span>
      <p>
        下载的图片仅用于个人壁纸收藏。壁纸版权归原作者及相应权利方所有。
      </p>
    </aside>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  compareVersions,
  fetchHelperLatestRelease
} from '../utils/helperUpdate'
import { getCachedMonitors } from '../utils/monitors'
import { getDesktopPlatform } from '../utils/wallpaper'
import { isAppEnvironment } from '../utils/platform'
import {
  checkAndroidAppUpdate,
  isAndroidNativeApp
} from '../utils/appUpdate'
import {
  downloadUrlToSystem,
  openSystemDownloads
} from '../utils/deviceDownload'

const emit = defineEmits(['open-bulk', 'open-guide', 'navigate'])

const isApp = isAppEnvironment()
const canUpdateApp = isApp && isAndroidNativeApp()

const platform = getDesktopPlatform()
const helperUpdateSupported = !isApp && platform === 'windows'

const latestVersion = ref('')
const latestDownloadUrl = ref('')
const publishedAt = ref('')
const installedVersion = ref('')
const hasUpdate = ref(false)
const checking = ref(false)
const statusText = ref('')
const statusTone = ref('')

const publishedLabel = computed(() => {
  if (!publishedAt.value) return ''
  const d = new Date(publishedAt.value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
})

/**
 * 只读取站内 helper-release.json（与 App 更新检测同源），
 * 不触发 bingwp:// 协议，下载页用户可能还没装助手。
 * 本机版本仅从已有缓存读取，有则顺便比对是否有新版本。
 */
async function refreshRelease(showFeedback) {
  checking.value = true
  statusText.value = ''
  statusTone.value = ''

  try {
    const release = await fetchHelperLatestRelease()
    latestVersion.value = release.version
    publishedAt.value = release.publishedAt
    latestDownloadUrl.value =
      release.downloads[platform === 'macos' ? 'macos' : 'windows'] || ''

    // 本机版本只在之前检测过显示器时缓存过，纯本地读取，零副作用
    const cached = getCachedMonitors()
    installedVersion.value = cached?.version || ''

    if (cached?.version) {
      hasUpdate.value = compareVersions(release.version, cached.version) > 0
      if (hasUpdate.value) {
        statusText.value = `发现新版本 v${release.version}，本机为 v${cached.version}`
        statusTone.value = 'warn'
      } else if (showFeedback) {
        statusText.value = '已是最新版本'
        statusTone.value = 'ok'
      }
    } else if (showFeedback) {
      statusText.value = `最新版本 v${release.version}，可直接下载安装`
      statusTone.value = 'muted'
    }
  } catch {
    if (showFeedback) {
      statusText.value = '暂时无法获取版本信息，请稍后重试'
      statusTone.value = 'muted'
    }
  } finally {
    checking.value = false
  }
}

function runCheck() {
  refreshRelease(true)
}

function downloadLatest() {
  if (!latestDownloadUrl.value) return
  window.open(latestDownloadUrl.value, '_blank', 'noopener,noreferrer')
}

/* ================================
 * App 版本与 APK 更新
 * ================================ */

const appInstalledVersion = ref('')
const appLatestVersion = ref('')
const appPublishedAt = ref('')
const appApkUrl = ref('')
const appHasUpdate = ref(false)
const appChecking = ref(false)
const appDownloading = ref(false)
const appDownloaded = ref(false)
const appStatusText = ref('')
const appStatusTone = ref('')

const appPublishedLabel = computed(() => {
  if (!appPublishedAt.value) return ''
  const d = new Date(appPublishedAt.value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
})

/** 与顶栏自动检测同源，这里允许用户在下载页主动核对版本 */
async function refreshAppRelease(showFeedback = true) {
  if (!canUpdateApp || appChecking.value) return

  appChecking.value = true
  appStatusText.value = ''
  appStatusTone.value = ''

  try {
    const result = await checkAndroidAppUpdate(true)

    appInstalledVersion.value = result.currentVersion || ''
    appLatestVersion.value = result.latestVersion || ''
    appPublishedAt.value = result.publishedAt || ''
    appApkUrl.value = result.apkUrl || ''
    appHasUpdate.value = result.hasUpdate === true

    if (showFeedback) {
      if (appHasUpdate.value) {
        appStatusText.value =
          `发现新版本 v${appLatestVersion.value}，当前为 v${appInstalledVersion.value}`
        appStatusTone.value = 'warn'
      } else {
        appStatusText.value = '当前已是最新版本'
        appStatusTone.value = 'ok'
      }
    }
  } catch {
    if (showFeedback) {
      appStatusText.value = '暂时无法获取版本信息，请稍后重试'
      appStatusTone.value = 'muted'
    }
  } finally {
    appChecking.value = false
  }
}

async function downloadAppUpdate() {
  if (!appApkUrl.value || appDownloading.value) return

  appDownloading.value = true
  appStatusText.value = ''
  appStatusTone.value = ''

  try {
    const version = appLatestVersion.value

    await downloadUrlToSystem(
      appApkUrl.value,
      `BingWallpaper-Android-v${version}.apk`,
      {
        mimeType: 'application/vnd.android.package-archive',
        title: `伴随·光影 v${version} 更新包`,
        description: '下载完成后点击通知即可安装'
      }
    )

    appDownloaded.value = true
    appStatusText.value =
      '已开始下载更新包，完成后点击通知安装；文件在「下载 / BingWallpaper」'
    appStatusTone.value = 'ok'
  } catch {
    appStatusText.value = '下载失败，请稍后重试，或查看安装与更新说明'
    appStatusTone.value = 'warn'
  } finally {
    appDownloading.value = false
  }
}

async function openAppDownloads() {
  const opened = await openSystemDownloads()
  if (!opened) {
    appStatusText.value = '文件保存在「下载 / BingWallpaper」目录'
    appStatusTone.value = 'muted'
  }
}

onMounted(() => {
  if (helperUpdateSupported) {
    refreshRelease(false)
  }
  if (canUpdateApp) {
    refreshAppRelease(false)
  }
})
</script>

<style scoped>
.download-page {
  padding: 8px 0 26px;
}

.dl-page-head {
  padding: 8px 0 24px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.dl-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #6e8fb5;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.8px;
}

.dl-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7bb8e8, #a78bfa);
}

.dl-page-head h1 {
  margin: 10px 0 0;
  font-size: clamp(26px, 3.2vw, 38px);
  font-weight: 750;
  letter-spacing: -1px;
}

.dl-page-head p {
  margin: 8px 0 0;
  color: #6f7278;
  font-size: 13px;
  line-height: 1.6;
}

.dl-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 22px;
}

.dl-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;

  box-sizing: border-box;
  min-height: 164px;
  padding: 22px;

  border: 1px solid rgba(0, 0, 0, 0.075);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.7);

  color: #2d2f33;
  font: inherit;
  text-align: left;
  cursor: pointer;

  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.dl-card:hover {
  transform: translateY(-2px);
  border-color: rgba(120, 155, 205, 0.42);
  background: rgba(255, 255, 255, 0.93);
  box-shadow: 0 12px 30px rgba(60, 90, 130, 0.09);
}

.dl-card:active {
  transform: translateY(0);
}

.dl-card-single {
  grid-column: 1 / -1;
  min-height: 130px;
}

.dl-card-wide {
  grid-column: auto;
}

.dl-card-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;

  border-radius: 13px;
  background: rgba(94, 145, 201, 0.13);
  color: #4d7fb0;
}

.dl-card-icon svg {
  width: 24px;
  height: 24px;
}

.dl-card-helper .dl-card-icon {
  background: rgba(149, 136, 223, 0.13);
  color: #7565b0;
}

.dl-card-single .dl-card-icon {
  background: rgba(90, 169, 146, 0.13);
  color: #438a72;
}

.dl-card-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.dl-card-copy strong {
  font-size: 17px;
  font-weight: 750;
}

.dl-card-copy > span:nth-child(2) {
  margin-top: 7px;
  color: #6e7177;
  font-size: 12px;
  line-height: 1.6;
}

.dl-card-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: auto;
  padding-top: 14px;
  color: #5479a5;
  font-size: 11px;
  font-weight: 700;
}

.dl-helper {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
  padding: 18px 20px;
  border: 1px solid rgba(0, 0, 0, 0.075);
  border-radius: 16px;
  background:
    linear-gradient(135deg, rgba(123, 184, 232, 0.07), rgba(167, 139, 250, 0.07)),
    rgba(255, 255, 255, 0.72);
}

.dl-helper-main {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.dl-helper-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  border-radius: 13px;
  background: rgba(149, 136, 223, 0.14);
  color: #7565b0;
}

.dl-helper-icon svg {
  width: 24px;
  height: 24px;
}

.dl-helper-copy {
  min-width: 0;
}

.dl-helper-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dl-helper-title strong {
  font-size: 16px;
  font-weight: 750;
  color: #2d2f33;
}

.dl-helper-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(149, 136, 223, 0.13);
  color: #6d5da9;
  font-size: 10px;
  font-weight: 700;
}

.dl-helper-version {
  font-size: 12px;
  font-weight: 750;
  color: #4d7fb0;
  font-variant-numeric: tabular-nums;
}

.dl-helper-sub {
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #6e7177;
}

.dl-helper-installed {
  color: #4d7fb0;
  font-weight: 650;
}

.dl-helper-actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-shrink: 0;
}

.dl-helper-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 15px;
  border-radius: 10px;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.dl-helper-btn:active {
  transform: translateY(1px);
}

.dl-helper-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dl-helper-btn-ghost {
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: rgba(255, 255, 255, 0.9);
  color: #2d2f33;
}

.dl-helper-btn-ghost:hover:not(:disabled) {
  border-color: rgba(120, 155, 205, 0.5);
  background: #fff;
}

.dl-helper-btn-primary {
  border: 1px solid transparent;
  background: linear-gradient(135deg, #5b8ec4, #6f74c4);
  color: #fff;
  box-shadow: 0 4px 14px rgba(91, 142, 196, 0.25);
}

.dl-helper-btn-primary:hover {
  background: linear-gradient(135deg, #4f80b6, #6368b8);
}

.dl-helper-refresh {
  width: 14px;
  height: 14px;
}

.dl-helper-refresh.is-spinning {
  animation: dl-helper-spin 0.9s linear infinite;
}

@keyframes dl-helper-spin {
  to {
    transform: rotate(360deg);
  }
}

.dl-helper-status {
  flex: 1 0 100%;
  margin: -4px 0 0;
  padding-top: 10px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  font-size: 12px;
  line-height: 1.5;
}

.dl-helper-status.warn {
  color: #b4771f;
}

.dl-helper-status.ok {
  color: #3a8a6b;
}

.dl-helper-status.muted {
  color: #6e7177;
}

/* App 版本卡片里的次要入口 */
.dl-app-guide {
  flex: 1 0 100%;
  align-self: flex-start;
  padding: 8px 0 0;

  border: 0;
  background: transparent;

  color: #5479a5;
  font: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.dl-app-guide:hover {
  color: #3f6299;
}

html[data-theme="dark"] .dl-app-guide {
  color: #a9cbf0;
}

html[data-theme="dark"] .dl-app-guide:hover {
  color: #c9e2fa;
}

.dl-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 18px;
  padding: 14px 16px;

  border: 1px solid rgba(60, 70, 90, 0.14);
  border-radius: 12px;
  background: rgba(110, 130, 165, 0.09);
}

.dl-note-mark {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border: 1px solid rgba(70, 105, 165, 0.32);
  border-radius: 50%;
  background: rgba(90, 125, 190, 0.16);
  color: #3f6299;
  font-size: 12px;
  font-weight: 700;
}

.dl-note p {
  margin: 0;
  color: #4a5060;
  font-size: 13px;
  line-height: 1.65;
}

html[data-theme="dark"] .dl-page-head {
  border-bottom-color: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .dl-page-head h1 {
  color: #f1f1f1;
}

html[data-theme="dark"] .dl-page-head p,
html[data-theme="dark"] .dl-card-copy > span:nth-child(2) {
  color: #a6a8ae;
}

html[data-theme="dark"] .dl-note p {
  color: #c8ccd6;
}

html[data-theme="dark"] .dl-card {
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(32, 32, 35, 0.76);
  color: #ededed;
}

html[data-theme="dark"] .dl-card:hover {
  border-color: rgba(147, 182, 230, 0.4);
  background: rgba(42, 42, 46, 0.9);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
}

html[data-theme="dark"] .dl-card-copy strong {
  color: #f2f2f2;
}

html[data-theme="dark"] .dl-card-icon {
  background: rgba(134, 188, 240, 0.14);
  color: #a8d0f2;
}

html[data-theme="dark"] .dl-card-helper .dl-card-icon {
  background: rgba(178, 158, 245, 0.14);
  color: #c7b5ff;
}

html[data-theme="dark"] .dl-card-single .dl-card-icon {
  background: rgba(126, 205, 180, 0.14);
  color: #9ddcc6;
}

html[data-theme="dark"] .dl-card-action {
  color: #a9cbf0;
}

html[data-theme="dark"] .dl-helper {
  border-color: rgba(255, 255, 255, 0.1);
  background:
    linear-gradient(135deg, rgba(123, 184, 232, 0.06), rgba(167, 139, 250, 0.06)),
    rgba(32, 32, 35, 0.76);
}

html[data-theme="dark"] .dl-helper-title strong {
  color: #f2f2f2;
}

html[data-theme="dark"] .dl-helper-sub,
html[data-theme="dark"] .dl-helper-status.muted {
  color: #a6a8ae;
}

html[data-theme="dark"] .dl-helper-pill {
  background: rgba(178, 158, 245, 0.16);
  color: #c7b5ff;
}

html[data-theme="dark"] .dl-helper-version,
html[data-theme="dark"] .dl-helper-installed {
  color: #9dcbf0;
}

html[data-theme="dark"] .dl-helper-icon {
  background: rgba(178, 158, 245, 0.14);
  color: #c7b5ff;
}

html[data-theme="dark"] .dl-helper-btn-ghost {
  border-color: rgba(255, 255, 255, 0.14);
  background: rgba(45, 45, 50, 0.9);
  color: #ededed;
}

html[data-theme="dark"] .dl-helper-btn-ghost:hover:not(:disabled) {
  border-color: rgba(147, 182, 230, 0.4);
  background: rgba(55, 55, 60, 0.95);
}

html[data-theme="dark"] .dl-helper-btn-primary {
  background: linear-gradient(135deg, #4b7bb5, #6a6fc4);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
}

html[data-theme="dark"] .dl-helper-btn-primary:hover {
  background: linear-gradient(135deg, #3f6da6, #5d62b6);
}

html[data-theme="dark"] .dl-helper-status {
  border-top-color: rgba(255, 255, 255, 0.08);
}

html[data-theme="dark"] .dl-helper-status.warn {
  color: #e0aa5a;
}

html[data-theme="dark"] .dl-helper-status.ok {
  color: #7fd1ad;
}

html[data-theme="dark"] .dl-note {
  border-color: rgba(147, 182, 230, 0.24);
  background: rgba(120, 155, 215, 0.1);
}

html[data-theme="dark"] .dl-note-mark {
  border-color: rgba(147, 182, 230, 0.4);
  background: rgba(134, 188, 240, 0.16);
  color: #a8d0f2;
}

@media (max-width: 700px) {
  .download-page {
    padding-top: 4px;
  }

  .dl-page-head {
    padding-bottom: 16px;
  }

  .dl-page-head h1 {
    font-size: 25px;
  }

  .dl-page-head p {
    font-size: 11px;
  }

  .dl-cards {
    grid-template-columns: 1fr;
    gap: 10px;
    margin-top: 16px;
  }

  .dl-card {
    min-height: 130px;
    padding: 16px;
    gap: 12px;
  }

  .dl-card-single {
    grid-column: auto;
    min-height: 116px;
  }

  .dl-card-icon {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
    border-radius: 11px;
  }

  .dl-card-icon svg {
    width: 20px;
    height: 20px;
  }

  .dl-card-copy strong {
    font-size: 15px;
  }

  .dl-card-copy > span:nth-child(2) {
    margin-top: 5px;
    font-size: 11px;
  }

  .dl-card-action {
    padding-top: 10px;
    font-size: 10px;
  }

  .dl-helper {
    padding: 14px 15px;
    gap: 14px;
  }

  .dl-helper-actions {
    width: 100%;
  }

  .dl-helper-btn {
    flex: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dl-card {
    transition: none;
  }

  .dl-card:hover {
    transform: none;
  }

  .dl-helper-btn {
    transition: none;
  }

  .dl-helper-refresh.is-spinning {
    animation: none;
  }
}
</style>
