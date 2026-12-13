
<template>
  <div v-if="isAndroid" class="app-update">

    <!-- 更新弹窗：不再提供手动检查按钮，每次打开自动检测 -->
    <Teleport to="body">
      <Transition name="update-fade">
        <div
          v-if="modalVisible"
          class="app-update-mask"
          @click.self="closeUpdate"
        >
          <section class="app-update-dialog">

            <div class="app-update-flower">
              🌺
            </div>

            <h2>发现新版本</h2>

            <p class="app-update-subtitle">
              伴随·光影有新的版本可以更新了
            </p>

            <div class="app-update-versions">
              <div>
                <small>当前版本</small>
                <strong>v{{ updateInfo.currentVersion }}</strong>
              </div>

              <span>→</span>

              <div>
                <small>最新版本</small>
                <strong class="latest">
                  v{{ updateInfo.latestVersion }}
                </strong>
              </div>
            </div>

            <div class="app-update-notes">
              <strong>更新说明</strong>

              <!-- 内容来自 GitHub Release，渲染前已在 markdown.js 中转义 -->
              <div
                class="app-update-notes-body"
                v-html="notesHtml"
              />
            </div>

            <button
              class="app-update-download"
              :disabled="downloading"
              @click="downloadUpdate"
            >
              {{ downloading ? '正在开始下载...' : '立即更新' }}
            </button>

            <button
              class="app-update-later"
              @click="viewDownloads"
            >
              查看系统下载
            </button>

            <button
              class="app-update-later"
              @click="closeUpdate"
            >
              稍后再说
            </button>

            <a
              :href="updateInfo.releaseUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="app-update-release"
            >
              查看完整更新日志
            </a>

          </section>
        </div>
      </Transition>
    </Teleport>

    <!-- 检查状态提示 -->
    <Transition name="update-fade">
      <div
        v-if="feedback"
        class="app-update-feedback"
        role="status"
      >
        {{ feedback }}
      </div>
    </Transition>

  </div>
</template>

<script setup>
import {
  computed,
  onMounted,
  onBeforeUnmount,
  ref,
  watch
} from 'vue'

import { App } from '@capacitor/app'

import {
  isAndroidNativeApp,
  checkAndroidAppUpdate
} from '../utils/appUpdate'
import {
  downloadUrlToSystem,
  openSystemDownloads
} from '../utils/deviceDownload'
import { renderMarkdown } from '../utils/markdown'
import { useOverlayHistory } from '../composables/useOverlayHistory'

const isAndroid = isAndroidNativeApp()

const checking = ref(false)
const downloading = ref(false)

const modalVisible = ref(false)

// Android 返回先关闭更新弹窗；Web 端由浏览器历史处理。
const updateOverlay = useOverlayHistory('app-update', () => {
  modalVisible.value = false
})

watch(modalVisible, visible => {
  if (visible) {
    updateOverlay.open()
  } else {
    updateOverlay.reset()
  }
})

function closeUpdate() {
  modalVisible.value = false
}

const updateInfo = ref(null)
const feedback = ref('')

// 更新说明按 Markdown 渲染，而不是把 #、-、** 原样显示出来
const notesHtml = computed(() =>
  renderMarkdown(
    updateInfo.value?.releaseNotes ||
    '优化应用体验，修复已知问题。'
  )
)

let feedbackTimer = null
let appStateListener = null
let disposed = false

/*
 * 设置壁纸时系统壁纸服务会短暂抢走前台，App 会在几百毫秒内经历一次
 * background -> active。如果每次回前台都重新拉一次 GitHub 接口并可能弹窗，
 * 用户会看到页面闪一下、状态被重置，像 App 重启了一次。
 * 这里给「回前台检查」加一个最小间隔，冷启动仍然每次都检查。
 */
const RESUME_CHECK_INTERVAL = 5 * 60 * 1000
let lastCheckAt = 0

function showFeedback(message) {
  feedback.value = message

  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
  }

  // 下载位置说明较长，留足阅读时间
  feedbackTimer = window.setTimeout(() => {
    feedback.value = ''
    feedbackTimer = null
  }, 6000)
}

/**
 * 检查更新
 *
 * 每次进入 App 都强制拉取一次最新版本，不依赖 12 小时缓存，
 * 也不展示手动检查按钮。silent=true 时只在发现新版本时弹窗，
 * 不干扰用户（「已是最新版本」「检查失败」不再提示）。
 */
async function check({ force = true, silent = true } = {}) {
  if (!isAndroid || checking.value) {
    return
  }

  checking.value = true
  lastCheckAt = Date.now()

  try {
    const result = await checkAndroidAppUpdate(force)

    if (result.hasUpdate) {
      updateInfo.value = result
      modalVisible.value = true
      return
    }

    if (!silent && force && !result.skipped) {
      showFeedback('当前已经是最新版本')
    }

  } catch (error) {
    console.error('检查 App 更新失败:', error)

    if (!silent && force) {
      showFeedback('检查更新失败，请稍后重试')
    }

  } finally {
    checking.value = false
  }
}

/**
 * 在 App 内下载 APK 更新包。
 *
 * 交给系统下载管理器，不再跳转浏览器：通知栏能看到进度，
 * 下载完成后点击通知即可安装，也能在系统「下载」里找到。
 */
async function downloadUpdate() {
  if (!updateInfo.value?.apkUrl || downloading.value) {
    return
  }

  downloading.value = true

  try {
    const version = updateInfo.value.latestVersion
    const fileName = `BingWallpaper-Android-v${version}.apk`

    await downloadUrlToSystem(
      updateInfo.value.apkUrl,
      fileName,
      {
        mimeType: 'application/vnd.android.package-archive',
        title: `伴随·光影 v${version} 更新包`,
        description: '下载完成后点击通知即可安装'
      }
    )

    closeUpdate()

    showFeedback(
      '已开始下载更新包，完成后点击通知安装；文件在「下载 / BingWallpaper」'
    )

  } catch (error) {
    console.error('下载 APK 更新包失败:', error)

    showFeedback('下载失败，请前往 GitHub Releases 手动下载')

  } finally {
    downloading.value = false
  }
}

/** 打开系统「下载」列表 */
async function viewDownloads() {
  const opened = await openSystemDownloads()

  if (!opened) {
    showFeedback('文件保存在「下载 / BingWallpaper」目录')
  }
}

onMounted(() => {
  if (!isAndroid) return

  // 每次打开 App 都检查一次最新版本
  check()

  // App 从后台重新进入前台，同样按「重新打开」处理
  App.addListener(
    'appStateChange',
    ({ isActive }) => {
      if (!isActive) return

      // 短暂前后台切换（例如系统设置壁纸）不重复检查
      if (Date.now() - lastCheckAt < RESUME_CHECK_INTERVAL) {
        return
      }

      check()
    }
  ).then(listener => {
    if (disposed) {
      listener.remove()
    } else {
      appStateListener = listener
    }
  })
})

onBeforeUnmount(() => {
  disposed = true

  appStateListener?.remove()
  appStateListener = null

  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
    feedbackTimer = null
  }
})
</script>

<style scoped>
.app-update {
  display: inline-flex;
  align-items: center;
}

.app-update-mask {
  position: fixed;
  inset: 0;
  z-index: 11000;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: calc(24px + env(safe-area-inset-top, 0px)) 24px
    calc(24px + env(safe-area-inset-bottom, 0px));
  background: rgba(0,0,0,.55);
  backdrop-filter: blur(8px);
}

.app-update-dialog {
  width: min(100%, 370px);
  padding: 26px 22px 20px;

  border-radius: 25px;
  background: #fff;
  color: #202020;

  box-shadow: 0 20px 70px rgba(0,0,0,.25);
  text-align: center;
}

.app-update-flower {
  font-size: 38px;
  animation: update-flower 2s ease-in-out infinite;
}

@keyframes update-flower {
  0%, 100% {
    transform: scale(1) rotate(-5deg);
  }
  50% {
    transform: scale(1.12) rotate(5deg);
  }
}

.app-update-dialog h2 {
  margin: 12px 0 6px;
  font-size: 21px;
}

.app-update-subtitle {
  color: #888;
  font-size: 13px;
}

.app-update-versions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 22px;

  margin: 24px 0;
  padding: 18px 10px;

  border-radius: 14px;
  background: #f6f6f7;
}

.app-update-versions div {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.app-update-versions small {
  color: #999;
  font-size: 11px;
}

.app-update-versions strong {
  font-size: 16px;
}

.app-update-versions .latest {
  color: #e34b55;
}

.app-update-versions > span {
  color: #aaa;
}

.app-update-notes {
  text-align: left;
  margin-bottom: 22px;
}

.app-update-notes strong {
  font-size: 13px;
}

/* v-html 内容没有 scoped 属性，内部元素一律用 :deep() 命中 */
.app-update-notes-body {
  max-height: 150px;
  overflow-y: auto;

  margin: 9px 0 0;

  color: #777;
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.app-update-notes-body :deep(p),
.app-update-notes-body :deep(ul),
.app-update-notes-body :deep(ol) {
  margin: 0 0 8px;
}

.app-update-notes-body :deep(*:last-child) {
  margin-bottom: 0;
}

.app-update-notes-body :deep(ul),
.app-update-notes-body :deep(ol) {
  padding-left: 18px;
}

.app-update-notes-body :deep(li) {
  margin: 3px 0;
}

.app-update-notes-body :deep(h1),
.app-update-notes-body :deep(h2),
.app-update-notes-body :deep(h3),
.app-update-notes-body :deep(h4),
.app-update-notes-body :deep(h5),
.app-update-notes-body :deep(h6) {
  margin: 10px 0 6px;
  color: #444;
  font-size: 13px;
  font-weight: 700;
}

.app-update-notes-body :deep(strong) {
  color: #444;
  font-weight: 700;
}

.app-update-notes-body :deep(a) {
  color: #e34b55;
  text-decoration: none;
}

.app-update-notes-body :deep(code) {
  padding: 1px 4px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.06);
  font-size: 11px;
}

.app-update-notes-body :deep(hr) {
  margin: 8px 0;
  border: 0;
  border-top: 1px solid rgba(0, 0, 0, 0.09);
}

.app-update-download {
  width: 100%;
  height: 46px;

  border: 0;
  border-radius: 13px;

  color: white;
  background: #20252d;

  font-size: 14px;
  font-weight: 650;
}

.app-update-download:disabled {
  opacity: .5;
}

.app-update-later {
  width: 100%;
  height: 43px;

  border: 0;
  background: transparent;

  color: #777;
  font-size: 13px;
}

.app-update-release {
  display: inline-block;
  color: #888;
  font-size: 11px;
  text-decoration: none;
}

.app-update-feedback {
  position: fixed;
  z-index: 11001;

  left: 50%;
  bottom: calc(35px + env(safe-area-inset-bottom));

  transform: translateX(-50%);

  padding: 11px 18px;
  border-radius: 12px;

  background: rgba(25,27,32,.92);
  color: white;

  font-size: 12px;
  white-space: nowrap;
}

.update-fade-enter-active,
.update-fade-leave-active {
  transition: opacity .2s ease;
}

.update-fade-enter-from,
.update-fade-leave-to {
  opacity: 0;
}


/* ================================
   深色模式
   ================================ */

html[data-theme="dark"] .app-update-dialog {
  background: #1c1e21;
  color: #ececec;

  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.55);
}

html[data-theme="dark"] .app-update-subtitle {
  color: #9a9a9a;
}

html[data-theme="dark"] .app-update-versions {
  background: rgba(255, 255, 255, 0.05);
}

html[data-theme="dark"] .app-update-versions small,
html[data-theme="dark"] .app-update-versions > span {
  color: #9a9a9a;
}

html[data-theme="dark"] .app-update-versions .latest {
  color: #f08a92;
}

html[data-theme="dark"] .app-update-notes-body {
  color: #a8a8a8;
}

html[data-theme="dark"] .app-update-notes-body :deep(h1),
html[data-theme="dark"] .app-update-notes-body :deep(h2),
html[data-theme="dark"] .app-update-notes-body :deep(h3),
html[data-theme="dark"] .app-update-notes-body :deep(h4),
html[data-theme="dark"] .app-update-notes-body :deep(h5),
html[data-theme="dark"] .app-update-notes-body :deep(h6),
html[data-theme="dark"] .app-update-notes-body :deep(strong) {
  color: #e0e0e0;
}

html[data-theme="dark"] .app-update-notes-body :deep(a) {
  color: #f08a92;
}

html[data-theme="dark"] .app-update-notes-body :deep(code) {
  background: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .app-update-notes-body :deep(hr) {
  border-top-color: rgba(255, 255, 255, 0.1);
}

html[data-theme="dark"] .app-update-download {
  background: #e9e9e9;
  color: #1a1a1a;
}

html[data-theme="dark"] .app-update-later {
  color: #9a9a9a;
}

html[data-theme="dark"] .app-update-release {
  color: #8a8a8a;
}

html[data-theme="dark"] .app-update-feedback {
  background: rgba(40, 42, 46, 0.95);
  color: #ececec;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
</style>
