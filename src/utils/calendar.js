import { Solar } from 'lunar-javascript'

/*
 * 日历信息工具
 *
 * 设计约束：
 * 1. 只接收壁纸上已有的 date 字符串（YYYY-MM-DD），不依赖运行时时钟。
 * 2. 纯计算 + Map 缓存，不触碰数据加载、图片队列、路由与弹层逻辑。
 * 3. 主图与卡片共用同一份结果，避免两处算法不一致。
 */

const infoCache = new Map()
const countdownCache = new Map()

/* 只在「节日」里展示这些，避免一堆国际纪念日刷屏 */
const MAJOR_FESTIVALS = new Set([
  '元旦节',
  '春节',
  '元宵节',
  '清明节',
  '劳动节',
  '端午节',
  '七夕节',
  '中秋节',
  '国庆节',
  '重阳节',
  '腊八节',
  '除夕',
  '情人节',
  '妇女节',
  '儿童节',
  '教师节',
  '平安夜',
  '圣诞节'
])

const SOLAR_TERMS = new Set([
  '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
  '立夏', '小满', '芒种', '夏至', '小暑', '大暑',
  '立秋', '处暑', '白露', '秋分', '寒露', '霜降',
  '立冬', '小雪', '大雪', '冬至', '小寒', '大寒'
])

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/* 库用「冬/腊」，展示时改成更通俗的「十一/十二」 */
const MONTH_LABELS = {
  冬: '十一',
  腊: '十二'
}

function normalizeMonthLabel(month) {
  return MONTH_LABELS[month] || month
}

function cacheSet(cache, key, value) {
  if (cache.size >= 800) {
    cache.clear()
  }

  cache.set(key, value)
}

function toSolar(date) {
  if (typeof date !== 'string') return null

  const match = date.match(DATE_RE)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (
    month < 1 || month > 12 ||
    day < 1 || day > 31
  ) {
    return null
  }

  try {
    return Solar.fromYmd(year, month, day)
  } catch (err) {
    return null
  }
}

/**
 * 获取某一天完整的日历信息。
 */
export function getCalendarInfo(date) {
  if (!date) return null

  if (infoCache.has(date)) {
    return infoCache.get(date)
  }

  const solar = toSolar(date)

  if (!solar) {
    cacheSet(infoCache, date, null)
    return null
  }

  const lunar = solar.getLunar()

  const lunarMonth = normalizeMonthLabel(
    lunar.getMonthInChinese()
  )
  const lunarDay = lunar.getDayInChinese()
  const ganzhi = lunar.getYearInGanZhi()
  const zodiac = lunar.getYearShengXiao()

  const isLunarNewYear =
    lunarMonth === '正' && lunarDay === '初一'

  const festivals = [
    ...solar.getFestivals(),
    ...solar.getOtherFestivals(),
    ...lunar.getFestivals(),
    ...lunar.getOtherFestivals()
  ]

  const festivalNames = Array.from(
    new Set(
      festivals.filter(name => MAJOR_FESTIVALS.has(name))
    )
  )

  const solarTerm = lunar.getJieQi() || ''

  /*
   * 徽标用的紧凑文案，兼顾「同一天多个节日 / 节日撞节气」的重叠：
   * - 只有节气：节气 · XX
   * - 有节日：节日名（最多两个），再多收成 +N
   * - 节日与节气同名（如清明）只显示一次
   */
  const badge = buildFestivalBadge(festivalNames, solarTerm)

  const info = {
    date,
    lunarMonth,
    lunarDay,
    lunarText: `${lunarMonth}月${lunarDay}`,
    ganzhi,
    zodiac,
    isLunarNewYear,
    festival: festivalNames[0] || '',
    festivals: festivalNames,
    solarTerm,
    festivalBadge: badge.text,
    fullText: ''
  }

  let fullText =
    `${ganzhi}年 · 农历${info.lunarText} · 生肖${zodiac}`

  if (festivalNames.length) {
    fullText += ` · ${festivalNames.join(' / ')}`
  }

  if (solarTerm && !isSameFestival(festivalNames, solarTerm)) {
    fullText += ` · 节气${solarTerm}`
  }

  info.fullText = fullText

  cacheSet(infoCache, date, info)

  return info
}

/**
 * 距离下一个节日/节气还有多少天。
 *
 * 从传入日期的次日开始向后查找，最多扫描一个回归年（400 天），
 * 避免农历节日和闰月跨年时漏掉。按日期缓存。
 */
export function getFestivalCountdown(date) {
  if (countdownCache.has(date)) {
    return countdownCache.get(date)
  }

  const solar = toSolar(date)

  if (!solar) {
    cacheSet(countdownCache, date, null)
    return null
  }

  let current = solar

  for (let days = 1; days <= 400; days++) {
    current = current.nextDay(1)

    const lunar = current.getLunar()

    const names = [
      ...current.getFestivals(),
      ...current.getOtherFestivals(),
      ...lunar.getFestivals(),
      ...lunar.getOtherFestivals()
    ]

    let name = ''
    let type = ''

    for (const item of names) {
      if (MAJOR_FESTIVALS.has(item)) {
        name = item
        type = 'festival'
        break
      }
    }

    if (!name && SOLAR_TERMS.has(lunar.getJieQi())) {
      name = lunar.getJieQi()
      type = 'solarTerm'
    }

    if (!name) continue

    const result = {
      name,
      type,
      days,
      date: `${current.getYear()}-${pad2(current.getMonth())}-${pad2(current.getDay())}`
    }

    cacheSet(countdownCache, date, result)

    return result
  }

  cacheSet(countdownCache, date, null)

  return null
}

/*
 * 判断节气名是否已经出现在节日列表里。
 * 「清明」既是节日也是节气，去掉重复展示，只留一个。
 */
function isSameFestival(festivals, term) {
  if (!term) return false
  return festivals.some(name => name.includes(term) || term.includes(name))
}

/*
 * 生成右上角徽标的紧凑文案。
 * 处理节日重叠：最多并列两个，其余折叠成 +N；没有节日时退回节气。
 */
function buildFestivalBadge(festivals, term) {
  const names = [...festivals]

  // 节气与节日重复时不重复追加
  if (term && !isSameFestival(names, term)) {
    names.push(`节气·${term}`)
  }

  if (!names.length) {
    return { text: '', count: 0 }
  }

  const shown = names.slice(0, 2)
  let text = shown.join(' · ')

  if (names.length > 2) {
    text += ` +${names.length - 2}`
  }

  return { text, count: names.length }
}

function pad2(value) {
  return String(value).padStart(2, '0')
}
