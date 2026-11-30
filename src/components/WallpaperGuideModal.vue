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
                v-if="mode === 'install' && downloadUrl"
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

              <!-- 没有对应平台安装包 -->
              <p
                v-else-if="mode === 'install'"
                class="guide-unsupported"
              >
                {{ unsupportedText }}
              </p>

              <!-- 装过但本页还没确认过的用户，给一个直接设置的入口 -->
              <button
                v-if="showApply"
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
            <!-- 当前正式发布版本的发布时间 -->
            <p
              v-if="formattedReleaseTime && mode === 'install'"
              class="guide-release-time"
            >
              <span>当前版本发布时间</span>

              <time :datetime="releasePublishedAt">
                {{ formattedReleaseTime }}
              </time>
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
  HELPER_DOWNLOAD,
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

const platform = getDesktopPlatform()

const sourceUrl = HELPER_SOURCE_URL

const platformLabel = computed(() => {
  if (platform === 'windows') return 'Windows'
  if (platform === 'macos') return 'macOS'
  return '桌面端'
})

const isMac = computed(() => platform === 'macos')


/**
 * 最新助手发布信息。
 *
 * 只读取：
 * - GitHub Release 发布时间
 * - Windows 下载地址
 * - macOS 下载地址
 *
 * 不读取、不展示本地助手版本。
 */
const releaseInfo = ref(null)

const releasePublishedAt = computed(() => {
  return releaseInfo.value?.publishedAt || ''
})

const formattedReleaseTime = computed(() => {
  if (!releasePublishedAt.value) {
    return ''
  }

  const date = new Date(releasePublishedAt.value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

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
  const releaseDownload = releaseInfo.value?.downloads?.[platform]

  // 优先使用 GitHub Release 的正式下载地址
  if (
    typeof releaseDownload === 'string' &&
    releaseDownload.startsWith('https://github.com/')
  ) {
    return releaseDownload
  }

  // 发布信息读取失败时，使用原有网站下载地址
  if (platform === 'windows') {
    return HELPER_DOWNLOAD.windows
  }

  if (platform === 'macos') {
    return HELPER_DOWNLOAD.macos
  }

  return ''
})

/**
 * 从网站静态 JSON 读取最新 Release 信息。
 */
let releaseFetchController = null

async function loadReleaseInfo() {
  if (typeof fetch !== 'function') {
    return
  }

  // 防止弹窗反复打开时产生多个请求
  releaseFetchController?.abort()

  releaseFetchController = new AbortController()

  try {
    const response = await fetch(
      `/download/helper-release.json?t=${Date.now()}`,
      {
        cache: 'no-store',
        signal: releaseFetchController.signal
      }
    )

    if (!response.ok) {
      return
    }

    const data = await response.json()

    if (!data || typeof data !== 'object') {
      return
    }

    releaseInfo.value = data
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.warn('读取助手发布信息失败：', error)
    }
  }
}


const ctaTitle = computed(() => {
  return isMac.value ? '下载 macOS 版助手' : '下载 Windows 版助手'
})

const ctaMeta = computed(() => {
  if (isMac.value) {
    return 'zip · 解压后双击 install-macos.command'
  }

  return '2.6 MB · 双击安装，不需要管理员权限'
})

const unsupportedText = computed(() => {
  return '当前系统暂未提供安装包。暂时只能自行下载设置壁纸。'
})

const headline = computed(() => {
  if (props.mode === 'troubleshoot') {
    return '壁纸没有切换成功'
  }

  return '设置壁纸需要一个小助手'
})

const subtitle = computed(() => {
  if (props.mode === 'troubleshoot') {
    return '助手可能没有运行，或者被系统拦下了。按下面的顺序查一下。'
  }

  return '网页不能直接改系统壁纸，得靠本机一个 2.6 MB 的小程序代劳。装过一次，以后点一下就能换。'
})

const steps = computed(() => {
  if (isMac.value) {
    return [
      { icon: '📦', text: '解压后右键 install-macos.command，选「打开」。' },
      { icon: '🔐', text: '按提示允许它控制「系统事件」，第一次会弹窗。' },
      { icon: '🔄', text: '回来点「设为壁纸」，浏览器询问时选「始终允许」。' }
    ]
  }

  if (platform === 'windows') {
    return [
      { icon: '📥', text: '双击安装包，装到当前用户目录，不需要管理员权限。' },
      { icon: '🔄', text: '回来点「设为壁纸」，浏览器问「是否打开」时选「始终允许」。' },
      { icon: '⚠️', text: '弹的是「去 Microsoft Store 找应用」而不是确认框，说明没装好，重装一遍。' }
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

function download() {
  if (!downloadUrl.value) {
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
  markHelperInstalled()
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
      loadReleaseInfo()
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

  padding: 20px;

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

    padding: 20px 18px 16px;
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
</style>
