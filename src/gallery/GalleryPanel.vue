<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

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
const deviceRef = ref(null)

function switchDevice(next) {
  if (next === device.value) return
  device.value = next
  window.scrollTo({ top: 0, behavior: 'instant' })
}

/* 供主站下拉刷新调用：清缓存重取画廊数据，查看器打开时不接管 */
async function refresh() {
  if (viewer.open) return
  if (deviceRef.value) {
    await deviceRef.value.refresh()
  } else {
    await loadOverview(true)
  }
}

defineExpose({ refresh })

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
      <!-- 不按 device 设 key：切换手机/电脑时复用同一实例，保留标签面板的开合状态 -->
      <GalleryDevice
        ref="deviceRef"
        :device="device"
        @switch-device="switchDevice"
      />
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
