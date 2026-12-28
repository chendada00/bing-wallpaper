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
          <header class="wallpaper-target-head">
            <h2 id="wallpaper-target-title">
              设置壁纸
            </h2>
          </header>

          <!-- 桌面端：先选位置（单选态） -->
          <div
            v-if="isDesktop"
            class="wallpaper-target-section"
          >
            <div class="wallpaper-target-section-label">
              应用位置
            </div>
            <div class="wallpaper-target-segment">
              <button
                v-for="option in options"
                :key="option.value"
                type="button"
                class="wallpaper-target-seg"
                :class="{ 'is-selected': selectedTarget === option.value }"
                :disabled="busy"
                @click="selectedTarget = option.value"
              >
                {{ option.title }}
              </button>
            </div>
          </div>

          <!-- Windows 锁屏：系统统一设置，只在主显示器显示，不能按屏选择 -->
          <div
            v-if="lockIsSystemWide"
            class="wallpaper-target-section"
          >
            <div class="wallpaper-target-section-label">
              应用显示器
            </div>
            <p class="wallpaper-target-monitor-empty">
              Windows 锁屏壁纸由系统统一设置，只在主显示器显示，无法单独应用到副屏。
            </p>
          </div>

          <!-- 桌面端：显示器检测与选择 -->
          <div
            v-else-if="isDesktop"
            class="wallpaper-target-section"
          >
            <div class="wallpaper-target-section-head">
              <span class="wallpaper-target-section-label">
                应用显示器
                <em v-if="monitors.length">· {{ monitors.length }} 个</em>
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
              class="wallpaper-target-monitor-empty is-error"
            >
              {{ detectError }}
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
                  <small>同步应用到全部屏幕</small>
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

            <p
              v-else-if="!detectError"
              class="wallpaper-target-monitor-empty"
            >
              不检测则应用到所有显示器
            </p>

            <p
              v-if="showMonitorSplitNote"
              class="wallpaper-target-monitor-empty"
            >
              桌面壁纸按所选显示器应用；锁屏壁纸由系统统一设置，只在主显示器显示。
            </p>
          </div>

          <!-- 桌面端：确认按钮 -->
          <button
            v-if="isDesktop"
            class="wallpaper-target-confirm"
            :disabled="busy || detecting"
            @click="confirmDesktop"
          >
            {{ busy ? '设置中…' : '设为壁纸' }}
          </button>

          <!-- 桌面端：保存位置提示 -->
          <p
            v-if="isDesktop && saveLocationText"
            class="wallpaper-target-save-hint"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <span>{{ saveLocationText }}</span>
          </p>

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
import { detectMonitors, getCachedMonitors } from '../utils/monitors'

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
        title: '桌面',
        desc: '仅设置桌面背景'
      },
      {
        value: 'lock',
        title: '锁屏',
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

// 桌面端壁纸下载后的保存位置提示
const saveLocationText = computed(() => {
  if (props.platform === 'windows') {
    return '壁纸会保存到「图片 › BingWallpaper」（C:\\Users\\<用户名>\\Pictures\\BingWallpaper），不会自动删除，可自行清理。'
  }

  if (props.platform === 'macos') {
    return '壁纸会保存到「图片 › BingWallpaper」（~/Pictures/BingWallpaper），不会自动删除，可自行清理。'
  }

  return ''
})

// 桌面端选择态
const selectedTarget = ref('home')
// null 表示「所有显示器」，数字表示某个显示器序号
const selectedMonitor = ref(null)
const monitors = ref([])
const detecting = ref(false)
const detectError = ref('')

// Windows 锁屏只有一张系统级壁纸，仅在主显示器显示，不能按显示器分别设置
const lockIsSystemWide = computed(
  () => props.platform === 'windows' && selectedTarget.value === 'lock'
)

// 「桌面和锁屏」：桌面按所选显示器应用，锁屏仍由系统统一设置
const showMonitorSplitNote = computed(
  () => props.platform === 'windows' && selectedTarget.value === 'both'
)

/** 打开弹窗时读取缓存，不发请求 */
watch(
  () => props.visible,
  (visible) => {
    if (!visible || !isDesktop.value) return
    const cached = getCachedMonitors()
    monitors.value = cached ? cached.monitors : []
    detectError.value = ''
    selectedTarget.value = 'home'
    selectedMonitor.value = null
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
      if (
        selectedMonitor.value !== null &&
        !monitors.value.some((m) => m.index === selectedMonitor.value)
      ) {
        selectedMonitor.value = null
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
  // 锁屏为系统统一设置，不携带显示器序号
  const monitor =
    selectedTarget.value === 'lock' || selectedMonitor.value === null
      ? undefined
      : selectedMonitor.value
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

  padding: calc(20px + env(safe-area-inset-top, 0px)) 24px
    calc(20px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;

  background: rgba(0, 0, 0, .48);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}

.wallpaper-target-dialog {
  width: min(100%, 380px);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 20px 20px 14px;

  box-sizing: border-box;

  border-radius: 24px;

  background: #fff;
  color: #171717;

  box-shadow: 0 20px 80px rgba(0, 0, 0, .3);
}

.wallpaper-target-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
}

.wallpaper-target-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}

.wallpaper-target-section {
  margin-bottom: 14px;
}

.wallpaper-target-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.wallpaper-target-section-label {
  display: block;
  margin-bottom: 8px;
  color: #888;
  font-size: 12px;
  font-weight: 600;
}

.wallpaper-target-section-label em {
  margin-left: 3px;
  color: #aaa;
  font-style: normal;
  font-weight: 500;
}

.wallpaper-target-section-head .wallpaper-target-section-label {
  margin-bottom: 0;
}

.wallpaper-target-segment {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: #f2f3f5;
}

.wallpaper-target-seg {
  flex: 1;
  height: 38px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #666;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s ease, color .2s ease, box-shadow .2s ease;
}

.wallpaper-target-seg.is-selected {
  background: #fff;
  color: #1a56db;
  box-shadow: 0 1px 4px rgba(0, 0, 0, .08);
}

.wallpaper-target-seg:disabled {
  opacity: .5;
  cursor: not-allowed;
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

.wallpaper-target-monitor-empty {
  margin: 8px 2px 0;
  color: #999;
  font-size: 11px;
  line-height: 1.5;
}

.wallpaper-target-monitor-empty.is-error {
  color: #d14343;
}

.wallpaper-target-monitor-list {
  margin-top: 8px;
}

.wallpaper-target-monitor-item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  min-height: 46px;
  padding: 7px 10px;
  box-sizing: border-box;
  border: 1px solid #eceef2;
  border-radius: 11px;
  margin-bottom: 6px;
  background: #fafbfc;
  color: #222;
  text-align: left;
  cursor: pointer;
  transition: border-color .2s ease, background .2s ease;
}

.wallpaper-target-monitor-item:last-child {
  margin-bottom: 0;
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
  flex: 0 0 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  background: #eceff4;
  color: #555;
  font-size: 15px;
}

.wallpaper-target-monitor-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.wallpaper-target-monitor-info strong {
  font-size: 13px;
  font-weight: 650;
}

.wallpaper-target-monitor-info small {
  color: #888;
  font-size: 11px;
}

.wallpaper-target-primary {
  margin-left: 5px;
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

.wallpaper-target-monitor-item.is-selected .wallpaper-target-radio {
  border-color: #1a56db;
}

.wallpaper-target-radio-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #1a56db;
}

.wallpaper-target-confirm {
  width: 100%;
  height: 44px;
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

.wallpaper-target-save-hint {
  display: flex;
  align-items: flex-start;
  gap: 5px;

  margin: 0 4px 8px;

  color: #999;
  font-size: 11px;
  line-height: 1.5;
}

.wallpaper-target-save-hint svg {
  flex: 0 0 12px;
  margin-top: 2px;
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
  height: 44px;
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

/* 深色模式 */
html[data-theme="dark"] .wallpaper-target-dialog {
  color: #ededed;
  background: rgba(28, 30, 34, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

html[data-theme="dark"] .wallpaper-target-section-label {
  color: #a2a2a2;
}

html[data-theme="dark"] .wallpaper-target-section-label em {
  color: #777;
}

html[data-theme="dark"] .wallpaper-target-segment {
  background: #24282e;
}

html[data-theme="dark"] .wallpaper-target-seg {
  color: #a2a2a2;
}

html[data-theme="dark"] .wallpaper-target-seg.is-selected {
  color: #8ab4ff;
  background: #333a47;
  box-shadow: none;
}

html[data-theme="dark"] .wallpaper-target-option,
html[data-theme="dark"] .wallpaper-target-monitor-item {
  color: #e6e6e6;
}

html[data-theme="dark"] .wallpaper-target-option:active {
  background: #34383f;
}

html[data-theme="dark"] .wallpaper-target-monitor-item.is-selected {
  background: #263040;
}

html[data-theme="dark"] .wallpaper-target-option-icon {
  color: #d6d9dd;
  background: #333940;
}

html[data-theme="dark"] .wallpaper-target-option-content small,
html[data-theme="dark"] .wallpaper-target-monitor-info small,
html[data-theme="dark"] .wallpaper-target-monitor-empty {
  color: #9a9a9a;
}

html[data-theme="dark"] .wallpaper-target-monitor-empty.is-error {
  color: #e08b8b;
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

html[data-theme="dark"] .wallpaper-target-save-hint,
html[data-theme="dark"] .wallpaper-target-note {
  color: #b7bac0;
  background: #2b2e34;
}

html[data-theme="dark"] .wallpaper-target-save-hint {
  background: transparent;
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
