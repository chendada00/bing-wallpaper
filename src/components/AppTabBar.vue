<template>
  <nav
    class="app-tabbar"
    :class="{ 'is-hidden': hidden }"
    :style="{ '--tab-index': activeIndex }"
    aria-label="应用主导航"
  >
    <!-- 唯一的滑块：外层平滑平移，内层做横向拉伸 + 回弹，两层互不干扰 -->
    <span
      class="app-tab-slider"
      :class="`to-${direction}`"
      aria-hidden="true"
    >
      <span
        :key="stretchKey"
        class="app-tab-slider-fill"
      />
    </span>

    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      class="app-tab"
      :class="{ 'is-active': active === tab.key }"
      :aria-current="active === tab.key ? 'page' : null"
      :aria-label="tab.label"
      @click="emit('navigate', tab.key)"
    >
      <svg
        :key="active === tab.key ? `${tab.key}-${pulseKey}` : tab.key"
        class="app-tab-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          v-for="(path, index) in tab.paths"
          :key="index"
          :d="path"
        />
      </svg>

      <span class="app-tab-label">{{ tab.label }}</span>
    </button>
  </nav>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  active: {
    type: String,
    default: 'home'
  },
  hidden: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['navigate'])

/*
 * tabs 必须声明在 activeIndex / watch 之前：
 * watch(source) 在 setup 阶段会立刻读取一次 computed 拿到旧值，
 * 若 tabs 还在 TDZ 中，组件 setup 直接抛错、整个底栏不渲染。
 */
const tabs = [
  {
    key: 'home',
    label: '首页',
    paths: [
      'M3.5 10.6 12 3.8l8.5 6.8V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z'
    ]
  },
    {
    key: 'stories',
    label: 'AI视界',
    paths: [
      'M12 3.2 13.8 9l5.8 1.8-5.8 1.8L12 18.4l-1.8-5.8L4.4 10.8 10.2 9Z',
      'M18.6 15.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z'
    ]
  },
    {
    key: 'gallery',
    label: '画廊',
    paths: [
      'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
      'M8 9.5h.01',
      'm3 16 5-4.5 3.5 3 3-2.5L21 16'
    ]
  },
  {
    key: 'months',
    label: '月份查看',
    paths: [
      'M4.5 6.5h15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z',
      'M8 3.5v5M16 3.5v5M3.5 11h17',
      'M8 14.5h2M14 14.5h2'
    ]
  },
  {
    key: 'download',
    label: '下载',
    paths: [
      'M12 3.5v11m0 0 4-4m-4 4-4-4',
      'M4.5 17.5v2a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-2'
    ]
  },
  {
    key: 'about',
    label: '关于',
    paths: [
      'M12 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6Z',
      'M12 10.6v6.2',
      'M12 7.6h.01'
    ]
  }
]

const activeIndex = computed(() => {
  const index = tabs.findIndex(tab => tab.key === props.active)
  return index < 0 ? 0 : index
})

// 胶囊平移方向：决定拉伸时哪一侧先动
const direction = ref('right')
// 每次切换换 key，强制重建内层填充块与选中图标，重播拉伸 / 弹簧动画。
// CSS transition 负责胶囊平移，连续快速点击时会自然中断到最新目标；
// key 动画每次从头播放，不会因上一次动画未结束而错乱。
const stretchKey = ref(0)
const pulseKey = ref(0)

watch(activeIndex, (next, previous) => {
  direction.value = next >= previous ? 'right' : 'left'
  stretchKey.value += 1
  pulseKey.value += 1
})
</script>

<style scoped>
.app-tabbar {
  position: fixed;
  z-index: 1000;
  left: 0;
  right: 0;
  bottom: 0;

  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));

  box-sizing: border-box;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px));

  border-top: 1px solid rgba(0, 0, 0, 0.07);
  background: rgba(250, 250, 250, 0.97);

  box-shadow: 0 -6px 22px rgba(0, 0, 0, 0.045);

  /* 显式声明默认可见态，避免被任何残留 transform / 覆盖层影响 */
  transform: translateY(0);
  opacity: 1;
  visibility: visible;
  transition: transform 0.26s cubic-bezier(.4, 0, .2, 1);
}

/* hidden prop 的真实表现：向下滑出，且不再拦截触摸 */
.app-tabbar.is-hidden {
  transform: translateY(120%);
  pointer-events: none;
}

/* 胶囊滑块：外层只负责平移，内层负责拉伸，动画互不打断 */
.app-tab-slider {
  position: absolute;
  z-index: 0;
  top: 6px;
  bottom: calc(6px + env(safe-area-inset-bottom, 0px));
  left: 6px;
  width: calc((100% - 12px) / 6);

  transform: translateX(calc(var(--tab-index, 0) * 100%));
  transition: transform 0.42s cubic-bezier(0.22, 1.2, 0.36, 1);
  pointer-events: none;
}

.app-tab-slider-fill {
  position: absolute;
  inset: 0;

  border-radius: 14px;
  background: rgba(149, 136, 223, 0.13);
  box-shadow: inset 0 0 0 1px rgba(149, 136, 223, 0.16);

  /* 平移时按方向轻微横向拉伸，抵达后自然回弹 */
  animation: capsule-stretch 0.46s cubic-bezier(0.22, 1.2, 0.36, 1) both;
}
.app-tab-slider.to-right .app-tab-slider-fill {
  transform-origin: left center;
}
.app-tab-slider.to-left .app-tab-slider-fill {
  transform-origin: right center;
}

@keyframes capsule-stretch {
  0% { transform: scaleX(1.16); }
  55% { transform: scaleX(0.97); }
  100% { transform: scaleX(1); }
}

/* 顶部指示线：随胶囊一起，无需单独动画 */
.app-tab-slider-fill::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  width: 22px;
  height: 2px;
  border-radius: 0 0 3px 3px;
  background: linear-gradient(90deg, #b49bea, #7aa9e6);
  transform: translateX(-50%);
}

.app-tab {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;

  min-width: 0;
  min-height: 50px;

  padding: 4px 2px;

  border: 0;
  border-radius: 12px;
  background: transparent;

  color: #777b82;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  transition: color 0.26s ease, background 0.26s ease;
}

.app-tab.is-active {
  color: #3f3a63;
}

/* 图标：未选中 -> 选中平滑过渡，选中瞬间一记轻微弹簧缩放（不夸张） */
.app-tab-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  opacity: 0.72;
  transform: scale(0.94);
  transition: opacity 0.26s ease, transform 0.26s ease, stroke-width 0.26s ease;
}
.app-tab.is-active .app-tab-icon {
  opacity: 1;
  transform: scale(1);
  animation: app-tab-icon-pop 0.4s cubic-bezier(0.22, 1.25, 0.36, 1) both;
}

@keyframes app-tab-icon-pop {
  0% { transform: translateY(2px) scale(0.88); }
  58% { transform: translateY(-1px) scale(1.06); }
  100% { transform: translateY(0) scale(1); }
}

.app-tab-label {
  max-width: 100%;
  overflow: hidden;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.72;
  transition: opacity 0.26s ease, color 0.26s ease;
}
.app-tab.is-active .app-tab-label {
  opacity: 1;
}

.app-tab:active {
  background: rgba(149, 136, 223, 0.1);
}

html[data-theme="dark"] .app-tab-slider-fill {
  background: rgba(167, 145, 240, 0.17);
  box-shadow: inset 0 0 0 1px rgba(167, 145, 240, 0.2);
}

html[data-theme="dark"] .app-tab-slider-fill::after {
  background: linear-gradient(90deg, #c4aef5, #8fbcf5);
}

html[data-theme="dark"] .app-tabbar {
  border-top-color: rgba(255, 255, 255, 0.09);
  background: rgba(20, 20, 22, 0.97);
  box-shadow: 0 -6px 22px rgba(0, 0, 0, 0.28);
}

html[data-theme="dark"] .app-tab {
  color: #9a9da4;
}

html[data-theme="dark"] .app-tab.is-active {
  color: #d8ceff;
}

@media (max-width: 340px) {
  .app-tab-icon {
    width: 20px;
    height: 20px;
    flex-basis: 20px;
  }

  .app-tab-label {
    font-size: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-tabbar,
  .app-tab-slider {
    transition: none;
  }

  .app-tab-slider-fill,
  .app-tab.is-active .app-tab-icon {
    animation: none;
  }

  .app-tab-icon,
  .app-tab-label {
    transition: none;
  }
}
</style>
