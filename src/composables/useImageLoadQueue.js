import { ref } from 'vue'

/**
 * 首页图片加载队列。
 *
 * 通过 getSource() 注入「当前要加载哪些图片」的数据来源（首页结果 / 搜索结果 / 月份结果），
 * 队列本身只负责并发控制、状态记录与失败重试，不关心数据从哪来。
 *
 * @param {Function} getSource 返回当前展示项数组
 * @param {number} concurrency 并发加载数量
 */
export function useImageLoadQueue(getSource, concurrency) {
  const imageLoadQueue = ref(new Set())
  // idle / loading / loaded / error
  const imageStates = ref({})

  // 已经进入过加载流程的日期；即使加载失败也不重复自动入队
  const startedImages = new Set()
  // 当前正在加载的日期
  const loadingImages = new Set()

  function getImageState(date) {
    return imageStates.value[date]?.state || 'idle'
  }

  function setImageState(date, state) {
    imageStates.value = {
      ...imageStates.value,
      [date]: {
        ...(imageStates.value[date] || {}),
        state
      }
    }
  }

  /**
   * 根据当前数据源补满并发队列。
   * 加入队列的日期不再删除——它同时代表「该图片已经获得加载资格」。
   */
  function fillImageLoadQueue() {
    const source = getSource()

    while (loadingImages.size < concurrency) {
      const nextItem = source.find(item => {
        return (
          item?.date &&
          !startedImages.has(item.date) &&
          getImageState(item.date) !== 'loaded'
        )
      })

      if (!nextItem) {
        break
      }

      const date = nextItem.date

      startedImages.add(date)
      loadingImages.add(date)
      setImageState(date, 'loading')

      imageLoadQueue.value = new Set([...imageLoadQueue.value, date])
    }
  }

  function handleImageLoaded(date) {
    loadingImages.delete(date)
    setImageState(date, 'loaded')
    fillImageLoadQueue()
  }

  function handleImageError(date) {
    loadingImages.delete(date)
    setImageState(date, 'error')
    fillImageLoadQueue()
  }

  function retryImage(date) {
    if (!date) {
      return
    }

    startedImages.delete(date)

    imageStates.value = {
      ...imageStates.value,
      [date]: {
        ...(imageStates.value[date] || {}),
        state: 'idle',
        retryKey: (imageStates.value[date]?.retryKey || 0) + 1
      }
    }

    fillImageLoadQueue()
  }

  function resetHomeImageLoadState() {
    loadingImages.clear()
    imageLoadQueue.value = new Set()
    startedImages.clear()
    imageStates.value = {}
  }

  return {
    imageLoadQueue,
    imageStates,
    fillImageLoadQueue,
    handleImageLoaded,
    handleImageError,
    retryImage,
    resetHomeImageLoadState
  }
}
