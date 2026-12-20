<template>
  <div
    class="ptr-indicator"
    :class="{
      'is-ready': ready,
      'is-refreshing': refreshing
    }"
    :style="{
      '--ptr-y': distance + 'px',
      opacity: distance > 0 || refreshing ? 1 : 0
    }"
    aria-hidden="true"
  >
    <div class="ptr-pill">
      <span class="ptr-symbol">
        <svg
          v-if="!refreshing"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 5v14" />
          <path d="m6.5 13.5 5.5 5.5 5.5-5.5" />
        </svg>
        <span v-else class="ptr-spinner" />
      </span>

      <span class="ptr-text">
        {{ refreshing ? '正在刷新…' : ready ? '释放刷新' : '下拉刷新' }}
      </span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  distance: {
    type: Number,
    default: 0
  },
  threshold: {
    type: Number,
    default: 68
  },
  refreshing: {
    type: Boolean,
    default: false
  },
  ready: {
    type: Boolean,
    default: false
  }
})
</script>

<style scoped>
.ptr-indicator {
  position: fixed;
  z-index: 940;
  top: 0;
  left: 0;
  right: 0;

  display: flex;
  justify-content: center;

  height: 0;
  pointer-events: none;

  transform: translateY(var(--ptr-y, 0px));
  transition:
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.ptr-indicator:not(.is-refreshing) {
  /* 手指还按着时跟随要跟手，不能每次 touchmove 都走 0.32s 过渡 */
  transition:
    transform 0.06s linear,
    opacity 0.2s ease;
}

.ptr-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;

  margin-top: 6px;
  padding: 7px 14px;

  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;

  background: rgba(28, 28, 34, 0.86);
  color: #fff;

  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);

  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.ptr-symbol {
  display: inline-flex;
  width: 14px;
  height: 14px;
}

.ptr-symbol svg {
  width: 100%;
  height: 100%;
  transform: rotate(180deg);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.ptr-indicator.is-ready .ptr-symbol svg {
  transform: rotate(0deg);
}

.ptr-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ptr-spin 0.75s linear infinite;
}

@keyframes ptr-spin {
  to {
    transform: rotate(360deg);
  }
}

html[data-theme="dark"] .ptr-pill {
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(52, 52, 58, 0.92);
}

@media (prefers-reduced-motion: reduce) {
  .ptr-indicator,
  .ptr-indicator:not(.is-refreshing),
  .ptr-symbol svg {
    transition: none;
  }
  .ptr-spinner {
    animation: none;
  }
}
</style>
