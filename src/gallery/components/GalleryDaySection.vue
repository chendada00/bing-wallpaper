<script setup>
import { computed } from 'vue'
import GalleryCard from './GalleryCard.vue'
import { useColumns } from '../composables/useColumns'

const props = defineProps({
  batch: { type: String, default: '' },
  device: { type: String, default: 'phone' },
  items: { type: Array, default: () => [] }
})

const emit = defineEmits(['open'])

const { count } = useColumns(props.device)

/** 与卡片 max-height 对应的视觉高度估算，把图放进当前最矮的一列 */
function estimateHeight(item) {
  const ratio =
    item.width > 0 && item.height > 0 ? item.height / item.width : 1.3
  return Math.min(Math.max(ratio, 0.45), 1.75)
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
    heights[shortest] += estimateHeight(item) + 0.08
  }

  return cols
})
</script>

<template>
  <section v-if="items.length" class="gal-day">
    <div class="gal-masonry">
      <div v-for="(col, i) in columns" :key="i" class="gal-masonry-col">
        <GalleryCard
          v-for="item in col"
          :key="item.id"
          :item="item"
          @open="emit('open', item)"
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
