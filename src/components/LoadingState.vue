<template>
  <div class="loading-state">
    <LoadingProgressBar
      label="正在加载更多壁纸"
      :progress="progress ?? undefined"
    />
  </div>
</template>

<script setup>
import LoadingProgressBar from './LoadingProgressBar.vue'

defineProps({
  progress: { type: Number, default: null }
})
</script>

<style scoped>
.loading-state {
  width: min(420px, 88%);
  margin: 0 auto;
  padding: 18px 0;
  color: #888;
  font-size: 13px;
}
</style>
