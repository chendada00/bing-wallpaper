<template>
  <Teleport to="body">
    <Transition name="wallpaper-target-dialog">
      <div
        v-if="visible"
        class="wallpaper-target-mask"
        @click.self="close"
      >
        <section
          class="wallpaper-target-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallpaper-target-title"
        >
          <h2 id="wallpaper-target-title">
            设置壁纸
          </h2>

          <p class="wallpaper-target-subtitle">
            {{ isDesktop ? '选择应用位置与显示器' : '请选择壁纸应用的位置' }}
          </p>

          <!-- 桌面端：先选位置（单选态） -->
          <div
            v-if="isDesktop"
            class="wallpaper-target-section"
          >
            <div class="wallpaper-target-section-label">
              应用位置
            </div>
            <button
              v-for="option in options"
              :key="option.value"
              type="button"
              class="wallpaper-target-option"
              :class="{ 'is-selected': selectedTarget === option.value }"
              :disabled="busy"
              @click="selectedTarget = option.value"
            >
              <span class="wallpaper-target-option-icon">
                <svg viewBox="0 0 24 24" fill="none">
                  <template v-if="option.value === 'lock'">
                    <rect
                      x="5"
                      y="10"
                      width="14"
                      height="11"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                    <path
                      d="M8 10V7a4 4 0 0 1 8 0v3"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </template>

                  <template v-else-if="option.value === 'home'">
                    <rect
                      x="4"
                      y="3"
                      width="16"
                      height="18"
                      rx="3"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                    <path
                      d="M9 17h6"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </template>

                  <template v-else>
                    <rect
                      x="3"
                      y="3"
                      width="8"
                      height="18"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                    <rect
                      x="13"
                      y="3"
                      width="8"
                      height="18"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                  </template>
                </svg>
              </span>

              <span class="wallpaper-target-option-content">
                <strong>{{ option.title }}</strong>
                <small>{{ option.desc }}</small>
              </span>

              <span class="wallpaper-target-radio">
                <span
                  v-if="selectedTarget === option.value"
                  class="wallpaper-target-radio-dot"
                />
              </span>
            </button>
          </div>

          <!-- 桌面端：显示器检测与选择 -->
          <div
            v-if="isDesktop"
            class="wallpaper-target-section"
          >
            <div class="wallpaper-target-section-head">
              <span class="wallpaper-target-section-label">
                应用显示器
              </span>
              <button
                type="button"
                class="wallpaper-target-detect"
                :disabled="busy || detecting"
                @click="runDetect"
              >
                {{ detecting ? '检测中…' : (monitors.length ? '重新检测' : '检测显示器') }}
              </button>
            </div>

            <p
              v-if="detectError"
              class="wallpaper-target-detect-error"
            >
              {{ detectError }}
            </p>

            <p
              v-else-if="monitors.length"
              class="wallpaper-target-monitor-summary"
            >
              检测到 <strong>{{ monitors.length }}</strong> 个显示器
              <span
                v-if="cachedAtLabel"
                class="wallpaper-target-monitor-time"
              >（{{ cachedAtLabel }}）</span>
            </p>

            <p
              v-else
              class="wallpaper-target-monitor-empty"
            >
              可先检测显示器，再指定某一块屏幕；不检测则应用到所有显示器。
            </p>

            <div
              v-if="monitors.length"
              class="wallpaper-target-monitor-list"
            >
              <button
                type="button"
                class="wallpaper-target-monitor-item"
                :class="{ 'is-selected': selectedMonitor === null }"
                :disabled="busy"
                @click="selectedMonitor = null"
              >
                <span class="wallpaper-target-monitor-icon">⊞</span>
                <span class="wallpaper-target-monitor-info">
                  <strong>所有显示器</strong>
                  <small>和旧版一样，同步应用到全部屏幕</small>
                </span>
                <span class="wallpaper-target-radio">
                  <span
                    v-if="selectedMonitor === null"
                    class="wallpaper-target-radio-dot"
                  />
                </span>
              </button>

              <button
                v-for="monitor in monitors"
                :key="monitor.index"
                type="button"
                class="wallpaper-target-monitor-item"
                :class="{ 'is-selected': selectedMonitor === monitor.index }"
                :disabled="busy"
                @click="selectedMonitor = monitor.index"
              >
                <span class="wallpaper-target-monitor-icon">▭</span>
                <span class="wallpaper-target-monitor-info">
                  <strong>
                    {{ monitor.name }}
                    <em
                      v-if="monitor.primary"
                      class="wallpaper-target-primary"
                    >主屏</em>
                  </strong>
                  <small>
                    {{ monitor.width && monitor.height ? `${monitor.width} × ${monitor.height}` : '分辨率未知' }}
                  </small>
                </span>
                <span class="wallpaper-target-radio">
                  <span
                    v-if="selectedMonitor === monitor.index"
                    class="wallpaper-target-radio-dot"
                  />
                </span>
              </button>
            </div>
          </div>

          <!-- 桌面端：助手更新提示 -->
          <a
            v-if="isDesktop && updateInfo && updateInfo.hasUpdate"
            class="wallpaper-target-update"
            :href="updateInfo.downloadUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>助手有新版 v{{ updateInfo.latestVersion }}，点击下载更新</span>
            <span aria-hidden="true">↗</span>
          </a>

          <!-- 桌面端：确认按钮 -->
          <button
            v-if="isDesktop"
            class="wallpaper-target-confirm"
            :disabled="busy || detecting"
            @click="confirmDesktop"
          >
            {{ busy ? '设置中…' : '设为壁纸' }}
          </button>

          <!-- 移动端：保持点击即选 -->
          <button
            v-for="option in options"
            v-else
            :key="option.value"
            class="wallpaper-target-option"
            :disabled="busy"
            @click="select(option.value)"
          >
            <span class="wallpaper-target-option-icon">
              <svg viewBox="0 0 24 24" fill="none">
                <template v-if="option.value === 'lock'">
                  <rect
                    x="5"
                    y="10"
                    width="14"
                    height="11"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="2"
                  />
                  <path
                    d="M8 10V7a4 4 0 0 1 8 0v3"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </template>

                <template v-else-if="option.value === 'home'">
                  <rect
                    x="4"
                    y="3"
                    width="16"
                    height="18"
                    rx="3"
                    stroke="currentColor"
                    stroke-width="2"
                  />
                  <path
                    d="M9 17h6"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </template>

                <template v-else>
                  <rect
                    x="3"
                    y="3"
                    width="8"
                    height="18"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="2"
                  />
                  <rect
                    x="13"
                    y="3"
                    width="8"
                    height="18"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="2"
                  />
                </template>
              </svg>
            </span>

            <span class="wallpaper-target-option-content">
              <strong>{{ option.title }}</strong>
              <small>{{ option.desc }}</small>
            </span>

            <span class="wallpaper-target-arrow">›</span>
          </button>

          <p
            v-if="note"
            class="wallpaper-target-note"
          >
            {{ note }}
          </p>

          <button
            class="wallpaper-target-cancel"
            :disabled="busy"
            @click="close"
          >
            取消
          </button>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
  detectMonitors,
  getCachedMonitors
} from '../utils/monitors'
import { checkHelperUpdate } from '../utils/helperUpdate'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  /**
   * 平台：android 提供锁屏/桌面/两者；windows 同样三种；
   * macOS 没有公开锁屏设置接口，只提供桌面并给出说明。
   */
  platform: {
    type: String,
    default: 'android'
  },
  busy: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['select', 'close'])

const isDesktop = computed(
  () => props.platform === 'windows' || props.platform === 'macos'
)

const options = computed(() => {
  if (props.platform === 'macos') {
    return [
      {
        value: 'home',
        title: '桌面壁纸',
        desc: '设置为 macOS 桌面壁纸'
      }
    ]
  }

  if (props.platform === 'windows') {
    return [
      {
        value: 'home',
        title: '桌面壁纸',
        desc: '仅设置桌面背景'
      },
      {
        value: 'lock',
        title: '锁屏壁纸',
        desc: '仅设置锁屏背景'
      },
      {
        value: 'both',
        title: '桌面和锁屏',
        desc: '同时设置两个位置'
      }
    ]
  }

  return [
    {
      value: 'lock',
      title: '锁屏',
      desc: '仅设置锁屏壁纸'
    },
    {
      value: 'home',
      title: '桌面',
      desc: '仅设置主屏幕壁纸'
    },
    {
      value: 'both',
      title: '锁屏和桌面',
      desc: '同时设置两个位置'
    }
  ]
})

const note = computed(() => {
  if (props.platform === 'macos') {
    return 'macOS 没有开放单独修改锁屏壁纸的接口，锁屏会跟随桌面壁纸。可在「系统设置 › 墙纸」中开启「在登录窗口中显示壁纸」。'
  }

  return ''
})

// 桌面端选择态
const selectedTarget = ref('home')
// null 表示「所有显示器」，数字表示某个显示器序号
const selectedMonitor = ref(null)
const monitors = ref([])
const detectedAt = ref(0)
const detecting = ref(false)
const detectError = ref('')
const updateInfo = ref(null)

const cachedAtLabel = computed(() => {
  if (!detectedAt.value) return ''
  const d = new Date(detectedAt.value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} 检测`
})

/** 打开弹窗时读取缓存，不发请求；有缓存版本时静默查一次更新 */
watch(
  () => props.visible,
  (visible) => {
    if (!visible || !isDesktop.value) return
    const cached = getCachedMonitors()
    monitors.value = cached ? cached.monitors : []
    detectedAt.value = cached ? cached.detectedAt || 0 : 0
    detectError.value = ''
    updateInfo.value = null
    selectedTarget.value = 'home'
    selectedMonitor.value = null

    // 用缓存里的本机版本查更新，不会触发协议 / 起服务
    if (cached?.version) {
      checkHelperUpdate({ currentVersion: cached.version })
        .then((info) => {
          updateInfo.value = info
        })
        .catch(() => {})
    }
  },
  { immediate: true }
)

/** 点击「检测显示器」/「重新检测」 */
async function runDetect() {
  if (detecting.value || props.busy) return
  detecting.value = true
  detectError.value = ''

  try {
    const hasCache = monitors.value.length > 0
    const result = await detectMonitors({ force: hasCache })
    if (result.ok) {
      monitors.value = result.monitors || []
      detectedAt.value = result.detectedAt || Date.now()
      if (
        selectedMonitor.value !== null &&
        !monitors.value.some((m) => m.index === selectedMonitor.value)
      ) {
        selectedMonitor.value = null
      }
      // 同一份检测结果里带本机版本，顺带查更新，不重复调起协议
      if (result.version) {
        checkHelperUpdate({ force: true, currentVersion: result.version })
          .then((info) => {
            updateInfo.value = info
          })
          .catch(() => {})
      }
    } else {
      detectError.value = result.error || '检测失败，请确认已安装壁纸助手'
    }
  } finally {
    detecting.value = false
  }
}

function confirmDesktop() {
  if (props.busy || detecting.value) return
  const monitor = selectedMonitor.value === null ? undefined : selectedMonitor.value
  emit('select', selectedTarget.value, monitor)
}

function select(target) {
  if (props.busy) {
    return
  }

  emit('select', target)
}

function close() {
  if (props.busy) {
    return
  }

  emit('close')
}
</script>

<style scoped>
.wallpaper-target-mask {
  position: fixed;
  inset: 0;
  z-index: 10050;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: calc(24px + env(safe-area-inset-top, 0px)) 24px
    calc(24px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;

  background: rgba(0, 0, 0, .48);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}

.wallpaper-target-dialog {
  width: min(100%, 390px);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 24px 22px 16px;

  box-sizing: border-box;

  border-radius: 28px;

  background: #fff;
  color: #171717;

  box-shadow: 0 20px 80px rgba(0, 0, 0, .3);
}

.wallpaper-target-dialog h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
}

.wallpaper-target-subtitle {
  margin: 9px 0 17px;
  color: #777;
  font-size: 13px;
}

.wallpaper-target-section {
  margin-bottom: 16px;
}

.wallpaper-target-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.wallpaper-target-section-label {
  display: block;
  margin-bottom: 6px;
  color: #888;
  font-size: 12px;
  font-weight: 600;
}

.wallpaper-target-section-head .wallpaper-target-section-label {
  margin-bottom: 0;
}

.wallpaper-target-detect {
  padding: 5px 11px;
  border: 0;
  border-radius: 999px;
  background: #eef1f6;
  color: #1a56db;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s ease;
}

.wallpaper-target-detect:active {
  background: #dde4f2;
}

.wallpaper-target-detect:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.wallpaper-target-monitor-summary,
.wallpaper-target-monitor-empty,
.wallpaper-target-detect-error {
  margin: 8px 4px 0;
  font-size: 12px;
  line-height: 1.5;
}

.wallpaper-target-monitor-summary {
  color: #444;
}

.wallpaper-target-monitor-empty {
  color: #999;
}

.wallpaper-target-detect-error {
  color: #d14343;
}

.wallpaper-target-monitor-time {
  color: #999;
}

.wallpaper-target-monitor-list {
  margin-top: 8px;
}

.wallpaper-target-monitor-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 54px;
  padding: 8px 10px;
  box-sizing: border-box;
  border: 1px solid #eceef2;
  border-radius: 12px;
  margin-bottom: 6px;
  background: #fafbfc;
  color: #222;
  text-align: left;
  cursor: pointer;
  transition: border-color .2s ease, background .2s ease;
}

.wallpaper-target-monitor-item.is-selected {
  border-color: #1a56db;
  background: #f0f5ff;
}

.wallpaper-target-monitor-item:disabled {
  opacity: .6;
  cursor: not-allowed;
}

.wallpaper-target-monitor-icon {
  flex: 0 0 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #eceff4;
  color: #555;
  font-size: 17px;
}

.wallpaper-target-monitor-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.wallpaper-target-monitor-info strong {
  font-size: 14px;
  font-weight: 650;
}

.wallpaper-target-monitor-info small {
  color: #888;
  font-size: 11px;
}

.wallpaper-target-primary {
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 6px;
  background: #e8f0ff;
  color: #1a56db;
  font-size: 10px;
  font-style: normal;
  font-weight: 600;
}

.wallpaper-target-radio {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid #c7ccd4;
  border-radius: 50%;
}

.wallpaper-target-option.is-selected .wallpaper-target-radio,
.wallpaper-target-monitor-item.is-selected .wallpaper-target-radio {
  border-color: #1a56db;
}

.wallpaper-target-radio-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #1a56db;
}

.wallpaper-target-update {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #eef4ff;
  color: #1a56db;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
}

.wallpaper-target-update:active {
  background: #e2ecff;
}

.wallpaper-target-confirm {
  width: 100%;
  height: 46px;
  margin-bottom: 8px;
  border: 0;
  border-radius: 12px;
  background: #171717;
  color: #fff;
  font-size: 15px;
  font-weight: 650;
  cursor: pointer;
  transition: opacity .2s ease;
}

.wallpaper-target-confirm:active {
  opacity: .85;
}

.wallpaper-target-confirm:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.wallpaper-target-option {
  display: flex;
  align-items: center;
  gap: 14px;

  width: 100%;
  min-height: 78px;

  padding: 10px 4px;

  border: 0;
  border-radius: 12px;

  color: #222;
  background: transparent;

  text-align: left;
  cursor: pointer;

  transition: background .2s ease;
}

.wallpaper-target-option:active {
  background: #f2f2f2;
}

.wallpaper-target-option.is-selected {
  background: #f0f5ff;
}

.wallpaper-target-option:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.wallpaper-target-option-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  flex: 0 0 44px;
  height: 44px;

  border-radius: 12px;
  background: #f2f3f5;
  color: #333;
}

.wallpaper-target-option-icon svg {
  width: 23px;
  height: 23px;
}

.wallpaper-target-option-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
}

.wallpaper-target-option-content strong {
  font-size: 15px;
  font-weight: 650;
}

.wallpaper-target-option-content small {
  color: #888;
  font-size: 12px;
}

.wallpaper-target-arrow {
  color: #aaa;
  font-size: 25px;
}

.wallpaper-target-note {
  margin: 4px 4px 12px;
  padding: 10px 12px;

  border-radius: 10px;
  background: #f5f6f8;
  color: #666;

  font-size: 12px;
  line-height: 1.6;
}

.wallpaper-target-cancel {
  width: 100%;
  height: 46px;
  margin-top: 8px;

  border: 0;
  border-radius: 12px;

  background: #f3f3f3;
  color: #333;

  font-size: 14px;
  font-weight: 600;
}

.wallpaper-target-cancel:disabled {
  opacity: .5;
}

/* 深色模式：这是 App 端选壁纸目标的弹窗，浅色下原本是整块纯白，夜里会刺眼 */
html[data-theme="dark"] .wallpaper-target-dialog {
  color: #ededed;
  background: rgba(28, 30, 34, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

html[data-theme="dark"] .wallpaper-target-subtitle,
html[data-theme="dark"] .wallpaper-target-section-label {
  color: #a2a2a2;
}

html[data-theme="dark"] .wallpaper-target-option,
html[data-theme="dark"] .wallpaper-target-monitor-item {
  color: #e6e6e6;
}

html[data-theme="dark"] .wallpaper-target-option:active {
  background: #34383f;
}

html[data-theme="dark"] .wallpaper-target-option.is-selected,
html[data-theme="dark"] .wallpaper-target-monitor-item.is-selected {
  background: #263040;
}

html[data-theme="dark"] .wallpaper-target-option-icon {
  color: #d6d9dd;
  background: #333940;
}

html[data-theme="dark"] .wallpaper-target-option-content small,
html[data-theme="dark"] .wallpaper-target-monitor-info small,
html[data-theme="dark"] .wallpaper-target-monitor-empty,
html[data-theme="dark"] .wallpaper-target-monitor-time {
  color: #9a9a9a;
}

html[data-theme="dark"] .wallpaper-target-monitor-summary {
  color: #d0d0d0;
}

html[data-theme="dark"] .wallpaper-target-monitor-item {
  border-color: #3a3f47;
  background: #24282e;
}

html[data-theme="dark"] .wallpaper-target-monitor-item.is-selected {
  border-color: #4b8bff;
}

html[data-theme="dark"] .wallpaper-target-monitor-icon {
  color: #d6d9dd;
  background: #333940;
}

html[data-theme="dark"] .wallpaper-target-primary {
  color: #8ab4ff;
  background: #25334d;
}

html[data-theme="dark"] .wallpaper-target-detect {
  color: #8ab4ff;
  background: #2a3342;
}

html[data-theme="dark"] .wallpaper-target-radio {
  border-color: #6a707a;
}

html[data-theme="dark"] .wallpaper-target-arrow {
  color: #8a8a8a;
}

html[data-theme="dark"] .wallpaper-target-note {
  color: #b7bac0;
  background: #2b2e34;
}

html[data-theme="dark"] .wallpaper-target-update {
  color: #8ab4ff;
  background: #25334d;
}

html[data-theme="dark"] .wallpaper-target-confirm {
  background: #4b8bff;
  color: #fff;
}

html[data-theme="dark"] .wallpaper-target-cancel {
  color: #d8d8d8;
  background: #31353b;
}

.wallpaper-target-dialog-enter-active,
.wallpaper-target-dialog-leave-active {
  transition: opacity .2s ease;
}

.wallpaper-target-dialog-enter-active
.wallpaper-target-dialog,
.wallpaper-target-dialog-leave-active
.wallpaper-target-dialog {
  transition: transform .2s ease;
}

.wallpaper-target-dialog-enter-from,
.wallpaper-target-dialog-leave-to {
  opacity: 0;
}

.wallpaper-target-dialog-enter-from
.wallpaper-target-dialog,
.wallpaper-target-dialog-leave-to
.wallpaper-target-dialog {
  transform: translateY(16px) scale(.98);
}

@media (prefers-reduced-motion: reduce) {
  .wallpaper-target-dialog-enter-active,
  .wallpaper-target-dialog-leave-active,
  .wallpaper-target-dialog-enter-active
  .wallpaper-target-dialog,
  .wallpaper-target-dialog-leave-active
  .wallpaper-target-dialog {
    transition: none !important;
  }
}
</style>
