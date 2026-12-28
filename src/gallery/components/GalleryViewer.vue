<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { dominantTint, formatResolution } from '../utils/imageUrl'
import {
  isDesktopBrowser,
  wallpaperPlatform,
  setWallpaperForTarget,
  setWallpaperWithoutDetection
} from '../utils/setWallpaper'
// 直接复用主站的「位置 / 显示器选择」与「安装引导」公共组件
import WallpaperTargetDialog from '../../components/WallpaperTargetDialog.vue'
import WallpaperGuideModal from '../../components/WallpaperGuideModal.vue'
// 与主站共用同一套下载链路：App 走系统下载管理器 / 原生分块写入
import { isAndroidApp } from '../../utils/androidWallpaper'
import { downloadUrlToSystem, saveBlobToDevice } from '../../utils/deviceDownload'
import { safeFilePart } from '../../utils/downloadNames'
import { createSwipeHandlers, clamp } from '../../composables/useSwipeGesture'

const props = defineProps({
  items: { type: Array, required: true },
  startIndex: { type: Number, default: 0 }
})

const emit = defineEmits(['close', 'switch-device'])

const index = ref(props.startIndex)
const loaded = ref(false)
const failed = ref(false)

const guideVisible = ref(false)
const warnVisible = ref(false)
const targetVisible = ref(false)
const targetPlatform = ref('android')
const targetBusy = ref(false)
const pendingTarget = ref('home')
const pendingMonitor = ref(undefined)
const toast = ref('')
let toastTimer = null

const current = computed(() => props.items[index.value] || null)
const src = computed(() => current.value?.url || '')

const deviceLabel = computed(() =>
  current.value?.device === 'phone' ? '手机' : '电脑'
)
const resolution = computed(() =>
  formatResolution(current.value?.width, current.value?.height)
)

watch(
  () => props.startIndex,
  value => {
    index.value = value
  }
)

watch(current, () => {
  loaded.value = false
  failed.value = false
})

function step(delta) {
  const len = props.items.length
  if (len <= 1) return
  index.value = (index.value + delta + len) % len
}

function onImageError() {
  failed.value = true
}

function onKeydown(event) {
  if (event.key === 'Escape') emit('close')
  else if (event.key === 'ArrowLeft') step(-1)
  else if (event.key === 'ArrowRight') step(1)
}

function showToast(text) {
  toast.value = text
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
    toastTimer = null
  }, 3600)
}

/* =========================================================
 * 下载原图
 *
 * 画廊条目没有主站的 date / title，用 id（必要时带首个标签）拼文件名。
 * App 内绝不能用 a[download] + blob: —— WebView 不会落盘，必须走
 * deviceDownload 的原生插件（与主站 ImageViewer 完全同一套链路）。
 * ========================================================= */
const downloading = ref(false)

function galleryFileName(item) {
  // id 偶尔会带扩展名，先去掉再统一按真实图片格式补后缀
  const id = safeFilePart(item?.id || 'wallpaper')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '')
  const tag = safeFilePart(item?.tags?.[0] || '')
  const ext = /\.png(?:$|\?)/i.test(item?.url || '') ? 'png' : 'jpg'
  return `${tag ? `${id}-${tag}` : id}.${ext}`
}

async function onDownload() {
  const item = current.value
  if (!item?.url || downloading.value) return

  downloading.value = true
  const fileName = galleryFileName(item)
  const mimeType = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg'

  try {
    /*
     * Android App 优先交系统 DownloadManager：通知栏有进度、系统「下载」
     * 里有真实记录，也不占用 WebView 内存。不可用时回退到原生分块写入。
     */
    if (isAndroidApp()) {
      try {
        const result = await downloadUrlToSystem(item.url, fileName, {
          mimeType,
          title: `${item.id || '壁纸'} 原图`,
          description: '保存位置：下载 / BingWallpaper'
        })
        showToast(
          `已加入系统下载：${result.name || fileName}，` +
          `可在通知栏或系统「下载」中查看`
        )
        return
      } catch (error) {
        console.warn('系统下载不可用，回退到应用内保存:', error)
      }
    }

    const response = await fetch(item.url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const blob = await response.blob()
    const result = await saveBlobToDevice(blob, fileName, mimeType)

    showToast(
      isAndroidApp()
        ? `已保存：${result?.name || fileName}，` +
          `位置：${result?.location || '下载 / BingWallpaper'}`
        : `已开始下载：${fileName}`
    )
  } catch (error) {
    console.error('画廊下载失败:', error)

    // 网页端跨域受限时，至少让用户能打开原图自行保存；App 端只给明确提示
    if (!isAndroidApp() && current.value?.url) {
      window.open(current.value.url, '_blank', 'noopener,noreferrer')
      showToast('已打开原图，可长按或另存为保存')
    } else {
      showToast(error?.message || '下载失败，请重试')
    }
  } finally {
    downloading.value = false
  }
}

/** 电脑端看手机壁纸时先提醒一次，仍允许继续设置 */
function onSetWallpaper() {
  if (isDesktopBrowser() && current.value?.device === 'phone') {
    warnVisible.value = true
    return
  }
  openTargetDialog()
}

/** 与主站一致：先选位置（桌面还能选显示器），确认后再执行 */
function openTargetDialog() {
  targetPlatform.value = wallpaperPlatform()
  targetVisible.value = true
}

async function handleTargetSelect(target, monitor) {
  pendingTarget.value = target
  pendingMonitor.value = monitor
  targetVisible.value = false
  targetBusy.value = true

  try {
    const result = await setWallpaperForTarget(current.value, target, monitor)
    if (result === 'applied') {
      showToast('壁纸设置请求已发送')
    } else if (result === 'error') {
      showToast('当前壁纸没有可用的图片地址')
    } else {
      // confirm / missing：交给主站同款安装引导
      guideVisible.value = true
    }
  } catch (error) {
    showToast(error?.message || '设置壁纸失败，请重试')
  } finally {
    targetBusy.value = false
  }
}

function applyFromGuide() {
  guideVisible.value = false
  const result = setWallpaperWithoutDetection(
    current.value,
    pendingTarget.value,
    pendingMonitor.value
  )
  showToast(result === 'applied' ? '已向桌面壁纸助手发送设置请求' : '设置失败，请重试')
}

function goDesktopWallpapers() {
  warnVisible.value = false
  emit('close')
  emit('switch-device', 'desktop')
}

function onNativeBack(event) {
  if (guideVisible.value || warnVisible.value || targetVisible.value) {
    event.preventDefault()
    guideVisible.value = false
    warnVisible.value = false
    targetVisible.value = false
    return
  }
  event.preventDefault()
  emit('close')
}

/* =========================================================
 * 触屏左右滑动切换所有图片
 *
 * 复用全站通用手势（只监听 touch、passive、不抢纵向滚动），step() 本身
 * 对 items 循环，因此画廊里每一张都能滑到。跟手只写 image-wrap 的
 * translate3d：纯 transform、单层、不碰 opacity / filter，避免触屏
 * WebView 出现半透明合成层与闪屏。
 * ========================================================= */
const imageWrapRef = ref(null)
const swipeDragging = ref(false)
let swipeRaf = 0
let pendingDragX = 0

function writeDragX(x) {
  const el = imageWrapRef.value
  if (!el) return
  el.style.transform = x ? `translate3d(${x}px, 0, 0)` : ''
}

const gallerySwipeHandlers = createSwipeHandlers({
  enabled: () =>
    props.items.length > 1 &&
    !guideVisible.value &&
    !warnVisible.value &&
    !targetVisible.value,
  threshold: 52,
  verticalRatio: 1.4,
  // 左边缘起手留给系统 / App 的返回手势，与主站查看器一致
  ignoreEdgeStart: true,
  maxDuration: 2400,
  onDragStart() {
    swipeDragging.value = true
  },
  onDragMove(dx) {
    // rAF 合并，跟手位移直接写 DOM，不触发每帧 Vue 重渲染
    pendingDragX = clamp(dx * 0.32, -80, 80)
    if (swipeRaf) return
    swipeRaf = requestAnimationFrame(() => {
      swipeRaf = 0
      writeDragX(pendingDragX)
    })
  },
  onDragEnd() {
    swipeDragging.value = false
    if (swipeRaf) {
      cancelAnimationFrame(swipeRaf)
      swipeRaf = 0
    }
    // 瞬间归位，不产生回弹中间帧
    writeDragX(0)
  },
  onSwipeLeft() {
    step(1)
  },
  onSwipeRight() {
    step(-1)
  }
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('gallery:back', onNativeBack)
  document.body.style.overflow = 'hidden'
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('gallery:back', onNativeBack)
  document.body.style.overflow = ''
  if (toastTimer) clearTimeout(toastTimer)
  if (swipeRaf) cancelAnimationFrame(swipeRaf)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="gal-viewer" appear>
      <div
        v-if="current"
        class="gal-viewer"
        :style="{ '--gal-viewer-tint': dominantTint(current.dominantColor, 0.45) }"
        role="dialog"
        aria-modal="true"
        aria-label="大图查看"
        @click.self="emit('close')"
        v-on="gallerySwipeHandlers"
      >
        <div class="gal-viewer-backdrop" />

        <div class="gal-viewer-top">
          <span class="gal-viewer-counter">{{ index + 1 }} / {{ items.length }}</span>
          <button
            type="button"
            class="gal-viewer-close"
            aria-label="关闭"
            @click="emit('close')"
          >
            ✕
          </button>
        </div>

        <div class="gal-viewer-stage" @click.self="emit('close')">
          <button
            v-if="items.length > 1"
            type="button"
            class="gal-nav-btn gal-prev"
            aria-label="上一张"
            @click="step(-1)"
          >
            ‹
          </button>

          <div
            ref="imageWrapRef"
            class="gal-image-wrap"
            :class="{ 'is-dragging': swipeDragging }"
            @click.stop
          >
            <img
              v-if="current.base64"
              class="gal-viewer-placeholder"
              :src="current.base64"
              alt=""
              aria-hidden="true"
            />
            <img
              v-if="!failed"
              class="gal-viewer-photo"
              :class="{ ready: loaded }"
              :src="src"
              :alt="(current.tags || []).join(' / ') || '壁纸'"
              referrerpolicy="no-referrer"
              @load="loaded = true"
              @error="onImageError"
            />
            <div v-if="failed" class="gal-viewer-error">原图暂不可用</div>
          </div>

          <button
            v-if="items.length > 1"
            type="button"
            class="gal-nav-btn gal-next"
            aria-label="下一张"
            @click="step(1)"
          >
            ›
          </button>
        </div>

        <div class="gal-viewer-info" @click.stop>
          <div class="gal-info-main">
            <div v-if="current.tags?.length" class="gal-info-tags">
              <span v-for="tag in current.tags" :key="tag" class="gal-info-tag">
                {{ tag }}
              </span>
            </div>
            <div class="gal-info-meta">
              <span class="gal-info-color" :style="{ backgroundColor: current.dominantColor }" />
              <span>{{ deviceLabel }}</span>
              <span v-if="resolution">{{ resolution }}</span>
            </div>
          </div>
          <div class="gal-info-actions">
            <button
              type="button"
              class="gal-download-btn is-secondary"
              :disabled="downloading"
              @click="onDownload"
            >
              {{ downloading ? '下载中…' : '下载原图' }}
            </button>
            <button
              type="button"
              class="gal-download-btn"
              @click="onSetWallpaper"
            >
              设为壁纸
            </button>
          </div>
        </div>

        <!-- 电脑端在手机分类下：竖屏壁纸设为桌面效果不佳的提示 -->
        <Transition name="gal-viewer" appear>
          <div v-if="warnVisible" class="gal-warn-mask" @click.self="warnVisible = false">
            <div class="gal-warn-panel" role="dialog" aria-modal="true">
              <h3>手机壁纸用作电脑桌面？</h3>
              <p>
                手机壁纸是竖屏比例，设为电脑桌面时会被裁切或放大，
                展示效果可能不太理想。建议到电脑分类挑选横屏壁纸。
              </p>
              <div class="gal-warn-actions">
                <button type="button" class="gal-warn-secondary" @click="warnVisible = false">
                  取消
                </button>
                <button type="button" class="gal-warn-link" @click="goDesktopWallpapers">
                  去看电脑壁纸
                </button>
                <button type="button" class="gal-warn-primary" @click="warnVisible = false; openTargetDialog()">
                  仍然设置
                </button>
              </div>
            </div>
          </div>
        </Transition>

        <Transition name="gal-viewer" appear>
          <div v-if="toast" class="gal-toast">{{ toast }}</div>
        </Transition>

        <WallpaperTargetDialog
          :visible="targetVisible"
          :platform="targetPlatform"
          :busy="targetBusy"
          @select="handleTargetSelect"
          @close="targetVisible = false"
        />

        <WallpaperGuideModal
          :visible="guideVisible"
          mode="install"
          :show-apply="true"
          @close="guideVisible = false"
          @apply="applyFromGuide"
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.gal-viewer {
  position: fixed;
  inset: 0;
  /* 高于主站顶栏(100)、页脚/App底栏(1000)与悬浮控件(10010) */
  z-index: 12000;
  display: flex;
  flex-direction: column;
  padding: env(safe-area-inset-top, 0px) 24px calc(16px + env(safe-area-inset-bottom, 0px));
}

.gal-viewer-backdrop {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 42%, var(--gal-viewer-tint), transparent 62%),
    rgba(12, 14, 20, 0.9);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

html.is-touch-device .gal-viewer-backdrop {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  background: rgba(12, 14, 20, 0.94);
}

/*
 * 占位图缩略图自身已足够柔，触屏端不再叠实时模糊：
 * blur(18px) 会让 WebView 为整张图常驻一份滤镜纹理，高清图淡入时
 * 还要与这个滤镜层逐帧混合。transform 是合成友好的，保留以对齐尺寸。
 */
html.is-touch-device .gal-viewer-placeholder {
  filter: none;
}

.gal-viewer-top,
.gal-viewer-stage,
.gal-viewer-info {
  position: relative;
  z-index: 1;
}

.gal-viewer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 52px;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.82);
}

.gal-viewer-counter {
  font-size: 13px;
  letter-spacing: 0.04em;
}

.gal-viewer-close {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 15px;
  color: #fff;
  background: rgba(255, 255, 255, 0.12);
  transition: background-color 0.25s ease, transform 0.25s var(--gal-ease);
}

.gal-viewer-close:hover {
  background: rgba(255, 255, 255, 0.22);
  transform: rotate(90deg);
}

.gal-viewer-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  /* 横向手势交给查看器的滑动切图，纵向仍留给浏览器 */
  touch-action: pan-y;
}

.gal-image-wrap {
  position: relative;
  max-width: min(88vw, 980px);
  max-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: var(--gal-shadow-lg);
  /* 跟手位移只动 transform：合成友好，触屏 WebView 不会重建滤镜层 */
  transition: transform 0.28s var(--gal-ease);
}

.gal-image-wrap.is-dragging {
  transition: none;
}

.gal-viewer-placeholder,
.gal-viewer-photo {
  max-width: min(88vw, 980px);
  max-height: 74vh;
  width: auto;
  height: auto;
  object-fit: contain;
}

.gal-viewer-placeholder {
  position: absolute;
  filter: blur(18px);
  transform: scale(1.08);
  opacity: 0.75;
}

.gal-viewer-photo {
  position: relative;
  opacity: 0;
  transition: opacity 0.45s ease;
}

.gal-viewer-photo.ready {
  opacity: 1;
}

.gal-viewer-error {
  padding: 40px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 13px;
}

/* 固定在舞台两侧并垂直居中，不随图片宽高变化而移动 */
.gal-nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 28px;
  line-height: 1;
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
  transition: background-color 0.25s ease, transform 0.25s var(--gal-ease);
}

.gal-prev {
  left: 0;
}

.gal-next {
  right: 0;
}

.gal-nav-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  transform: translateY(-50%) scale(1.06);
}

.gal-viewer-info {
  flex-shrink: 0;
  margin: 14px auto 0;
  width: min(100%, 980px);
  padding: 14px 18px;
  border-radius: var(--gal-radius);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: rgba(255, 255, 255, 0.9);
}

.gal-info-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.gal-info-tag {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.13);
  font-size: 12px;
}

.gal-info-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.68);
}

.gal-info-color {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.8);
}

.gal-info-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.gal-download-btn {
  padding: 9px 18px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.92);
  color: #171923;
  transition: transform 0.25s var(--gal-ease), background-color 0.25s ease;
}

.gal-download-btn:hover {
  background: #fff;
  transform: translateY(-2px);
}

/* 下载原图：与「设为壁纸」并排，做次级按钮避免两个实心按钮抢焦点 */
.gal-download-btn.is-secondary {
  background: rgba(255, 255, 255, 0.1);
  color: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.gal-download-btn.is-secondary:hover {
  background: rgba(255, 255, 255, 0.18);
}

.gal-download-btn:disabled {
  opacity: 0.6;
  cursor: default;
  transform: none;
}

/* 电脑端 + 手机分类的方向提示 */
.gal-warn-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(12, 14, 20, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

/* 收成一枚小巧的提示卡片，不再顶着图片/视口宽度铺满 */
.gal-warn-panel {
  width: min(100%, 320px);
  padding: 20px 20px 16px;
  border-radius: 18px;
  /* 查看器是深色遮罩，弹窗保持实底，不跟随画廊的半透明卡片色 */
  background: #fff;
  border: 1px solid var(--gal-border);
  box-shadow: var(--gal-shadow-lg);
  color: #1c1c1c;
}

html[data-theme='dark'] .gal-warn-panel {
  background: #191b20;
  color: #eceef4;
}

.gal-warn-panel h3 {
  margin: 0 0 8px;
  font-size: 15px;
  font-weight: 500;
}

.gal-warn-panel h3::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 8px;
  border-radius: 50%;
  background: var(--gal-accent);
  vertical-align: middle;
}

.gal-warn-panel p {
  margin: 0;
  font-size: 12px;
  line-height: 1.65;
  color: var(--gal-muted);
}

.gal-warn-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 18px;
  flex-wrap: wrap;
}

.gal-warn-actions button {
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  white-space: nowrap;
  transition: background-color 0.25s ease, transform 0.25s var(--gal-ease);
}

.gal-warn-actions button:hover {
  transform: translateY(-2px);
}

.gal-warn-secondary {
  background: var(--gal-soft);
  color: var(--gal-muted);
}

.gal-warn-link {
  background: transparent;
  color: var(--gal-accent);
}

.gal-warn-primary {
  background: var(--gal-accent);
  color: #fff;
}

.gal-toast {
  position: fixed;
  left: 50%;
  bottom: calc(28px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 130;
  padding: 10px 20px;
  border-radius: 999px;
  background: rgba(20, 22, 30, 0.9);
  color: rgba(255, 255, 255, 0.92);
  font-size: 12px;
  box-shadow: var(--gal-shadow-md);
  white-space: nowrap;
}

.gal-viewer-enter-active,
.gal-viewer-leave-active {
  transition: opacity 0.32s ease;
}

.gal-viewer-enter-from,
.gal-viewer-leave-to {
  opacity: 0;
}

@media (max-width: 720px) {
  .gal-viewer {
    padding-left: 12px;
    padding-right: 12px;
  }
  /* 窄屏同样固定在舞台两侧垂直居中，与桌面浏览器保持一致，不随图片宽高变化 */
  .gal-nav-btn {
    top: 50%;
    transform: translateY(-50%);
    width: 38px;
    height: 38px;
    font-size: 22px;
  }
  .gal-nav-btn:hover {
    transform: translateY(-50%) scale(1.06);
  }
  .gal-prev {
    left: 14px;
  }
  .gal-next {
    right: 14px;
  }
  .gal-viewer-placeholder,
  .gal-viewer-photo {
    max-width: 94vw;
    max-height: 68vh;
  }
  .gal-viewer-info {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
  .gal-info-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .gal-download-btn {
    text-align: center;
    padding: 9px 10px;
  }
  .gal-warn-panel {
    padding: 22px 20px 18px;
  }
}
</style>
