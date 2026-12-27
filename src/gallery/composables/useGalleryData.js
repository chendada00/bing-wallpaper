import { ref } from 'vue'
import { DATA_BASE_CANDIDATES, imageUrl } from '../utils/imageUrl'

const USE_MOCK =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('galleryMock')

const overviewCache = { value: null, promise: null }
const sharedOverview = ref(null)
const sharedDeviceIndexes = ref({ phone: null, desktop: null })
const indexPromises = new Map()
const batchCache = new Map()

let activeBase = USE_MOCK ? '/gallery-mock' : DATA_BASE_CANDIDATES[0]
let baseReady = USE_MOCK
let basePromise = null

/**
 * 读取部署域名下的 index.json，首个成功响应会同时缓存总览，避免重复请求。
 * 数据仓库为私有，不再提供匿名兜底源。
 */
async function ensureBase() {
  if (baseReady) return activeBase
  if (basePromise) return basePromise

  basePromise = (async () => {
    for (const candidate of DATA_BASE_CANDIDATES) {
      try {
        const response = await fetch(`${candidate}/index.json`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(6000)
        })
        if (!response.ok) continue

        const data = await response.json()
        activeBase = candidate
        baseReady = true
        overviewCache.value = data
        sharedOverview.value = data
        return activeBase
      } catch (err) {
        // 数据源暂不可访问
      }
    }
    throw new Error('壁纸数据源暂不可用，请稍后重试')
  })().finally(() => {
    basePromise = null
  })

  return basePromise
}

async function fetchJson(relativePath) {
  const base = await ensureBase()
  const url = `${base}/${relativePath.replace(/^\/+/, '')}`
  const response = await fetch(url, { headers: { Accept: 'application/json' } })

  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(`读取 ${relativePath} 失败：HTTP ${response.status}`)
  }
  return response.json()
}

function normalizeItem(item, device, batch) {
  if (!item || !item.id) return null
  const path = item.path || `${device}/${batch}/${item.file || `${item.id}.jpg`}`

  return {
    ...item,
    device,
    batch,
    path,
    url: imageUrl({ path }, activeBase),
    base64: item.base64 || '',
    dominantColor: item.dominantColor || '#b8b8c0',
    tags: Array.isArray(item.tags) ? item.tags : [],
    width: Number(item.width) || 0,
    height: Number(item.height) || 0,
    size: item.size || '',
    passTime: item.passTime || ''
  }
}

export function useGalleryData() {
  const loadingOverview = ref(false)
  const error = ref('')

  async function loadOverview() {
    if (overviewCache.value) {
      sharedOverview.value = overviewCache.value
      return overviewCache.value
    }
    if (overviewCache.promise) return overviewCache.promise

    loadingOverview.value = true
    error.value = ''

    overviewCache.promise = ensureBase()
      .then(() => overviewCache.value)
      .catch(err => {
        error.value = err.message || '数据加载失败'
        throw err
      })
      .finally(() => {
        loadingOverview.value = false
        overviewCache.promise = null
      })

    return overviewCache.promise
  }

  async function loadDeviceIndex(device) {
    if (sharedDeviceIndexes.value[device]) return sharedDeviceIndexes.value[device]
    if (indexPromises.has(device)) return indexPromises.get(device)

    const promise = fetchJson(`${device}/index.json`)
      .then(data => {
        sharedDeviceIndexes.value = {
          ...sharedDeviceIndexes.value,
          [device]: data
        }
        return data
      })
      .finally(() => indexPromises.delete(device))

    indexPromises.set(device, promise)
    return promise
  }

  async function loadBatch(device, batch) {
    const key = `${device}/${batch}`
    if (batchCache.has(key)) return batchCache.get(key)

    const promise = fetchJson(`${device}/${batch}/metadata.json`)
      .then(data => {
        const list = Array.isArray(data?.items) ? data.items : []
        const items = list
          .map(item => normalizeItem(item, device, batch))
          .filter(Boolean)
        batchCache.set(key, items)
        return items
      })

    batchCache.set(key, promise)
    return promise
  }

  function clearCache() {
    overviewCache.value = null
    sharedOverview.value = null
    indexPromises.clear()
    batchCache.clear()
    sharedDeviceIndexes.value = { phone: null, desktop: null }
    activeBase = USE_MOCK ? '/gallery-mock' : DATA_BASE_CANDIDATES[0]
    baseReady = USE_MOCK
  }

  return {
    overview: sharedOverview,
    deviceIndexes: sharedDeviceIndexes,
    loadingOverview,
    error,
    activeBase,
    loadOverview,
    loadDeviceIndex,
    loadBatch,
    clearCache
  }
}
