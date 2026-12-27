import { ref, onMounted, onUnmounted } from 'vue'

/**
 * 按设备与视口宽度决定瀑布流列数。
 * 电脑分类都是横屏图，窄屏下两列会把每张压得很扁，因此手机端改单列完整展示。
 */
export function useColumns(device = 'phone') {
  const count = ref(4)

  function update() {
    const width = window.innerWidth
    if (device === 'desktop') {
      count.value = width >= 1140 ? 3 : width >= 720 ? 2 : 1
    } else {
      count.value = width >= 1140 ? 4 : width >= 720 ? 3 : 2
    }
  }

  onMounted(() => {
    update()
    window.addEventListener('resize', update, { passive: true })
  })

  onUnmounted(() => {
    window.removeEventListener('resize', update)
  })

  return { count }
}
