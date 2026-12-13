<template>
  <Teleport to="body">
    <Transition name="viewer-transition">
      <div
        v-if="visible"
        class="viewer"
        :style="viewerStyle"
        @click.self="close"
      >
        <!-- =====================================================
        * 主色调氛围背景
        * ===================================================== -->
        <div
          class="viewer-color-bg"
          :style="colorBackgroundStyle"
        />

        <!-- 深色遮罩 -->
        <div class="viewer-overlay" />

        <!-- 液态玻璃氛围层：柔光渐变 + 缓慢流动的高光 + 极淡磨砂颗粒 -->
        <div
          class="viewer-glass-bg"
          aria-hidden="true"
        />

        <!-- =====================================================
        * 关闭按钮
        * ===================================================== -->
        <button
          class="viewer-close"
          aria-label="关闭"
          @click="close"
        >
          ×
        </button>

        <!-- 悬浮操作工具栏 -->
        <FloatingToolbar
          @action="handleToolbarAction"
          :downloading="downloading"
          :download-progress="downloadProgress"
          :download-loaded="downloadLoaded"
          :download-total="downloadTotal"
          :can-set-wallpaper="wallpaperSupported"
          :wallpaper-applied="wallpaperApplied"
          :wallpaper-busy="wallpaperChecking"
          :wallpaper-needs-helper="wallpaperNeedsHelper"
          :wallpaper-label="wallpaperLabel"
          @help-wallpaper="openWallpaperGuide"
        >
          <AiStoryPanel
            v-if="hasAiStory"
            :item="item"
            :accent-color="primaryColor"
            variant="viewer"
          />
        </FloatingToolbar>

        <!-- 未安装 / 情况不明时的引导 -->
        <WallpaperGuideModal
          :visible="guideVisible"
          :mode="guideMode"
          :show-apply="true"
          @close="closeWallpaperGuide"
          @apply="applyWallpaperFromGuide"
        />

        <!-- 壁纸设置位置选择框（App / 桌面共用） -->
        <WallpaperTargetDialog
          :visible="wallpaperTargetDialogVisible"
          :platform="wallpaperTargetPlatform"
          :busy="wallpaperChecking"
          @select="handleWallpaperTarget"
          @close="closeTargetDialog(true)"
        />



        <!-- 操作结果悬浮提示 -->
        <Teleport to="body">
          <Transition name="operation-toast">
            <div
              v-if="operationToast.visible"
              class="operation-toast"
              :class="operationToast.type"
              role="status"
              aria-live="polite"
            > 

            <span class="operation-toast-icon">
              <template v-if="operationToast.type === 'success'">
                ✓
              </template>

              <template v-else-if="operationToast.type === 'loading'">
                <span class="flower-loader">🌺</span>
              </template>

              <template v-else>
                !
              </template>
            </span>


              <span>
                {{ operationToast.message }}
              </span>
            </div>
          </Transition>
        </Teleport>


        <!-- =====================================================
        * 上一张
        * ===================================================== -->
        <button
          v-if="hasPrevious"
          type="button"
          class="viewer-nav viewer-prev"
          aria-label="上一张"
          @click="previous"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m14.5 6-6 6 6 6" />
          </svg>
        </button>

        <!-- =====================================================
        * 下一张
        * ===================================================== -->
        <button
          v-if="hasNext"
          type="button"
          class="viewer-nav viewer-next"
          aria-label="下一张"
          @click="next"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m9.5 6 6 6-6 6" />
          </svg>
        </button>

        <!-- =====================================================
        * 唯一滚动区域
        * ===================================================== -->
        <div class="viewer-scroll">
          <div class="viewer-content">

            <!-- ===================================================
            * 显示器 / 设备边框
            *
            * Android App 内按设备信息切换手机 / 平板边框，
            * 浏览器等非 App 环境沿用原来的显示器样式。
            * =================================================== -->
            <div
              class="viewer-monitor"
              :class="showDeviceFrame ? frameClass : ''"
            >

              <!-- 显示器主体 -->
              <div class="viewer-monitor-bezel">

                <!-- ================================
                * 屏幕
                * ================================ -->
                <div
                  class="viewer-image-wrapper"
                  :class="{
                    'is-device-screen': showDeviceFrame,
                    'is-draggable': showDeviceFrame
                  }"
                  :style="showDeviceFrame ? frameStyle : null"
                  v-on="showDeviceFrame ? deviceDragHandlers : {}"
                >

                  <!-- Base64 模糊占位图 -->
                  <img
                    v-if="placeholderImage"
                    :src="placeholderImage"
                    :alt="item?.title || item?.date"
                    class="viewer-image viewer-placeholder"
                    :class="{ 'is-cover': showDeviceFrame }"
                    :style="showDeviceFrame ? imageStyle : null"
                  >

                  <!-- 高清图片 -->
                  <img
                    v-if="highResLoaded && activeHighResUrl"
                    ref="highResImage"
                    :src="activeHighResUrl"
                    :alt="item?.title || item?.date"
                    class="viewer-image viewer-high-res"
                    :class="{ 'is-cover': showDeviceFrame }"
                    :style="showDeviceFrame ? imageStyle : null"
                  >

                  <!-- 高清图加载 -->
                  <div
                    v-if="imageLoading"
                    class="viewer-loading"
                  >
                    <!-- 原有转圈动画 -->
                    <span class="viewer-spinner" />

                    <!-- 加载文字及百分比 -->
                    <span class="viewer-loading-text">
                      正在加载高清壁纸...

                      <strong v-if="imageProgressAvailable">
                        {{ imageProgress }}%
                      </strong>
                    </span>

                    <!-- 进度条 -->
                    <div
                      class="viewer-progress-track"
                      :class="{
                        indeterminate: !imageProgressAvailable
                      }"
                    >
                      <div
                        v-if="imageProgressAvailable"
                        class="viewer-progress-bar"
                        :style="{
                          width: `${imageProgress}%`
                        }"
                      />
                      <div
                        v-else
                        class="viewer-progress-indeterminate"
                      />
                    </div>
                  </div>

                  <!-- 高清图加载失败 -->
                  <div
                    v-if="imageError"
                    class="viewer-error"
                  >
                    高清图片加载失败
                  </div>

                  <!-- 首次拖动提示 -->
                  <div
                    v-if="showDeviceFrame && dragHintVisible"
                    class="viewer-drag-hint"
                    @click="hideDragHint"
                  >
                    <span class="viewer-drag-hint-icon" />
                    拖动图片，调整壁纸显示区域
                  </div>
                </div>

                <!-- ================================
                * 顶部摄像头（显示器专用）
                * ================================ -->
                <span
                  v-if="!showDeviceFrame"
                  class="viewer-monitor-camera"
                  aria-hidden="true"
                />

                <!-- ================================
                * 品牌装饰线（显示器专用）
                * ================================ -->
                <span
                  v-if="!showDeviceFrame"
                  class="viewer-monitor-brand"
                  aria-hidden="true"
                />

                <!-- ================================
                * 显示器底部边框的机身按键与电源指示灯
                * ================================ -->
                <template v-if="!showDeviceFrame">
                  <span
                    class="viewer-monitor-keys"
                    aria-hidden="true"
                  >
                    <i /><i /><i /><i />
                  </span>
                  <span
                    class="viewer-monitor-power-led"
                    aria-hidden="true"
                  />
                </template>

                <!-- ================================
                * 手机 / 平板：打孔摄像头、侧键与 Home 指示条
                * ================================ -->
                <template v-if="showDeviceFrame">
                  <span
                    class="viewer-device-camera"
                    aria-hidden="true"
                  />
                  <span
                    class="viewer-device-side-buttons"
                    aria-hidden="true"
                  >
                    <i class="viewer-device-side-btn is-volume-up" />
                    <i class="viewer-device-side-btn is-volume-down" />
                    <i class="viewer-device-side-btn is-power" />
                  </span>
                  <span
                    class="viewer-device-home"
                    aria-hidden="true"
                  />
                </template>

              </div>

              <!-- ================================
              * 显示器支架（显示器专用）
              * ================================ -->
              <div
                v-if="!showDeviceFrame"
                class="viewer-monitor-stand"
                aria-hidden="true"
              >
                <div class="viewer-monitor-neck" />
                <div class="viewer-monitor-base" />
              </div>
            </div>

            <!-- ===================================================
            * 图片信息
            * =================================================== -->
            <div class="viewer-info">

              <!-- 日期 + 序号 -->
              <div class="viewer-meta">
                <span class="viewer-date">
                  {{ item?.date }}
                </span>

                <span
                  v-if="currentIndex >= 0"
                  class="viewer-counter"
                >
                  {{ currentIndex + 1 }} / {{ items.length }}
                </span>
              </div>

              <!-- 标题 -->
              <h2>
                {{ item?.title || 'Bing Wallpaper' }}
              </h2>

              <!-- 版权 -->
              <p
                v-if="item?.copyright"
                class="viewer-copyright"
              >
                {{ item.copyright }}
              </p>

              <!-- 图片描述 -->
              <div
                v-if="item?.description"
                class="viewer-description"
              >
                <p
                  class="viewer-description-text"
                  :class="{ expanded: descriptionExpanded }"
                >
                  {{ item.description }}
                </p>

                <button
                  v-if="item.description.length > 80"
                  type="button"
                  class="viewer-description-toggle"
                  @click="descriptionExpanded = !descriptionExpanded"
                >
                  {{ descriptionExpanded ? '收起' : '展开描述' }}
                  <span>{{ descriptionExpanded ? '⌃' : '⌄' }}</span>
                </button>
              </div>

              <!-- =================================================
              * 主色调
              * ================================================= -->
              <div
                v-if="colorPalette.length"
                class="viewer-colors"
              >
                <div class="viewer-colors-title">
                  主色调
                </div>

                <div class="viewer-color-list">
                  <button
                    v-for="color in colorPalette"
                    :key="color"
                    class="viewer-color"
                    :class="{
                      copied: copiedColor === color
                    }"
                    :title="`复制 ${color}`"
                    @click="copyColor(color)"
                  >
                    <span
                      class="color-preview"
                      :style="{
                        backgroundColor: color
                      }"
                    />

                    <span class="color-name">
                      {{ color.toUpperCase() }}
                    </span>

                    <span class="color-copy">
                      {{
                        copiedColor === color
                          ? '✓'
                          : '复制'
                      }}
                    </span>
                  </button>
                </div>
              </div>


              <!-- =================================================
              * 颜色分布
              * ================================================= -->
              <div
                v-if="histogramCells.length"
                class="viewer-histogram"
              >
                <div class="viewer-section-title">
                  <span>颜色分布</span>

                  <span class="viewer-section-meta">
                    108 个 HSV 色彩区域
                  </span>
                </div>

                <div class="histogram-description">
                  统计整张图片的颜色组成，不对应图片中的空间位置。
                </div>

                <div class="histogram-wrapper">

                  <!-- Hue 横轴 -->
                  <div class="histogram-hue-axis">
                    <span
                      v-for="hue in HISTOGRAM_HUES"
                      :key="hue.name"
                      class="histogram-hue-label"
                    >
                      {{ hue.name }}
                    </span>
                  </div>

                  <div class="histogram-main">

                    <!-- 左侧 Saturation / Value 标签 -->
                    <div class="histogram-row-labels">
                      <span
                        v-for="row in HISTOGRAM_ROWS"
                        :key="row.key"
                        class="histogram-row-label"
                      >
                        {{ row.label }}
                      </span>
                    </div>

                    <!-- 108 个颜色区域 -->
                    <div class="histogram-grid">
                      <button
                        v-for="(cell, index) in histogramCells"
                        :key="index"
                        type="button"
                        class="histogram-cell"
                        :class="{
                          active:
                            hoveredHistogramIndex === index
                        }"
                        :style="{
                          backgroundColor: cell.color,
                          opacity: cell.opacity
                        }"
                        :aria-label="cell.description"
                        @mouseenter="
                          hoveredHistogramIndex = index
                        "
                        @mouseleave="
                          hoveredHistogramIndex = -1
                        "
                        @focus="
                          hoveredHistogramIndex = index
                        "
                        @blur="
                          hoveredHistogramIndex = -1
                        "
                      />
                    </div>
                  </div>
                </div>

                <!-- 当前格子详细信息 -->
                <div class="histogram-hover-info">
                  <template v-if="hoveredHistogramCell">
                    <span
                      class="histogram-hover-color"
                      :style="{
                        backgroundColor:
                          hoveredHistogramCell.color
                      }"
                    />

                    <span class="histogram-hover-main">
                      {{ hoveredHistogramCell.hueName }}
                      ·
                      {{ hoveredHistogramCell.saturationName }}
                      ·
                      {{ hoveredHistogramCell.valueName }}
                    </span>

                    <span class="histogram-hover-range">
                      Hue {{ hoveredHistogramCell.hueRange }}
                    </span>

                    <strong>
                      {{ hoveredHistogramCell.percentage }}%
                    </strong>
                  </template>

                  <template v-else>
                    <span class="histogram-hover-placeholder">
                      将鼠标移动到色彩区域，可查看该区域的颜色和像素占比
                    </span>
                  </template>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from 'vue'

import {
  getHighResImageUrl,
  getStableHighResImageUrl
} from '../utils/image'

import {
  applyWallpaperNow,
  applyWallpaperWithDetection,
  canSetDesktopWallpaper,
  getDesktopPlatform
} from '../utils/wallpaper'

import AiStoryPanel from './AiStoryPanel.vue'
import FloatingToolbar from './FloatingToolbar.vue'
import WallpaperGuideModal from './WallpaperGuideModal.vue'
import WallpaperTargetDialog from './WallpaperTargetDialog.vue'
import { useOverlayHistory } from '../composables/useOverlayHistory'

const highResImageUrl = computed(() => {
  return getHighResImageUrl(
    props.item
  )
})

const stableHighResImageUrl = computed(() => {
  return getStableHighResImageUrl(
    props.item
  )
})

const props = defineProps({
  item: {
    type: Object,
    default: null
  },

  visible: {
    type: Boolean,
    default: false
  },

  items: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits([
  'close',
  'change'
])

/*
 * =========================================================
 * 设备边框（仅 Android App）
 *
 * 手机 / 平板、横竖屏、比例与拖动焦点都由原生设备信息驱动。
 * 浏览器环境沿用原来的显示器样式。
 * =========================================================
 */
const {
  deviceInfo,
  dragHintVisible,
  showDeviceFrame,
  frameClass,
  frameStyle,
  imageStyle,
  framePayload,
  hideDragHint,
  createDragHandlers
} = useDeviceFrame(props)

const highResImage = ref(null)

const deviceDragHandlers = createDragHandlers(
  () => highResImage.value
)

/*
 * 高清图是否已经加载完成
 */
const highResLoaded = ref(false)

const activeHighResUrl =
  ref('')

let triedMirror = false

/*
 * 高清图是否正在加载
 */
const imageLoading = ref(false)

/*
 * 高清图片实际加载进度
 */
const imageProgress = ref(0)

/*
 * 是否能够获取真实加载百分比
 */
const imageProgressAvailable = ref(false)

/*
 * XMLHttpRequest 图片加载请求
 */
let preloadRequest = null

/*
 * 当前高清图片是否使用 Blob URL
 */
let activeHighResObjectUrl = ''

/*
 * 高清图是否加载失败
 */
const imageError = ref(false)

/*
 * 高清图预加载对象
 */
let preloadImage = null

/*
 * 防止快速切换图片时旧请求影响当前状态
 */
let loadToken = 0

/*
 * 下载状态
 */
const downloading = ref(false)

const downloadProgress = ref(0)

const downloadLoaded = ref(0)

const downloadTotal = ref(0)

/*
 * =========================================================
 * 桌面壁纸
 *
 * 浏览器无法直接改系统壁纸，按钮通过 bingwp:// 协议把图片地址
 * 交给本机安装的壁纸助手。桌面端才显示该按钮。
 * =========================================================
 */
import {
  isAndroidApp,
  setAndroidWallpaper
} from '../utils/androidWallpaper'

import {
  useDeviceFrame
} from '../composables/useDeviceFrame'

import {
  saveBlobToDevice,
  downloadUrlToSystem
} from '../utils/deviceDownload'
import { wallpaperFileName } from '../utils/downloadNames'

import {
  isAndroidBrowser
} from '../utils/platform'

const wallpaperSupported =
  canSetDesktopWallpaper() ||
  isAndroidApp() ||
  isAndroidBrowser()

const wallpaperLabel = computed(() => {
  if (isAndroidApp()) {
    return '设为手机壁纸'
  }

  if (isAndroidBrowser()) {
    return '下载 Android App'
  }

  return '设为桌面壁纸'
})

const wallpaperApplied = ref(false)


/**
 * 壁纸设置位置选择框
 */
const wallpaperTargetDialogVisible = ref(false)
const targetOverlay = useOverlayHistory(
  'wallpaper-target',
  () => {
    wallpaperTargetDialogVisible.value = false
  }
)

const wallpaperTargetPlatform = ref('android')

// 引导安装后需要沿用用户刚刚选择的位置
const pendingWallpaperTarget = ref('home')

/**
 * 操作结果 Toast
 */
const operationToast = ref({
  visible: false,
  type: 'success',
  message: ''
})

let operationToastTimer = null

/**
 * 显示操作结果
 * 默认 2.5 秒自动关闭
 */
function showOperationToast(
  message,
  type = 'success',
  duration = 2500
) {
  if (operationToastTimer) {
    clearTimeout(operationToastTimer)
    operationToastTimer = null
  }

  operationToast.value = {
    visible: true,
    type,
    message
  }

  // duration 为 0 时不自动关闭
  if (duration > 0) {
    operationToastTimer = window.setTimeout(() => {
      operationToast.value.visible = false
      operationToastTimer = null
    }, duration)
  }
}

/**
 * Android 设置壁纸
 */
async function applyAndroidWallpaper(target) {
  if (wallpaperChecking.value) {
    return
  }

  const targetNames = {
    home: '桌面',
    lock: '锁屏',
    both: '锁屏和桌面'
  }

  closeTargetDialog(false)
  wallpaperChecking.value = true

  showOperationToast(
    '正在设置壁纸...',
    'loading',
    0
  )

  try {
    const result = await setAndroidWallpaper(
      props.item,
      target,
      framePayload.value
    )

    if (!result?.success) {
      throw new Error('系统没有确认设置成功')
    }

    markWallpaperApplied()

    showOperationToast(
      `${targetNames[target]}壁纸设置成功`,
      'success'
    )

  } catch (error) {
    console.error('Android 壁纸设置失败:', error)

    showOperationToast(
      error?.message || '壁纸设置失败，请重试',
      'error',
      4000
    )

  } finally {
    wallpaperChecking.value = false
  }
}


// 正在探测 / 正在设置
const wallpaperChecking = ref(false)

// 已经确认过本机没装助手（用于显示提示入口）
const wallpaperNeedsHelper = ref(false)

// 引导弹窗
const guideVisible = ref(false)
const guideOverlay = useOverlayHistory('wallpaper-guide', () => {
  guideVisible.value = false
})

const guideMode = ref('install')

watch(
  () => props.visible,
  visible => {
    if (visible) return

    guideOverlay.reset()
    targetOverlay.reset()
    guideVisible.value = false
    wallpaperTargetDialogVisible.value = false
  }
)

function openTargetDialog(platform) {
  wallpaperTargetPlatform.value = platform
  wallpaperTargetDialogVisible.value = true
  targetOverlay.open()
}

function closeTargetDialog(rollback = true) {
  if (rollback) {
    targetOverlay.close()
    return
  }

  targetOverlay.discard()
}

function openGuide() {
  guideMode.value = 'install'
  guideVisible.value = true
  guideOverlay.open()
}

function closeGuide(rollback = true) {
  if (rollback) {
    guideOverlay.close()
    wallpaperNeedsHelper.value = false
    return
  }

  guideOverlay.discard()
}

let wallpaperTimer = null


async function applyDesktopWallpaper() {
  if (wallpaperChecking.value) {
    return
  }

  // Android 浏览器：引导下载 Android App
  if (isAndroidBrowser()) {
    openWallpaperGuide()
    return
  }

  pendingWallpaperTarget.value = 'home'

  // Android 原生 App：锁屏 / 桌面 / 两者
  if (isAndroidApp()) {
    openTargetDialog('android')
    return
  }

  // Windows / macOS：先选位置，再交给桌面助手
  openTargetDialog(getDesktopPlatform())
}

/**
 * 位置选择框点击后，按平台走对应的设置流程。
 */
function handleWallpaperTarget(target) {
  if (isAndroidApp()) {
    applyAndroidWallpaper(target)
    return
  }

  applyDesktopWallpaperTarget(target)
}

async function applyDesktopWallpaperTarget(target) {
  if (wallpaperChecking.value) {
    return
  }

  pendingWallpaperTarget.value = target
  closeTargetDialog(false)
  wallpaperChecking.value = true

  try {
    const result = await applyWallpaperWithDetection(
      props.item,
      target
    )

    if (result === 'applied') {
      wallpaperNeedsHelper.value = false
      markWallpaperApplied()

      showOperationToast(
        '壁纸设置请求已发送',
        'success'
      )

      return
    }
    if (result === 'error') {
      showOperationToast(
        '当前壁纸没有可用的图片地址',
        'error',
        4000
      )

      return
    }

    handleWallpaperFailure()

  } catch (error) {
    console.error('设置桌面壁纸失败:', error)

    showOperationToast(
      '设置壁纸失败，请重试',
      'error'
    )

  } finally {
    wallpaperChecking.value = false
  }
}


function handleWallpaperFailure() {
  wallpaperNeedsHelper.value = true
  openGuide()
}

/**
 * 用户在引导里点了「已装过，直接设置壁纸」：这时才真正调起协议。
 */

function applyWallpaperFromGuide() {
  closeGuide(false)

  const result = applyWallpaperNow(
    props.item,
    pendingWallpaperTarget.value
  )

  if (result === 'applied') {
    wallpaperNeedsHelper.value = false
    markWallpaperApplied()

    showOperationToast(
      '已向桌面壁纸助手发送设置请求',
      'success'
    )

    return
  }

  showOperationToast(
    '壁纸设置请求发送失败，请检查图片地址',
    'error',
    4000
  )
}


/**
 * 关掉引导：只收起弹窗，不动「装过没有」的结论。
 */
function closeWallpaperGuide() {
  // 清掉提示，避免顶部一直挂着「需要安装」
  closeGuide(true)
}

function markWallpaperApplied() {
  wallpaperApplied.value = true

  if (wallpaperTimer) {
    clearTimeout(wallpaperTimer)
  }

  // 成功态停留一会儿后复原，方便再次设置
  wallpaperTimer = window.setTimeout(() => {
    wallpaperApplied.value = false
    wallpaperTimer = null
  }, 4000)
}

function openWallpaperGuide() {
  openGuide()
}

const descriptionExpanded = ref(false)

/*
 * =========================================================
 * 直方图 Hue
 * =========================================================
 */
const HISTOGRAM_HUES = [
  { name: '红', range: '0°–30°' },
  { name: '橙', range: '30°–60°' },
  { name: '黄', range: '60°–90°' },
  { name: '黄绿', range: '90°–120°' },
  { name: '绿', range: '120°–150°' },
  { name: '青绿', range: '150°–180°' },
  { name: '青', range: '180°–210°' },
  { name: '蓝', range: '210°–240°' },
  { name: '蓝紫', range: '240°–270°' },
  { name: '紫', range: '270°–300°' },
  { name: '品红', range: '300°–330°' },
  { name: '玫红', range: '330°–360°' }
]

/*
 * =========================================================
 * 直方图 Saturation / Value
 * =========================================================
 */
const HISTOGRAM_ROWS = [
  {
    key: 'low-dark',
    label: '低饱和 · 暗',
    saturation: 0,
    value: 0
  },
  {
    key: 'low-medium',
    label: '低饱和 · 中',
    saturation: 0,
    value: 1
  },
  {
    key: 'low-bright',
    label: '低饱和 · 亮',
    saturation: 0,
    value: 2
  },
  {
    key: 'medium-dark',
    label: '中饱和 · 暗',
    saturation: 1,
    value: 0
  },
  {
    key: 'medium-medium',
    label: '中饱和 · 中',
    saturation: 1,
    value: 1
  },
  {
    key: 'medium-bright',
    label: '中饱和 · 亮',
    saturation: 1,
    value: 2
  },
  {
    key: 'high-dark',
    label: '高饱和 · 暗',
    saturation: 2,
    value: 0
  },
  {
    key: 'high-medium',
    label: '高饱和 · 中',
    saturation: 2,
    value: 1
  },
  {
    key: 'high-bright',
    label: '高饱和 · 亮',
    saturation: 2,
    value: 2
  }
]

const SATURATION_VALUES = [25, 60, 90]

const VALUE_VALUES = [35, 65, 92]



/*
 * =========================================================
 * 生成 108 个直方图色彩区域
 * =========================================================
 */
const histogramCells = computed(() => {
  const histogram = props.item?.colorHistogram

  if (
    !histogram ||
    histogram.version !== 1 ||
    !Array.isArray(histogram.bins) ||
    histogram.bins.length !== 108
  ) {
    return []
  }

  const bins = histogram.bins

  const total = bins.reduce(
    (sum, value) => sum + (Number(value) || 0),
    0
  )

  const max = Math.max(
    ...bins.map(value => Number(value) || 0),
    1
  )

  const cells = []

  /*
   * 视觉顺序：
   *
   * 9 行：
   * Saturation × Value
   *
   * 12 列：
   * Hue
   */
  for (const row of HISTOGRAM_ROWS) {
    for (let hue = 0; hue < 12; hue += 1) {
      const index =
        hue * 9 +
        row.saturation * 3 +
        row.value

      const weight = Number(bins[index]) || 0

      const hueDegrees = hue * 30

      const saturation =
        SATURATION_VALUES[row.saturation]

      const value =
        VALUE_VALUES[row.value]

      const percentage = total > 0
        ? weight / total * 100
        : 0

      const saturationName = [
        '低饱和度',
        '中饱和度',
        '高饱和度'
      ][row.saturation]

      const valueName = [
        '暗',
        '中',
        '亮'
      ][row.value]

      cells.push({
        color:
          `hsl(${hueDegrees} ${saturation}% ${value}%)`,

        opacity:
          weight > 0
            ? 0.22 + (weight / max) * 0.78
            : 0.08,

        weight,

        percentage:
          percentage.toFixed(1),

        hueName:
          HISTOGRAM_HUES[hue].name,

        hueRange:
          HISTOGRAM_HUES[hue].range,

        saturationName,

        valueName,

        description:
          `${HISTOGRAM_HUES[hue].name} · ` +
          `${HISTOGRAM_HUES[hue].range} · ` +
          `${saturationName} · ` +
          `${valueName} · ` +
          `${percentage.toFixed(1)}%`
      })
    }
  }

  return cells
})

/*
 * 当前 hover 的直方图格子
 */
const hoveredHistogramIndex = ref(-1)

const hoveredHistogramCell = computed(() => {
  if (hoveredHistogramIndex.value < 0) {
    return null
  }

  return (
    histogramCells.value[
      hoveredHistogramIndex.value
    ] || null
  )
})

/*
 * =========================================================
 * 当前复制成功的颜色
 * =========================================================
 */
const copiedColor = ref('')

/*
 * =========================================================
 * 当前图片索引
 * =========================================================
 */
const currentIndex = computed(() => {
  if (!props.item) {
    return -1
  }

  return props.items.findIndex(
    item => item.date === props.item.date
  )
})

/*
 * 是否存在上一张
 */
const hasPrevious = computed(() => {
  return currentIndex.value > 0
})

/*
 * 是否存在下一张
 */
const hasNext = computed(() => {
  return (
    currentIndex.value >= 0 &&
    currentIndex.value < props.items.length - 1
  )
})

/*
 * =========================================================
 * Base64 占位图
 * =========================================================
 */
const placeholderImage = computed(() => {
  return props.item?.base64 || ''
})

/*
 * =========================================================
 * 主色调优先级
 * =========================================================
 */
const colorPriority = [
  'Vibrant',
  'LightVibrant',
  'DarkVibrant',
  'Muted',
  'LightMuted',
  'DarkMuted'
]

/*
 * =========================================================
 * 获取多个主色调
 * =========================================================
 */
const colorPalette = computed(() => {
  const colors = props.item?.color || {}

  const result = []

  for (const key of colorPriority) {
    const value = colors[key]

    if (
      typeof value !== 'string' ||
      !/^#[0-9a-fA-F]{6}$/.test(value)
    ) {
      continue
    }

    const normalized = value.toUpperCase()

    if (!result.includes(normalized)) {
      result.push(normalized)
    }
  }

  return result
})

/*
 * =========================================================
 * 第一个主色调
 * =========================================================
 */
const primaryColor = computed(() => {
  return colorPalette.value[0] || ''
})

const hasAiStory = computed(() => {
  const story = props.item?.aiStory?.story
  return typeof story === 'string' && story.trim().length > 0
})

/*
 * =========================================================
 * HEX → RGBA
 * =========================================================
 */
function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '')

  const red = parseInt(
    value.slice(0, 2),
    16
  )

  const green = parseInt(
    value.slice(2, 4),
    16
  )

  const blue = parseInt(
    value.slice(4, 6),
    16
  )

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

/*
 * =========================================================
 * Viewer CSS 变量
 * =========================================================
 */
const viewerStyle = computed(() => {
  return {
    '--viewer-color':
      primaryColor.value || '#667085'
  }
})

/*
 * =========================================================
 * 多主色调背景
 * =========================================================
 */
const colorBackgroundStyle = computed(() => {
  const colors = colorPalette.value

  if (!colors.length) {
    return {
      opacity: '0'
    }
  }

  const positions = [
    ['18%', '16%'],
    ['84%', '18%'],
    ['78%', '84%'],
    ['18%', '82%']
  ]

  const gradients = colors
    .slice(0, 4)
    .map((color, index) => {
      const position = positions[index]

      return `
        radial-gradient(
          circle at ${position[0]} ${position[1]},
          ${hexToRgba(color, 0.62)} 0%,
          ${hexToRgba(color, 0.24)} 30%,
          transparent 68%
        )
      `
    })

  return {
    background: gradients.join(','),
    opacity: '0.72'
  }
})


/*
 * =========================================================
 * 高清图片加载辅助函数
 * =========================================================
 */

/*
 * 取消之前的图片加载请求
 */
function cancelImageLoading() {
  if (preloadRequest) {
    preloadRequest.onload = null
    preloadRequest.onerror = null
    preloadRequest.onprogress = null
    preloadRequest.onabort = null

    preloadRequest.abort()
    preloadRequest = null
  }

  if (preloadImage) {
    preloadImage.onload = null
    preloadImage.onerror = null
    preloadImage = null
  }
}

/*
 * 释放之前创建的 Blob URL
 */
function revokeActiveHighResObjectUrl() {
  if (activeHighResObjectUrl) {
    URL.revokeObjectURL(activeHighResObjectUrl)
    activeHighResObjectUrl = ''
  }
}

/*
 * 图片加载成功
 */
function finishImageLoading(
  url,
  currentToken,
  imageDate,
  objectUrl = ''
) {
  if (
    currentToken !== loadToken ||
    props.item?.date !== imageDate
  ) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }

    return
  }

  activeHighResUrl.value = url

  activeHighResObjectUrl = objectUrl

  highResLoaded.value = true

  imageLoading.value = false

  imageError.value = false

  imageProgress.value = 100

  preloadImage = null
  preloadRequest = null
}

/*
 * 图片加载失败及备用图片处理
 */
function handleImageLoadError(
  url,
  isMirror,
  currentToken,
  imageDate
) {
  if (
    currentToken !== loadToken ||
    props.item?.date !== imageDate
  ) {
    return
  }

  /*
   * 官方高清图失败：
   * 尝试备用图片一次
   */
  if (
    !isMirror &&
    props.item?.image &&
    props.item.image !== url &&
    !triedMirror
  ) {
    triedMirror = true

    loadUrl(
      props.item.image,
      true
    )

    return
  }

  highResLoaded.value = false

  imageLoading.value = false

  imageError.value = true

  activeHighResUrl.value = ''

  imageProgress.value = 0

  imageProgressAvailable.value = false

  preloadImage = null
  preloadRequest = null
}

/*
 * =========================================================
 * XMLHttpRequest 真实进度加载
 * =========================================================
 */

function loadUrl(
  url,
  isMirror = false
) {
  if (!url) {
    imageLoading.value = false
    imageError.value = true
    return
  }

  const currentToken = loadToken

  const imageDate = props.item?.date

  /*
   * 先尝试使用 XMLHttpRequest 获取实际下载进度
   */
  const xhr = new XMLHttpRequest()

  preloadRequest = xhr

  xhr.open('GET', url, true)

  xhr.responseType = 'blob'

  /*
   * 监听真实下载进度
   */
  xhr.onprogress = event => {
    if (
      currentToken !== loadToken ||
      props.item?.date !== imageDate
    ) {
      return
    }

    if (
      event.lengthComputable &&
      event.total > 0
    ) {
      imageProgressAvailable.value = true

      /*
       * 最多显示 99%，
       * 等图片真正解码完成后才显示 100%。
       */
      imageProgress.value = Math.min(
        99,
        Math.floor(
          event.loaded / event.total * 100
        )
      )
    } else {
      imageProgressAvailable.value = false
    }
  }

  /*
   * 网络请求完成
   */
  xhr.onload = () => {
    if (
      currentToken !== loadToken ||
      props.item?.date !== imageDate
    ) {
      return
    }

    if (
      xhr.status >= 200 &&
      xhr.status < 300 &&
      xhr.response instanceof Blob &&
      xhr.response.size > 0
    ) {
      const objectUrl = URL.createObjectURL(
        xhr.response
      )

      /*
       * 使用 Image 预加载 Blob，
       * 确认图片解码完成后再展示。
       */
      const image = new Image()

      preloadImage = image

      image.onload = () => {
        finishImageLoading(
          objectUrl,
          currentToken,
          imageDate,
          objectUrl
        )
      }

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl)

        if (preloadImage === image) {
          preloadImage = null
        }

        /*
         * Blob 解码失败时，
         * 回退到浏览器原生图片加载。
         */
        loadWithNativeImage(
          url,
          isMirror,
          currentToken,
          imageDate
        )
      }

      image.src = objectUrl

      return
    }

    /*
     * HTTP 状态异常时使用原生 Image 兜底
     */
    loadWithNativeImage(
      url,
      isMirror,
      currentToken,
      imageDate
    )
  }

  /*
   * 跨域、网络错误等情况下，
   * 回退到原有 Image 加载机制。
   */
  xhr.onerror = () => {
    if (
      currentToken !== loadToken ||
      props.item?.date !== imageDate
    ) {
      return
    }

    loadWithNativeImage(
      url,
      isMirror,
      currentToken,
      imageDate
    )
  }

  xhr.onabort = () => {}

  xhr.send()
}

/*
 * =========================================================
 * 原生 Image 兼容加载
 * =========================================================
 *
 * 部分图片服务器不允许跨域 XMLHttpRequest。
 * 这时仍然可以像原来一样使用 img 加载图片，
 * 只是无法获得真实百分比。
 */

function loadWithNativeImage(
  url,
  isMirror,
  currentToken,
  imageDate
) {
  if (
    currentToken !== loadToken ||
    props.item?.date !== imageDate
  ) {
    return
  }

  preloadRequest = null

  imageProgressAvailable.value = false

  imageProgress.value = 0

  const image = new Image()

  preloadImage = image

  image.onload = () => {
    finishImageLoading(
      url,
      currentToken,
      imageDate
    )
  }

  image.onerror = () => {
    handleImageLoadError(
      url,
      isMirror,
      currentToken,
      imageDate
    )
  }

  image.src = url
}

/*
 * =========================================================
 * 初始化当前图片
 *
 * Base64
 *   ↓
 * XMLHttpRequest 读取真实进度
 *   ↓
 * Image 解码
 *   ↓
 * 显示高清图片
 * =========================================================
 */

function loadCurrentImage() {
  loadToken += 1

  const currentToken = loadToken

  /*
   * 取消上一次请求
   */
  cancelImageLoading()

  /*
   * 释放旧 Blob URL
   */
  revokeActiveHighResObjectUrl()

  copiedColor.value = ''

  highResLoaded.value = false

  imageLoading.value = false

  imageError.value = false

  activeHighResUrl.value = ''

  imageProgress.value = 0

  imageProgressAvailable.value = false

  triedMirror = false

  if (!highResImageUrl.value) {
    return
  }

  imageLoading.value = true

  loadUrl(
    highResImageUrl.value
  )
}

/*
 * =========================================================
 * 关闭
 * =========================================================
 */
function close() {
  emit('close')
}

/*
 * =========================================================
 * 悬浮工具栏操作
 * =========================================================
 */
function handleToolbarAction(action) {
  switch (action) {
    case 'download':
      downloadImage()
      break

    case 'open':
      openOriginalImage()
      break

    case 'share':
      copyShareLink()
      break

    case 'immersive':
      openImmersiveView()
      break

    case 'wallpaper':
      applyDesktopWallpaper()
      break

    case 'wallpaper-help':
      openWallpaperGuide()
      break

    default:
      console.warn(
        '未知的工具栏操作:',
        action
      )
  }
}

/*
 * =========================================================
 * 打开原图
 * =========================================================
 */
function openOriginalImage() {
  if (!highResImageUrl.value) {
    return
  }

  window.open(
    highResImageUrl.value,
    '_blank',
    'noopener,noreferrer'
  )
}

/*
 * =========================================================
 * 沉浸式浏览
 * =========================================================
 */
function openImmersiveView() {
  if (!props.item?.date) {
    return
  }

  const url =
    `/wallpaper/${props.item.date}`

  window.open(
    url,
    '_blank',
    'noopener,noreferrer'
  )
}

/*
 * =========================================================
 * 上一张
 * =========================================================
 */
function previous() {
  if (!hasPrevious.value) {
    return
  }

  emit(
    'change',
    props.items[
      currentIndex.value - 1
    ]
  )
}

/*
 * =========================================================
 * 下一张
 * =========================================================
 */
function next() {
  if (!hasNext.value) {
    return
  }

  emit(
    'change',
    props.items[
      currentIndex.value + 1
    ]
  )
}

/*
 * =========================================================
 * 键盘控制
 * =========================================================
 */
function handleKeydown(event) {
  if (!props.visible) {
    return
  }

  /*
   * ESC
   */
  if (event.key === 'Escape') {
    event.preventDefault()

    // 引导弹窗开着时，先关弹窗，不要连查看器一起关掉
    if (guideVisible.value) {
      closeWallpaperGuide()
      return
    }

    close()

    return
  }

  /*
   * 左箭头
   */
  if (event.key === 'ArrowLeft') {
    event.preventDefault()

    previous()

    return
  }

  /*
   * 右箭头
   */
  if (event.key === 'ArrowRight') {
    event.preventDefault()

    next()
  }
}

/*
 * =========================================================
 * 复制颜色
 * =========================================================
 */
async function copyColor(color) {
  if (!color) {
    return
  }

  const value = color.toUpperCase()

  /*
   * 优先使用 Clipboard API
   */
  try {
    await navigator.clipboard.writeText(value)

    copiedColor.value = value

    setTimeout(() => {
      if (copiedColor.value === value) {
        copiedColor.value = ''
      }
    }, 1800)

    return
  } catch (error) {
    console.warn(
      'Clipboard API 复制失败，尝试兼容方案:',
      error
    )
  }

  /*
   * 兼容方案
   */
  try {
    const textarea =
      document.createElement('textarea')

    textarea.value = value

    textarea.style.position = 'fixed'

    textarea.style.left = '-9999px'

    textarea.style.top = '0'

    document.body.appendChild(textarea)

    textarea.focus()

    textarea.select()

    const success =
      document.execCommand('copy')

    textarea.remove()

    if (!success) {
      throw new Error('复制操作失败')
    }

    copiedColor.value = value

    setTimeout(() => {
      if (copiedColor.value === value) {
        copiedColor.value = ''
      }
    }, 1800)
  } catch (error) {
    console.error(
      '复制颜色失败:',
      error
    )
  }
}

/*
 * =========================================================
 * 下载原图
 * =========================================================
 */
async function downloadImage() {
  if (
    !props.item?.image ||
    downloading.value
  ) {
    return
  }

  downloading.value = true

  downloadProgress.value = 0

  downloadLoaded.value = 0

  downloadTotal.value = 0

  try {
    // App 优先使用 Bing 官方原图：自建镜像在国外节点偶发传输卡住，
    // 导致浏览器已显示图片、系统下载却超时。网页端仍保持原有地址规则。
    const downloadUrl = isAndroidApp()
      ? highResImageUrl.value
      : stableHighResImageUrl.value

    if (!downloadUrl) {
      return
    }

    /*
     * Android App 内优先交给系统下载管理器：有真实下载记录，
     * 通知栏显示进度、完成后能在系统「下载 / 文件」里找到，
     * 也不占用 WebView 内存。系统下载不可用时再回退到 Blob 写入。
     */
    if (isAndroidApp()) {
      try {
        const result = await downloadUrlToSystem(
          downloadUrl,
          wallpaperFileName(props.item),
          {
            mimeType: 'image/jpeg',
            title: `${props.item?.date || '伴随·光影'} 原图`,
            description: '保存位置：下载 / BingWallpaper'
          }
        )

        showOperationToast(
          `已加入系统下载\n` +
          `文件：${result.name || '原图.jpg'}\n` +
          `位置：${result.location || '下载 / BingWallpaper'}，` +
          `可在通知栏或系统「下载」中查看`,
          'success',
          6000
        )

        return
      } catch (error) {
        console.warn(
          '系统下载不可用，回退到应用内保存:',
          error
        )
      }
    }

    const response =
      await fetch(downloadUrl)

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status}`
      )
    }

    /*
     * 某些浏览器 / CDN 环境可能没有 ReadableStream。
     */
    if (!response.body) {
      const blob =
        await response.blob()

      await triggerDownload(blob)

      return
    }

    const contentLength =
      response.headers.get(
        'Content-Length'
      )

    const total =
      Number(contentLength)

    downloadTotal.value =
      Number.isFinite(total)
        ? total
        : 0

    const reader =
      response.body.getReader()

    const chunks = []

    let received = 0

    while (true) {
      const {
        done,
        value
      } = await reader.read()

      if (done) {
        break
      }

      chunks.push(value)

      received += value.length

      downloadLoaded.value =
        received

      if (total > 0) {
        downloadProgress.value =
          Math.min(
            100,
            Math.round(
              received / total * 100
            )
          )
      }
    }

    const blob =
      new Blob(chunks)

    /*
     * 没有 Content-Length 时，
     * 下载完成后才可以确定 100%。
     */
    if (total <= 0) {
      downloadProgress.value = 100
    }

    await triggerDownload(blob)
  } catch (error) {
    console.error(
      '下载失败:',
      error
    )

    // App 内不要因为下载失败就跳浏览器，直接给出明确提示
    if (isAndroidApp()) {
      showOperationToast(
        error?.message || '下载失败，请重试',
        'error',
        5000
      )
    } else {
      window.open(
        stableHighResImageUrl.value,
        '_blank',
        'noopener,noreferrer'
      )
    }
  } finally {
    setTimeout(() => {
      downloading.value = false

      downloadProgress.value = 0

      downloadLoaded.value = 0

      downloadTotal.value = 0
    }, 500)
  }
}


// 分享链接复制提示
const shareFeedback = ref('')
let shareFeedbackTimer = null

function showShareFeedback(status) {
  shareFeedback.value = status

  if (shareFeedbackTimer) {
    clearTimeout(shareFeedbackTimer)
  }

  shareFeedbackTimer = setTimeout(() => {
    shareFeedback.value = ''
    shareFeedbackTimer = null
  }, 1800)
}

// 复制当前壁纸的分享链接
async function copyShareLink() {
  if (!props.item?.date) return

  // 当前项目使用日期哈希打开详情弹窗。
  // 复制完整地址，其他人打开后也能定位到这张壁纸。
  const shareUrl =
    `${window.location.origin}${window.location.pathname}` +
    `${window.location.search}#${props.item.date}`

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl)
    } else {
      throw new Error('Clipboard API unavailable')
    }

    showShareFeedback('success')
  } catch (error) {
    // 兼容不支持 Clipboard API 的环境
    let textarea

    try {
      textarea = document.createElement('textarea')
      textarea.value = shareUrl
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      textarea.style.top = '0'

      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()

      const copied = document.execCommand('copy')

      if (!copied) {
        throw new Error('Copy command failed')
      }

      showShareFeedback('success')
    } catch (fallbackError) {
      console.error('复制分享链接失败：', fallbackError)
      showShareFeedback('error')
    } finally {
      textarea?.remove()
    }
  }
}

/*
 * =========================================================
 * 保存原图到设备（Android App 内走原生写入）
 * =========================================================
 */
async function triggerDownload(blob) {
  const fileName = wallpaperFileName(props.item)

  try {
    const result = await saveBlobToDevice(
      blob,
      fileName,
      blob.type || 'image/jpeg'
    )

    showOperationToast(
      isAndroidApp()
        ? `已保存：${fileName}\n` +
          `位置：${result?.location || '下载 / BingWallpaper'}，` +
          `可在系统「下载 / 文件」中查看`
        : '已开始下载',
      'success',
      isAndroidApp() ? 6000 : 2500
    )
  } catch (error) {
    console.error('保存原图失败:', error)

    showOperationToast(
      error?.message || '保存失败，请重试',
      'error',
      5000
    )
  }
}

/*
 * =========================================================
 * 格式化文件大小
 * =========================================================
 */
function formatBytes(bytes) {
  if (!bytes) {
    return ''
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`
  }

  return `${(
    bytes / 1024 / 1024
  ).toFixed(1)} MB`
}

/*
 * =========================================================
 * 当前图片发生变化
 * =========================================================
 */
watch(
  () => props.item,
  () => {
    loadCurrentImage()
    descriptionExpanded.value = false
  },
  {
    immediate: true
  }
)

/*
 * =========================================================
 * 生命周期
 * =========================================================
 */
onMounted(() => {
  window.addEventListener(
    'keydown',
    handleKeydown
  )
})

onBeforeUnmount(() => {
  window.removeEventListener(
    'keydown',
    handleKeydown
  )

  loadToken += 1

  cancelImageLoading()

  revokeActiveHighResObjectUrl()

  if (shareFeedbackTimer) {
    clearTimeout(shareFeedbackTimer)
    shareFeedbackTimer = null
  }

  if (wallpaperTimer) {
    clearTimeout(wallpaperTimer)
    wallpaperTimer = null
  }

  if (operationToastTimer) {
    clearTimeout(operationToastTimer)
    operationToastTimer = null
  }
})
</script>

<style scoped>

/* =========================================================
 * 查看器整体
 * ========================================================= */

.viewer {
  position: fixed;

  inset: 0;

  z-index: 9999;

  width: 100%;
  height: 100vh;

  box-sizing: border-box;

  overflow: hidden;

  background:
    linear-gradient(
      180deg,
      rgba(8, 10, 14, 0.94),
      rgba(8, 10, 14, 0.97)
    );
}


/* =========================================================
 * 查看器整体背景淡入淡出
 * ========================================================= */

.viewer-transition-enter-active,
.viewer-transition-leave-active {
  transition: opacity 0.32s ease;
}

.viewer-transition-enter-from,
.viewer-transition-leave-to {
  opacity: 0;
}

.viewer-transition-enter-to,
.viewer-transition-leave-from {
  opacity: 1;
}


/* =========================================================
 * 氛围背景动画
 * ========================================================= */

.viewer-transition-enter-active .viewer-color-bg,
.viewer-transition-leave-active .viewer-color-bg {
  transition: opacity 0.45s ease;
}

.viewer-transition-enter-from .viewer-color-bg,
.viewer-transition-leave-to .viewer-color-bg {
  opacity: 0;
}


/* =========================================================
 * 显示器主体动画
 * ========================================================= */

.viewer-transition-enter-active .viewer-monitor,
.viewer-transition-leave-active .viewer-monitor {
  transition:
    opacity 0.45s ease,
    transform 0.45s cubic-bezier(.22, 1, .36, 1);
}

.viewer-transition-enter-from .viewer-monitor,
.viewer-transition-leave-to .viewer-monitor {
  opacity: 0;

  transform:
    translateY(24px)
    scale(0.97);
}

.viewer-transition-enter-to .viewer-monitor,
.viewer-transition-leave-from .viewer-monitor {
  opacity: 1;

  transform:
    translateY(0)
    scale(1);
}


/* =========================================================
 * 关闭按钮、左右切换按钮
 * ========================================================= */

.viewer-transition-enter-active .viewer-close,
.viewer-transition-leave-active .viewer-close,
.viewer-transition-enter-active .viewer-nav,
.viewer-transition-leave-active .viewer-nav {
  transition: opacity 0.3s ease;
}

.viewer-transition-enter-from .viewer-close,
.viewer-transition-leave-to .viewer-close,
.viewer-transition-enter-from .viewer-nav,
.viewer-transition-leave-to .viewer-nav {
  opacity: 0;
}

.viewer-transition-enter-to .viewer-close,
.viewer-transition-leave-from .viewer-close,
.viewer-transition-enter-to .viewer-nav,
.viewer-transition-leave-from .viewer-nav {
  opacity: 1;
}

/* =========================================================
 * 主色调氛围背景
 * ========================================================= */

.viewer-color-bg {
  position: absolute;

  inset: -20%;

  z-index: 0;

  pointer-events: none;

  filter:
    blur(100px)
    saturate(1.15);

  transform: scale(1.15);

  mix-blend-mode: screen;

  transition:
    background 0.7s ease,
    opacity 0.7s ease;
}


/* =========================================================
 * 深色遮罩
 * ========================================================= */

.viewer-overlay {
  position: absolute;

  inset: 0;

  z-index: 1;

  pointer-events: none;

  background:
    linear-gradient(
      180deg,
      rgba(8, 10, 14, 0.24),
      rgba(8, 10, 14, 0.42)
    );
}


/* =========================================================
 * 液态玻璃氛围层
 * 在取色光斑之上叠一层「玻璃表面」：边缘高光、缓慢流动的光带、
 * 极淡的磨砂颗粒。所有高光都保持很低的不透明度，
 * 既不刺眼，也不影响正文与表格的可读性。
 * ========================================================= */

.viewer-glass-bg {
  position: absolute;

  inset: 0;

  z-index: 1;

  pointer-events: none;

  overflow: hidden;

  background:
    radial-gradient(
      115% 82% at 8% 0%,
      rgba(255, 255, 255, 0.085),
      transparent 56%
    ),
    radial-gradient(
      90% 76% at 94% 100%,
      rgba(162, 202, 255, 0.055),
      transparent 62%
    ),
    radial-gradient(
      72% 58% at 52% 44%,
      rgba(255, 255, 255, 0.028),
      transparent 74%
    ),
    linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.024),
      rgba(255, 255, 255, 0.004) 44%,
      rgba(2, 4, 8, 0.2)
    );

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.085),
    inset 0 -1px 0 rgba(255, 255, 255, 0.02),
    inset 0 0 140px rgba(0, 0, 0, 0.2);
}

/* 缓慢漂移的高光带：玻璃折射出的柔光 */
.viewer-glass-bg::before {
  content: '';

  position: absolute;

  inset: -35% -25%;

  background:
    linear-gradient(
      112deg,
      transparent 32%,
      rgba(255, 255, 255, 0.05) 45%,
      rgba(255, 255, 255, 0.018) 52%,
      transparent 64%
    );

  animation: viewer-glass-flow 26s ease-in-out infinite alternate;
}

/* 极淡的磨砂颗粒，消除大面积渐变的色带 */
.viewer-glass-bg::after {
  content: '';

  position: absolute;

  inset: 0;

  opacity: 0.05;

  mix-blend-mode: soft-light;

  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

@keyframes viewer-glass-flow {
  from {
    transform: translate3d(-8%, -2%, 0) rotate(-1.5deg);
  }

  to {
    transform: translate3d(8%, 3%, 0) rotate(1.5deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .viewer-glass-bg::before {
    animation: none;
  }
}


/* =========================================================
 * 唯一滚动区域
 * ========================================================= */

.viewer-scroll {
  position: relative;

  z-index: 2;

  width: 100%;
  height: 100%;

  box-sizing: border-box;

  overflow-x: hidden;
  overflow-y: auto;

  padding:
    calc(40px + env(safe-area-inset-top, 0px)) 24px 56px;

  overscroll-behavior: contain;

  -webkit-overflow-scrolling:
    touch;

  scrollbar-width: thin;

  scrollbar-color:
    rgba(255, 255, 255, 0.18)
    transparent;
}


/* =========================================================
 * WebKit 滚动条
 * ========================================================= */

.viewer-scroll::-webkit-scrollbar {
  width: 8px;
}

.viewer-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.viewer-scroll::-webkit-scrollbar-thumb {
  border-radius: 999px;

  background:
    rgba(255, 255, 255, 0.18);
}

.viewer-scroll::-webkit-scrollbar-thumb:hover {
  background:
    rgba(255, 255, 255, 0.28);
}


/* =========================================================
 * 内容
 * ========================================================= */

.viewer-content {
  position: relative;

  width: min(1200px, 100%);

  min-width: 0;

  min-height: 100%;

  margin: 0 auto;

  box-sizing: border-box;

  display: flex;

  flex-direction: column;

  align-items: center;
}


/* =========================================================
 * 显示器整体
 * ========================================================= */

.viewer-monitor {
  position: relative;

  width: min(1200px, 100%);

  margin:
    0 auto 34px;

  flex-shrink: 0;

  filter:
    drop-shadow(0 8px 14px rgba(0, 0, 0, 0.20))
    drop-shadow(0 26px 48px rgba(0, 0, 0, 0.30));
}


/* =========================================================
 * 显示器银白色外壳
 * ========================================================= */

.viewer-monitor-bezel {
  position: relative;

  width: 100%;

  box-sizing: border-box;

  padding:
    10px 10px 16px;

  border-radius: 15px;

  /* 顶部斜向高光 + 金属渐变，配合多层内描边做出机身的厚度 */
  background:
    linear-gradient(
      160deg,
      rgba(255, 255, 255, 0.9) 0%,
      rgba(255, 255, 255, 0) 38%
    ),
    linear-gradient(
      145deg,
      #ffffff 0%,
      #f2f4f6 38%,
      #dfe3e8 72%,
      #c8ced6 100%
    );

  border:
    1px solid
    rgba(0, 0, 0, 0.14);

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 1),
    inset 1px 0 0 rgba(255, 255, 255, 0.62),
    inset -1px 0 0 rgba(0, 0, 0, 0.08),
    inset 0 -2px 0 rgba(0, 0, 0, 0.10),
    0 2px 5px rgba(0, 0, 0, 0.10),
    0 14px 30px rgba(0, 0, 0, 0.18),
    0 30px 60px rgba(0, 0, 0, 0.12);
}


/* =========================================================
 * 屏幕区域
 *
 * 注意：
 * 这里是整个文件中唯一的
 * .viewer-image-wrapper 定义。
 * ========================================================= */

.viewer-image-wrapper {
  position: relative;

  width: 100%;

  aspect-ratio: 16 / 9;

  display: flex;

  align-items: center;

  justify-content: center;

  overflow: hidden;

  flex-shrink: 0;

  background: #050607;

  border-radius: 6px;

  box-shadow:
    inset 0 0 0 1px rgba(0, 0, 0, 0.6),
    inset 0 2px 12px rgba(0, 0, 0, 0.38),
    0 1px 0 rgba(255, 255, 255, 0.34);
}


/* =========================================================
 * 图片
 * ========================================================= */

.viewer-image {
  width: 100%;
  height: 100%;

  object-fit: contain;

  border-radius: 4px;

  user-select: none;

  -webkit-user-drag: none;

  box-shadow:
    0 20px 55px
      rgba(0, 0, 0, 0.30);

  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
}


/* =========================================================
 * Base64 占位图
 * ========================================================= */

.viewer-placeholder {
  position: absolute;

  inset: 0;

  z-index: 1;
}


/* =========================================================
 * 高清图
 * ========================================================= */

.viewer-high-res {
  position: absolute;

  inset: 0;

  z-index: 2;

  animation:
    high-res-fade-in
    0.25s
    ease-out;
}

@keyframes high-res-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}


/* =========================================================
 * 顶部摄像头
 * ========================================================= */

.viewer-monitor-camera {
  position: absolute;

  left: 50%;

  top: 1px;

  width: 30px;

  height: 7px;

  transform:
    translateX(-50%);

  border-radius: 999px;

  background:
    linear-gradient(
      180deg,
      #5f6368 0%,
      #30343a 45%,
      #1c2024 100%
    );

  border:
    1px solid
    rgba(0, 0, 0, 0.30);

  box-shadow:
    inset 0 1px 0
      rgba(255, 255, 255, 0.28),
    0 1px 2px
      rgba(0, 0, 0, 0.20);

  z-index: 6;
}


/* 摄像头镜头 */

.viewer-monitor-camera::before {
  content: "";

  position: absolute;

  left: 50%;
  top: 50%;

  width: 4px;
  height: 4px;

  transform:
    translate(-50%, -50%);

  border-radius: 50%;

  background:
    radial-gradient(
      circle at 35% 30%,
      #c5d9eb 0%,
      #52677c 30%,
      #17202a 65%,
      #050607 100%
    );

  box-shadow:
    0 0 0 1px
      rgba(0, 0, 0, 0.65),
    0 0 5px
      rgba(100, 160, 210, 0.20);
}


/* 摄像头状态灯 */

.viewer-monitor-camera::after {
  content: "";

  position: absolute;

  right: 7px;

  top: 50%;

  width: 2px;
  height: 2px;

  transform:
    translateY(-50%);

  border-radius: 50%;

  background:
    rgba(120, 170, 205, 0.5);

  box-shadow:
    0 0 4px
      rgba(100, 170, 220, 0.25);
}


/* =========================================================
 * 显示器品牌装饰线
 * ========================================================= */

.viewer-monitor-brand {
  position: absolute;

  left: 50%;

  bottom: 5px;

  width: 26px;

  height: 2px;

  transform:
    translateX(-50%);

  border-radius: 999px;

  background:
    rgba(100, 105, 110, 0.35);

  box-shadow:
    0 1px 0
      rgba(255, 255, 255, 0.75);
}

/* 显示器底部边框：机身按键与电源指示灯，只做装饰不改外壳 */
.viewer-monitor-keys {
  position: absolute;

  right: 14px;

  bottom: 3px;

  z-index: 6;

  display: flex;

  gap: 5px;
}

.viewer-monitor-keys i {
  display: block;

  width: 6px;

  height: 6px;

  border-radius: 50%;

  background:
    linear-gradient(180deg, #fbfcfd 0%, #aab4c0 100%);

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.95),
    0 0 0 1px rgba(0, 0, 0, 0.16),
    0 1px 2px rgba(0, 0, 0, 0.22);
}

.viewer-monitor-power-led {
  position: absolute;

  right: 58px;

  bottom: 3px;

  z-index: 6;

  width: 7px;

  height: 7px;

  border-radius: 50%;

  background:
    radial-gradient(
      circle at 35% 30%,
      #e2ffed 0%,
      #5ccd91 55%,
      #2b8e5c 100%
    );

  box-shadow:
    0 0 8px rgba(92, 205, 145, 0.85),
    0 0 0 1px rgba(0, 0, 0, 0.2);
}




/* =========================================================
 * 设备边框（Android App：手机 / 平板，横竖屏）
 *
 * 复用显示器外壳，但改成设备形态：
 * - 外框比例由原生 screenRatio 驱动
 * - 图片改为 cover，配合 object-position 实现拖动焦点
 * ========================================================= */

.viewer-monitor.is-phone,
.viewer-monitor.is-tablet {
  width: auto;
  margin-bottom: 28px;
}

/* 竖屏设备：按屏幕比例约束宽度，避免过高 */
.viewer-monitor.is-phone.is-portrait,
.viewer-monitor.is-tablet.is-portrait {
  width: min(360px, 100%);
}

/* 横屏设备：按屏幕比例，宽度占满可用区域 */
.viewer-monitor.is-phone.is-landscape,
.viewer-monitor.is-tablet.is-landscape {
  width: min(720px, 100%);
}

/* 浅色主题用银灰金属机身，深色主题在下方单独覆盖为深灰机身 */
.viewer-monitor.is-phone .viewer-monitor-bezel,
.viewer-monitor.is-tablet .viewer-monitor-bezel {
  /* 四边等宽：摄像头打孔在屏幕内，不需要加厚上边框 */
  padding: 9px;

  border-radius: 34px;

  background:
    linear-gradient(
      160deg,
      rgba(255, 255, 255, 0.92) 0%,
      rgba(255, 255, 255, 0) 36%
    ),
    linear-gradient(
      145deg,
      #f8f9fb 0%,
      #e6e9ee 36%,
      #cfd4dd 70%,
      #b2b9c5 100%
    );

  border:
    1px solid
    rgba(0, 0, 0, 0.18);

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.98),
    inset 1px 0 0 rgba(255, 255, 255, 0.58),
    inset -1px 0 0 rgba(0, 0, 0, 0.10),
    inset 0 -2px 0 rgba(0, 0, 0, 0.12),
    0 3px 6px rgba(0, 0, 0, 0.12),
    0 18px 40px rgba(0, 0, 0, 0.24),
    0 34px 64px rgba(0, 0, 0, 0.16);
}

.viewer-monitor.is-tablet .viewer-monitor-bezel {
  /* 与手机保持同宽的边框，只靠圆角区分平板 */
  padding: 9px;

  border-radius: 26px;
}

/* 设备屏幕：比例由 JS 注入，图片铺满 */
.viewer-monitor.is-phone .viewer-image-wrapper,
.viewer-monitor.is-tablet .viewer-image-wrapper {
  aspect-ratio: auto;

  border-radius: 26px;

  background: #000;

  /* 屏幕比机身低一层：内沿高光 + 内阴影，做出玻璃嵌进金属中框的感觉 */
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.16),
    inset 0 2px 12px rgba(0, 0, 0, 0.55),
    0 1px 0 rgba(255, 255, 255, 0.38);
}

.viewer-monitor.is-tablet .viewer-image-wrapper {
  border-radius: 16px;
}

.viewer-image-wrapper.is-draggable {
  cursor: grab;

  /* 具体 touch-action 由内联样式按溢出方向指定，这里仅作兜底 */
  touch-action: none;
}

.viewer-image-wrapper.is-draggable:active {
  cursor: grabbing;
}

/* cover 模式：铺满屏幕，由 object-position 决定显示区域 */
.viewer-image.is-cover {
  object-fit: cover;

  border-radius: inherit;

  box-shadow: none;
}

/* =========================================================
 * 手机 / 平板：打孔摄像头、听筒、右侧突出的实体按键
 * 参照系统「带壳截图」：圆形摄像头在屏幕图片顶部正中间（横屏也保持），
 * 上边框不加听筒横线，音量 / 电源键从右侧中框向外突出。
 * ========================================================= */

/* 圆形打孔摄像头：压在屏幕图片顶部正中间，模拟打孔屏 */
.viewer-device-camera {
  position: absolute;

  top: 14px;

  left: 50%;

  transform: translateX(-50%);

  z-index: 7;

  width: 12px;

  height: 12px;

  border-radius: 50%;

  background:
    radial-gradient(
      circle at 38% 30%,
      #43525f 0%,
      #1a222b 42%,
      #05070a 78%
    );

  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.55),
    inset 0 1px 1px rgba(255, 255, 255, 0.24),
    inset 0 -1px 2px rgba(0, 0, 0, 0.8),
    0 1px 3px rgba(0, 0, 0, 0.35);
}

/* 镜片反光点 */
.viewer-device-camera::before {
  content: "";

  position: absolute;

  left: 2px;

  top: 2px;

  width: 3px;

  height: 3px;

  border-radius: 50%;

  background:
    radial-gradient(
      circle at 35% 30%,
      #d3e7fa 0%,
      #4a7398 60%,
      transparent 100%
    );

  opacity: 0.72;
}

/* 上边框保持干净的金属边：屏幕内已有打孔摄像头，不再叠一条听筒横线 */

/* 右侧突出的实体按键（两条音量键 + 一条电源键） */
.viewer-device-side-buttons {
  position: absolute;

  right: -3px;

  top: 17%;

  z-index: 8;

  display: flex;

  flex-direction: column;

  align-items: flex-end;

  gap: 13px;

  pointer-events: none;
}

.viewer-device-side-btn {
  display: block;

  width: 3px;

  border-radius: 2px;

  background:
    linear-gradient(
      90deg,
      #f4f7fa 0%,
      #c3cbd5 42%,
      #8d97a5 100%
    );

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    1px 1px 2px rgba(0, 0, 0, 0.3),
    0 3px 6px rgba(0, 0, 0, 0.18);
}

.viewer-device-side-btn.is-volume-up,
.viewer-device-side-btn.is-volume-down {
  height: 28px;
}

.viewer-device-side-btn.is-power {
  height: 46px;
}

/* 横屏 / 平板横放：摄像头、听筒、侧键与 Home 条位置保持一致，
   不做旋转，摄像头始终在屏幕图片顶部正中间 */

/* Home 指示条 */
.viewer-device-home {
  position: absolute;

  bottom: 4px;

  left: 50%;

  transform: translateX(-50%);

  width: 78px;

  height: 3px;

  border-radius: 999px;

  background:
    rgba(0, 0, 0, 0.34);

  box-shadow:
    0 1px 0
      rgba(255, 255, 255, 0.45);
}

.viewer-monitor.is-tablet
  .viewer-device-home {
  width: 56px;
  opacity: 0.45;
}

/* 首次拖动提示 */
.viewer-drag-hint {
  position: absolute;

  left: 50%;

  bottom: 16px;

  transform: translateX(-50%);

  z-index: 5;

  display: flex;

  align-items: center;

  gap: 7px;

  padding:
    8px 13px;

  border-radius: 999px;

  white-space: nowrap;

  font-size: 12px;

  line-height: 1;

  color: #fff;

  background:
    rgba(0, 0, 0, 0.62);

  backdrop-filter: blur(8px);

  -webkit-backdrop-filter: blur(8px);

  cursor: pointer;

  animation:
    viewer-drag-hint-in
      0.3s ease-out;
}

.viewer-drag-hint-icon {
  position: relative;

  width: 13px;

  height: 13px;

  flex-shrink: 0;
}

.viewer-drag-hint-icon::before,
.viewer-drag-hint-icon::after {
  content: '';

  position: absolute;

  top: 50%;

  width: 5px;

  height: 5px;

  border-top: 1.5px solid #fff;

  border-left: 1.5px solid #fff;
}

.viewer-drag-hint-icon::before {
  left: 0;

  transform:
    translateY(-50%)
    rotate(-45deg);
}

.viewer-drag-hint-icon::after {
  right: 0;

  transform:
    translateY(-50%)
    rotate(135deg);
}

@keyframes viewer-drag-hint-in {
  from {
    opacity: 0;
    transform:
      translateX(-50%)
      translateY(6px);
  }

  to {
    opacity: 1;
    transform:
      translateX(-50%)
      translateY(0);
  }
}


/* =========================================================
 * Power 呼吸动画
 * ========================================================= */

@keyframes viewer-power-button-breath {
  0%,
  100% {
    box-shadow:
      inset 0 1px 1px
        rgba(255, 255, 255, 0.95),
      inset 0 -1px 1px
        rgba(0, 0, 0, 0.12),
      0 1px 2px
        rgba(0, 0, 0, 0.10),
      0 0 0
        rgba(140, 190, 220, 0);
  }

  50% {
    box-shadow:
      inset 0 1px 1px
        rgba(255, 255, 255, 0.95),
      inset 0 -1px 1px
        rgba(0, 0, 0, 0.12),
      0 1px 2px
        rgba(0, 0, 0, 0.10),
      0 0 8px
        rgba(130, 190, 225, 0.38);
  }
}


/* =========================================================
 * 显示器支架
 * ========================================================= */

.viewer-monitor-stand {
  position: relative;

  width: 180px;

  height: 34px;

  margin:
    -1px auto 0;

  display: flex;

  flex-direction: column;

  align-items: center;

  z-index: 1;
}


/* =========================================================
 * 支架连接杆
 * ========================================================= */

.viewer-monitor-neck {
  width: 34px;

  height: 24px;

  border-left:
    1px solid
    rgba(0, 0, 0, 0.10);

  border-right:
    1px solid
    rgba(0, 0, 0, 0.10);

  background:
    linear-gradient(
      90deg,
      #d9dcdf 0%,
      #f7f8f9 45%,
      #cfd2d5 100%
    );

  box-shadow:
    inset 1px 0
      rgba(255, 255, 255, 0.55),
    inset -1px 0
      rgba(0, 0, 0, 0.06);
}


/* =========================================================
 * 显示器底座
 * ========================================================= */

.viewer-monitor-base {
  width: 150px;

  height: 7px;

  margin-top: -1px;

  border-radius: 999px;

  background:
    linear-gradient(
      180deg,
      #f5f6f7 0%,
      #d6d9dc 100%
    );

  border:
    1px solid
    rgba(0, 0, 0, 0.10);

  box-shadow:
    inset 0 1px 0
      rgba(255, 255, 255, 0.90),
    0 3px 7px
      rgba(0, 0, 0, 0.14);
}


/* =========================================================
 * Loading
 * ========================================================= */

.viewer-loading {
  position: absolute;

  inset: 0;

  z-index: 5;

  display: flex;

  flex-direction: column;

  align-items: center;

  justify-content: center;

  pointer-events: none;
}


/* =========================================================
 * Spinner
 * ========================================================= */

.viewer-spinner {
  width: 18px;

  height: 18px;

  flex-shrink: 0;

  border:
    2px solid
    rgba(255, 255, 255, 0.24);

  border-top-color:
    #fff;

  border-radius: 50%;

  animation:
    spin
    0.8s
    linear
    infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}


/* =========================================================
 * Loading 文字
 * ========================================================= */

.viewer-loading-text {
  margin-top: 10px;

  color:
    rgba(255, 255, 255, 0.68);

  font-size: 12px;

  font-weight: 400;

  line-height: 1.4;

  letter-spacing: 0.03em;

  text-align: center;

  text-shadow:
    0 1px 5px
    rgba(0, 0, 0, 0.4);
}
/* =========================================================
 * 高清图片加载进度
 * ========================================================= */

.viewer-loading-text {
  display: flex;

  align-items: center;

  justify-content: center;

  gap: 6px;
}

.viewer-loading-text strong {
  color: rgba(255, 255, 255, 0.95);

  font-size: 12px;

  font-weight: 600;

  font-variant-numeric: tabular-nums;
}


/* =========================================================
 * 进度条轨道
 * ========================================================= */

.viewer-progress-track {
  position: relative;

  width: min(220px, 65vw);

  height: 4px;

  margin-top: 14px;

  overflow: hidden;

  border-radius: 99px;

  background: rgba(255, 255, 255, 0.18);
}


/* =========================================================
 * 真实加载进度
 * ========================================================= */

.viewer-progress-bar {
  position: absolute;

  top: 0;

  left: 0;

  height: 100%;

  border-radius: inherit;

  background: #ffffff;

  box-shadow:
    0 0 8px rgba(255, 255, 255, 0.35);

  transition: width 0.15s ease;
}


/* =========================================================
 * 无法获取真实进度时的动画
 * ========================================================= */

.viewer-progress-indeterminate {
  position: absolute;

  top: 0;

  left: 0;

  width: 35%;

  height: 100%;

  border-radius: inherit;

  background: #ffffff;

  animation:
    viewer-progress-move 1.2s ease-in-out infinite;
}

@keyframes viewer-progress-move {
  0% {
    transform: translateX(-110%);
  }

  100% {
    transform: translateX(310%);
  }
}

/* =========================================================
 * 高清图错误
 * ========================================================= */

.viewer-error {
  position: absolute;

  left: 50%;

  bottom: 16px;

  z-index: 6;

  transform:
    translateX(-50%);

  padding:
    7px 12px;

  border-radius: 8px;

  color:
    rgba(255, 255, 255, 0.82);

  background:
    rgba(0, 0, 0, 0.55);

  backdrop-filter:
    blur(8px);

  -webkit-backdrop-filter:
    blur(8px);

  font-size: 12px;

  white-space: nowrap;
}


/* =========================================================
 * 关闭按钮
 * ========================================================= */

.viewer-close {
  position: fixed;

  top: calc(20px + env(safe-area-inset-top, 0px));

  right: 25px;

  z-index: 10;

  width: 44px;

  height: 44px;

  border:
    1px solid
    rgba(255, 255, 255, 0.08);

  border-radius: 50%;

  color: #fff;

  background:
    rgba(255, 255, 255, 0.09);

  backdrop-filter:
    blur(12px);

  -webkit-backdrop-filter:
    blur(12px);

  font-size: 30px;

  line-height: 1;

  cursor: pointer;

  transition:
    background 0.25s ease,
    transform 0.25s ease,
    border-color 0.25s ease;
}

.viewer-close:hover {
  background:
    rgba(255, 255, 255, 0.17);

  border-color:
    rgba(255, 255, 255, 0.15);

  transform:
    rotate(90deg);
}


/* =========================================================
 * 左右切换按钮
 * ========================================================= */

.viewer-nav {
  position: fixed;
  top: 50%;
  z-index: 10;

  display: grid;
  place-items: center;

  width: 42px;
  height: 42px;
  padding: 0;

  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;

  color: rgba(255, 255, 255, 0.9);
  background: rgba(18, 20, 24, 0.28);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);

  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);

  cursor: pointer;
  transform: translateY(-50%);
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
}

/* 视觉尺寸保持轻巧，同时扩大触摸热区 */
.viewer-nav::before {
  content: '';
  position: absolute;
  inset: -5px;
  border-radius: 50%;
}

.viewer-nav svg {
  width: 19px;
  height: 19px;
}

.viewer-nav:hover {
  color: #fff;
  background: rgba(18, 20, 24, 0.48);
  border-color: rgba(255, 255, 255, 0.3);
  transform: translateY(-50%) scale(1.06);
}

.viewer-nav:active {
  background: rgba(18, 20, 24, 0.62);
  transform: translateY(-50%) scale(0.94);
}

.viewer-nav:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.9);
  outline-offset: 3px;
}

.viewer-prev {
  left: 24px;
}

.viewer-next {
  right: 24px;
}


/* =========================================================
 * 图片信息
 * ========================================================= */

.viewer-info {
  width: min(900px, 100%);

  margin-top: 18px;

  color: #fff;
}


/* =========================================================
 * 日期 + 序号
 * ========================================================= */

.viewer-meta {
  display: flex;

  align-items: center;

  gap: 10px;
}

.viewer-date {
  color:
    rgba(255, 255, 255, 0.55);

  font-size: 12px;
}

.viewer-counter {
  padding:
    3px 7px;

  border-radius: 6px;

  color:
    rgba(255, 255, 255, 0.48);

  background:
    rgba(255, 255, 255, 0.07);

  font-size: 11px;
}


/* =========================================================
 * 标题
 * ========================================================= */

.viewer-info h2 {
  margin:
    5px 0;

  font-size: 20px;

  font-weight: 650;

  line-height: 1.4;

  letter-spacing: -0.01em;
}


/* =========================================================
 * 描述
 * ========================================================= */

.viewer-info p {
  margin: 0;

  max-width: 850px;

  color:
    rgba(255, 255, 255, 0.68);

  font-size: 13px;

  line-height: 1.6;
}


/* =========================================================
 * 主色调
 * ========================================================= */

.viewer-colors {
  width: 100%;

  margin-top: 18px;
}

.viewer-colors-title {
  margin-bottom: 10px;

  color:
    rgba(255, 255, 255, 0.65);

  font-size: 12px;

  font-weight: 600;
}

.viewer-color-list {
  display: flex;

  flex-wrap: wrap;

  gap: 8px;
}


/* =========================================================
 * 主色调按钮
 * ========================================================= */

.viewer-color {
  display: inline-flex;

  align-items: center;

  gap: 8px;

  min-height: 36px;

  padding:
    7px 10px;

  border:
    1px solid
    rgba(255, 255, 255, 0.12);

  border-radius: 10px;

  color:
    rgba(255, 255, 255, 0.82);

  background:
    rgba(255, 255, 255, 0.07);

  cursor: pointer;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.viewer-color:hover {
  border-color:
    rgba(255, 255, 255, 0.35);

  background:
    rgba(255, 255, 255, 0.14);

  transform:
    translateY(-1px);
}

.viewer-color:active {
  transform:
    translateY(0);
}

.viewer-color.copied {
  border-color:
    rgba(120, 220, 150, 0.7);

  background:
    rgba(120, 220, 150, 0.12);
}


/* =========================================================
 * 颜色预览
 * ========================================================= */

.color-preview {
  width: 20px;

  height: 20px;

  flex-shrink: 0;

  border:
    1px solid
    rgba(255, 255, 255, 0.3);

  border-radius: 6px;
}


/* =========================================================
 * HEX
 * ========================================================= */

.color-name {
  font-family: monospace;

  font-size: 12px;

  font-weight: 600;

  letter-spacing: 0.03em;
}


/* =========================================================
 * 复制提示
 * ========================================================= */

.color-copy {
  color:
    rgba(255, 255, 255, 0.5);

  font-size: 11px;

  transition:
    color 0.2s ease;
}

.viewer-color:hover .color-copy {
  color:
    rgba(255, 255, 255, 0.68);
}

.viewer-color.copied .color-copy {
  color:
    rgba(255, 255, 255, 0.9);
}


/* =========================================================
 * 操作区域
 * ========================================================= */

.viewer-actions {
  display: flex;

  flex-wrap: wrap;

  gap: 10px;

  margin-top: 14px;
}


/* 分享按钮 */
.share-button {
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    background 0.2s ease,
    opacity 0.2s ease;
}

.share-button:hover {
  background: rgba(255, 255, 255, 0.13);
  transform: translateY(-1px);
}

.share-button:active {
  transform: translateY(0);
}

.share-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

/* 复制结果小提示 */
.share-feedback {
  align-self: center;
  font-size: 12px;
  animation: share-feedback-in 0.18s ease-out;
}

.share-feedback.success {
  color: #86efac;
}

.share-feedback.error {
  color: #fca5a5;
}

@keyframes share-feedback-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}


/* =========================================================
 * 下载 / 打开按钮
 * ========================================================= */

.download-button,
.open-button,
.immersive-button {
  height: 38px;

  padding:
    0 16px;

  border-radius: 10px;

  display: inline-flex;

  align-items: center;

  justify-content: center;

  box-sizing: border-box;

  font-family: inherit;

  font-size: 13px;

  font-weight: 600;

  text-decoration: none;

  cursor: pointer;

  transition:
    transform 0.2s ease,
    background 0.2s ease,
    opacity 0.2s ease;
}

.download-button:hover,
.open-button:hover,
.immersive-button:hover {
  transform:
    translateY(-1px);
}

.download-button:active,
.open-button:active,
.immersive-button:active {
  transform:
    translateY(0);
}


/* =========================================================
 * 下载
 * ========================================================= */

.download-button {
  border: 0;

  color: #111;

  background: #fff;
}

.download-button:hover {
  background: #f4f4f5;
}

.download-button:disabled {
  cursor: wait;

  opacity: 0.6;
}


/* =========================================================
 * 打开原图
 * ========================================================= */

.open-button {
  color: #fff;

  background:
    rgba(255, 255, 255, 0.08);

  border:
    1px solid
    rgba(255, 255, 255, 0.1);

  backdrop-filter:
    blur(10px);

  -webkit-backdrop-filter:
    blur(10px);
}

.open-button:hover {
  background:
    rgba(255, 255, 255, 0.13);
}

.immersive-button {
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  color: #fff;
  background: rgba(129, 140, 248, 0.14);
  border: 1px solid rgba(165, 180, 252, 0.28);
  transition: transform .2s ease, background .2s ease;
}

.immersive-button:hover {
  background: rgba(129, 140, 248, 0.24);
  transform: translateY(-1px);
}



/* =========================================================
 * 下载进度
 * ========================================================= */

.download-progress-content {
  display: flex;

  align-items: center;

  gap: 9px;

  width: 100%;
}

.download-progress-track {
  position: relative;

  flex: 1;

  height: 4px;

  overflow: hidden;

  border-radius: 99px;

  background:
    rgba(0, 0, 0, 0.12);
}

.download-progress-bar {
  position: absolute;

  inset:
    0 auto 0 0;

  border-radius: inherit;

  background:
    currentColor;

  transition:
    width 0.15s ease;
}

.download-progress-text {
  min-width: 92px;

  font-size: 10px;

  text-align: right;

  white-space: nowrap;
}


/* =========================================================
 * 颜色分布
 * ========================================================= */

.viewer-histogram {
  width: 100%;

  margin-top: 22px;
}

.viewer-section-title {
  display: flex;

  align-items: baseline;

  gap: 8px;

  margin-bottom: 6px;

  color:
    rgba(255, 255, 255, 0.78);

  font-size: 12px;

  font-weight: 600;
}

.viewer-section-meta {
  color:
    rgba(255, 255, 255, 0.38);

  font-size: 10px;

  font-weight: 400;
}

.histogram-description {
  margin-bottom: 12px;

  color:
    rgba(255, 255, 255, 0.42);

  font-size: 11px;

  line-height: 1.5;
}


/* =========================================================
 * Histogram wrapper
 * ========================================================= */

.histogram-wrapper {
  width: 100%;

  padding: 12px;

  box-sizing: border-box;

  border:
    1px solid
    rgba(255, 255, 255, 0.08);

  border-radius: 14px;

  background:
    rgba(255, 255, 255, 0.045);

  backdrop-filter:
    blur(12px);

  -webkit-backdrop-filter:
    blur(12px);
}


/* =========================================================
 * Hue 横轴
 * ========================================================= */

.histogram-hue-axis {
  display: grid;

  grid-template-columns:
    repeat(12, minmax(0, 1fr));

  gap: 4px;

  margin-left: 92px;

  margin-bottom: 6px;
}

.histogram-hue-label {
  min-width: 0;

  color:
    rgba(255, 255, 255, 0.38);

  font-size: 9px;

  text-align: center;

  white-space: nowrap;
  font-size: 11px;
}


/* =========================================================
 * Histogram 主体
 * ========================================================= */

.histogram-main {
  display: grid;

  grid-template-columns:
    84px minmax(0, 1fr);

  gap: 8px;
}


/* =========================================================
 * 左侧标签
 * ========================================================= */

.histogram-row-labels {
  display: grid;

  grid-template-rows:
    repeat(9, minmax(0, 1fr));

  gap: 4px;
  justify-content: space-around;
}

.histogram-row-label {
  display: flex;

  align-items: center;

  justify-content: flex-end;

  padding-right: 4px;

  color:
    rgba(255, 255, 255, 0.38);

  font-size: 11px;

  line-height: 1.2;

  text-align: right;

  white-space: nowrap;
}


/* =========================================================
 * 108 个颜色格
 * ========================================================= */

.histogram-grid {
  display: grid;

  grid-template-columns:
    repeat(12, minmax(0, 1fr));

  grid-template-rows:
    repeat(9, minmax(24px, 1fr));

  gap: 4px;
}

.histogram-cell {
  width: 100%;
  height: 100%;

  min-width: 0;
  min-height: 24px;

  padding: 0;

  border:
    1px solid
    rgba(255, 255, 255, 0.08);

  border-radius: 5px;

  cursor: crosshair;

  box-sizing: border-box;

  transition:
    transform 0.16s ease,
    opacity 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.histogram-cell:hover,
.histogram-cell.active {
  opacity: 1 !important;

  transform:
    scale(1.08);

  border-color:
    rgba(255, 255, 255, 0.8);

  box-shadow:
    0 0 0 2px
      rgba(255, 255, 255, 0.12),
    0 5px 16px
      rgba(0, 0, 0, 0.28);

  position: relative;

  z-index: 2;
}

.histogram-cell:focus-visible {
  outline:
    2px solid
    rgba(255, 255, 255, 0.9);

  outline-offset: 2px;
}


/* =========================================================
 * Histogram hover 信息
 * ========================================================= */

.histogram-hover-info {
  display: flex;

  align-items: center;

  flex-wrap: wrap;

  gap: 8px;

  min-height: 36px;

  margin-top: 9px;

  padding:
    8px 10px;

  box-sizing: border-box;

  border-radius: 9px;

  background:
    rgba(255, 255, 255, 0.055);

  color:
    rgba(255, 255, 255, 0.68);

  font-size: 10px;
}

.histogram-hover-color {
  width: 12px;

  height: 12px;

  flex-shrink: 0;

  border-radius: 4px;

  border:
    1px solid
    rgba(255, 255, 255, 0.35);
}

.histogram-hover-main {
  color:
    rgba(255, 255, 255, 0.9);

  font-weight: 600;
}

.histogram-hover-range {
  color:
    rgba(255, 255, 255, 0.45);
}

.histogram-hover-info strong {
  margin-left: auto;

  color:
    rgba(255, 255, 255, 0.9);

  font-size: 11px;
}

.histogram-hover-placeholder {
  color:
    rgba(255, 255, 255, 0.35);
}


/* =========================================================
 * 移动端
 * ========================================================= */

@media (max-width: 700px) {

  /* 滚动区域 */
  .viewer-scroll {
    padding:
      calc(20px + env(safe-area-inset-top, 0px)) 16px 40px;
  }

  /* 显示器 */
  .viewer-monitor {
    margin-bottom: 24px;
  }

  .viewer-monitor-bezel {
    padding:
      7px 7px 12px;

    border-radius: 11px;
  }

  /* 屏幕 */
  .viewer-image-wrapper {
    border-radius: 6px;
  }

  .viewer-image {
    border-radius: 4px;
  }

  /* 设备边框：移动端不受显示器缩小规则影响 */
  .viewer-monitor.is-phone,
  .viewer-monitor.is-tablet {
    margin-bottom: 24px;
  }

  .viewer-monitor.is-phone .viewer-monitor-bezel,
  .viewer-monitor.is-tablet .viewer-monitor-bezel {
    padding: 9px;

    border-radius: 34px;
  }

  .viewer-monitor.is-tablet .viewer-monitor-bezel {
    padding: 9px;

    border-radius: 26px;
  }

  .viewer-monitor.is-phone .viewer-image-wrapper,
  .viewer-monitor.is-tablet .viewer-image-wrapper {
    border-radius: 26px;
  }

  .viewer-monitor.is-tablet .viewer-image-wrapper {
    border-radius: 16px;
  }

  .viewer-image.is-cover {
    border-radius: inherit;
  }

  /* 摄像头 */
  .viewer-monitor-camera {
    top: 1px;

    width: 24px;

    height: 6px;
  }

  .viewer-monitor-camera::before {
    width: 3px;

    height: 3px;
  }

  .viewer-monitor-camera::after {
    right: 5px;
  }

 

  /* 支架 */
  .viewer-monitor-stand {
    width: 120px;

    height: 26px;
  }

  .viewer-monitor-neck {
    width: 25px;

    height: 18px;
  }

  .viewer-monitor-base {
    width: 105px;

    height: 6px;
  }

  /* 左右按钮：手机上更紧凑，避免遮住壁纸主体 */
  .viewer-nav {
    width: 38px;
    height: 38px;
  }

  .viewer-nav svg {
    width: 18px;
    height: 18px;
  }

  .viewer-prev {
    left: 10px;
  }

  .viewer-next {
    right: 10px;
  }

  /* 关闭 */
  .viewer-close {
    top: calc(10px + env(safe-area-inset-top, 0px));

    right: 10px;

    width: 40px;

    height: 40px;

    font-size: 27px;
  }

  /* 信息 */
  .viewer-info {
    margin-top: 12px;
  }

  .viewer-info h2 {
    font-size: 18px;
  }

  .viewer-info p {
    font-size: 12px;

    display: -webkit-box;

    -webkit-line-clamp: 2;

    -webkit-box-orient: vertical;

    overflow: hidden;
  }

  /* 主色调 */
  .viewer-colors {
    margin-top: 14px;
  }

  .viewer-color {
    min-height: 34px;

    padding:
      6px 9px;
  }

  /* 操作 */
  .viewer-actions {
    margin-top: 10px;

    gap: 8px;
  }

  .download-button,
  .open-button,
  .share-button,
  .immersive-button {
    height: 36px;

    padding:
      0 12px;

    font-size: 12px;
  }

  /* Loading */
  .viewer-loading-text {
    margin-top: 8px;

    font-size: 11px;
  }

  .viewer-spinner {
    width: 16px;

    height: 16px;
  }

  /* 直方图 */
  .histogram-wrapper {
    padding: 8px;
  }

  .histogram-hue-axis {
    margin-left: 70px;

    gap: 2px;
  }

  .histogram-main {
    grid-template-columns:
      64px minmax(0, 1fr);

    gap: 6px;
  }

  .histogram-row-label {
    font-size: 8px;
  }

  .histogram-grid {
    gap: 3px;

    grid-template-rows:
      repeat(9, minmax(20px, 1fr));
  }

  .histogram-cell {
    min-height: 20px;

    border-radius: 4px;
  }

  .histogram-hover-info {
    min-height: 34px;

    padding:
      7px 8px;

    gap: 6px;
  }

  .histogram-hover-main {
    font-size: 9px;
  }

  .histogram-hover-range {
    font-size: 9px;
  }
}

.viewer-copyright {
  margin: 8px 0 0;
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
  line-height: 1.6;
}

.viewer-description {
  margin-top: 10px;
  max-width: 760px;
}

.viewer-description-text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  margin: 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 13px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}

.viewer-description-text.expanded {
  display: block;
  -webkit-line-clamp: unset;
  overflow: visible;
}

.viewer-description-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.2s ease;
}

.viewer-description-toggle:hover {
  color: #fff;
}

/* =========================================================
 * 尊重系统减少动效设置
 * ========================================================= */

@media (prefers-reduced-motion: reduce) {
  .viewer-transition-enter-active,
  .viewer-transition-leave-active,
  .viewer-transition-enter-active .viewer-monitor,
  .viewer-transition-leave-active .viewer-monitor,
  .viewer-transition-enter-active .viewer-color-bg,
  .viewer-transition-leave-active .viewer-color-bg,
  .viewer-transition-enter-active .viewer-close,
  .viewer-transition-leave-active .viewer-close,
  .viewer-transition-enter-active .viewer-nav,
  .viewer-transition-leave-active .viewer-nav {
    transition-duration: 0.01ms;
  }
}


/* =====================================
   操作 Toast
===================================== */

.operation-toast {
  position: fixed;
  z-index: 10100;

  left: 50%;
  bottom: calc(38px + env(safe-area-inset-bottom));

  display: flex;
  align-items: center;
  gap: 10px;

  max-width: calc(100vw - 40px);
  padding: 13px 19px;

  box-sizing: border-box;

  transform: translateX(-50%);

  border: 1px solid rgba(255,255,255,.13);
  border-radius: 14px;

  color: #fff;
  background: rgba(25, 27, 32, .91);

  box-shadow: 0 8px 32px rgba(0,0,0,.28);

  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);

  font-size: 13px;
  font-weight: 550;

  /* 保存位置等提示需要换行展示 */
  white-space: pre-line;
  line-height: 1.6;
  text-align: center;

  pointer-events: none;
}

.operation-toast-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  flex-shrink: 0;

  width: 21px;
  height: 21px;

  border-radius: 50%;

  background: rgba(255,255,255,.14);

  font-size: 13px;
}

.operation-toast.success .operation-toast-icon {
  color: #86efac;
}

.operation-toast.error .operation-toast-icon {
  color: #fca5a5;
}

.operation-toast.loading .operation-toast-icon {
  color: #93c5fd;
}

.operation-toast-enter-active,
.operation-toast-leave-active {
  transition:
    opacity .22s ease,
    transform .22s ease;
}

.operation-toast-enter-from,
.operation-toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}

@media (prefers-reduced-motion: reduce) {
  .operation-toast-enter-active,
  .operation-toast-leave-active {
    transition: none;
  }
}


.flower-loader {
  display: inline-block;
  font-size: 19px;
  line-height: 1;
  transform-origin: center;
  animation: flower-spin 1.8s linear infinite;
}

@keyframes flower-spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .flower-loader {
    animation: none;
  }
}

/* =========================================================
   深色模式：大图查看器整体是沉浸深色，把纯白按钮压一档
   ========================================================= */
html[data-theme="dark"] .download-button {
  color: #17191c;
  background: rgba(220, 226, 232, 0.9);
}

html[data-theme="dark"] .download-button:hover {
  background: rgba(234, 239, 243, 0.96);
}

html[data-theme="dark"] .viewer-progress-bar,
html[data-theme="dark"] .viewer-progress-indeterminate {
  background: rgba(226, 232, 238, 0.85);
}

/* 显示器外壳在深色下改成深灰，避免一圈白色边框照亮整个沉浸页 */
html[data-theme="dark"] .viewer-monitor-bezel {
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0) 38%),
    linear-gradient(145deg, #34383f 0%, #262a30 42%, #191c21 100%);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 1px 0 0 rgba(255, 255, 255, 0.06),
    inset -1px 0 0 rgba(0, 0, 0, 0.4),
    inset 0 -2px 0 rgba(0, 0, 0, 0.42),
    0 2px 5px rgba(0, 0, 0, 0.30),
    0 14px 30px rgba(0, 0, 0, 0.45),
    0 30px 60px rgba(0, 0, 0, 0.35);
}

/* 深色主题换回深灰机身，浅色主题用上面的银灰渐变 */
html[data-theme="dark"] .viewer-monitor.is-phone .viewer-monitor-bezel,
html[data-theme="dark"] .viewer-monitor.is-tablet .viewer-monitor-bezel {
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 36%),
    linear-gradient(145deg, #22262c 0%, #191d22 45%, #0e1115 100%);
  border-color: rgba(255, 255, 255, 0.16);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.20),
    inset 1px 0 0 rgba(255, 255, 255, 0.07),
    inset -1px 0 0 rgba(0, 0, 0, 0.45),
    inset 0 -2px 0 rgba(0, 0, 0, 0.5),
    0 3px 6px rgba(0, 0, 0, 0.34),
    0 18px 40px rgba(0, 0, 0, 0.48),
    0 34px 64px rgba(0, 0, 0, 0.34);
}

html[data-theme="dark"] .viewer-device-camera {
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.18),
    inset 0 1px 1px rgba(255, 255, 255, 0.10),
    inset 0 -1px 2px rgba(0, 0, 0, 0.9),
    0 1px 3px rgba(0, 0, 0, 0.5);
}

html[data-theme="dark"] .viewer-device-side-btn {
  background:
    linear-gradient(90deg, #818b96 0%, #454d57 42%, #20252b 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    0 0 0 1px rgba(255, 255, 255, 0.1),
    1px 1px 2px rgba(0, 0, 0, 0.5),
    0 3px 6px rgba(0, 0, 0, 0.36);
}

html[data-theme="dark"] .viewer-monitor-keys i {
  background: linear-gradient(180deg, #4c525a 0%, #22262c 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 1px 1px rgba(0, 0, 0, 0.45);
}

html[data-theme="dark"] .viewer-monitor-power-led {
  background:
    radial-gradient(
      circle at 35% 30%,
      #eafff3 0%,
      #6ee0a4 55%,
      #2fa06b 100%
    );
  box-shadow:
    0 0 6px rgba(110, 224, 164, 0.75),
    0 0 0 1px rgba(255, 255, 255, 0.12);
}

html[data-theme="dark"] .viewer-device-home {
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 -1px 0 rgba(0, 0, 0, 0.35);
}

html[data-theme="dark"] .viewer-monitor-neck {
  background: linear-gradient(90deg, #24272c 0%, #3a3f46 45%, #202329 100%);
  box-shadow:
    inset 1px 0 rgba(255, 255, 255, 0.06),
    inset -1px 0 rgba(0, 0, 0, 0.3);
}

html[data-theme="dark"] .viewer-monitor-base {
  background: linear-gradient(180deg, #3a3f46 0%, #25282d 100%);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

html[data-theme="dark"] .viewer-monitor-brand {
  background: rgba(180, 190, 200, 0.18);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08);
}

/* =========================================================
   触屏降级：打开预览时的闪屏/图片撕裂
   根因是 blur(100px) + mix-blend-mode + 无限 transform 动画 +
   soft-light 噪点在同一层被 opacity 过渡反复合成。
   移动端保留静态玻璃底色，去掉高成本混合与持续动画。
   ========================================================= */
@media (hover: none), (pointer: coarse) {
  .viewer-color-bg {
    filter: blur(46px) saturate(1.08) !important;
    mix-blend-mode: normal !important;
    transition: none !important;
  }

  .viewer-glass-bg::before,
  .viewer-glass-bg::after {
    display: none !important;
    animation: none !important;
  }

  .viewer-transition-enter-active,
  .viewer-transition-leave-active {
    transition: opacity 0.2s ease !important;
  }

  .viewer-transition-enter-active .viewer-color-bg,
  .viewer-transition-leave-active .viewer-color-bg,
  .viewer-transition-enter-active .viewer-close,
  .viewer-transition-leave-active .viewer-close,
  .viewer-transition-enter-active .viewer-nav,
  .viewer-transition-leave-active .viewer-nav {
    transition: opacity 0.2s ease !important;
  }

  /* 只做淡入，去掉显示器缩放/位移，减少整层重绘 */
  .viewer-transition-enter-active .viewer-monitor,
  .viewer-transition-leave-active .viewer-monitor {
    transition: opacity 0.2s ease !important;
  }

  .viewer-transition-enter-from .viewer-monitor,
  .viewer-transition-leave-to .viewer-monitor {
    transform: none !important;
  }
}

</style>