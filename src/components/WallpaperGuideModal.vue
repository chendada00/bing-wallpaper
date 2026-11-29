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
              width="18"
              height="18"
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
            * 未安装 / 手动打开
            * ================================ -->
            <template v-if="mode === 'install'">
              <!-- 下载 -->
              <section class="guide-section">
                <div class="guide-section-label">
                  第 1 步 · 下载壁纸助手
                </div>

                <a
                  v-if="downloadUrl"
                  :href="downloadUrl"
                  class="guide-download"
                  download
                  @click="onDownloadClick"
                >
                  <span class="guide-download-icon" aria-hidden="true">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </span>

                  <span class="guide-download-text">
                    <strong>{{ downloadLabel }}</strong>
                    <small>{{ downloadMeta }}</small>
                  </span>

                  <span class="guide-download-arrow" aria-hidden="true">
                    ↓
                  </span>
                </a>

                <!-- 没有对应平台安装包 -->
                <div v-else class="guide-unsupported">
                  {{ unsupportedText }}
                </div>

                <p class="guide-note">
                  安装包只有 2.6 MB，双击安装即可，
                  <b>无需管理员权限，不会弹出 UAC</b>。
                  安装后回到本页刷新一次，按钮就能直接用了。
                </p>
              </section>

              <!-- 平台步骤 -->
              <section class="guide-section">
                <div class="guide-section-label">
                  第 2 步 · {{ platform === 'macos' ? '授权与放行' : '浏览器会问一次' }}
                </div>

                <ol class="guide-steps">
                  <li
                    v-for="(step, index) in steps"
                    :key="index"
                    class="guide-step"
                  >
                    <span class="guide-step-index">
                      {{ index + 1 }}
                    </span>
                    <span class="guide-step-text">
                      {{ step }}
                    </span>
                  </li>
                </ol>
              </section>
            </template>

            <!-- ================================
            * 已安装但设置失败
            * ================================ -->
            <template v-else>
              <section class="guide-section">
                <div class="guide-section-label">
                  可能的原因
                </div>

                <ol class="guide-steps">
                  <li
                    v-for="(reason, index) in troubleshoot"
                    :key="index"
                    class="guide-step"
                  >
                    <span class="guide-step-index">
                      {{ index + 1 }}
                    </span>
                    <span class="guide-step-text">
                      {{ reason }}
                    </span>
                  </li>
                </ol>
              </section>
            </template>

            <!-- ================================
            * 安全说明
            * ================================ -->
            <section class="guide-safety">
              <div class="guide-safety-icon" aria-hidden="true">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </div>

              <div class="guide-safety-body">
                <strong>开源程序，没有病毒</strong>

                <p>
                  壁纸助手的全部代码都在 GitHub 上公开，
                  只有两个功能：下载图片、设置桌面壁纸。
                  它不联网上报、不常驻后台、不读取任何个人文件，
                  卸载后除了已经下载的壁纸，不会留下任何东西。
                </p>

                <a
                  :href="sourceUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="guide-source-link"
                >
                  查看源码，可自行编译
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </section>

            <!-- ================================
            * 底部
            * ================================ -->
            <footer class="guide-footer">
              <button
                v-if="mode === 'install' && downloadUrl"
                type="button"
                class="guide-primary"
                @click="download"
              >
                下载并安装
              </button>

              <button
                type="button"
                class="guide-secondary"
                @click="close"
              >
                {{ mode === 'install' ? '以后再说' : '知道了' }}
              </button>
            </footer>

            <p class="guide-footnote">
              装好以后不需要重复安装，换电脑才需要。
            </p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, watch } from 'vue'

import {
  HELPER_DOWNLOAD,
  HELPER_SOURCE_URL,
  getDesktopPlatform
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
  }
})

const emit = defineEmits(['close'])

const platform = getDesktopPlatform()

const sourceUrl = HELPER_SOURCE_URL

const platformLabel = computed(() => {
  if (platform === 'windows') return 'Windows'
  if (platform === 'macos') return 'macOS'
  return '桌面端'
})

const isMac = computed(() => platform === 'macos')

const downloadUrl = computed(() => {
  if (platform === 'windows') return HELPER_DOWNLOAD.windows
  if (platform === 'macos') return HELPER_DOWNLOAD.macos
  return ''
})

const downloadLabel = computed(() => {
  if (platform === 'macos') return '下载 macOS 安装包'
  return '下载 Windows 安装包'
})

const downloadMeta = computed(() => {
  if (platform === 'macos') return 'BingWallpaperHelper-mac.zip · 解压后双击 install-macos.command'
  return 'BingWallpaperHelper-Setup.exe · 双击安装'
})

const unsupportedText = computed(() => {
  return '当前系统暂未提供安装包。如果是 Linux，暂时只能用其他方式设置壁纸。'
})

const headline = computed(() => {
  if (props.mode === 'troubleshoot') {
    return '壁纸没有切换成功'
  }

  return '还需要装一个小程序'
})

const subtitle = computed(() => {
  if (props.mode === 'troubleshoot') {
    return '助手可能没有运行，或者系统权限被拦下了。按下面的顺序检查一下。'
  }

  return '浏览器出于安全限制，网页自己不能修改系统壁纸，必须由本机一个小程序代劳。装一次，以后一键就能换。'
})

const steps = computed(() => {
  if (isMac.value) {
    return [
      '下载 zip 后解压，双击里面的 install-macos.command。如果提示「无法打开，因为来自身份不明的开发者」，右键点它 → 选「打开」→ 再点「打开」即可。',
      '回到这个网页，点任意壁纸上的「设为壁纸」，浏览器会问你「是否允许打开 Bing 壁纸助手」，选「始终允许」。',
      '第一次设置时 macOS 会弹窗要求控制「系统事件」，点「好」；如果没弹，去「系统设置 › 隐私与安全性 › 自动化」里，把「BingWallpaperHelper」勾上。',
      '如果仍然失败，到「系统设置 › 隐私与安全性」底部看看有没有被拦下的提示，点「仍要打开」。'
    ]
  }

  if (platform === 'windows') {
    return [
      '双击下载的 exe，安装到当前用户目录，全程不需要管理员权限，也不会弹 UAC。',
      '回到这个网页，点任意壁纸上的「设为壁纸」。第一次浏览器会弹一个确认框「是否打开 Bing 壁纸助手」，勾选「始终允许」再点打开，以后就不会再问了。',
      '如果没有弹确认框、也没有反应，说明浏览器禁用了协议跳转：Edge 检查「设置 › Cookie 和网站权限 › 弹出窗口和重定向」，Chrome 检查地址栏右侧的拦截图标。',
      'Windows 自带的「系统壁纸」设置在「设置 › 个性化 › 背景」里随时可以改回来，助手不会锁住你的设置。'
    ]
  }

  return [
    '下载并安装对应平台的版本。',
    '回到网页点击「设为壁纸」，允许浏览器打开本地程序。',
    '如果系统拦截，在安全设置里放行一次即可。'
  ]
})

const troubleshoot = computed(() => {
  if (isMac.value) {
    return [
      '到「系统设置 › 隐私与安全性 › 自动化」确认「BingWallpaperHelper」对「系统事件」是勾选状态。',
      '浏览器可能拦下了协议跳转，看地址栏右侧有没有被拦截的提示，允许一次后重试。',
      '终端执行 lsregister -f ~/Applications/BingWallpaperHelper.app 重新注册一次协议，然后重启浏览器。',
      '如果助手已经不存在了（比如换了电脑），重新下载安装包覆盖安装一遍。'
    ]
  }

  if (platform === 'windows') {
    return [
      '浏览器拦下了协议跳转：点地址栏右侧的拦截图标，允许「打开 Bing 壁纸助手」后重试。',
      '确认助手还在：打开「设置 › 应用 › 已安装的应用」，里面应该能看到「Bing 壁纸助手」。',
      '被杀毒软件拦下：部分国产安全软件会拦截修改壁纸的行为，临时允许后再试。',
      '重新安装一遍通常就能修好，卸载不干净时协议注册会失效。'
    ]
  }

  return [
    '确认浏览器允许打开外部程序。',
    '重新安装一次助手。'
  ]
})

function close() {
  emit('close')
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
}

function onDownloadClick() {
  // 保留 <a download> 的默认行为，这里只是留给统计用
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
    } else {
      window.removeEventListener('keydown', handleKeydown)
    }
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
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

  padding: 24px;

  box-sizing: border-box;

  background: rgba(6, 8, 12, 0.68);

  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

/* =========================================================
 * 面板
 * ========================================================= */

.guide-panel {
  position: relative;

  width: min(520px, 100%);
  max-height: min(84vh, 760px);

  box-sizing: border-box;

  border-radius: 20px;

  background:
    linear-gradient(
      180deg,
      rgba(30, 32, 38, 0.98),
      rgba(20, 21, 26, 0.99)
    );

  border: 1px solid rgba(255, 255, 255, 0.14);

  box-shadow:
    0 30px 70px -20px rgba(0, 0, 0, 0.8),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);

  color: rgba(255, 255, 255, 0.9);

  overflow: hidden;
}

.guide-scroll {
  max-height: min(84vh, 760px);

  overflow-y: auto;

  padding: 26px 26px 22px;

  box-sizing: border-box;

  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}

.guide-scroll::-webkit-scrollbar {
  width: 8px;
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

  top: 14px;
  right: 14px;

  z-index: 2;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 30px;
  height: 30px;

  padding: 0;

  border: none;
  border-radius: 8px;

  background: transparent;

  color: rgba(255, 255, 255, 0.5);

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
  margin-bottom: 22px;
}

.guide-badge {
  display: inline-block;

  margin-bottom: 12px;

  padding: 3px 9px;

  border-radius: 999px;

  background: rgba(96, 165, 250, 0.16);

  border: 1px solid rgba(96, 165, 250, 0.32);

  color: #93c5fd;

  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.guide-title {
  margin: 0 0 10px;

  font-size: 21px;
  font-weight: 650;
  line-height: 1.35;

  color: #fff;
}

.guide-subtitle {
  margin: 0;

  font-size: 13px;
  line-height: 1.75;

  color: rgba(255, 255, 255, 0.66);
}

/* =========================================================
 * 分节
 * ========================================================= */

.guide-section {
  margin-bottom: 20px;
}

.guide-section-label {
  margin-bottom: 10px;

  font-size: 12px;
  font-weight: 600;

  color: rgba(255, 255, 255, 0.5);

  letter-spacing: 0.02em;
}

/* =========================================================
 * 下载按钮
 * ========================================================= */

.guide-download {
  display: flex;
  align-items: center;
  gap: 12px;

  padding: 14px 16px;

  border-radius: 14px;

  background:
    linear-gradient(
      135deg,
      rgba(96, 165, 250, 0.22),
      rgba(129, 140, 248, 0.16)
    );

  border: 1px solid rgba(96, 165, 250, 0.4);

  text-decoration: none;

  transition:
    transform 0.16s ease,
    background 0.16s ease,
    border-color 0.16s ease;
}

.guide-download:hover {
  transform: translateY(-1px);

  background:
    linear-gradient(
      135deg,
      rgba(96, 165, 250, 0.32),
      rgba(129, 140, 248, 0.24)
    );

  border-color: rgba(96, 165, 250, 0.62);
}

.guide-download-icon {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 36px;
  height: 36px;

  border-radius: 10px;

  background: rgba(96, 165, 250, 0.24);

  color: #bfdbfe;
}

.guide-download-text {
  flex: 1;
  min-width: 0;

  display: flex;
  flex-direction: column;
  gap: 4px;
}

.guide-download-text strong {
  font-size: 14px;
  font-weight: 600;

  color: #fff;
}

.guide-download-text small {
  font-size: 11px;
  line-height: 1.5;

  color: rgba(255, 255, 255, 0.55);

  overflow-wrap: anywhere;
}

.guide-download-arrow {
  flex-shrink: 0;

  font-size: 16px;

  color: rgba(191, 219, 254, 0.8);
}

.guide-unsupported {
  padding: 14px 16px;

  border-radius: 12px;

  background: rgba(255, 255, 255, 0.05);

  border: 1px dashed rgba(255, 255, 255, 0.16);

  font-size: 12px;
  line-height: 1.7;

  color: rgba(255, 255, 255, 0.6);
}

.guide-note {
  margin: 10px 0 0;

  font-size: 11px;
  line-height: 1.8;

  color: rgba(255, 255, 255, 0.48);
}

.guide-note b {
  color: rgba(255, 255, 255, 0.72);
  font-weight: 600;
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
  gap: 12px;
}

.guide-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.guide-step-index {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 20px;
  height: 20px;

  margin-top: 1px;

  border-radius: 50%;

  background: rgba(255, 255, 255, 0.08);

  border: 1px solid rgba(255, 255, 255, 0.14);

  font-size: 11px;
  font-weight: 600;

  color: rgba(255, 255, 255, 0.7);
}

.guide-step-text {
  flex: 1;
  min-width: 0;

  font-size: 12px;
  line-height: 1.8;

  color: rgba(255, 255, 255, 0.74);

  overflow-wrap: anywhere;
}

/* =========================================================
 * 安全说明
 * ========================================================= */

.guide-safety {
  display: flex;
  align-items: flex-start;
  gap: 12px;

  margin-bottom: 20px;
  padding: 14px 16px;

  border-radius: 14px;

  background: rgba(74, 222, 128, 0.07);

  border: 1px solid rgba(74, 222, 128, 0.22);
}

.guide-safety-icon {
  flex-shrink: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 28px;
  height: 28px;

  border-radius: 9px;

  background: rgba(74, 222, 128, 0.14);

  color: #86efac;
}

.guide-safety-body {
  flex: 1;
  min-width: 0;
}

.guide-safety-body strong {
  display: block;

  margin-bottom: 6px;

  font-size: 13px;
  font-weight: 600;

  color: #bbf7d0;
}

.guide-safety-body p {
  margin: 0;

  font-size: 11.5px;
  line-height: 1.85;

  color: rgba(255, 255, 255, 0.62);
}

.guide-source-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  margin-top: 8px;

  font-size: 11.5px;

  color: #86efac;

  text-decoration: underline;
  text-underline-offset: 3px;

  transition: color 0.15s ease;
}

.guide-source-link:hover {
  color: #d1fae5;
}

/* =========================================================
 * 底部
 * ========================================================= */

.guide-footer {
  display: flex;
  gap: 10px;
}

.guide-primary,
.guide-secondary {
  flex: 1;

  padding: 11px 16px;

  border-radius: 11px;

  font-size: 13px;
  font-weight: 600;

  cursor: pointer;

  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;
}

.guide-primary {
  border: 1px solid rgba(96, 165, 250, 0.5);

  background:
    linear-gradient(
      135deg,
      rgba(96, 165, 250, 0.9),
      rgba(129, 140, 248, 0.9)
    );

  color: #0b1020;
}

.guide-primary:hover {
  transform: translateY(-1px);
}

.guide-secondary {
  border: 1px solid rgba(255, 255, 255, 0.16);

  background: rgba(255, 255, 255, 0.06);

  color: rgba(255, 255, 255, 0.78);
}

.guide-secondary:hover {
  background: rgba(255, 255, 255, 0.12);
}

.guide-footnote {
  margin: 12px 0 0;

  text-align: center;

  font-size: 11px;

  color: rgba(255, 255, 255, 0.38);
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
 * 小屏
 * ========================================================= */

@media (max-width: 560px) {
  .guide-mask {
    padding: 0;
    align-items: flex-end;
  }

  .guide-panel {
    width: 100%;
    max-height: 90vh;

    border-radius: 20px 20px 0 0;
  }

  .guide-scroll {
    max-height: 90vh;
    padding: 22px 18px 18px;
  }

  .guide-title {
    font-size: 18px;
  }
}
</style>
