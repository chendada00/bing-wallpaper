
<template>
  <div v-if="isAndroid" class="app-update">

    <!-- 更新弹窗：不再提供手动检查按钮，每次打开自动检测 -->
    <Teleport to="body">
      <Transition name="update-fade">
        <div
          v-if="modalVisible"
          class="app-update-mask"
          @click.self="modalVisible = false"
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

              <p>
                {{ updateInfo.releaseNotes || '优化应用体验，修复已知问题。' }}
              </p>
            </div>

            <button
              class="app-update-download"
              :disabled="downloading"
              @click="downloadUpdate"
            >
              {{ downloading ? '正在打开下载页面...' : '立即更新' }}
            </button>

            <button
              class="app-update-later"
              @click="modalVisible = false"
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
  onMounted,
  onBeforeUnmount,
  ref
} from 'vue'

import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'

import {
  isAndroidNativeApp,
  checkAndroidAppUpdate
} from '../utils/appUpdate'

const isAndroid = isAndroidNativeApp()

const checking = ref(false)
const downloading = ref(false)

const modalVisible = ref(false)

const updateInfo = ref(null)
const feedback = ref('')

let feedbackTimer = null
let appStateListener = null
let disposed = false

function showFeedback(message) {
  feedback.value = message

  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
  }

  feedbackTimer = window.setTimeout(() => {
    feedback.value = ''
    feedbackTimer = null
  }, 2500)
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
 * 打开 APK 下载页面
 */
async function downloadUpdate() {
  if (!updateInfo.value?.apkUrl || downloading.value) {
    return
  }

  downloading.value = true

  try {
    await Browser.open({
      url: updateInfo.value.apkUrl
    })

    modalVisible.value = false

  } catch (error) {
    console.error('打开 APK 下载页面失败:', error)

    showFeedback('无法打开下载页面，请前往 GitHub 下载')

  } finally {
    downloading.value = false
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
      if (isActive) {
        check()
      }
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

  padding: 24px;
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

.app-update-notes p {
  max-height: 110px;
  overflow-y: auto;

  margin: 9px 0 0;

  color: #777;
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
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

html[data-theme="dark"] .app-update-notes p {
  color: #a8a8a8;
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
