<template>
  <Teleport to="body">
    <Transition name="viewer-transition">
      <div
        v-if="visible"
        class="viewer"
        :class="{
          'is-swiping': swipeDragging,
          'is-slide-animating': slideAnimating,
          'is-slide-next': slideDirection === 'next',
          'is-slide-prev': slideDirection === 'prev'
        }"
        :style="viewerRootStyle"
        @click.self="close"
        v-on="viewerSwipeHandlers"
      >
        <!-- =====================================================
        * 主色调氛围背景
        * ===================================================== -->
        <!--
          4 个固定位置的柔光色斑：位置与柔化蒙版由 CSS 固定，只有 backgroundColor
          随壁纸变化。纯色是 CSS 可插值属性，切图时能真正跑过渡动画；
          不再用一整串 radial-gradient 字符串（无法插值，只能整屏突变），
          也不再用两层全屏半透明交叉淡入（触屏 WebView 逐帧合成会掉帧 / 闪）。
        -->
        <div
          class="viewer-color-bg"
          aria-hidden="true"
        >
          <span
            v-for="(color, index) in colorBgBlobs"
            :key="index"
            class="viewer-color-blob"
            :style="{ backgroundColor: color }"
          />
        </div>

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
          <!--
            双页跟手轨道：当前页 + 相邻页预览同时随手指平移。
            peek 页只展示 base64 占位图与标题，不加载高清图。

            .viewer-track 满宽，.viewer-content 限宽居中且 min-height:100%，
            因此只有显示器左右两侧露出 track 本体；点它返回首页，
            显示器下方 / 上方空白都属于 content，不会误关。
          -->
          <div
            ref="viewerTrackRef"
            class="viewer-track"
            @click.self="close"
          >
          <div ref="viewerContentRef" class="viewer-content">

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
                    @load="scheduleCoverLayout"
                  >

                  <!-- 高清图片 -->
                  <img
                    v-if="highResLoaded && activeHighResUrl"
                    :src="activeHighResUrl"
                    :alt="item?.title || item?.date"
                    class="viewer-image viewer-high-res"
                    :class="{
                      'is-cover': showDeviceFrame,
                      'is-hidden': !highResVisible
                    }"
                    :style="showDeviceFrame ? imageStyle : null"
                    @load="scheduleCoverLayout"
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

                <ResolutionBadge
                  :item="item"
                  :accent-color="primaryColor"
                  variant="meta"
                />
              </div>

              <!-- 标题 -->
              <h2>
                {{ item?.title || 'Bing Wallpaper' }}
              </h2>

              <!-- 版权 / 作者 -->
              <p
                v-if="item?.copyright"
                class="viewer-copyright"
              >
                <span
                  v-if="copyrightParts.place"
                  class="viewer-copyright-place"
                >
                  {{ copyrightParts.place }}
                </span>

                <span class="viewer-copyright-credit">
                  {{ copyrightParts.credit }}
                </span>
              </p>

              <!-- 图片描述 -->
              <div
                v-if="item?.description"
                class="viewer-description"
              >
                <p class="viewer-description-text">
                  {{ item.description }}
                </p>
              </div>

              <!-- =================================================
              * 色彩概览：左侧主色调 + 右侧颜色占比圆环
              * ================================================= -->
              <div
                v-if="colorPalette.length || colorWheelSegments.length"
                class="viewer-palette"
              >
                <template v-if="colorPalette.length">
                  <div class="viewer-section-title viewer-palette-colors-title">
                    主色调
                  </div>

                  <div class="viewer-palette-colors-body">
                    <div class="viewer-palette-hint">
                      点击色块复制色值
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
                </template>

                <template v-if="colorWheelSegments.length">
                  <div class="viewer-section-title viewer-palette-wheel-title">
                    颜色分布
                  </div>

                  <div class="viewer-palette-wheel-body">
                    <div class="viewer-palette-hint">
                      {{
                        isCoarsePointer
                          ? '轻点查看占比 · 再次点击复制色值'
                          : '悬停查看占比 · 点击复制色值'
                      }}
                    </div>

                    <div class="color-wheel">
                      <svg
                        class="color-wheel-svg"
                        viewBox="0 0 120 120"
                        role="img"
                        aria-label="图片颜色占比圆环"
                      >
                        <title>按像素占比</title>

                      <!-- 内圈淡玻璃盘：让圆环内部有层次，默认留白不显示信息 -->
                      <circle
                        class="color-wheel-inner"
                        cx="60"
                        cy="60"
                        r="34"
                      />

                      <circle
                        class="color-wheel-track"
                        cx="60"
                        cy="60"
                        r="45"
                        fill="none"
                        stroke-width="16"
                      />

                      <g>
                        <path
                          v-for="segment in colorWheelSegments"
                          :key="segment.name"
                          :d="segment.path"
                          fill="none"
                          :stroke="segment.color"
                          :stroke-width="
                            activeWheelSegment === segment
                              ? 20
                              : 16
                          "
                          class="color-wheel-arc"
                          :class="{
                            active:
                              activeWheelSegment === segment
                          }"
                          pointer-events="none"
                        />

                        <!-- 透明宽命中区：极小占比弧段也能稳定指向 -->
                        <path
                          v-for="segment in colorWheelSegments"
                          :key="`${segment.name}-hit`"
                          :d="segment.path"
                          fill="none"
                          stroke="transparent"
                          stroke-width="28"
                          class="color-wheel-hit"
                          :tabindex="isCoarsePointer ? -1 : 0"
                          :title="`${segment.name} ${segment.percentage}% · 复制 ${segment.hex}`"
                          :aria-label="`${segment.name} ${segment.percentage}% · 复制 ${segment.hex}`"
                          @mouseenter="
                            onWheelSegmentEnter(segment)
                          "
                          @mouseleave="onWheelSegmentLeave"
                          @focus="
                            onWheelSegmentEnter(segment)
                          "
                          @blur="onWheelSegmentLeave"
                          @click="
                            onWheelSegmentClick(segment)
                          "
                        />
                      </g>
                    </svg>

                    <div class="color-wheel-center">
                      <template v-if="activeWheelSegment">
                        <span class="color-wheel-center-name">
                          {{ activeWheelSegment.name }}
                        </span>
                        <strong>
                          {{ activeWheelSegment.percentage }}%
                        </strong>
                        <span
                          v-if="
                            copiedWheelSegment ===
                            activeWheelSegment
                          "
                          class="color-wheel-center-copied"
                        >
                          ✓ {{ activeWheelSegment.hex }}
                        </span>
                      </template>
                    </div>
                  </div>
                </div>
                </template>
              </div>

            </div>
          </div>

          <!--
            相邻页预览：与当前页同处一条轨道，滑动时从右侧 / 左侧同步进入。

            结构、边框、尺寸与当前页完全一致，只换图片源。以前 peek 用的是
            模糊 base64 + 一套简化的预览框，提交归位时必须把「模糊预览框」
            换成「完整设备边框 + 高清图」，这一下画面替换就是滑完之后闪一下、
            边框才加载出来的原因。现在滑过来看到的就是新页的最终形态。
          -->
          <div
            v-if="peekItem"
            ref="viewerPeekRef"
            class="viewer-peek"
            aria-hidden="true"
          >
            <div
              class="viewer-monitor"
              :class="showDeviceFrame ? frameClass : ''"
            >
              <div class="viewer-monitor-bezel">
                <div
                  class="viewer-image-wrapper"
                  :style="showDeviceFrame ? frameStyle : null"
                >
                  <img
                    v-if="peekImageUrl"
                    :src="peekImageUrl"
                    alt=""
                    class="viewer-image viewer-placeholder"
                    :class="{ 'is-cover': showDeviceFrame }"
                  >
                </div>

                <!-- 机身装饰与当前页一一对应，避免归位时「边框才出现」 -->
                <template v-if="!showDeviceFrame">
                  <span class="viewer-monitor-camera" aria-hidden="true" />
                  <span class="viewer-monitor-brand" aria-hidden="true" />
                  <span class="viewer-monitor-keys" aria-hidden="true">
                    <i /><i /><i /><i />
                  </span>
                  <span class="viewer-monitor-power-led" aria-hidden="true" />
                </template>

                <template v-if="showDeviceFrame">
                  <span class="viewer-device-camera" aria-hidden="true" />
                  <span class="viewer-device-side-buttons" aria-hidden="true">
                    <i class="viewer-device-side-btn is-volume-up" />
                    <i class="viewer-device-side-btn is-volume-down" />
                    <i class="viewer-device-side-btn is-power" />
                  </span>
                  <span class="viewer-device-home" aria-hidden="true" />
                </template>
              </div>

              <div
                v-if="!showDeviceFrame"
                class="viewer-monitor-stand"
                aria-hidden="true"
              >
                <div class="viewer-monitor-neck" />
                <div class="viewer-monitor-base" />
              </div>
            </div>
            <div class="viewer-peek-copy">
              <time :datetime="peekItem.date">{{ peekItem.date }}</time>
              <strong>{{ peekItem.title || peekItem.date }}</strong>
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
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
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
import ResolutionBadge from './ResolutionBadge.vue'
import FloatingToolbar from './FloatingToolbar.vue'
import WallpaperGuideModal from './WallpaperGuideModal.vue'
import WallpaperTargetDialog from './WallpaperTargetDialog.vue'
import { useOverlayHistory } from '../composables/useOverlayHistory'
import { createSwipeHandlers } from '../composables/useSwipeGesture'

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
 * 左右滑动切换壁纸（双页跟手轨道）
 *
 * 当前页与相邻页预览同处一条轨道，拖动时一起实时跟随手指：
 * 当前页左移的同时，下一页从右侧同步进入（反向亦然）。
 * 松手按「距离 + 速度」决定提交或弹簧回位；提交用惯性过渡，不突然跳转。
 *
 * 性能要点：ImageViewer 是几千行的重型组件，拖动时若每次 touchmove 都改
 * 响应式状态，Vue 会逐帧 patch 整棵 VNode 树，在 WebView 上必然掉帧。
 * 所以跟手阶段完全绕过 Vue：用 rAF 合并一帧内的 touchmove，直接把 CSS
 * 变量写到轨道 DOM 上；只有「方向变化」「动画开/关」这类低频状态才走响应式。
 *
 * 注意：壁纸图片区是「移动壁纸」的专属手势区，不参与切换（见 shouldIgnore）。
 * =========================================================
 */
const viewerTrackRef = ref(null)     // 双页轨道，拖动开始时测量一页宽度
const viewerContentRef = ref(null)   // 当前页
const viewerPeekRef = ref(null)      // 相邻页预览
const swipeDragging = ref(false)     // 手指按下且横向主导 —— 关闭过渡，纯跟手
const slideAnimating = ref(false)    // 提交 / 回位的惯性动画中 —— 开启过渡
const peekDir = ref('')              // '' | 'next' | 'prev'
const slideDirection = ref('')       // 按钮 / 键盘切换的入场方向
const cacheVersion = ref(0)          // 预取缓存落地版本，驱动 peek 图源刷新

let trackWidth = 0                   // 轨道宽度，拖动开始时测量
let stepWidth = 0                    // 相邻页实际步距（当前页主视觉宽 + 呼吸间距）
let dragStartSlideX = 0              // 中断弹簧回位时，接上当前可视位移
let dragLockedDirection = ''        // 一次手势内锁定方向，避免来回滑动反复重建预览页
let rafId = null
let pendingDx = 0
let pendingDy = 0
let commitTimer = null
let resetTimer = null
let slideTimer = null
let swipeCommitPending = false       // 提交引起的 item 变化，切换到新页后静默归位

// 相邻页预览取壁纸数据（base64 占位图 + 标题 + 日期），无需加载高清图
const peekItem = computed(() => {
  if (!peekDir.value) return null
  const index = currentIndex.value + (peekDir.value === 'next' ? 1 : -1)
  return props.items[index] || null
})

/*
 * 预览页图片源：优先用预取缓存里已解码的高清图，否则退回 base64。
 * cacheVersion 在缓存落地时自增，让预览立刻从模糊占位升级为清晰图，
 * 这样提交归位时当前页与预览页显示的是同一张、同一种边框。
 * highResCache 声明在下方缓存区，computed 的 getter 延迟求值，引用安全。
 */
const peekImageUrl = computed(() => {
  void cacheVersion.value
  const item = peekItem.value
  if (!item) return ''
  return highResCache.get(item.date)?.url || item.base64 || ''
})

/*
 * 步距 = 当前页主视觉宽度 + 一点呼吸间距。
 * 横屏 / 桌面下主视觉几乎占满轨道，步距就是一整页，行为不变；
 * 竖屏设备边框只有 360px 宽，若仍按整页宽摆放相邻页，两页中间会空出
 * 半屏，滑动时完全接不上。用真实主视觉宽度才能让两页始终紧邻。
 */
function measureTrack() {
  const el = viewerTrackRef.value
  trackWidth = el?.clientWidth || window.innerWidth || 1
  const monitor = viewerContentRef.value?.querySelector?.('.viewer-monitor')
  const visualWidth = monitor?.offsetWidth || trackWidth
  const gap = Math.min(28, Math.max(16, trackWidth * 0.03))
  stepWidth = Math.min(trackWidth, visualWidth + gap)
}

/*
 * 跟手阶段只写 transform，且只写平移。
 *
 * 不要再逐帧改 opacity / scale：.viewer-content 是覆盖整屏的大图层，
 * 一旦变成半透明，WebView 每帧都要把它和下面的柔光 / 玻璃 / 遮罩层重新混合，
 * 在 Android WebView 上表现为手指按住左右滑动时持续闪屏。
 * 纯 translate3d 走合成层，不触发重排、重绘与层混合，是最稳的做法。
 *
 * 也不用继承型 CSS 自定义变量：改祖先上的变量会让整棵子树逐帧重算样式。
 */
function writeTrackVars(x) {
  const track = viewerTrackRef.value
  const cur = viewerContentRef.value
  const peek = viewerPeekRef.value

  if (track) {
    track.style.transform = `translate3d(${x}px, 0, 0)`
  }

  if (cur) {
    // 清掉历史遗留的 inline opacity / scale，让 CSS 默认值接管
    if (cur.style.opacity) cur.style.removeProperty('opacity')
    if (cur.style.transform && cur.style.transform !== 'none') {
      cur.style.removeProperty('transform')
    }
  }

  if (peek) {
    // 用 px 步距而不是 translateX(100%)：竖屏下相邻页要贴着当前页进入
    const offset = peekDir.value === 'prev' ? -stepWidth : stepWidth
    peek.style.transform = `translate3d(${offset}px, 0, 0)`
    if (peek.style.opacity) peek.style.removeProperty('opacity')
  }
}

// 读取轨道当前真实位移（动画中间态），用于手势中断时无缝接手
function currentTrackX() {
  const el = viewerTrackRef.value
  if (!el) return 0
  try {
    const transform = window.getComputedStyle(el).transform
    if (!transform || transform === 'none') return 0
    return new DOMMatrixReadOnly(transform).m41 || 0
  } catch {
    return 0
  }
}

function clearSlideTimers() {
  if (commitTimer) { clearTimeout(commitTimer); commitTimer = null }
  if (resetTimer) { clearTimeout(resetTimer); resetTimer = null }
}

function cancelDragFrame() {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null }
}

/*
 * Vue 更新 class 要等微任务，紧跟其后的写样式可能仍被上一状态的
 * transition 接管。跟手 / 归位时用 inline transition 强制关掉或交还 CSS。
 */
function setInstantTransition(on) {
  const els = [viewerTrackRef.value, viewerContentRef.value, viewerPeekRef.value]
  for (const el of els) {
    if (el) el.style.transition = on ? 'none' : ''
  }
}

/*
 * v-if 移除 peek 是 Vue 异步 patch，比 peekDir 置空晚一拍。
 * 这一拍里 peek 仍留在 DOM 且完全不透明，竖屏下会露出半屏残影，
 * 下一帧突然消失就是「滑完之后闪一下」。先同步藏掉再交给 Vue 移除。
 */
function hidePeek() {
  const peek = viewerPeekRef.value
  if (!peek) return

  peek.style.visibility = 'hidden'
  peek.style.opacity = '0'
}

function resetSlide() {
  clearSlideTimers()
  cancelDragFrame()
  dragLockedDirection = ''
  slideAnimating.value = false
  swipeDragging.value = false
  hidePeek()
  peekDir.value = ''
  viewerTrackRef.value?.style.removeProperty('--peek-offset')
  setInstantTransition(true)

  /*
   * 关键：归位必须等 Vue 把 item 换成新页、把 peek 移除之后再做。
   * 这个 watch 是 pre-flush，此刻 props.item 已是新页，但 <img> / 占位图 /
   * 标题等 DOM 还没 patch；若同步归位，中心会先闪过旧页内容再变成新页。
   */
  void nextTick(() => {
    writeTrackVars(0)
    requestAnimationFrame(() => setInstantTransition(false))
  })
}

/* rAF 中真正应用一帧的位移；方向变化才动响应式状态 */
function applyDrag(dx, dy) {
  // 横向未占主导时完全不接管，纵向滚动交给 viewer-scroll
  if (Math.abs(dx) <= Math.abs(dy)) return

  if (!swipeDragging.value) swipeDragging.value = true

  /*
   * 方向一旦确定就在本次手势内锁定。
   * 否则手指左右来回移动时 peekDir 会在 next / prev / '' 之间反复跳，
   * .viewer-peek 的 v-if 与 base64 图片被反复创建和解码，看起来就是闪屏。
   */
  const direction =
    dragLockedDirection || (dx < 0 ? 'next' : 'prev')
  const canSwitch = direction === 'next' ? hasNext.value : hasPrevious.value

  if (!canSwitch) {
    if (peekDir.value !== '') {
      hidePeek()
      peekDir.value = ''
    }
    writeTrackVars(dragStartSlideX + dx * 0.22)
    return
  }

  dragLockedDirection = direction

  if (peekDir.value !== direction) {
    peekDir.value = direction
    // Vue 可能复用了上一次的 peek 元素（v-if 未真正销毁），
    // 此时要撤销 hidePeek 留下的 visibility: hidden
    viewerPeekRef.value?.style.removeProperty('visibility')
    // 方向一确定就开始预取目标页高清图，300ms 提交动画结束时通常已就绪
    prefetchHighRes(peekItem.value)
    // peek 元素首帧由 CSS 定位，这里同步步距，避免第一帧落在整页宽之外
    viewerTrackRef.value?.style.setProperty(
      '--peek-offset',
      `${direction === 'prev' ? -stepWidth : stepWidth}px`
    )
  }
  const x = dragStartSlideX + dx
  writeTrackVars(x)
}

const viewerSwipeHandlers = createSwipeHandlers({
  threshold: 46,
  verticalRatio: 1.4,
  ignoreEdgeStart: true,
  maxDuration: 2400,
  // 提交动画期间不接收新手势（避免重复切换）；弹簧回位可以被新滑动中断
  enabled: () =>
    props.visible &&
    !guideVisible.value &&
    !wallpaperTargetDialogVisible.value &&
    !commitTimer,
  /*
   * 壁纸图片区是「移动/调整壁纸显示区域」的专属手势区，不参与左右切换。
   * 只在 App 设备边框模式下忽略图片区（此时 deviceDragHandlers 负责拖动焦点）；
   * 浏览器里图片区仍可滑动切换。
   */
  shouldIgnore: event =>
    showDeviceFrame.value &&
    Boolean(event.target?.closest?.('.viewer-image-wrapper')),
  onDragStart() {
    clearSlideTimers()
    cancelDragFrame()
    dragLockedDirection = ''
    measureTrack()
    viewerTrackRef.value?.style.setProperty('--peek-offset', `${stepWidth}px`)
    // 中断未完成的弹簧回位时，从当前可视位移接着走，避免跳帧
    dragStartSlideX = slideAnimating.value ? currentTrackX() : 0
    peekDir.value = ''
    slideAnimating.value = false
    // 跟手全程无过渡；交还 CSS transition 在 onDragEnd 里做
    setInstantTransition(true)
    writeTrackVars(dragStartSlideX)
  },
  onDragMove(dx, dy) {
    pendingDx = dx
    pendingDy = dy
    if (rafId !== null) return
    rafId = requestAnimationFrame(() => {
      rafId = null
      applyDrag(pendingDx, pendingDy)
    })
  },
  onDragEnd(dx, dy, event, details) {
    cancelDragFrame()
    setInstantTransition(false)
    swipeDragging.value = false
    const direction = peekDir.value

    // 先置为动画态（Vue 会在 nextTick 更新 class），再改变量，
    // 保证这一帧走的是 CSS transition 而不是瞬间跳变。
    slideAnimating.value = true
    const settle = () => writeTrackVars(0)

    if (!direction || !peekItem.value) {
      // 无相邻页 / 纯纵向：弹簧回位
      void nextTick(settle)
      resetTimer = window.setTimeout(() => {
        slideAnimating.value = false
        hidePeek()
        peekDir.value = ''
        resetTimer = null
      }, 300)
      return
    }

    const velocity = Math.abs(dx) / Math.max(details?.duration || 300, 1)
    const shouldCommit =
      Math.abs(dx) > stepWidth * 0.28 ||
      (velocity > 0.45 && Math.abs(dx) > 36)

    if (shouldCommit) {
      const targetIndex =
        currentIndex.value + (direction === 'next' ? 1 : -1)
      const target = props.items[targetIndex]
      prefetchHighRes(target)

      // 惯性滑向目标页：步距与 peek 一致，新页正好落在当前页的位置
      const targetX = direction === 'next' ? -stepWidth : stepWidth
      void nextTick(() => writeTrackVars(targetX))
      commitTimer = window.setTimeout(() => {
        commitTimer = null
        if (!target) {
          resetSlide()
          return
        }
        swipeCommitPending = true
        emit('change', target)
        // 兜底：父级若因故没有更新 item，不能把轨道留在屏幕外
        resetTimer = window.setTimeout(() => {
          resetTimer = null
          if (!swipeCommitPending) return
          swipeCommitPending = false
          resetSlide()
        }, 600)
      }, 300)
    } else {
      // 未达阈值：弹簧回位
      void nextTick(settle)
      resetTimer = window.setTimeout(() => {
        slideAnimating.value = false
        hidePeek()
        peekDir.value = ''
        resetTimer = null
      }, 300)
    }
  }
})

const viewerRootStyle = computed(() => ({ ...viewerStyle.value }))

watch(
  () => props.item?.date,
  (date, previousDate) => {
    if (!date || !previousDate || date === previousDate) return

    // 滑动提交引起的切换：item 已更新为新页，静默归位（无入场动画），
    // 视觉上新页正好停在 peek 的位置，衔接自然。
    if (swipeCommitPending) {
      swipeCommitPending = false
      resetSlide()
      return
    }

    // 按钮 / 键盘切换：保留短促的入场动画
    if (slideAnimating.value) resetSlide()
    const nextIndex = props.items.findIndex(item => item.date === date)
    const previousIndex = props.items.findIndex(item => item.date === previousDate)
    slideDirection.value = nextIndex > previousIndex ? 'next' : 'prev'

    if (slideTimer) clearTimeout(slideTimer)
    slideTimer = window.setTimeout(() => {
      slideDirection.value = ''
      slideTimer = null
    }, 280)
  }
)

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
  createDragHandlers,
  scheduleCoverLayout
} = useDeviceFrame(props)

const deviceDragHandlers = createDragHandlers()

/*
 * 高清图是否已经加载完成
 */
const highResLoaded = ref(false)

/*
 * 新页高清图还没就绪时临时隐藏高清层，露出新页的 base64 占位图。
 * 元素保留在 DOM 里，就绪后瞬时恢复，不重播淡入动画、不露出旧页图。
 */
const highResVisible = ref(true)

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

// 引导安装后需要沿用用户刚刚选择的位置与显示器
const pendingWallpaperTarget = ref('home')
const pendingWallpaperMonitor = ref(undefined)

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
function handleWallpaperTarget(target, monitor) {
  if (isAndroidApp()) {
    applyAndroidWallpaper(target)
    return
  }

  applyDesktopWallpaperTarget(target, monitor)
}

async function applyDesktopWallpaperTarget(target, monitor) {
  if (wallpaperChecking.value) {
    return
  }

  pendingWallpaperTarget.value = target
  pendingWallpaperMonitor.value = monitor
  closeTargetDialog(false)
  wallpaperChecking.value = true

  try {
    const result = await applyWallpaperWithDetection(
      props.item,
      target,
      monitor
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
    pendingWallpaperTarget.value,
    pendingWallpaperMonitor.value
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
 * 颜色占比圆环：把 108 个 HSV 区域按 12 个色相聚合，
 * 每段弧长 = 该色相的像素占比，颜色用该色相区间的代表色，
 * 保证圆环颜色与「红 / 橙 / 青…」名称一一对应。
 */
const WHEEL_CENTER = 60
const WHEEL_RADIUS = 45

/* HSL 代表色转 HEX，供圆环点击复制色值 */
function hslToHex(h, s, l) {
  s /= 100
  l /= 100

  const k = n => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const channel = n =>
    Math.round(
      255 *
      (
        l -
        a *
        Math.max(
          -1,
          Math.min(k(n) - 3, 9 - k(n), 1)
        )
      )
    )

  return (
    '#' +
    [channel(0), channel(8), channel(4)]
      .map(value =>
        value
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()
  )
}

function wheelPoint(angleDeg) {
  const rad =
    (angleDeg - 90) *
    Math.PI /
    180

  return {
    x:
      WHEEL_CENTER +
      WHEEL_RADIUS *
        Math.cos(rad),
    y:
      WHEEL_CENTER +
      WHEEL_RADIUS *
        Math.sin(rad)
  }
}

function describeWheelArc(
  startAngle,
  endAngle
) {
  const sweep = Math.min(
    endAngle - startAngle,
    359.5
  )
  const gap =
    sweep > 1 ? 0.35 : 0

  const start =
    wheelPoint(startAngle)
  const end =
    wheelPoint(
      startAngle + sweep - gap
    )
  const largeArc =
    sweep > 180 ? 1 : 0

  return (
    `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} ` +
    `A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${largeArc} 1 ` +
    `${end.x.toFixed(3)} ${end.y.toFixed(3)}`
  )
}

const colorWheelSegments = computed(() => {
  const cells = histogramCells.value

  if (!cells.length) {
    return []
  }

  const totals = Array(12).fill(0)

  for (const cell of cells) {
    const hueIndex = HISTOGRAM_HUES.findIndex(
      hue => hue.name === cell.hueName
    )

    if (hueIndex >= 0) {
      totals[hueIndex] += cell.weight
    }
  }

  const total = totals.reduce(
    (sum, value) => sum + value,
    0
  )

  if (total <= 0) {
    return []
  }

  const segments = []

  for (let hue = 0; hue < 12; hue += 1) {
    const weight = totals[hue]

    if (weight <= 0) {
      continue
    }

    const percent = weight / total * 100

    segments.push({
      name: HISTOGRAM_HUES[hue].name,
      percentage: percent.toFixed(1),
      percent,
      color: `hsl(${hue * 30 + 15} 58% 58%)`,
      hex: hslToHex(hue * 30 + 15, 58, 58)
    })
  }

  /*
   * 极小占比段给一个最小可视弧度，剩余角度按比例分给大段，
   * 保证每个色相都能被鼠标稳定指向；中心与提示仍显示真实占比。
   */
  const MIN_ARC_DEG = 6
  const rawAngles = segments.map(
    segment => segment.percent / 100 * 360
  )
  const isSmall = rawAngles.map(
    angle => angle < MIN_ARC_DEG
  )
  const smallCount = isSmall.filter(Boolean).length
  const freeAngle = rawAngles.reduce(
    (sum, angle, index) =>
      isSmall[index] ? sum : sum + angle,
    0
  )
  const freeScale =
    freeAngle > 0
      ? (360 - smallCount * MIN_ARC_DEG) /
        freeAngle
      : 1

  let startAngle = 0

  segments.forEach((segment, index) => {
    const angle = isSmall[index]
      ? MIN_ARC_DEG
      : rawAngles[index] * freeScale

    segment.path = describeWheelArc(
      startAngle,
      startAngle + angle
    )

    startAngle += angle
  })

  return segments
})

const activeWheelSegment = shallowRef(null)

/*
 * 触屏设备（微信 X5 / Android WebView 等）上，给 SVG <path> 加 tabindex="0"
 * 会让点击后的原生焦点高亮渲染成一根带白边的橙色竖条，同时 @focus 会让
 * 中心占比文案一直粘住。触屏端去掉可聚焦能力，改用点击切换高亮；
 * 桌面端保留 hover / 键盘焦点交互。
 */
const isCoarsePointer =
  typeof window !== 'undefined' &&
  window.matchMedia?.(
    '(hover: none), (pointer: coarse)'
  ).matches === true

function onWheelSegmentEnter(segment) {
  if (isCoarsePointer) return
  activeWheelSegment.value = segment
}

function onWheelSegmentLeave() {
  if (isCoarsePointer) return
  activeWheelSegment.value = null
}

/*
 * 桌面端：悬停预览占比，单击直接复制色值；
 * 移动端：首次点击高亮并显示占比，再次点击同一段才复制色值。
 */
const copiedWheelSegment = shallowRef(null)

function onWheelSegmentClick(segment) {
  if (isCoarsePointer) {
    if (activeWheelSegment.value === segment) {
      copyWheelColor(segment)
    } else {
      activeWheelSegment.value = segment
      copiedWheelSegment.value = null
    }

    return
  }

  activeWheelSegment.value = segment
  copyWheelColor(segment)
}

async function copyWheelColor(segment) {
  const success = await copyColor(segment.hex)

  if (!success) {
    return
  }

  copiedWheelSegment.value = segment

  setTimeout(() => {
    if (copiedWheelSegment.value === segment) {
      copiedWheelSegment.value = null
    }
  }, 1800)
}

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

/* 版权行拆分为「地点 / 说明」与「作者署名」，便于分别排版 */
const copyrightParts = computed(() => {
  const text = props.item?.copyright || ''
  const match =
    text.match(/^(.*?)\s*[（(]([^()]*)[）)]\s*$/)

  if (!match) {
    return {
      place: '',
      credit: text
    }
  }

  return {
    place: match[1].trim(),
    credit: match[2].trim()
  }
})

const hasAiStory = computed(() => {
  const story = props.item?.aiStory?.story
  return typeof story === 'string' && story.trim().length > 0
})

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
 * 多主色调氛围背景
 *
 * 只产出 4 个纯色，位置 / 柔化 / 混合全部交给 CSS 固定。
 * 关键：background-color 是 CSS 可插值属性，切图时浏览器能从旧色平滑
 * 过渡到新色，也就是「背景变化的过渡动画」。以前那串 radial-gradient
 * 字符串无法插值，只能整屏替换，需要靠双层 opacity 交叉淡入补救 ——
 * 触屏 WebView 上两块 oversized 半透明层逐帧合成会掉帧 / 闪，而原项目
 * 在触屏端本来就写着 transition: none !important，正是为了避开它。
 *
 * 色斑数量恒定为 4，元素不会被 v-for 重建，transition 才有稳定的前后状态；
 * 也不需要 nextTick / rAF 去对齐换页帧。
 * =========================================================
 */
const colorBgBlobs = computed(() => {
  const colors = colorPalette.value

  // 取色数据缺失时给透明色，DOM 结构保持不变
  if (!colors.length) {
    return ['transparent', 'transparent', 'transparent', 'transparent']
  }

  // 不足 4 个时循环补齐，避免色斑数量变化导致元素增删
  return Array.from(
    { length: 4 },
    (_, index) => colors[index % colors.length]
  )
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
 * =========================================================
 * 相邻页高清图预取缓存
 *
 * 左右切图闪屏的真正来源：item 一变就卸载当前高清图，重新走
 * XHR → Blob → Image 解码 → 淡入，中间必然出现占位图 / 转圈 / 淡入。
 * 这里提前把相邻页解码好，切图时直接换上已解码资源，
 * 全程不存在「无图」中间帧。
 * =========================================================
 */
const highResCache = new Map()      // date -> { url, objectUrl }
const prefetchingDates = new Set()
const prefetchRequests = new Set()
const HIGH_RES_CACHE_LIMIT = 5
let imageViewerDisposed = false

function isCachedObjectUrl(url) {
  if (!url) return false

  for (const entry of highResCache.values()) {
    if (entry.objectUrl === url) return true
  }

  return false
}

function canReleaseObjectUrl(url) {
  return (
    Boolean(url) &&
    url !== activeHighResObjectUrl &&
    url !== activeHighResUrl.value &&
    !isCachedObjectUrl(url)
  )
}

function putHighResCache(date, url, objectUrl) {
  if (!date || !url || imageViewerDisposed) return

  const previous = highResCache.get(date)

  highResCache.delete(date)
  highResCache.set(date, { url, objectUrl })

  // 让正在显示的预览页立刻换上这张已解码高清图
  cacheVersion.value += 1

  if (previous && canReleaseObjectUrl(previous.objectUrl)) {
    URL.revokeObjectURL(previous.objectUrl)
  }

  // 只保留最近几张；淘汰时绝不释放仍在显示的 Blob
  while (highResCache.size > HIGH_RES_CACHE_LIMIT) {
    const oldest = highResCache.keys().next().value
    const entry = highResCache.get(oldest)
    if (!entry) break

    highResCache.delete(oldest)

    if (canReleaseObjectUrl(entry.objectUrl)) {
      URL.revokeObjectURL(entry.objectUrl)
    }
  }
}

/*
 * 独立的预取请求：不占用 preloadRequest / loadToken，
 * 因此不会与当前页的正式加载互相取消。
 */
function prefetchHighRes(item) {
  const date = item?.date
  if (
    imageViewerDisposed ||
    !date ||
    highResCache.has(date) ||
    prefetchingDates.has(date)
  ) return

  const url = getHighResImageUrl(item)
  if (!url) return

  prefetchingDates.add(date)

  const xhr = new XMLHttpRequest()
  prefetchRequests.add(xhr)

  const done = () => {
    prefetchRequests.delete(xhr)
    prefetchingDates.delete(date)
  }

  xhr.open('GET', url, true)
  xhr.responseType = 'blob'

  xhr.onload = () => {
    done()

    if (imageViewerDisposed) return

    if (
      xhr.status < 200 ||
      xhr.status >= 300 ||
      !(xhr.response instanceof Blob) ||
      !xhr.response.size
    ) {
      return
    }

    const objectUrl = URL.createObjectURL(xhr.response)
    const image = new Image()

    image.onload = () => {
      if (imageViewerDisposed) {
        URL.revokeObjectURL(objectUrl)
        return
      }

      putHighResCache(date, objectUrl, objectUrl)
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
    }

    image.src = objectUrl
  }

  xhr.onerror = done
  xhr.onabort = done
  xhr.send()
}

function prefetchNeighbours() {
  const index = props.items.findIndex(
    entry => entry.date === props.item?.date
  )
  if (index < 0) return

  if (index + 1 < props.items.length) {
    prefetchHighRes(props.items[index + 1])
  }

  if (index - 1 >= 0) {
    prefetchHighRes(props.items[index - 1])
  }
}

function clearHighResCache() {
  imageViewerDisposed = true

  for (const xhr of prefetchRequests) {
    xhr.onload = null
    xhr.onerror = null
    xhr.onabort = null
    xhr.abort()
  }

  prefetchRequests.clear()
  prefetchingDates.clear()

  for (const entry of highResCache.values()) {
    if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl)
  }

  highResCache.clear()
}

/*
 * 释放当前显示的 Blob URL（仅当它不在缓存里被复用时）。
 * 切图过程中不调用它 —— 旧图要一直显示到新图解码完成。
 */
function revokeActiveHighResObjectUrl() {
  if (canReleaseObjectUrl(activeHighResObjectUrl)) {
    URL.revokeObjectURL(activeHighResObjectUrl)
  }

  activeHighResObjectUrl = ''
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

  /*
   * 已解码的新图直接替换 src：.viewer-high-res 元素始终存在，
   * 不会重新插入 DOM，也就不会重播 high-res-fade-in 淡入动画。
   */
  swapHighRes(url, objectUrl)

  imageLoading.value = false

  imageError.value = false

  imageProgress.value = 100

  if (imageDate) {
    putHighResCache(imageDate, url, objectUrl)
  }

  prefetchNeighbours()

  preloadImage = null
  preloadRequest = null
}

/*
 * 换掉当前高清图源，同时延后释放旧 Blob。
 * 旧 Blob 只有在不再显示、且没被缓存复用时才真正 revoke。
 */
function swapHighRes(url, objectUrl) {
  const previous = activeHighResObjectUrl

  activeHighResUrl.value = url

  activeHighResObjectUrl = objectUrl

  highResLoaded.value = true
  highResVisible.value = true

  /*
   * <img> 的 src 由 Vue 异步 patch，立即 revoke 旧 Blob 会让换页这一帧
   * 旧图先失效、露出占位图 / 黑底。等 DOM 更新完再释放。
   */
  if (previous && canReleaseObjectUrl(previous)) {
    void nextTick(() => {
      if (canReleaseObjectUrl(previous)) {
        URL.revokeObjectURL(previous)
      }
    })
  }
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

  /*
   * 静默后台加载失败时不清空画面：
   * 高清层若已被隐藏，就继续显示新页占位图，绝不跳回旧页图。
   */
  if (highResLoaded.value && activeHighResUrl.value) {
    imageLoading.value = false
    preloadImage = null
    preloadRequest = null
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

  /*
   * 取消上一次请求（预取请求是独立的，不受影响）
   */
  cancelImageLoading()

  copiedColor.value = ''
  activeWheelSegment.value = null
  copiedWheelSegment.value = null

  imageError.value = false
  imageProgress.value = 0
  imageProgressAvailable.value = false
  triedMirror = false

  const date = props.item?.date
  const cached = date ? highResCache.get(date) : null
  const hasVisibleImage =
    highResLoaded.value && Boolean(activeHighResUrl.value)

  /*
   * 预取命中：同一帧换上已解码图，元素不重建，
   * 没有转圈、没有淡入、没有任何中间帧。
   */
  if (cached) {
    swapHighRes(cached.url, cached.objectUrl)
    imageLoading.value = false
    imageProgress.value = 100
    prefetchNeighbours()
    return
  }

  /*
   * 已有高清图在显示、但新页还没预取好：静默在后台加载。
   * 不能保留旧页高清图 —— 滑过来看到的是新页，一旦中心跳回旧图就是闪一下。
   * 这里隐藏高清层露出新页占位图（与预览页一致），新图就绪后瞬时恢复。
   * 不看 imageLoading，因此切图时不会闪出「正在加载高清壁纸」转圈层。
   */
  if (hasVisibleImage) {
    highResVisible.value = false
    imageLoading.value = false

    if (highResImageUrl.value) {
      loadUrl(highResImageUrl.value)
    }

    prefetchNeighbours()
    return
  }

  /*
   * 首次打开（没有可显示的图）：才允许进入 loading 态与淡入动画。
   */
  revokeActiveHighResObjectUrl()

  highResLoaded.value = false
  highResVisible.value = true
  imageLoading.value = false
  activeHighResUrl.value = ''

  if (!highResImageUrl.value) {
    return
  }

  imageLoading.value = true

  loadUrl(highResImageUrl.value)

  prefetchNeighbours()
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
    return false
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

    return true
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

    return true
  } catch (error) {
    console.error(
      '复制颜色失败:',
      error
    )

    return false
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

  clearHighResCache()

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

  if (slideTimer) {
    clearTimeout(slideTimer)
    slideTimer = null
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
 * 查看器入场 / 退场动画
 *
 * 与 AI 视界弹窗同一病根：这组 opacity 过渡加在查看器根元素 (.viewer) 本体，
 * 淡入的每一帧整个遮罩都是半透明的，底层首页会透出来 —— 触屏端为性能禁用了
 * backdrop-filter 的 blur，清晰首页就暴露成「点图片闪一下」。桌面端有 blur
 * 兜底所以不闪。硬改背景色无效：opacity<1 时任何颜色都半透明。
 *
 * 根治：动画只在非触屏设备声明，触屏端源码里根本没有过渡类，查看器瞬间到位、
 * 不产生任何半透明中间帧；桌面端动画完全不变。不在全局用 !important 压制。
 * ========================================================= */

/* 查看器整体背景淡入淡出 */
html:not(.is-touch-device) .viewer-transition-enter-active,
html:not(.is-touch-device) .viewer-transition-leave-active {
  transition: opacity 0.32s ease;
}

html:not(.is-touch-device) .viewer-transition-enter-from,
html:not(.is-touch-device) .viewer-transition-leave-to {
  opacity: 0;
}

html:not(.is-touch-device) .viewer-transition-enter-to,
html:not(.is-touch-device) .viewer-transition-leave-from {
  opacity: 1;
}

/* 氛围背景动画 */
html:not(.is-touch-device) .viewer-transition-enter-active .viewer-color-bg,
html:not(.is-touch-device) .viewer-transition-leave-active .viewer-color-bg {
  transition: opacity 0.45s ease;
}

html:not(.is-touch-device) .viewer-transition-enter-from .viewer-color-bg,
html:not(.is-touch-device) .viewer-transition-leave-to .viewer-color-bg {
  opacity: 0;
}

/* 显示器主体动画 */
html:not(.is-touch-device) .viewer-transition-enter-active .viewer-monitor,
html:not(.is-touch-device) .viewer-transition-leave-active .viewer-monitor {
  transition:
    opacity 0.45s ease,
    transform 0.45s cubic-bezier(.22, 1, .36, 1);
}

html:not(.is-touch-device) .viewer-transition-enter-from .viewer-monitor,
html:not(.is-touch-device) .viewer-transition-leave-to .viewer-monitor {
  opacity: 0;

  transform:
    translateY(24px)
    scale(0.97);
}

html:not(.is-touch-device) .viewer-transition-enter-to .viewer-monitor,
html:not(.is-touch-device) .viewer-transition-leave-from .viewer-monitor {
  opacity: 1;

  transform:
    translateY(0)
    scale(1);
}

/* 关闭按钮、左右切换按钮 */
html:not(.is-touch-device) .viewer-transition-enter-active .viewer-close,
html:not(.is-touch-device) .viewer-transition-leave-active .viewer-close,
html:not(.is-touch-device) .viewer-transition-enter-active .viewer-nav,
html:not(.is-touch-device) .viewer-transition-leave-active .viewer-nav {
  transition: opacity 0.3s ease;
}

html:not(.is-touch-device) .viewer-transition-enter-from .viewer-close,
html:not(.is-touch-device) .viewer-transition-leave-to .viewer-close,
html:not(.is-touch-device) .viewer-transition-enter-from .viewer-nav,
html:not(.is-touch-device) .viewer-transition-leave-to .viewer-nav {
  opacity: 0;
}

html:not(.is-touch-device) .viewer-transition-enter-to .viewer-close,
html:not(.is-touch-device) .viewer-transition-leave-from .viewer-close,
html:not(.is-touch-device) .viewer-transition-enter-to .viewer-nav,
html:not(.is-touch-device) .viewer-transition-leave-from .viewer-nav {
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
}

/*
 * 4 个柔光色斑：位置、尺寸与柔化蒙版都固定不变，只有 backgroundColor
 * 随壁纸变化。纯色能被 CSS 插值，过渡可在合成线程完成；单层 + 小色块，
 * 不需要两层全屏半透明交叉淡入（触屏 WebView 逐帧合成会掉帧 / 闪）。
 */
.viewer-color-blob {
  position: absolute;

  width: 62%;
  height: 62%;

  border-radius: 50%;

  /* 触屏端 filter:none，靠这层蒙版保证边缘仍是柔光而不是硬色块 */
  -webkit-mask-image: radial-gradient(
    circle at center,
    rgba(0, 0, 0, 0.75) 0%,
    rgba(0, 0, 0, 0.3) 42%,
    transparent 72%
  );
  mask-image: radial-gradient(
    circle at center,
    rgba(0, 0, 0, 0.75) 0%,
    rgba(0, 0, 0, 0.3) 42%,
    transparent 72%
  );

  /* 与原渐变 rgba(color, .62) × 整层 .72 的观感对齐 */
  opacity: 0.62;

  /* 背景变化的过渡动画：只插值颜色，不产生全屏半透明中间帧 */
  transition: background-color 0.6s ease;
}

.viewer-color-blob:nth-child(1) {
  left: -6%;
  top: -10%;
}

.viewer-color-blob:nth-child(2) {
  right: -8%;
  top: -6%;
}

.viewer-color-blob:nth-child(3) {
  right: -4%;
  bottom: -10%;
}

.viewer-color-blob:nth-child(4) {
  left: -8%;
  bottom: -6%;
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

  /* 纵向交给原生滚动，横向手势交给查看器的跟手轨道，避免浏览器抢手势导致掉帧 */
  touch-action: pan-y;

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
  width: 6px;
}

.viewer-scroll::-webkit-scrollbar-track,
.viewer-scroll::-webkit-scrollbar-track-piece,
.viewer-scroll::-webkit-scrollbar-button {
  background: transparent;
  border: 0;
}

.viewer-scroll::-webkit-scrollbar-button {
  display: none;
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

  transform: scale(1);
  opacity: 1;
}

/* ---------------------------------------------------------
 * 双页跟手轨道
 *
 * .viewer-track 整体横向平移，当前页与相邻页一起实时跟随手指；
 * 两页各自做轻微缩放 / 透明度变化形成空间层次。
 * 手指按住（is-swiping）时没有任何过渡；松手后（is-slide-animating）
 * 才开启惯性 / 弹簧过渡，避免跟手出现延迟。
 * --------------------------------------------------------- */
.viewer-track {
  position: relative;
  width: 100%;
  /* 明确高度，让内部 .viewer-content 的 min-height:100% 与原来一致 */
  height: 100%;
  min-height: 100%;
  transform: translate3d(0, 0, 0);
  will-change: transform;
}

.viewer.is-slide-animating .viewer-track {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 只过渡 transform：opacity 过渡会让 WebView 为整屏内容层建立混合层 */
.viewer.is-slide-animating .viewer-content,
.viewer.is-slide-animating .viewer-peek {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

/*
 * 跟手滑动期间：预提升内容层到合成层，让整页位移稳定跑到屏幕刷新率。
 *
 * 注意：不要在这里「临时关掉」氛围背景的 filter 或玻璃层的 display。
 * 曾经这么做过，松手瞬间从 blur(46px)/none 之间来回切，会让 WebView
 * 重算整块大尺寸模糊层并重建合成层，表现为左右切图时全屏闪一下。
 * 触屏端的背景降级统一放在文件末尾的触屏媒体查询里常驻生效，
 * 滑动开始 / 结束前后画面完全一致，不产生任何状态切换。
 */
html:not(.is-touch-device) .viewer.is-swiping .viewer-content,
html:not(.is-touch-device) .viewer.is-swiping .viewer-peek {
  will-change: transform;
}

/* 相邻页预览：绝对定位在轨道内，靠 translateX 放到当前页右侧 / 左侧 */
.viewer-peek {
  position: absolute;
  top: 0;
  left: 0;

  width: 100%;
  min-height: 100%;

  box-sizing: border-box;
  padding: 0 0 56px;

  display: flex;
  flex-direction: column;
  align-items: center;
  /* 当前页内容从轨道顶部开始，peek 必须同样顶对齐，竖屏下两页才在同一水平线 */
  justify-content: flex-start;
  /* 不加 gap：内部 .viewer-monitor 自带 margin-bottom，与当前页间距一致 */

  pointer-events: none;
  /* 与 JS 写入的 inline transform 保持同一形态，避免首帧跳变 */
  transform: translate3d(var(--peek-offset, 100%), 0, 0);
  opacity: 1;
}

/*
 * 预览页不再有自己的一套「简化预览框」样式，直接复用 .viewer-monitor /
 * .viewer-monitor-bezel / .viewer-image-wrapper，配合 frameClass + frameStyle。
 * 这样两页的机身、圆角、屏幕比例、阴影完全一致，提交归位时没有画面替换。
 */

.viewer-peek-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0 20px;
  color: rgba(255, 255, 255, 0.86);
  text-align: center;
}

.viewer-peek-copy time {
  font-size: 11px;
  letter-spacing: 0.08em;
  opacity: 0.65;
}

.viewer-peek-copy strong {
  font-size: 15px;
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .viewer.is-slide-animating .viewer-track,
  .viewer.is-slide-animating .viewer-content,
  .viewer.is-slide-animating .viewer-peek {
    transition-duration: 0.01ms;
  }
}

/* 滑动 / 按钮 / 方向键切换后的短促入场，方向由日期顺序决定 */
.viewer.is-slide-next .viewer-monitor {
  animation: viewer-slide-next 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.viewer.is-slide-prev .viewer-monitor {
  animation: viewer-slide-prev 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes viewer-slide-next {
  from {
    opacity: 0.55;
    transform: translateX(38px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

@keyframes viewer-slide-prev {
  from {
    opacity: 0.55;
    transform: translateX(-38px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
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

/*
 * 切图后新页高清图尚未解码：只隐藏这一层，让下面的新页占位图接上，
 * 与滑过来的预览页画面一致；恢复时元素不重建，因此不会重播淡入动画。
 */
.viewer-high-res.is-hidden {
  visibility: hidden;
  animation: none;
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

.viewer-meta::before {
  content: '';

  width: 6px;
  height: 6px;

  flex-shrink: 0;

  border-radius: 50%;

  background: var(--viewer-color);

  box-shadow: 0 0 10px var(--viewer-color);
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
    8px 0 0;

  font-size:
    clamp(22px, 2.6vw, 30px);

  font-weight: 700;

  line-height: 1.3;

  letter-spacing: -0.025em;
}

.viewer-info h2::after {
  content: '';

  display: block;

  width: 40px;
  height: 3px;

  margin-top: 10px;

  border-radius: 99px;

  background:
    linear-gradient(
      90deg,
      var(--viewer-color),
      transparent
    );
}


/* =========================================================
 * 色彩概览：左侧主色调 + 右侧颜色占比圆环
 * ========================================================= */

.viewer-palette {
  position: relative;

  display: grid;

  grid-template-columns:
    minmax(0, 1fr)
    minmax(0, 1fr);

  grid-template-rows:
    auto
    minmax(0, 1fr);

  align-items: center;

  column-gap: 28px;
  row-gap: 16px;

  width: 100%;

  margin-top: 18px;
  margin-bottom: 28px;
  padding: 18px 20px;

  box-sizing: border-box;

  border:
    1px solid
    rgba(255, 255, 255, 0.09);

  border-radius: 14px;

  background:
    rgba(255, 255, 255, 0.045);

  backdrop-filter:
    blur(12px);

  -webkit-backdrop-filter:
    blur(12px);
}

/* 对半分隔线 */
.viewer-palette::before {
  content: '';

  position: absolute;

  top: 16px;
  bottom: 16px;
  left: 50%;

  width: 1px;

  background:
    rgba(255, 255, 255, 0.08);
}

.viewer-section-title {
  color:
    rgba(255, 255, 255, 0.78);

  font-size: 12px;

  font-weight: 600;

  line-height: 1.2;

  text-align: center;
}

.viewer-palette-colors-title {
  grid-column: 1;
  grid-row: 1;
}

.viewer-palette-wheel-title {
  grid-column: 2;
  grid-row: 1;
}

.viewer-palette-colors-body {
  position: relative;

  grid-column: 1;
  grid-row: 2;

  display: flex;

  flex-direction: column;

  align-items: center;

  min-width: 0;

  box-sizing: border-box;
}

.viewer-palette-wheel-body {
  position: relative;

  grid-column: 2;
  grid-row: 2;

  display: flex;

  flex-direction: column;

  align-items: center;

  min-width: 0;

  box-sizing: border-box;
}

.viewer-palette-hint {
  margin-bottom: 6px;

  color:
    rgba(255, 255, 255, 0.42);

  font-size: 10px;

  letter-spacing: 0.02em;

  text-align: center;

  white-space: nowrap;
}

.viewer-color-list {
  display: grid;

  grid-template-columns:
    repeat(3, minmax(0, 1fr));

  width: 100%;

  gap: 8px;
}


/* =========================================================
 * 主色调按钮
 * ========================================================= */

.viewer-color {
  display: inline-flex;

  align-items: center;

  gap: 6px;

  width: 100%;

  min-width: 0;

  min-height: 46px;

  padding:
    7px 11px;

  box-sizing: border-box;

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
  width: 22px;

  height: 22px;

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
  min-width: 0;

  overflow: hidden;

  text-overflow: ellipsis;

  white-space: nowrap;

  font-family: monospace;

  font-size: 11px;

  font-weight: 600;

  letter-spacing: 0.02em;
}


/* =========================================================
 * 复制提示：默认隐藏，复制成功后显示 ✓
 * ========================================================= */

.color-copy {
  display: none;

  flex-shrink: 0;

  margin-left: auto;

  color:
    rgba(255, 255, 255, 0.9);

  font-size: 11px;
}

.viewer-color.copied .color-copy {
  display: inline;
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
 * 颜色占比圆环
 * ========================================================= */

.color-wheel {
  position: relative;

  width: 188px;
  height: 188px;

  margin: 0 auto;
}

.color-wheel-svg {
  display: block;

  width: 100%;
  height: 100%;
}

.color-wheel-inner {
  fill:
    rgba(255, 255, 255, 0.025);

  stroke:
    rgba(255, 255, 255, 0.07);

  stroke-width: 1;
}

.color-wheel-track {
  stroke:
    rgba(255, 255, 255, 0.08);
}

.color-wheel-arc {
  cursor: pointer;

  transition:
    stroke-width 0.2s ease,
    opacity 0.2s ease;
}

.color-wheel:hover .color-wheel-arc:not(.active) {
  opacity: 0.62;
}

.color-wheel-arc.active {
  filter:
    drop-shadow(
      0 0 6px
      rgba(255, 255, 255, 0.28)
    );
}

.color-wheel-hit {
  cursor: pointer;

  pointer-events: stroke;

  -webkit-tap-highlight-color:
    transparent;
  outline: none;
}

.color-wheel-hit:focus,
.color-wheel-hit:focus-visible {
  outline: none;
}

.color-wheel-center {
  position: absolute;

  inset: 0;

  display: flex;

  flex-direction: column;

  align-items: center;

  justify-content: center;

  gap: 2px;

  pointer-events: none;

  opacity: 0;

  transition:
    opacity 0.18s ease;
}

.color-wheel-center:has(strong) {
  opacity: 1;
}

.color-wheel-center-name {
  color:
    rgba(255, 255, 255, 0.52);

  font-size: 11px;

  letter-spacing: 0.04em;
}

.color-wheel-center strong {
  color:
    rgba(255, 255, 255, 0.94);

  font-size: 22px;

  font-weight: 600;

  letter-spacing: -0.02em;

  font-variant-numeric: tabular-nums;

  line-height: 1.1;
}

.color-wheel-center-copied {
  margin-top: 2px;

  color:
    rgba(140, 230, 165, 0.92);

  font-family: monospace;

  font-size: 10px;

  font-weight: 600;

  letter-spacing: 0.02em;
}



/* =========================================================
 * 移动端
 * ========================================================= */

@media (max-width: 700px) {

  /* 色彩概览改为上下排列，避免圆环挤压色值列表 */
  .viewer-palette {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
  }

  /* 纵向排列时不需要对半分隔线 */
  .viewer-palette::before {
    display: none;
  }

  .viewer-palette-colors-body,
  .viewer-palette-wheel-body {
    align-self: center;
    width: 100%;
  }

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

  .viewer-copyright,
  .viewer-description-text {
    font-size: 12px;
  }

  .viewer-description {
    padding: 10px 12px;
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

  .viewer-color {
    gap: 5px;
    padding: 6px 7px;
  }

  /* 颜色占比圆环 */
  .color-wheel {
    width: 148px;
    height: 148px;
  }
}

/* 版权 / 作者署名 */
.viewer-copyright {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;

  margin: 12px 0 0;

  font-size: 12px;
  line-height: 1.6;
}

.viewer-copyright-place {
  color: rgba(255, 255, 255, 0.58);
  letter-spacing: 0.01em;
}

.viewer-copyright-credit {
  padding: 2px 9px;

  border:
    1px solid
    color-mix(
      in srgb,
      var(--viewer-color) 42%,
      transparent
    );

  border-radius: 99px;

  color: rgba(255, 255, 255, 0.86);

  background:
    color-mix(
      in srgb,
      var(--viewer-color) 14%,
      transparent
    );

  font-size: 11px;
  letter-spacing: 0.02em;
}


/* 图片描述：通栏编辑式引文块，与下方色彩卡片左右对齐 */
.viewer-description {
  margin-top: 14px;
  padding: 12px 16px;

  border-left: 2px solid var(--viewer-color);
  border-radius: 0 10px 10px 0;

  background:
    linear-gradient(
      90deg,
      color-mix(
        in srgb,
        var(--viewer-color) 12%,
        transparent
      ),
      rgba(255, 255, 255, 0.035) 55%,
      transparent
    );
}

.viewer-description-text {
  margin: 0;

  color: rgba(255, 255, 255, 0.8);

  font-size: 13px;

  letter-spacing: 0.01em;

  line-height: 1.85;

  overflow-wrap: anywhere;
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

  .viewer-content {
    transition: none;
  }

  /* 减少动效时背景也直接换色，不做颜色插值 */
  .viewer-color-blob {
    transition: none;
  }

  .viewer.is-slide-next .viewer-monitor,
  .viewer.is-slide-prev .viewer-monitor {
    animation: none;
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
   入场/退场动画已在上方用 html:not(.is-touch-device) 正向限定为桌面专用，
   触屏端不声明任何 viewer-transition 过渡，查看器瞬间到位，不再有半透明
   中间帧透出底层首页。这里只保留与动画无关的性能降级：降 blur 成本、去掉
   高成本混合与软光噪点层。
   ========================================================= */
@media (hover: none), (pointer: coarse) {
  /*
   * 触屏端彻底不用 filter：径向渐变本身就是柔光，不需要再叠 46px 模糊。
   * 关键是常驻生效 —— 若只在跟手期间临时关 blur，松手恢复时 WebView 会
   * 重算整块 oversized 滤镜层，正是左右切图闪屏的来源。
   */
  .viewer-color-bg {
    filter: none !important;
    mix-blend-mode: normal !important;
  }

  /*
   * 只提升 transform：声明 will-change: opacity 会让 WebView 为整屏内容层
   * 建立需要逐帧混合的合成层，跟手滑动时持续闪屏。
   */
  .viewer-content,
  .viewer-peek {
    will-change: transform;
  }

  .viewer-glass-bg::before,
  .viewer-glass-bg::after {
    display: none !important;
    animation: none !important;
  }

  /* 触屏查看器内所有浮层不做实时背景模糊，避免与滑动 / 拖动争抢 GPU */
  html.is-touch-device .viewer,
  html.is-touch-device .viewer *,
  html.is-touch-device .viewer *::before,
  html.is-touch-device .viewer *::after {
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }
}

</style>