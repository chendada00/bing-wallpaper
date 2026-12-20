<template>
  <section class="month-browser" aria-label="月份浏览">
    <header class="mb-page-head">
      <div class="mb-head-copy">
        <span class="mb-eyebrow">WALLPAPER ARCHIVE</span>
        <h1>月份浏览</h1>
        <p>按年月翻阅每日精选，每一张都是一段留存的风景。</p>
      </div>

      <div v-if="months.length" class="mb-total">
        <strong>{{ totalWallpapers.toLocaleString() }}</strong>
        <span>张壁纸 · {{ months.length }} 个月份</span>
      </div>
    </header>

    <div v-if="loading" class="mb-state">
      <div class="mb-progress">
        <LoadingProgressBar label="正在读取历史档案…" />
      </div>
    </div>

    <div v-else-if="error" class="mb-state mb-state-error">
      <span class="mb-state-icon" aria-hidden="true">!</span>
      <p>{{ error }}</p>
      <button type="button" class="mb-retry" @click="emit('retry')">重新加载</button>
    </div>

    <div v-else-if="!months.length" class="mb-state">
      <span class="mb-state-icon" aria-hidden="true">◇</span>
      <p>暂时没有可用的历史月份。</p>
    </div>

    <div v-else class="mb-years">
      <section
        v-for="group in groupedMonths"
        :key="group.year"
        class="mb-year"
      >
        <header class="mb-year-head">
          <h2>{{ group.year }}</h2>
          <span>{{ group.months.length }} 个月份</span>
        </header>

        <div class="mb-month-grid">
          <button
            v-for="month in group.months"
            :key="month.key"
            type="button"
            class="mb-month"
            :class="[
              seasonClass(month.month),
              {
                'is-selected': selectedMonth === month.key,
                'is-loading': selecting === month.key
              }
            ]"
            :disabled="!!selecting"
            @click="emit('select', month)"
          >
            <span class="mb-month-mark" aria-hidden="true" />
            <strong class="mb-month-name">{{ month.month }}月</strong>
            <span class="mb-month-count">{{ month.count }} 张</span>
            <span
              v-if="selecting === month.key"
              class="mb-month-spinner"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import LoadingProgressBar from './LoadingProgressBar.vue'

const props = defineProps({
  months: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ''
  },
  selectedMonth: {
    type: String,
    default: ''
  },
  selecting: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['select', 'retry'])

const groupedMonths = computed(() => {
  const groups = new Map()

  for (const month of props.months) {
    if (!groups.has(month.year)) groups.set(month.year, [])
    groups.get(month.year).push(month)
  }

  return Array.from(groups.entries())
    .map(([year, months]) => ({
      year,
      months: [...months].sort((a, b) => b.month - a.month)
    }))
    .sort((a, b) => b.year - a.year)
})

const totalWallpapers = computed(() =>
  props.months.reduce((sum, month) => sum + month.count, 0)
)

function seasonClass(month) {
  const value = Number(month)
  if (value >= 3 && value <= 5) return 'season-spring'
  if (value >= 6 && value <= 8) return 'season-summer'
  if (value >= 9 && value <= 11) return 'season-autumn'
  return 'season-winter'
}
</script>

<style scoped>
.month-browser {
  padding: 8px 0 26px;
}

.mb-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;

  padding: 8px 0 22px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.mb-head-copy {
  min-width: 0;
}

/*
 * 页面头部浮在氛围壁纸上，壁纸主色会变，固定的浅灰小字在偏暖/偏亮的
 * 背景上对比度不够。统一加深字色 + 一层柔光描边，保证任何底色都可读。
 */
.mb-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #62549b;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.8px;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.7);
}

.mb-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: linear-gradient(135deg, #e58fa8, #a78bfa 55%, #6cb8e8);
}

.mb-page-head h1 {
  margin: 10px 0 0;
  font-size: clamp(26px, 3.2vw, 38px);
  font-weight: 750;
  letter-spacing: -1px;
}

.mb-page-head p {
  margin: 8px 0 0;
  color: #42454c;
  font-size: 13px;
  line-height: 1.6;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.72);
}

.mb-total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex: 0 0 auto;
  gap: 2px;
}

.mb-total strong {
  font-size: 25px;
  font-weight: 750;
  letter-spacing: -0.5px;
}

.mb-total span {
  color: #4b4e55;
  font-size: 11px;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.72);
}

.mb-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 260px;
  color: #73767d;
  font-size: 13px;
  text-align: center;
}

.mb-state p {
  max-width: 90%;
  margin: 0;
  line-height: 1.7;
}

.mb-progress {
  width: min(440px, 90%);
}

.mb-state-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(149, 136, 223, 0.12);
  color: #7d6bb5;
  font-size: 18px;
  font-weight: 700;
}

.mb-state-error .mb-state-icon {
  background: rgba(196, 112, 92, 0.12);
  color: #b26953;
}

.mb-month-spinner {
  display: block;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(120, 120, 120, 0.2);
  border-top-color: #7d6bb5;
  border-radius: 50%;
  animation: mb-spin 0.75s linear infinite;
}

.mb-retry {
  padding: 8px 16px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.75);
  color: #333;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.mb-years {
  padding-top: 8px;
}

.mb-year + .mb-year {
  margin-top: 28px;
}

.mb-year-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
}

.mb-year-head h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.mb-year-head h2::before {
  content: '';
  width: 4px;
  height: 16px;
  border-radius: 3px;
  background: linear-gradient(180deg, #e39aae, #a78bfa 55%, #7eb8e8);
}

.mb-year-head span {
  color: #4b4e55;
  font-size: 11px;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.72);
}

.mb-month-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.mb-month {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  box-sizing: border-box;
  min-width: 0;
  min-height: 56px;
  padding: 10px 12px;

  border: 1px solid var(--mb-season-border, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  background:
    linear-gradient(135deg, var(--mb-season-soft, transparent), rgba(255, 255, 255, 0.7));
  color: #35373c;
  font: inherit;
  text-align: left;
  cursor: pointer;

  transition:
    transform 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease;
}

.mb-month:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: var(--mb-season, #9588df);
  background:
    linear-gradient(135deg, var(--mb-season-strong, rgba(149, 136, 223, 0.2)), rgba(255, 255, 255, 0.86));
  box-shadow: 0 8px 18px rgba(70, 60, 120, 0.08);
}

.mb-month:active:not(:disabled) {
  transform: translateY(0);
}

.mb-month:disabled {
  cursor: wait;
}

.mb-month-mark {
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--mb-season, #9588df);
  opacity: 0.7;
}

.mb-month-name {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.mb-month-count {
  flex: 0 0 auto;
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--mb-season-strong, rgba(149, 136, 223, 0.15));
  color: var(--mb-season, #6c609f);
  font-size: 10px;
  font-weight: 650;
  white-space: nowrap;
}

.mb-month.is-selected {
  border-color: var(--mb-season, #9588df);
  box-shadow: 0 0 0 2px var(--mb-season-soft, rgba(149, 136, 223, 0.12));
}

.mb-month.is-selected .mb-month-count {
  background: var(--mb-season, #9588df);
  color: #fff;
}

.mb-month-spinner {
  position: absolute;
  top: 50%;
  right: 10px;
  width: 13px;
  height: 13px;
  transform: translateY(-50%);
}

.mb-month.is-loading .mb-month-count {
  opacity: 0;
}

.season-spring {
  --mb-season: #59a57b;
  --mb-season-soft: rgba(89, 165, 123, 0.1);
  --mb-season-strong: rgba(89, 165, 123, 0.2);
  --mb-season-border: rgba(89, 165, 123, 0.24);
}

.season-summer {
  --mb-season: #4d98c6;
  --mb-season-soft: rgba(77, 152, 198, 0.1);
  --mb-season-strong: rgba(77, 152, 198, 0.2);
  --mb-season-border: rgba(77, 152, 198, 0.24);
}

.season-autumn {
  --mb-season: #c18c4c;
  --mb-season-soft: rgba(193, 140, 76, 0.1);
  --mb-season-strong: rgba(193, 140, 76, 0.2);
  --mb-season-border: rgba(193, 140, 76, 0.24);
}

.season-winter {
  --mb-season: #8a7bcb;
  --mb-season-soft: rgba(138, 123, 203, 0.1);
  --mb-season-strong: rgba(138, 123, 203, 0.2);
  --mb-season-border: rgba(138, 123, 203, 0.24);
}

@keyframes mb-spin {
  to {
    transform: rotate(360deg);
  }
}

html[data-theme="dark"] .mb-page-head {
  border-bottom-color: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .mb-eyebrow {
  color: #bca9ec;
}

html[data-theme="dark"] .mb-page-head h1 {
  color: #f1f1f1;
}

html[data-theme="dark"] .mb-page-head p,
html[data-theme="dark"] .mb-total span,
html[data-theme="dark"] .mb-year-head span {
  color: #dcdde3;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.75);
}

html[data-theme="dark"] .mb-eyebrow {
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.75);
}

html[data-theme="dark"] .mb-total strong {
  color: #eee;
}

html[data-theme="dark"] .mb-state {
  color: #a5a7ad;
}

html[data-theme="dark"] .mb-retry {
  border-color: rgba(255, 255, 255, 0.13);
  background: rgba(255, 255, 255, 0.07);
  color: #eee;
}

html[data-theme="dark"] .mb-year-head h2 {
  color: #eee;
}

html[data-theme="dark"] .mb-month {
  border-color: var(--mb-season-border, rgba(255, 255, 255, 0.1));
  background: linear-gradient(135deg, var(--mb-season-soft, transparent), rgba(255, 255, 255, 0.045));
  color: #ededed;
}

html[data-theme="dark"] .mb-month:hover:not(:disabled) {
  background: linear-gradient(135deg, var(--mb-season-strong, rgba(149, 136, 223, 0.2)), rgba(255, 255, 255, 0.08));
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.22);
}

html[data-theme="dark"] .mb-month.is-selected {
  box-shadow: 0 0 0 2px var(--mb-season-soft, rgba(149, 136, 223, 0.15));
}

html[data-theme="dark"] .mb-month-count {
  color: var(--mb-season, #c7b8f5);
}

html[data-theme="dark"] .mb-month.is-selected .mb-month-count {
  color: #fff;
}

html[data-theme="dark"] .season-spring {
  --mb-season: #83d2a5;
  --mb-season-soft: rgba(131, 210, 165, 0.1);
  --mb-season-strong: rgba(131, 210, 165, 0.2);
  --mb-season-border: rgba(131, 210, 165, 0.26);
}

html[data-theme="dark"] .season-summer {
  --mb-season: #86c8ee;
  --mb-season-soft: rgba(134, 200, 238, 0.1);
  --mb-season-strong: rgba(134, 200, 238, 0.2);
  --mb-season-border: rgba(134, 200, 238, 0.26);
}

html[data-theme="dark"] .season-autumn {
  --mb-season: #e2b57e;
  --mb-season-soft: rgba(226, 181, 126, 0.1);
  --mb-season-strong: rgba(226, 181, 126, 0.2);
  --mb-season-border: rgba(226, 181, 126, 0.26);
}

html[data-theme="dark"] .season-winter {
  --mb-season: #b8a8ee;
  --mb-season-soft: rgba(184, 168, 238, 0.1);
  --mb-season-strong: rgba(184, 168, 238, 0.2);
  --mb-season-border: rgba(184, 168, 238, 0.26);
}

@media (max-width: 1100px) {
  .mb-month-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .month-browser {
    padding-top: 4px;
  }

  .mb-page-head {
    align-items: flex-start;
    padding-bottom: 16px;
  }

  .mb-page-head h1 {
    font-size: 25px;
  }

  .mb-page-head p {
    font-size: 11px;
  }

  .mb-total strong {
    font-size: 21px;
  }

  .mb-total span {
    font-size: 10px;
  }

  .mb-month-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .mb-month {
    min-height: 50px;
    padding: 8px 8px 8px 10px;
    border-radius: 10px;
  }

  .mb-month-name {
    font-size: 13px;
  }

  .mb-month-count {
    font-size: 9px;
  }
}

@media (max-width: 360px) {
  .mb-page-head {
    flex-direction: column;
    gap: 10px;
  }

  .mb-total {
    align-items: flex-start;
    flex-direction: row;
    gap: 6px;
  }

  .mb-month-grid {
    gap: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mb-month {
    transition: none;
  }

  .mb-month:hover:not(:disabled) {
    transform: none;
  }

  .mb-month-spinner {
    animation: none;
  }
}
</style>
