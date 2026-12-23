import { ref } from 'vue'

const MONTH_CONCURRENCY = 4

/*
 * 一级情绪分类（固定 8 种），与 bing-data/scripts/ai-story.js 的提示词保持一致。
 * 由「情绪温度（清冷 ←→ 温暖）× 情绪尺度（内敛 ←→ 开阔）」两根轴定位，
 * color 用于情绪地图的卡片与二级情绪归属着色，kernel 为一句话内核。
 */
export const PRIMARY_MOODS = [
  { name: '辽阔', color: '#5c8ec9', temp: 'cool', scale: 'open', kernel: '天地铺展到视线尽头，人在宏大尺度前屏息，自觉渺小' },
  { name: '生机', color: '#5fb37e', temp: 'warm', scale: 'open', kernel: '新绿抽芽、万物向阳，一派明媚鲜活的蓬勃生气' },
  { name: '希望', color: '#d99a4e', temp: 'warm', scale: 'open', kernel: '光从地平线慢慢升起，朝着破晓与未至之物静静期待' },
  { name: '温柔', color: '#d984a0', temp: 'warm', scale: 'inner', kernel: '暮色里的灯火与依偎，一份柔和暖意妥帖地安放着人间' },
  { name: '幽秘', color: '#8c7fd0', temp: 'cool', scale: 'inner', kernel: '雾气遮住轮廓，看不透的幽深与未知引人久久探究' },
  { name: '怅惘', color: '#a287b5', temp: 'cool', scale: 'inner', kernel: '旧时光在光影里缓缓退去，回望时浮起淡淡的失落' },
  { name: '孤寂', color: '#7a92ad', temp: 'cool', scale: 'inner', kernel: '空旷天地间只剩一个身影，清冷静默，与疏离相伴' },
  { name: '宁静', color: '#66aba8', temp: 'neutral', scale: 'inner', kernel: '水面无波、万物安详，情绪悄然退场，只余澄澈留白' }
]

export const PRIMARY_MOOD_MAP = new Map(PRIMARY_MOODS.map(m => [m.name, m]))

// 模块级缓存：进入 / 离开聚合页时复用已聚合的数据，避免重复拉取全部月度 JSON。
const cache = {
  stories: [],
  loaded: false
}

function cleanArray(value, max, itemMax) {
  if (!Array.isArray(value)) return []
  const out = []
  const seen = new Set()
  for (const raw of value) {
    const item = typeof raw === 'string' ? raw.trim().slice(0, itemMax) : ''
    if (!item || seen.has(item)) continue
    seen.add(item)
    out.push(item)
    if (out.length >= max) break
  }
  return out
}

function toStory(item) {
  const s = item?.aiStory
  if (!s || typeof s.story !== 'string' || !s.story.trim()) return null

  const color = item.color || {}
  const accent =
    color.Vibrant ||
    color.LightVibrant ||
    color.DarkVibrant ||
    color.Muted ||
    '#9588df'

  const paragraphs = s.story
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n\s*\n+/)
    .map(p => p.trim())
    .filter(Boolean)

  const excerpt = (paragraphs[0] || s.story)
    .replace(/\s+/g, ' ')
    .slice(0, 68)

  const mood = cleanArray(s.mood, 8, 16)
  const primaryMood = mood[0] || ''
  const secondaryMoods = mood.slice(1)

  return {
    date: item.date,
    wallpaperTitle: item.title || 'Bing Wallpaper',
    title: s.title || item.title || '这一刻的风景',
    subtitle: s.subtitle || '',
    story: s.story,
    excerpt: excerpt + (excerpt.length >= 68 ? '…' : ''),
    mood,
    primaryMood,
    secondaryMoods,
    visualElements: cleanArray(s.visualElements, 8, 28),
    preview: item.preview || item.base64 || '',
    accent,
    color,
    generatedAt: s.generatedAt || ''
  }
}

function monthKeysFromIndex(index) {
  const keys = new Set()
  for (const row of index?.items || []) {
    const date = String(row?.[0] || '')
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      keys.add(date.slice(0, 7))
    }
  }
  return Array.from(keys).sort().reverse()
}

/**
 * 聚合全部带 AI 视界的壁纸。
 * index.json 不含故事字段，因此按月份分组后并发拉取月度 JSON，
 * 边加载边更新进度，并提取情绪 / 意象 / 月份统计供筛选使用。
 */
export function useAiStoryGallery(dataBaseUrl) {
  const stories = ref(cache.stories)
  const loading = ref(false)
  const loaded = ref(cache.loaded)
  const error = ref('')
  const loadedMonths = ref(cache.loaded ? 1 : 0)
  const totalMonths = ref(0)

  let cancelled = false

  async function load(force = false) {
    if (loading.value || loaded.value) return
    loading.value = true
    error.value = ''
    cancelled = false

    // 刷新时带上时间戳，绕开 WebView / CDN 的强缓存。
    const bust = force ? `?t=${Date.now()}` : ''

    try {
      const indexResponse = await fetch(`${dataBaseUrl}/data/index.json${bust}`)
      if (!indexResponse.ok) {
        throw new Error(`HTTP ${indexResponse.status}`)
      }
      const index = await indexResponse.json()

      const months = monthKeysFromIndex(index)
      totalMonths.value = months.length

      const collected = []

      for (let i = 0; i < months.length; i += MONTH_CONCURRENCY) {
        if (cancelled) return

        const batch = months.slice(i, i + MONTH_CONCURRENCY)
        const batchResults = await Promise.all(
          batch.map(async key => {
            const [year, month] = key.split('-')
            const response = await fetch(
              `${dataBaseUrl}/data/${year}/${month}.json${bust}`
            )
            if (!response.ok) return []
            const data = await response.json()
            return Array.isArray(data.items) ? data.items : []
          })
        )

        for (const items of batchResults) {
          for (const item of items) {
            const story = toStory(item)
            if (story) collected.push(story)
          }
        }

        loadedMonths.value = Math.min(months.length, i + batch.length)
      }

      collected.sort((a, b) => b.date.localeCompare(a.date))

      cache.stories = collected
      cache.loaded = true

      stories.value = collected
      loaded.value = true
    } catch (err) {
      console.error('聚合 AI 视界故事失败：', err)
      error.value = '故事数据加载失败，请稍后重试。'
    } finally {
      loading.value = false
    }
  }

  function cancel() {
    cancelled = true
  }

  /** 下拉刷新：清空模块缓存并强制重新聚合。 */
  async function refresh() {
    cache.stories = []
    cache.loaded = false

    stories.value = []
    loaded.value = false
    loadedMonths.value = 0
    error.value = ''

    if (loading.value) return
    await load(true)
  }

  return {
    stories,
    loading,
    loaded,
    error,
    loadedMonths,
    totalMonths,
    load,
    cancel,
    refresh
  }
}
