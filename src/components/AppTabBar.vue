<template>
  <nav
    class="app-tabbar"
    :class="{ 'is-hidden': hidden }"
    aria-label="应用主导航"
  >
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
defineProps({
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

const tabs = [
  {
    key: 'home',
    label: '首页',
    paths: [
      'M3.5 10.6 12 3.8l8.5 6.8V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z'
    ]
  },
  {
    key: 'months',
    label: '月份',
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
    key: 'stories',
    label: 'AI视界',
    paths: [
      'M12 3.2 13.8 9l5.8 1.8-5.8 1.8L12 18.4l-1.8-5.8L4.4 10.8 10.2 9Z',
      'M18.6 15.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z'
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
</script>

<style scoped>
.app-tabbar {
  position: fixed;
  z-index: 950;
  left: 0;
  right: 0;
  bottom: 0;

  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));

  box-sizing: border-box;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px));

  border-top: 1px solid rgba(0, 0, 0, 0.07);
  background: rgba(250, 250, 250, 0.97);

  box-shadow: 0 -6px 22px rgba(0, 0, 0, 0.045);
}

.app-tab {
  position: relative;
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

  transition: color 0.18s ease, background 0.18s ease;
}

.app-tab.is-active {
  color: #3f3a63;
  background: rgba(149, 136, 223, 0.11);
}

.app-tab.is-active::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;

  width: 22px;
  height: 2px;
  border-radius: 0 0 3px 3px;

  background: linear-gradient(90deg, #b49bea, #7aa9e6);
  transform: translateX(-50%);
}

.app-tab-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
}

.app-tab-label {
  max-width: 100%;
  overflow: hidden;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-tab:active {
  background: rgba(149, 136, 223, 0.16);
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
  background: rgba(167, 145, 240, 0.16);
}

html[data-theme="dark"] .app-tab.is-active::before {
  background: linear-gradient(90deg, #c4aef5, #8fbcf5);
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
</style>
