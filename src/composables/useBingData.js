import { ref } from 'vue'

import {
  currentMonth,
  monthKey,
  pad2,
  previousMonth
} from '../utils/date'

const DEFAULT_BASE_URL =
  'https://raw.githubusercontent.com/chendada00/bing-data/main'

const DATA_BASE_URL = (
  import.meta.env.VITE_DATA_BASE_URL ||
  DEFAULT_BASE_URL
).replace(/\/$/, '')

const MAX_EMPTY_MONTHS = 3

function normalizeItem(item) {
  const image = item.image || ''
  const sourceImage = item.sourceImage || ''
  const preview =
    item.preview ||
    item.base64 ||
    ''

  return {
    ...item,

    date: item.date || '',

    title:
      item.title ||
      'Bing Wallpaper',

    description:
      item.description ||
      item.copyright ||
      '',

    copyright:
      item.copyright ||
      '',

    copyrightLink:
      item.copyrightLink ||
      item.copyrightlink ||
      '',

    image,

    sourceImage,

    preview,

    base64:
      item.base64 ||
      '',

    color:
      item.color ||
      {}
  }
}

export function useBingData() {
  const items = ref([])
  const loading = ref(false)
  const initialLoading = ref(true)
  const error = ref('')
  const noMore = ref(false)

  const loadedMonths = new Set()
  const monthCache = new Map()
  const monthPromises = new Map()

  let cursor = null
  let emptyMonths = 0

  async function fetchMonth(year, month) {
    const key = monthKey(year, month)

    if (monthCache.has(key)) {
      return {
        items: monthCache.get(key),
        exists: true,
        key
      }
    }

    if (loadedMonths.has(key)) {
      return monthPromises.get(key) || {
        items: monthCache.get(key) || [],
        exists: true,
        key
      }
    }

    loadedMonths.add(key)

    const promise = (async () => {
      const url = `${DATA_BASE_URL}/data/${year}/${pad2(month)}.json`

      try {
        const response = await fetch(url)

        if (response.status === 404) {
          monthCache.set(key, [])
          return { items: [], exists: false, key }
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()
        const monthItems = Array.isArray(data.items)
          ? data.items.map(normalizeItem)
          : []

        monthCache.set(key, monthItems)
        return { items: monthItems, exists: true, key }
      } catch (err) {
        loadedMonths.delete(key)
        monthCache.delete(key)
        throw err
      } finally {
        monthPromises.delete(key)
      }
    })()

    monthPromises.set(key, promise)
    return promise
  }

  function appendUnique(newItems) {
    const existingDates = new Set(
      items.value.map(item => item.date)
    )
  
    const unique = newItems
      .filter(item => {
        return (
          item.date &&
          !existingDates.has(item.date)
        )
      })
      .sort((a, b) => {
        return b.date.localeCompare(a.date)
      })
  
    if (unique.length) {
      items.value.push(...unique)
  
      items.value.sort((a, b) => {
        return b.date.localeCompare(a.date)
      })
    }
  
    return unique
  }

  async function loadNextMonth() {
    if (
      loading.value ||
      noMore.value ||
      !cursor
    ) {
      return []
    }
  
    loading.value = true
    error.value = ''
  
    try {
      let found = false
      let checked = 0
      let addedItems = []
  
      while (
        !found &&
        checked < MAX_EMPTY_MONTHS
      ) {
        const result = await fetchMonth(
          cursor.year,
          cursor.month
        )
  
        cursor = previousMonth(
          cursor.year,
          cursor.month
        )
  
        checked += 1
  
        if (result.items.length > 0) {
          addedItems =
            appendUnique(result.items)
  
          found = true
          emptyMonths = 0
        } else {
          emptyMonths += 1
        }
      }
  
      if (
        !found &&
        emptyMonths >= MAX_EMPTY_MONTHS
      ) {
        noMore.value = true
      }
  
      return addedItems
  
    } catch (err) {
      console.error(
        '加载历史壁纸失败:',
        err
      )
  
      error.value =
        '历史壁纸加载失败，请稍后重试。'
  
      return []
  
    } finally {
      loading.value = false
    }
  }

  /**
   * 按日期批量加载历史搜索结果。
   * 同一个月份只请求一次，避免“命中 30 天 = 30 个 HTTP 请求”。
   */
  async function loadDates(dates) {
    const validDates = Array.from(new Set(
      (Array.isArray(dates) ? dates : [])
        .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
    ))

    if (!validDates.length) return []

    const groups = new Map()

    for (const date of validDates) {
      const year = date.slice(0, 4)
      const month = date.slice(5, 7)
      const key = `${year}-${month}`

      if (!groups.has(key)) {
        groups.set(key, { year: Number(year), month: Number(month) })
      }
    }

    const groupList = Array.from(groups.values())
    const results = []

    // 全历史搜索可能命中很多月份。
    // 限制月份 JSON 的并发请求，避免一次搜索突然制造大量网络连接。
    const MONTH_CONCURRENCY = 4

    for (let index = 0; index < groupList.length; index += MONTH_CONCURRENCY) {
      const batch = groupList.slice(index, index + MONTH_CONCURRENCY)

      const batchResults = await Promise.all(
        batch.map(({ year, month }) => fetchMonth(year, month))
      )

      results.push(...batchResults)
    }

    const loaded = results.flatMap(result => result.items)
    // appendUnique(loaded)

    return loaded
  }

  async function loadAllHistory(onMonthLoaded) {
    if (initialLoading.value) {
      return false
    }
  
    noMore.value = false
  
    let safety = 0
  
    while (
      !noMore.value &&
      safety < 600
    ) {
      const addedItems = await loadNextMonth()

      safety += 1
      
      // 网络请求失败时立即停止，避免重复请求同一个月份。
      if (error.value) {
        return false
      }
  
      if (
        addedItems.length > 0 &&
        typeof onMonthLoaded === 'function'
      ) {
        await onMonthLoaded(
          addedItems
        )
      }
  
      // 给浏览器机会处理渲染和用户输入
      await new Promise(resolve => {
        setTimeout(resolve, 0)
      })
  
      if (
        addedItems.length === 0 &&
        noMore.value
      ) {
        break
      }
    }
  
    return noMore.value
  }

  async function loadInitial() {
    if (loading.value || items.value.length > 0) return

    cursor = currentMonth()
    initialLoading.value = true
    noMore.value = false
    emptyMonths = 0

    try {
      await loadNextMonth()
    } finally {
      initialLoading.value = false
    }
  }



  /*
  * =========================================================
  * 为首页随机主图预加载历史月份
  *
  * 只请求并缓存 JSON：
  * 1. 不追加到 items
  * 2. 不移动 cursor
  * 3. 不影响原来的无限滚动
  * 4. 优先寻找上一个有数据的月份
  * =========================================================
  */

  async function preloadPreviousMonthForHero() {
    if (!cursor) {
      return []
    }

    // 使用临时游标，不修改真正的历史加载游标。
    let probe = {
      year: cursor.year,
      month: cursor.month
    }

    // 与原有历史加载逻辑保持一致，
    // 最多检查三个连续月份。
    for (
      let checked = 0;
      checked < MAX_EMPTY_MONTHS;
      checked++
    ) {
      const result = await fetchMonth(
        probe.year,
        probe.month
      )

      // 找到最近的一个有数据的月份。
      if (result.items.length > 0) {
        return result.items
      }

      probe = previousMonth(
        probe.year,
        probe.month
      )
    }

    return []
  }


  async function retry() {
    error.value = ''
    await loadNextMonth()
  }

  return {
    items,
    loading,
    initialLoading,
    error,
    noMore,
    loadInitial,
    loadNextMonth,
    preloadPreviousMonthForHero,
    loadDates,
    loadAllHistory,
    retry,
    dataBaseUrl: DATA_BASE_URL
  }
}
