<template>
  <div class="month-picker">
    <!-- 顶部入口按钮 -->
    <button
      type="button"
      class="month-trigger"
      :class="{ active: open || selectedMonth }"
      :disabled="loading"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="openPicker"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="3.5"
          y="5"
          width="17"
          height="15.5"
          rx="3"
          stroke="currentColor"
          stroke-width="1.5"
        />
        <path
          d="M7.5 3.5V7M16.5 3.5V7M3.5 9.5H20.5"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
        <path
          d="M8 13H8.01M12 13H12.01M16 13H16.01M8 16.5H8.01M12 16.5H12.01"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>

      <span>{{ selectedMonth ? '切换月份' : '按月份' }}</span>
    </button>
    <Teleport to="body">
      <Transition name="month-dialog">
        <div v-if="open" class="month-backdrop" @click="closePicker">
          <section
            class="month-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="month-dialog-title"
            @click.stop
            @keydown.esc="closePicker"
          >
            <header class="month-dialog-header">
              <div class="month-heading">
                <span class="month-eyebrow">WALLPAPER ARCHIVE</span>

                <h2 id="month-dialog-title">探索时光</h2>

                <p>选择一个月份，重温那段风景。</p>
              </div>

              <button
                type="button"
                class="month-close"
                aria-label="关闭月份选择"
                @click="closePicker"
              >
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M6 6L18 18M18 6L6 18"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </header>

            <div class="month-summary">
              <span class="summary-dot"></span>
              <span>
                共收录
                <strong>{{ totalWallpapers.toLocaleString() }}</strong>
                张壁纸
              </span>
              <span class="summary-divider"></span>
              <span>{{ months.length }} 个有数据的月份</span>
            </div>

            <div class="month-content">
              <div v-if="loading" class="month-state">
                <span class="month-spinner"></span>
                <p>正在读取历史档案…</p>
              </div>

              <div v-else-if="error" class="month-state">
                <div class="month-state-icon">!</div>
                <p>{{ error }}</p>
                <button
                  type="button"
                  class="month-retry"
                  @click="emit('retry')"
                >
                  重新加载
                </button>
              </div>

              <div v-else-if="!months.length" class="month-state">
                <p>暂时没有可用的历史月份。</p>
              </div>

              <!-- 年份切换：一次只展示一年的月份，避免 60 个卡片铺成两屏长列表 -->
              <div v-else class="year-list">
                <div class="year-tabs" role="tablist" aria-label="选择年份">
                  <button
                    v-for="group in groupedMonths"
                    :key="group.year"
                    type="button"
                    role="tab"
                    class="year-tab"
                    :class="{ active: activeYear === String(group.year) }"
                    :aria-selected="activeYear === String(group.year)"
                    @click="activeYear = String(group.year)"
                  >
                    {{ group.year }}
                    <span class="year-tab-count">{{ group.months.length }}</span>
                  </button>
                </div>

                <section v-if="activeGroup" class="year-group">
                  <div class="year-heading">
                    <h3>{{ activeGroup.year }}</h3>
                    <span>{{ activeGroup.months.length }} 个月份</span>
                  </div>

                  <div class="month-grid">
                    <button
                      v-for="month in activeGroup.months"
                      :key="month.key"
                      type="button"
                      class="month-option"
                      :class="[
                        seasonClass(month.month),
                        {
                          selected: selectedMonth === month.key,
                          choosing: selecting === month.key
                        }
                      ]"
                      :disabled="!!selecting"
                      @click="chooseMonth(month)"
                    >
                      <span class="month-option-main">
                        <span class="month-name">
                          {{ month.month }}月
                        </span>

                        <span class="month-count">
                          {{ month.count }} 张
                        </span>
                      </span>

                      <span
                        v-if="selecting === month.key"
                        class="month-option-spinner"
                      ></span>
                    </button>
                  </div>
                </section>
              </div>
            </div>

            <footer class="month-dialog-footer">
              <div class="month-footer-note">
                <span class="footer-sparkle">✳</span>
                每一张壁纸，都是一段时光
              </div>

              <button type="button" class="month-cancel" @click="closePicker">
                关闭
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useOverlayHistory } from '../composables/useOverlayHistory'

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

const emit = defineEmits(['open', 'select', 'retry'])

const open = ref(false)
const overlayHistory = useOverlayHistory('month-picker', () => {
  open.value = false
})

const groupedMonths = computed(() => {
  const groups = new Map()

  for (const month of props.months) {
    if (!groups.has(month.year)) {
      groups.set(month.year, [])
    }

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

// 默认停在已选月份所在年份，否则展示最新的一年
const activeYear = ref('')
const activeGroup = computed(() =>
  groupedMonths.value.find(group => String(group.year) === activeYear.value) ||
  groupedMonths.value[0] ||
  null
)

watch(
  groupedMonths,
  groups => {
    if (!groups.length) return
    const selectedYear = props.selectedMonth?.split('-')[0]
    const target = groups.find(group => String(group.year) === selectedYear) || groups[0]
    if (!groups.some(group => String(group.year) === activeYear.value)) {
      activeYear.value = String(target.year)
    }
  },
  { immediate: true }
)

/* 按季节给月份卡片配色：春绿、夏蓝、秋橙、冬紫 */
function seasonClass(month) {
  const m = Number(month)
  if (m >= 3 && m <= 5) return 'season-spring'
  if (m >= 6 && m <= 8) return 'season-summer'
  if (m >= 9 && m <= 11) return 'season-autumn'
  return 'season-winter'
}

function openPicker() {
  if (props.loading) return

  open.value = true
  overlayHistory.open()
  emit('open')
}

function closePicker() {
  overlayHistory.close()
}

/* 父级数据加载成功后关闭：不应该回退浏览器历史 */
function dismissPickerProgrammatically() {
  overlayHistory.reset()
  open.value = false
}

function chooseMonth(month) {
  if (props.selecting) return
  emit('select', month)
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    closePicker()
  }
}

watch(open, value => {
  if (value) {
    window.addEventListener('keydown', handleKeydown)
  } else {
    window.removeEventListener('keydown', handleKeydown)
  }
})


/*
 * 父组件成功加载月份数据后会更新 selectedMonth。
 * 监听这个变化，在数据加载成功后自动关闭弹窗。
 */
watch(
  () => props.selectedMonth,
  (value, oldValue) => {
    if (value && value !== oldValue) {
      dismissPickerProgrammatically()
    }
  }
)

/*
 * 如果用户重新选择当前已经显示的月份，
 * selectedMonth 不会发生变化。
 * 因此还要在对应月份的加载动画结束后关闭弹窗。
 *
 * 只有加载成功、当前选中月份与本次加载月份一致时才关闭。
 * 加载失败时 selectedMonth 不匹配，弹窗继续显示错误提示。
 */
watch(
  () => props.selecting,
  (value, oldValue) => {
    if (
      oldValue &&
      !value &&
      props.selectedMonth === oldValue
    ) {
      dismissPickerProgrammatically()
    }
  }
)


onMounted(() => {
  if (open.value) {
    window.addEventListener('keydown', handleKeydown)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.month-picker {
  flex: 0 0 auto;
}

.month-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 34px;
  padding: 0 11px;
  border: 1px solid rgba(0, 0, 0, 0.09);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.64);
  color: #393939;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.month-trigger svg {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}

.month-trigger:hover,
.month-trigger.active {
  background: rgba(255, 255, 255, 0.96);
  border-color: rgba(0, 0, 0, 0.17);
}

.month-trigger:active {
  transform: scale(0.97);
}

.month-trigger:disabled {
  opacity: 0.6;
  cursor: wait;
}

/* 全屏遮罩：Teleport 后不再受 sticky header 的定位上下文影响 */
.month-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;

  display: flex;
  align-items: center;
  justify-content: center;

  box-sizing: border-box;
  padding: max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));

  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;

  background: rgba(19, 22, 26, 0.32);
  backdrop-filter: blur(9px) saturate(120%);
  -webkit-backdrop-filter: blur(9px) saturate(120%);
}

/* 毛玻璃主体 */
.month-dialog {
  display: flex;
  flex-direction: column;

  box-sizing: border-box;
  width: min(480px, 100%);
  max-height: calc(100vh - 24px);
  max-height: calc(
    100dvh - max(12px, env(safe-area-inset-top)) -
      max(12px, env(safe-area-inset-bottom))
  );
  min-height: 0;
  flex-shrink: 0;
  margin: auto;
  overflow: hidden;

  border: 1px solid rgba(255, 255, 255, 0.62);
  border-radius: 20px;

  color: #292a27;
  background: rgba(250, 250, 247, 0.76);

  backdrop-filter: blur(28px) saturate(155%);
  -webkit-backdrop-filter: blur(28px) saturate(155%);

  box-shadow:
    0 24px 80px rgba(0, 0, 0, 0.2),
    0 2px 10px rgba(0, 0, 0, 0.05);
}

/* 柔和的四色氛围光晕：只叠在玻璃层上，不改全局玻璃背景规则，
   这样不支持 backdrop-filter 的 WebView 降级依然有实色底。 */
.month-dialog::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;

  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 146, 174, 0.32), transparent 72%),
    radial-gradient(72% 32% at 98% 2%, rgba(116, 166, 255, 0.30), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(86, 204, 162, 0.26), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(184, 140, 246, 0.26), transparent 72%);
}

.month-dialog-header,
.month-summary,
.month-dialog-footer {
  flex-shrink: 0;
}

.month-dialog-header,
.month-summary,
.month-content,
.month-dialog-footer {
  position: relative;
  z-index: 1;
}

.month-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 22px 15px;
}

.month-heading {
  min-width: 0;
}

.month-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  color: #7d72a5;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 1.7px;
}

.month-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff8fa8, #a78bfa 55%, #5aa9e6);
  box-shadow: 0 0 6px rgba(167, 139, 250, 0.55);
}

.month-heading h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.6px;

  background: linear-gradient(100deg, #e05a7b 0%, #a463d8 34%, #4f7fd4 66%, #2b9b82 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.month-heading p {
  margin: 7px 0 0;
  color: #6d7269;
  font-size: 11px;
  line-height: 1.6;
}

.month-close {
  display: grid;
  flex: 0 0 32px;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.45);
  color: #55574f;
  cursor: pointer;
}

.month-close svg {
  width: 16px;
  height: 16px;
}

.month-close:hover {
  background: rgba(255, 255, 255, 0.8);
}

.month-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0 22px;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 11px;
  background:
    linear-gradient(100deg, rgba(255, 224, 235, 0.5), rgba(226, 235, 255, 0.42) 42%, rgba(219, 246, 232, 0.45)),
    rgba(255, 255, 255, 0.42);
  color: #5f665c;
  font-size: 10px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
}

.month-summary strong {
  font-weight: 700;
  background: linear-gradient(100deg, #e05a7b, #7b62cf 60%, #2b8fae);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

/* 绿色呼吸小点：光晕扩散 + 轻微明暗起伏 */
.summary-dot {
  position: relative;
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #2fbd6b;
  box-shadow: 0 0 0 0 rgba(47, 189, 107, 0.55), 0 0 5px rgba(47, 189, 107, 0.6);
  animation: summary-breathe 2.2s ease-in-out infinite;
}

.summary-dot::after {
  content: '';
  position: absolute;
  inset: 1.5px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
}

@keyframes summary-breathe {
  0%,
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(47, 189, 107, 0.55), 0 0 5px rgba(47, 189, 107, 0.55);
  }
  50% {
    transform: scale(1.22);
    box-shadow: 0 0 0 5px rgba(47, 189, 107, 0), 0 0 11px rgba(47, 189, 107, 0.9);
  }
}

.summary-divider {
  width: 1px;
  height: 12px;
  margin: 0 3px;
  background: rgba(0, 0, 0, 0.12);
}

/* 只有月份列表滚动，标题和底部操作固定 */
.month-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 18px 22px 20px;
}

/* 年份切换条：横向一行，超出可滚动 */
.year-tabs {
  display: flex;
  gap: 6px;
  max-width: 100%;
  margin-bottom: 16px;
  padding-bottom: 3px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.year-tabs::-webkit-scrollbar {
  display: none;
}

.year-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
  height: 30px;
  padding: 0 11px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.52);
  color: #6b6e64;
  font: inherit;
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.year-tab:hover {
  background: rgba(255, 255, 255, 0.85);
  color: #343630;
}

.year-tab.active {
  border-color: rgba(164, 99, 216, 0.42);
  background: linear-gradient(100deg, rgba(224, 90, 123, 0.14), rgba(127, 106, 214, 0.18));
  color: #6a4fb0;
}

.year-tab-count {
  font-size: 9px;
  font-weight: 600;
  opacity: 0.7;
}

.year-heading {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 12px;
}

.year-heading h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: #343630;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.4px;
}

.year-heading h3::before {
  content: '';
  width: 4px;
  height: 14px;
  flex: 0 0 auto;
  border-radius: 3px;
  background: linear-gradient(180deg, #ff8fa8, #a78bfa 52%, #4f9fd4);
}

.year-heading span {
  color: #7b7f74;
  font-size: 10px;
}

.month-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
 

 

.month-number {
  color: #85877d;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 1px;
}


.month-option-spinner,
.month-spinner {
  display: block;
  width: 14px;
  height: 14px;
  border: 1.5px solid rgba(80, 80, 80, 0.18);
  border-top-color: #555;
  border-radius: 50%;
  animation: month-spin 0.7s linear infinite;
}


/* 四季主题色，月份卡片按季节取色 */
.season-spring {
  --season: #42a874;
  --season-soft: rgba(96, 196, 140, .16);
  --season-strong: rgba(96, 196, 140, .30);
  --season-border: rgba(66, 168, 116, .32);
}

.season-summer {
  --season: #3f9ccc;
  --season-soft: rgba(96, 180, 230, .16);
  --season-strong: rgba(96, 180, 230, .30);
  --season-border: rgba(63, 156, 204, .32);
}

.season-autumn {
  --season: #d08a3c;
  --season-soft: rgba(240, 180, 96, .18);
  --season-strong: rgba(240, 180, 96, .32);
  --season-border: rgba(208, 138, 60, .34);
}

.season-winter {
  --season: #8b7bd8;
  --season-soft: rgba(160, 140, 240, .16);
  --season-strong: rgba(160, 140, 240, .30);
  --season-border: rgba(139, 123, 216, .32);
}

.month-option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;

  box-sizing: border-box;
  min-width: 0;
  min-height: 52px;
  padding: 0 11px;

  border: 1px solid var(--season-border, rgba(70, 75, 60, .12));
  border-radius: 10px;
  background: linear-gradient(135deg, var(--season-soft, transparent), rgba(255, 255, 255, .55));
  color: #393b34;

  text-align: left;
  cursor: pointer;

  transition:
    background .18s ease,
    border-color .18s ease,
    transform .18s ease;
}

/* 左侧一条季节色小竖线，让色彩更明确 */
.month-option::before {
  content: '';
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--season, #8b93a0);
  opacity: .72;
  pointer-events: none;
  transition:
    opacity .18s ease,
    top .18s ease,
    bottom .18s ease;
}

.month-option-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;

  width: 100%;
  min-width: 0;
}

.month-name {
  margin: 0;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.3;
  white-space: nowrap;
}

.month-count {
  flex: 0 0 auto;
  margin: 0;
  padding: 1px 5px;

  border-radius: 5px;
  background: var(--season-strong, rgba(0, 0, 0, .06));
  color: var(--season, #85877d);
  font-size: 10px;
  font-weight: 650;
  line-height: 1.3;
  white-space: nowrap;
}

.month-option.selected {
  border-color: var(--season, #5b6b4e);
  background: linear-gradient(135deg, var(--season-strong, rgba(224, 232, 215, .8)), rgba(255, 255, 255, .74));
  box-shadow: 0 0 0 2px var(--season-soft, rgba(0, 0, 0, .05));
}

.month-option.selected .month-name {
  color: var(--season, #30392a);
}

.month-option.selected .month-count {
  background: var(--season, #5b6b4e);
  color: #fff;
}

.month-option.selected::before {
  opacity: 1;
  top: 6px;
  bottom: 6px;
}

.month-option:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: var(--season, rgba(70, 75, 60, .25));
  background: linear-gradient(135deg, var(--season-strong, rgba(255, 255, 255, .78)), rgba(255, 255, 255, .86));
}

.month-option:disabled {
  cursor: wait;
}

.month-option.choosing .month-option-main {
  padding-right: 15px;
}

.month-option-spinner {
  position: absolute;
  top: 50%;
  right: 9px;

  width: 11px;
  height: 11px;

  transform: translateY(-50%);
}


.month-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 150px;
  color: #777970;
  text-align: center;
  font-size: 12px;
}

.month-state p {
  max-width: 100%;
  margin: 0;
  line-height: 1.7;
}

.month-state-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(160, 95, 65, 0.1);
  color: #a05f41;
  font-weight: 700;
}

.month-retry {
  padding: 8px 12px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.65);
  color: #333;
  cursor: pointer;
}

.month-dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 22px 16px;
  border-top: 1px solid rgba(0, 0, 0, 0.07);
}

.month-footer-note {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #85877d;
  font-size: 10px;
}

.footer-sparkle {
  font-size: 14px;
  background: linear-gradient(135deg, #ff8fa8, #a78bfa 55%, #4f9fd4);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.month-cancel {
  flex: 0 0 auto;
  height: 33px;
  padding: 0 16px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 9px;
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
  color: #fff;
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(90, 105, 200, 0.28);
}

.month-cancel:hover {
  box-shadow: 0 6px 18px rgba(90, 105, 200, 0.4);
  filter: brightness(1.08);
}

.month-dialog-enter-active,
.month-dialog-leave-active {
  transition: opacity 0.2s ease;
}

.month-dialog-enter-active .month-dialog,
.month-dialog-leave-active .month-dialog {
  transition: transform 0.22s ease;
}

.month-dialog-enter-from,
.month-dialog-leave-to {
  opacity: 0;
}

.month-dialog-enter-from .month-dialog,
.month-dialog-leave-to .month-dialog {
  transform: translateY(8px) scale(0.985);
}

@keyframes month-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 手机端 */
@media (max-width: 700px) {
  .month-backdrop {
    padding: max(10px, env(safe-area-inset-top)) 10px
      max(10px, env(safe-area-inset-bottom));
  }

  .month-dialog {
    width: 100%;
    max-width: 440px;
    max-height: calc(100vh - 20px);
    max-height: calc(
      100dvh - max(10px, env(safe-area-inset-top)) -
        max(10px, env(safe-area-inset-bottom))
    );
    border-radius: 17px;
  }

  .month-dialog-header {
    gap: 10px;
    padding: 17px 16px 12px;
  }

  .month-heading h2 {
    font-size: 21px;
  }

  .month-heading p {
    font-size: 10px;
  }

  .month-summary {
    gap: 6px;
    margin: 0 16px;
    padding: 9px 10px;
    font-size: 9px;
  }

  .month-content {
    padding: 14px 16px 16px;
  }

  .year-tabs {
    margin-bottom: 12px;
  }

  .year-heading h3 {
    font-size: 15px;
  }


 
  .month-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .month-option {
    min-height: 48px;
    padding: 0 9px;
    border-radius: 9px;
  }

  .month-name {
    font-size: 11px;
  }

  .month-count {
    font-size: 9px;
  }
 

  .month-dialog-footer {
    gap: 8px;
    padding: 10px 16px max(12px, env(safe-area-inset-bottom));
  }

  .month-footer-note {
    min-width: 0;
    font-size: 9px;
  }

  .month-cancel {
    height: 32px;
  }
}

@media (max-width: 360px) {
  .month-backdrop {
    padding-right: 8px;
    padding-left: 8px;
  }

  .month-dialog {
    border-radius: 15px;
  }

  .month-dialog-header {
    padding-right: 13px;
    padding-left: 13px;
  }

  .month-summary {
    margin-right: 13px;
    margin-left: 13px;
  }

  .month-content {
    padding-right: 13px;
    padding-left: 13px;
  }

  .month-option {
    min-height: 44px;
    padding: 0 6px;
  }

  .month-grid {
    gap: 5px;
  }

  .month-option-main {
    gap: 4px;
  }

  .month-name {
    font-size: 10px;
  }

  .month-count {
    font-size: 9px;
  }

  .month-dialog-footer {
    padding-right: 13px;
    padding-left: 13px;
  }
}

/* 深色主题 */
html[data-theme="dark"] .month-trigger {
    border-color: rgba(255, 255, 255, 0.1);
    background: rgba(35, 35, 35, 0.7);
    color: #eee;
  }

html[data-theme="dark"] .month-trigger:hover,
html[data-theme="dark"] .month-trigger.active {
    background: rgba(55, 55, 55, 0.9);
    border-color: rgba(255, 255, 255, 0.2);
  }

html[data-theme="dark"] .month-backdrop {
    background: rgba(0, 0, 0, 0.46);
  }

html[data-theme="dark"] .month-dialog {
    border-color: rgba(255, 255, 255, 0.17);
    background: rgba(35, 36, 34, 0.78);
    color: #eee;
  }

html[data-theme="dark"] .month-dialog::before {
    background:
      radial-gradient(78% 34% at 2% 0%, rgba(255, 120, 160, 0.24), transparent 72%),
      radial-gradient(72% 32% at 98% 2%, rgba(96, 146, 255, 0.22), transparent 72%),
      radial-gradient(80% 38% at 100% 100%, rgba(60, 200, 150, 0.20), transparent 72%),
      radial-gradient(74% 36% at 0% 100%, rgba(170, 120, 240, 0.22), transparent 72%);
  }

html[data-theme="dark"] .month-heading h2 {
    background: linear-gradient(100deg, #ff91ad 0%, #c39bf3 34%, #7fb2ff 66%, #6fdbb6 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: transparent;
  }

html[data-theme="dark"] .month-summary strong {
    background: linear-gradient(100deg, #ff91ad, #b9a4ff 60%, #7fd4ef);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    color: transparent;
  }

html[data-theme="dark"] .month-eyebrow {
    color: #c0b2ea;
  }

html[data-theme="dark"] .year-heading h3 {
    color: #f0f0eb;
  }

html[data-theme="dark"] .month-heading p,
html[data-theme="dark"] .month-summary,
html[data-theme="dark"] .year-heading span,
html[data-theme="dark"] .month-number,
html[data-theme="dark"] .month-footer-note {
    color: #b2b3aa;
  }

html[data-theme="dark"] .month-summary {
    border-color: rgba(255, 255, 255, 0.12);
    background:
      linear-gradient(100deg, rgba(255, 140, 175, 0.14), rgba(120, 160, 255, 0.12) 42%, rgba(90, 210, 165, 0.12)),
      rgba(255, 255, 255, 0.055);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }

html[data-theme="dark"] .summary-dot {
    background: #4ade80;
    box-shadow: 0 0 0 0 rgba(74, 222, 128, 0.55), 0 0 6px rgba(74, 222, 128, 0.7);
    animation-name: summary-breathe-dark;
  }

@keyframes summary-breathe-dark {
  0%,
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 0 rgba(74, 222, 128, 0.55), 0 0 6px rgba(74, 222, 128, 0.6);
  }
  50% {
    transform: scale(1.22);
    box-shadow: 0 0 0 5px rgba(74, 222, 128, 0), 0 0 13px rgba(74, 222, 128, 0.95);
  }
}

html[data-theme="dark"] .summary-divider {
    background: rgba(255, 255, 255, 0.17);
  }

html[data-theme="dark"] .month-close,
html[data-theme="dark"] .month-retry {
    border-color: rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.07);
    color: #eee;
  }

html[data-theme="dark"] .month-close:hover {
    background: rgba(255, 255, 255, 0.14);
  }

/* 深色下把四季色提亮，保证边框 / 彩条 / 文字的对比度 */
html[data-theme="dark"] .season-spring {
    --season: #6fd8a0;
    --season-soft: rgba(96, 196, 140, 0.13);
    --season-strong: rgba(96, 196, 140, 0.26);
    --season-border: rgba(111, 216, 160, 0.3);
  }

html[data-theme="dark"] .season-summer {
    --season: #6fc4ee;
    --season-soft: rgba(96, 180, 230, 0.13);
    --season-strong: rgba(96, 180, 230, 0.26);
    --season-border: rgba(111, 196, 238, 0.3);
  }

html[data-theme="dark"] .season-autumn {
    --season: #f0b464;
    --season-soft: rgba(240, 180, 96, 0.14);
    --season-strong: rgba(240, 180, 96, 0.28);
    --season-border: rgba(240, 180, 100, 0.32);
  }

html[data-theme="dark"] .season-winter {
    --season: #b3a4f5;
    --season-soft: rgba(160, 140, 240, 0.13);
    --season-strong: rgba(160, 140, 240, 0.26);
    --season-border: rgba(179, 164, 245, 0.3);
  }

html[data-theme="dark"] .month-option {
    border-color: var(--season-border, rgba(255, 255, 255, 0.12));
    background: linear-gradient(135deg, var(--season-soft, transparent), rgba(255, 255, 255, 0.045));
    color: #eee;
  }

html[data-theme="dark"] .month-count {
    color: var(--season, #b2b3aa);
  }

html[data-theme="dark"] .month-option:hover:not(:disabled) {
    border-color: var(--season, rgba(255, 255, 255, 0.2));
    background: linear-gradient(135deg, var(--season-strong, rgba(255, 255, 255, 0.1)), rgba(255, 255, 255, 0.09));
  }

html[data-theme="dark"] .month-option.selected {
    border-color: var(--season, #8a987d);
    background: linear-gradient(135deg, var(--season-strong, rgba(100, 119, 85, 0.35)), rgba(255, 255, 255, 0.08));
    box-shadow: 0 0 0 2px var(--season-soft, rgba(255, 255, 255, 0.05));
  }

html[data-theme="dark"] .month-option.selected .month-name {
    color: var(--season, #e8eedf);
  }

html[data-theme="dark"] .month-dialog-footer {
    border-top-color: rgba(255, 255, 255, 0.1);
  }


@media (prefers-reduced-motion: reduce) {
  .month-trigger,
  .month-option,
  .month-dialog-enter-active,
  .month-dialog-leave-active,
  .month-dialog-enter-active .month-dialog,
  .month-dialog-leave-active .month-dialog {
    transition: none;
  }

  .month-spinner,
  .month-option-spinner,
  .summary-dot {
    animation: none;
  }

  .month-option::before {
    transition: none;
  }
}

/* ==========================================================
   淡彩微调层：整体降一档饱和度，保留通透的玻璃质感
   ========================================================== */
.season-spring {
  --season: #62a888;
  --season-soft: rgba(96, 196, 140, 0.09);
  --season-strong: rgba(96, 196, 140, 0.18);
  --season-border: rgba(98, 168, 136, 0.22);
}

.season-summer {
  --season: #6b9fc0;
  --season-soft: rgba(96, 180, 230, 0.09);
  --season-strong: rgba(96, 180, 230, 0.18);
  --season-border: rgba(107, 159, 192, 0.22);
}

.season-autumn {
  --season: #c99a63;
  --season-soft: rgba(240, 180, 96, 0.10);
  --season-strong: rgba(240, 180, 96, 0.20);
  --season-border: rgba(201, 154, 99, 0.24);
}

.season-winter {
  --season: #9a8cc4;
  --season-soft: rgba(160, 140, 240, 0.09);
  --season-strong: rgba(160, 140, 240, 0.18);
  --season-border: rgba(154, 140, 196, 0.22);
}

html[data-theme="dark"] .season-spring {
  --season: #8cc9a6;
  --season-soft: rgba(96, 196, 140, 0.09);
  --season-strong: rgba(96, 196, 140, 0.17);
  --season-border: rgba(140, 201, 166, 0.22);
}

html[data-theme="dark"] .season-summer {
  --season: #9fc6e6;
  --season-soft: rgba(96, 180, 230, 0.09);
  --season-strong: rgba(96, 180, 230, 0.17);
  --season-border: rgba(159, 198, 230, 0.22);
}

html[data-theme="dark"] .season-autumn {
  --season: #e0bb8c;
  --season-soft: rgba(240, 180, 96, 0.10);
  --season-strong: rgba(240, 180, 96, 0.19);
  --season-border: rgba(224, 187, 140, 0.24);
}

html[data-theme="dark"] .season-winter {
  --season: #b3a8dd;
  --season-soft: rgba(160, 140, 240, 0.09);
  --season-strong: rgba(160, 140, 240, 0.17);
  --season-border: rgba(179, 168, 221, 0.22);
}

.month-dialog::before {
  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 146, 174, 0.19), transparent 72%),
    radial-gradient(72% 32% at 98% 2%, rgba(116, 166, 255, 0.18), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(86, 204, 162, 0.15), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(184, 140, 246, 0.15), transparent 72%);
}

html[data-theme="dark"] .month-dialog::before {
  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 120, 160, 0.15), transparent 72%),
    radial-gradient(72% 32% at 98% 2%, rgba(96, 146, 255, 0.14), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(60, 200, 150, 0.12), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(170, 120, 240, 0.14), transparent 72%);
}

/* 渐变文字只能用 background-image 覆盖：background 简写会把
   background-clip:text 重置成 border-box，标题会变成一条彩色横条 */
.month-heading h2 {
  background-image: linear-gradient(100deg, #d98a9f 0%, #a086c9 34%, #7f9cc9 66%, #76ad96 100%);
}

html[data-theme="dark"] .month-heading h2 {
  background-image: linear-gradient(100deg, #f0a8bd 0%, #c4aee8 34%, #a3c4ef 66%, #93d3b8 100%);
}

.month-eyebrow::before {
  background: linear-gradient(135deg, #efa8b8, #b7a5e0 55%, #8fb8dd);
  box-shadow: 0 0 5px rgba(167, 139, 250, 0.35);
}

.year-heading h3::before {
  background: linear-gradient(180deg, #efa8b8, #b7a5e0 52%, #8fb8dd);
}

.footer-sparkle {
  background-image: linear-gradient(135deg, #efa8b8, #b7a5e0 55%, #8fb8dd);
}

.month-summary {
  background:
    linear-gradient(100deg, rgba(255, 224, 235, 0.30), rgba(226, 235, 255, 0.26) 42%, rgba(219, 246, 232, 0.28)),
    rgba(255, 255, 255, 0.52);
}

html[data-theme="dark"] .month-summary {
  background:
    linear-gradient(100deg, rgba(255, 140, 175, 0.09), rgba(120, 160, 255, 0.08) 42%, rgba(90, 210, 165, 0.08)),
    rgba(255, 255, 255, 0.055);
}

.month-summary strong {
  background-image: linear-gradient(100deg, #d98a9f, #9a86c9 60%, #76ad96);
}

html[data-theme="dark"] .month-summary strong {
  background-image: linear-gradient(100deg, #f0a8bd, #c4aee8 60%, #93d3b8);
}

.summary-dot {
  background: #43bd78;
}

html[data-theme="dark"] .summary-dot {
  background: #5fcf8c;
}

.month-option::before {
  opacity: 0.5;
}

.month-option.selected::before {
  opacity: 0.8;
}

.month-cancel {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
  box-shadow: 0 4px 12px rgba(90, 105, 200, 0.2);
}
</style>
