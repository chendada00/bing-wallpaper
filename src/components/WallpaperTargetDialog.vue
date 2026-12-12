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
            请选择壁纸应用的位置
          </p>

          <button
            v-for="option in options"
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
import { computed } from 'vue'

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

html[data-theme="dark"] .wallpaper-target-subtitle {
  color: #a2a2a2;
}

html[data-theme="dark"] .wallpaper-target-option {
  color: #e6e6e6;
}

html[data-theme="dark"] .wallpaper-target-option:active {
  background: #34383f;
}

html[data-theme="dark"] .wallpaper-target-option-icon {
  color: #d6d9dd;
  background: #333940;
}

html[data-theme="dark"] .wallpaper-target-option-content small {
  color: #9a9a9a;
}

html[data-theme="dark"] .wallpaper-target-arrow {
  color: #8a8a8a;
}

html[data-theme="dark"] .wallpaper-target-note {
  color: #b7bac0;
  background: #2b2e34;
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
