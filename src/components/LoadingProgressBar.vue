<template>
  <div class="load-progress">
    <div
      class="load-progress-track"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="hasProgress ? clamped : undefined"
    >
      <span
        class="load-progress-fill"
        :class="{ 'is-indeterminate': !hasProgress }"
        :style="hasProgress ? { width: clamped + '%' } : null"
      />
    </div>

    <div v-if="label || detail || hasProgress" class="load-progress-meta">
      <span v-if="label" class="load-progress-label">{{ label }}</span>
      <span v-if="detail" class="load-progress-detail">{{ detail }}</span>
      <span v-if="hasProgress" class="load-progress-percent">{{ clamped }}%</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  // 0 - 100；传 null / undefined 表示不确定进度（循环动画）
  progress: { type: Number, default: null },
  label: { type: String, default: '' },
  detail: { type: String, default: '' }
})

const hasProgress = computed(
  () => typeof props.progress === 'number' && Number.isFinite(props.progress)
)
const clamped = computed(() =>
  Math.min(100, Math.max(0, Math.round(props.progress)))
)
</script>

<style scoped>
.load-progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.load-progress-track {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(127, 127, 140, 0.16);
}

.load-progress-fill {
  display: block;
  height: 100%;
  min-width: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, #b49bea, #7aa9e6);
  transition: width 0.28s var(--motion-smooth, ease);
}

.load-progress-fill.is-indeterminate {
  width: 40%;
  animation: load-progress-sweep 1.3s ease-in-out infinite;
}

/*
 * 加载文案浮在氛围壁纸上，底色随壁纸主色变化。
 * 给文字垫一层半透明玻璃底板并加深字色，任何壁纸颜色下都能读清。
 */
.load-progress-meta {
  display: flex;
  align-items: baseline;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
  padding: 5px 14px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.68);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.07);
  font-size: 12px;
  line-height: 1.5;
}

.load-progress-label {
  color: #3f4048;
  font-weight: 600;
}

.load-progress-detail {
  color: #5c5d68;
  font-size: 11px;
}

.load-progress-percent {
  color: #3f4048;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

@keyframes load-progress-sweep {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(360%);
  }
}

html[data-theme='dark'] .load-progress-track {
  background: rgba(200, 190, 235, 0.16);
}

html[data-theme='dark'] .load-progress-fill {
  background: linear-gradient(90deg, #c4aef5, #8fbcf5);
}

html[data-theme='dark'] .load-progress-meta {
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(26, 26, 31, 0.72);
  box-shadow: 0 2px 14px rgba(0, 0, 0, 0.3);
}

html[data-theme='dark'] .load-progress-label,
html[data-theme='dark'] .load-progress-percent {
  color: #eae7f6;
}

html[data-theme='dark'] .load-progress-detail {
  color: #c3c0d2;
}

@media (prefers-reduced-motion: reduce) {
  .load-progress-fill {
    transition: none;
  }
  .load-progress-fill.is-indeterminate {
    animation: none;
    width: 100%;
    opacity: 0.55;
  }
}
</style>
