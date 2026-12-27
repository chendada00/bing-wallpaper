<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import GalleryDevice from './views/GalleryDevice.vue'
import GalleryViewer from './components/GalleryViewer.vue'
import { useGalleryData } from './composables/useGalleryData'
import { useViewer } from './composables/useViewer'
import './style/gallery.css'

/*
 * 画廊内容组件：作为主站 App.vue 的一个视图嵌入，
 * 顶栏 / 页脚 / App 底部导航都由主站提供，这里只负责中间区域。
 *
 * 背景不自己画：主站 .ambient-background 是全局固定层，切换视图时始终不变，
 * 画廊与 AI 视界一样保持透明叠在它上面，就不会出现切换瞬间的底色闪白。
 */
const { loadOverview } = useGalleryData()
const { state: viewer, close: closeViewer } = useViewer()

const device = ref('phone')

const tabs = [
  { key: 'phone', label: '手机' },
  { key: 'desktop', label: '电脑' }
]
const activeIndex = computed(() =>
  Math.max(0, tabs.findIndex(tab => tab.key === device.value))
)

function switchDevice(next) {
  if (next === device.value) return
  device.value = next
  window.scrollTo({ top: 0, behavior: 'instant' })
}

onMounted(() => {
  loadOverview().catch(() => {})
})

// 离开画廊视图时收起查看器，避免返回后再进入仍盖着大图
onUnmounted(() => {
  closeViewer()
})
</script>

<template>
  <div class="gallery-app gallery-panel">
    <div class="gallery-main">
      <div class="gal-device-bar">
        <nav class="gal-segment" aria-label="设备分类">
          <span
            class="gal-segment-thumb"
            :style="{ transform: `translateX(${activeIndex * 100}%)` }"
          />
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            class="gal-segment-item"
            :class="{ active: device === tab.key }"
            @click="switchDevice(tab.key)"
          >
            {{ tab.label }}
          </button>
        </nav>
      </div>

      <GalleryDevice :key="device" :device="device" />
    </div>

    <GalleryViewer
      v-if="viewer.open"
      :items="viewer.items"
      :start-index="viewer.startIndex"
      @close="closeViewer"
      @switch-device="switchDevice"
    />
  </div>
</template>
