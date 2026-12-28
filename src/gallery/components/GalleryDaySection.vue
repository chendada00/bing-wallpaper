<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import GalleryCard from './GalleryCard.vue'
import { useColumns } from '../composables/useColumns'

/*
 * 所有已加载批次的卡片共用这一套瀑布流列高：
 * 之前每个 metadata.json（批次）各自渲染独立的 masonry，列高从零开始，
 * 两个 JSON 拼接处就会出现大片空白和水平断层。现在按「当前最矮列」连续分配，
 * 新批次会自然填补上一批留下的高低差。
 */
const props = defineProps({
  device: { type: String, default: 'phone' },
  items: { type: Array, default: () => [] },
  loadQueue: { type: Set, default: () => new Set() }
})

const emit = defineEmits(['open', 'loaded', 'failed'])

const { count } = useColumns(props.device)
const masonryRef = ref(null)
const containerWidth = ref(0)
const isCompact = ref(typeof window !== 'undefined' && window.innerWidth <= 720)

let resizeObserver = null

function measure() {
  if (masonryRef.value) {
    containerWidth.value = masonryRef.value.clientWidth
  }
  isCompact.value = window.innerWidth <= 720
}

onMounted(() => {
  measure()
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(masonryRef.value)
  }
  window.addEventListener('resize', measure, { passive: true })
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', measure)
})

const gap = computed(() => (isCompact.value ? 12 : 18))
const maxHeight = computed(() => (isCompact.value ? 380 : 520))

const columnWidth = computed(() => {
  const n = count.value
  if (containerWidth.value <= 0) return 0
  return Math.max(0, (containerWidth.value - gap.value * (n - 1)) / n)
})

/** 与卡片 max-height / margin-bottom 对应的视觉高度估算（以列宽为单位） */
function estimateHeight(item) {
  const ratio = item.width > 0 && item.height > 0 ? item.height / item.width : 1.3
  const natural = Math.min(Math.max(ratio, 0.45), 3)
  const capped =
    columnWidth.value > 0
      ? Math.min(natural, maxHeight.value / columnWidth.value)
      : Math.min(natural, 1.75)
  const cardGap = columnWidth.value > 0 ? 18 / columnWidth.value : 0.08
  return capped + cardGap
}

const columns = computed(() => {
  const cols = Array.from({ length: count.value }, () => [])
  const heights = new Array(count.value).fill(0)

  for (const item of props.items) {
    let shortest = 0
    for (let i = 1; i < heights.length; i++) {
      if (heights[i] < heights[shortest]) shortest = i
    }
    cols[shortest].push(item)
    heights[shortest] += estimateHeight(item)
  }

  return cols
})
</script>

<template>
  <section v-if="items.length" class="gal-day">
    <div ref="masonryRef" class="gal-masonry">
      <div v-for="(col, i) in columns" :key="i" class="gal-masonry-col">
        <GalleryCard
          v-for="item in col"
          :key="item.id"
          :item="item"
          :should-load="loadQueue.has(item.id)"
          @open="emit('open', item)"
          @loaded="emit('loaded', $event)"
          @failed="emit('failed', $event)"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.gal-day {
  margin-bottom: 36px;
}

.gal-masonry {
  display: flex;
  align-items: flex-start;
  gap: 18px;
}

.gal-masonry-col {
  flex: 1 1 0;
  min-width: 0;
}

@media (max-width: 720px) {
  .gal-masonry {
    gap: 12px;
  }
}
</style>
