<template>
  <section class="about-page" aria-label="关于项目">
    <header class="ab-page-head">
      <span class="ab-eyebrow">ABOUT THIS PROJECT</span>
      <h1>关于伴随·光影</h1>
      <p>
        一个收藏每日 Bing 壁纸的小项目：把每天路过眼前的一帧风景留下来，
        连同时令、色彩与故事一起收进档案。
      </p>
    </header>

    <div class="ab-intro-card">
      <div class="ab-intro-mark" aria-hidden="true">B</div>
      <div class="ab-intro-copy">
        <strong>Bing Wallpaper · 伴随·光影</strong>
        <span>
          每日精选、月份归档、壁纸画廊、AI 视界与批量下载。网页、桌面插件与移动端应用共用同一份数据。
        </span>
      </div>
    </div>

    <section class="ab-section">
      <h2>这个项目里有什么</h2>
      <div class="ab-feature-grid">
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">◈</span>
          <strong>每日精选</strong>
          <p>首页展示当天最新壁纸，附日期、农历与节日信息。</p>
        </div>
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">✦</span>
          <strong>AI 视界</strong>
          <p>解读壁纸背后的故事与画面意象，支持导出长图收藏。</p>
        </div>
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">▤</span>
          <strong>壁纸画廊</strong>
          <p>手机与电脑分类画廊，按标签和意象浏览，支持原图下载与一键设壁纸。</p>
        </div>
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">▦</span>
          <strong>月份浏览</strong>
          <p>按年月回看全部历史壁纸，四季颜色对应不同月份。</p>
        </div>
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">◐</span>
          <strong>色彩探索</strong>
          <p>提取主色调与 HSV 颜色分布，按色彩发现喜欢的壁纸。</p>
        </div>
        <div class="ab-feature">
          <span class="ab-feature-icon" aria-hidden="true">⇩</span>
          <strong>下载与设壁纸</strong>
          <p>单张高清图、批量 ZIP；网页与 App 一键设桌面 / 锁屏，桌面助手支持多显示器按屏设置。</p>
        </div>
      </div>
    </section>

    <section class="ab-section">
      <h2>仓库与相关站点</h2>
      <div class="ab-link-list">
        <a
          v-for="link in links"
          :key="link.key"
          :href="link.url || `#${link.view}`"
          :target="link.url ? '_blank' : null"
          :rel="link.url ? 'noopener noreferrer' : null"
          class="ab-link"
          @click="handleLink($event, link)"
        >
          <span class="ab-link-mark" aria-hidden="true">{{ link.mark }}</span>
          <span class="ab-link-copy">
            <strong>{{ link.title }}</strong>
            <small>{{ link.desc }}</small>
          </span>
          <span class="ab-link-arrow" aria-hidden="true">↗</span>
        </a>
      </div>
    </section>

    <footer class="ab-footer">
      <a
        href="https://beian.miit.gov.cn/"
        target="_blank"
        rel="noopener noreferrer"
        @click="openExternal($event, 'https://beian.miit.gov.cn/')"
      >
        京ICP备2022017849号-4
      </a>
      <div class="ab-footer-right">
        <span v-if="appVersion" class="ab-version">App v{{ appVersion }}</span>
        <span>© {{ currentYear }} 保留所有权利</span>
      </div>
    </footer>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { Browser } from '@capacitor/browser'
import { isNativeApp } from '../utils/platform'
import {
  getInstalledAppVersion,
  isAndroidNativeApp
} from '../utils/appUpdate'

const emit = defineEmits(['navigate'])

const currentYear = new Date().getFullYear()
const appVersion = ref('')

const links = [
  {
    key: 'gallery',
    mark: 'G',
    title: '壁纸画廊',
    desc: '手机与电脑壁纸分类浏览（站内入口）',
    view: 'gallery'
  },
  {
    key: 'wallpaper',
    mark: 'W',
    title: 'bing-wallpaper',
    desc: '网站前端与页面交互（当前项目）',
    url: 'https://github.com/chendada00/bing-wallpaper'
  },
  {
    key: 'data',
    mark: 'D',
    title: 'bing-data',
    desc: '历史数据与处理脚本',
    url: 'https://bing-data.xn--xpqp35o.cn/'
  },
  {
    key: 'uhd',
    mark: 'U',
    title: 'bing-uhd',
    desc: '高清壁纸原图资源',
    url: 'https://bing-uhd.xn--xpqp35o.cn/'
  },
  {
    key: 'author',
    mark: 'B',
    title: '伴随的主页',
    desc: '更多项目与记录',
    url: 'https://www.xn--xpqp35o.cn/'
  }
]

function handleLink(event, link) {
  if (link.view) {
    event.preventDefault()
    emit('navigate', link.view)
    return
  }

  openExternal(event, link.url)
}

async function openExternal(event, url) {
  if (!isNativeApp()) return

  event.preventDefault()
  try {
    await Browser.open({ url })
  } catch (error) {
    console.error('打开外部链接失败:', error)
    window.open(url, '_blank', 'noopener')
  }
}

onMounted(async () => {
  if (!isAndroidNativeApp()) return

  try {
    const info = await getInstalledAppVersion()
    if (info?.version) appVersion.value = info.version
  } catch (error) {
    console.warn('读取 App 版本失败:', error)
  }
})
</script>

<style scoped>
.about-page {
  padding: 8px 0 26px;
}

.ab-page-head {
  padding: 8px 0 24px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.ab-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #8a7fb5;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.8px;
}

.ab-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: linear-gradient(135deg, #e58fa8, #a78bfa 55%, #6cb8e8);
}

.ab-page-head h1 {
  margin: 10px 0 0;
  font-size: clamp(26px, 3.2vw, 38px);
  font-weight: 750;
  letter-spacing: -1px;
}

.ab-page-head p {
  max-width: 680px;
  margin: 8px 0 0;
  color: #6f7278;
  font-size: 13px;
  line-height: 1.7;
}

.ab-intro-card {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 20px;
  padding: 18px 20px;

  border: 1px solid rgba(167, 145, 240, 0.22);
  border-radius: 16px;
  background:
    linear-gradient(110deg, rgba(246, 240, 255, 0.88), rgba(232, 243, 255, 0.78));
}

.ab-intro-mark {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;

  border-radius: 13px;
  background: linear-gradient(140deg, #6c60a8, #4d8dbd);

  color: #fff;
  font-size: 21px;
  font-weight: 800;
}

.ab-intro-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ab-intro-copy strong {
  font-size: 16px;
  font-weight: 750;
}

.ab-intro-copy span {
  color: #666a74;
  font-size: 12px;
  line-height: 1.6;
}

.ab-section {
  margin-top: 28px;
}

.ab-section h2 {
  margin: 0 0 14px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.2px;
}

.ab-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ab-feature {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;

  padding: 15px 17px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.62);
}

.ab-feature-icon {
  color: #7a6bb5;
  font-size: 17px;
  line-height: 1;
}

.ab-feature strong {
  font-size: 13px;
  font-weight: 700;
}

.ab-feature p {
  margin: 0;
  color: #73767c;
  font-size: 11px;
  line-height: 1.55;
}

.ab-link-list {
  display: grid;
  gap: 9px;
}

.ab-link {
  display: flex;
  align-items: center;
  gap: 12px;

  padding: 12px 14px;

  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.64);

  color: inherit;
  text-decoration: none;

  transition:
    transform 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease;
}

.ab-link:hover {
  transform: translateY(-1px);
  border-color: rgba(150, 132, 220, 0.42);
  background: rgba(255, 255, 255, 0.9);
}

.ab-link-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;

  border-radius: 9px;
  background: rgba(149, 136, 223, 0.13);
  color: #6e60aa;
  font-size: 12px;
  font-weight: 750;
}

.ab-link-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ab-link-copy strong {
  font-size: 13px;
  font-weight: 700;
}

.ab-link-copy small {
  color: #81848a;
  font-size: 10px;
}

.ab-link-arrow {
  margin-left: auto;
  color: #8c8f95;
  font-size: 13px;
}

.ab-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;

  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);

  color: #83868c;
  font-size: 11px;
}

.ab-footer-right {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.ab-version {
  padding: 2px 8px;
  border: 1px solid rgba(110, 96, 170, 0.2);
  border-radius: 999px;
  background: rgba(149, 136, 223, 0.1);
  color: #6e60aa;
  font-size: 10px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.ab-footer a {
  color: inherit;
  text-decoration: none;
}

.ab-footer a:hover {
  color: #6e60aa;
}

html[data-theme="dark"] .ab-page-head {
  border-bottom-color: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .ab-page-head h1 {
  color: #f1f1f1;
}

html[data-theme="dark"] .ab-page-head p,
html[data-theme="dark"] .ab-intro-copy span,
html[data-theme="dark"] .ab-feature p,
html[data-theme="dark"] .ab-link-copy small,
html[data-theme="dark"] .ab-footer {
  color: #a6a8ae;
}

html[data-theme="dark"] .ab-intro-card {
  border-color: rgba(178, 158, 245, 0.24);
  background: linear-gradient(110deg, rgba(58, 48, 88, 0.86), rgba(42, 58, 88, 0.8));
}

html[data-theme="dark"] .ab-intro-copy strong,
html[data-theme="dark"] .ab-section h2,
html[data-theme="dark"] .ab-feature strong,
html[data-theme="dark"] .ab-link-copy strong {
  color: #eee;
}

html[data-theme="dark"] .ab-feature,
html[data-theme="dark"] .ab-link {
  border-color: rgba(255, 255, 255, 0.09);
  background: rgba(32, 32, 35, 0.72);
}

html[data-theme="dark"] .ab-feature:hover,
html[data-theme="dark"] .ab-link:hover {
  border-color: rgba(178, 158, 245, 0.38);
  background: rgba(42, 42, 46, 0.88);
}

html[data-theme="dark"] .ab-link-mark {
  background: rgba(178, 158, 245, 0.15);
  color: #c7b5ff;
}

html[data-theme="dark"] .ab-footer {
  border-top-color: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .ab-version {
  border-color: rgba(178, 158, 245, 0.28);
  background: rgba(178, 158, 245, 0.14);
  color: #c7b5ff;
}

html[data-theme="dark"] .ab-footer a:hover {
  color: #c7b5ff;
}

@media (max-width: 700px) {
  .about-page {
    padding-top: 4px;
  }

  .ab-page-head {
    padding-bottom: 16px;
  }

  .ab-page-head h1 {
    font-size: 25px;
  }

  .ab-page-head p {
    font-size: 11px;
  }

  .ab-intro-card {
    gap: 12px;
    padding: 14px;
  }

  .ab-intro-mark {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
    border-radius: 11px;
    font-size: 18px;
  }

  .ab-intro-copy strong {
    font-size: 14px;
  }

  .ab-intro-copy span {
    font-size: 11px;
  }

  .ab-section {
    margin-top: 22px;
  }

  .ab-feature-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .ab-feature {
    padding: 12px 14px;
  }

  .ab-footer {
    margin-top: 22px;
    font-size: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ab-link {
    transition: none;
  }

  .ab-link:hover {
    transform: none;
  }
}
</style>
