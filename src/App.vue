<template>
  <div
    class="app"
    :class="{ 'chrome-hidden': chromeHidden }"
    :style="{ '--chrome-header-height': chromeHeaderHeight + 'px' }"
    v-on="appSwipeHandlers"
  >

    <!-- 触屏下拉弹性刷新：只在需要刷新的页面显示 -->
    <PullToRefresh
      :distance="ptr.distance.value"
      :threshold="ptr.threshold"
      :refreshing="ptr.refreshing.value"
      :ready="ptr.ready.value"
    />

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

          <div class="header-left">

          <button
            type="button"
            class="brand"
            aria-label="返回首页"
            @click="handleBrandClick"
          >

            <span class="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="brand-icon-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stop-color="#38bdf8" />
                    <stop offset="1" stop-color="#6366f1" />
                  </linearGradient>
                </defs>
                <rect width="64" height="64" rx="16" fill="url(#brand-icon-grad)" />
                <circle cx="21" cy="22" r="7" fill="#fff" opacity=".95" />
                <path d="M8 47c9-11 17-16 25-12 6 3 10 10 23 3v13H8z" fill="#fff" opacity=".9" />
              </svg>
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

          <!--
            显式返回主页入口：只在非首页视图出现。
            左上角品牌虽也能返回，但没有可点击的视觉暗示，在子页面里不容易被注意到；
            这里用带箭头 + 文字的胶囊按钮，让返回路径一眼可见。
          -->
          <button
            v-if="transitionView !== 'home'"
            type="button"
            class="home-back-btn"
            aria-label="返回主页"
            @click="handleBrandClick"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>返回主页</span>
          </button>

          <AppUpdateNotice />

          </div>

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

            <!-- 画廊入口：桌面端紧跟 AI 视界，窄屏随其它入口收进「更多」面板 -->
            <button
              type="button"
              class="gallery-entry"
              aria-label="打开壁纸画廊"
              @click="openGallery"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="14" rx="3" />
                <circle cx="8.5" cy="9" r="1.5" />
                <path d="m4 16 5-4.5 3.5 3 3-2.5L20 16" />
              </svg>
              <span>壁纸画廊</span>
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

            <!-- 主题切换 / 导航显隐：桌面端直接排在顶栏右侧，手机与 App 收进「更多」面板 -->
            <button
              type="button"
              class="chrome-menu-item theme-menu-item"
              :aria-label="themeButtonLabel"
              :aria-pressed="isDark"
              :title="isTouchDevice ? null : themeButtonTitle"
              @click="toggleTheme"
            >
              <!-- 跟随系统：半日半月 -->
              <svg
                v-if="themeMode === 'system'"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="8" />
                <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" />
              </svg>
              <!-- 手动深色：月亮 -->
              <svg
                v-else-if="themeMode === 'dark'"
                viewBox="0 0 24 24"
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
              <span class="chrome-menu-copy">
                <strong>外观主题</strong>
                <small>{{ themeModeLabel }}</small>
              </span>
            </button>

            <button
              v-if="!viewerVisible"
              type="button"
              class="chrome-menu-item chrome-hide-item"
              :aria-label="chromeHidden ? '显示顶部和底部导航' : '隐藏顶部和底部导航'"
              :aria-pressed="chromeHidden"
              :title="isTouchDevice ? null : chromeMenuLabel"
              @click="toggleChrome"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                <circle cx="12" cy="12" r="2.8" />
                <path v-if="chromeHidden" d="M4 4 20 20" />
              </svg>
              <span class="chrome-menu-copy">
                <strong>{{ chromeMenuLabel }}</strong>
                <small>沉浸浏览</small>
              </span>
            </button>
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
          ref="storyGalleryRef"
          v-if="transitionView === 'stories'"
          :data-base-url="dataBaseUrl"
          :show-back-nav="!nativeApp"
          @back="returnToHome"
          @open="openStoryWallpaper"
        />

        <!-- 壁纸画廊：顶栏 / 底栏仍由主站提供，只替换中间内容区 -->
        <GalleryPanel
          v-else-if="transitionView === 'gallery'"
          ref="galleryPanelRef"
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
            class="hero-image edge-glow-host"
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

            <!-- 右上角：与卡片统一的深烟熏玻璃徽标，今日最新、分辨率档位与节气/节日合并 -->
            <div
              class="hero-top"
              :title="heroTopTitle"
            >
              <span class="hero-top-primary">今日最新</span>

              <template v-if="heroResolution">
                <span class="hero-top-sep" aria-hidden="true" />
                <span class="hero-top-tier">{{ heroResolution.tier }}</span>
              </template>

              <template v-if="heroCalendar?.festivalBadge">
                <span class="hero-top-sep" aria-hidden="true" />
                <span class="hero-top-festival">
                  {{ heroCalendar.festivalBadge }}
                </span>
              </template>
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

              <!-- 主图上直接打开 AI 视界解读，不必先进壁纸详情页 -->
              <div class="hero-actions">
                <button
                  type="button"
                  class="hero-view-button"
                  @click="openWallpaperModal(heroItem)"
                >
                  查看壁纸 ↗
                </button>

                <AiStoryPanel
                  v-if="heroItem"
                  :item="heroItem"
                  variant="hero"
                  label="AI 视界"
                />
              </div>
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
      沉浸模式恢复把手：主题与导航显隐已收进顶部「更多」面板，
      导航收起后只在屏幕右缘留一条极淡细竖条，点一下即可恢复，不悬浮占画面。
      App 端沿用零动画策略，不声明过渡与模糊合成层，避免 WebView 闪屏。
    -->
    <button
      v-if="chromeHidden && !viewerVisible"
      type="button"
      class="chrome-restore-handle"
      aria-label="显示顶部和底部导航"
      :title="isTouchDevice ? null : '显示导航栏'"
      @click="toggleChrome"
    />

    <!-- 全局页面滚动条：挂到 body，避免应用容器的层级/裁切影响 -->
    <Teleport to="body">
      <div
        v-if="pageScrollbarMetrics.visible"
        class="page-scrollbar"
        :class="{ 'is-visible': pageScrollbarActive }"
        aria-hidden="true"
        @mouseenter="showPageScrollbar"
        @mouseleave="schedulePageScrollbarHide"
      >
        <div
          ref="pageScrollbarThumbRef"
          class="page-scrollbar-thumb"
          :style="{
            height: pageScrollbarMetrics.height + 'px',
            transform: 'translateY(' + pageScrollbarMetrics.top + 'px)'
          }"
          @pointerdown="handlePageScrollbarPointerDown"
          @pointermove="handlePageScrollbarPointerMove"
          @pointerup="handlePageScrollbarPointerUp"
          @pointercancel="handlePageScrollbarPointerUp"
          @lostpointercapture="handlePageScrollbarPointerUp"
        />
      </div>
    </Teleport>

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
import GalleryPanel from './gallery/GalleryPanel.vue'
import MonthBrowser from './components/MonthBrowser.vue'
import DownloadPage from './components/DownloadPage.vue'
import AboutPage from './components/AboutPage.vue'
import AppTabBar from './components/AppTabBar.vue'
import AiStoryPanel from './components/AiStoryPanel.vue'
import WallpaperGuideModal from './components/WallpaperGuideModal.vue'

import { isAppEnvironment } from './utils/platform'
import { setHomeSeo } from './utils/seo'
import { hexToRgb, mixHex } from './utils/color'
import { getResolutionInfo } from './utils/resolution'
import { useAmbientBackground } from './composables/useAmbientBackground'
import { useImageLoadQueue } from './composables/useImageLoadQueue'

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
  setNativeBackActivityHandler,
  markGestureBack
} from './composables/useOverlayHistory'
import { App as CapacitorApp } from '@capacitor/app'

import {
  createSwipeHandlers
} from './composables/useSwipeGesture'
import {
  usePullToRefresh
} from './composables/usePullToRefresh'
import PullToRefresh from './components/PullToRefresh.vue'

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
const storyGalleryRef = ref(null)
const galleryPanelRef = ref(null)

/* 全局页面滚动条：只显示悬浮滑块，不渲染轨道和上下按钮 */
const pageScrollbarThumbRef = ref(null)
const pageScrollbarMetrics = ref({ visible: false, top: 0, height: 0 })
const pageScrollbarActive = ref(true)
let pageScrollbarFrame = null
let pageScrollbarDrag = null
let pageScrollbarHideTimer = null
let pageScrollbarObserver = null
let pageScrollbarMutationObserver = null

function schedulePageScrollbarHide() {
  if (pageScrollbarHideTimer !== null) {
    window.clearTimeout(pageScrollbarHideTimer)
    pageScrollbarHideTimer = null
  }
  if (pageScrollbarDrag) return
  pageScrollbarHideTimer = window.setTimeout(() => {
    pageScrollbarActive.value = false
    pageScrollbarHideTimer = null
  }, 3000)
}

function showPageScrollbar() {
  pageScrollbarActive.value = true
  schedulePageScrollbarHide()
}

function handlePageScrollbarActivity() {
  showPageScrollbar()
  queuePageScrollbarUpdate()
}

function handlePageScrollbarEdgeMove(event) {
  if (event.clientX >= window.innerWidth - 14) showPageScrollbar()
}

function queuePageScrollbarUpdate() {
  if (pageScrollbarFrame !== null) return
  pageScrollbarFrame = window.requestAnimationFrame(() => {
    pageScrollbarFrame = null
    updatePageScrollbar()
  })
}

function updatePageScrollbar() {
  const scroller = document.scrollingElement || document.documentElement
  const viewportHeight = window.innerHeight
  const scrollRange = Math.max(0, scroller.scrollHeight - viewportHeight)

  if (scrollRange <= 0) {
    pageScrollbarMetrics.value = { visible: false, top: 0, height: 0 }
    return
  }

  const thumbHeight = Math.max(28, (viewportHeight / scroller.scrollHeight) * viewportHeight)
  const travel = Math.max(0, viewportHeight - thumbHeight)
  pageScrollbarMetrics.value = {
    visible: true,
    top: travel * (scroller.scrollTop / scrollRange),
    height: thumbHeight
  }
}

function handlePageScrollbarPointerDown(event) {
  if (event.button !== 0) return
  const scroller = document.scrollingElement || document.documentElement
  pageScrollbarDrag = {
    pointerId: event.pointerId,
    startY: event.clientY,
    startTop: scroller.scrollTop,
    scrollRange: Math.max(1, scroller.scrollHeight - window.innerHeight),
    travel: Math.max(1, window.innerHeight - pageScrollbarMetrics.value.height),
    previousScrollBehavior: scroller.style.scrollBehavior
  }
  /* 拖动必须即时跟手，不能被 html 的 scroll-behavior: smooth 反复接管 */
  scroller.style.scrollBehavior = 'auto'
  showPageScrollbar()
  event.currentTarget.setPointerCapture(event.pointerId)
  event.preventDefault()
}

function handlePageScrollbarPointerMove(event) {
  if (!pageScrollbarDrag || event.pointerId !== pageScrollbarDrag.pointerId) return
  const scroller = document.scrollingElement || document.documentElement
  const deltaY = event.clientY - pageScrollbarDrag.startY
  const nextScrollTop = pageScrollbarDrag.startTop +
    (deltaY / pageScrollbarDrag.travel) * pageScrollbarDrag.scrollRange
  window.scrollTo(0, nextScrollTop)
}

function handlePageScrollbarPointerUp(event) {
  if (!pageScrollbarDrag || event.pointerId !== pageScrollbarDrag.pointerId) return
  const scroller = document.scrollingElement || document.documentElement
  scroller.style.scrollBehavior = pageScrollbarDrag.previousScrollBehavior
  pageScrollbarDrag = null
  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId)
  }
  schedulePageScrollbarHide()
  queuePageScrollbarUpdate()
}

onMounted(() => {
  updatePageScrollbar()
  showPageScrollbar()
  window.addEventListener('scroll', handlePageScrollbarActivity, { passive: true })
  window.addEventListener('wheel', handlePageScrollbarActivity, { passive: true })
  window.addEventListener('resize', handlePageScrollbarActivity)
  window.addEventListener('load', handlePageScrollbarActivity)
  window.addEventListener('pointermove', handlePageScrollbarEdgeMove, { passive: true })
  if ('ResizeObserver' in window) {
    pageScrollbarObserver = new ResizeObserver(queuePageScrollbarUpdate)
    pageScrollbarObserver.observe(document.body)
    pageScrollbarObserver.observe(document.documentElement)
  }
  if ('MutationObserver' in window) {
    pageScrollbarMutationObserver = new MutationObserver(queuePageScrollbarUpdate)
    pageScrollbarMutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    })
  }
})

onBeforeUnmount(() => {
  if (pageScrollbarDrag) {
    const scroller = document.scrollingElement || document.documentElement
    scroller.style.scrollBehavior = pageScrollbarDrag.previousScrollBehavior
    pageScrollbarDrag = null
  }
  if (pageScrollbarFrame !== null) {
    window.cancelAnimationFrame(pageScrollbarFrame)
    pageScrollbarFrame = null
  }
  if (pageScrollbarHideTimer !== null) {
    window.clearTimeout(pageScrollbarHideTimer)
    pageScrollbarHideTimer = null
  }
  pageScrollbarObserver?.disconnect()
  pageScrollbarObserver = null
  pageScrollbarMutationObserver?.disconnect()
  pageScrollbarMutationObserver = null
  window.removeEventListener('scroll', handlePageScrollbarActivity)
  window.removeEventListener('wheel', handlePageScrollbarActivity)
  window.removeEventListener('resize', handlePageScrollbarActivity)
  window.removeEventListener('load', handlePageScrollbarActivity)
  window.removeEventListener('pointermove', handlePageScrollbarEdgeMove)
})

/*
 * App 内的页面级返回手势：从左边缘右滑关闭详情 / 退出二级页面。
 * 网页端交给浏览器自身的侧滑返回，这里不重复处理，避免回退两次。
 */
const appSwipeHandlers = createSwipeHandlers({
  enabled: () => nativeApp,
  edgeWidth: 34,
  threshold: 56,
  onSwipeRight(details) {
    if (!details.fromEdge) return
    markGestureBack()
    void handleAppBack()
  }
})

/*
 * 下拉弹性刷新：只挂在真正需要重新取数的页面。
 * 画廊 / AI 视界 / 首页 / 月份都支持，下载中心 / 关于页不需要；
 * 弹层打开时也不接管手势。
 */
const ptr = usePullToRefresh(refreshCurrentView, {
  enabled: () =>
    ['home', 'stories', 'gallery', 'months', 'month'].includes(transitionView.value) &&
    !viewerVisible.value &&
    !moreMenuOpen.value
})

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

const themeModeLabel = computed(() => {
  if (themeMode.value === 'dark') return '深色'
  if (themeMode.value === 'light') return '浅色'
  return '跟随系统'
})

const chromeMenuLabel = computed(() =>
  chromeHidden.value ? '显示导航栏' : '隐藏导航栏'
)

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
  refresh: refreshHomeData,
  refreshDates,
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
  '#about': 'about',
  '#gallery': 'gallery'
}
const VIEW_HASH = {
  months: '#months',
  download: '#download',
  about: '#about',
  gallery: '#gallery'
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

/* 壁纸画廊：与主站共用顶栏 / 页脚 / App 底部导航，只替换中间区域 */
function openGallery(options = {}) {
  return enterSimpleView('gallery', options)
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

  if (view === 'gallery') {
    void openGallery()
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

/*
 * App 返回键 / 侧滑返回共用的页面级回退。
 * 弹层由 useOverlayHistory 的返回栈优先消费，这里只处理详情页与二级页面。
 */
async function handleAppBack() {
  if (viewerVisible.value) {
    clearExitConfirmation()
    closeWallpaperModal()
    return
  }

  // 画廊查看器 / 设置弹层自己接管返回键，关掉浮层即可，先不退页面
  if (transitionView.value === 'gallery') {
    const handledByGallery =
      window.dispatchEvent(
        new CustomEvent('gallery:back', { cancelable: true })
      ) === false
    if (handledByGallery) {
      clearExitConfirmation()
      return
    }
  }

  if (transitionView.value === 'month') {
    clearExitConfirmation()
    await backFromMonth()
    return
  }

  if (transitionView.value !== 'home') {
    clearExitConfirmation()
    await returnToHome()
    return
  }

  confirmExit()
}

/* ================================
 * 下拉刷新
 * ================================ */

async function refreshHome() {
  clear()
  historySearchItems.value = []
  resetHomeImageLoadState()

  await refreshHomeData()

  await nextTick()

  if (items.value[0]?.base64) {
    applyBackground(items.value[0])
  }

  await nextTick()
  fillImageLoadQueue()
  updateScrollState()
}

async function refreshMonth() {
  const key = selectedMonth.value
  if (!key || monthDataLoading.value) return

  const rows = historyIndex.index.value?.items || []
  const dates = rows
    .filter(row => String(row?.[0] || '').startsWith(key))
    .map(row => String(row[0]))

  if (!dates.length) return

  monthDataLoading.value = true
  loadingMonthKey.value = key

  try {
    const loaded = await refreshDates(dates)
    const filtered = loaded
      .filter(item => item.date?.startsWith(key))
      .sort((a, b) => b.date.localeCompare(a.date))

    if (!filtered.length) return

    monthViewItems.value = filtered
    resetHomeImageLoadState()

    await nextTick()
    fillImageLoadQueue()
    updateScrollState()
  } catch (error) {
    console.error('刷新月份壁纸失败:', error)
    monthIndexError.value = '月份壁纸刷新失败，请稍后重试。'
  } finally {
    monthDataLoading.value = false
    loadingMonthKey.value = ''
  }
}

async function refreshCurrentView() {
  if (viewerVisible.value || moreMenuOpen.value) return

  switch (transitionView.value) {
    case 'stories':
      await storyGalleryRef.value?.refresh()
      break
    case 'gallery':
      await galleryPanelRef.value?.refresh()
      break
    case 'months':
      await historyIndex.refresh()
      break
    case 'month':
      await refreshMonth()
      break
    case 'home':
      await refreshHome()
      break
    default:
      break
  }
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
    } else if (staticView === 'gallery') {
      void openGallery({ updateUrl: false })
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
  /*
   * App 环境：视图完全由内存状态（transitionView / selectedMonth）维护，
   * syncPageHash 不写 URL，进入详情时也没有对应的历史记录。
   * 这里若再 history.back()，popstate 会看到空 hash 并误判成「回首页」，
   * 于是从月份 / AI 视界点开的详情一返回就跳到首页。
   * 直接关掉 viewer 即可，底层视图状态始终还在，自然回到来源页面。
   */
  if (nativeApp) {
    // 顺手清掉详情 hash（replaceState 不新增历史），避免刷新后又弹回详情；
    // 视图状态由内存维护，改 hash 不会触发 popstate 误切页面。
    if (getWallpaperDateFromHash()) {
      window.history.replaceState(
        {
          ...(window.history.state || {}),
          wallpaperModal: false,
          wallpaperDate: null
        },
        '',
        `${window.location.pathname}${window.location.search}`
      )
    }
    closeViewer()
    return
  }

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

/* 当前主图的分辨率档位（4K / 4K+ / 2K …），用于右上角融合徽标 */
const heroResolution = computed(() => {
  return getResolutionInfo(heroItem.value)
})

/* 右上角融合徽标的悬停说明：农历/节日 + 原图分辨率详情 */
const heroTopTitle = computed(() =>
  [heroCalendar.value?.fullText, heroResolution.value?.title]
    .filter(Boolean)
    .join(' · ')
)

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

// 首页环境背景：两层交叉淡入，避免切换时亮度跳变 / 闪白
const {
  backgroundLayers,
  backgroundIndex,
  leavingIndex,
  setBackground,
  applyBackground,
  cleanup: cleanupBackground
} = useAmbientBackground()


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
  if (!event.target.closest('.month-trigger, .bulk-download-trigger, .gallery-trigger, .gallery-entry, .chrome-hide-item')) return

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

// 图片加载队列：数据来源由 getDisplayItems() 注入，队列只负责并发 / 状态 / 重试
const {
  imageLoadQueue,
  imageStates,
  fillImageLoadQueue,
  handleImageLoaded,
  handleImageError,
  retryImage,
  resetHomeImageLoadState
} = useImageLoadQueue(getDisplayItems, IMAGE_CONCURRENCY)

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





/**
 * 根据当前搜索状态决定加载哪些图片
 */
function getDisplayItems() {
  return displayResult.value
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

  // 大标题不再随滚动缩放：滚动路径只保留进度与月份高亮，避免标题尺寸抖动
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
    await handleAppBack()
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
    } else if (initialStaticView === 'gallery') {
      await openGallery({ updateUrl: false })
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
  cleanupBackground()
  document.body.style.overflow=''
})




</script>


<style scoped src="./style/app.css"></style>
