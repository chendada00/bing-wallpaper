<template>
  <div
    class="app"
    :class="{ 'chrome-hidden': chromeHidden }"
    :style="{ '--chrome-header-height': chromeHeaderHeight + 'px' }"
  >

    <!-- 主题切换高光扫过：一道柔光从左掠到右，切换瞬间被光带遮住 -->
    <div
      v-if="themeSweeping"
      class="theme-sweep"
      aria-hidden="true"
    />

    <div class="ambient-background">

      <div
        class="ambient-background-layer"
        :class="{
          active: backgroundIndex === 0,
          leaving: leavingIndex === 0
        }"
        :style="{
          backgroundImage:
            backgroundLayers[0]?.base64
              ? 'url(' + backgroundLayers[0].base64 + ')'
              : 'none'
        }"
      />

      <div
        class="ambient-background-layer"
        :class="{
          active: backgroundIndex === 1,
          leaving: leavingIndex === 1
        }"
        :style="{
          backgroundImage:
            backgroundLayers[1]?.base64
              ? 'url(' + backgroundLayers[1].base64 + ')'
              : 'none'
        }"
      />

      <!--
        冲淡层：必须放在滤镜子树「外面」。

        原来它是 .ambient-background-layer::after，跟着壁纸一起被 blur 处理。
        切主题时这一层的颜色一变，整块 1440×3200 的 24px 模糊就得整体重算，
        一帧都撑不住 —— 移动端会直接把整页栅格降到低分辨率（糊成一片），
        白底那一帧就是重画过程的中间态。
      -->
      <div class="ambient-background-wash" />

      <div class="ambient-background-overlay" />

    </div>

<header ref="siteHeader" class="site-header">

        <div class="header-inner">


          <button
            type="button"
            class="brand"
            aria-label="返回首页"
            @click="handleBrandClick"
          >

            <span class="brand-icon">
              B
            </span>


            <span class="brand-text">

              <span class="brand-title">
                Bing Wallpaper
              </span>


              <span class="brand-subtitle">
                Every day, a new view
              </span>

            </span>

          </button>


          <AppUpdateNotice />
          <div class="header-right">


            <div class="header-info">
              {{ selectedMonth ? monthViewItems.length : items.length }}
              wallpapers
            </div>


            <SearchPanel
              v-if="items.length > 0 && transitionView === 'home'"
              v-model:keyword="keyword"
              v-model:date="date"
              v-model:color="color"
              v-model:scope="scope"
              @clear="clear"
            />

            <button
              type="button"
              class="more-trigger"
              aria-label="打开更多操作"
              aria-haspopup="menu"
              :aria-expanded="moreMenuOpen"
              @click.stop="toggleMoreMenu"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="5" r="1.7" />
                <circle cx="12" cy="12" r="1.7" />
                <circle cx="12" cy="19" r="1.7" />
              </svg>
            </button>

            <!-- 手机端收进「更多」面板，桌面端 display: contents 维持原单行布局 -->
            <div
              ref="moreMenu"
              class="header-more"
              :class="{ 'is-open': moreMenuOpen }"
              @click.capture="handleMoreMenuClick"
            >
            <MonthPicker
              :months="availableMonths"
              :loading="monthIndexLoading"
              :error="monthIndexError"
              :selected-month="selectedMonth"
              :selecting="loadingMonthKey"
              @open="openMonthPicker"
              @select="selectMonth"
              @retry="openMonthPicker"
            />

            <BulkDownload
              ref="bulkDownloadRef"
              :data-base-url="dataBaseUrl"
              :max-months="BULK_DOWNLOAD_MAX_MONTHS"
            />

            <button
              type="button"
              class="gallery-trigger"
              :aria-expanded="transitionView === 'stories'"
              @click="openStoryGallery"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
                <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
              </svg>
              <span>AI 视界</span>
            </button>

            <div
              ref="sourceMenu"
              class="header-links"
            >
              <button
                type="button"
                class="github-menu-trigger"
                aria-label="打开 GitHub 项目菜单"
                aria-haspopup="menu"
                :aria-expanded="sourceMenuOpen"
                :title="isTouchDevice ? null : 'GitHub 项目'"
                @click.stop="sourceMenuOpen = !sourceMenuOpen"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.54-3.88-1.54-.53-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.68 1.25 3.34.96.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.4-5.25 5.69.41.35.78 1.04.78 2.1v3.11c0 .31.21.67.8.56A11.52 11.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"
                  />
                </svg>
                <span class="github-menu-trigger-label">项目仓库</span>
              </button>

              <Transition name="github-menu">
                <div
                  v-if="sourceMenuOpen"
                  class="github-menu-popover"
                  role="menu"
                  aria-label="GitHub 项目仓库"
                >
                  <!-- 单独一层包裹：手机端用它的高度动画带动面板外框一起伸缩 -->
                  <div class="github-menu-body">
                    <div class="github-menu-heading">
                      <span class="github-menu-heading-title">项目仓库</span>
                      <span class="github-menu-heading-note">GITHUB</span>
                    </div>

                    <a
                      href="https://github.com/chendada00/bing-wallpaper"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="github-menu-item"
                      role="menuitem"
                      @click="sourceMenuOpen = false"
                    >
                      <span class="github-menu-item-mark">W</span>
                      <span class="github-menu-item-copy">
                        <strong>bing-wallpaper</strong>
                        <small>网站前端与页面交互</small>
                      </span>
                      <span class="github-menu-arrow" aria-hidden="true">↗</span>
                    </a>

                    <a
                      href="https://bing-data.xn--xpqp35o.cn/"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="github-menu-item"
                      role="menuitem"
                      @click="sourceMenuOpen = false"
                    >
                      <span class="github-menu-item-mark">D</span>
                      <span class="github-menu-item-copy">
                        <strong>bing-data</strong>
                        <small>历史数据与处理脚本</small>
                      </span>
                      <span class="github-menu-arrow" aria-hidden="true">↗</span>
                    </a>

                    <a
                      href="https://bing-uhd.xn--xpqp35o.cn/"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="github-menu-item"
                      role="menuitem"
                      @click="sourceMenuOpen = false"
                    >
                      <span class="github-menu-item-mark">U</span>
                      <span class="github-menu-item-copy">
                        <strong>bing-uhd</strong>
                        <small>高清壁纸原图</small>
                      </span>
                      <span class="github-menu-arrow" aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </Transition>
            </div>
            </div>


          </div>


        </div>

        <!--
          月份条：吸在导航下方，与导航共用同一块玻璃底。
          这样右侧不再有任何浮层，壁纸可以铺满整屏，平板上也不会压住卡片。
        -->
        <MonthBar
          v-if="!viewerVisible && transitionView === 'home'"
          :items="items"
          :active-month="activeMonth"
          @select="scrollToMonth"
          @top="scrollToTop"
          @bottom="scrollToBottom"
        />

      </header>





      <main
        class="main-content"
        :class="{ 'month-filter-active': transitionView !== 'home' }"
      >

    <Transition name="view-switch" mode="out-in">
      <div
        :key="transitionView"
        class="view-container"
      >

        <!-- AI 视界聚合页 -->
        <AiStoryGallery
          v-if="transitionView === 'stories'"
          :data-base-url="dataBaseUrl"
          :show-back-nav="!nativeApp"
          @back="returnToHome"
          @open="openStoryWallpaper"
        />

        <!-- 月份归档导航：胶囊面包屑 -->
        <nav
          v-else-if="transitionView === 'month'"
          class="archive-pill"
          aria-label="月份归档导航"
        >
          <button
            type="button"
            class="archive-pill-back"
            @click="backFromMonth"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>{{ monthReturnView === 'months' ? '月份列表' : '全部壁纸' }}</span>
          </button>

          <span class="archive-pill-divider" aria-hidden="true">/</span>

          <span class="archive-pill-current">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 10h18" />
            </svg>
            {{ selectedMonth }}
          </span>

          <span class="archive-pill-count">{{ monthViewItems.length }} 张</span>
        </nav>

        <!-- 月份浏览：独立页面，网页端与 App 共用 -->
        <MonthBrowser
          v-else-if="transitionView === 'months'"
          :months="availableMonths"
          :loading="monthIndexLoading"
          :error="monthIndexError"
          :selected-month="selectedMonth"
          :selecting="loadingMonthKey"
          @select="selectMonth"
          @retry="openMonthPicker"
        />

        <!-- 下载中心：独立页面 -->
        <DownloadPage
          v-else-if="transitionView === 'download'"
          @open-bulk="openBulkFromPage"
          @open-guide="openGuideFromPage"
          @navigate="handleQuickNavigate"
        />

        <!-- 关于 / 仓库 / 备案 -->
        <AboutPage
          v-else-if="transitionView === 'about'"
          @navigate="handleQuickNavigate"
        />

        <section
          v-if="heroItem && transitionView === 'home'"
          class="hero-section"
        >
          <div
            class="hero-image"
            :style="heroAccentStyle"
          >

            <!-- 图片单独缩放，文字不受影响 -->
            <img
              class="hero-photo"
              :src="heroItem.preview || heroItem.base64"
              :alt="heroItem.title || '伴随·光影精选壁纸'"
              loading="eager"
              decoding="async"
            />

            <!-- 图片上的轻柔渐变 -->
            <div class="hero-shade" />

            <!-- 左上角：品牌名称与副标题 -->
            <div class="hero-brand">
              <div class="hero-brand-card">
                <span class="hero-brand-mark" aria-hidden="true" />
                <div class="hero-brand-copy">
                  <h1>伴随·光影</h1>
                  <p>每日一景，长久珍藏</p>
                </div>
              </div>
            </div>

            <!-- 右上角：今日最新（回归朴素 label）+ 节日徽标（主色调、重叠合并） -->
            <div class="hero-top">
              <span class="hero-label">今日最新</span>

              <span
                v-if="heroCalendar?.festivalBadge"
                class="hero-label hero-festival-badge"
                :title="heroCalendar.fullText"
              >
                {{ heroCalendar.festivalBadge }}
              </span>
            </div>

            <!-- 底部：三层结构 = 信息带 / 主视觉 / 动作行 -->
            <div class="hero-content">
              <!-- 第一层：日期、农历、节日倒数聚成一条信息带 -->
              <div class="hero-meta">
                <time :datetime="heroItem.date">
                  {{ heroItem.date }}
                </time>

                <span class="hero-meta-sep" aria-hidden="true" />

                <span
                  v-if="heroCalendar"
                  class="hero-meta-lunar"
                  :title="heroCalendar.fullText"
                >
                  农历{{ heroCalendar.lunarText }}
                </span>

                <span
                  v-if="heroCountdown"
                  class="hero-countdown-chip"
                >
                  <span class="hero-countdown-dot" aria-hidden="true" />
                  距{{ heroCountdown.name }}
                  <strong>{{ heroCountdown.days }}</strong>
                  天
                </span>
              </div>

              <!-- 第二层：标题为主视觉，描述弱化 -->
              <h2>
                {{ heroItem.title || 'Bing Wallpaper' }}
              </h2>

              <p>
                {{ heroItem.description || heroItem.copyright || '' }}
              </p>

              <!-- 版权与操作各占一行，按钮固定在左下角 -->
              <small v-if="heroItem.copyright">
                {{ heroItem.copyright }}
              </small>

              <button
                type="button"
                class="hero-view-button"
                @click="openWallpaperModal(heroItem)"
              >
                查看壁纸 ↗
              </button>
            </div>

          </div>
        </section>

        <TransitionGroup
          v-if="cardItems.length > 0 && (transitionView === 'home' || transitionView === 'month')"
          name="wallpaper-list"
          tag="section"
          class="wallpaper-grid"
        >
          <WallpaperCard
            v-for="item in cardItems"

            :key="item.date"

            :item="item"

            :should-load="imageLoadQueue.has(item.date)"

            :load-state="imageStates[item.date]?.state || 'idle'"

            :retry-key="imageStates[item.date]?.retryKey || 0"

            :is-latest="!searching && item.date === latestWallpaperDate"

            @click="openWallpaperModal(item)"

            @mouseenter="setBackground"

            @image-loaded="handleImageLoaded"

            @image-error="handleImageError"

            @retry-image="retryImage"

          />
        </TransitionGroup>

        <div
          v-if="scope==='all' && historyTotal>historyVisibleCount && transitionView === 'home'"
          class="history-result-more"
        >
          <button
            type="button"
            @click="loadMoreHistoryResults(); nextTick(fillImageLoadQueue)"
          >
            加载更多搜索结果
            <span>{{historyVisibleCount}} / {{historyTotal}}</span>
          </button>
        </div>

      </div>
    </Transition>
      <LoadingState
        v-if="
          (initialLoading ||
          loading ||
          monthDataLoading) &&
          (transitionView === 'home' || transitionView === 'month')
        "
      />




        <div
          v-if="error && (transitionView === 'home' || transitionView === 'month')"
          class="error-state"
          role="alert"
        >
          <div class="error-state-icon" aria-hidden="true">
            !
          </div>

          <div class="error-state-content">
            <strong class="error-state-title">
              壁纸数据加载失败
            </strong>

            <p class="error-state-message">
              {{ error }}
            </p>
          </div>

          <button
            type="button"
            class="error-retry-button"
            :disabled="loading"
            @click="retryData"
          >
            <span
              class="error-retry-icon"
              :class="{ spinning: loading }"
              aria-hidden="true"
            >
              ↻
            </span>
            {{ loading ? '正在重试…' : '重新加载' }}
          </button>
        </div>




        <EndState
          v-if="!loading && !initialLoading && noMore && (transitionView === 'home' || transitionView === 'month')"
        />



        <div
          ref="loadMoreTrigger"
          class="load-more-trigger"
        />


      </main>

      <SiteFooter
        v-if="!nativeApp"
        ref="siteFooterRef"
        @navigate="handleQuickNavigate"
      />
      <WallpaperGuideModal
        v-if="nativeApp"
        :visible="appGuideVisible"
        mode="install"
        @close="appGuideOverlay.close()"
      />


      <ImageViewer
        :visible="viewerVisible"
        :item="currentItem"
        :items="displayResult"
        @close="closeWallpaperModal"
        @change="changeViewer"
      />
        
    
    <NotificationToast />

    <Teleport to="body">
      <div
        v-if="exitConfirmVisible"
        class="exit-confirm-toast"
        role="status"
        aria-live="polite"
      >
        再按一次返回键退出应用
      </div>
    </Teleport>

    <!-- App 底部主导航：网页端不渲染，备案号改在「关于」页展示 -->
    <AppTabBar
      v-if="nativeApp"
      :active="activeTab"
      :hidden="chromeHidden || viewerVisible"
      @navigate="handleTabNavigate"
    />

    <!--
      右下角悬浮控件组：
      1. 主题切换（跟随系统 / 深色 / 浅色）
      2. 顶部底栏显隐
      两个按钮同一列、同一种玻璃质感，视觉上是一组，不额外抢占版面。
      查看大图时只保留主题按钮（沉浸模式下导航按钮无意义）。
    -->
    <div
      class="floating-controls"
      :class="{ 'is-viewer': viewerVisible }"
    >
      <button
        type="button"
        class="chrome-toggle theme-toggle"
        :class="`is-${themeMode}`"
        :aria-label="themeButtonLabel"
        :aria-pressed="isDark"
        :data-tip="themeButtonTitle"
        @click="toggleTheme"
      >
        <!-- 跟随系统：半日半月 -->
        <svg
          v-if="themeMode === 'system'"
          viewBox="0 0 24 24"
          width="21"
          height="21"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8" />
          <path
            d="M12 4a8 8 0 0 1 0 16Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>

        <!-- 手动深色：月亮 -->
        <svg
          v-else-if="themeMode === 'dark'"
          viewBox="0 0 24 24"
          width="21"
          height="21"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5 8.6 8.6 0 1 0 20.5 14.3Z" />
        </svg>

        <!-- 手动浅色：太阳 -->
        <svg
          v-else
          viewBox="0 0 24 24"
          width="21"
          height="21"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
        </svg>
      </button>

      <button
        v-if="!viewerVisible"
        type="button"
        class="chrome-toggle"
        :class="{ 'is-collapsed': chromeHidden }"
        :aria-label="chromeHidden ? '显示顶部和底部导航' : '隐藏顶部和底部导航'"
        :aria-pressed="chromeHidden"
        :data-tip="chromeHidden ? '显示导航栏' : '隐藏导航栏'"
        @click="toggleChrome"
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"
          />
          <circle cx="12" cy="12" r="2.8" />
          <path
            v-if="chromeHidden"
            d="M4 4 20 20"
          />
        </svg>
      </button>
    </div>

  </div>
</template>


<script setup>

import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  nextTick,
  watch
} from 'vue'

import WallpaperCard from './components/WallpaperCard.vue'
import ImageViewer from './components/ImageViewer.vue'
import LoadingState from './components/LoadingState.vue'
import EndState from './components/EndState.vue'
import SearchPanel from './components/SearchPanel.vue'
import MonthBar from './components/MonthBar.vue'
import NotificationToast from './components/NotificationToast.vue'
import MonthPicker from './components/MonthPicker.vue'
import AiStoryGallery from './components/AiStoryGallery.vue'
import MonthBrowser from './components/MonthBrowser.vue'
import DownloadPage from './components/DownloadPage.vue'
import AboutPage from './components/AboutPage.vue'
import AppTabBar from './components/AppTabBar.vue'
import WallpaperGuideModal from './components/WallpaperGuideModal.vue'

import { isAppEnvironment } from './utils/platform'
import { setHomeSeo } from './utils/seo'

import {
  getCalendarInfo,
  getFestivalCountdown
} from './utils/calendar'

import SiteFooter from './components/SiteFooter.vue'

import BulkDownload from './components/BulkDownload.vue'

import AppUpdateNotice from './components/AppUpdateNotice.vue'

import {
  useOverlayHistory,
  setNativeBackFallback,
  setNativeBackActivityHandler
} from './composables/useOverlayHistory'
import { App as CapacitorApp } from '@capacitor/app'

import {
  useBingData
} from './composables/useBingData'


import {
  useWallpaperSearch
} from './composables/useWallpaperSearch'

import {
  useHistoryIndex
} from './composables/useHistoryIndex'

import {
  useTheme
} from './composables/useTheme'

// App 专用界面标记：真机由 Capacitor 判定，开发预览用 ?appPreview=1
const nativeApp = isAppEnvironment()
const bulkDownloadRef = ref(null)
const siteFooterRef = ref(null)

// App 不渲染网页页脚，单独保留壁纸助手弹层供下载中心使用
const appGuideVisible = ref(false)
const appGuideOverlay = useOverlayHistory('app-guide', () => {
  appGuideVisible.value = false
})

// 主题：默认跟随系统，可手动切换
const {
  mode: themeMode,
  isDark,
  sweepKey: themeSweepKey,
  toggleTheme
} = useTheme()

// 主题切换高光扫过：sweepKey 变化时重新挂载扫光层以重播动画
// 注意：只有「不支持 View Transitions」的降级路径才会触发它，
// 支持 VT 时由浏览器自带的整页交叉淡入承担动画，不必再叠一层扫光。
const themeSweeping = ref(false)
let themeSweepTimer = null

watch(themeSweepKey, key => {
  if (!key) return

  themeSweeping.value = false

  nextTick(() => {
    themeSweeping.value = true
    if (themeSweepTimer) clearTimeout(themeSweepTimer)
    themeSweepTimer = setTimeout(() => {
      themeSweeping.value = false
    }, 900)
  })
})

const themeButtonTitle = computed(() => {
  if (themeMode.value === 'dark') return '当前：深色（点击切换为浅色）'
  if (themeMode.value === 'light') return '当前：浅色（点击切换为跟随系统）'
  return `当前：跟随系统（点击切换为深色${isDark.value ? '，系统为深色' : '，系统为浅色'}）`
})

const themeButtonLabel = computed(() => {
  if (themeMode.value === 'dark') return '切换主题：当前深色，点击切换为浅色'
  if (themeMode.value === 'light') return '切换主题：当前浅色，点击切换为跟随系统'
  return '切换主题：当前跟随系统，点击切换为深色'
})

const {
  items,
  loading,
  initialLoading,
  error,
  noMore,
  loadInitial,
  loadNextMonth,
  loadDates,
  retry,
  dataBaseUrl
}=useBingData()


const historySearchItems=ref([])

const {
  keyword,
  date,
  color,
  scope,
  result,
  searching,
  historyTotal,
  historyVisibleCount,
  loadMoreHistoryResults,
  clear
}=useWallpaperSearch(items,historySearchItems)


const bulkDownloadMaxMonthsEnv = Number(
  import.meta.env.VITE_BULK_DOWNLOAD_MAX_MONTHS || 3
)
const BULK_DOWNLOAD_MAX_MONTHS = Number.isFinite(bulkDownloadMaxMonthsEnv)
  ? Math.max(1, Math.min(12, Math.floor(bulkDownloadMaxMonthsEnv)))
  : 3


const historyIndex=useHistoryIndex(dataBaseUrl)


// ================================
// 按月份筛选
// ================================

// 当前选中的月份，格式 YYYY-MM。
// 空字符串表示正常首页。
const selectedMonth = ref('')

// 当前实际展示的页面视图。
// home：首页；month：月份归档；months：月份浏览；
// download：下载中心；about：关于；stories：AI 视界。
// 与 selectedMonth 分离，避免数据状态更新时立即销毁首页。
const transitionView = ref('home')

// 从月份归档返回时回到哪个入口。
const monthReturnView = ref('home')

// 底部导航高亮：月份归档归属于「月份」入口。
const activeTab = computed(() => {
  if (transitionView.value === 'month' || transitionView.value === 'months') {
    return 'months'
  }
  return transitionView.value
})

// 独立页面的 URL 哈希。
const STATIC_HASH_VIEW = {
  '#months': 'months',
  '#download': 'download',
  '#about': 'about'
}
const VIEW_HASH = {
  months: '#months',
  download: '#download',
  about: '#about'
}

// 当前月份对应的壁纸数据。
const monthViewItems = ref([])

// 正在读取历史索引。
const monthIndexLoading = ref(false)

// 正在读取所选月份的数据。
const monthDataLoading = ref(false)

// 历史索引读取错误。
const monthIndexError = ref('')

const loadingMonthKey = ref('')

// 已经读取过的月份选项不需要重复生成。
const availableMonths = computed(() => {
  const rows = historyIndex.index.value?.items || []
  const counts = new Map()

  for (const row of rows) {
    const date = String(row?.[0] || '')

    // 只接受 YYYY-MM-DD 格式。
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      continue
    }

    const key = date.slice(0, 7)

    counts.set(key, (counts.get(key) || 0) + 1)
  }

  return Array.from(counts.entries())
    .map(([key, count]) => ({
      key,
      year: Number(key.slice(0, 4)),
      month: Number(key.slice(5, 7)),
      count
    }))
    .sort((a, b) => b.key.localeCompare(a.key))
})

// 根据当前实际显示视图决定列表数据。
// 视图切换由 transitionView 控制，而不是 selectedMonth。
const displayResult = computed(() => {
  return transitionView.value === 'month'
    ? monthViewItems.value
    : result.value
})

// 打开弹窗时，首次读取历史索引。
async function openMonthPicker() {
  if (
    monthIndexLoading.value ||
    historyIndex.index.value
  ) {
    return
  }

  monthIndexLoading.value = true
  monthIndexError.value = ''

  try {
    await historyIndex.load()
  } catch (err) {
    console.error('读取月份索引失败:', err)

    monthIndexError.value =
      '历史月份读取失败，请检查网络后重试。'
  } finally {
    monthIndexLoading.value = false
  }
}

// ================================
// 独立页面导航
// ================================

/* 进入页面前统一收起顶栏弹层，避免返回时弹出一个看不见的面板 */
function closeHeaderMenus() {
  sourceMenuOpen.value = false
  dismissMoreMenu()
}

/* 网页端同步页面哈希；原生 App 由返回键管理视图，不写浏览器历史 */
function syncPageHash(view, updateUrl) {
  if (!updateUrl || nativeApp) return

  const targetHash = VIEW_HASH[view] || ''

  if (window.location.hash === targetHash) return

  window.history.pushState(
    {
      ...(window.history.state || {}),
      overlayId: null,
      overlayName: null,
      wallpaperMonth: null,
      storyView: false,
      wallpaperModal: false
    },
    '',
    `${window.location.pathname}${window.location.search}${targetHash}`
  )
}

async function enterSimpleView(view, { updateUrl = true } = {}) {
  closeHeaderMenus()

  selectedMonth.value = ''
  monthViewItems.value = []
  monthReturnView.value = 'home'
  resetHomeImageLoadState()

  transitionView.value = view
  syncPageHash(view, updateUrl)

  await nextTick()
  window.scrollTo({ top: 0, behavior: 'instant' })
}

async function openMonthBrowser({ updateUrl = true } = {}) {
  closeHeaderMenus()
  monthIndexError.value = ''

  selectedMonth.value = ''
  monthViewItems.value = []
  monthReturnView.value = 'home'
  resetHomeImageLoadState()

  // 先切页面，再异步读取索引：网络慢时也能立刻看到「月份浏览」和加载态。
  transitionView.value = 'months'
  syncPageHash('months', updateUrl)

  await nextTick()
  window.scrollTo({ top: 0, behavior: 'instant' })

  if (!historyIndex.index.value) {
    await openMonthPicker()
  }
}

function openDownloadCenter(options = {}) {
  return enterSimpleView('download', options)
}

function openAboutPage(options = {}) {
  return enterSimpleView('about', options)
}

async function backFromMonth() {
  if (monthReturnView.value === 'months') {
    await openMonthBrowser()
    return
  }

  await returnToHome()
}

/* 下载中心的按钮拉起原有弹层，复用同一套下载逻辑 */
function openBulkFromPage() {
  bulkDownloadRef.value?.openDialog()
}

function openGuideFromPage() {
  if (siteFooterRef.value) {
    siteFooterRef.value.openGuide()
    return
  }

  appGuideVisible.value = true
  appGuideOverlay.open()
}

/* 首页快捷入口、下载页与底部导航统一走这里 */
function handleQuickNavigate(view) {
  if (view === 'home') {
    void returnToHome()
    return
  }

  if (view === 'months') {
    void openMonthBrowser()
    return
  }

  if (view === 'download') {
    void openDownloadCenter()
    return
  }

  if (view === 'about') {
    void openAboutPage()
    return
  }

  if (view === 'stories') {
    void openStoryGallery()
  }
}

function handleTabNavigate(view) {
  handleQuickNavigate(view)
}

// 用户点击某个月份。

async function selectMonth(month, options = {}) {
  const { updateUrl = true } = options

  if (!month?.key || monthDataLoading.value) {
    return
  }

  const key = month.key

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
    return
  }

  // 必须使用完整索引里的日期，而不是自行推算该月的日期。
  const rows = historyIndex.index.value?.items || []

  const dates = rows
    .filter(row => String(row?.[0] || '').startsWith(key))
    .map(row => String(row[0]))

  if (!dates.length) {
    monthIndexError.value = '该月份没有可用的壁纸数据。'
    return
  }

  monthDataLoading.value = true
  loadingMonthKey.value = key
  monthIndexError.value = ''

  try {
    // 1. 加载月份数据。
    // 在此阶段不改变当前页面视图。
    const loaded = await loadDates(dates)

    const filtered = loaded
      .filter(item => item.date?.startsWith(key))
      .sort((a, b) => b.date.localeCompare(a.date))

    if (!filtered.length) {
      monthIndexError.value =
        '该月份暂时没有成功加载的壁纸，请稍后重试。'
      return
    }

    // 2. 清理旧搜索条件。
    clear()
    historySearchItems.value = []

    // 3. 先准备月份数据，暂不改变页面视图。
    monthViewItems.value = filtered

    // 4. 提前准备月份背景。
    // 不等用户鼠标进入卡片才更新背景。
    if (filtered[0]?.base64) {
      setBackground(filtered[0])
    }

    // 5. 重新分配图片加载任务。
    resetHomeImageLoadState()

    // 6. 等待月份数据和背景准备完成。
    await nextTick()

    // 7. 更新 URL。
    if (updateUrl && !nativeApp) {
      const monthHash = `#${key}`

      if (window.location.hash !== monthHash) {
        window.history.pushState(
          {
            ...(window.history.state || {}),
            wallpaperMonth: key,
            wallpaperModal: false
          },
          '',
          `${window.location.pathname}${window.location.search}${monthHash}`
        )
      }
    }

    // 8. 提交业务状态。
    // selectedMonth 在这里更新，但模板不再直接依赖它控制视图。
    selectedMonth.value = key
    monthReturnView.value =
      transitionView.value === 'months' ? 'months' : 'home'

    // 9. 真正切换视图。
    // Transition mode="out-in" 将负责先退出首页再进入月份视图。
    transitionView.value = 'month'

    // 10. 等待视图切换开始后更新加载队列及滚动状态。
    await nextTick()

    fillImageLoadQueue()
    updateScrollState()

    // 不使用 smooth，避免视图切换动画与滚动动画叠加。
    window.scrollTo({
      top: 0,
      behavior: 'instant'
    })
  } catch (err) {
    console.error('加载月份壁纸失败:', err)

    monthIndexError.value =
      '月份壁纸加载失败，请检查网络后重试。'
  } finally {
    monthDataLoading.value = false
    loadingMonthKey.value = ''
  }
}


// 从 URL 恢复月份视图。
async function restoreMonthFromHash(key) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
    return
  }

  // 确保历史月份索引已经加载。
  if (!historyIndex.index.value) {
    monthIndexLoading.value = true

    try {
      await historyIndex.load()
    } finally {
      monthIndexLoading.value = false
    }
  }

  const month = availableMonths.value.find(
    item => item.key === key
  )

  if (!month) {
    console.warn(`未找到月份归档：${key}`)
    return
  }

  // 恢复月份时不要重复写入 URL。
  await selectMonth(month, {
    updateUrl: false
  })
}

// 返回正常首页。
async function returnToHome() {
  monthIndexError.value = ''

  // 如果当前 URL 是独立页面哈希，清除哈希。
  if (
    /^#\d{4}-\d{2}$/.test(window.location.hash) ||
    STORY_HASH_RE.test(window.location.hash) ||
    STATIC_HASH_VIEW[window.location.hash]
  ) {
    window.history.replaceState(
      {
        ...(window.history.state || {}),
        wallpaperMonth: null,
        storyView: false,
        wallpaperModal: false
      },
      '',
      `${window.location.pathname}${window.location.search}`
    )
  }

  // 直接刷新进入月份页面时，首页数据可能尚未初始化。
  if (!items.value.length) {
    await initializeHome()
  }

  // 提交首页业务状态。
  selectedMonth.value = ''
  monthReturnView.value = 'home'

  // 切换实际视图。
  transitionView.value = 'home'

  // 等待视图切换状态更新。
  await nextTick()

  // 此时 displayResult 已经指向首页数据。
  // 清理旧月份视图的加载状态。
  resetHomeImageLoadState()

  await nextTick()

  // 在首页数据源下重新分配加载任务。
  fillImageLoadQueue()
  updateScrollState()

  // 清理月份数据，不影响首页队列。
  monthViewItems.value = []

  window.scrollTo({
    top: 0,
    behavior: 'instant'
  })
}

// 点击左上角品牌：从任意视图回到首页并滚动到顶部。
function handleBrandClick() {
  if (viewerVisible.value) {
    closeWallpaperModal()
  }

  if (selectedMonth.value || transitionView.value !== 'home') {
    void returnToHome()
    return
  }

  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// ================================
// AI 视界聚合页
// ================================

// 打开聚合页，并同步 URL 哈希。
async function openStoryGallery({ updateUrl = true } = {}) {
  if (transitionView.value === 'stories') {
    if (updateUrl && !nativeApp && window.location.hash !== STORY_HASH) {
      window.history.pushState(
        { ...(window.history.state || {}), storyView: true, wallpaperModal: false },
        '',
        `${window.location.pathname}${window.location.search}${STORY_HASH}`
      )
    }
    return
  }

  closeHeaderMenus()

  // 关闭可能存在的详情弹窗。
  if (viewerVisible.value) {
    closeViewer()
  }

  clear()
  historySearchItems.value = []

  if (updateUrl && !nativeApp && window.location.hash !== STORY_HASH) {
    window.history.pushState(
      { ...(window.history.state || {}), storyView: true, wallpaperModal: false },
      '',
      `${window.location.pathname}${window.location.search}${STORY_HASH}`
    )
  }

  selectedMonth.value = ''
  transitionView.value = 'stories'

  await nextTick()
  window.scrollTo({ top: 0, behavior: 'instant' })
}

// 从聚合页点进某一天的壁纸：复用日期加载能力，再走统一的详情入口。
async function openStoryWallpaper(date) {
  const item = await findWallpaperByDate(date)
  if (!item) return
  openWallpaperModal(item)
}

const WALLPAPER_HASH_RE = /^#(\d{4}-\d{2}-\d{2})$/
const MONTH_HASH_RE = /^#(\d{4}-(0[1-9]|1[0-2]))$/
const STORY_HASH = '#stories'
const STORY_HASH_RE = /^#stories$/

function getWallpaperDateFromHash() {
  const match = window.location.hash.match(WALLPAPER_HASH_RE)
  if (!match) return null

  const date = match[1]
  const parsed = new Date(`${date}T00:00:00Z`)

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return null
  }

  return date
}

// 通过日期恢复壁纸：先查内存数据，再复用 useBingData 的历史日期加载能力。
async function findWallpaperByDate(date) {
  const inMemoryItems = [
    ...items.value,
    ...monthViewItems.value,
    ...historySearchItems.value,
  ]

  const existing = inMemoryItems.find(item => item?.date === date)
  if (existing) return existing

  try {
    const loaded = await loadDates([date])
    return loaded.find(item => item?.date === date) || null
  } catch (error) {
    console.error(`加载 ${date} 的壁纸失败：`, error)
    return null
  }
}

// 首页卡片和 Hero 入口统一使用此函数打开弹窗并同步 URL。
function openWallpaperModal(item) {
  if (!item?.date) return

  const nextHash = `#${item.date}`
  const currentDate = getWallpaperDateFromHash()

  if (currentDate === item.date) {
    openViewer(item)
    return
  }

  // 从首页打开时新增一条历史记录；如果已经处于另一张弹窗状态，则更新当前记录。
  if (currentDate) {
    window.history.replaceState(
      {
        ...(window.history.state || {}),
        // 弹层的历史标记只属于当前条目，不能继承到详情条目，
        // 否则「更多」面板会误判自己仍在顶层而 back() 掉刚打开的预览。
        overlayId: null,
        overlayName: null,
        wallpaperModal: window.history.state?.wallpaperModal === true,
        wallpaperDate: item.date,
      },
      '',
      `${window.location.pathname}${window.location.search}${nextHash}`,
    )
  } else {
    window.history.pushState(
      {
        ...(window.history.state || {}),
        overlayId: null,
        overlayName: null,
        wallpaperModal: true,
        wallpaperDate: item.date,
      },
      '',
      `${window.location.pathname}${window.location.search}${nextHash}`,
    )
  }

  openViewer(item)
}

let hashOpenRequestId = 0

async function openWallpaperFromHash(date) {
  const requestId = ++hashOpenRequestId
  const item = await findWallpaperByDate(date)

  // 如果异步加载期间 URL 已经改变，不要打开过期的图片。
  if (
    requestId !== hashOpenRequestId ||
    getWallpaperDateFromHash() !== date
  ) {
    return
  }

  if (!item) {
    closeViewer()
    return
  }

  openViewer(item)
}

function handleWallpaperHistoryChange() {
  const hash = window.location.hash

  // =========================
  // AI 视界聚合页
  // =========================
  if (STORY_HASH_RE.test(hash)) {
    hashOpenRequestId++
    if (viewerVisible.value) {
      closeViewer()
    }
    void openStoryGallery({ updateUrl: false })
    return
  }

  // =========================
  // 独立页面：月份浏览 / 下载 / 关于
  // =========================
  const staticView = STATIC_HASH_VIEW[hash]

  if (staticView) {
    hashOpenRequestId++
    if (viewerVisible.value) {
      closeViewer()
    }

    if (staticView === 'months') {
      void openMonthBrowser({ updateUrl: false })
    } else if (staticView === 'download') {
      void openDownloadCenter({ updateUrl: false })
    } else {
      void openAboutPage({ updateUrl: false })
    }
    return
  }

  // =========================
  // 月份归档
  // =========================
  const monthMatch = hash.match(MONTH_HASH_RE)

  if (monthMatch) {
    const month = monthMatch[1]

    hashOpenRequestId++

    // 月份页面不应该保留详情弹窗。
    if (viewerVisible.value) {
      closeViewer()
    }

    // 如果已经是当前月份，不重复加载。
    if (selectedMonth.value === month) {
      return
    }

    void restoreMonthFromHash(month)
    return
  }

  // =========================
  // 壁纸详情
  // =========================
  const date = getWallpaperDateFromHash()

  if (!date) {
    hashOpenRequestId++
    closeViewer()

    // URL 返回首页时，清除任何独立页面状态。
    if (selectedMonth.value || transitionView.value !== 'home') {
      void returnToHome()
    }

    return
  }

  // 避免相同日期在浏览器历史变化中被重复加载。
  if (
    viewerVisible.value &&
    currentItem.value?.date === date
  ) {
    return
  }

  void openWallpaperFromHash(date)
}

function closeWallpaperModal() {
  if (getWallpaperDateFromHash()) {
    if (window.history.state?.wallpaperModal === true) {
      // 卡片打开的弹窗：回到之前的首页历史记录，由 popstate 负责关闭弹窗。
      window.history.back()
      return
    }

    // 直接访问分享链接：关闭弹窗但留在本站，不返回外部网站。
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }

  closeViewer()
}

const viewerVisible=ref(false)

const currentItem=ref(null)

/*
 * 首页主图固定展示数据里最新的一张。
 *
 * items 由 useBingData 按日期倒序维护，items[0] 即最新。
 * 不再随机切换，也不再预加载历史月份候选。
 */
const heroItem = computed(() => {
  const latest = items.value.find(item => {
    return (
      item?.date &&
      (item.preview || item.base64)
    )
  })

  return latest || null
})

/* 当前主图的农历/节日信息，随 heroItem 自动更新 */
const heroCalendar = computed(() => {
  return getCalendarInfo(heroItem.value?.date)
})

/* 距离下一个节日/节气的天数 */
const heroCountdown = computed(() => {
  return getFestivalCountdown(heroItem.value?.date)
})

/*
 * 主图强调色：取自壁纸主色调。
 * 亮色图用加深版、暗色图用提亮版，保证叠在图片上的文字与描边始终清晰。
 */
const heroAccentStyle = computed(() => {
  /*
   * 数据里的 color 是调色板对象（Vibrant / DarkVibrant / Muted ...），
   * 不是 hex 字符串。取色顺序与 WallpaperCard 的 accentColor 保持一致。
   */
  const palette = heroItem.value?.color || {}

  const color =
    (typeof palette === 'string' ? palette : '') ||
    palette.Vibrant ||
    palette.LightVibrant ||
    palette.Muted ||
    palette.DarkVibrant ||
    palette.LightMuted ||
    palette.DarkMuted ||
    ''

  const rgb = hexToRgb(color)

  if (!rgb) {
    return {}
  }

  const luminance =
    (
      0.2126 * rgb.r +
      0.7152 * rgb.g +
      0.0722 * rgb.b
    ) / 255

  const isDark = luminance < 0.5

  const accent = isDark
    ? mixHex(color, '#ffffff', 0.55)
    : mixHex(color, '#ffffff', 0.2)

  return {
    '--hero-accent': accent,
    '--hero-accent-strong': isDark
      ? mixHex(color, '#ffffff', 0.75)
      : mixHex(color, '#000000', 0.28),
    '--hero-accent-soft': isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(255, 255, 255, 0.26)'
  }
})

/*
 * 首页卡片列表：过滤掉与主图重复的那张。
 * 只在默认首页视图生效，搜索结果与月份视图保持原样。
 */
const cardItems = computed(() => {
  const list = displayResult.value

  if (
    transitionView.value !== 'home' ||
    searching.value ||
    !heroItem.value
  ) {
    return list
  }

  return list.filter(item => {
    return item.date !== heroItem.value.date
  })
})

// 背景切换参数：CSS 中 .ambient-background-layer.active 的淡入时长必须与之保持一致
const BACKGROUND_FADE_MS = 1500
const BACKGROUND_LOCK_MS = BACKGROUND_FADE_MS + 60
const BACKGROUND_HOVER_DEBOUNCE_MS = 130

const backgroundLayers = ref([
  null,
  null
])

const backgroundIndex = ref(0)
const leavingIndex = ref(-1)
let backgroundLeaveTimer = null
let backgroundSwitchTimer = null
let backgroundPendingFrame = null
let pendingBackgroundItem = null
// 动画锁定期最后一次悬停目标；解锁后立刻补切换，不再要求用户重新划入
let queuedBackgroundItem = null
let backgroundUnmounted = false

function isSameBackground(first, second) {
  if (!first || !second) return false
  if (first.date && second.date) return first.date === second.date
  return first.base64 === second.base64
}


const loadMoreTrigger=ref(null)

const activeMonth=ref('')
const scrollProgress=ref(0)
const atTop=ref(true)
const atBottom=ref(false)

/*
 * 主页面沉浸式浏览：
 * 顶部导航向上收起，底部导航向下收起，悬浮按钮再次点击恢复。
 * 不依赖屏幕宽度或运行环境，所有客户端一致可用。
 */
const chromeHidden=ref(false)
const siteHeader=ref(null)
const chromeHeaderHeight=ref(0)
let headerResizeObserver=null

function updateChromeHeaderHeight(){
  chromeHeaderHeight.value=siteHeader.value?.offsetHeight||0
}

function toggleChrome(){
  chromeHidden.value=!chromeHidden.value
  // 沉浸模式会收起 header 并裁掉浮层，先同步静默关掉「更多」面板
  if(chromeHidden.value && moreMenuOpen.value) dismissMoreMenu()
}

let scrollUpdateFrame=null
// 时间轴主动跳转目标
let timelineTargetMonth = null
// 时间轴主动跳转期间，暂时不根据滚动位置修改月份
let timelineScrolling=false

let observer=null




const sourceMenu = ref(null)
const sourceMenuOpen = ref(false)

/*
 * 手机端「更多」面板：把按月份、批量下载、GitHub 菜单收进一个下拉，
 * 功能不减少，顶栏只留品牌图标 + 搜索 + 一个「更多」按钮。
 */
const moreMenu = ref(null)
const moreMenuOpen = ref(false)
const moreOverlay = useOverlayHistory('header-more', () => {
  moreMenuOpen.value = false
})

function toggleMoreMenu() {
  if (moreMenuOpen.value) {
    moreOverlay.close()
    return
  }

  sourceMenuOpen.value = false
  moreMenuOpen.value = true
  moreOverlay.open()
}

/*
 * 程序性收起面板（点到面板外、或面板内打开了别的弹层）时绝不能走
 * history.back()：同一次点击里可能已经有新历史条目（图片详情 / 月份 /
 * 子弹层）压在上面，back() 会把它们一起回退掉，表现为「刚打开的预览
 * 自动退出」。这里只静默关 UI 并清掉自己那条历史标记。
 */
function dismissMoreMenu() {
  if (!moreMenuOpen.value) return

  moreOverlay.reset()
  moreMenuOpen.value = false

  const state = window.history.state || {}
  // 只有自己的条目仍在顶层时才清标记；别的层已占顶层就别动它的 state。
  if (state.overlayName === 'header-more') {
    window.history.replaceState(
      { ...state, overlayId: null, overlayName: null },
      '',
      window.location.href
    )
  }
}

/*
 * 面板里的「按月份 / 批量下载」会各自打开 Teleport 到 body 的全屏弹层，
 * 且它们自己也会 push 一条返回历史，捕获阶段先静默收起面板。
 */
function handleMoreMenuClick(event) {
  if (!moreMenuOpen.value) return
  if (!event.target.closest('.month-trigger, .bulk-download-trigger, .gallery-trigger')) return

  dismissMoreMenu()
}

function handleSourceMenuOutsideClick(event) {
  const menu = sourceMenu.value

  if (menu && !menu.contains(event.target)) {
    sourceMenuOpen.value = false
  }

  const more = moreMenu.value

  if (
    moreMenuOpen.value &&
    more &&
    !more.contains(event.target) &&
    !event.target.closest('.more-trigger')
  ) {
    dismissMoreMenu()
  }
}

function handleSourceMenuEscape(event) {
  if (event.key === 'Escape') {
    sourceMenuOpen.value = false
    if (moreMenuOpen.value) moreOverlay.close()
  }
}



/*
 * 触屏标记由 main.js 在挂载前写到 <html> 上，
 * 这里直接读同一个来源，保证 JS 与 CSS 判定完全一致。
 */
const isTouchDevice =
  typeof document !== 'undefined' &&
  document.documentElement.classList.contains('is-touch-device')

/**
 * 同时加载图片数量
 *
 * 移动端一次解码 9 张高清图会造成明显掉帧：解码、栅格化和
 * 布局插入挤在同一段时间里，快速滑动就直接卡住。触屏压到 4，
 * 桌面维持原来的 9，观感与加载速度不受影响。
 */
const IMAGE_CONCURRENCY = isTouchDevice ? 4 : 9



const imageLoadQueue=ref(new Set())


// idle loading loaded error
const imageStates=ref({})


const startedImages=new Set()


const loadingImages=new Set()

/*
 * 「最新」只代表今天更新的那张壁纸，不是壁纸库里日期最大的那张。
 * 用本地日期（不是 UTC），这样跨时区看到的「今天」和用户设备一致。
 */
function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const latestWallpaperDate = ref(getLocalDateKey())
let todayKeyTimer = 0


function getImageState(date){

  return (
    imageStates.value[date]?.state ||
    'idle'
  )

}

function setImageState(
  date,
  state
){

  imageStates.value={

    ...imageStates.value,

    [date]:{

      ...(imageStates.value[date]||{}),

      state

    }

  }

}



/**
 * 根据当前搜索状态决定加载哪些图片
 */
function getDisplayItems() {
  return displayResult.value
}



/**
 * 图片加载队列
 */
function fillImageLoadQueue() {
  const source = getDisplayItems()

  while (
    loadingImages.size <
    IMAGE_CONCURRENCY
  ) {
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

    // 标记：已经进入过加载流程
    startedImages.add(date)

    // 标记：当前正在加载
    loadingImages.add(date)

    // 更新状态
    setImageState(
      date,
      'loading'
    )

    // 注意：
    // 这里加入以后不要删除。
    // 它同时代表“该图片已经获得加载资格”。
    imageLoadQueue.value = new Set([
      ...imageLoadQueue.value,
      date
    ])
  }
}



function handleImageLoaded(date){


  loadingImages.delete(date)


  setImageState(
    date,
    'loaded'
  )


  fillImageLoadQueue()


}



function handleImageError(date){


  loadingImages.delete(date)


  setImageState(
    date,
    'error'
  )


  fillImageLoadQueue()


}




function retryImage(date){


  if(!date){

    return

  }



  startedImages.delete(date)



  imageStates.value={

    ...imageStates.value,

    [date]:{

      ...(imageStates.value[date]||{}),

      state:'idle',

      retryKey:
        (
          imageStates.value[date]
          ?.retryKey || 0
        ) + 1

    }

  }



  fillImageLoadQueue()


}



/**
 * 重试壁纸 JSON 加载。
 *
 * 不能只依赖 watch([result, items])：
 * items 可能是原地修改的数组，引用没有变化。
 * 请求结束后主动补充图片队列，确保新卡片开始加载。
 */
async function retryData() {
  try {
    await retry()
  } finally {
    await nextTick()

    fillImageLoadQueue()
    updateScrollState()
  }
}


// 搜索结果是 computed。原逻辑只在初次加载/图片完成后填队列，
// 搜索条件变化时没有重新触发，因此新出现的结果可能永久停留在 idle。
watch(
  [result, items, monthViewItems, transitionView],
  async () => {
    await nextTick()
    fillImageLoadQueue()
  },
  { flush: 'post' }
)

let historySearchRequestId=0

watch(
  [scope,keyword,date],
  async()=>{
    const requestId=++historySearchRequestId

    if(scope.value!=='all'){
      historySearchItems.value=[]
      await nextTick()
      fillImageLoadQueue()
      updateScrollState()
      return
    }

    historySearchItems.value=[]

    if(!keyword.value && !date.value){
      await nextTick()
      fillImageLoadQueue()
      updateScrollState()
      return
    }

    try{
      await historyIndex.load()

      const dates=historyIndex.search(
        keyword.value,
        date.value
      )

      if(requestId!==historySearchRequestId){
        return
      }

      // 为避免一个非常宽泛的关键词一次拉取几百个月 JSON，
      // 单次最多加载最近 180 个命中日期。
      // 索引本身仍然可以告诉用户总命中量。
      const datesToLoad=dates.slice(0,180)

      const loaded=await loadDates(datesToLoad)

      if(requestId!==historySearchRequestId){
        return
      }

      const dateSet=new Set(datesToLoad)

      historySearchItems.value=loaded
        .filter(item=>dateSet.has(item.date))
        .sort((a,b)=>b.date.localeCompare(a.date))

      await nextTick()
      fillImageLoadQueue()
      updateScrollState()
    }catch(error){
      if(requestId===historySearchRequestId){
        console.error('全历史搜索失败:',error)
      }
    }
  },
  {flush:'post'}
)


function openViewer(item){
  currentItem.value=item
  viewerVisible.value=true
  document.body.style.overflow='hidden'
}


/*
 * 鼠标划过卡片时切换背景。
 * 动画期间不打断当前淡入，但会记住最后一次悬停目标；动画结束后立刻补切换，
 * 避免用户必须把鼠标移出再移回才生效。
 */
function setBackground(item) {

  if (!item?.base64) {
    return
  }

  // 淡入动画进行中：只记录目标，不重启动画
  if (backgroundLeaveTimer !== null) {
    queuedBackgroundItem = item
    return
  }

  // 短防抖：快速滑过多张卡片期间不切换，停稳约 130ms 后才开始一次切换
  pendingBackgroundItem = item

  if (backgroundSwitchTimer !== null) {
    clearTimeout(backgroundSwitchTimer)
  }

  backgroundSwitchTimer = window.setTimeout(() => {
    backgroundSwitchTimer = null
    const target = pendingBackgroundItem
    pendingBackgroundItem = null
    if (!target) return

    // 防抖等待期间可能已经进入新一轮动画，改为排队而不是丢弃
    if (backgroundLeaveTimer !== null) {
      queuedBackgroundItem = target
      return
    }

    applyBackground(target)
  }, BACKGROUND_HOVER_DEBOUNCE_MS)
}


/*
 * 真正执行背景切换：新层在旧层之上平滑淡入覆盖，旧层满不透明托底，
 * 直到新层完全盖住后才撤下。全程两层都满不透明，亮度恒定、不闪。
 */
function applyBackground(item) {

  if (!item?.base64) {
    return
  }

  const current =
    backgroundLayers.value[
      backgroundIndex.value
    ]

  if (isSameBackground(current, item)) {
    // 目标与当前一致时，清掉队列里的同一目标，避免解锁后空转一次
    if (isSameBackground(queuedBackgroundItem, item)) {
      queuedBackgroundItem = null
    }
    return
  }

  // 兜底：动画锁定期不并发启动新动画，只记录最后一次目标
  if (backgroundLeaveTimer !== null) {
    queuedBackgroundItem = item
    return
  }

  updateIntroTheme(item)

  const nextIndex =
    backgroundIndex.value === 0
      ? 1
      : 0

  const nextLayers = [...backgroundLayers.value]
  nextLayers[nextIndex] = item
  backgroundLayers.value = nextLayers

  // 旧层保持满不透明托底，新层在它上面淡入覆盖
  leavingIndex.value =
    backgroundIndex.value

  backgroundIndex.value =
    nextIndex

  // 动画锁定时长 = 淡入时长 + 少量余量。期间只允许排队，不允许打断。
  backgroundLeaveTimer = window.setTimeout(() => {
    backgroundLeaveTimer = null

    // 旧层失去 leaving 后必须瞬间回到透明，不能带着一次缓慢淡出被下次复用，
    // 否则下一次切换会让新图从半透明突然出现，看起来就是“跳一下”。
    leavingIndex.value = -1

    const target = queuedBackgroundItem
    queuedBackgroundItem = null

    if (
      !target ||
      isSameBackground(
        target,
        backgroundLayers.value[backgroundIndex.value]
      )
    ) {
      return
    }

    // 等 Vue 把旧层复位为透明并提交到 DOM 后，再复用它淡入新图。
    // 这里必须用两帧 rAF：一帧只等 DOM 更新还不够，浏览器可能把复位和复用
    // 合并成同一次样式计算，导致 opacity 从 1 直接变 1，动画被吞掉。
    // 两帧之间会经过一次真实的样式计算/绘制，新层才会从 0 慢慢淡到 1。
    nextTick(() => {
      if (backgroundUnmounted) return

      backgroundPendingFrame = window.requestAnimationFrame(() => {
        backgroundPendingFrame = window.requestAnimationFrame(() => {
          backgroundPendingFrame = null
          if (backgroundUnmounted || backgroundLeaveTimer !== null) return
          applyBackground(target)
        })
      })
    })
  }, BACKGROUND_LOCK_MS)
}


function closeViewer(){
  viewerVisible.value=false
  currentItem.value=null
  document.body.style.overflow=''
  updateScrollState()
}



function changeViewer(item) {
  if (!item?.date) return

  currentItem.value = item

  const nextHash = `#${item.date}`
  if (window.location.hash === nextHash) return

  // 左右切换只更新当前历史记录：地址随图片变化，但后退仍可关闭整个弹窗。
  window.history.replaceState(
    {
      ...(window.history.state || {}),
      wallpaperDate: item.date,
    },
    '',
    `${window.location.pathname}${window.location.search}${nextHash}`,
  )
}




function scrollToMonth(month){

  if(!month?.firstDate){
    return
  }

  const target=document.getElementById(
    `wallpaper-${month.firstDate}`
  )

  if(!target){
    return
  }

  /*
   * 记录用户点击的目标月份
   */
  timelineTargetMonth=month.key

  /*
   * 立即激活。
   */
  activeMonth.value=month.key

  /*
   * 告诉滚动监听：
   * 现在是时间轴主动导航，不要抢着修改 activeMonth。
   */
  timelineScrolling=true


  /*
   * 不再使用 scrollIntoView。
   *
   * 因为 scrollIntoView 会把元素直接顶到 viewport 顶部，
   * 和你后面的 headerOffset=110 判断存在偏差。
   *
   * 改成自己计算最终 scrollTop。
   */
  const rect=target.getBoundingClientRect()

  const currentScrollTop=
    window.scrollY ||
    window.pageYOffset ||
    0

  /*
   * 你的 header 高度大约为 80~100px，
   * 这里使用和 updateActiveMonth 一致的 110px。
   */
  const headerOffset=110

  const targetTop=
    currentScrollTop +
    rect.top -
    headerOffset

  window.scrollTo({
    top:Math.max(0,targetTop),
    behavior:'smooth'
  })

  /*
   * 等平滑滚动结束。
   *
   * 这里不是简单地立即 updateActiveMonth，
   * 而是先确认页面已经接近目标位置。
   */
  waitForTimelineScrollEnd(
    month.key,
    target
  )
}

function waitForTimelineScrollEnd(
  monthKey,
  target
){

  let lastScrollY=
    window.scrollY ||
    window.pageYOffset ||
    0

  let stableFrames=0

  const check=()=>{

    const currentScrollY=
      window.scrollY ||
      window.pageYOffset ||
      0

    /*
     * 页面还在滚动
     */
    if(Math.abs(currentScrollY-lastScrollY)>0.5){

      lastScrollY=currentScrollY

      stableFrames=0

      requestAnimationFrame(check)

      return
    }

    /*
     * 连续多个 frame 没有明显变化，
     * 认为 smooth scroll 已经结束。
     */
    stableFrames++

    if(stableFrames<6){

      requestAnimationFrame(check)

      return
    }

    /*
     * 滚动完成。
     */
    timelineScrolling=false

    /*
     * 最终强制使用用户点击的月份。
     */
    activeMonth.value=monthKey

    timelineTargetMonth=null

    /*
     * 更新顶部/底部状态，
     * 但这里不要再让 updateActiveMonth()
     * 覆盖刚刚确定的月份。
     */
    updateScrollPositionOnly()

  }

  requestAnimationFrame(check)
}

function updateScrollPositionOnly(){

  const doc=document.documentElement

  const scrollTop=
    window.scrollY ||
    window.pageYOffset ||
    0

  const maxScroll=
    Math.max(
      0,
      doc.scrollHeight-window.innerHeight
    )

  scrollProgress.value=
    maxScroll===0
      ? 0
      : Math.min(
          100,
          Math.max(
            0,
            (scrollTop/maxScroll)*100
          )
        )

  atTop.value=
    scrollTop<=8

  atBottom.value=
    scrollTop>=maxScroll-8
}

function scrollToTop(){
  window.scrollTo({top:0,behavior:'smooth'})
}

function scrollToBottom(){
  window.scrollTo({top:document.documentElement.scrollHeight,behavior:'smooth'})
}

function updateActiveMonth(){

  if(viewerVisible.value){
    return
  }

  /*
   * 如果是时间轴主动跳转，
   * 不允许普通滚动检测覆盖用户点击的月份。
   */
  if(timelineScrolling){

    if(timelineTargetMonth){

      activeMonth.value=timelineTargetMonth

    }

    return
  }

  const cards=Array.from(
    document.querySelectorAll('.wallpaper-card')
  )

  if(!cards.length){
    return
  }

  /*
   * 使用距离顶部最近的卡片作为当前卡片。
   *
   * 不再使用“最后一个 top <= 110px”的方式，
   * 避免点击月份后出现临界位置判断错误。
   */
  const headerOffset=110

  let currentCard=cards[0]

  let bestDistance=Infinity

  for(const card of cards){

    const rect=card.getBoundingClientRect()

    const distance=Math.abs(
      rect.top-headerOffset
    )

    if(distance<bestDistance){

      bestDistance=distance

      currentCard=card

    }
  }

  const date=currentCard.id.replace(
    'wallpaper-',
    ''
  )

  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){
    return
  }

  activeMonth.value=date.slice(0,7)
}

/*
 * activeMonth 的计算要对页面上每一张卡片做一次 getBoundingClientRect，
 * 这是一次强制整页布局读取。滚动时每帧执行，卡片越多开销越大，
 * 快速滑动时会把主线程占满——表现就是页面卡顿、图片揭幕跟着掉帧。
 *
 * 滚动路径改成约 8 次/秒的低频更新；滚动停止后再补一次，
 * 保证时间轴最终落点仍然准确。非滚动调用（视图切换等）不节流。
 */
const ACTIVE_MONTH_THROTTLE_MS = 120
let lastActiveMonthAt = 0
let activeMonthTrailingTimer = null

function updateScrollState(force = true){
  const doc=document.documentElement
  const scrollTop=window.scrollY||window.pageYOffset||0
  const maxScroll=Math.max(0,doc.scrollHeight-window.innerHeight)
  scrollProgress.value=maxScroll===0?0:Math.min(100,Math.max(0,(scrollTop/maxScroll)*100))
  atTop.value=scrollTop<=8
  atBottom.value=scrollTop>=maxScroll-8

  if(!force){
    const now=performance.now()
    const elapsed=now-lastActiveMonthAt

    if(elapsed<ACTIVE_MONTH_THROTTLE_MS){
      // 本次跳过：安排一次收尾更新，避免停在两次节流之间导致高亮月份不准
      if(activeMonthTrailingTimer===null){
        activeMonthTrailingTimer=window.setTimeout(()=>{
          activeMonthTrailingTimer=null
          lastActiveMonthAt=performance.now()
          updateActiveMonth()
        },ACTIVE_MONTH_THROTTLE_MS-elapsed)
      }
      return
    }

    lastActiveMonthAt=now
  }

  updateActiveMonth()
}

function handleWindowScroll(){
  if(scrollUpdateFrame!==null){
    return
  }
  scrollUpdateFrame=requestAnimationFrame(()=>{
    updateScrollState(false)
    scrollUpdateFrame=null
  })
}

let mouseMoveFrame = null
let mouseEnergyTimer = null

function handleMouseMove(event){

  /*
   * 触屏滚动时 WebView 仍会派发合成的 mousemove。
   * 继续写 --mouse-x / --mouse-y / --mouse-energy，会让两个全屏背景层的
   * blur() / saturate() 滤镜持续重算，是移动端快速滑动卡顿的主要来源之一。
   */
  if(isTouchDevice){
    return
  }


  const pointerX = event.clientX
  const pointerY = event.clientY

  if (mouseMoveFrame !== null) {
    return
  }

  mouseMoveFrame = requestAnimationFrame(() => {
    const x =
      (
        pointerX /
        window.innerWidth -
        0.5
      ) * 2

    const y =
      (
        pointerY /
        window.innerHeight -
        0.5
      ) * 2

    document.documentElement.style.setProperty(
      '--mouse-x',
      x.toFixed(3)
    )

    document.documentElement.style.setProperty(
      '--mouse-y',
      y.toFixed(3)
    )

    document.documentElement.style.setProperty(
      '--mouse-energy',
      '1'
    )

    if (mouseEnergyTimer !== null) {
      clearTimeout(mouseEnergyTimer)
    }

    mouseEnergyTimer = setTimeout(() => {
      document.documentElement.style.setProperty(
        '--mouse-energy',
        '0'
      )

      mouseEnergyTimer = null
    }, 420)

    mouseMoveFrame = null
  })
}


async function handleLoadMore(entries) {
  if (selectedMonth.value || transitionView.value !== 'home') {
    return
  }

  if (!entries[0]?.isIntersecting) {
    return
  }

  if (searching.value) {
    return
  }

  if (
    loading.value ||
    initialLoading.value ||
    noMore.value
  ) {
    return
  }

  const addedItems =
    await loadNextMonth()

  if (addedItems.length > 0) {
    await nextTick()

    fillImageLoadQueue()
  }
}

function resetHomeImageLoadState() {
  loadingImages.clear()

  imageLoadQueue.value = new Set()

  startedImages.clear()

  imageStates.value = {}
}

const EXIT_CONFIRM_INTERVAL = 2000
const exitConfirmVisible = ref(false)
let lastBackPressedAt = 0
let exitConfirmTimer = null

function clearExitConfirmation() {
  lastBackPressedAt = 0
  exitConfirmVisible.value = false
  if (exitConfirmTimer) {
    clearTimeout(exitConfirmTimer)
    exitConfirmTimer = null
  }
}

function confirmExit() {
  const now = Date.now()
  if (now - lastBackPressedAt <= EXIT_CONFIRM_INTERVAL) {
    clearExitConfirmation()
    CapacitorApp.exitApp()
    return
  }

  lastBackPressedAt = now
  exitConfirmVisible.value = true
  if (exitConfirmTimer) clearTimeout(exitConfirmTimer)
  exitConfirmTimer = window.setTimeout(clearExitConfirmation, EXIT_CONFIRM_INTERVAL)
}

onMounted(async () => {
  // Android 返回由原生事件统一派发：先关最上层弹层，再退详情/月份页，最后退出。
  setNativeBackActivityHandler(clearExitConfirmation)
  setNativeBackFallback(async () => {
    if (viewerVisible.value) {
      clearExitConfirmation()
      closeWallpaperModal()
      return
    }
    if (selectedMonth.value || transitionView.value !== 'home') {
      clearExitConfirmation()
      await returnToHome()
      return
    }
    confirmExit()
  })

  window.addEventListener('popstate', handleWallpaperHistoryChange)
  window.addEventListener('scroll', handleWindowScroll, { passive: true })

  // 页面长期不刷新时也能在跨过零点后自动切换「最新」归属
  todayKeyTimer = window.setInterval(() => {
    latestWallpaperDate.value = getLocalDateKey()
  }, 60 * 1000)

  // 触屏没有鼠标视差，不注册监听，避免滚动时反复写全局 CSS 变量
  if(!isTouchDevice){
    window.addEventListener('mousemove', handleMouseMove, { passive: true })
  }

  // 记录头部真实高度，隐藏时用负 margin 收回占位，让主图贴顶
  updateChromeHeaderHeight()

  if (siteHeader.value && typeof ResizeObserver !== 'undefined') {
    headerResizeObserver = new ResizeObserver(
      updateChromeHeaderHeight
    )
    headerResizeObserver.observe(siteHeader.value)
  }

  document.addEventListener('click', handleSourceMenuOutsideClick)
  document.addEventListener('keydown', handleSourceMenuEscape)

  // 先判断 URL 决定初始化目标，避免月份链接闪现首页。
  const hash = window.location.hash

  // 独立页面链接：先备好首页数据作为背景，再进入对应页面。
  const initialStaticView = STATIC_HASH_VIEW[hash]

  if (initialStaticView) {
    setHomeSeo()

    // 先进入目标页面，避免历史索引或壁纸 JSON 慢时先闪一帧首页。
    if (initialStaticView === 'months') {
      await openMonthBrowser({ updateUrl: false })
    } else if (initialStaticView === 'download') {
      await openDownloadCenter({ updateUrl: false })
    } else {
      await openAboutPage({ updateUrl: false })
    }

    // 背景与首页数据继续补齐，不影响当前页面展示。
    await initializeHome()
    return
  }

  // 聚合页链接：直接进入故事视图，并加载一张壁纸作为背景，避免刷新后白底。
  if (STORY_HASH_RE.test(hash)) {
    setHomeSeo()
    await openStoryGallery({ updateUrl: false })

    // 背景层依赖壁纸数据；刷新直达聚合页时没有首页数据，这里补一份并设置背景。
    await loadInitial()
    if (items.value.length && items.value[0]?.base64) {
      applyBackground(items.value[0])
    }
    return
  }

  const monthMatch = hash.match(MONTH_HASH_RE)

  if (monthMatch) {
    setHomeSeo()

    resetHomeImageLoadState()

    // 直接恢复月份，不初始化首页精选主图和首页数据。
    await restoreMonthFromHash(monthMatch[1])

    // 月份链接无效或恢复失败时，再退回正常首页。
    if (!selectedMonth.value) {
      await initializeHome()
    }

    return
  }

  // 非月份链接，正常初始化首页。
  await initializeHome()

  // 只按当前 URL 恢复详情，不记录或重放上一次打开的页面。
  const date = getWallpaperDateFromHash()

  if (date) {
    await openWallpaperFromHash(date)
  }
})


async function initializeHome() {
  setHomeSeo()

  resetHomeImageLoadState()

  // 1. 加载当前月份数据。
  await loadInitial()

  /*
   * 2. 主图固定取 items 中最新的一张，由 heroItem computed 自动计算。
   * 不再预加载历史月份候选，也不需要随机选择。
   */
  await nextTick()

  // 3. 设置首页背景。
  if (
    items.value.length > 0 &&
    items.value[0]?.base64
  ) {
    setBackground(items.value[0])
  }

  // 4. 继续原来的首页图片加载队列。
  fillImageLoadQueue()

  updateScrollState()

  // 5. 保留原来的无限滚动监听。
  if (!observer && loadMoreTrigger.value) {
    observer = new IntersectionObserver(
      handleLoadMore,
      {
        rootMargin: '800px 0px'
      }
    )

    observer.observe(loadMoreTrigger.value)
  }
}



onBeforeUnmount(()=>{

  clearExitConfirmation()
  setNativeBackActivityHandler(null)

  if (todayKeyTimer) {
    window.clearInterval(todayKeyTimer)
    todayKeyTimer = 0
  }

  if (themeSweepTimer) {
    clearTimeout(themeSweepTimer)
    themeSweepTimer = null
  }

  headerResizeObserver?.disconnect()
  headerResizeObserver=null

  window.removeEventListener('popstate', handleWallpaperHistoryChange)


  document.removeEventListener(
    'click',
    handleSourceMenuOutsideClick
  )

  document.removeEventListener(
    'keydown',
    handleSourceMenuEscape
  )


  if(observer){
    observer.disconnect()
  }
  window.removeEventListener('scroll',handleWindowScroll)
  window.removeEventListener('mousemove',handleMouseMove)
  if(scrollUpdateFrame!==null){
    cancelAnimationFrame(scrollUpdateFrame)
  }
  if(activeMonthTrailingTimer!==null){
    clearTimeout(activeMonthTrailingTimer)
    activeMonthTrailingTimer=null
  }
  if(mouseMoveFrame !== null){
    cancelAnimationFrame(mouseMoveFrame)
  }
  if (mouseEnergyTimer !== null) {
    clearTimeout(mouseEnergyTimer)
  }
  backgroundUnmounted = true
  if (backgroundLeaveTimer !== null) {
    clearTimeout(backgroundLeaveTimer)
    backgroundLeaveTimer = null
  }
  if (backgroundSwitchTimer !== null) {
    clearTimeout(backgroundSwitchTimer)
    backgroundSwitchTimer = null
  }
  if (backgroundPendingFrame !== null) {
    cancelAnimationFrame(backgroundPendingFrame)
    backgroundPendingFrame = null
  }
  pendingBackgroundItem = null
  queuedBackgroundItem = null
  document.body.style.overflow=''
})


function hexToRgb(value) {

  if (
    typeof value !== 'string'
  ) {
    return null
  }


  const hex =
    value
      .trim()
      .replace('#', '')


  if (
    !/^[0-9a-fA-F]{6}$/.test(hex)
  ) {
    return null
  }


  return {

    r:
      parseInt(
        hex.slice(0,2),
        16
      ),

    g:
      parseInt(
        hex.slice(2,4),
        16
      ),

    b:
      parseInt(
        hex.slice(4,6),
        16
      )

  }

}


function mixHex(
  a,
  b,
  weight = .5
) {

  const first =
    hexToRgb(a)

  const second =
    hexToRgb(b)


  if (
    !first ||
    !second
  ) {
    return b
  }


  const w =
    Math.max(
      0,
      Math.min(
        1,
        weight
      )
    )


  const mix =
    (x,y) =>
      Math.round(
        x + (y-x)*w
      )


  return `rgb(
    ${mix(first.r,second.r)},
    ${mix(first.g,second.g)},
    ${mix(first.b,second.b)}
  )`
}


function updateIntroTheme(item) {

  const rgb =
    hexToRgb(item?.color)


  if (!rgb) {
    return
  }


  const luminance =
    (
      0.2126 * rgb.r +
      0.7152 * rgb.g +
      0.0722 * rgb.b
    ) / 255


  const darkBackground =
    luminance < 0.48


  const titleColor =
    darkBackground

      ? mixHex(
          item.color,
          '#ffffff',
          .72
        )

      : mixHex(
          item.color,
          '#111111',
          .62
        )


  document.documentElement.style.setProperty(
    '--intro-title-color',
    titleColor
  )


  document.documentElement.style.setProperty(
    '--intro-muted-color',

    darkBackground

      ? 'rgba(255,255,255,.62)'

      : 'rgba(25,25,25,.52)'
  )


  document.documentElement.style.setProperty(
    '--intro-shadow',

    darkBackground

      ? '0 3px 26px rgba(0,0,0,.34)'

      : '0 2px 22px rgba(255,255,255,.42)'
  )
}


</script>


<style scoped>
/* =========================================================
   主题切换：高光扫过动画
   ========================================================= */

.theme-sweep {
  position: fixed;

  inset: 0;

  z-index: 10030;

  overflow: hidden;

  pointer-events: none;
}

.theme-sweep::before {
  content: '';

  position: absolute;

  top: -30%;
  bottom: -30%;
  left: 0;

  /* 手机竖屏下 62vw 已经占到屏幕大半，峰值 0.78 的白光扫过去
     整屏会像闪了一下白的；收窄到 46vw，亮度也压低一档。 */
  width: 46vw;

  /* 一条斜向柔光带：中心是亮白，两侧带一点冷色，浅色深色下都看得见 */
  background: linear-gradient(
    100deg,
    transparent 0%,
    rgba(168, 186, 255, 0.08) 26%,
    rgba(255, 255, 255, 0.34) 48%,
    rgba(255, 255, 255, 0.44) 52%,
    rgba(168, 186, 255, 0.08) 74%,
    transparent 100%
  );

  filter: blur(2px);

  transform: translateX(-90%) skewX(-14deg);

  /* 独立合成层：transform 动画只在 GPU 上播放，不逐帧重画渐变 */
  will-change: transform;

  animation: theme-sweep-run 0.85s cubic-bezier(0.45, 0, 0.25, 1) forwards;
}

/* 深色主题下白光已经足够明显，适当压低避免刺眼 */
html[data-theme="dark"] .theme-sweep::before {
  background: linear-gradient(
    100deg,
    transparent 0%,
    rgba(168, 186, 255, 0.04) 26%,
    rgba(255, 255, 255, 0.12) 48%,
    rgba(255, 255, 255, 0.16) 52%,
    rgba(168, 186, 255, 0.04) 74%,
    transparent 100%
  );
}

@keyframes theme-sweep-run {
  from {
    transform: translateX(-90%) skewX(-14deg);
  }

  to {
    transform: translateX(240%) skewX(-14deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .theme-sweep {
    display: none;
  }
}


/* =========================================================
   页面骨架与首屏样式（由全局 style.css 迁入，仅作用于本组件）
   ========================================================= */



.app {
  position: relative;

  min-height: 100vh;

  isolation: isolate;
}




/* ================================
   Ambient Wallpaper Background
================================ */

.ambient-background {
  position: fixed;

  inset: 0;

  overflow: hidden;

  pointer-events: none;

  z-index: 0;

  /*
   * 兜底底色：与 body 同色，切换瞬间即使出现透明间隙也不会闪白。
   * 用 background-color 做过渡，和背景层的滤镜、蒙层同步变亮变暗，
   * 避免「底色先跳、壁纸后跟」被看成一次提亮。
   */
  background-color: #f7f7f7;

  transition: background-color 0.45s ease;
}

html[data-theme="dark"] .ambient-background {
  background-color: #101010;
}


.ambient-background-layer {
  position: absolute;
  inset: -10%;

  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;

  /*
   * 滤镜在浅色 / 深色下必须完全一致，切主题时「一点都不变」。
   *
   * 之前浅色是 blur+saturate+brightness(1)、深色是 blur+saturate+brightness(0.7)，
   * 想靠 0.45s 过渡把亮度插值过去。问题是这层是整屏 1440×3200，
   * 24px 模糊每帧重算一次，移动端根本跑不动，浏览器只能把栅格降到
   * 低分辨率应急 —— 表现就是切主题瞬间整页糊掉、还夹一帧白屏。
   *
   * 所以变暗不再靠滤镜，改由下面的 .ambient-background-wash 用纯色蒙层
   * 交叉淡入完成（纯色层走合成器，代价接近零）。
   */
  filter: blur(42px) saturate(1.1);

  transform:
    translate3d(
      calc(var(--mouse-x, 0) * 6px),
      calc(var(--mouse-y, 0) * 6px),
      0
    )
    scale(
      calc(
        1.12 +
        var(--mouse-energy, 0) * 0.006
      )
    );

  /* 双缓冲交叉淡入：平时完全透明，切换时淡入到 1 完全盖住旧层。
     冲淡改用独立的 .ambient-background-wash 纯色层，观感与原先的半透明一致，
     但层本体始终不透，任意时刻总有一层铺满，杜绝透底闪白与亮度跳变。 */
  opacity: 0;

  z-index: 0;

  /* 关键：普通层不带 opacity 过渡。旧层撤下时必须瞬间回到 0，
     否则它会带着 1.5s 淡出被下次复用，新图从中途透明度出现就会跳一下。
     只有 active / leaving 层才启用下面的 opacity 过渡。
     滤镜不再参与过渡（切主题时它根本不变），省掉整屏模糊的逐帧重算。 */
  transition:
    transform 0.8s cubic-bezier(.2, .8, .2, 1);

  /*
   * 两个背景层常驻 GPU 合成层，避免 active/leaving 间来回切换时
   * 合成层反复创建销毁带来的撕裂。
   *
   * 这里不再声明 filter：滤镜已经是静态值，声明它只会让浏览器
   * 一直保留一份整屏模糊纹理（约 20MB/层），内存吃紧时反而更容易
   * 触发「整页降分辨率」。
   */
  will-change:
    opacity,
    transform;
}

/*
 * 冲淡层：把满不透明的壁纸压到原先约 0.68 的观感（透出约 32% 底色）。
 *
 * 它是一块纯色层，压在两个模糊层之上、蒙层之下，不在任何 filter 子树里。
 * 主题切换只改它的 background-color —— 一次纯色重绘，
 * 不会触发整屏模糊重算，也就不会再把整页栅格拖崩。
 */
.ambient-background-wash {
  position: absolute;

  inset: 0;

  /* 压在两块壁纸层（z 0/1/2）之上，蒙层照旧在它后面 */
  z-index: 3;

  background-color: rgba(247, 247, 247, 0.32);

  transition: background-color 0.45s ease;

  pointer-events: none;
}

/* 深色：叠一层深色底，等效替代原来的 brightness(0.7) */
html[data-theme="dark"] .ambient-background-wash {
  background-color: rgba(11, 12, 15, 0.54);
}

/* 正在淡入的新层 / 满不透明托底的旧层：只有这两种状态需要 opacity 过渡 */
.ambient-background-layer.active,
.ambient-background-layer.leaving {
  opacity: 1;

  transition:
    opacity 1.5s cubic-bezier(.25, 0.1, .25, 1),
    transform 0.8s cubic-bezier(.2, .8, .2, 1);
}

/* 正在淡入的新层：盖在最上，缓慢淡入到完全不透明 */
.ambient-background-layer.active {
  z-index: 2;
}

/* 即将退场的旧层：保持满不透明作为托底，直到新层完全覆盖后再瞬间撤下 */
.ambient-background-layer.leaving {
  z-index: 1;
}



.ambient-background-overlay {
  position: absolute;
  inset: 0;

  /*
   * 这里本身不绘制。浅色 / 深色两套蒙层分别由 ::before / ::after 承担，
   * 靠 opacity 交叉淡入淡出。
   *
   * 原来直接对 gradient 的 background 做 0.45s 过渡，但 gradient 在多数
   * WebView 里不参与插值，等于切换瞬间直接换图 —— 白蒙层一秒变深蒙层，
   * 整屏亮度突变，就是背景闪的来源之一。
   */
}

.ambient-background-overlay::before,
.ambient-background-overlay::after {
  content: '';

  position: absolute;
  inset: 0;

  pointer-events: none;

  transition: opacity 0.45s ease;
}

/* 浅色蒙层：淡淡一层白，把壁纸抬亮 */
.ambient-background-overlay::before {
  background:
    radial-gradient(
      circle at 50% 35%,
      rgba(255, 255, 255, var(--ambient-overlay-glow)),
      transparent 48%
    ),
    linear-gradient(
      180deg,
      rgba(255, 255, 255, var(--ambient-overlay-top)) 0%,
      rgba(255, 255, 255, var(--ambient-overlay-mid)) 42%,
      rgba(255, 255, 255, var(--ambient-overlay-bottom)) 100%
    );

  opacity: 1;
}

/* 深色蒙层：压暗壁纸，避免整页发灰 */
.ambient-background-overlay::after {
  background:
    radial-gradient(
      circle at 50% 35%,
      rgba(255, 255, 255, calc(var(--ambient-overlay-glow) * 0.5)),
      transparent 48%
    ),
    linear-gradient(
      180deg,
      rgba(10, 11, 13, calc(var(--ambient-overlay-top) + 0.42)) 0%,
      rgba(10, 11, 13, calc(var(--ambient-overlay-mid) + 0.46)) 42%,
      rgba(10, 11, 13, calc(var(--ambient-overlay-bottom) + 0.5)) 100%
    );

  opacity: 0;
}

/* 两层同时按同一时长交叉：总遮蔽是两端的线性插值，中间不会出现亮度低谷 */
html[data-theme="dark"] .ambient-background-overlay::before {
  opacity: 0;
}

html[data-theme="dark"] .ambient-background-overlay::after {
  opacity: 1;
}

/*
 * 深色主题下背景层的 filter 与浅色完全一致，这里故意不再覆写。
 * 一切都靠 .ambient-background-wash / .ambient-background-overlay 的纯色层
 * 交叉淡入完成，切主题时整屏模糊一次都不用重算。
 */


/* ================================
   Header
================================ */

.site-header {
  position: sticky;
  top: 0;

  z-index: 100;

  /* 透明状态栏下由顶栏自己让出系统状态栏的高度，内容不再与状态栏文字重叠。
     env() 在桌面浏览器 / 老 WebView 里为 0，不影响原有布局。 */
  padding-top: env(safe-area-inset-top, 0px);

  border-bottom: 1px solid rgba(0, 0, 0, 0.055);

  background: rgba(247, 247, 247, 0.72);

  backdrop-filter: blur(22px) saturate(140%);
  -webkit-backdrop-filter: blur(22px) saturate(140%);
}


.header-inner {
  width: min(1500px, calc(100% - 44px));

  height: 64px;

  margin: 0 auto;

  display: flex;
  align-items: center;
  justify-content: space-between;
}


.brand {
  display: flex;
  align-items: center;

  gap: 10px;

  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: 12px;
  transition: opacity 0.2s ease;
}

.brand:hover { opacity: 0.72; }
.brand:active { opacity: 0.55; }
.brand:focus-visible { outline: 2px solid #9588df; outline-offset: 4px; }


.brand-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.brand-icon {
  width: 32px;
  height: 32px;

  display: flex;
  align-items: center;
  justify-content: center;

  border-radius: 9px;

  color: #fff;
  background: #111;

  font-size: 15px;
  font-weight: 800;
}


.brand-title {
  font-size: 14px;
  font-weight: 700;
}


.brand-subtitle {
  margin-top: 1px;

  font-size: 10px;

  color: #999;

  letter-spacing: 0.15px;
}


.header-info {
  color: #999;

  font-size: 11px;
}



/* ================================
   Main
================================ */

.main-content {
  position: relative;

  z-index: 1;

  width: min(1500px, calc(100% - 44px));

  margin: 0 auto;

  /* 底部固定页脚的占位，搜索结果较少时也能完整看到最后一张 */
  padding-bottom: calc(
    var(--footer-space) + env(safe-area-inset-bottom, 0px)
  );
  transition: padding-bottom 0.34s cubic-bezier(.4, 0, .2, 1);
}

/* 隐藏导航时页脚也会滑出，底部只保留一点呼吸空间 */
.app.chrome-hidden .main-content {
  padding-bottom: calc(
    var(--chrome-hidden-gap) + env(safe-area-inset-bottom, 0px)
  );
}



/* ================================
   Featured Wallpaper Hero
================================ */

.hero-section {
  margin: 30px 0 24px;
}


.hero-image {
  position: relative;
  isolation: isolate;
  overflow: hidden;

  width: 100%;
  aspect-ratio: 16 / 7;
  min-height: 340px;
  max-height: 620px;

  border: 0;
  box-shadow: none;

  border-radius: 22px;

  background: #24282c;


  /* 保留原卡片的轻盈质感 */
  transform: translateY(0);
  transition:
    transform 0.45s cubic-bezier(.2, .8, .2, 1),
    box-shadow 0.45s ease;
}


.hero-photo {
  position: absolute;
  inset: 0;
  z-index: -2;

  width: 100%;
  height: 100%;

  display: block;
  object-fit: cover;
  object-position: center;

  transform: scale(1.005);
  filter: brightness(1);

  transition:
    transform 0.8s cubic-bezier(.2, .8, .2, 1),
    filter 0.5s ease;
}


/* 比旧版更柔和的遮罩 */
.hero-shade {
  position: absolute;
  inset: 0;
  z-index: -1;

  pointer-events: none;

  background:
    linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.16) 0%,
      rgba(255, 255, 255, 0.05) 18%,
      transparent 36%,
      rgba(0, 0, 0, 0.12) 54%,
      rgba(0, 0, 0, 0.70) 100%
    );
}


/* 左上角品牌 */
.hero-brand {
  position: absolute;
  top: 22px;
  left: 24px;
  z-index: 2;

  display: flex;
  align-items: center;

  max-width: calc(100% - 48px);
}


.hero-brand-card {
  display: inline-flex;
  align-items: center;
  gap: 12px;

  padding: 10px 16px 10px 12px;

  border: 1px solid rgba(255, 255, 255, 0.34);
  border-radius: 14px;

  background: rgba(255, 255, 255, 0.22);

  backdrop-filter: blur(16px) saturate(130%);
  -webkit-backdrop-filter: blur(16px) saturate(130%);

  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 8px 24px rgba(0, 0, 0, 0.10);
}


/* 品牌印记：一枚带光点的方形徽记 */
.hero-brand-mark {
  position: relative;

  width: 26px;
  height: 26px;
  flex: 0 0 26px;

  border: 1.5px solid
    var(--hero-accent-strong, rgba(255, 255, 255, 0.92));
  border-radius: 8px;

  background: var(--hero-accent-soft, rgba(255, 255, 255, 0.16));

  transform: rotate(-8deg);
}

.hero-brand-mark::before {
  content: '';

  position: absolute;
  top: 50%;
  left: 50%;

  width: 10px;
  height: 10px;

  border-radius: 50%;

  background: var(--hero-accent, #fff);

  transform: translate(-50%, -50%);
}

.hero-brand-mark::after {
  content: '';

  position: absolute;
  top: 3px;
  right: 3px;

  width: 5px;
  height: 5px;

  border-radius: 50%;

  background: var(--hero-accent-strong, rgba(255, 255, 255, 0.75));
}


.hero-brand-copy h1 {
  margin: 0;

  color: #fff;
  font-family: "DingTalk JinBuTi", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: clamp(21px, 2vw, 26px);
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: 1.5px;

  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.18);
}


.hero-brand-copy p {
  margin: 5px 0 0;

  color: rgba(255, 255, 255, 0.9);
  font-size: 10px;
  line-height: 1.4;
  letter-spacing: 2px;
}


/* 右上角操作 */
.hero-top {
  position: absolute;
  top: 22px;
  right: 22px;
  z-index: 2;

  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 9px;
}


/* 保持朴素胶囊形制，但用壁纸主色调着色，与节日徽标同一套语言 */
.hero-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  min-height: 32px;
  padding: 0 12px;

  color: #fff;
  background: var(--hero-accent-soft, rgba(20, 20, 20, 0.24));

  border: 1px solid var(--hero-accent, rgba(255, 255, 255, 0.28));
  border-radius: 999px;

  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);

  font-size: 11px;
  white-space: nowrap;
}

/* 「今日最新」左侧的主色小点：与卡片节日徽标里的色点呼应 */
.hero-label:not(.hero-festival-badge)::before {
  content: '';

  width: 6px;
  height: 6px;
  flex: 0 0 6px;

  border-radius: 50%;

  background: var(--hero-accent-strong, #fff);
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.22);
}


/* 节日徽标沿用朴素胶囊形制，改由壁纸主色调着色 */
.hero-festival-badge {
  color: var(--hero-accent-strong, #fff);
  background: var(--hero-accent-soft, rgba(255, 255, 255, 0.2));
  border-color: var(--hero-accent, rgba(255, 255, 255, 0.4));
  font-weight: 700;
}


/* ================================
   深色模式：主图区
   ================================ */

/* 主图里的白色毛玻璃胶囊在深色下改为深色玻璃，避免局部过亮 */
html[data-theme="dark"] .hero-brand-card {
  background: rgba(16, 18, 22, 0.42);
  border-color: rgba(255, 255, 255, 0.2);
}

/* 深色下背景更暗，但主色描边保留，避免「今日最新」丢掉主色调 */
html[data-theme="dark"] .hero-label {
  background: rgba(16, 18, 22, 0.46);
  border-color: var(--hero-accent, rgba(255, 255, 255, 0.2));
}

html[data-theme="dark"] .hero-shade {
  background:
    linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.2) 0%,
      rgba(0, 0, 0, 0.06) 20%,
      transparent 38%,
      rgba(0, 0, 0, 0.2) 56%,
      rgba(0, 0, 0, 0.78) 100%
    );
}

html[data-theme="dark"] .hero-photo {
  filter: brightness(0.95) saturate(0.97);
}

@media (hover: hover) and (pointer: fine) {
  html[data-theme="dark"] .hero-image:hover .hero-photo {
    filter: brightness(1) saturate(1);
  }
}

/* 主图 CTA：深色下不要整块纯白，改成浅灰底深色字 */
html[data-theme="dark"] .hero-view-button {
  color: #14161a;
  background: rgba(198, 205, 213, 0.88);
  border-color: rgba(255, 255, 255, 0.18);
}

html[data-theme="dark"] .hero-view-button:hover {
  background: rgba(216, 223, 230, 0.94);
}

html[data-theme="dark"] .hero-image {
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.4);
}

@media (hover: hover) and (pointer: fine) {
  html[data-theme="dark"] .hero-image:hover {
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
  }
}


/* 底部文案 */
.hero-content {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2;

  max-width: 900px;
  padding: 30px 30px 28px;

  color: #fff;
}


/*
 * 信息带：日期 / 农历 / 节日倒数聚在一行，
 * 左侧一条主色短线作为这一组的视觉锚点。
 */
.hero-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;

  padding-left: 11px;

  border-left: 2px solid var(--hero-accent-strong, rgba(255, 255, 255, 0.8));

  color: rgba(255, 255, 255, 0.86);
  font-size: 12px;
  letter-spacing: 0.3px;
}

.hero-meta time {
  color: rgba(255, 255, 255, 0.95);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 1px;
  font-weight: 700;
}

/* 淡色分隔点 */
.hero-meta-sep {
  width: 3px;
  height: 3px;
  flex: 0 0 3px;

  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
}

.hero-meta-lunar {
  color: rgba(255, 255, 255, 0.82);
  font-size: 12px;
  letter-spacing: 0.3px;
  white-space: nowrap;
}

/* 倒数收进信息带，做成一枚主色调小胶囊，不再单独占一行 */
.hero-countdown-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;

  padding: 3px 9px;

  color: rgba(255, 255, 255, 0.92);
  background: var(--hero-accent-soft, rgba(255, 255, 255, 0.16));
  border: 1px solid var(--hero-accent, rgba(255, 255, 255, 0.3));
  border-radius: 999px;

  font-size: 11px;
  line-height: 1.5;
  white-space: nowrap;

  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.hero-countdown-dot {
  width: 5px;
  height: 5px;
  flex: 0 0 5px;

  border-radius: 50%;
  background: var(--hero-accent-strong, #fff);
}

.hero-countdown-chip strong {
  color: var(--hero-accent-strong, #fff);
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}


.hero-content h2 {
  margin: 11px 0 7px;

  color: #fff;
  font-size: clamp(26px, 3vw, 42px);
  line-height: 1.15;
  letter-spacing: -0.6px;

  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.20);
}


/* 描述弱化为至多两行，既给足信息又不和标题、倒数条堆叠成一片 */
.hero-content p {
  margin: 0;
  max-width: 740px;

  color: rgba(255, 255, 255, 0.78);
  font-size: 12.5px;
  line-height: 1.6;

  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}


/* 版权单独一行，过长时截断，不挤压下方按钮 */
.hero-content small {
  display: block;
  margin-top: 7px;

  color: rgba(255, 255, 255, 0.6);
  font-size: 10px;
  line-height: 1.5;

  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}


/* 按钮单独一行，与上方日期 / 标题 / 描述统一左对齐 */
.hero-view-button {
  margin-top: 13px;

  padding: 9px 16px;

  border: 1px solid rgba(255, 255, 255, 0.50);
  border-radius: 9px;

  color: #222;
  background: rgba(255, 255, 255, 0.92);

  font-size: 12px;
  font-weight: 700;
  cursor: pointer;

  transition:
    transform 0.2s ease,
    background 0.2s ease;
}


.hero-view-button:hover {
  background: var(--hero-accent-strong, #fff);
  transform: translateY(-1px);
}


/* 与下方小卡片统一的悬停动效 */
@media (hover: hover) and (pointer: fine) {
  .hero-image:hover {
    box-shadow: 0 24px 56px rgba(0, 0, 0, 0.18);
  }

  .hero-image:hover .hero-photo {
    transform: scale(1.045);
    filter: brightness(1.045);
  }
}


/* 手机端 */
@media (max-width: 700px) {
  .hero-section {
    margin-bottom: 16px;
  }

  .hero-image {
    aspect-ratio: 4 / 5;
    min-height: 390px;
    max-height: 520px;
    border-radius: 16px;
  }

  .hero-brand {
    top: 15px;
    left: 14px;

    max-width: calc(100% - 28px);
  }

  .hero-brand-card {
    gap: 9px;
    padding: 8px 12px 8px 9px;
  }

  .hero-brand-mark {
    width: 22px;
    height: 22px;
    flex: 0 0 22px;
    border-radius: 7px;
  }

  .hero-brand-mark::before {
    width: 8px;
    height: 8px;
  }

  .hero-brand-copy h1 {
    font-size: 18px;
    letter-spacing: 1px;
  }

  .hero-brand-copy p {
    margin-top: 3px;
    font-size: 9px;
    letter-spacing: 1.5px;
  }

  /* 与左上角品牌卡片同一水平线 */
  .hero-top {
    top: 15px;
    right: 12px;
    gap: 5px;
  }

  .hero-label {
    min-height: 29px;
    padding: 0 8px;
    font-size: 10px;
  }

  /* 窄屏空间有限：节日名过长时收窄，避免把「今日最新」挤出屏幕 */
  .hero-festival-badge {
    max-width: 110px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .hero-content {
    padding: 20px 17px 19px;
  }

  .hero-content h2 {
    font-size: 27px;
  }

  .hero-content p {
    font-size: 12px;
  }

  .hero-meta {
    gap: 6px;
    padding-left: 9px;
    font-size: 11px;
  }

  .hero-meta time {
    font-size: 11px;
  }

  .hero-countdown-chip {
    padding: 2px 8px;
    font-size: 10px;
  }

  /* 窄屏与宽屏一致：版权、按钮各占一行，只收紧间距 */
  .hero-content small {
    margin-top: 6px;
  }

  .hero-view-button {
    margin-top: 11px;
  }
}


/* 尊重系统减少动态效果的设置 */
@media (prefers-reduced-motion: reduce) {
  .hero-image,
  .hero-photo,
  .hero-view-button {
    transition: none;
  }

  .hero-image:hover .hero-photo {
    transform: none;
    filter: none;
  }
}




/* ================================
   Wallpaper Grid
================================ */

.wallpaper-grid {
  display: grid;

  grid-template-columns: repeat(3, minmax(0, 1fr));

  gap: 16px;
}


/* ================================
   Infinite Scroll Trigger
================================ */

.load-more-trigger {
  height: 1px;
}



/* ================================
   Mobile
================================ */

@media (max-width: 1100px) {
  .wallpaper-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 700px) {
  .header-inner,
  .main-content {
    width: calc(100% - 24px);
  }

  .header-inner {
    height: 44px;
  }

  .brand-subtitle {
    display: none;
  }

  .wallpaper-grid {
    grid-template-columns: 1fr;

    gap: 12px;
  }
}
html[data-theme="dark"] .site-header {
  border-color: rgba(255, 255, 255, 0.055);

  background: rgba(16, 16, 16, 0.72);
}

html[data-theme="dark"] .brand-icon {
  color: #111;
  background: #fff;
}

html[data-theme="dark"] .brand-title {
  color: #ededed;
}

html[data-theme="dark"] .brand-subtitle,
html[data-theme="dark"] .header-info {
  color: #8f8f8f !important;
}


/* V2 全历史搜索结果分页按钮 */
.history-result-more {
  display: flex;
  justify-content: center;
  padding: 24px 0 8px;
}


.history-result-more button {
  min-width: 180px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid rgba(0,0,0,.08);
  border-radius: 11px;
  background: rgba(255,255,255,.72);
  color: #555;
  box-shadow: 0 5px 18px rgba(0,0,0,.05);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  transition: transform .22s ease, background .22s ease, box-shadow .22s ease;
}


.history-result-more button:hover {
  background: rgba(255,255,255,.95);
  transform: translateY(-2px);
  box-shadow: 0 9px 25px rgba(0,0,0,.08);
}


.history-result-more button:active {
  transform: translateY(0) scale(.98);
}


.history-result-more span {
  margin-left: 7px;
  color: #aaa;
  font-size: 10px;
}


html[data-theme="dark"] .history-result-more button {
  border-color: rgba(255,255,255,.08);
  background: rgba(255,255,255,.06);
  color: #bbb;
}

html[data-theme="dark"] .history-result-more button:hover {
  background: rgba(255,255,255,.1);
}



/*
 * 触屏的主题切换与背景降级全部由 html.is-touch-device 统一管理，
 * 不再单独写媒体查询块，避免两套规则互相用 !important 覆盖 ——
 * 之前那条 transition ... !important 会盖掉普通层的 transition: none，
 * 导致旧层撤下时仍带 1.5s 淡出，和新层淡入叠加就是一次亮度跳变。
 */

/* ==========================================
   触屏统一降级：html.is-touch-device

   用 class 而不是纯媒体查询，才能覆盖「平板 + 外接鼠标」这类
   hover: hover 但依然触屏滚动的设备，也保证与 JS 判定完全一致。
   ========================================== */
html.is-touch-device {
  /* 原生惯性滚动不需要 smooth 参与，避免程序化滚动与惯性叠加 */
  scroll-behavior: auto;
}

/* 触屏扫光去掉 blur：光带本来就靠渐变柔化，省掉滤镜少一次全屏处理 */
html.is-touch-device .theme-sweep::before {
  filter: none;
}

/*
 * 背景层：模糊半径 42px → 24px，will-change 只留 opacity，
 * 滤镜在浅色 / 深色下保持同一个值（切主题时一点都不变）。
 *
 * 两层全屏 blur 再挂 will-change: filter，在移动端等于常驻两个大尺寸
 * 滤镜合成层；一旦过渡里还带着 filter，切主题的那 0.45s 就是每帧
 * 重算一次 1440×3200 的 24px 模糊 —— 移动端直接掉到低分辨率栅格，
 * 整页糊成一片、中间还夹一帧白。现在变暗交给纯色蒙层，模糊不再参与过渡。
 */
html.is-touch-device .ambient-background-layer {
  filter: blur(24px) saturate(1.08);
  transform: scale(1.1);
  transition: none;
  will-change: opacity;
}

html.is-touch-device .ambient-background-layer.active,
html.is-touch-device .ambient-background-layer.leaving {
  /* 壁纸交叉淡入保留 1.5s；滤镜不参与，避免整屏模糊逐帧重算 */
  transition: opacity 1.5s cubic-bezier(.25, 0.1, .25, 1);
}

@media (prefers-reduced-motion: reduce) {
  /* 只影响普通层的位移/滤镜；active/leaving 的交叉淡入必须保留，
     否则背景就只是延迟后瞬间换图，反而更刺眼。 */
  .ambient-background-layer {
    transition: none;
    transform: scale(1.1);
  }
}




/* ==========================================
   数据加载错误状态
========================================== */

.error-state {
  display: flex;
  align-items: center;
  gap: 14px;

  width: fit-content;
  max-width: min(100%, 620px);
  margin: 28px auto;
  padding: 16px 18px;

  border: 1px solid rgba(180, 95, 65, 0.16);
  border-radius: 16px;

  color: #49372f;
  background: rgba(255, 250, 246, 0.88);

  box-shadow: 0 8px 28px rgba(35, 24, 18, 0.06);

  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}


.error-state-icon {
  display: flex;
  flex: 0 0 34px;
  align-items: center;
  justify-content: center;

  width: 34px;
  height: 34px;

  border: 1px solid rgba(186, 105, 73, 0.2);
  border-radius: 50%;

  color: #a65d40;
  background: rgba(186, 105, 73, 0.09);

  font-size: 16px;
  font-weight: 800;
}


.error-state-content {
  flex: 1;
  min-width: 0;
}


.error-state-title {
  display: block;

  color: #49372f;
  font-size: 13px;
  font-weight: 700;
}


.error-state-message {
  margin: 5px 0 0;

  color: #8b766b;
  font-size: 11px;
  line-height: 1.65;

  overflow-wrap: anywhere;
}


.error-retry-button {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 7px;

  min-height: 36px;
  padding: 0 13px;

  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 10px;

  color: #fff;
  background: #363636;

  font: inherit;
  font-size: 12px;
  font-weight: 650;

  cursor: pointer;

  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.10);

  transition:
    background 0.2s ease,
    transform 0.2s ease,
    box-shadow 0.2s ease,
    opacity 0.2s ease;
}


.error-retry-button:hover:not(:disabled) {
  background: #1f1f1f;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
}


.error-retry-button:active:not(:disabled) {
  transform: scale(0.98);
}


.error-retry-button:focus-visible {
  outline: 2px solid #a65d40;
  outline-offset: 3px;
}


.error-retry-button:disabled {
  opacity: 0.65;
  cursor: wait;
}


.error-retry-icon {
  display: inline-block;
  font-size: 16px;
  line-height: 1;
}


.error-retry-icon.spinning {
  animation: error-retry-spin 0.8s linear infinite;
}


@keyframes error-retry-spin {
  to {
    transform: rotate(360deg);
  }
}


html[data-theme="dark"] .error-state {
  border-color: rgba(255, 255, 255, 0.09);
  color: #eee;
  background: rgba(30, 30, 30, 0.88);
}

html[data-theme="dark"] .error-state-title {
  color: #f0e8e3;
}

html[data-theme="dark"] .error-state-message {
  color: #aaa09a;
}

html[data-theme="dark"] .error-state-icon {
  color: #e0a184;
  background: rgba(224, 161, 132, 0.10);
}

html[data-theme="dark"] .error-retry-button {
  border-color: rgba(255, 255, 255, 0.1);
  color: #eee;
  background: #444;
}

html[data-theme="dark"] .error-retry-button:hover:not(:disabled) {
  background: #555;
}



@media (max-width: 520px) {
  .error-state {
    align-items: flex-start;
    gap: 10px;
    width: 100%;
    padding: 13px;
  }

  .error-state-icon {
    flex-basis: 30px;
    width: 30px;
    height: 30px;
  }

  .error-retry-button {
    min-height: 34px;
    padding: 0 10px;
    font-size: 11px;
  }
}


@media (prefers-reduced-motion: reduce) {
  .error-retry-button {
    transition: none;
  }

  .error-retry-icon.spinning {
    animation: none;
  }
}


/* ================================
   GitHub 项目菜单
================================ */

.header-links {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}


.github-menu-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;

  width: 36px;
  height: 36px;
  padding: 0;

  color: var(--github-icon-color, #333);
  background: var(--github-trigger-bg, rgba(255, 255, 255, 0.55));
  border: 1px solid var(--github-border, rgba(0, 0, 0, 0.09));
  border-radius: 11px;

  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    transform 160ms ease;
}


.github-menu-trigger svg {
  display: block;
  width: 19px;
  height: 19px;
  fill: currentColor;
}

/* 文字标签只在手机端「更多」面板里出现，桌面端仍是纯图标方块 */
.github-menu-trigger-label {
  display: none;
}


.github-menu-trigger:hover,
.github-menu-trigger[aria-expanded="true"] {
  background: var(--github-trigger-hover, #fff);
  border-color: var(--github-border-hover, rgba(0, 0, 0, 0.15));
}


.github-menu-trigger:active {
  transform: scale(0.96);
}


.github-menu-trigger:focus-visible,
.github-menu-item:focus-visible {
  outline: 2px solid #777;
  outline-offset: 3px;
}


/* 菜单容器 */

.github-menu-popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 300;

  box-sizing: border-box;
  width: 304px;
  max-width: calc(100vw - 24px);
  padding: 8px;

  color: #292929;

  /* 毛玻璃 */
  background: rgba(255, 255, 255, .72);
  border: 1px solid rgba(255, 255, 255, .72);
  border-radius: 15px;

  backdrop-filter: blur(26px) saturate(155%);
  -webkit-backdrop-filter: blur(26px) saturate(155%);

  box-shadow:
    0 18px 48px rgba(0, 0, 0, .16),
    0 2px 8px rgba(0, 0, 0, .04);

  transform-origin: top right;
  overflow: hidden;
}



/* 标题 */
.github-menu-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  padding: 10px 10px 12px;
}


.github-menu-heading-title {
  color: inherit;
  font-size: 13px;
  font-weight: 650;
}


.github-menu-heading-note {
  color: #999;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.1em;
}


/* 三个仓库共用完全相同的布局 */
.github-menu-item {
  box-sizing: border-box;
  display: flex !important;
  align-items: center;
  gap: 11px;

  width: 100%;
  min-width: 0;
  min-height: 66px;
  padding: 11px 10px;

  color: inherit !important;
  background: transparent !important;
  border: 1px solid transparent !important;
  border-radius: 10px;

  box-shadow: none !important;
  text-decoration: none !important;

  transition:
    background-color 150ms ease,
    border-color 150ms ease;
}


.github-menu-item + .github-menu-item {
  margin-top: 2px;
}


.github-menu-item:hover {
  background: rgba(255, 255, 255, .42) !important;
  border-color: rgba(255, 255, 255, .55) !important;
  transform: none !important;
  box-shadow: none !important;
}


/* 左侧统一尺寸的图标块 */
.github-menu-item-mark {
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  flex: 0 0 38px;

  width: 38px;
  height: 38px;
  box-sizing: border-box;

  color: #444;
  background: #f2f2f2;
  border: 1px solid #ebebeb;
  border-radius: 10px;

  font-size: 12px;
  font-weight: 700;
}


/* 文字区必须可以缩小、允许换行 */
.github-menu-item-copy {
  display: flex !important;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;

  min-width: 0;
  overflow-wrap: anywhere;
}


.github-menu-item-copy strong {
  display: block;
  color: inherit;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
}


.github-menu-item-copy small {
  display: block;
  color: #777;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.5;
  white-space: normal;
}


.github-menu-arrow {
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  flex: 0 0 18px;

  width: 18px;
  color: #999;
  font-size: 15px;
}


/* 展开动画 */
.github-menu-enter-active,
.github-menu-leave-active {
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}


.github-menu-enter-from,
.github-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}


/* 深色系统主题 */
html[data-theme="dark"] .github-menu-trigger {
  color: #ededed;
  background: rgba(35, 35, 35, 0.8);
  border-color: #444;
}

html[data-theme="dark"] .github-menu-trigger:hover,
html[data-theme="dark"] .github-menu-trigger[aria-expanded="true"] {
  background: #353535;
  border-color: #555;
}

html[data-theme="dark"] .github-menu-popover {
  color: #ededed;
  background: rgba(35, 35, 35, .78);
  border-color: rgba(255, 255, 255, .12);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .35);
}

html[data-theme="dark"] .github-menu-heading-note,
html[data-theme="dark"] .github-menu-arrow {
  color: #999;
}

html[data-theme="dark"] .github-menu-item:hover {
  background: rgba(255, 255, 255, .09) !important;
  border-color: rgba(255, 255, 255, .10) !important;
}

html[data-theme="dark"] .github-menu-item-mark {
  color: #ddd;
  background: #333;
  border-color: #404040;
}

html[data-theme="dark"] .github-menu-item-copy small {
  color: #aaa;
}



/* 移动端：弹窗靠右显示，但完整保留文字 */
@media (max-width: 640px) {
  .github-menu-trigger {
    width: 34px;
    height: 34px;
    flex-basis: 34px;
  }

  .github-menu-popover {
    position: fixed;
    top: calc(66px + env(safe-area-inset-top, 0px));
    right: 12px;

    width: 304px;
    max-width: calc(100vw - 24px);
  }
}


@media (prefers-reduced-motion: reduce) {
  .github-menu-trigger,
  .github-menu-item,
  .github-menu-enter-active,
  .github-menu-leave-active {
    transition: none;
  }
}


/* ==========================================
   深色模式：月份归档导航 / 分页按钮补充
========================================== */

html[data-theme="dark"] .archive-nav {
  border-bottom-color: rgba(255, 255, 255, 0.1);
  color: #e6e6e6;
}

html[data-theme="dark"] .archive-nav-back:hover {
  color: #fff;
}

html[data-theme="dark"] .history-result-more span {
  color: #8f8f8f;
}


/* ==========================================
   月份筛选状态：移动端顶部呼吸空间
========================================== */

@media (max-width: 700px) {
  .main-content.month-filter-active {
    padding-top: 20px;
  }
}


/* 更窄的手机屏幕 */
@media (max-width: 380px) {
  .main-content.month-filter-active {
    padding-top: 10px;
  }

  /* 左右两组控件平行后，极窄屏再收紧右侧胶囊，避免互相挤压 */
  .hero-top {
    gap: 4px;
  }

  .hero-label {
    padding: 0 6px;
    font-size: 9px;
  }
}


.header-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}

/* 桌面端不产生额外盒子，面板里的组件仍直接排进 header-right */
.header-more {
  display: contents;
}

.more-trigger {
  display: none;
}

.header-info {
  flex: 0 0 auto;
  color: #555 !important;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.header-right :deep(.search-box) {
  flex-shrink: 0;
}

/* 中等屏幕：压缩间距，但仍保持单行 */
@media (max-width: 1100px) {
  .header-right {
    gap: 8px;
  }

  .header-info {
    display: none;
  }
}

/* 手机端：顶栏压成一行，其余操作收进「更多」面板 */
@media (max-width: 700px) {
  .header-inner {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;

    width: calc(100% - 24px);
    /* 状态栏高度由 .site-header 的 padding-top 补上，这里只管内容行，
       比原来矮 8px，顶栏整体增高但内容更紧凑、并整体下移 */
    height: 44px;
    min-height: 0;
    padding: 0;
  }

  .brand {
    flex: 0 0 auto;
    min-width: 0;
    gap: 0;
  }

  .brand-icon {
    width: 28px;
    height: 28px;
    flex: 0 0 28px;
    border-radius: 8px;
    font-size: 13px;
  }

  /* 品牌文字让位给搜索框，只留 B 图标 */
  .brand-title,
  .brand-subtitle {
    display: none;
  }

  .header-right {
    display: flex;
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
    gap: 6px;
    justify-content: flex-end;
  }

  .header-info {
    display: none;
  }

  .more-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 34px;

    width: 34px;
    height: 34px;
    padding: 0;

    color: var(--github-icon-color, #333);
    background: var(--github-trigger-bg, rgba(255, 255, 255, 0.55));
    border: 1px solid var(--github-border, rgba(0, 0, 0, 0.09));
    border-radius: 10px;
    cursor: pointer;
  }

  .more-trigger[aria-expanded="true"] {
    background: var(--github-trigger-hover, #fff);
  }

  .more-trigger svg {
    display: block;
    width: 18px;
    height: 18px;
    fill: currentColor;
  }

  /* 下拉面板绝对定位在顶栏下方，不占文档流高度。
     半透明毛玻璃底和桌面 GitHub 菜单保持同一种质感；
     里面每个菜单项自己带一层浅色实底，挡住背后 hero 的操作控件。 */
  .header-more {
    display: flex;
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 300;

    box-sizing: border-box;
    width: min(268px, calc(100vw - 24px));
    padding: 8px;

    flex-direction: column;
    gap: 6px;

    color: #292929;
    background:
      radial-gradient(78% 34% at 2% 0%, rgba(255, 146, 174, 0.3), transparent 72%),
      radial-gradient(72% 32% at 98% 4%, rgba(116, 166, 255, 0.28), transparent 72%),
      radial-gradient(80% 38% at 100% 100%, rgba(86, 204, 162, 0.24), transparent 72%),
      radial-gradient(74% 36% at 0% 100%, rgba(184, 140, 246, 0.24), transparent 72%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0.62));
    border: 1px solid rgba(255, 255, 255, 0.78);
    border-radius: 18px;
    backdrop-filter: blur(36px) saturate(180%);
    -webkit-backdrop-filter: blur(36px) saturate(180%);
    box-shadow:
      0 24px 60px rgba(22, 28, 34, 0.2),
      0 2px 10px rgba(22, 28, 34, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.9),
      inset 0 -1px 0 rgba(255, 255, 255, 0.28);

    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: translateY(-8px) scale(0.97);
    transition:
      opacity 200ms ease,
      transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
      visibility 200ms;
  }

  /* 顶部一条极细高光，给玻璃面一点厚度 */
  .header-more::before {
    content: '';
    position: absolute;
    top: 0;
    left: 18px;
    right: 18px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.95), transparent);
    pointer-events: none;
  }

  /* 面板内衬：把按钮间隙里透出的背后控件揉成柔和色块，保留玻璃通透感 */
  .header-more::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background:
      linear-gradient(100deg, rgba(255, 218, 231, 0.72), rgba(221, 233, 255, 0.66) 42%, rgba(214, 245, 231, 0.7)),
      rgba(255, 255, 255, 0.72);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    pointer-events: none;
  }

  .header-more.is-open {
    --item-surface: rgba(255, 255, 255, 0.94);
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: none;
  }

  /* 每个入口一种主题色，沿用「探索时光」的四季配色语言 */
  .header-more.is-open :deep(.month-trigger) {
    --item: #a463d8;
    --item-soft: rgba(164, 99, 216, 0.15);
    --item-strong: rgba(164, 99, 216, 0.30);
    --item-border: rgba(164, 99, 216, 0.34);
  }

  .header-more.is-open :deep(.bulk-download-trigger) {
    --item: #4f8fd4;
    --item-soft: rgba(79, 143, 212, 0.15);
    --item-strong: rgba(79, 143, 212, 0.30);
    --item-border: rgba(79, 143, 212, 0.34);
  }

  .header-more.is-open :deep(.github-menu-trigger) {
    --item: #2b9b82;
    --item-soft: rgba(43, 155, 130, 0.15);
    --item-strong: rgba(43, 155, 130, 0.30);
    --item-border: rgba(43, 155, 130, 0.34);
  }

  .header-more.is-open :deep(.github-menu-item:nth-of-type(1)) {
    --item: #e05a7b;
    --item-soft: rgba(224, 90, 123, 0.15);
    --item-strong: rgba(224, 90, 123, 0.30);
    --item-border: rgba(224, 90, 123, 0.34);
  }

  .header-more.is-open :deep(.github-menu-item:nth-of-type(2)) {
    --item: #4f8fd4;
    --item-soft: rgba(79, 143, 212, 0.15);
    --item-strong: rgba(79, 143, 212, 0.30);
    --item-border: rgba(79, 143, 212, 0.34);
  }

  .header-more.is-open :deep(.github-menu-item:nth-of-type(3)) {
    --item: #2b9b82;
    --item-soft: rgba(43, 155, 130, 0.15);
    --item-strong: rgba(43, 155, 130, 0.30);
    --item-border: rgba(43, 155, 130, 0.34);
  }

  /* 面板内三个入口统一成整行菜单项 */
  .header-more :deep(.month-picker),
  .header-more :deep(.bulk-download),
  .header-more :deep(.header-links) {
    display: block;
    position: static;
    flex: none;
    width: 100%;
  }

  /*
   * liquid-glass.css 给 .month-trigger 等加了 !important 的白色玻璃底，
   * 这里必须用更高特异性 + !important 反压，否则三项底色/阴影不一致。
   */
  .header-more.is-open :deep(.month-trigger),
  .header-more.is-open :deep(.bulk-download-trigger),
  .header-more.is-open :deep(.github-menu-trigger),
  .header-more.is-open .gallery-trigger {
    position: relative;
    box-sizing: border-box;
    display: flex !important;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;

    width: 100% !important;
    min-width: 0 !important;
    height: 44px !important;
    min-height: 44px !important;
    padding: 0 10px !important;

    /* 接近实色的淡彩渐变底：面板半透明，按钮必须挡住背后的 hero 控件 */
    background: linear-gradient(135deg, var(--item-soft), var(--item-surface)) !important;
    border: 1px solid var(--item-border) !important;
    border-radius: 12px;
    box-shadow:
      0 1px 3px rgba(22, 28, 34, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.95),
      inset 0 -1px 0 rgba(120, 135, 148, 0.06) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;

    color: inherit;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
    text-align: left;
    transform: none !important;
    transition:
      border-color 160ms ease,
      box-shadow 160ms ease;
  }

  /* 左侧一条主题色小竖线，与月份卡片一致 */
  .header-more.is-open :deep(.month-trigger)::before,
  .header-more.is-open :deep(.bulk-download-trigger)::before,
  .header-more.is-open :deep(.github-menu-trigger)::before,
  .header-more.is-open .gallery-trigger::before {
    content: '';
    position: absolute;
    top: 11px;
    bottom: 11px;
    left: 0;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--item);
    opacity: 0.85;
    pointer-events: none;
  }

  /* 统一图标底板：30px 圆角块，图标本身 18px */
  .header-more.is-open :deep(.month-trigger svg),
  .header-more.is-open :deep(.bulk-download-trigger svg),
  .header-more.is-open :deep(.github-menu-trigger svg),
  .header-more.is-open .gallery-trigger svg {
    box-sizing: border-box;
    width: 30px !important;
    height: 30px !important;
    flex: 0 0 30px !important;
    padding: 6px !important;
    border-radius: 9px;
    color: var(--item) !important;
    background: var(--item-strong) !important;
  }

  /* 右侧统一的进入指示；GitHub 项展开时旋转成向下 */
  .header-more.is-open :deep(.month-trigger)::after,
  .header-more.is-open :deep(.bulk-download-trigger)::after,
  .header-more.is-open :deep(.github-menu-trigger)::after,
  .header-more.is-open .gallery-trigger::after {
    content: '›';
    margin-left: auto;
    flex: 0 0 auto;
    color: var(--item);
    font-size: 17px;
    font-weight: 400;
    line-height: 1;
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .header-more.is-open :deep(.github-menu-trigger[aria-expanded="true"])::after {
    transform: rotate(90deg);
  }

  /* 窄屏下组件会把「批量下载」压成纯图标小方块，这里恢复成整行 */
  .header-more.is-open :deep(.bulk-download-trigger span) {
    display: inline !important;
  }

  .header-more .github-menu-trigger-label {
    display: block;
  }

  /* 中屏把 AI 视界压成纯图标方块，面板里恢复文字并铺满整行 */
  .header-more.is-open .gallery-trigger span {
    display: inline !important;
  }

  .header-more.is-open :deep(.month-trigger:hover:not(:disabled)),
  .header-more.is-open :deep(.month-trigger.active),
  .header-more.is-open :deep(.bulk-download-trigger:hover),
  .header-more.is-open :deep(.github-menu-trigger:hover),
  .header-more.is-open :deep(.github-menu-trigger[aria-expanded="true"]),
  .header-more.is-open .gallery-trigger:hover,
  .header-more.is-open .gallery-trigger[aria-expanded="true"] {
    background: linear-gradient(135deg, var(--item-strong), var(--item-surface)) !important;
    border-color: var(--item) !important;
    box-shadow:
      0 2px 8px rgba(22, 28, 34, 0.09),
      inset 0 1px 0 rgba(255, 255, 255, 1),
      inset 0 -1px 0 rgba(120, 135, 148, 0.08) !important;
  }

  /* GitHub 子菜单改成面板内静态展开，条目也压成同样的整行菜单项 */
  .header-more.is-open :deep(.github-menu-popover) {
    position: static;
    display: grid;
    grid-template-rows: 1fr;
    width: 100%;
    max-width: none;
    margin: 6px 0 0;
    padding: 0;
    background: transparent !important;
    border: none !important;
    border-radius: 0;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    overflow: visible;
    transform-origin: top;
  }

  .header-more.is-open :deep(.github-menu-body) {
    min-height: 0;
    overflow: hidden;
  }

  /*
   * 折叠/展开时让面板高度跟着内容一起过渡：
   * 之前只有内部条目做 opacity/transform，面板高度瞬间跳变，
   * 所以外边框（border + shadow + 圆角）会闪一下。
   */
  .header-more.is-open :deep(.github-menu-popover.github-menu-enter-active),
  .header-more.is-open :deep(.github-menu-popover.github-menu-leave-active) {
    /* motion.css 里同名类是 !important，这里必须同等级反压 */
    transition:
      grid-template-rows 260ms cubic-bezier(0.22, 0.9, 0.24, 1),
      opacity 200ms ease,
      margin-top 260ms cubic-bezier(0.22, 0.9, 0.24, 1) !important;
  }

  .header-more.is-open :deep(.github-menu-popover.github-menu-enter-from),
  .header-more.is-open :deep(.github-menu-popover.github-menu-leave-to) {
    grid-template-rows: 0fr !important;
    opacity: 0 !important;
    margin-top: 0 !important;
    transform: none !important;
  }

  .header-more.is-open :deep(.github-menu-popover.github-menu-enter-to),
  .header-more.is-open :deep(.github-menu-popover.github-menu-leave-from) {
    grid-template-rows: 1fr !important;
    opacity: 1 !important;
  }

  /* 展开入口本身已叫「项目仓库」，不再重复一行分组标题 */
  .header-more.is-open :deep(.github-menu-heading) {
    display: none !important;
  }

  .header-more.is-open :deep(.github-menu-item) {
    position: relative;
    box-sizing: border-box;
    display: flex !important;
    align-items: center;
    gap: 10px;

    width: 100%;
    height: 44px;
    min-height: 44px;
    padding: 0 10px;

    background: linear-gradient(135deg, var(--item-soft), var(--item-surface)) !important;
    border: 1px solid var(--item-border) !important;
    border-radius: 12px;
    box-shadow:
      0 1px 3px rgba(22, 28, 34, 0.06),
      inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
    transition:
      border-color 160ms ease,
      box-shadow 160ms ease;
  }

  .header-more.is-open :deep(.github-menu-item + .github-menu-item) {
    margin-top: 6px;
  }

  .header-more.is-open :deep(.github-menu-item:hover) {
    background: linear-gradient(135deg, var(--item-strong), var(--item-surface)) !important;
    border-color: var(--item) !important;
  }

  .header-more.is-open :deep(.github-menu-item)::before {
    content: '';
    position: absolute;
    top: 11px;
    bottom: 11px;
    left: 0;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--item);
    opacity: 0.85;
    pointer-events: none;
  }

  .header-more.is-open :deep(.github-menu-item-mark) {
    flex: 0 0 30px;
    width: 30px;
    height: 30px;
    border: none;
    border-radius: 9px;
    color: var(--item);
    background: var(--item-strong) !important;
    font-size: 11px;
  }

  .header-more.is-open :deep(.github-menu-item-copy) {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }

  .header-more.is-open :deep(.github-menu-item-copy small) {
    display: none;
  }

  .header-more.is-open :deep(.github-menu-item-copy strong) {
    font-size: 13px;
    font-weight: 600;
  }

  .header-more.is-open :deep(.github-menu-arrow) {
    color: var(--item);
    font-size: 13px;
  }

  /* 搜索框吃掉剩余宽度 */
  .header-right :deep(.search-box) {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
    max-width: none;
    height: 34px;
    padding: 0 6px;
    border-radius: 10px;
  }

  .header-right :deep(.search-scope) {
    gap: 1px;
    margin-right: 4px;
  }

  .header-right :deep(.search-scope button) {
    padding-right: 4px;
    padding-left: 4px;
    font-size: 9px;
  }

  .header-right :deep(.search-box input) {
    flex: 1 1 0;
    width: 0;
    min-width: 0;
    font-size: 11px;
  }

  .header-right :deep(.color-btn),
  .header-right :deep(.clear) {
    flex: 0 0 auto;
    min-width: 22px;
  }

  /* 历史菜单保留可点击面积 */
  .header-right :deep(.history-controls) {
    flex: 0 0 30px;
  }

  .header-right :deep(.history-more-button) {
    width: 30px;
    height: 34px;
  }
}

html[data-theme="dark"] .header-more {
  color: #e6e6e6;
  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 120, 160, 0.22), transparent 72%),
    radial-gradient(72% 32% at 98% 4%, rgba(96, 146, 255, 0.2), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(60, 200, 150, 0.18), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(170, 120, 240, 0.2), transparent 72%),
    linear-gradient(135deg, rgba(48, 52, 58, 0.88), rgba(26, 28, 32, 0.8));
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

html[data-theme="dark"] .header-more::before {
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
}

html[data-theme="dark"] .header-more::after {
  background:
    linear-gradient(100deg, rgba(255, 140, 175, 0.16), rgba(120, 160, 255, 0.14) 42%, rgba(90, 210, 165, 0.15)),
    rgba(24, 26, 30, 0.78);
}

/* 深色下把主题色提亮，底色换成深色，统一规则里的渐变自动跟随 */
html[data-theme="dark"] .header-more.is-open {
  --item-surface: rgba(45, 48, 52, 0.94);
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger) {
  --item: #c39bf3;
  --item-soft: rgba(195, 155, 243, 0.14);
  --item-strong: rgba(195, 155, 243, 0.28);
  --item-border: rgba(195, 155, 243, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger) {
  --item: #7fb2ff;
  --item-soft: rgba(127, 178, 255, 0.14);
  --item-strong: rgba(127, 178, 255, 0.28);
  --item-border: rgba(127, 178, 255, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger) {
  --item: #6fdbb6;
  --item-soft: rgba(111, 219, 182, 0.14);
  --item-strong: rgba(111, 219, 182, 0.28);
  --item-border: rgba(111, 219, 182, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(1)) {
  --item: #ff91ad;
  --item-soft: rgba(255, 145, 173, 0.14);
  --item-strong: rgba(255, 145, 173, 0.28);
  --item-border: rgba(255, 145, 173, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(2)) {
  --item: #7fb2ff;
  --item-soft: rgba(127, 178, 255, 0.14);
  --item-strong: rgba(127, 178, 255, 0.28);
  --item-border: rgba(127, 178, 255, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(3)) {
  --item: #6fdbb6;
  --item-soft: rgba(111, 219, 182, 0.14);
  --item-strong: rgba(111, 219, 182, 0.28);
  --item-border: rgba(111, 219, 182, 0.32);
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger),
html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item),
html[data-theme="dark"] .header-more.is-open .gallery-trigger {
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger svg),
html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger svg),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger svg),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item-mark),
html[data-theme="dark"] .header-more.is-open .gallery-trigger svg {
  color: var(--item);
  background: var(--item-strong) !important;
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger)::after,
html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger)::after,
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger)::after,
html[data-theme="dark"] .header-more.is-open .gallery-trigger::after {
  color: var(--item);
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger:hover:not(:disabled)),
html[data-theme="dark"] .header-more.is-open :deep(.month-trigger.active),
html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger:hover),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger:hover),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger[aria-expanded="true"]),
html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:hover),
html[data-theme="dark"] .header-more.is-open .gallery-trigger:hover,
html[data-theme="dark"] .header-more.is-open .gallery-trigger[aria-expanded="true"] {
  background: linear-gradient(135deg, var(--item-strong), var(--item-surface)) !important;
  border-color: var(--item) !important;
}

@media (prefers-reduced-motion: reduce) {
  .header-more,
  .header-more.is-open :deep(.github-menu-popover.github-menu-enter-active),
  .header-more.is-open :deep(.github-menu-popover.github-menu-leave-active) {
    transition: none !important;
  }
}

/* 超窄屏幕：优先保证按钮可见 */
@media (max-width: 380px) {
  .header-inner {
    width: calc(100% - 20px);
  }

  .header-right {
    gap: 5px;
  }

  .header-right :deep(.search-box) {
    padding-right: 4px;
    padding-left: 4px;
  }

  .header-right :deep(.search-scope button) {
    padding-right: 3px;
    padding-left: 3px;
    font-size: 8px;
  }

}
.header-right {
  gap: 9px;
}

@media (max-width: 640px) {
  .header-right {
    gap: 6px;
  }
}


/* =========================
   月份归档极简导航
   ========================= */

.archive-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;

  width: 100%;
  box-sizing: border-box;

  padding: 12px 0;
  margin-bottom: 18px;

  border-bottom: 1px solid rgba(128, 128, 128, 0.16);

  color: var(--text-color, inherit);
}

/* 返回首页 */
.archive-nav-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  padding: 0;
  border: none;
  background: transparent;

  color: inherit;
  font: inherit;
  font-size: 13px;
  font-weight: 500;

  opacity: 0.65;
  cursor: pointer;

  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.archive-nav-back:hover {
  opacity: 1;
  transform: translateX(-2px);
}

/* 分隔符 */
.archive-nav-divider {
  color: inherit;
  opacity: 0.25;
}

/* 当前月份 */
.archive-nav-month {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.3px;
}

/* 图片数量 */
.archive-nav-count {
  font-size: 12px;
  color: inherit;
  opacity: 0.5;
}

/* 轻量进入动画 */
.archive-nav-enter-active,
.archive-nav-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.archive-nav-enter-from,
.archive-nav-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* 手机端 */
@media (max-width: 640px) {
  .archive-nav {
    gap: 8px;
    padding: 10px 0;
    margin-bottom: 12px;
  }

  .archive-nav-back {
    font-size: 12px;
  }

  .archive-nav-month {
    font-size: 13px;
  }

  .archive-nav-count {
    font-size: 11px;
  }
}

/* 尊重系统减少动画设置 */
@media (prefers-reduced-motion: reduce) {
  .archive-nav,
  .archive-nav-back,
  .archive-nav-enter-active,
  .archive-nav-leave-active {
    transition: none !important;
  }
}

/* ================================
   首页 / 月份归档视图切换
================================ */

/* 两种视图的基础容器 */
.view-container {
  width: 100%;
  min-width: 0;
}

/* 旧视图退出、新视图进入 */
.view-switch-enter-active,
.view-switch-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

/* 视图进入初始状态 */
.view-switch-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

/* 视图退出状态 */
.view-switch-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* 尊重系统减少动画设置 */
@media (prefers-reduced-motion: reduce) {
  .view-switch-enter-active,
  .view-switch-leave-active {
    transition: none !important;
  }

  .view-switch-enter-from,
  .view-switch-leave-to {
    opacity: 1;
    transform: none;
  }
}

/* ================================
   主页面导航显隐悬浮按钮
   ================================ */

/* 隐藏导航后顶部保留的呼吸间距：桌面更宽松，手机略紧凑 */
.app {
  --chrome-hidden-gap: 20px;

  /* 固定页脚不占文档流，主内容需要预留空间，否则列表底部会被遮住 */
  --footer-space: 72px;
}

@media (max-width: 768px) {
  .app {
    /* 单行页脚约 40px，留一点余量；手势条高度由 env() 自动叠加 */
    --footer-space: 44px;
  }
}

@media (max-width: 380px) {
  .app {
    --footer-space: 46px;
  }
}

@media (max-width: 700px) {
  .app {
    --chrome-hidden-gap: 16px;
  }
}

.site-header,
.app :deep(.site-footer) {
  transition:
    transform 0.34s cubic-bezier(.4, 0, .2, 1),
    margin-bottom 0.34s cubic-bezier(.4, 0, .2, 1);
  will-change: transform;
}

/*
 * 隐藏导航时只收起第一行（.header-inner），不再把整个 header 移出屏幕：
 * 月份条是 header 的第二个子元素，要继续留在顶部并保持原来的展开/折叠状态。
 * header 仍是 sticky，导航行收起后月份条自然贴到屏幕顶端。
 */
.app.chrome-hidden .header-inner {
  height: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
}

.header-inner {
  transition:
    height 0.34s cubic-bezier(.4, 0, .2, 1),
    opacity 0.24s ease;
}

/* 沉浸模式下收回 30px 呼吸间距，但保留一点空隙：
   紧贴状态栏/屏幕顶部会让主图显得顶死，视觉上很挤 */
.hero-section {
  transition: margin-top 0.34s cubic-bezier(.4, 0, .2, 1);
}

.app.chrome-hidden .hero-section {
  margin-top: 12px;
}

/* 底部固定定位，不占文档流，向下滑出即可 */
.app.chrome-hidden :deep(.site-footer) {
  transform: translateY(110%);
}

/* Android 双击返回退出提示，不拦截触摸 */
.exit-confirm-toast {
  position: fixed;
  z-index: 12000;
  left: 50%;
  bottom: calc(88px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100vw - 48px);
  padding: 11px 18px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  background: rgba(25, 27, 32, 0.92);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.2);
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  text-align: center;
  pointer-events: none;
}

/* 悬浮控件组：主题切换 + 导航显隐，垂直排列在右下角 */
.floating-controls {
  position: fixed;
  z-index: 10010;

  right: 16px;
  bottom: calc(60px + env(safe-area-inset-bottom, 0px));

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;

  pointer-events: none;
}

/* 查看大图时，按钮组单独上移一点，避开底部的图片信息 */
.floating-controls.is-viewer {
  bottom: calc(24px + env(safe-area-inset-bottom, 0px));
}

.chrome-toggle {
  pointer-events: auto;

  display: inline-flex;
  align-items: center;
  justify-content: center;

  width: 44px;
  height: 44px;
  padding: 0;

  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 50%;

  background: rgba(18, 22, 30, 0.76);
  color: #fff;

  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);

  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.chrome-toggle:hover {
  background: rgba(35, 42, 54, 0.92);
  transform: scale(1.05);
}

.chrome-toggle:active {
  transform: scale(0.96);
}

.chrome-toggle:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.65);
  outline-offset: 3px;
}

/* 自定义玻璃提示：替代浏览器原生 title 的白底黑框 */
.chrome-toggle {
  position: relative;
}

/* 按钮内圈高光：让圆形按钮有一点玻璃厚度，而不是一个纯色圆饼 */
.chrome-toggle::before {
  content: '';

  position: absolute;

  inset: 0;

  border-radius: inherit;

  border: 1px solid rgba(255, 255, 255, 0.1);

  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);

  pointer-events: none;
}

.chrome-toggle::after {
  content: attr(data-tip);

  position: absolute;

  top: 50%;
  right: calc(100% + 12px);

  z-index: 2;

  transform: translate(6px, -50%);

  padding: 9px 14px;

  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;

  background:
    radial-gradient(
      120% 90% at 0% 0%,
      rgba(255, 255, 255, 0.1),
      transparent 60%
    ),
    linear-gradient(
      135deg,
      rgba(30, 34, 42, 0.95),
      rgba(18, 21, 27, 0.96)
    );

  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.36),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);

  color: rgba(255, 255, 255, 0.92);

  font-size: 12px;
  line-height: 1.5;
  letter-spacing: 0.02em;
  white-space: nowrap;

  pointer-events: none;

  opacity: 0;
  visibility: hidden;

  transition:
    opacity 0.22s ease,
    transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1),
    visibility 0.22s;
}

@media (hover: hover) and (pointer: fine) {
  .chrome-toggle:hover::after {
    opacity: 1;
    visibility: visible;
    transform: translate(0, -50%);
  }
}

.chrome-toggle:focus-visible::after {
  opacity: 1;
  visibility: visible;
  transform: translate(0, -50%);
}

.chrome-toggle.is-collapsed {
  background: rgba(59, 130, 246, 0.86);
}

/* 主题按钮：不做高亮色块，只靠图标区分状态，避免抢视线 */
.theme-toggle svg {
  display: block;
}

/* 跟随系统：图标略淡，表示「由系统决定」 */
.theme-toggle.is-system {
  color: rgba(255, 255, 255, 0.72);
}

/* 手动浅色：按钮沿用深色玻璃底（liquid-glass.css 统一定义），
   图标必须用浅色，否则在深色底上会看不见。 */
.theme-toggle.is-light {
  color: rgba(255, 255, 255, 0.94);
}

.theme-toggle.is-light:hover {
  color: #fff;
}

/* 深色模式：按钮自身也压暗，避免深色页面上出现一块亮斑 */
html[data-theme="dark"] .chrome-toggle {
  background: rgba(28, 31, 36, 0.86);
  border-color: rgba(255, 255, 255, 0.16);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

html[data-theme="dark"] .chrome-toggle:hover {
  background: rgba(44, 49, 57, 0.94);
}

html[data-theme="dark"] .chrome-toggle.is-collapsed {
  background: rgba(59, 130, 246, 0.72);
}

html[data-theme="dark"] .theme-toggle.is-light {
  color: #d8dbe0;
  background: rgba(30, 33, 38, 0.88);
  border-color: rgba(255, 255, 255, 0.14);
}

html[data-theme="dark"] .theme-toggle.is-light:hover {
  background: rgba(46, 51, 58, 0.94);
}

@media (max-width: 700px) {
  .floating-controls {
    right: 12px;
    bottom: calc(52px + env(safe-area-inset-bottom, 0px));
    gap: 8px;
  }

  .floating-controls.is-viewer {
    bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  }

  .chrome-toggle {
    width: 42px;
    height: 42px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-header,
  .header-inner,
  .app :deep(.site-footer),
  .chrome-toggle,
  .hero-section,
  .main-content {
    transition: none !important;
  }
}


/* ================================================================
   深色模式最终覆盖层
   —— 必须放在浅色规则之后，避免同特异度下被浅色样式反向覆盖
   ================================================================ */

html[data-theme="dark"] .hero-view-button {
  color: #14161a;
  background: rgba(198, 205, 213, 0.88);
  border-color: rgba(255, 255, 255, 0.18);
}

html[data-theme="dark"] .hero-view-button:hover {
  background: rgba(216, 223, 230, 0.94);
}

html[data-theme="dark"] .header-info {
  color: #8f8f8f !important;
}

html[data-theme="dark"] .archive-nav {
  color: #d6d6d6;
  border-bottom-color: rgba(255, 255, 255, 0.1);
}

html[data-theme="dark"] .archive-nav-back {
  color: #c9c9c9;
}

html[data-theme="dark"] .archive-nav-back:hover {
  color: #f0f0f0;
}

/* ==========================================================
   淡彩微调：三处弹窗统一降一档饱和度
   ========================================================== */
.header-more {
  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 146, 174, 0.19), transparent 72%),
    radial-gradient(72% 32% at 98% 4%, rgba(116, 166, 255, 0.18), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(86, 204, 162, 0.15), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(184, 140, 246, 0.15), transparent 72%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0.62));
}

html[data-theme="dark"] .header-more {
  background:
    radial-gradient(78% 34% at 2% 0%, rgba(255, 120, 160, 0.15), transparent 72%),
    radial-gradient(72% 32% at 98% 4%, rgba(96, 146, 255, 0.14), transparent 72%),
    radial-gradient(80% 38% at 100% 100%, rgba(60, 200, 150, 0.12), transparent 72%),
    radial-gradient(74% 36% at 0% 100%, rgba(170, 120, 240, 0.14), transparent 72%),
    linear-gradient(135deg, rgba(48, 52, 58, 0.88), rgba(26, 28, 32, 0.8));
}

/* 内衬实底保持，只把彩色渐变调淡，避免背后 hero 控件透成按钮 */
.header-more::after {
  background:
    linear-gradient(100deg, rgba(255, 218, 231, 0.42), rgba(221, 233, 255, 0.38) 42%, rgba(214, 245, 231, 0.42)),
    rgba(255, 255, 255, 0.72);
}

html[data-theme="dark"] .header-more::after {
  background:
    linear-gradient(100deg, rgba(255, 140, 175, 0.1), rgba(120, 160, 255, 0.09) 42%, rgba(90, 210, 165, 0.1)),
    rgba(24, 26, 30, 0.78);
}

.header-more.is-open :deep(.month-trigger) {
  --item: #9b86c9;
  --item-soft: rgba(155, 134, 201, 0.09);
  --item-strong: rgba(155, 134, 201, 0.18);
  --item-border: rgba(155, 134, 201, 0.22);
}

.header-more.is-open :deep(.bulk-download-trigger) {
  --item: #769dc9;
  --item-soft: rgba(118, 157, 201, 0.09);
  --item-strong: rgba(118, 157, 201, 0.18);
  --item-border: rgba(118, 157, 201, 0.22);
}

.header-more.is-open :deep(.github-menu-trigger) {
  --item: #6eaa98;
  --item-soft: rgba(110, 170, 152, 0.09);
  --item-strong: rgba(110, 170, 152, 0.18);
  --item-border: rgba(110, 170, 152, 0.22);
}

.header-more.is-open :deep(.github-menu-item:nth-of-type(1)) {
  --item: #d38e9c;
  --item-soft: rgba(211, 142, 156, 0.09);
  --item-strong: rgba(211, 142, 156, 0.18);
  --item-border: rgba(211, 142, 156, 0.22);
}

.header-more.is-open :deep(.github-menu-item:nth-of-type(2)) {
  --item: #769dc9;
  --item-soft: rgba(118, 157, 201, 0.09);
  --item-strong: rgba(118, 157, 201, 0.18);
  --item-border: rgba(118, 157, 201, 0.22);
}

.header-more.is-open :deep(.github-menu-item:nth-of-type(3)) {
  --item: #6eaa98;
  --item-soft: rgba(110, 170, 152, 0.09);
  --item-strong: rgba(110, 170, 152, 0.18);
  --item-border: rgba(110, 170, 152, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.month-trigger) {
  --item: #b9a4dd;
  --item-soft: rgba(185, 164, 221, 0.09);
  --item-strong: rgba(185, 164, 221, 0.17);
  --item-border: rgba(185, 164, 221, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.bulk-download-trigger) {
  --item: #9ec2e8;
  --item-soft: rgba(158, 194, 232, 0.09);
  --item-strong: rgba(158, 194, 232, 0.17);
  --item-border: rgba(158, 194, 232, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-trigger) {
  --item: #8fd1b8;
  --item-soft: rgba(143, 209, 184, 0.09);
  --item-strong: rgba(143, 209, 184, 0.17);
  --item-border: rgba(143, 209, 184, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(1)) {
  --item: #efa5b6;
  --item-soft: rgba(239, 165, 182, 0.09);
  --item-strong: rgba(239, 165, 182, 0.17);
  --item-border: rgba(239, 165, 182, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(2)) {
  --item: #9ec2e8;
  --item-soft: rgba(158, 194, 232, 0.09);
  --item-strong: rgba(158, 194, 232, 0.17);
  --item-border: rgba(158, 194, 232, 0.22);
}

html[data-theme="dark"] .header-more.is-open :deep(.github-menu-item:nth-of-type(3)) {
  --item: #8fd1b8;
  --item-soft: rgba(143, 209, 184, 0.09);
  --item-strong: rgba(143, 209, 184, 0.17);
  --item-border: rgba(143, 209, 184, 0.22);
}

.header-more.is-open :deep(.month-trigger)::before,
.header-more.is-open :deep(.bulk-download-trigger)::before,
.header-more.is-open :deep(.github-menu-trigger)::before,
.header-more.is-open :deep(.github-menu-item)::before {
  opacity: 0.55;
}

/* ==========================================================
   桌面端同款淡彩：顶栏三个入口 + GitHub 项目菜单
   ========================================================== */
@media (min-width: 701px) {
  .header-inner :deep(.month-trigger),
  .header-inner :deep(.bulk-download-trigger),
  .github-menu-trigger {
    border-color: rgba(140, 150, 175, 0.22) !important;
    background: linear-gradient(135deg, rgba(232, 236, 250, 0.55), rgba(255, 255, 255, 0.74)) !important;
  }

  .header-inner :deep(.month-trigger):hover,
  .header-inner :deep(.bulk-download-trigger):hover,
  .github-menu-trigger:hover,
  .github-menu-trigger[aria-expanded="true"] {
    border-color: rgba(120, 135, 180, 0.36) !important;
    background: linear-gradient(135deg, rgba(222, 230, 248, 0.82), rgba(255, 255, 255, 0.94)) !important;
  }

  .header-inner :deep(.month-trigger svg) {
    color: #9b86c9;
  }

  .header-inner :deep(.bulk-download-trigger svg) {
    color: #769dc9;
  }

  .github-menu-trigger svg {
    /* GitHub 图标保持中性黑/白，不跟随主题色 */
    color: inherit;
  }

  .github-menu-popover {
    background:
      radial-gradient(72% 40% at 0% 0%, rgba(255, 146, 174, 0.16), transparent 72%),
      radial-gradient(70% 40% at 100% 0%, rgba(116, 166, 255, 0.15), transparent 72%),
      radial-gradient(80% 40% at 100% 100%, rgba(86, 204, 162, 0.12), transparent 72%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(250, 250, 247, 0.9)) !important;
    border-color: rgba(255, 255, 255, 0.8) !important;
  }

  .github-menu-popover::before {
    content: '';
    position: absolute;
    top: 0;
    left: 20px;
    right: 20px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(183, 165, 224, 0.7), transparent);
    pointer-events: none;
  }

  .github-menu-heading-note {
    color: #9a8cc4;
  }

  .github-menu-item:nth-of-type(1) .github-menu-item-mark {
    color: #b37e90;
    background: rgba(224, 90, 123, 0.09);
    border-color: rgba(224, 90, 123, 0.18);
  }

  .github-menu-item:nth-of-type(2) .github-menu-item-mark {
    color: #6a8fb8;
    background: rgba(79, 143, 212, 0.09);
    border-color: rgba(79, 143, 212, 0.18);
  }

  .github-menu-item:nth-of-type(3) .github-menu-item-mark {
    color: #5f9a86;
    background: rgba(43, 155, 130, 0.09);
    border-color: rgba(43, 155, 130, 0.18);
  }

  .github-menu-popover .github-menu-item:hover {
    background: rgba(164, 99, 216, 0.07) !important;
    border-color: rgba(164, 99, 216, 0.16) !important;
  }

  .github-menu-arrow {
    color: #a6a0bd;
  }

  html[data-theme="dark"] .header-inner :deep(.month-trigger),
  html[data-theme="dark"] .header-inner :deep(.bulk-download-trigger),
  html[data-theme="dark"] .github-menu-trigger {
    border-color: rgba(255, 255, 255, 0.16) !important;
    background: linear-gradient(135deg, rgba(58, 60, 70, 0.9), rgba(36, 38, 44, 0.86)) !important;
  }

  html[data-theme="dark"] .header-inner :deep(.month-trigger):hover,
  html[data-theme="dark"] .header-inner :deep(.bulk-download-trigger):hover,
  html[data-theme="dark"] .github-menu-trigger:hover,
  html[data-theme="dark"] .github-menu-trigger[aria-expanded="true"] {
    border-color: rgba(255, 255, 255, 0.28) !important;
    background: linear-gradient(135deg, rgba(72, 74, 86, 0.95), rgba(48, 50, 58, 0.92)) !important;
  }

  html[data-theme="dark"] .header-inner :deep(.month-trigger svg) {
    color: #b9a4dd;
  }

  html[data-theme="dark"] .header-inner :deep(.bulk-download-trigger svg) {
    color: #9ec2e8;
  }

  html[data-theme="dark"] .github-menu-trigger svg {
    color: inherit;
  }

  html[data-theme="dark"] .github-menu-popover {
    background:
      radial-gradient(72% 40% at 0% 0%, rgba(255, 120, 160, 0.14), transparent 72%),
      radial-gradient(70% 40% at 100% 0%, rgba(96, 146, 255, 0.13), transparent 72%),
      radial-gradient(80% 40% at 100% 100%, rgba(60, 200, 150, 0.11), transparent 72%),
      linear-gradient(135deg, rgba(48, 52, 58, 0.94), rgba(28, 30, 34, 0.9)) !important;
    border-color: rgba(255, 255, 255, 0.14) !important;
  }

  html[data-theme="dark"] .github-menu-item:nth-of-type(1) .github-menu-item-mark {
    color: #efa5b6;
    background: rgba(239, 165, 182, 0.1);
    border-color: rgba(239, 165, 182, 0.2);
  }

  html[data-theme="dark"] .github-menu-item:nth-of-type(2) .github-menu-item-mark {
    color: #9ec2e8;
    background: rgba(158, 194, 232, 0.1);
    border-color: rgba(158, 194, 232, 0.2);
  }

  html[data-theme="dark"] .github-menu-item:nth-of-type(3) .github-menu-item-mark {
    color: #8fd1b8;
    background: rgba(143, 209, 184, 0.1);
    border-color: rgba(143, 209, 184, 0.2);
  }

  html[data-theme="dark"] .github-menu-popover .github-menu-item:hover {
    background: rgba(185, 164, 221, 0.1) !important;
    border-color: rgba(185, 164, 221, 0.18) !important;
  }
}

/* GitHub 图标统一用中性色（继承按钮的黑色 / 深色下的白色），不跟随主题色 */
.header-more.is-open :deep(.github-menu-trigger svg) {
  color: inherit !important;
}

/* ==========================================
   AI 视界入口按钮
   桌面端与其它 trigger 平铺；移动端收进「更多」面板。
========================================== */
.gallery-trigger {
  --gallery-btn-accent: #9588df;

  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 0 0 auto;
  min-height: 34px;
  padding: 0 12px;

  border: 1px solid rgba(149, 136, 223, 0.34);
  border-radius: 10px;
  background:
    linear-gradient(135deg,
      color-mix(in srgb, var(--gallery-btn-accent) 16%, rgba(255, 255, 255, 0.5)),
      rgba(255, 255, 255, 0.42));
  color: #4a3f7a;

  font: inherit;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}
.gallery-trigger:hover,
.gallery-trigger[aria-expanded="true"] {
  transform: translateY(-1px);
  border-color: var(--gallery-btn-accent);
  box-shadow: 0 6px 18px rgba(149, 136, 223, 0.22);
}
.gallery-trigger:active { transform: scale(0.97); }
.gallery-trigger svg {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}
.gallery-trigger:focus-visible {
  outline: 2px solid var(--gallery-btn-accent);
  outline-offset: 3px;
}

html[data-theme="dark"] .gallery-trigger {
  color: #d7cffb;
  border-color: rgba(149, 136, 223, 0.42);
  background:
    linear-gradient(135deg,
      rgba(149, 136, 223, 0.22),
      rgba(40, 40, 48, 0.6));
}

/*
 * 「更多」面板里 AI 视界与其它入口共用同一套整行菜单项样式，
 * 因此也要给出同款主题色变量（紫色，与按钮原本的紫色一脉相承）。
 * 放在此处可保证覆盖前面两组更靠前的主题色定义。
 */
.header-more.is-open .gallery-trigger {
  --item: #6f63c9;
  --item-soft: rgba(111, 99, 201, 0.1);
  --item-strong: rgba(111, 99, 201, 0.2);
  --item-border: rgba(111, 99, 201, 0.24);
}

html[data-theme="dark"] .header-more.is-open .gallery-trigger {
  --item: #c0a0ff;
  --item-soft: rgba(192, 160, 255, 0.1);
  --item-strong: rgba(192, 160, 255, 0.2);
  --item-border: rgba(192, 160, 255, 0.24);
}

/* 中屏：跟随其它 trigger 压缩 */
@media (max-width: 900px) {
  .gallery-trigger span { display: none; }
  .gallery-trigger { padding: 0; width: 34px; }
}

@media (prefers-reduced-motion: reduce) {
  .gallery-trigger { transition: none; }
}

/* ==========================================
   月份归档胶囊导航（与 AI 视界面包屑统一）
========================================== */
.archive-pill {
  --pill-accent: #9588df;

  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  box-sizing: border-box;
  padding: 5px 6px;
  margin: 4px 0 18px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #1c1c1c;
}
html[data-theme="dark"] .archive-pill {
  border-color: rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.055);
  color: #eee;
}

.archive-pill-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 12px 0 9px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  opacity: 0.62;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s ease, background 0.2s ease;
}
.archive-pill-back svg { width: 14px; height: 14px; }
.archive-pill-back:hover {
  opacity: 1;
  background: color-mix(in srgb, var(--pill-accent) 12%, transparent);
}
.archive-pill-divider { opacity: 0.3; font-size: 12px; }
.archive-pill-current {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--pill-accent) 15%, transparent);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.archive-pill-current svg { width: 13px; height: 13px; color: var(--pill-accent); }
.archive-pill-count {
  padding: 0 10px 0 4px;
  font-size: 11px;
  opacity: 0.5;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .archive-pill, .archive-pill-back { transition: none; }
}

</style>
