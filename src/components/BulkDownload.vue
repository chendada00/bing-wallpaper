<template>
  <div class="bulk-download">
    <button
      type="button"
      class="bulk-download-trigger"
      :aria-expanded="visible"
      aria-haspopup="dialog"
      title="批量下载壁纸"
      @click="openDialog"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3v11m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
      </svg>
      <span>批量下载</span>
    </button>

    <Teleport to="body">
      <Transition name="bulk-dialog">
        <div
          v-if="visible"
          class="bulk-dialog-mask"
          @click.self="closeDialog"
          @keydown.esc="closeDialog"
        >
          <section
            class="bulk-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-dialog-title"
          >
            <header class="bulk-dialog-header">
              <div>
                <span class="bulk-eyebrow">WALLPAPER ARCHIVE</span>
                <h2 id="bulk-dialog-title">批量打包下载</h2>
                <p>将所选日期范围内的每日壁纸整理为 ZIP 压缩包。</p>
              </div>
              <button
                class="bulk-close"
                type="button"
                aria-label="关闭"
                :disabled="busy && status !== 'paused'"
                @click="closeDialog"
              >×</button>
            </header>

            <div v-if="status === 'idle' || status === 'error'" class="bulk-config">
              <div
                class="bulk-range-card"
                :class="{ 'is-ai-story': downloadType === 'aiStory' }"
              >
                <div class="bulk-download-mode">
                  <div
                    class="bulk-mode-switch"
                    :class="{ 'is-ai': downloadType === 'aiStory' }"
                  >
                    <span class="bulk-mode-slider" aria-hidden="true"></span>

                    <label
                      class="bulk-mode-option"
                      :class="{ selected: downloadType === 'wallpaper' }"
                    >
                      <input
                        v-model="downloadType"
                        type="radio"
                        value="wallpaper"
                      />
                      <span class="bulk-mode-title">普通壁纸</span>
                      <span class="bulk-mode-desc">预览图 / UHD</span>
                    </label>

                    <label
                      class="bulk-mode-option"
                      :class="{ selected: downloadType === 'aiStory' }"
                    >
                      <input
                        v-model="downloadType"
                        type="radio"
                        value="aiStory"
                      />
                      <span class="bulk-mode-title">AI 视界</span>
                      <span class="bulk-mode-desc">PNG 长图</span>
                    </label>
                  </div>
                </div>

                <div class="bulk-range-heading">
                  <div>
                    <strong>选择下载日期</strong>
                  </div>
                  <div class="bulk-range-badges">
                    <span v-if="selectedDayCount > 0" class="bulk-count-badge">
                      {{ `共 ${selectedDayCount} 张` }}
                    </span>
                    <span class="bulk-range-count">
                     最多 {{ selectedMonthCount }} / {{ maxMonths }} 个月
                    </span>
                  </div>
                </div>

                <div class="bulk-calendar">
                  <div class="bulk-calendar-header">
                    <button
                      type="button"
                      class="bulk-calendar-nav"
                      aria-label="上个月"
                      @click="changeCalendarMonth(-1)"
                    >
                      ‹
                    </button>

                    <strong>{{ calendarTitle }}</strong>

                    <button
                      type="button"
                      class="bulk-calendar-nav"
                      aria-label="下个月"
                      :disabled="calendarNextDisabled"
                      @click="changeCalendarMonth(1)"
                    >
                      ›
                    </button>
                  </div>

                  <div class="bulk-calendar-weekdays">
                    <span v-for="day in weekDays" :key="day">
                      {{ day }}
                    </span>
                  </div>

                  <div class="bulk-calendar-grid">
                    <button
                      v-for="day in calendarCells"
                      :key="day.value"
                      type="button"
                      class="bulk-calendar-day"
                      :class="{
                        'is-outside': !day.inMonth,
                        'is-selected': isDateSelected(day.value),
                        'is-in-range': isDateInRange(day.value),
                        'is-disabled': day.value > todayString
                      }"
                      :disabled="day.value > todayString"
                      @click="selectCalendarDate(day.value)"
                    >
                      {{ day.day }}
                    </button>
                  </div>

                  <div class="bulk-calendar-footer-row">
                    <div class="bulk-calendar-selection">
                      <div>
                        <span>开始</span>
                        <strong>{{ startDate || '未选' }}</strong>
                      </div>
                      <span class="bulk-calendar-selection-arrow">→</span>
                      <div>
                        <span>结束</span>
                        <strong>{{ endDate || '未选' }}</strong>
                      </div>
                    </div>

                    <div class="bulk-presets-group">
                      <span class="bulk-presets-hint">从今天往前数</span>
                      <div class="bulk-date-presets">
                        <button type="button" title="从今天往前数 7 天（含今天）" @click="applyPreset(7)">近 7 天</button>
                        <button type="button" title="从今天往前数 30 天（含今天）" @click="applyPreset(30)">近 30 天</button>
                        <button type="button" title="从今天往前数 60 天（含今天）" @click="applyPreset(60)">近 60 天</button>
                      </div>
                    </div>
                  </div>

                  <p v-if="rangeError" class="bulk-error bulk-inline-error">
                    {{ rangeError }}
                  </p>
                </div>

                <div class="bulk-settings-panel">
                  <Transition name="bulk-tab-content" mode="out-in">
                    <div
                      v-if="downloadType === 'wallpaper'"
                      key="wallpaper"
                      class="bulk-settings-content"
                    >
                      <div class="bulk-settings-heading">
                        <span class="bulk-settings-icon">◈</span>
                        <div>
                          <strong>壁纸下载质量</strong>
                          <small>选择图片分辨率与体积</small>
                        </div>
                      </div>

                      <div class="bulk-quality">
                        <label
                          class="bulk-quality-option"
                          :class="{ selected: quality === 'preview' }"
                        >
                          <input
                            v-model="quality"
                            type="radio"
                            value="preview"
                          />
                          <span class="bulk-radio-mark"></span>
                          <span class="bulk-quality-copy">
                            <strong>预览图</strong>
                            <small>体积小、速度快，适合日常批量收藏</small>
                          </span>
                          <span class="bulk-quality-tag">默认</span>
                        </label>

                        <label
                          class="bulk-quality-option"
                          :class="{ selected: quality === 'uhd' }"
                        >
                          <input
                            v-model="quality"
                            type="radio"
                            value="uhd"
                          />
                          <span class="bulk-radio-mark"></span>
                          <span class="bulk-quality-copy">
                            <strong>高清原图 UHD</strong>
                            <small>高分辨率原图，文件较大且耗时更长</small>
                          </span>
                          <span class="bulk-quality-tag">UHD</span>
                        </label>
                      </div>

                      <div
                        v-if="quality === 'uhd'"
                        class="bulk-notice"
                      >
                        <span class="bulk-notice-icon">!</span>
                        <span>UHD 原图体积较大，批量打包会占用更多流量、时间与本地缓存。</span>
                      </div>

                      <div v-else class="bulk-settings-note">
                        <span class="bulk-settings-note-icon">i</span>
                        <span>支持本地缓存复用；暂停或取消后再次选择相同范围可直接复用已下载图片。</span>
                      </div>
                    </div>

                    <div
                      v-else
                      key="aiStory"
                      class="bulk-settings-content bulk-ai-panel"
                    >
                      <div class="bulk-settings-heading">
                        <span class="bulk-settings-icon">✦</span>
                        <div>
                          <strong>AI 视界导出</strong>
                          <small>将图文内容渲染为 PNG 长图打包</small>
                        </div>
                      </div>

                      <div class="bulk-ai-info">
                        <div class="bulk-ai-info-item">
                          <span class="bulk-ai-info-icon">▧</span>
                          <div>
                            <strong>PNG 无损格式</strong>
                            <small>保留排版与图像细节，单张独立导出</small>
                          </div>
                        </div>

                        <div class="bulk-ai-info-item">
                          <span class="bulk-ai-info-icon">↕</span>
                          <div>
                            <strong>完整长图渲染</strong>
                            <small>自动过滤无有效 AI 视界内容的日期</small>
                          </div>
                        </div>

                        <div class="bulk-ai-info-item">
                          <span class="bulk-ai-info-icon">▤</span>
                          <div>
                            <strong>统一命名归档</strong>
                            <small>按「日期-标题.png」整理进 ZIP</small>
                          </div>
                        </div>
                      </div>

                      <div class="bulk-settings-note bulk-ai-note">
                        <span class="bulk-settings-note-icon">i</span>
                        <span>渲染耗时略高于普通壁纸，已生成的图片会自动写入本地缓存。</span>
                      </div>
                    </div>
                  </Transition>
                </div>
              </div>

              <div class="bulk-action-bar">
                <span class="bulk-limit">
                  <template v-if="selectedDayCount > 0">
                    已选 <strong>{{ selectedDayCount }}</strong> 张
                  </template>
                  <template v-else>
                    请先选择起止日期 · 最多跨 {{ maxMonths }} 个自然月
                  </template>
                </span>
                <button
                  type="button"
                  class="bulk-primary"
                  :disabled="!canStart || preparing"
                  @click="startDownload"
                >
                  <span v-if="preparing" class="bulk-spinner"></span>
                  {{ preparing ? '正在准备数据…' : '开始打包下载' }}
                  <span v-if="!preparing" aria-hidden="true">↗</span>
                </button>
              </div>

              <p v-if="loadError" class="bulk-error bulk-load-error">{{ loadError }}</p>
            </div>

            <div v-else class="bulk-progress">
              <div class="bulk-progress-heading">
                <div>
                  <span class="bulk-eyebrow">DOWNLOAD TASK</span>
                  <h3>{{ statusTitle }}</h3>
                </div>
                <span class="bulk-status-pill" :class="status">{{ statusLabel }}</span>
              </div>

              <div class="bulk-progress-summary">
                <strong>{{ completedCount }}</strong>
                <span>/ {{ totalCount }} 张图片</span>
                <strong class="bulk-percent">{{ progressPercent }}%</strong>
              </div>
              <div class="bulk-progress-track">
                <div class="bulk-progress-fill" :style="{ width: progressPercent + '%' }"></div>
              </div>

              <div class="bulk-current-file">
                <span class="bulk-current-dot"></span>
                <span>{{ currentFile || '等待开始…' }}</span>
              </div>

              <div class="bulk-stats">
                <div><strong>{{ completedCount }}</strong><span>已完成</span></div>
                <div><strong>{{ cachedCount }}</strong><span>缓存复用</span></div>
                <div><strong>{{ failedItems.length }}</strong><span>失败</span></div>
              </div>

              <p v-if="status === 'paused'" class="bulk-hint">任务已暂停。已完成的图片会保留在本地缓存中。</p>
              <p v-else-if="status === 'done'" class="bulk-success">ZIP 已保存到{{ saveTargetHint }}，文件名格式为「日期-标题.{{ downloadType === 'aiStory' ? 'png' : 'jpg' }}」。</p>
              <p v-else-if="status === 'cancelled'" class="bulk-hint">任务已取消。已完成图片仍保留在本地缓存，下次选择相同日期范围和质量时会自动复用。</p>
              <p v-else-if="status === 'error'" class="bulk-error">{{ taskError }}</p>
              <p v-else class="bulk-hint">请保持页面打开。暂停任务不会清除已完成的图片。</p>

              <div v-if="failedItems.length" class="bulk-fail-list">
                <strong>未能下载的图片</strong>
                <span v-for="item in failedItems.slice(0, 5)" :key="item.date">{{ item.date }} · {{ item.reason }}</span>
                <span v-if="failedItems.length > 5">还有 {{ failedItems.length - 5 }} 项未显示</span>
              </div>

              <div class="bulk-actions">
                <button
                  v-if="status === 'running'"
                  type="button"
                  class="bulk-secondary"
                  @click="pauseDownload"
                >暂停</button>
                <button
                  v-if="status === 'paused'"
                  type="button"
                  class="bulk-primary bulk-action-primary"
                  @click="resumeDownload"
                >继续下载</button>
                <button
                  v-if="status === 'running' || status === 'paused'"
                  type="button"
                  class="bulk-danger"
                  @click="cancelDownload"
                >取消任务</button>
                <button
                  v-if="status === 'done' && isAndroidApp()"
                  type="button"
                  class="bulk-primary bulk-action-primary"
                  @click="openSystemDownloads"
                >打开下载目录</button>
                <button
                  v-if="status === 'done' || status === 'cancelled' || status === 'error'"
                  type="button"
                  class="bulk-primary bulk-action-primary"
                  @click="resetTask"
                >新建下载</button>
                <button type="button" class="bulk-secondary" @click="closeDialog">关闭</button>
              </div>
            </div>

            <footer class="bulk-dialog-footer">
              <span>本地浏览器打包，无需经过中转服务器</span>
              <span>最大跨度：{{ maxMonths }} 个月</span>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  BlobReader,
  BlobWriter,
  ZipWriter
} from '@zip.js/zip.js'

import { exportAiStoryImage } from '../utils/aiStoryImageExporter'
import {
  saveBlobToDevice,
  openSystemDownloads
} from '../utils/deviceDownload'
import { isAndroidApp } from '../utils/androidWallpaper'
import { useOverlayHistory } from '../composables/useOverlayHistory'

const props = defineProps({
  dataBaseUrl: {
    type: String,
    required: true
  },
  maxMonths: {
    type: Number,
    default: Number(import.meta.env.VITE_BULK_DOWNLOAD_MAX_MONTHS || 3)
  }
})

const UHD_BASE_URL = (
  import.meta.env.VITE_UHD_BASE_URL ||
  'https://bing-uhd.伴随.cn'
).replace(/\/$/, '')

const visible = ref(false)
const overlayHistory = useOverlayHistory('bulk-download', () => {
  visible.value = false
})
const startDate = ref('')
const endDate = ref('')
const quality = ref('preview')
const preparing = ref(false)
const loadError = ref('')
const rangeError = ref('')
const status = ref('idle')
const taskError = ref('')
const totalCount = ref(0)
const completedCount = ref(0)
const cachedCount = ref(0)
const currentFile = ref('')
const failedItems = ref([])
const downloadType = ref('wallpaper')

let activeController = null
let pauseResolver = null
let pauseRequested = false
let cancelRequested = false
let zipWriter = null
let taskItems = []
let taskToken = 0

const busy = computed(() => [
  'loading',
  'running',
  'paused',
  'packaging'
].includes(status.value))

const selectedMonthCount = computed(() => {
  if (!startDate.value || !endDate.value) return 0
  return monthDistance(startDate.value, endDate.value) + 1
})

const selectedDayCount = computed(() => {
  if (!startDate.value || !endDate.value || startDate.value > endDate.value) return 0
  const from = new Date(`${startDate.value}T12:00:00`)
  const to = new Date(`${endDate.value}T12:00:00`)
  return Math.round((to - from) / 86400000) + 1
})

const todayString = formatDate(new Date())

const calendarMonth = ref(
  new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1
  )
)

const weekDays = ['日', '一', '二', '三', '四', '五', '六']

const calendarTitle = computed(() => {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long'
  }).format(calendarMonth.value)
})

const calendarNextDisabled = computed(() => {
  const current = calendarMonth.value
  const today = new Date()

  return (
    current.getFullYear() > today.getFullYear() ||
    (
      current.getFullYear() === today.getFullYear() &&
      current.getMonth() >= today.getMonth()
    )
  )
})

const calendarCells = computed(() => {
  const year = calendarMonth.value.getFullYear()
  const month = calendarMonth.value.getMonth()

  const firstDay = new Date(year, month, 1)
  const gridStart = new Date(
    year,
    month,
    1 - firstDay.getDay()
  )

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)

    return {
      value: formatDate(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month
    }
  })
})

function changeCalendarMonth(offset) {
  const current = calendarMonth.value
  const next = new Date(
    current.getFullYear(),
    current.getMonth() + offset,
    1
  )
  const today = new Date()

  if (
    next.getFullYear() > today.getFullYear() ||
    (
      next.getFullYear() === today.getFullYear() &&
      next.getMonth() > today.getMonth()
    )
  ) {
    return
  }

  calendarMonth.value = next
}

function isDateSelected(date) {
  return date === startDate.value || date === endDate.value
}

function isDateInRange(date) {
  return Boolean(
    startDate.value &&
    endDate.value &&
    date >= startDate.value &&
    date <= endDate.value
  )
}

function selectCalendarDate(date) {
  if (date > todayString) return

  if (!startDate.value || endDate.value) {
    startDate.value = date
    endDate.value = ''
  } else if (date < startDate.value) {
    startDate.value = date
  } else {
    endDate.value = date
  }

  validateRange()
}

function applyPreset(days) {
  endDate.value = todayString
  startDate.value = shiftDate(todayString, -(days - 1))

  calendarMonth.value = new Date(
    `${startDate.value.slice(0, 7)}-01T12:00:00`
  )

  validateRange()
}

const canStart = computed(() => {
  return Boolean(
    startDate.value &&
    endDate.value &&
    !rangeError.value &&
    selectedMonthCount.value <= props.maxMonths
  )
})

const progressPercent = computed(() => {
  if (!totalCount.value) return 0
  return Math.min(100, Math.round(completedCount.value / totalCount.value * 100))
})

const statusTitle = computed(() => ({
  loading: '正在读取壁纸数据',
  running: '正在下载图片',
  paused: '下载已暂停',
  packaging: '正在生成 ZIP 文件',
  done: '打包并保存完成',
  cancelled: '任务已取消',
  error: '打包未完成'
}[status.value] || '下载任务'))

const saveTargetHint = computed(() =>
  isAndroidApp() ? '设备「下载 / BingWallpaper」目录' : '浏览器下载目录'
)

const statusLabel = computed(() => ({
  loading: '准备中',
  running: '下载中',
  paused: '已暂停',
  packaging: '打包中',
  done: '已完成',
  cancelled: '已取消',
  error: '异常'
}[status.value] || '等待开始'))

function monthDistance(from, to) {
  const a = new Date(`${from.slice(0, 7)}-01T00:00:00`)
  const b = new Date(`${to.slice(0, 7)}-01T00:00:00`)
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()
}

function validateRange() {
  rangeError.value = ''
  if (!startDate.value || !endDate.value) return
  if (startDate.value > endDate.value) {
    rangeError.value = '开始日期不能晚于结束日期。'
    return
  }
  const count = monthDistance(startDate.value, endDate.value) + 1
  if (count > props.maxMonths) {
    rangeError.value = `当前范围跨越 ${count} 个自然月，最多只能选择 ${props.maxMonths} 个月。`
  }
}

function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function shiftDate(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`)
  date.setDate(date.getDate() + days)
  return formatDate(date)
}

function openDialog() {
  visible.value = true
  overlayHistory.open()

  if (!startDate.value || !endDate.value) {
    endDate.value = todayString
    startDate.value = shiftDate(todayString, -29)
  }

  calendarMonth.value = new Date(
    `${startDate.value.slice(0, 7)}-01T12:00:00`
  )

  validateRange()
}

function closeDialog() {
  if (busy.value) return
  overlayHistory.close()
}

function safeFilePart(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[. ]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100) || 'Bing Wallpaper'
}

function getMonthKeys(from, to) {
  const keys = []
  const cursor = new Date(`${from.slice(0, 7)}-01T12:00:00`)
  const end = new Date(`${to.slice(0, 7)}-01T12:00:00`)
  while (cursor <= end) {
    keys.push(`${cursor.getFullYear()}/${String(cursor.getMonth() + 1).padStart(2, '0')}`)
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return keys
}

async function loadRangeItems() {
  const months = getMonthKeys(startDate.value, endDate.value)
  const results = await Promise.all(months.map(async key => {
    const [year, month] = key.split('/')
    const url = `${props.dataBaseUrl.replace(/\/$/, '')}/data/${year}/${month}.json`
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${year}-${month} 数据加载失败（HTTP ${response.status}）`)
    const data = await response.json()
    return Array.isArray(data.items) ? data.items : []
  }))
  return results.flat()
    .filter(item => item?.date >= startDate.value && item?.date <= endDate.value)
    .sort((a, b) => a.date.localeCompare(b.date))
}

function hasValidAiStory(item) {
  return typeof item?.aiStory?.story === 'string' && item.aiStory.story.trim().length > 0
}

function getImageUrls(item) {
  if (quality.value === 'preview') {
    return item.preview ? [item.preview] : []
  }

  const ownUhdUrl = item.date
    ? `${UHD_BASE_URL}/images/${item.date.slice(0, 4)}/${item.date.slice(5, 7)}/${item.date}.jpg`
    : ''

  return [...new Set([
    item.sourceImage,
    item.image,
    ownUhdUrl
  ].filter(Boolean))]
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('浏览器不支持本地缓存'))
      return
    }
    const request = indexedDB.open('bing-wallpaper-download-cache', 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('images')) {
        const store = db.createObjectStore('images', { keyPath: 'key' })
        store.createIndex('savedAt', 'savedAt')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function cacheGet(key) {
  let db
  try {
    db = await openDatabase()
    return await new Promise((resolve, reject) => {
      const request = db.transaction('images', 'readonly').objectStore('images').get(key)
      request.onsuccess = () => resolve(request.result?.blob || null)
      request.onerror = () => reject(request.error)
    })
  } catch {
    return null
  } finally {
    db?.close()
  }
}

async function cachePut(key, blob) {
  let db
  try {
    db = await openDatabase()
    await new Promise((resolve, reject) => {
      const request = db.transaction('images', 'readwrite')
        .objectStore('images')
        .put({ key, blob, savedAt: Date.now() })
      request.onsuccess = resolve
      request.onerror = () => reject(request.error)
    })
    return true
  } catch (error) {
    console.warn('图片缓存写入失败，将继续本次打包：', error)
    return false
  } finally {
    db?.close()
  }
}

async function fetchBlob(url, signal, onProgress) {
  const response = await fetch(url, { signal, mode: 'cors' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  if (!response.body) return response.blob()

  const reader = response.body.getReader()
  const chunks = []
  let loaded = 0
  const total = Number(response.headers.get('content-length')) || 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.byteLength
      onProgress?.(loaded, total)
    }
  } finally {
    reader.releaseLock()
  }
  return new Blob(chunks, { type: response.headers.get('content-type') || 'image/jpeg' })
}

function waitWhilePaused() {
  if (!pauseRequested) return Promise.resolve()
  return new Promise(resolve => { pauseResolver = resolve })
}

async function createZipWriter() {
  return new ZipWriter(
    new BlobWriter('application/zip'),
    { bufferedWrite: true }
  )
}

async function startDownload() {
  validateRange()
  if (!canStart.value || preparing.value) return

  preparing.value = true
  loadError.value = ''
  taskError.value = ''
  failedItems.value = []
  completedCount.value = 0
  cachedCount.value = 0
  totalCount.value = 0
  currentFile.value = ''

  cancelRequested = false
  pauseRequested = false

  const token = ++taskToken
  status.value = 'loading'

  try {
    zipWriter = await createZipWriter()
    currentFile.value = '正在读取所选日期范围内的壁纸数据…'

    const loadedItems = await loadRangeItems()
    taskItems = downloadType.value === 'aiStory'
      ? loadedItems.filter(hasValidAiStory)
      : loadedItems

    if (token !== taskToken || cancelRequested) {
      status.value = 'cancelled'
      return
    }

    if (!taskItems.length) {
      throw new Error(downloadType.value === 'aiStory'
        ? '所选日期范围内没有有效的 AI 视界内容。'
        : '所选日期范围内没有可下载的壁纸。')
    }

    totalCount.value = taskItems.length
    status.value = 'running'
    preparing.value = false

    await runTask(token)
  } catch (error) {
    preparing.value = false

    if (error?.name === 'AbortError') {
      status.value = 'cancelled'
    } else {
      taskError.value = error.message || '创建 ZIP 文件失败。'
      loadError.value = taskError.value
      status.value = 'error'
    }
  }
}

function aiStoryCacheKey(item) {
  const payload = JSON.stringify({
    date: item.date,
    preview: item.preview || '',
    story: item.aiStory || {},
    templateVersion: 1
  })
  let hash = 2166136261
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `ai-story:v1:${item.date}:${(hash >>> 0).toString(16)}`
}

async function runTask(token) {
  for (let index = completedCount.value; index < taskItems.length; index += 1) {
    if (token !== taskToken || cancelRequested) break

    await waitWhilePaused()
    if (cancelRequested || token !== taskToken) break

    const item = taskItems[index]
    const date = item.date

    const title = safeFilePart(
      item.aiStory?.title ||
      item.title ||
      item.description ||
      'Bing Wallpaper'
    )

    const extension = downloadType.value === 'aiStory' ? 'png' : 'jpg'
    const fileName = `${date}-${title}.${extension}`

    const cacheKey = downloadType.value === 'aiStory'
      ? aiStoryCacheKey(item)
      : `${quality.value}:${date}:${getImageUrls(item).join('|')}`

    currentFile.value = fileName

    let blob = await cacheGet(cacheKey)
    const fromCache = Boolean(blob)

    if (!blob) {
      if (downloadType.value === 'aiStory') {
        try {
          blob = await exportAiStoryImage(item)

          if (!blob || blob.size === 0) {
            throw new Error('截图 Blob 为空')
          }

          await cachePut(cacheKey, blob)
        } catch (error) {
          if (error?.name === 'AbortError' || cancelRequested) {
            break
          }

          failedItems.value.push({
            date,
            reason: error?.message || '截图生成失败'
          })

          completedCount.value += 1
          continue
        }
      } else {
        const urls = getImageUrls(item)

        if (!urls.length) {
          failedItems.value.push({
            date,
            reason: '没有可用图片地址'
          })

          completedCount.value += 1
          continue
        }

        let lastError = null

        for (const url of urls) {
          if (cancelRequested || token !== taskToken) break

          try {
            activeController = new AbortController()

            blob = await fetchBlob(
              url,
              activeController.signal,
              (loaded, total) => {
                currentFile.value = total > 0
                  ? `${fileName} · ${(loaded / 1024 / 1024).toFixed(1)} / ${(total / 1024 / 1024).toFixed(1)} MB`
                  : `${fileName} · ${(loaded / 1024 / 1024).toFixed(1)} MB`
              }
            )

            if (!blob || blob.size === 0) {
              throw new Error('图片内容为空')
            }

            await cachePut(cacheKey, blob)
            lastError = null
            break
          } catch (error) {
            lastError = error
            if (pauseRequested || cancelRequested) break
          } finally {
            activeController = null
          }
        }

        if (pauseRequested && !cancelRequested) {
          index -= 1
          await waitWhilePaused()
          if (cancelRequested || token !== taskToken) break
          continue
        }

        if (cancelRequested || token !== taskToken) break

        if (!blob) {
          failedItems.value.push({
            date,
            reason: lastError?.message || '下载失败'
          })

          completedCount.value += 1
          continue
        }
      }
    }

    if (!blob || blob.size === 0) {
      failedItems.value.push({
        date,
        reason: '图片 Blob 为空'
      })
      completedCount.value += 1
      continue
    }

    await waitWhilePaused()
    if (cancelRequested || token !== taskToken) break

    try {
      await zipWriter.add(
        fileName,
        new BlobReader(blob)
      )

      if (fromCache) {
        cachedCount.value += 1
      }

      completedCount.value += 1
    } catch (error) {
      failedItems.value.push({
        date,
        reason: error?.message || '写入 ZIP 失败'
      })
      completedCount.value += 1
    }
  }

  if (cancelRequested || token !== taskToken) {
    status.value = 'cancelled'
    currentFile.value = '任务已取消'
    preparing.value = false

    try {
      if (zipWriter) {
        await zipWriter.close()
      }
    } catch {
      // 取消清理异常忽略
    }

    zipWriter = null
    return
  }

  status.value = 'packaging'
  currentFile.value = '正在生成 ZIP 文件目录…'

  try {
    const zipBlob = await zipWriter.close()

    if (cancelRequested || token !== taskToken) {
      status.value = 'cancelled'
      return
    }

    if (!zipBlob || zipBlob.size === 0) {
      throw new Error('生成的 ZIP 文件为空，请检查图片写入过程。')
    }

    const prefix = downloadType.value === 'aiStory'
      ? 'Bing-AI-Story'
      : 'Bing-Wallpaper'

    await saveBlob(
      zipBlob,
      `${prefix}-${startDate.value}_${endDate.value}.zip`
    )

    status.value = 'done'

    if (failedItems.value.length) {
      taskError.value =
        `${failedItems.value.length} 张图片未能加入压缩包，请检查失败列表。`
    }
  } catch (error) {
    taskError.value = error?.message || 'ZIP 文件生成或保存失败。'
    status.value = 'error'
  } finally {
    zipWriter = null
    preparing.value = false
  }
}

function saveBlob(blob, fileName) {
  return saveBlobToDevice(blob, fileName, 'application/zip')
}

function pauseDownload() {
  if (status.value !== 'running') return
  pauseRequested = true
  status.value = 'paused'
  activeController?.abort()
}

function resumeDownload() {
  if (status.value !== 'paused') return
  pauseRequested = false
  status.value = 'running'
  const resolve = pauseResolver
  pauseResolver = null
  resolve?.()
}

function cancelDownload() {
  cancelRequested = true
  pauseRequested = false
  activeController?.abort()
  const resolve = pauseResolver
  pauseResolver = null
  resolve?.()
  if (status.value === 'paused') status.value = 'cancelled'
}

function resetTask() {
  taskToken += 1
  status.value = 'idle'
  taskError.value = ''
  totalCount.value = 0
  completedCount.value = 0
  cachedCount.value = 0
  currentFile.value = ''
  failedItems.value = []
  taskItems = []
  zipWriter = null
  cancelRequested = false
  pauseRequested = false
}

onBeforeUnmount(() => {
  cancelRequested = true
  activeController?.abort()
  const resolve = pauseResolver
  pauseResolver = null
  resolve?.()
})
</script>

<style scoped>
/* Trigger */
.bulk-download-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 13px;
  border: 1px solid rgba(255, 255, 255, 0.62);
  border-radius: 11px;
  color: #333;
  background: rgba(255, 255, 255, 0.74);
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px) saturate(145%);
  -webkit-backdrop-filter: blur(16px) saturate(145%);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}

.bulk-download-trigger:hover {
  transform: translateY(-1px);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.09);
}

.bulk-download-trigger svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Modal & Dialog */
.bulk-dialog-mask {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: grid;
  place-items: center;
  padding: 14px;
  background: rgba(15, 18, 22, 0.44);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.bulk-dialog {
  width: min(100%, 750px);
  max-height: calc(100dvh - 28px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 22px;
  color: #262a30;
  background: rgba(250, 250, 249, 0.96);
  box-shadow: 0 24px 72px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.bulk-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 22px 12px;
  flex-shrink: 0;
}

.bulk-eyebrow {
  display: block;
  margin-bottom: 4px;
  color: #8c9299;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.bulk-dialog-header h2 {
  margin: 0;
  color: #252a30;
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.bulk-dialog-header p {
  margin: 4px 0 0;
  color: #777e86;
  font-size: 12px;
  line-height: 1.45;
}

.bulk-close {
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 50%;
  color: #5e656d;
  background: rgba(255, 255, 255, 0.85);
  font-size: 19px;
  line-height: 1;
  cursor: pointer;
}

/* Middle scrollable area: desktop fits without scrollbar; mobile scrolls cleanly inside without overlapping footer */
.bulk-config,
.bulk-progress {
  padding: 0 22px 14px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* Main two-column card */
.bulk-range-card {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  column-gap: 16px;
  row-gap: 10px;
  align-items: stretch;
  padding: 14px;
  border: 1px solid rgba(120, 135, 148, 0.18);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.62);
}

/* Mode switch */
.bulk-download-mode {
  grid-column: 1 / -1;
}

.bulk-mode-switch {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  border: 1px solid rgba(120, 135, 148, 0.18);
  border-radius: 12px;
  background: rgba(120, 135, 148, 0.07);
  isolation: isolate;
}

.bulk-mode-slider {
  position: absolute;
  z-index: 0;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc((100% - 10px) / 2);
  border-radius: 9px;
  background: #526b7e;
  box-shadow: 0 2px 8px rgba(50, 70, 85, 0.16);
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease;
}

.bulk-mode-switch.is-ai .bulk-mode-slider {
  transform: translateX(calc(100% + 4px));
}

.bulk-mode-option {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 6px 10px;
  border-radius: 9px;
  color: #5e6872;
  cursor: pointer;
  transition: color 0.25s ease;
}

.bulk-mode-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.bulk-mode-option.selected {
  color: #fff;
}

.bulk-mode-title {
  font-size: 12px;
  font-weight: 700;
}

.bulk-mode-desc {
  font-size: 11px;
  opacity: 0.78;
}

/* Left column: date heading + calendar */
.bulk-range-heading {
  grid-column: 1;
  grid-row: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bulk-range-heading > div {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.bulk-range-heading strong {
  color: #303941;
  font-size: 13px;
}

.bulk-range-heading small {
  color: #8b939b;
  font-size: 11px;
}

.bulk-range-badges {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.bulk-count-badge {
  padding: 2px 8px;
  border-radius: 999px;
  color: #355847;
  background: rgba(67, 118, 90, 0.12);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.bulk-range-count {
  padding: 2px 8px;
  border-radius: 999px;
  color: #4f687b;
  background: rgba(82, 107, 126, 0.1);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.bulk-calendar {
  grid-column: 1;
  grid-row: 3;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid rgba(120, 135, 148, 0.16);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.56);
}

.bulk-calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.bulk-calendar-header strong {
  color: #303941;
  font-size: 13px;
  font-weight: 700;
}

.bulk-calendar-nav {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border: 1px solid #e2e6ea;
  border-radius: 8px;
  color: #586b7a;
  background: rgba(255, 255, 255, 0.85);
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
}

.bulk-calendar-nav:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.bulk-calendar-weekdays,
.bulk-calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}

.bulk-calendar-weekdays {
  margin-bottom: 3px;
}

.bulk-calendar-weekdays span {
  padding: 2px 0;
  color: #8c939b;
  text-align: center;
  font-size: 11px;
}

.bulk-calendar-day {
  display: grid;
  height: 27px;
  width: 100%;
  place-items: center;
  border: 0;
  border-radius: 7px;
  color: #3c454d;
  background: transparent;
  font-size: 11px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.bulk-calendar-day:hover:not(:disabled):not(.is-selected) {
  background: #eaf0f4;
}

.bulk-calendar-day.is-outside {
  color: #bcc2c7;
}

.bulk-calendar-day.is-in-range {
  color: #456074;
  background: #e8eff4;
  border-radius: 0;
}

.bulk-calendar-day.is-selected {
  color: #fff;
  background: #526b7e;
  border-radius: 7px;
  font-weight: 700;
}

.bulk-calendar-day.is-disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

/* 日期摘要与快捷范围各占一半，垂直居中对齐，避免右侧一堆控件飘在角落 */
.bulk-calendar-footer-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(120, 135, 148, 0.14);
}

.bulk-calendar-selection {
  display: flex;
  align-items: center;
  gap: 6px;
}

.bulk-calendar-selection > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.bulk-calendar-selection span {
  color: #8c939b;
  font-size: 10px;
}

.bulk-calendar-selection strong {
  color: #35414b;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.bulk-calendar-selection-arrow {
  color: #96a2aa;
  font-size: 12px;
}

.bulk-presets-group {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-width: 0;
}

.bulk-presets-hint {
  color: #8c939b;
  font-size: 10px;
  line-height: 1.2;
}

.bulk-date-presets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  width: 100%;
}

.bulk-date-presets button {
  box-sizing: border-box;
  width: 100%;
  min-height: 28px;
  padding: 4px 3px;
  border: 1px solid #dfe5e9;
  border-radius: 7px;
  color: #5f6f7b;
  background: rgba(255, 255, 255, 0.8);
  font-size: 11px;
  white-space: nowrap;
  text-align: center;
  cursor: pointer;
}

.bulk-date-presets button:hover {
  border-color: #93a8b7;
  color: #384f60;
  background: #eef3f6;
}

.bulk-inline-error {
  margin: 6px 0 0;
  font-size: 11px;
}

/* Right column: settings / AI story */
.bulk-settings-panel {
  grid-column: 2;
  grid-row: 2 / 4;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.bulk-settings-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 12px;
  border: 1px solid rgba(120, 135, 148, 0.16);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.56);
}

.bulk-settings-heading {
  display: flex;
  align-items: center;
  gap: 9px;
}

.bulk-settings-heading > div {
  display: grid;
  gap: 1px;
}

.bulk-settings-heading strong {
  color: #303941;
  font-size: 13px;
  font-weight: 700;
}

.bulk-settings-heading small {
  color: #8b939b;
  font-size: 11px;
}

.bulk-settings-icon {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  place-items: center;
  border: 1px solid rgba(120, 135, 148, 0.22);
  border-radius: 9px;
  color: #5c7689;
  background: rgba(235, 241, 245, 0.72);
  font-size: 15px;
}

.bulk-quality {
  display: grid;
  gap: 8px;
  margin: 10px 0;
}

.bulk-quality-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 11px;
  border: 1px solid #e2e6e9;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.65);
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.bulk-quality-option.selected {
  border-color: #879dae;
  background: rgba(232, 240, 245, 0.85);
}

.bulk-quality-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.bulk-radio-mark {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  border: 1.5px solid #b3bac0;
  border-radius: 50%;
}

.bulk-quality-option.selected .bulk-radio-mark {
  border: 4px solid #5f788b;
}

.bulk-quality-copy {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;
}

.bulk-quality-copy strong {
  color: #343b42;
  font-size: 12px;
}

.bulk-quality-copy small {
  color: #80878e;
  font-size: 11px;
  line-height: 1.35;
}

.bulk-quality-tag {
  padding: 3px 6px;
  border-radius: 6px;
  color: #6b7985;
  background: #ebeff2;
  font-size: 10px;
  font-weight: 700;
}

.bulk-ai-info {
  display: grid;
  gap: 8px;
  margin: 10px 0;
}

.bulk-ai-info-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.55);
}

.bulk-ai-info-icon {
  display: grid;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  place-items: center;
  border: 1px solid rgba(120, 135, 148, 0.2);
  border-radius: 8px;
  color: #657e90;
  background: rgba(235, 241, 245, 0.65);
  font-size: 12px;
}

.bulk-ai-info-item > div {
  display: grid;
  gap: 1px;
}

.bulk-ai-info-item strong {
  color: #39434b;
  font-size: 11px;
}

.bulk-ai-info-item small {
  color: #80878e;
  font-size: 11px;
  line-height: 1.35;
}

.bulk-settings-note,
.bulk-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 1.45;
}

.bulk-settings-note {
  border: 1px solid rgba(126, 148, 164, 0.22);
  color: #5f7280;
  background: rgba(235, 241, 245, 0.65);
}

.bulk-settings-note-icon {
  display: grid;
  flex: 0 0 15px;
  width: 15px;
  height: 15px;
  place-items: center;
  margin-top: 1px;
  border: 1px solid #96aab8;
  border-radius: 50%;
  color: #6a8394;
  font-size: 10px;
  font-weight: 700;
}

.bulk-notice {
  border: 1px solid #eadfc9;
  color: #856b43;
  background: #fbf6eb;
}

.bulk-notice-icon {
  display: grid;
  flex: 0 0 15px;
  width: 15px;
  height: 15px;
  place-items: center;
  margin-top: 1px;
  border: 1px solid #c9ad7d;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 700;
}

/* Action bar */
.bulk-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 12px;
}

.bulk-limit {
  color: #828990;
  font-size: 11px;
  line-height: 1.45;
}

.bulk-limit strong {
  color: #303941;
  font-weight: 700;
}

.bulk-error {
  color: #b44e4e;
}

.bulk-load-error {
  margin: 8px 0 0;
  font-size: 11px;
}

.bulk-primary,
.bulk-secondary,
.bulk-danger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.16s ease, opacity 0.16s ease, background 0.16s ease;
}

.bulk-primary {
  border: 1px solid #313b44;
  color: #fff;
  background: #303b45;
  box-shadow: 0 4px 12px rgba(38, 51, 62, 0.16);
}

.bulk-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #202b35;
}

.bulk-primary:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.bulk-secondary {
  border: 1px solid #dfe3e6;
  color: #515b63;
  background: rgba(255, 255, 255, 0.8);
}

.bulk-danger {
  border: 1px solid #efd9d9;
  color: #a94d4d;
  background: #fff8f8;
}

.bulk-spinner {
  width: 13px;
  height: 13px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: bulk-spin 0.7s linear infinite;
}

/* Progress view */
.bulk-progress-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.bulk-progress-heading h3 {
  margin: 0;
  color: #2d343a;
  font-size: 16px;
}

.bulk-status-pill {
  padding: 4px 10px;
  border-radius: 20px;
  color: #68737c;
  background: #edf0f2;
  font-size: 11px;
  font-weight: 700;
}

.bulk-status-pill.running {
  color: #4e7088;
  background: #e7f0f6;
}

.bulk-status-pill.done {
  color: #43765a;
  background: #e8f3ec;
}

.bulk-status-pill.error {
  color: #a94d4d;
  background: #faeded;
}

.bulk-progress-summary {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: 16px;
  color: #828990;
  font-size: 12px;
}

.bulk-progress-summary strong {
  color: #303941;
  font-size: 20px;
}

.bulk-progress-summary .bulk-percent {
  margin-left: auto;
  color: #556c7d;
  font-size: 16px;
}

.bulk-progress-track {
  height: 8px;
  margin-top: 8px;
  overflow: hidden;
  border-radius: 9px;
  background: #e8ebed;
}

.bulk-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #688295, #9eb4c2);
  transition: width 0.2s ease;
}

.bulk-current-file {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin-top: 10px;
  color: #747c83;
  font-size: 11px;
}

.bulk-current-file span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bulk-current-dot {
  flex: 0 0 6px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #7f9bb0;
}

.bulk-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 14px;
  padding: 10px 0;
  border-top: 1px solid #e9ebed;
  border-bottom: 1px solid #e9ebed;
}

.bulk-stats div {
  display: grid;
  gap: 2px;
  text-align: center;
}

.bulk-stats strong {
  color: #3e4850;
  font-size: 15px;
}

.bulk-stats span {
  color: #8b9298;
  font-size: 11px;
}

.bulk-hint,
.bulk-success {
  margin: 10px 0 0;
  color: #828990;
  font-size: 11px;
  line-height: 1.5;
}

.bulk-success {
  color: #4f7b5f;
}

.bulk-fail-list {
  display: grid;
  gap: 4px;
  max-height: 84px;
  overflow: auto;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  color: #9b6262;
  background: #fff3f3;
  font-size: 11px;
}

.bulk-fail-list strong {
  color: #914d4d;
}

.bulk-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.bulk-dialog-footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 22px 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  color: #8f959c;
  background: rgba(245, 246, 246, 0.92);
  font-size: 11px;
  flex-shrink: 0;
}

/* Transitions */
.bulk-dialog-enter-active,
.bulk-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.bulk-dialog-enter-active .bulk-dialog,
.bulk-dialog-leave-active .bulk-dialog {
  transition: transform 0.2s ease;
}

.bulk-dialog-enter-from,
.bulk-dialog-leave-to {
  opacity: 0;
}

.bulk-dialog-enter-from .bulk-dialog,
.bulk-dialog-leave-to .bulk-dialog {
  transform: translateY(8px) scale(0.99);
}

.bulk-tab-content-enter-active {
  transition: opacity 0.22s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.bulk-tab-content-leave-active {
  transition: opacity 0.14s ease, transform 0.16s ease;
}

.bulk-tab-content-enter-from {
  opacity: 0;
  transform: translateX(8px);
}

.bulk-tab-content-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}

@keyframes bulk-spin {
  to {
    transform: rotate(360deg);
  }
}

/* Dark mode */


/* Mobile & narrow viewport adjustments */
@media (max-width: 680px) {
  .bulk-dialog-mask {
    padding: 10px;
    align-items: end;
  }

  .bulk-dialog {
    width: 100%;
    max-height: 88dvh;
    border-radius: 18px 18px 12px 12px;
  }

  .bulk-dialog-header {
    padding: 16px 16px 10px;
  }

  .bulk-config,
  .bulk-progress {
    padding: 0 16px 14px;
  }

  .bulk-dialog-footer {
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
  }

  .bulk-range-card {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 10px;
    padding: 12px;
  }

  .bulk-download-mode,
  .bulk-range-heading,
  .bulk-calendar,
  .bulk-settings-panel {
    grid-column: 1;
    grid-row: auto;
  }

  .bulk-calendar-footer-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .bulk-presets-group {
    align-items: stretch;
  }

  .bulk-date-presets {
    width: 100%;
  }

  .bulk-action-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .bulk-primary {
    width: 100%;
  }
}

@media (max-width: 380px) {
  .bulk-download-trigger {
    width: 36px;
    min-width: 36px;
    padding: 0;
  }

  .bulk-download-trigger span {
    display: none;
  }

  .bulk-dialog-footer {
    flex-direction: column;
    gap: 4px;
  }
}

/* ==========================================================
   批量下载弹窗：组件与文字协调性调整
   ========================================================== */

.bulk-dialog {
  backdrop-filter: blur(34px) saturate(170%);
  -webkit-backdrop-filter: blur(34px) saturate(170%);
}

.bulk-mode-switch {
  padding: 4px;
  border-radius: 14px;
  background: rgba(120, 135, 148, 0.10);
}

.bulk-mode-slider {
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 12px) / 2);
  border-radius: 10px;
  background: linear-gradient(135deg, #6b8598, #4f6a7d);
  box-shadow:
    0 4px 14px rgba(50, 70, 85, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
}

.bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(135deg, #849879, #62795d);
}

.bulk-mode-option {
  min-height: 38px;
  gap: 6px;
}

.bulk-mode-title {
  font-size: 12px;
}

.bulk-mode-desc {
  font-size: 10px;
  opacity: 0.72;
}

.bulk-calendar-nav {
  transition:
    transform 0.22s var(--motion-spring),
    background 0.22s ease,
    border-color 0.22s ease;
}

.bulk-calendar-nav:hover:not(:disabled) {
  background: #fff;
  border-color: #a9bcc9;
  transform: translateY(-1px);
}

/* 只调间距，align-items 交给上面的 grid 规则与窄屏媒体查询 */
.bulk-calendar-footer-row {
  gap: 10px;
}

.bulk-calendar-selection {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.bulk-calendar-selection > div {
  min-width: 0;
}

.bulk-calendar-selection strong {
  display: block;
  white-space: nowrap;
  font-size: 10px;
  letter-spacing: -0.2px;
}

/* 箭头由 grid 的 align-items: center 对齐到日期同一水平线 */
.bulk-presets-hint {
  white-space: nowrap;
}

.bulk-settings-content {
  background: rgba(255, 255, 255, 0.72);
}

.bulk-quality-option {
  min-height: 46px;
}

.bulk-quality-copy small {
  line-height: 1.45;
}

.bulk-quality-tag {
  align-self: center;
}

.bulk-ai-panel {
  border-color: rgba(95, 120, 91, 0.24);
  background: rgba(247, 250, 245, 0.82);
}

@media (prefers-reduced-motion: reduce) {
  .bulk-mode-slider,
  .bulk-mode-option,
  .bulk-calendar-day,
  .bulk-tab-content-enter-active,
  .bulk-tab-content-leave-active,
  .bulk-primary,
  .bulk-download-trigger {
    transition: none !important;
    transform: none !important;
  }

  .bulk-mode-switch.is-ai .bulk-mode-slider {
    transform: none !important;
  }
}

html[data-theme="dark"] .bulk-download-trigger {
  color: #eee;
  background: rgba(38, 40, 43, 0.84);
  border-color: rgba(255, 255, 255, 0.14);
}

html[data-theme="dark"] .bulk-download-trigger:hover {
  background: rgba(52, 55, 59, 0.95);
}

html[data-theme="dark"] .bulk-dialog {
  color: #e9ecef;
  background: rgba(35, 38, 41, 0.98);
  border-color: rgba(255, 255, 255, 0.12);
}

html[data-theme="dark"] .bulk-dialog-header h2,
html[data-theme="dark"] .bulk-progress-heading h3,
html[data-theme="dark"] .bulk-quality-copy strong,
html[data-theme="dark"] .bulk-progress-summary strong,
html[data-theme="dark"] .bulk-range-heading strong,
html[data-theme="dark"] .bulk-calendar-header strong,
html[data-theme="dark"] .bulk-calendar-selection strong,
html[data-theme="dark"] .bulk-settings-heading strong,
html[data-theme="dark"] .bulk-ai-info-item strong,
html[data-theme="dark"] .bulk-limit strong {
  color: #edf0f2;
}

html[data-theme="dark"] .bulk-dialog-header p,
html[data-theme="dark"] .bulk-hint,
html[data-theme="dark"] .bulk-dialog-footer,
html[data-theme="dark"] .bulk-range-heading small,
html[data-theme="dark"] .bulk-settings-heading small,
html[data-theme="dark"] .bulk-ai-info-item small,
html[data-theme="dark"] .bulk-quality-copy small,
html[data-theme="dark"] .bulk-limit,
html[data-theme="dark"] .bulk-presets-hint {
  color: #a5adb4;
}

html[data-theme="dark"] .bulk-close,
html[data-theme="dark"] .bulk-calendar-nav,
html[data-theme="dark"] .bulk-date-presets button,
html[data-theme="dark"] .bulk-secondary {
  color: #d8dde1;
  background: #30363b;
  border-color: #4a5157;
}

html[data-theme="dark"] .bulk-range-card,
html[data-theme="dark"] .bulk-calendar,
html[data-theme="dark"] .bulk-settings-content {
  background: rgba(40, 45, 49, 0.72);
  border-color: #41494f;
}

html[data-theme="dark"] .bulk-count-badge {
  color: #a7d4bc;
  background: rgba(67, 118, 90, 0.28);
}

html[data-theme="dark"] .bulk-range-count {
  color: #c3d4e0;
  background: rgba(114, 137, 154, 0.22);
}

html[data-theme="dark"] .bulk-calendar-day {
  color: #dce2e6;
}

html[data-theme="dark"] .bulk-calendar-day:hover:not(:disabled):not(.is-selected) {
  background: #333c42;
}

html[data-theme="dark"] .bulk-calendar-day.is-outside {
  color: #666f76;
}

html[data-theme="dark"] .bulk-calendar-day.is-in-range {
  color: #d6e2e9;
  background: #34434d;
}

html[data-theme="dark"] .bulk-calendar-day.is-selected {
  color: #fff;
  background: #607f94;
}

html[data-theme="dark"] .bulk-quality-option,
html[data-theme="dark"] .bulk-ai-info-item {
  background: #292e33;
  border-color: #444b51;
}

html[data-theme="dark"] .bulk-quality-option.selected {
  background: #303c45;
  border-color: #72899a;
}

html[data-theme="dark"] .bulk-quality-tag,
html[data-theme="dark"] .bulk-settings-icon,
html[data-theme="dark"] .bulk-ai-info-icon {
  color: #c0ced7;
  background: #323c44;
  border-color: #465761;
}

html[data-theme="dark"] .bulk-settings-note {
  color: #c0ced7;
  background: rgba(52, 65, 74, 0.58);
  border-color: #465761;
}

html[data-theme="dark"] .bulk-settings-note-icon {
  color: #c0ced7;
  border-color: #718a9b;
}

html[data-theme="dark"] .bulk-notice {
  color: #d5bd91;
  background: #393329;
  border-color: #62543e;
}

html[data-theme="dark"] .bulk-primary {
  color: #1a1e22;
  background: #c4ced6;
  border-color: #c4ced6;
}

html[data-theme="dark"] .bulk-primary:hover:not(:disabled) {
  background: #d6dfe6;
}

html[data-theme="dark"] .bulk-danger {
  color: #e0a3a3;
  background: #392b2b;
  border-color: #614040;
}

html[data-theme="dark"] .bulk-progress-track {
  background: #3a4147;
}

html[data-theme="dark"] .bulk-stats {
  border-color: #41484e;
}

html[data-theme="dark"] .bulk-stats strong {
  color: #e0e5e8;
}

html[data-theme="dark"] .bulk-dialog-footer {
  background: rgba(25, 27, 30, 0.96);
  border-color: #41484e;
}

html[data-theme="dark"] .bulk-mode-switch {
  background: rgba(255, 255, 255, 0.04);
  border-color: #41494f;
}

html[data-theme="dark"] .bulk-mode-slider {
  background: #d7e0e6;
}

html[data-theme="dark"] .bulk-mode-option.selected {
  color: #20262b;
}

html[data-theme="dark"] .bulk-mode-option:not(.selected) {
  color: #c5cdd3;
}


/* ==========================================================
   深色模式：后半段覆盖样式（补充在浅色规则之后）
   ========================================================== */

html[data-theme="dark"] .bulk-mode-switch {
  background: rgba(255, 255, 255, 0.04);
}

html[data-theme="dark"] .bulk-mode-slider {
  background: linear-gradient(135deg, #4a5c69, #38474f);
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.32),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

html[data-theme="dark"] .bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(135deg, #5b6b52, #47553f);
}

html[data-theme="dark"] .bulk-mode-option.selected {
  color: #f2f5f7;
}

html[data-theme="dark"] .bulk-calendar-nav:hover:not(:disabled) {
  background: #3a4249;
  border-color: #56646e;
}

html[data-theme="dark"] .bulk-settings-content {
  background: rgba(40, 45, 49, 0.72);
}

html[data-theme="dark"] .bulk-ai-panel {
  background: rgba(38, 46, 38, 0.72);
  border-color: rgba(126, 152, 118, 0.24);
}

html[data-theme="dark"] .bulk-dialog-mask {
  background: rgba(0, 0, 0, 0.62);
}

/* ==========================================================
   多彩主题层：与「探索时光」弹窗共用玻璃光晕 + 四季色语言
   只覆盖颜色，不改尺寸与布局，统一放在最后避免被前面的规则压掉
   ========================================================== */
.bulk-dialog {
  position: relative;
}

.bulk-dialog::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
  background:
    radial-gradient(72% 32% at 2% 0%, rgba(255, 146, 174, 0.26), transparent 72%),
    radial-gradient(68% 30% at 98% 4%, rgba(116, 166, 255, 0.24), transparent 72%),
    radial-gradient(76% 34% at 100% 100%, rgba(86, 204, 162, 0.2), transparent 72%),
    radial-gradient(70% 32% at 0% 100%, rgba(184, 140, 246, 0.2), transparent 72%);
}

.bulk-dialog-header,
.bulk-config,
.bulk-progress,
.bulk-dialog-footer {
  position: relative;
  z-index: 1;
}

.bulk-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #7d72a5;
}

.bulk-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff8fa8, #a78bfa 55%, #5aa9e6);
  box-shadow: 0 0 6px rgba(167, 139, 250, 0.55);
}

.bulk-dialog-header h2 {
  background: linear-gradient(100deg, #e05a7b 0%, #a463d8 34%, #4f7fd4 66%, #2b9b82 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.bulk-range-card {
  border-color: rgba(164, 99, 216, 0.16);
  background:
    linear-gradient(110deg, rgba(255, 224, 235, 0.5), rgba(226, 235, 255, 0.42) 48%, rgba(219, 246, 232, 0.46)),
    rgba(255, 255, 255, 0.66);
}

.bulk-mode-switch {
  border-color: rgba(164, 99, 216, 0.2);
  background: rgba(164, 99, 216, 0.07);
}

.bulk-mode-slider {
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
  box-shadow: 0 3px 10px rgba(90, 105, 200, 0.28);
}

.bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(105deg, #e05a7b, #a463d8 55%, #4f8fd4);
  box-shadow: 0 3px 10px rgba(190, 100, 160, 0.28);
}

/* 「共 xx 张」前的绿色呼吸小点，和月份弹窗一致 */
.bulk-count-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #2b8f6a;
  background: rgba(74, 222, 128, 0.16);
}

.bulk-count-badge::before {
  content: '';
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #2fbd6b;
  box-shadow: 0 0 0 0 rgba(47, 189, 107, 0.55), 0 0 5px rgba(47, 189, 107, 0.6);
  animation: bulk-breathe 2.2s ease-in-out infinite;
}

@keyframes bulk-breathe {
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

.bulk-range-count {
  color: #7b62cf;
  background: rgba(164, 99, 216, 0.14);
}

.bulk-calendar,
.bulk-settings-content {
  border-color: rgba(120, 135, 148, 0.16);
  background:
    linear-gradient(120deg, rgba(226, 235, 255, 0.4), rgba(255, 255, 255, 0.6) 60%, rgba(219, 246, 232, 0.4)),
    rgba(255, 255, 255, 0.6);
}

.bulk-calendar-day:hover:not(:disabled):not(.is-selected) {
  background: rgba(164, 99, 216, 0.12);
}

.bulk-calendar-day.is-in-range {
  color: #5568a8;
  background: linear-gradient(100deg, rgba(164, 99, 216, 0.16), rgba(79, 143, 212, 0.16));
}

.bulk-calendar-day.is-selected {
  color: #fff;
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
  box-shadow: 0 2px 8px rgba(90, 105, 200, 0.3);
}

.bulk-date-presets button:nth-child(1) {
  color: #2b8f6a;
  border-color: rgba(47, 189, 107, 0.28);
  background: rgba(74, 222, 128, 0.1);
}

.bulk-date-presets button:nth-child(2) {
  color: #4f7fc4;
  border-color: rgba(79, 143, 212, 0.28);
  background: rgba(79, 143, 212, 0.1);
}

.bulk-date-presets button:nth-child(3) {
  color: #8b62c8;
  border-color: rgba(164, 99, 216, 0.28);
  background: rgba(164, 99, 216, 0.1);
}

.bulk-date-presets button:hover {
  color: #333;
  border-color: rgba(120, 120, 160, 0.5);
  background: rgba(255, 255, 255, 0.9);
}

.bulk-settings-icon {
  color: #a463d8;
  border-color: rgba(164, 99, 216, 0.28);
  background: rgba(164, 99, 216, 0.12);
}

.bulk-quality-option.selected {
  border-color: rgba(79, 143, 212, 0.6);
  background: linear-gradient(110deg, rgba(79, 143, 212, 0.14), rgba(255, 255, 255, 0.85));
}

.bulk-quality-option.selected .bulk-radio-mark {
  border-color: #4f8fd4;
}

.bulk-quality-tag {
  color: #2b9b82;
  background: rgba(43, 155, 130, 0.12);
}

.bulk-ai-info-item {
  background: rgba(255, 255, 255, 0.62);
}

.bulk-ai-info-icon {
  color: #a463d8;
  border-color: rgba(164, 99, 216, 0.24);
  background: rgba(164, 99, 216, 0.1);
}

.bulk-settings-note {
  color: #6a6aa0;
  border-color: rgba(164, 99, 216, 0.2);
  background: rgba(164, 99, 216, 0.08);
}

.bulk-primary {
  border-color: rgba(255, 255, 255, 0.3);
  color: #fff;
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
  box-shadow: 0 4px 14px rgba(90, 105, 200, 0.3);
}

.bulk-primary:hover:not(:disabled) {
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
  filter: brightness(1.08);
}

.bulk-dialog-footer {
  color: #7d828a;
  background:
    linear-gradient(100deg, rgba(255, 224, 235, 0.55), rgba(226, 235, 255, 0.48) 48%, rgba(219, 246, 232, 0.5)),
    rgba(245, 246, 246, 0.92);
}

/* 深色模式：主题色提亮，底色换成深色，保持同样的多彩层次 */
html[data-theme="dark"] .bulk-dialog::before {
  background:
    radial-gradient(72% 32% at 2% 0%, rgba(255, 120, 160, 0.2), transparent 72%),
    radial-gradient(68% 30% at 98% 4%, rgba(96, 146, 255, 0.18), transparent 72%),
    radial-gradient(76% 34% at 100% 100%, rgba(60, 200, 150, 0.16), transparent 72%),
    radial-gradient(70% 32% at 0% 100%, rgba(170, 120, 240, 0.18), transparent 72%);
}

html[data-theme="dark"] .bulk-dialog-header h2 {
  background: linear-gradient(100deg, #ff91ad 0%, #c39bf3 34%, #7fb2ff 66%, #6fdbb6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

html[data-theme="dark"] .bulk-eyebrow {
  color: #c0b2ea;
}

html[data-theme="dark"] .bulk-range-card {
  border-color: rgba(195, 155, 243, 0.16);
  background:
    linear-gradient(110deg, rgba(255, 140, 175, 0.12), rgba(120, 160, 255, 0.1) 48%, rgba(90, 210, 165, 0.1)),
    rgba(40, 45, 49, 0.72);
}

html[data-theme="dark"] .bulk-calendar,
html[data-theme="dark"] .bulk-settings-content {
  background:
    linear-gradient(120deg, rgba(120, 160, 255, 0.09), rgba(40, 45, 49, 0.72) 60%, rgba(90, 210, 165, 0.09)),
    rgba(40, 45, 49, 0.72);
}

html[data-theme="dark"] .bulk-count-badge {
  color: #8ce3b4;
  background: rgba(74, 222, 128, 0.16);
}

html[data-theme="dark"] .bulk-count-badge::before {
  background: #4ade80;
  animation-name: bulk-breathe-dark;
}

@keyframes bulk-breathe-dark {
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

html[data-theme="dark"] .bulk-range-count {
  color: #c3b2f5;
  background: rgba(164, 99, 216, 0.2);
}

html[data-theme="dark"] .bulk-calendar-day.is-in-range {
  color: #cdd8ff;
  background: linear-gradient(100deg, rgba(195, 155, 243, 0.2), rgba(127, 178, 255, 0.18));
}

html[data-theme="dark"] .bulk-calendar-day.is-selected {
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(1) {
  color: #8ce3b4;
  border-color: rgba(74, 222, 128, 0.28);
  background: rgba(74, 222, 128, 0.1);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(2) {
  color: #9fc8ff;
  border-color: rgba(127, 178, 255, 0.28);
  background: rgba(127, 178, 255, 0.1);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(3) {
  color: #cbb2f8;
  border-color: rgba(195, 155, 243, 0.28);
  background: rgba(195, 155, 243, 0.1);
}

html[data-theme="dark"] .bulk-date-presets button:hover {
  color: #f0f2f5;
  border-color: rgba(255, 255, 255, 0.28);
  background: #3a4249;
}

html[data-theme="dark"] .bulk-settings-icon,
html[data-theme="dark"] .bulk-ai-info-icon {
  color: #cbb2f8;
  border-color: rgba(195, 155, 243, 0.28);
  background: rgba(195, 155, 243, 0.12);
}

html[data-theme="dark"] .bulk-quality-option.selected {
  border-color: #7fb2ff;
  background: linear-gradient(110deg, rgba(127, 178, 255, 0.18), rgba(40, 45, 49, 0.9));
}

html[data-theme="dark"] .bulk-quality-option.selected .bulk-radio-mark {
  border-color: #7fb2ff;
}

html[data-theme="dark"] .bulk-quality-tag {
  color: #6fdbb6;
  background: rgba(111, 219, 182, 0.14);
}

html[data-theme="dark"] .bulk-settings-note {
  color: #c0b8e8;
  border-color: rgba(195, 155, 243, 0.24);
  background: rgba(195, 155, 243, 0.1);
}

html[data-theme="dark"] .bulk-primary {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.24);
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
}

html[data-theme="dark"] .bulk-primary:hover:not(:disabled) {
  background: linear-gradient(105deg, #7c6ad6, #4f8fd4 58%, #35a89a);
}

html[data-theme="dark"] .bulk-dialog-footer {
  color: #a5adb4;
  background:
    linear-gradient(100deg, rgba(255, 140, 175, 0.1), rgba(120, 160, 255, 0.09) 48%, rgba(90, 210, 165, 0.09)),
    rgba(25, 27, 30, 0.96);
}

html[data-theme="dark"] .bulk-mode-switch {
  border-color: #41494f;
  background: rgba(255, 255, 255, 0.04);
}

html[data-theme="dark"] .bulk-mode-slider {
  background: linear-gradient(105deg, #6d5ec4, #3f7ec0 58%, #2f9a86);
}

html[data-theme="dark"] .bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(105deg, #c94e73, #8e55c4 55%, #3f7ec0);
}

html[data-theme="dark"] .bulk-ai-info-item {
  background: rgba(40, 45, 49, 0.72);
}

html[data-theme="dark"] .bulk-calendar-day:hover:not(:disabled):not(.is-selected) {
  background: rgba(195, 155, 243, 0.16);
}

@media (prefers-reduced-motion: reduce) {
  .bulk-count-badge::before {
    animation: none;
  }
}

/* ==========================================================
   淡彩微调层：把上面的多彩主题整体降一档饱和度
   ========================================================== */
.bulk-dialog::before {
  background:
    radial-gradient(72% 32% at 2% 0%, rgba(255, 146, 174, 0.17), transparent 72%),
    radial-gradient(68% 30% at 98% 4%, rgba(116, 166, 255, 0.16), transparent 72%),
    radial-gradient(76% 34% at 100% 100%, rgba(86, 204, 162, 0.13), transparent 72%),
    radial-gradient(70% 32% at 0% 100%, rgba(184, 140, 246, 0.13), transparent 72%);
}

html[data-theme="dark"] .bulk-dialog::before {
  background:
    radial-gradient(72% 32% at 2% 0%, rgba(255, 120, 160, 0.13), transparent 72%),
    radial-gradient(68% 30% at 98% 4%, rgba(96, 146, 255, 0.12), transparent 72%),
    radial-gradient(76% 34% at 100% 100%, rgba(60, 200, 150, 0.1), transparent 72%),
    radial-gradient(70% 32% at 0% 100%, rgba(170, 120, 240, 0.12), transparent 72%);
}

/* 渐变文字只能用 background-image 覆盖：background 简写会重置
   background-clip:text，标题会变成一条彩色横条 */
.bulk-dialog-header h2 {
  background-image: linear-gradient(100deg, #d98a9f 0%, #a086c9 34%, #7f9cc9 66%, #76ad96 100%);
}

html[data-theme="dark"] .bulk-dialog-header h2 {
  background-image: linear-gradient(100deg, #f0a8bd 0%, #c4aee8 34%, #a3c4ef 66%, #93d3b8 100%);
}

.bulk-eyebrow::before {
  background: linear-gradient(135deg, #efa8b8, #b7a5e0 55%, #8fb8dd);
  box-shadow: 0 0 5px rgba(167, 139, 250, 0.35);
}

.bulk-range-card {
  border-color: rgba(164, 99, 216, 0.12);
  background:
    linear-gradient(110deg, rgba(255, 224, 235, 0.3), rgba(226, 235, 255, 0.26) 48%, rgba(219, 246, 232, 0.28)),
    rgba(255, 255, 255, 0.7);
}

html[data-theme="dark"] .bulk-range-card {
  background:
    linear-gradient(110deg, rgba(255, 140, 175, 0.08), rgba(120, 160, 255, 0.07) 48%, rgba(90, 210, 165, 0.07)),
    rgba(40, 45, 49, 0.72);
}

.bulk-mode-slider {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
  box-shadow: 0 3px 10px rgba(90, 105, 200, 0.2);
}

.bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(105deg, #d38e9c, #9b86c9 55%, #6a9ac4);
  box-shadow: 0 3px 10px rgba(190, 100, 160, 0.2);
}

html[data-theme="dark"] .bulk-mode-slider {
  background: linear-gradient(105deg, #7b70b4, #5a8cb4 58%, #559c8c);
}

html[data-theme="dark"] .bulk-mode-switch.is-ai .bulk-mode-slider {
  background: linear-gradient(105deg, #b8778e, #8b7ab4 55%, #5a8cb4);
}

.bulk-count-badge {
  color: #4c9a78;
  background: rgba(74, 222, 128, 0.1);
}

.bulk-count-badge::before {
  background: #43bd78;
}

html[data-theme="dark"] .bulk-count-badge {
  color: #8cc9a6;
  background: rgba(74, 222, 128, 0.12);
}

html[data-theme="dark"] .bulk-count-badge::before {
  background: #5fcf8c;
}

.bulk-range-count {
  color: #8f80c4;
  background: rgba(164, 99, 216, 0.1);
}

html[data-theme="dark"] .bulk-range-count {
  color: #b9a4dd;
  background: rgba(164, 99, 216, 0.16);
}

.bulk-calendar,
.bulk-settings-content {
  background:
    linear-gradient(120deg, rgba(226, 235, 255, 0.24), rgba(255, 255, 255, 0.62) 60%, rgba(219, 246, 232, 0.24)),
    rgba(255, 255, 255, 0.62);
}

html[data-theme="dark"] .bulk-calendar,
html[data-theme="dark"] .bulk-settings-content {
  background:
    linear-gradient(120deg, rgba(120, 160, 255, 0.06), rgba(40, 45, 49, 0.72) 60%, rgba(90, 210, 165, 0.06)),
    rgba(40, 45, 49, 0.72);
}

.bulk-calendar-day.is-in-range {
  color: #6a76a8;
  background: linear-gradient(100deg, rgba(164, 99, 216, 0.09), rgba(79, 143, 212, 0.09));
}

html[data-theme="dark"] .bulk-calendar-day.is-in-range {
  color: #c2cbe8;
  background: linear-gradient(100deg, rgba(195, 155, 243, 0.12), rgba(127, 178, 255, 0.11));
}

.bulk-calendar-day.is-selected {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
  box-shadow: 0 2px 8px rgba(90, 105, 200, 0.2);
}

html[data-theme="dark"] .bulk-calendar-day.is-selected {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
}

.bulk-date-presets button:nth-child(1) {
  color: #5a9b7b;
  border-color: rgba(47, 189, 107, 0.2);
  background: rgba(74, 222, 128, 0.07);
}

.bulk-date-presets button:nth-child(2) {
  color: #6a8fbe;
  border-color: rgba(79, 143, 212, 0.2);
  background: rgba(79, 143, 212, 0.07);
}

.bulk-date-presets button:nth-child(3) {
  color: #9b82c4;
  border-color: rgba(164, 99, 216, 0.2);
  background: rgba(164, 99, 216, 0.07);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(1) {
  color: #8cc9a6;
  border-color: rgba(74, 222, 128, 0.2);
  background: rgba(74, 222, 128, 0.07);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(2) {
  color: #9ec2e8;
  border-color: rgba(127, 178, 255, 0.2);
  background: rgba(127, 178, 255, 0.07);
}

html[data-theme="dark"] .bulk-date-presets button:nth-child(3) {
  color: #c0aee8;
  border-color: rgba(195, 155, 243, 0.2);
  background: rgba(195, 155, 243, 0.07);
}

.bulk-settings-icon,
.bulk-ai-info-icon {
  color: #9b86c9;
  border-color: rgba(164, 99, 216, 0.2);
  background: rgba(164, 99, 216, 0.08);
}

html[data-theme="dark"] .bulk-settings-icon,
html[data-theme="dark"] .bulk-ai-info-icon {
  color: #c0aee8;
  border-color: rgba(195, 155, 243, 0.2);
  background: rgba(195, 155, 243, 0.09);
}

.bulk-quality-option.selected {
  border-color: rgba(106, 154, 196, 0.42);
  background: linear-gradient(110deg, rgba(79, 143, 212, 0.09), rgba(255, 255, 255, 0.86));
}

html[data-theme="dark"] .bulk-quality-option.selected {
  border-color: #7fb2ff;
  background: linear-gradient(110deg, rgba(127, 178, 255, 0.12), rgba(40, 45, 49, 0.9));
}

.bulk-quality-option.selected .bulk-radio-mark {
  border-color: #6a9ac4;
}

html[data-theme="dark"] .bulk-quality-option.selected .bulk-radio-mark {
  border-color: #9ec2e8;
}

.bulk-quality-tag {
  color: #6eaa98;
  background: rgba(43, 155, 130, 0.09);
}

html[data-theme="dark"] .bulk-quality-tag {
  color: #8fd1b8;
  background: rgba(111, 219, 182, 0.1);
}

.bulk-settings-note {
  color: #7d78a8;
  border-color: rgba(164, 99, 216, 0.16);
  background: rgba(164, 99, 216, 0.06);
}

html[data-theme="dark"] .bulk-settings-note {
  color: #b3a8d8;
  border-color: rgba(195, 155, 243, 0.18);
  background: rgba(195, 155, 243, 0.07);
}

.bulk-primary {
  border-color: rgba(255, 255, 255, 0.26);
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
  box-shadow: 0 4px 14px rgba(90, 105, 200, 0.2);
}

.bulk-primary:hover:not(:disabled) {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
}

html[data-theme="dark"] .bulk-primary {
  border-color: rgba(255, 255, 255, 0.2);
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
}

html[data-theme="dark"] .bulk-primary:hover:not(:disabled) {
  background: linear-gradient(105deg, #8a7fc0, #6a9ac4 58%, #63aa9a);
}

.bulk-dialog-footer {
  background:
    linear-gradient(100deg, rgba(255, 224, 235, 0.32), rgba(226, 235, 255, 0.28) 48%, rgba(219, 246, 232, 0.3)),
    rgba(245, 246, 246, 0.92);
}

html[data-theme="dark"] .bulk-dialog-footer {
  background:
    linear-gradient(100deg, rgba(255, 140, 175, 0.07), rgba(120, 160, 255, 0.06) 48%, rgba(90, 210, 165, 0.06)),
    rgba(25, 27, 30, 0.96);
}
</style>